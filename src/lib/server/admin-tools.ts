import type { Cell, Form, Queue, Result, Stat, TableData } from '../admin-contract.ts';
import { all, db, get, run, tx } from './db.ts';
import { recoverReleasedClaimAs, reassignClaimAs } from './claims.ts';
import { isEmail, send } from './mail.ts';
import { MAIL_LOG, mailForm } from './mailer.ts';
import { leaderboard, rescoreAll } from './queries.ts';
import { rulesNow, saveRules } from './settings.ts';
import { sendReminders } from './reminders.ts';
import { sendResults } from './results.ts';

export type QueueDef = { build: () => Omit<Queue, 'id'>; run: Record<string, (id: number, f: Record<string, string>, actor: string) => unknown> };
export type FormDef = { form: Omit<Form, 'id'>; run: (f: Record<string, string>, actor: string) => Result | Promise<Result> };
export type TableDef = { title: string; data: () => TableData };

export const sqlTable = (sql: string): TableData => {
	const s = db.prepare(sql);
	const columns = s.columns().map((c) => c.name);
	return { columns, rows: (s.all() as Record<string, Cell>[]).map((r) => columns.map((c) => r[c])) };
};

const fail = (message: string): Result => ({ ok: false, message });
export const userOf = (login: string) =>
	get<{ id: number; login: string; name: string | null }>('SELECT id, login, name FROM users WHERE login = ? COLLATE NOCASE', login.replace(/^@/, '').trim());

const UNFINISHED = `FROM form_drafts d JOIN users u ON u.id = d.userId
	WHERE u.blocked = 0 AND NOT EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = d.userId AND s.form = d.form)`;

export const toolStats = (): Stat[] => [{ label: 'Unfinished applications', value: get<{ n: number }>(`SELECT count(*) AS n ${UNFINISHED}`)!.n }];

const setBlocked = (id: number, reason: string | null) => {
	run('UPDATE users SET blocked = ?, blockedReason = ? WHERE id = ?', reason == null ? 0 : 1, reason ?? '', id);
	if (reason != null) {
		run("UPDATE issues SET claimedBy = NULL WHERE id IN (SELECT issueId FROM claims WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status = 'approved')", id);
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status IN ('pending', 'approved')", id);
	}
	rescoreAll();
};

type Active = { id: number; contributor: string; mentor: string | null; decidedAt: string; number: number; title: string; url: string; repo: string };
const ACTIVE = `SELECT c.id, c.contributor, c.mentor, c.decidedAt, i.number, i.title, i.url, p.owner || '/' || p.repo AS repo
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
	WHERE c.status = 'approved'`;
type Released = { id: number; contributor: string; number: number; title: string; url: string; repo: string; state: string };
const RELEASED = `SELECT c.id, c.contributor, i.number, i.title, i.url, i.state, p.owner || '/' || p.repo AS repo
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
	WHERE c.status = 'released' AND (i.state = 'closed' OR EXISTS (
		SELECT 1 FROM pull_requests pr
		WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number AND lower(pr.author) = lower(c.contributor) AND pr.state = 'merged'
	))`;

