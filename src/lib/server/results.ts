import type { Result } from '../admin-contract.ts';
import { season } from '../season.ts';
import { all, get, run } from './db.ts';
import { emailOf, send } from './mail.ts';
import { standing } from './queries.ts';
import { scoringClosesAt } from './rules.ts';

const SENT = 'results:sent';
export const resultsAt = () => scoringClosesAt(season);
export const resultsOpen = (now = new Date()) => now.toISOString() >= resultsAt();

export function certificateOf(login: string) {
	const u = get<{ id: number; login: string; name: string | null }>('SELECT id, login, name FROM users WHERE login = ? COLLATE NOCASE AND blocked = 0', login);
	if (!u) return null;
	const { points, rank } = standing(u.login);
	const contributed = all<{ slug: string; n: number }>(
		`SELECT p.owner || '/' || p.repo AS slug, count(*) AS n
		FROM (
			SELECT pr.projectId, pr.author AS login
			FROM pull_requests pr WHERE pr.points > 0
			UNION ALL
			SELECT i.projectId, c.contributor
			FROM claims c JOIN issues i ON i.id = c.issueId
			WHERE c.status = 'approved' AND i.state = 'closed'
				AND NOT EXISTS (
					SELECT 1 FROM pull_requests pr
					WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
						AND pr.author = c.contributor AND pr.points > 0
				)
		) completed
		JOIN projects p ON p.id = completed.projectId AND p.status = 'approved'
		WHERE completed.login = ? GROUP BY p.id ORDER BY n DESC`,
		u.login
	);
	const mentored = all<{ slug: string }>(
		"SELECT p.owner || '/' || p.repo AS slug FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved' WHERE m.login = ? COLLATE NOCASE ORDER BY 1",
		u.login
	).map((r) => r.slug);
	if (!points && !mentored.length) return null;
	return { login: u.login, name: u.name || u.login, points, rank, merged: contributed.reduce((a, r) => a + r.n, 0), contributed: contributed.map((r) => r.slug), mentored, season: season.name };
}

export function sendResults(force = false): Result {
	if (!resultsOpen()) return { ok: false, message: `Scores are final on ${resultsAt().slice(0, 10)}. Send results after that.` };
	if (!force && get('SELECT 1 FROM sync_state WHERE key = ?', SENT)) return { ok: false, message: 'Results were already sent. Choose Send again to repeat.' };
	let sent = 0;
	for (const u of all<{ id: number; login: string; name: string | null }>(
		`SELECT id, login, name FROM users WHERE blocked = 0 AND (login IN (SELECT author FROM pull_requests WHERE points > 0)
		OR login IN (SELECT c.contributor FROM claims c JOIN issues i ON i.id = c.issueId
			WHERE c.status = 'approved' AND i.state = 'closed'
				AND NOT EXISTS (
					SELECT 1 FROM pull_requests pr
					WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
						AND pr.author = c.contributor AND pr.points > 0
				))
		OR login IN (SELECT point_adjustments.login FROM point_adjustments) OR login IN (SELECT m.login FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved'))`
	)) {
		const c = certificateOf(u.login);
		const to = emailOf(u.id);
		if (!c || !to) continue;
		send(to, 'results', { name: u.name?.split(' ')[0] || u.login, points: c.points, rank: c.rank, mentor: c.mentored.length > 0, path: `/certificate/${u.login}` });
		sent++;
	}
	run("INSERT INTO sync_state (key, syncedAt) VALUES (?, strftime('%Y-%m-%dT%H:%M:%fZ')) ON CONFLICT (key) DO UPDATE SET syncedAt = excluded.syncedAt", SENT);
	return { ok: true, message: `Sent results to ${sent} people.` };
}
