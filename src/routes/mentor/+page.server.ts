import { canComment, isAdmin } from '#lib/server/auth.ts';
import { approveClaim, assignApprovedClaims, commentApprovedClaims, declineClaim, reassignClaim } from '#lib/server/claims.ts';
import { all } from '#lib/server/db.ts';
import { decideMentorRequest } from '#lib/server/mentor-requests.ts';
import { field, requireMentor, toAction } from '#lib/server/guards.ts';
import { activeClaimCount, avatarOf, inbox, mentoredProjectIds, pulls, standing } from '#lib/server/queries.ts';
import type { User } from '#lib/types.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const user = requireMentor(event);
	const everything = isAdmin(user) && event.url.searchParams.has('all');
	const ids = mentoredProjectIds(user.login, everything);
	const inList = ids.join(',') || '0';
	const logins = all<{ login: string }>(
		`SELECT DISTINCT c.contributor AS login FROM claims c JOIN issues i ON i.id = c.issueId WHERE i.projectId IN (${inList}) ORDER BY 1`
	);
	const approvedClaims = all<{
		id: number;
		project: string;
		number: number;
		title: string;
		url: string;
		contributor: string;
		ghAssigned: number;
		approvedAt: string;
	}>(
		`SELECT c.id, p.owner || '/' || p.repo AS project, i.number, i.title, i.url, c.contributor, c.ghAssigned,
			coalesce(c.decidedAt, c.createdAt) AS approvedAt
		FROM claims c
		JOIN issues i ON i.id = c.issueId
		JOIN projects p ON p.id = i.projectId
		WHERE c.status = 'approved' AND p.id IN (${inList})
		ORDER BY c.decidedAt DESC, c.id DESC`
	);
	return {
		canComment: canComment(user.id),
		admin: isAdmin(user),
		everything,
		inbox: inbox(ids),
		approvedClaims,
		prs: pulls(`state IN ('open', 'merged') AND projectId IN (${inList})`),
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
	assign: act(reassignClaim),
	approveMentor: async (event) => {
		const mentor = requireMentor(event);
		const [id] = await field(event.request, 'requestId');
		return toAction(decideMentorRequest(mentor, Number(id), true));
	},
	declineMentor: async (event) => {
		const mentor = requireMentor(event);
		const [id] = await field(event.request, 'requestId');
		return toAction(decideMentorRequest(mentor, Number(id), false));
	},
	syncAssignments: async (event) => {
		const mentor = requireMentor(event);
		return toAction(await assignApprovedClaims(mentor));
	},
	syncComments: async (event) => {
		const mentor = requireMentor(event);
		return toAction(await commentApprovedClaims(mentor));
	}
};