export const toolQueues: Record<string, QueueDef> = {
	claims: {
		build: () => ({
			title: 'Active claims',
			empty: 'No approved claims right now.',
			columns: ['Issue', 'Contributor', 'Approved by', 'Since'],
			actions: [{ id: 'reassign', label: 'Reassign', fields: [{ name: 'to', label: 'New assignee (GitHub username)', required: true }] }],
			items: all<Active>(`${ACTIVE} AND i.state = 'open' ORDER BY c.decidedAt`).map((c) => ({
				id: String(c.id),
				link: c.url,
				cells: [`${c.repo}#${c.number} ${c.title}`, c.contributor, c.mentor, (c.decidedAt ?? '').slice(0, 10)]
			}))
		}),
		run: {
			reassign: (id, f, actor) => (get(`${ACTIVE} AND c.id = ?`, id) ? reassignClaimAs(actor, id, f.to ?? '') : 'That claim is no longer active.')
		}
	},
	released: {
		build: () => ({
			title: 'Released claims with completed work',
			empty: 'No released completed claims to recover.',
			columns: ['Issue', 'Contributor', 'Completion'],
			actions: [{ id: 'recover', label: 'Recover points', tone: 'def', confirm: 'Restore this claim and recover the contributor’s points?' }],
			items: all<Released>(`${RELEASED} ORDER BY c.id DESC`).map((c) => ({
				id: String(c.id),
				person: { login: c.contributor },
				link: c.url,
				cells: [`${c.repo}#${c.number} ${c.title}`, c.contributor, c.state === 'closed' ? 'Issue closed' : 'PR merged']
			}))
		}),
		run: {
			recover: (id, _f, actor) => (get(`${RELEASED} AND c.id = ?`, id) ? recoverReleasedClaimAs(actor, id) : 'That released claim is not recoverable.')
		}
	},
	blocked: {
		build: () => ({
			title: 'Blocked users',
			empty: 'Nobody is blocked.',
			columns: ['Name', 'Reason'],
			actions: [{ id: 'unblock', label: 'Unblock', confirm: 'Unblock and restore their points?' }],
			items: all<{ id: number; login: string; name: string | null; blockedReason: string }>('SELECT id, login, name, blockedReason FROM users WHERE blocked = 1 ORDER BY login').map((u) => ({
				id: String(u.id),
				person: { login: u.login, name: u.name },
				cells: [u.name || u.login, u.blockedReason]
			}))
		}),
		run: { unblock: (id) => setBlocked(id, null) }
	}
};

export const toolForms: Record<string, FormDef> = {
	rules: {
		get form() {
			const r = rulesNow();
			return {
				title: 'Rules',
				submit: 'Save rules',
				fields: [
					{ name: 'easy', label: 'Points for easy', value: String(r.points.easy), required: true },
					{ name: 'medium', label: 'Points for medium', value: String(r.points.medium), required: true },
					{ name: 'hard', label: 'Points for hard', value: String(r.points.hard), required: true },
					{ name: 'maxClaims', label: 'Active claims per contributor', value: String(r.maxClaims), required: true }
				]
			};
		},
		run: (f) => {
			const [easy, medium, hard, maxClaims] = ['easy', 'medium', 'hard', 'maxClaims'].map((k) => Number(f[k]));
			if (![easy, medium, hard].every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)) return fail('Points: whole numbers from 0 to 1000.');
			if (!Number.isInteger(maxClaims) || maxClaims < 1 || maxClaims > 10) return fail('Active claims: a whole number from 1 to 10.');
			const old = rulesNow().points;
			saveRules({ points: { easy, medium, hard }, maxClaims });
			const rescored = old.easy !== easy || old.medium !== medium || old.hard !== hard;
			if (rescored) tx(rescoreAll);
			return { ok: true, message: rescored ? 'Saved. Every merged PR was rescored.' : 'Saved.' };
		}
	},
	nudge: {
		form: { title: 'Unfinished applications', submit: 'Nudge them', fields: [] },
		run: () => {
			let sent = 0;
			for (const d of all<{ id: number; login: string; name: string | null; form: string; email: string | null }>(
				`SELECT u.id, u.login, u.name, d.form, json_extract(d.answers, '$.email') AS email ${UNFINISHED}
				AND NOT EXISTS (SELECT 1 FROM nudges n WHERE n.userId = d.userId AND n.form = d.form)`
			)) {
				if (!d.email || !isEmail(d.email)) continue;
				run('INSERT INTO nudges (userId, form) VALUES (?, ?)', d.id, d.form);
				send(d.email, 'unfinishedApplication', { name: d.name?.split(' ')[0] || d.login, form: d.form });
				sent++;
			}
			return { ok: true, message: `Nudged ${sent}. Drafts without an email, and people already nudged, are skipped.` };
		}
	},
	reminders: {
		form: { title: 'Reminders', submit: 'Send reminders now', fields: [] },
		run: () => {
			const r = sendReminders();
			return { ok: true, message: `Mailed ${r.mentors} mentors. Warned ${r.warned} idle claims, released ${r.released}. Digests go out daily at 10:00 IST during coding; idle claims are checked every 15 minutes.` };
		}
	},
	results: {
		form: { title: 'Results and certificates', submit: 'Send results', fields: [{ name: 'again', label: 'Send again', options: ['No', 'Yes'] }] },
		run: (f) => sendResults(f.again === 'Yes')
	},
	mail: mailForm,
	block: {
		form: {
			title: 'Block user',
			submit: 'Block',
			fields: [
				{ name: 'login', label: 'GitHub username', required: true },
				{ name: 'reason', label: 'Reason', required: true, long: true }
			]
		},
		run: (f) => {
			const u = userOf(f.login ?? '');
			if (!u) return fail('No account with that GitHub username.');
			if (!f.reason) return fail('Give a reason.');
			tx(() => setBlocked(u.id, f.reason.slice(0, 500)));
			return { ok: true, message: `Blocked @${u.login}. Their claims are released and their PRs score 0.` };
		}
	},
	adjust: {
		form: {
			title: 'Adjust points',
			submit: 'Apply',
			fields: [
				{ name: 'login', label: 'GitHub username', required: true },
				{ name: 'points', label: 'Points, negative to deduct', required: true },
				{ name: 'reason', label: 'Reason', required: true, long: true }
			]
		},
		run: (f, actor) => {
			const u = userOf(f.login ?? '');
			if (!u) return fail('No account with that GitHub username.');
			const pts = Number(f.points);
			if (!Number.isInteger(pts) || !pts || Math.abs(pts) > 1000) return fail('Points: a whole number from -1000 to 1000, not 0.');
			if (!f.reason) return fail('Give a reason.');
			run('INSERT INTO point_adjustments (login, points, reason, actor) VALUES (?, ?, ?, ?)', u.login, pts, f.reason.slice(0, 500), actor);
			return { ok: true, message: `${pts > 0 ? '+' : ''}${pts} points for @${u.login}.` };
		}
	}
};

