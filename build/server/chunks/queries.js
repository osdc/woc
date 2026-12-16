import { a as inWindow, c as scorePrs, d as season, t as rulesNow } from "./settings.js";
import { i as run, r as get, t as all } from "./db.js";
// src/lib/server/queries.ts
var avatarOf = (login) => get("SELECT avatarUrl FROM users WHERE login = ? AND avatarUrl != ''", login)?.avatarUrl ?? `https://github.com/${login}.png`;
var PROJECT_SQL = `SELECT p.id, p.owner, p.repo, p.tagline, p.description, p.language, p.stack, p.areas, p.source,
	p.difficulty, p.stars, p.setup, p.status,
	(SELECT json_group_array(login) FROM project_mentors m WHERE m.projectId = p.id) AS mentors,
	(SELECT count(*) FROM issues i WHERE i.projectId = p.id AND i.state = 'open') AS openIssues
	FROM projects p`;
var toProject = (r) => ({
	...r,
	mentors: JSON.parse(r.mentors),
	areas: r.areas ? r.areas.split(",") : []
});
var projects = (where = "p.status = 'approved'", ...p) => all(`${PROJECT_SQL} WHERE ${where} ORDER BY p.source = 'org' DESC, p.stars DESC, p.id`, ...p).map(toProject);
var projectBySlug = (owner, repo) => projects("p.owner = ? AND p.repo = ? AND p.status = 'approved'", owner, repo)[0] ?? null;
var ISSUE_SQL = `SELECT id, projectId, number, title, body, url, state, difficulty, labels, author, claimedBy, githubAssignees, updatedAt FROM issues`;
var toIssue = (r) => ({
	...r,
	labels: JSON.parse(r.labels),
	githubAssignees: JSON.parse(r.githubAssignees)
});
var issues = (where, ...p) => all(`${ISSUE_SQL} WHERE ${where} ORDER BY curated DESC, CASE WHEN curated = 1 THEN id END ASC, state = 'open' DESC, updatedAt DESC`, ...p).map(toIssue);
var issueById = (id) => issues("id = ?", id)[0] ?? null;
var CLAIM_SQL = "SELECT c.id, c.issueId, c.contributor, c.mentor, c.status, c.ghAssigned, c.createdAt FROM claims c";
var claims = (where, ...p) => all(`${CLAIM_SQL} WHERE ${where} ORDER BY c.createdAt DESC`, ...p).map((c) => ({ ...c }));
var activeClaimCount = (login) => get(`SELECT count(*) AS n FROM claims c JOIN issues i ON i.id = c.issueId
		WHERE c.contributor = ? AND c.status IN ('pending', 'approved') AND i.state = 'open'
			AND NOT EXISTS (
				SELECT 1 FROM pull_requests pr
				WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
					AND pr.author = c.contributor AND pr.points > 0
			)`, login).n;
var PR_SQL = `SELECT id, projectId, number, title, url, author, state, reviewState, linkedIssue, points, mergedAt, createdAt, updatedAt FROM pull_requests`;
var pulls = (where, ...p) => all(`${PR_SQL} WHERE ${where} ORDER BY updatedAt DESC`, ...p).map((r) => ({ ...r }));
var leaderboard = (limit = 100) => {
	const points = rulesNow().points;
	return all(`SELECT u.login, coalesce(nullif(u.avatarUrl, ''), 'https://github.com/' || u.login || '.png') AS avatarUrl,
		sum(s.merged) AS merged, sum(s.points) AS points
		FROM (SELECT pr.author AS login, 1 AS merged, pr.points, pr.mergedAt AS at
			FROM pull_requests pr JOIN projects p ON p.id = pr.projectId AND p.status = 'approved' WHERE pr.points > 0
			UNION ALL SELECT c.contributor, 1,
				CASE i.difficulty WHEN 'easy' THEN ? WHEN 'medium' THEN ? WHEN 'hard' THEN ? ELSE ? END, i.updatedAt
			FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
			WHERE c.status = 'approved' AND i.state = 'closed'
				AND NOT EXISTS (
					SELECT 1 FROM pull_requests pr
					WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
						AND pr.author = c.contributor AND pr.points > 0
				)
			UNION ALL SELECT login, 0, points, NULL FROM point_adjustments) s
		JOIN users u ON u.login = s.login AND u.blocked = 0
		GROUP BY u.id HAVING sum(s.points) > 0 ORDER BY points DESC, merged DESC, min(s.at) LIMIT ?`, points.easy, points.medium, points.hard, points.easy, limit).map((r) => ({ ...r }));
};
function standing(login) {
	const rows = leaderboard(1e5);
	const i = rows.findIndex((r) => r.login.toLowerCase() === login.toLowerCase());
	return {
		points: i < 0 ? 0 : rows[i].points,
		rank: i < 0 ? null : i + 1
	};
}
var stats = () => ({ ...get(`SELECT
			(SELECT count(*) FROM (SELECT login FROM users WHERE mentorStatus = 'approved'
				UNION SELECT m.login FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved')) AS mentors,
			(SELECT count(DISTINCT userId) FROM form_submissions WHERE form = 'contributor') AS contributors,
			(SELECT count(*) FROM projects WHERE status = 'approved') AS projects,
			(SELECT count(*) FROM pull_requests WHERE points > 0) AS mergedPrs`) });
