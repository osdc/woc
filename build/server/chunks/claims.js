import { n as emailOf, o as send } from "./mail.js";
import { c as isAdmin, f as userByLogin, r as commentTokenOf } from "./auth.js";
import { a as tx, i as run, r as get, t as all } from "./db.js";
import { a as unassignIssue, i as hasIssueComment, n as comment, t as assignIssue } from "./github.js";
import { l as mentorsProject, m as rescore, t as activeClaimCount } from "./queries.js";
import { r as claimBlocker, t as rulesNow } from "./settings.js";
// src/lib/server/claims.ts
var fail = (status, message) => ({
	ok: false,
	status,
	message
});
var hasApplied = (userId) => !!get("SELECT 1 FROM form_submissions WHERE userId = ? AND form = 'contributor'", userId);
function claimIssue(user, issueId) {
	const issue = get(`SELECT i.state, i.claimedBy, i.githubAssignees, i.projectId FROM issues i JOIN projects p ON p.id = i.projectId
		WHERE i.id = ? AND p.status = 'approved'`, issueId);
	if (!issue) return fail(404, "Issue not found.");
	return tx(() => {
		const err = claimBlocker({
			blocked: !!get("SELECT 1 FROM users WHERE id = ? AND blocked = 1", user.id),
			applied: hasApplied(user.id),
			issueOpen: issue.state === "open",
			claimedBy: issue.claimedBy,
			githubAssignees: JSON.parse(issue.githubAssignees),
			alreadyClaimed: !!get("SELECT 1 FROM claims WHERE issueId = ? AND contributor = ? AND status IN ('pending', 'approved')", issueId, user.login),
			activeClaims: activeClaimCount(user.login),
			max: rulesNow().maxClaims
		});
		if (err) return fail(400, err);
		run("INSERT INTO claims (issueId, contributor) VALUES (?, ?)", issueId, user.login);
		return { ok: true };
	});
}
var loadClaim = (claimId) => get(`SELECT c.id, c.issueId, c.contributor, c.status, c.ghAssigned, i.number, i.claimedBy, i.state, p.owner, p.repo, p.id AS projectId
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId WHERE c.id = ?`, claimId);
function loadForMentor(mentor, claimId) {
	const c = loadClaim(claimId);
	if (!c) return fail(404, "Claim not found.");
	if (!isAdmin(mentor) && !mentorsProject(mentor.login, c.projectId)) return fail(403, "You do not mentor this project.");
	return c;
}
var warn = (c, e) => console.warn(`[assign] ${c.owner}/${c.repo}#${c.number}: ${e.message}`);
function projectToken(projectId, first) {
	if (first) return first;
	for (const { id } of all("SELECT u.id FROM project_mentors m JOIN users u ON u.login = m.login COLLATE NOCASE WHERE m.projectId = ? AND u.canComment = 1", projectId)) {
		const t = commentTokenOf(id);
		if (t) return t;
	}
	return null;
}
async function syncAssignee(c, login, token) {
	let ok = false;
	if (token) try {
		ok = await assignIssue(c.owner, c.repo, c.number, login, token);
	} catch (e) {
		warn(c, e);
	}
	run("UPDATE claims SET ghAssigned = ?, ghTriedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE issueId = ? AND contributor = ? AND status = 'approved'", ok ? 1 : 0, c.issueId, login);
	return ok;
}
var assignmentComment = (verb, login, assigned) => `${verb} to @${login} for OSDC Winter of Code.${assigned ? "" : ` @${login}, please leave a comment on this issue so GitHub lets us assign it to you.`}`;
async function commentOnce(c, login, token, assigned) {
	const body = assignmentComment("Assigned", login, assigned);
	const bodies = ["Assigned", "Reassigned"].flatMap((verb) => [assignmentComment(verb, login, assigned), assignmentComment(verb, login, !assigned)]);
	if (await hasIssueComment(c.owner, c.repo, c.number, bodies, token)) return false;
	await comment(c.owner, c.repo, c.number, body, token);
	return true;
}
async function publish(c, login, actorToken, verb, previous = null) {
	const token = projectToken(c.projectId, actorToken);
	if (token && previous) await unassignIssue(c.owner, c.repo, c.number, previous, token).catch((e) => warn(c, e));
	const ok = await syncAssignee(c, login, token);
	if (!token) return;
	const body = assignmentComment(verb, login, ok);
	const alternate = assignmentComment(verb, login, !ok);
	try {
		if (!await hasIssueComment(c.owner, c.repo, c.number, [body, alternate], token)) await comment(c.owner, c.repo, c.number, body, token);
	} catch (e) {
		warn(c, e);
	}
}
var APPROVED_SQL = `SELECT c.id, c.issueId, c.contributor, c.status, c.ghAssigned, i.number, i.claimedBy, i.state, p.owner, p.repo, p.id AS projectId
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId
	WHERE c.status = 'approved' AND p.status = 'approved'`;