const person = (alias: string) =>
	`coalesce((SELECT json_extract(answers, '$.fullName') FROM form_submissions WHERE userId = ${alias}.id AND json_extract(answers, '$.fullName') IS NOT NULL ORDER BY id DESC LIMIT 1), ${alias}.name, ${alias}.login) AS name,
	(SELECT json_extract(answers, '$.email') FROM form_submissions WHERE userId = ${alias}.id AND json_extract(answers, '$.email') IS NOT NULL ORDER BY id DESC LIMIT 1) AS email`;
const ranked = (cols: string[], pick: (r: Record<string, Cell>, rank: number) => Cell[]): TableData => {
	const people = new Map(all<{ login: string; name: string; email: string | null }>(`SELECT u.login, ${person('u')} FROM users u`).map((p) => [p.login.toLowerCase(), p]));
	return { columns: cols, rows: leaderboard(100000).map((r, i) => pick({ ...r, ...people.get(r.login.toLowerCase()) }, i + 1)) };
};

export const toolTables: Record<string, TableDef> = {
	final: { title: 'Final leaderboard', data: () => ranked(['rank', 'login', 'name', 'points', 'mergedPrs'], (r, i) => [i, r.login, r.name, r.points, r.merged]) },
	certificates: { title: 'Certificates', data: () => ranked(['name', 'login', 'email', 'points', 'rank'], (r, i) => [r.name, r.login, r.email, r.points, i]) },
	mentorThanks: {
		title: 'Mentor thanks',
		data: () =>
			sqlTable(`SELECT u.login, ${person('u')},
			(SELECT group_concat(p.owner || '/' || p.repo, ', ') FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved' WHERE m.login = u.login) AS projects,
			(SELECT count(*) FROM claims c WHERE c.mentor = u.login AND c.status IN ('approved', 'released')) AS claimsApproved,
			(SELECT count(*) FROM pull_requests pr JOIN project_mentors m ON m.projectId = pr.projectId AND m.login = u.login WHERE pr.state = 'merged') AS prsMerged
			FROM users u WHERE u.blocked = 0 AND (u.mentorStatus = 'approved' OR u.login IN (SELECT m.login FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved'))
			ORDER BY prsMerged DESC, claimsApproved DESC, u.login`)
	},
	mailLog: { title: 'Mail log', data: () => sqlTable(MAIL_LOG) },
	adjustments: { title: 'Point adjustments', data: () => sqlTable('SELECT login, points, reason, actor, createdAt FROM point_adjustments ORDER BY id DESC') }
};