var mentoredProjectIds = (login, admin) => all(admin ? "SELECT id FROM projects WHERE status = 'approved'" : "SELECT p.id FROM projects p JOIN project_mentors m ON m.projectId = p.id WHERE m.login = ? AND p.status = 'approved'", ...admin ? [] : [login]).map((r) => r.id);
var mentorsProject = (login, projectId) => !!get("SELECT 1 FROM project_mentors WHERE projectId = ? AND login = ?", projectId, login);
function inbox(projectIds) {
	if (!projectIds.length) return [];
	const ids = projectIds.join(",");
	const slug = "p.owner || '/' || p.repo";
	const dayAgo = (/* @__PURE__ */ new Date(Date.now() - 864e5)).toISOString();
	const weekAgo = (/* @__PURE__ */ new Date(Date.now() - 6048e5)).toISOString();
	return all(`SELECT 'claim' AS kind, c.id, ${slug} AS project, i.title, c.contributor AS "from", 1 AS unread, c.createdAt, i.url
			FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId
			WHERE c.status = 'pending' AND p.id IN (${ids})
		UNION ALL
		SELECT 'mentor_request', r.id, ${slug}, 'Co-mentor ' || ${slug}, r.login, 1, r.createdAt, 'https://github.com/' || r.login
			FROM mentor_requests r JOIN projects p ON p.id = r.projectId
			WHERE r.status = 'pending' AND p.id IN (${ids})
		UNION ALL
		SELECT 'new_issue', i.id, ${slug}, i.title, i.author, i.createdAt > ?, i.createdAt, i.url
			FROM issues i JOIN projects p ON p.id = i.projectId
			WHERE i.state = 'open' AND i.claimedBy IS NULL AND i.githubAssignees = '[]' AND i.createdAt > ? AND p.id IN (${ids})
		UNION ALL
		SELECT 'pr_review', pr.id, ${slug}, pr.title, pr.author, pr.reviewState = 'none', pr.updatedAt, pr.url
			FROM pull_requests pr JOIN projects p ON p.id = pr.projectId
			WHERE pr.state = 'open' AND pr.reviewState != 'approved' AND p.id IN (${ids})
		ORDER BY 7 DESC`, dayAgo, weekAgo).map((r) => ({
		...r,
		unread: !!r.unread
	}));
}
function rescore(projectId) {
	const issues = /* @__PURE__ */ new Map();
	for (const r of all(`SELECT i.number, i.difficulty, i.claimedBy, group_concat(c.contributor) approved FROM issues i
		 LEFT JOIN claims c ON c.issueId = i.id AND c.status = 'approved' WHERE i.projectId = ? GROUP BY i.id`, projectId)) issues.set(r.number, {
		difficulty: r.difficulty,
		owners: new Set([r.claimedBy, ...r.approved?.split(",") ?? []].filter(Boolean).map((x) => x.toLowerCase()))
	});
	const prs = all("SELECT id, author, state, mergedAt, linkedIssue, points, createdAt FROM pull_requests WHERE projectId = ?", projectId);
	const blocked = new Set(all("SELECT lower(login) AS login FROM users WHERE blocked = 1").map((u) => u.login));
	const scores = scorePrs(prs.filter((pr) => !blocked.has(pr.author.toLowerCase())), issues, season, rulesNow().points);
	for (const pr of prs) if ((scores.get(pr.id) ?? 0) !== pr.points) run("UPDATE pull_requests SET points = ? WHERE id = ?", scores.get(pr.id) ?? 0, pr.id);
}
var rescoreAll = () => all("SELECT id FROM projects").forEach((p) => rescore(p.id));
function prNote(pr) {
	if (pr.points > 0 || pr.state === "closed") return "";
	if (get("SELECT 1 FROM users WHERE login = ? AND blocked = 1", pr.author)) return `@${pr.author} is blocked.`;
	if (pr.linkedIssue == null) return "Not linked to an issue. Add \"Fixes #<issue number>\" to the description.";
	if (!get("SELECT 1 FROM issues WHERE projectId = ? AND number = ?", pr.projectId, pr.linkedIssue)) return `Issue #${pr.linkedIssue} is not part of this project on Winter of Code.`;
	const i = get("SELECT claimedBy FROM issues WHERE projectId = ? AND number = ?", pr.projectId, pr.linkedIssue);
	if (!get("SELECT 1 FROM claims c JOIN issues x ON x.id = c.issueId WHERE x.projectId = ? AND x.number = ? AND c.status = 'approved' AND c.contributor = ? COLLATE NOCASE", pr.projectId, pr.linkedIssue, pr.author) && i.claimedBy?.toLowerCase() !== pr.author.toLowerCase()) return `@${pr.author} is not the approved claimant of #${pr.linkedIssue}${i.claimedBy ? ` (@${i.claimedBy} is)` : ""}. Claim it on the site first.`;
	if (pr.state === "open") return "";
	if (pr.mergedAt && !inWindow({
		mergedAt: pr.mergedAt,
		createdAt: pr.createdAt
	}, season)) return "Merged outside the coding window.";
	return "Another pull request already scored this issue.";
}
export { stats as _, issueById as a, mentoredProjectIds as c, projectBySlug as d, projects as f, standing as g, rescoreAll as h, inbox as i, mentorsProject as l, rescore as m, avatarOf as n, issues as o, pulls as p, claims as r, leaderboard as s, activeClaimCount as t, prNote as u };

//# sourceMappingURL=queries.js.map