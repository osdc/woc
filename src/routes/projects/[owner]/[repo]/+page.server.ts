import { error } from '@sveltejs/kit';
import { claimIssue } from '#lib/server/claims.ts';
import { field, requireUser, toAction } from '#lib/server/guards.ts';
import { mentorAsk, requestToMentor } from '#lib/server/mentor-requests.ts';
import { claims, issues, projectBySlug } from '#lib/server/queries.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const project = projectBySlug(params.owner, params.repo);
	if (!project) error(404, 'Project not found');
	return {
		project,
		mentorAsk: mentorAsk(locals.user ?? null, project.id),
		issues: issues('projectId = ?', project.id),
		myClaims: locals.user
			? claims('c.contributor = ? AND c.issueId IN (SELECT id FROM issues WHERE projectId = ?)', locals.user.login, project.id)
			: []
	};
};

export const actions: Actions = {
	claim: async (event) => {
		const user = requireUser(event);
		const [issueId] = await field(event.request, 'issueId');
		return toAction(claimIssue(user, Number(issueId)));
	},
	mentor: async (event) => {
		const user = requireUser(event);
		const project = projectBySlug(event.params.owner, event.params.repo);
		if (!project) error(404, 'Project not found');
		const r = toAction(requestToMentor(user, project.id));
		return 'success' in r ? { ...r, asked: true } : r;
	}
};
