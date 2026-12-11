import { n as emailOf, o as send } from "./mail.js";
import { c as isAdmin, f as userByLogin, r as commentTokenOf } from "./auth.js";
import { a as tx, i as run, r as get } from "./db.js";
import { t as comment } from "./github.js";
import { l as mentorsProject, t as activeClaimCount } from "./queries.js";
import { r as claimBlocker, t as rulesNow } from "./settings.js";
// src/lib/server/claims.ts
var fail = (status, message) => ({
	ok: false,
	status,
	message
});
var hasApplied = (userId) => !!get("SELECT 1 FROM form_submissions WHERE userId = ? AND form = 'contributor'", userId);
function claimIssue(user, issueId) {
	const issue = get(`SELECT i.state, i.claimedBy, i.projectId FROM issues i JOIN projects p ON p.id = i.projectId
		WHERE i.id = ? AND p.status = 'approved'`, issueId);
	if (!issue) return fail(404, "Issue not found.");
	return tx(() => {
		const err = claimBlocker({
			blocked: !!get("SELECT 1 FROM users WHERE id = ? AND blocked = 1", user.id),
			applied: hasApplied(user.id),
			issueOpen: issue.state === "open",
			claimedBy: issue.claimedBy,
			alreadyClaimed: !!get("SELECT 1 FROM claims WHERE issueId = ? AND contributor = ? AND status IN ('pending', 'approved')", issueId, user.login),
			activeClaims: activeClaimCount(user.login),
			max: rulesNow().maxClaims
		});
		if (err) return fail(400, err);
		run("INSERT INTO claims (issueId, contributor) VALUES (?, ?)", issueId, user.login);
		return { ok: true };
	});
}
var loadClaim = (claimId) => get(`SELECT c.id, c.issueId, c.contributor, c.status, i.number, i.claimedBy, i.state, p.owner, p.repo, p.id AS projectId
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId WHERE c.id = ?`, claimId);
function loadForMentor(mentor, claimId) {
	const c = loadClaim(claimId);
	if (!c) return fail(404, "Claim not found.");
	if (!isAdmin(mentor) && !mentorsProject(mentor.login, c.projectId)) return fail(403, "You do not mentor this project.");
	return c;
}
async function announce(token, c, text) {
	if (!token) return null;
	try {
		await comment(c.owner, c.repo, c.number, text, token);
		return null;
	} catch (e) {
		return fail(502, `Could not comment on GitHub: ${e.message}`);
	}
}
var tokenOfLogin = (login) => {
	const u = userByLogin(login);
	return u ? commentTokenOf(u.id) : null;
};
function assignTx(c, mentor, login, claimId) {
	tx(() => {
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE issueId = ? AND status = 'approved'", c.issueId);
		run(`UPDATE claims SET status = 'declined', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ')
			WHERE issueId = ? AND status = 'pending' AND id IS NOT ?`, mentor, c.issueId, claimId);
		if (claimId) run("UPDATE claims SET status = 'approved', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", mentor, claimId);
		else run("INSERT INTO claims (issueId, contributor, mentor, status, decidedAt) VALUES (?, ?, ?, 'approved', strftime('%Y-%m-%dT%H:%M:%fZ'))", c.issueId, login, mentor);
		run("UPDATE issues SET claimedBy = ? WHERE id = ?", login, c.issueId);
	});
}
async function approve(c, mentor, token) {
	if (c.status !== "pending") return fail(400, "This claim was already handled.");
	if (c.state !== "open") return fail(400, "This issue is closed.");
	const err = await announce(token, c, `Assigned to @${c.contributor} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor, c.contributor, c.id);
	const u = get("SELECT id, name FROM users WHERE login = ?", c.contributor);
	if (u) send(emailOf(u.id), "claimApproved", {
		name: u.name?.split(" ")[0] || c.contributor,
		repo: `${c.owner}/${c.repo}`,
		number: c.number,
		mentor
	});
	return { ok: true };
}
function decline(c, mentor) {
	if (c.status !== "pending") return fail(400, "This claim was already handled.");
	run("UPDATE claims SET status = 'declined', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", mentor, c.id);
	return { ok: true };
}
async function approveClaim(mentor, claimId) {
	const c = loadForMentor(mentor, claimId);
	return "ok" in c ? c : approve(c, mentor.login, commentTokenOf(mentor.id));
}
function declineClaim(mentor, claimId) {
	const c = loadForMentor(mentor, claimId);
	return "ok" in c ? c : decline(c, mentor.login);
}
async function approveClaimAs(login, claimId) {
	const c = loadClaim(claimId);
	return c ? approve(c, login, tokenOfLogin(login)) : fail(404, "Claim not found.");
}
function declineClaimAs(login, claimId) {
	const c = loadClaim(claimId);
	return c ? decline(c, login) : fail(404, "Claim not found.");
}
async function reassign(c, mentor, token, login) {
	const target = userByLogin(login.replace(/^@/, "").trim());
	if (!target) return fail(404, "That GitHub user has not signed in to Winter of Code yet.");
	if (c.state !== "open") return fail(400, "This issue is closed.");
	if (get("SELECT 1 FROM users WHERE id = ? AND blocked = 1", target.id)) return fail(400, `@${target.login} is blocked.`);
	if (target.login.toLowerCase() === c.claimedBy?.toLowerCase()) return fail(400, `Already assigned to @${target.login}.`);
	const max = rulesNow().maxClaims;
	if (activeClaimCount(target.login) >= max) return fail(400, `@${target.login} already holds ${max} active claims.`);
	const err = await announce(token, c, `Reassigned to @${target.login} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor, target.login, null);
	send(emailOf(target.id), "claimApproved", {
		name: target.name?.split(" ")[0] || target.login,
		repo: `${c.owner}/${c.repo}`,
		number: c.number,
		mentor
	});
	return { ok: true };
}
async function reassignClaim(mentor, claimId, login) {
	const c = loadForMentor(mentor, claimId);
	return "ok" in c ? c : reassign(c, mentor.login, commentTokenOf(mentor.id), login);
}
async function reassignClaimAs(actor, claimId, login) {
	const c = loadClaim(claimId);
	return c ? reassign(c, actor, tokenOfLogin(actor), login) : fail(404, "Claim not found.");
}
function release(claimId, contributor) {
	const c = get("SELECT issueId, status, contributor FROM claims WHERE id = ? AND contributor = coalesce(?, contributor)", claimId, contributor ?? null);
	if (!c || !["pending", "approved"].includes(c.status)) return fail(404, "No active claim to release.");
	tx(() => {
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", claimId);
		if (c.status === "approved") run("UPDATE issues SET claimedBy = NULL WHERE id = ? AND claimedBy = ?", c.issueId, c.contributor);
	});
	return { ok: true };
}
var releaseClaim = (user, claimId) => release(claimId, user.login);
var releaseClaimAs = (claimId) => release(claimId);
export { declineClaimAs as a, releaseClaim as c, declineClaim as i, releaseClaimAs as l, approveClaimAs as n, reassignClaim as o, claimIssue as r, reassignClaimAs as s, approveClaim as t };

//# sourceMappingURL=claims.js.map