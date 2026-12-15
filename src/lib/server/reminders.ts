import { season } from '../season.ts';
import { releaseClaimAs } from './claims.ts';
import { all, get, run } from './db.ts';
import { emailOf, send } from './mail.ts';

export const CLAIM_WARN_DAYS = 4;
export const CLAIM_EXPIRE_DAYS = 7;
const DAY = 86400000;
const KEY = 'reminders:last';
type U = { id: number; login: string; name: string | null };
const first = (u: U) => u.name?.split(' ')[0] || u.login;
const ago = (now: Date, ms: number) => new Date(now.getTime() - ms).toISOString();
const iso = (s: string) => new Date(s).toISOString();
const istDay = (t: number) => new Date(t + 330 * 60000).toISOString().slice(0, 10);
const mentored = (alias: string) =>
	`JOIN project_mentors pm ON pm.projectId = ${alias}.projectId AND pm.login = u.login JOIN projects p ON p.id = pm.projectId AND p.status = 'approved'`;

export function sendDigests(now = new Date()) {
	let mentors = 0;
	for (const m of all<U & { claims: number; prs: number }>(
		`SELECT u.id, u.login, u.name,
		(SELECT count(*) FROM claims c JOIN issues i ON i.id = c.issueId ${mentored('i')} WHERE c.status = 'pending' AND c.createdAt < ?) AS claims,
		(SELECT count(*) FROM pull_requests pr ${mentored('pr')} WHERE pr.state = 'open' AND pr.reviewState = 'none' AND pr.updatedAt < ?) AS prs
		FROM users u WHERE u.blocked = 0 AND u.login IN (SELECT login FROM project_mentors)`,
		ago(now, DAY),
		ago(now, 3 * DAY)
	)) {
		const to = emailOf(m.id);
		if (!to || (!m.claims && !m.prs)) continue;
		send(to, 'mentorDigest', { name: first(m), claims: m.claims, prs: m.prs });
		mentors++;
	}
	return mentors;
}

type Held = U & { claimId: number; repo: string; number: number; clock: string; warnedAt: string | null };

export function expireClaims(now = new Date()) {
	const start = iso(season.codingStarts);
	if (now.toISOString() < start || now.toISOString() > iso(season.codingEnds)) return { warned: 0, released: 0 };
	const held = all<Held>(
		`SELECT u.id, u.login, u.name, c.id AS claimId, p.owner || '/' || p.repo AS repo, i.number, max(c.decidedAt, ?1) AS clock, c.warnedAt
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved' JOIN users u ON u.login = c.contributor
		WHERE c.status = 'approved' AND i.state = 'open' AND u.blocked = 0 AND max(c.decidedAt, ?1) < ?2
		AND NOT EXISTS (SELECT 1 FROM pull_requests pr WHERE pr.projectId = i.projectId AND pr.author = c.contributor AND pr.state != 'closed'
			AND (pr.linkedIssue = i.number OR pr.createdAt > max(c.decidedAt, ?1)))`,
		start,
		ago(now, CLAIM_WARN_DAYS * DAY)
	);
	let warned = 0,
		released = 0;
	for (const c of held) {
		const to = emailOf(c.id);
		if (!c.warnedAt) {
			const on = Math.max(Date.parse(c.clock) + CLAIM_EXPIRE_DAYS * DAY, now.getTime() + 2 * DAY);
			run('UPDATE claims SET warnedAt = ? WHERE id = ?', now.toISOString(), c.claimId);
			send(to, 'idleClaim', { name: first(c), repo: c.repo, number: c.number, releaseOn: istDay(on) });
			warned++;
		} else if (c.clock < ago(now, CLAIM_EXPIRE_DAYS * DAY) && c.warnedAt < ago(now, 2 * DAY)) {
			if (!releaseClaimAs(c.claimId).ok) continue;
			send(to, 'claimExpired', { name: first(c), repo: c.repo, number: c.number });
			released++;
		}
	}
	return { warned, released };
}

export const sendReminders = (now = new Date()) => ({ mentors: sendDigests(now), ...expireClaims(now) });

export function reminderDue(now: Date, last: string | null | undefined) {
	const ist = new Date(now.getTime() + 330 * 60000);
	const t = now.getTime();
	if (ist.getUTCHours() < 10) return false;
	if (t < Date.parse(season.applyOpens) || t > Date.parse(season.codingEnds)) return false;
	if (t < Date.parse(season.codingStarts) && ist.getUTCDay() !== 1) return false;
	return last !== ist.toISOString().slice(0, 10);
}

export function startReminders() {
	const g = globalThis as { __wocReminders?: boolean };
	if (g.__wocReminders) return;
	g.__wocReminders = true;
	const tick = () => {
		const now = new Date();
		const e = expireClaims(now);
		if (e.warned || e.released) console.log(`[reminders] claims warned ${e.warned}, released ${e.released}`);
		if (!reminderDue(now, get<{ syncedAt: string }>('SELECT syncedAt FROM sync_state WHERE key = ?', KEY)?.syncedAt)) return;
		run('INSERT INTO sync_state (key, syncedAt) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET syncedAt = excluded.syncedAt', KEY, istDay(now.getTime()));
		console.log(`[reminders] mentor digests ${sendDigests(now)}`);
	};
	setInterval(tick, 15 * 60000).unref();
	tick();
}
