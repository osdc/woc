import { canComment, isAdmin } from '#lib/server/auth.ts';
import { approveClaim, declineClaim, reassignClaim } from '#lib/server/claims.ts';
import { all } from '#lib/server/db.ts';
import { field, requireMentor, toAction } from '#lib/server/guards.ts';
import { activeClaimCount, avatarOf, inbox, mentoredProjectIds, pulls, standing } from '#lib/server/queries.ts';
import type { User } from '#lib/types.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const user = requireMentor(event);
	const ids = mentoredProjectIds(user.login, isAdmin(user));
	const inList = ids.join(',') || '0';
	const logins = all<{ login: string }>(
		`SELECT DISTINCT c.contributor AS login FROM claims c JOIN issues i ON i.id = c.issueId WHERE i.projectId IN (${inList}) ORDER BY 1`
	);
	return {
		canComment: canComment(user.id),
		inbox: inbox(ids),
		prs: pulls(`state = 'open' AND projectId IN (${inList})`),
		contributors: logins.map(({ login }) => ({
			login,
			avatarUrl: avatarOf(login),
			points: standing(login).points,
			activeClaims: activeClaimCount(login)
		}))
	};
};

type Result = Parameters<typeof toAction>[0];

const act =
	(fn: (mentor: User, claimId: number, login: string) => Result | Promise<Result>): Actions[string] =>
	async (event) => {
		const mentor = requireMentor(event);
		const [claimId, login] = await field(event.request, 'claimId', 'login');
		return toAction(await fn(mentor, Number(claimId), login));
	};

export const actions: Actions = {
	approve: act(approveClaim),
	decline: act(declineClaim),
	assign: act(reassignClaim)
};
