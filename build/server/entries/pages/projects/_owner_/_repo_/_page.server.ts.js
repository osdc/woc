import { t as error } from "../../../../../chunks/exports.js";
import { r as claimIssue } from "../../../../../chunks/claims.js";
import { a as toAction, i as requireUser, t as field } from "../../../../../chunks/guards.js";
import { o as issues, r as claims, u as projectBySlug } from "../../../../../chunks/queries.js";
// src/routes/projects/[owner]/[repo]/+page.server.ts
var load = ({ params, locals }) => {
	const project = projectBySlug(params.owner, params.repo);
	if (!project) error(404, "Project not found");
	return {
		project,
		issues: issues("projectId = ?", project.id),
		myClaims: locals.user ? claims("c.contributor = ? AND c.issueId IN (SELECT id FROM issues WHERE projectId = ?)", locals.user.login, project.id) : []
	};
};
var actions = { claim: async (event) => {
	const user = requireUser(event);
	const [issueId] = await field(event.request, "issueId");
	return toAction(claimIssue(user, Number(issueId)));
} };
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map