import { error } from '@sveltejs/kit';
import { claimIssue } from '#lib/server/claims.ts';
import { field, requireUser, toAction } from '#lib/server/guards.ts';
import { claims, issues, projectBySlug } from '#lib/server/queries.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const project = projectBySlug(params.owner, params.repo);
	if (!project) error(404, 'Project not found');
	return {
		project,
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
	}
};
