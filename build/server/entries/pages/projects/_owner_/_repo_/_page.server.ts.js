import { t as error } from "../../../../../chunks/exports.js";
import { a as claimIssue } from "../../../../../chunks/claims.js";
import { a as toAction, i as requireUser, t as field } from "../../../../../chunks/guards.js";
import { a as requestToMentor, r as mentorAsk } from "../../../../../chunks/mentor-requests.js";
import { d as projectBySlug, o as issues, r as claims } from "../../../../../chunks/queries.js";
// src/routes/projects/[owner]/[repo]/+page.server.ts
var load = ({ params, locals }) => {
	const project = projectBySlug(params.owner, params.repo);
	if (!project) error(404, "Project not found");
	return {
		project,
		mentorAsk: mentorAsk(locals.user ?? null, project.id),
		issues: issues("projectId = ?", project.id),
		myClaims: locals.user ? claims("c.contributor = ? AND c.issueId IN (SELECT id FROM issues WHERE projectId = ?)", locals.user.login, project.id) : []
	};
};
var actions = {
	claim: async (event) => {
		const user = requireUser(event);
		const [issueId] = await field(event.request, "issueId");
		return toAction(claimIssue(user, Number(issueId)));
	},
	mentor: async (event) => {
		const user = requireUser(event);
		const project = projectBySlug(event.params.owner, event.params.repo);
		if (!project) error(404, "Project not found");
		const r = toAction(requestToMentor(user, project.id));
		return "success" in r ? {
			...r,
			asked: true
		} : r;
	}
};
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map