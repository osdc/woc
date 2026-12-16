import { all } from '../src/lib/server/db.ts';
import { leaderboard } from '../src/lib/server/queries.ts';
import { slugOf } from './layout.ts';

export type Event = { key: string; slug: string; at: string; text: string; channel: 'feed' | 'announcements' };

type Row = { id: number; owner: string; repo: string; number: number; title: string; url: string; login: string; extra: string | null; at: string };

const q = (sql: string, since: string) =>
	all<Row>(`SELECT x.*, p.owner, p.repo FROM (${sql}) x JOIN projects p ON p.id = x.projectId AND p.status = 'approved' WHERE x.at > ? ORDER BY x.at`, since);

export function feedEvents(since: string): Event[] {
	const claims = q(
		`SELECT c.id, i.projectId, i.number, i.title, i.url, c.contributor AS login, coalesce(i.difficulty, '') || '|' || coalesce(c.mentor, '') AS extra, c.decidedAt AS at
		FROM claims c JOIN issues i ON i.id = c.issueId WHERE c.status = 'approved'`,
		since
	).map((r) => {
		const [diff, mentor] = (r.extra ?? '|').split('|');
		return ev(`claim:${r.id}`, r, 'feed', `${r.login} claimed #${r.number} "${r.title}"${diff ? ` (${diff})` : ''}${mentor ? `, approved by ${mentor}` : ''}. ${r.url}`);
	});
	const opened = q(`SELECT id, projectId, number, title, url, author AS login, NULL AS extra, createdAt AS at FROM pull_requests`, since).map((r) =>
		ev(`pr:${r.id}`, r, 'feed', `${r.login} opened PR #${r.number} "${r.title}". ${r.url}`)
	);
	const merged = q(`SELECT id, projectId, number, title, url, author AS login, points AS extra, mergedAt AS at FROM pull_requests WHERE mergedAt IS NOT NULL`, since).map((r) =>
		ev(`merge:${r.id}`, r, 'feed', `PR #${r.number} by ${r.login} merged${Number(r.extra) > 0 ? `, ${r.extra} points` : ''}. ${r.url}`)
	);
	return [...claims, ...opened, ...merged].sort((a, b) => a.at.localeCompare(b.at));
}

const ev = (key: string, r: Row, channel: Event['channel'], text: string): Event => ({ key, slug: slugOf(r), at: r.at, channel, text });

export const projectEvent = (p: { id: number; owner: string; repo: string; tagline: string }): Event => ({
	key: `project:${p.id}`,
	slug: slugOf(p),
	at: '',
	channel: 'announcements',
	text: `New project: ${p.owner}/${p.repo}${p.tagline ? `. ${p.tagline}` : ''}. Join it with /join or in #find-a-project.`
});

export const leaderboardText = (rows = leaderboard(15)) =>
	rows.length
		? `Leaderboard, top ${rows.length}\n\`\`\`\n${rows.map((r, i) => `${String(i + 1).padStart(2)}. ${r.login.padEnd(24)} ${String(r.points).padStart(4)} pts  ${r.merged} merged`).join('\n')}\n\`\`\``
		: 'Leaderboard: no merged pull requests yet.';

const PROJ = "lower(p.owner || '/' || p.repo)";
const MENTORED = "FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved' WHERE m.login = ?";

export const linkedUsers = () => all<{ id: number; login: string; discordId: string; blocked: number }>('SELECT id, login, discordId, blocked FROM users WHERE discordId IS NOT NULL');

export const wantedRoles = (u: { id: number; login: string; blocked: number }) =>
	u.blocked
		? []
		: all<{ k: string }>(
				`SELECT 'role:contributor' AS k FROM form_submissions WHERE userId = ? AND form = 'contributor'
				UNION SELECT 'role:mentor' FROM users WHERE id = ? AND mentorStatus = 'approved'
				UNION SELECT 'role:mentor' ${MENTORED}
				UNION SELECT 'role:mentor:' || ${PROJ} ${MENTORED}
				UNION SELECT 'role:proj:' || ${PROJ} ${MENTORED}
				UNION SELECT 'role:proj:' || ${PROJ} FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
					WHERE c.contributor = ? AND c.status = 'approved'`,
				u.id, u.id, u.login, u.login, u.login, u.login
			).map((r) => r.k);
