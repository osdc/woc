import { c as isAdmin, n as canComment } from "../../../chunks/auth.js";
import { i as assignApprovedClaims, l as reassignClaim, n as approveClaim, o as commentApprovedClaims, s as declineClaim } from "../../../chunks/claims.js";
import { t as all } from "../../../chunks/db.js";
import { t as decideMentorRequest } from "../../../chunks/mentor-requests.js";
import { a as toAction, r as requireMentor, t as field } from "../../../chunks/guards.js";
import { c as mentoredProjectIds, g as standing, i as inbox, n as avatarOf, p as pulls, t as activeClaimCount } from "../../../chunks/queries.js";
// src/routes/mentor/+page.server.ts
var load = (event) => {
	const user = requireMentor(event);
	const everything = isAdmin(user) && event.url.searchParams.has("all");
	const ids = mentoredProjectIds(user.login, everything);
	const inList = ids.join(",") || "0";
	const logins = all(`SELECT DISTINCT c.contributor AS login FROM claims c JOIN issues i ON i.id = c.issueId WHERE i.projectId IN (${inList}) ORDER BY 1`);
	const approvedClaims = all(`SELECT c.id, p.owner || '/' || p.repo AS project, i.number, i.title, i.url, c.contributor, c.ghAssigned,
			coalesce(c.decidedAt, c.createdAt) AS approvedAt
		FROM claims c
		JOIN issues i ON i.id = c.issueId
		JOIN projects p ON p.id = i.projectId
		WHERE c.status = 'approved' AND p.id IN (${inList})
		ORDER BY c.decidedAt DESC, c.id DESC`);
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
var act = (fn) => async (event) => {
	const mentor = requireMentor(event);
	const [claimId, login] = await field(event.request, "claimId", "login");
	return toAction(await fn(mentor, Number(claimId), login));
};
var actions = {
	approve: act(approveClaim),
	decline: act(declineClaim),
	assign: act(reassignClaim),
	approveMentor: async (event) => {
		const mentor = requireMentor(event);
		const [id] = await field(event.request, "requestId");
		return toAction(decideMentorRequest(mentor, Number(id), true));
	},
	declineMentor: async (event) => {
		const mentor = requireMentor(event);
		const [id] = await field(event.request, "requestId");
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
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map