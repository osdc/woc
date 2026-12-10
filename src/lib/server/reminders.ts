import { season } from '../season.ts';
import { all, get, run } from './db.ts';
import { emailOf, send } from './mail.ts';

const IDLE_DAYS = 5;
const KEY = 'reminders:last';
type U = { id: number; login: string; name: string | null };
const first = (u: U) => u.name?.split(' ')[0] || u.login;
const mentored = (alias: string) =>
	`JOIN project_mentors pm ON pm.projectId = ${alias}.projectId AND pm.login = u.login JOIN projects p ON p.id = pm.projectId AND p.status = 'approved'`;

export function sendReminders(now = new Date()) {
	let mentors = 0,
		contributors = 0;
	for (const m of all<U & { claims: number; prs: number }>(
		`SELECT u.id, u.login, u.name,
		(SELECT count(*) FROM claims c JOIN issues i ON i.id = c.issueId ${mentored('i')} WHERE c.status = 'pending') AS claims,
		(SELECT count(*) FROM pull_requests pr ${mentored('pr')} WHERE pr.state = 'open' AND pr.reviewState != 'approved') AS prs
		FROM users u WHERE u.blocked = 0 AND u.login IN (SELECT login FROM project_mentors)`
	)) {
		const to = emailOf(m.id);
		if (!to || (!m.claims && !m.prs)) continue;
		send(to, 'mentorDigest', { name: first(m), claims: m.claims, prs: m.prs });
		mentors++;
	}
	for (const c of all<U & { repo: string; number: number }>(
		`SELECT u.id, u.login, u.name, p.owner || '/' || p.repo AS repo, i.number
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved' JOIN users u ON u.login = c.contributor
		WHERE c.status = 'approved' AND i.state = 'open' AND u.blocked = 0 AND c.decidedAt < ?
		AND NOT EXISTS (SELECT 1 FROM pull_requests pr WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number AND pr.author = c.contributor)`,
		new Date(now.getTime() - IDLE_DAYS * 86400000).toISOString()
	)) {
		const to = emailOf(c.id);
		if (!to) continue;
		send(to, 'idleClaim', { name: first(c), repo: c.repo, number: c.number });
		contributors++;
	}
	return { mentors, contributors };
}

export function reminderDue(now: Date, last: string | null | undefined) {
	const ist = new Date(now.getTime() + 330 * 60000);
	const t = now.getTime();
	if (ist.getUTCDay() !== 1 || ist.getUTCHours() < 10) return false;
	if (t < Date.parse(season.applyOpens) || t > Date.parse(season.codingEnds)) return false;
	return last !== ist.toISOString().slice(0, 10);
}

export function startReminders() {
	const g = globalThis as { __wocReminders?: boolean };
	if (g.__wocReminders) return;
	g.__wocReminders = true;
	const tick = () => {
		const now = new Date();
		if (!reminderDue(now, get<{ syncedAt: string }>('SELECT syncedAt FROM sync_state WHERE key = ?', KEY)?.syncedAt)) return;
		run('INSERT INTO sync_state (key, syncedAt) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET syncedAt = excluded.syncedAt', KEY, new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10));
		const r = sendReminders(now);
		console.log(`[reminders] ${r.mentors} mentors, ${r.contributors} contributors`);
	};
	setInterval(tick, 15 * 60000).unref();
	tick();
}
