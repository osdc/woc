import type { Cell, Form, Queue, Result, Stat, TableData } from '../admin-contract.ts';
import { all, db, get, run, tx } from './db.ts';
import { rescoreAll } from './queries.ts';
import { sendReminders } from './reminders.ts';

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

export const toolStats = (): Stat[] => [];

const setBlocked = (id: number, reason: string | null) => {
	run('UPDATE users SET blocked = ?, blockedReason = ? WHERE id = ?', reason == null ? 0 : 1, reason ?? '', id);
	if (reason != null) {
		run("UPDATE issues SET claimedBy = NULL WHERE id IN (SELECT issueId FROM claims WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status = 'approved')", id);
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status IN ('pending', 'approved')", id);
	}
	rescoreAll();
};

export const toolQueues: Record<string, QueueDef> = {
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
	reminders: {
		form: { title: 'Weekly reminders', submit: 'Send reminders now', fields: [] },
		run: () => {
			const r = sendReminders();
			return { ok: true, message: `Mailed ${r.mentors} mentors and ${r.contributors} idle contributors. They also go out every Monday at 10:00 IST.` };
		}
	},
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

export const toolTables: Record<string, TableDef> = {
	adjustments: { title: 'Point adjustments', data: () => sqlTable('SELECT login, points, reason, actor, createdAt FROM point_adjustments ORDER BY id DESC') }
};
