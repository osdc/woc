import { c as isAdmin, n as canComment } from "../../../chunks/auth.js";
import { i as declineClaim, o as reassignClaim, t as approveClaim } from "../../../chunks/claims.js";
import { t as all } from "../../../chunks/db.js";
import { a as toAction, r as requireMentor, t as field } from "../../../chunks/guards.js";
import { c as mentoredProjectIds, f as pulls, h as standing, i as inbox, n as avatarOf, t as activeClaimCount } from "../../../chunks/queries.js";
// src/routes/mentor/+page.server.ts
var load = (event) => {
	const user = requireMentor(event);
	const ids = mentoredProjectIds(user.login, isAdmin(user));
	const inList = ids.join(",") || "0";
	const logins = all(`SELECT DISTINCT c.contributor AS login FROM claims c JOIN issues i ON i.id = c.issueId WHERE i.projectId IN (${inList}) ORDER BY 1`);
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
var act = (fn) => async (event) => {
	const mentor = requireMentor(event);
	const [claimId, login] = await field(event.request, "claimId", "login");
	return toAction(await fn(mentor, Number(claimId), login));
};
var actions = {
	approve: act(approveClaim),
	decline: act(declineClaim),
	assign: act(reassignClaim)
};
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map