var UNASSIGNED_SQL = `${APPROVED_SQL} AND c.ghAssigned = 0 AND i.state = 'open'`;
async function retry(claims, first = null) {
	const tokens = /* @__PURE__ */ new Map();
	let assigned = 0;
	const waiting = [];
	for (const c of claims) {
		if (!tokens.has(c.projectId)) tokens.set(c.projectId, projectToken(c.projectId, first));
		if (await syncAssignee(c, c.contributor, tokens.get(c.projectId))) assigned++;
		else waiting.push(`@${c.contributor} on ${c.owner}/${c.repo}#${c.number}`);
	}
	return {
		assigned,
		waiting
	};
}
var retryAssignments = () => retry(all(`${UNASSIGNED_SQL} AND (c.ghTriedAt IS NULL OR i.updatedAt > c.ghTriedAt)`));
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
	rescore(c.projectId);
}
async function approve(c, mentor, token) {
	if (c.status !== "pending") return fail(400, "This claim was already handled.");
	if (c.state !== "open") return fail(400, "This issue is closed.");
	assignTx(c, mentor, c.contributor, c.id);
	await publish(c, c.contributor, token, "Assigned");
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
async function assignApprovedClaims(mentor) {
	const { assigned, waiting } = await retry(all(UNASSIGNED_SQL).filter((c) => isAdmin(mentor) || mentorsProject(mentor.login, c.projectId)), commentTokenOf(mentor.id));
	return waiting.length ? fail(400, `Assigned ${assigned} on GitHub. Still waiting for a comment on the issue from: ${waiting.join(", ")}.`) : { ok: true };
}
async function commentApprovedClaims(mentor) {
	const claims = all(APPROVED_SQL).filter((c) => isAdmin(mentor) || mentorsProject(mentor.login, c.projectId));
	let posted = 0;
	let skipped = 0;
	const errors = [];
	for (const c of claims) {
		const token = projectToken(c.projectId, commentTokenOf(mentor.id));
		if (!token) {
			errors.push(`@${c.contributor} on ${c.owner}/${c.repo}#${c.number}: no GitHub comment access`);
			continue;
		}
		try {
			if (await commentOnce(c, c.contributor, token, c.ghAssigned === 1)) posted++;
			else skipped++;
		} catch (e) {
			errors.push(`@${c.contributor} on ${c.owner}/${c.repo}#${c.number}: ${e.message}`);
		}
	}
	if (errors.length) return fail(502, `Posted ${posted} comment${posted === 1 ? "" : "s"}; ${skipped} already existed. ${errors.join("; ")}`);
	return { ok: true };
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
	assignTx(c, mentor, target.login, null);
	await publish(c, target.login, token, "Reassigned", c.claimedBy);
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
async function unassignReleased(claimId) {
	const c = loadClaim(claimId);
	const token = c && projectToken(c.projectId, null);
	if (c && token) await unassignIssue(c.owner, c.repo, c.number, c.contributor, token).catch((e) => warn(c, e));
}
function release(claimId, contributor) {
	const c = get(`SELECT c.issueId, i.projectId, c.status, c.contributor
		FROM claims c JOIN issues i ON i.id = c.issueId
		WHERE c.id = ? AND c.contributor = coalesce(?, c.contributor)`, claimId, contributor ?? null);
	if (!c || !["pending", "approved"].includes(c.status)) return fail(404, "No active claim to release.");
	tx(() => {
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", claimId);
		if (c.status === "approved") run("UPDATE issues SET claimedBy = NULL WHERE id = ? AND claimedBy = ?", c.issueId, c.contributor);
	});
	if (c.status === "approved") rescore(c.projectId);
	if (c.status === "approved") unassignReleased(claimId);
	return { ok: true };
}
var releaseClaim = (user, claimId) => release(claimId, user.login);
var releaseClaimAs = (claimId) => release(claimId);
function recoverReleasedClaimAs(actor, claimId) {
	const c = get(`SELECT c.issueId, c.contributor, c.mentor, i.projectId, i.number, i.state, i.claimedBy
		FROM claims c JOIN issues i ON i.id = c.issueId
		WHERE c.id = ? AND c.status = 'released'`, claimId);
	if (!c) return fail(404, "Released claim not found.");
	if (c.state !== "closed" && !get(`SELECT 1 FROM pull_requests
			WHERE projectId = ? AND linkedIssue = ? AND author = ? COLLATE NOCASE AND state = 'merged'`, c.projectId, c.number, c.contributor)) return fail(400, "This claim has no completed issue or merged pull request to recover.");
	if (c.claimedBy && c.claimedBy.toLowerCase() !== c.contributor.toLowerCase()) return fail(400, "This issue is assigned to someone else.");
	if (get("SELECT 1 FROM claims WHERE issueId = ? AND status = 'approved'", c.issueId)) return fail(400, "This issue already has another approved claim.");
	if (get("SELECT 1 FROM users WHERE login = ? COLLATE NOCASE AND blocked = 1", c.contributor)) return fail(400, `@${c.contributor} is blocked.`);
	tx(() => {
		run("UPDATE claims SET status = 'approved', mentor = coalesce(mentor, ?), decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ'), ghAssigned = 0 WHERE id = ?", actor, claimId);
		run("UPDATE issues SET claimedBy = ? WHERE id = ?", c.contributor, c.issueId);
	});
	rescore(c.projectId);
	return { ok: true };
}
function adoptGithubAssignees(projectId) {
	const rows = all(`SELECT i.id AS issueId, i.projectId, u.login,
			(SELECT c.id FROM claims c WHERE c.issueId = i.id AND c.contributor = u.login AND c.status = 'pending') AS pending
		FROM issues i, json_each(i.githubAssignees) a JOIN users u ON u.login = a.value COLLATE NOCASE
		WHERE i.projectId = ? AND i.state = 'open' AND i.claimedBy IS NULL AND u.blocked = 0
			AND EXISTS (SELECT 1 FROM form_submissions f WHERE f.userId = u.id AND f.form = 'contributor')
		ORDER BY i.id, a.key`, projectId);
	const seen = /* @__PURE__ */ new Set();
	for (const r of rows.filter((r) => !seen.has(r.issueId) && seen.add(r.issueId))) {
		assignTx({
			issueId: r.issueId,
			projectId: r.projectId
		}, "github", r.login, r.pending);
		run("UPDATE claims SET ghAssigned = 1 WHERE issueId = ? AND status = 'approved'", r.issueId);
	}
	return seen.size;
}
export { claimIssue as a, declineClaimAs as c, recoverReleasedClaimAs as d, releaseClaim as f, assignApprovedClaims as i, reassignClaim as l, retryAssignments as m, approveClaim as n, commentApprovedClaims as o, releaseClaimAs as p, approveClaimAs as r, declineClaim as s, adoptGithubAssignees as t, reassignClaimAs as u };

//# sourceMappingURL=claims.js.map