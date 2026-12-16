import { n as fail } from "../../../chunks/exports.js";
import { p as usersWhere } from "../../../chunks/auth.js";
import { a as tx, i as run, r as get, t as all } from "../../../chunks/db.js";
import { n as emailOf, o as send } from "../../../chunks/mail.js";
import { i as linkMentorToProjects } from "../../../chunks/forms.js";
import { n as requireAdmin, t as field } from "../../../chunks/guards.js";
import { n as removeProject, t as addProject } from "../../../chunks/projects.js";
import { f as projects } from "../../../chunks/queries.js";
import { d as recoverReleasedClaimAs } from "../../../chunks/claims.js";
// src/routes/admin/+page.server.ts
var load = (event) => {
	requireAdmin(event);
	const counts = all(`SELECT 'users' AS k, count(*) AS n FROM users
		UNION ALL SELECT 'contributors', count(DISTINCT userId) FROM form_submissions WHERE form = 'contributor'
		UNION ALL SELECT 'mentors_' || mentorStatus, count(*) FROM users WHERE mentorStatus != 'none' GROUP BY mentorStatus
		UNION ALL SELECT 'projects_' || status, count(*) FROM projects GROUP BY status
		UNION ALL SELECT 'issues_open', count(*) FROM issues WHERE state = 'open'
		UNION ALL SELECT 'claims_' || status, count(*) FROM claims GROUP BY status
		UNION ALL SELECT 'prs_' || state, count(*) FROM pull_requests GROUP BY state
		UNION ALL SELECT 'sync_errors', count(*) FROM sync_state WHERE error IS NOT NULL`);
	return {
		pendingMentors: usersWhere("u.mentorStatus = 'pending'"),
		pendingProjects: projects("p.status = 'proposed'"),
		liveProjects: projects("p.status = 'approved'"),
		releasedClaims: all(`SELECT c.id, c.contributor, p.owner || '/' || p.repo AS repo, i.number, i.title, i.state
			FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
			WHERE c.status = 'released' AND (i.state = 'closed' OR EXISTS (
				SELECT 1 FROM pull_requests pr
				WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
					AND lower(pr.author) = lower(c.contributor) AND pr.state = 'merged'
			)) ORDER BY c.id DESC`),
		counts: Object.fromEntries(counts.map((r) => [r.k, r.n]))
	};
};
var notify = (userId, fn) => {
	const u = get("SELECT login, name FROM users WHERE id = ?", userId);
	if (u) fn(emailOf(userId), u.name?.split(" ")[0] || u.login);
};
var act = (fn) => async (event) => {
	requireAdmin(event);
	const id = Number((await field(event.request, "id"))[0]);
	if (!Number.isInteger(id) || id <= 0) return fail(400, { message: "Missing id." });
	tx(() => fn(id));
	return { success: true };
};
var actions = {
	approveMentor: act((id) => {
		run("UPDATE users SET mentorStatus = 'approved' WHERE id = ?", id);
		linkMentorToProjects(id);
		notify(id, (to, name) => send(to, "mentorApproved", { name }));
	}),
	rejectMentor: act((id) => run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id)),
	approveProject: act((id) => {
		run("UPDATE projects SET status = 'approved' WHERE id = ?", id);
		run("UPDATE users SET mentorStatus = 'approved' WHERE id = (SELECT proposedBy FROM projects WHERE id = ?)", id);
		const p = get("SELECT owner, repo, proposedBy FROM projects WHERE id = ?", id);
		if (p?.proposedBy) notify(p.proposedBy, (to, name) => send(to, "projectListed", {
			name,
			repo: `${p.owner}/${p.repo}`,
			path: `/projects/${p.owner}/${p.repo}`
		}));
	}),
	rejectProject: act(removeProject),
	recoverClaim: async (event) => {
		requireAdmin(event);
		const id = Number((await field(event.request, "id"))[0]);
		if (!Number.isInteger(id) || id <= 0) return fail(400, { message: "Missing id." });
		const result = recoverReleasedClaimAs("admin", id);
		return result.ok ? { success: true } : fail(result.status, { message: result.message });
	},
	addProject: async (event) => {
		requireAdmin(event);
		const [slug, difficulty, tagline, stack] = await field(event.request, "slug", "difficulty", "tagline", "stack");
		const r = addProject(slug, difficulty, tagline, stack);
		return r.ok ? { success: true } : fail(400, { message: r.message });
	}
};
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map