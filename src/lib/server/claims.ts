import { emailOf, send } from './mail.ts';
import type { User } from '../types.ts';
import { commentTokenOf, isAdmin, userByLogin } from './auth.ts';
import { get, run, tx } from './db.ts';
import { comment } from './github.ts';
import { activeClaimCount, mentorsProject } from './queries.ts';
import { MAX_ACTIVE_CLAIMS, claimBlocker } from './rules.ts';

type Result = { ok: true } | { ok: false; status: number; message: string };
const fail = (status: number, message: string): Result => ({ ok: false, status, message });

interface ClaimCtx {
	id: number;
	issueId: number;
	contributor: string;
	status: string;
	number: number;
	owner: string;
	repo: string;
	projectId: number;
	claimedBy: string | null;
	state: string;
}

const hasApplied = (userId: number) => !!get("SELECT 1 FROM form_submissions WHERE userId = ? AND form = 'contributor'", userId);

export function claimIssue(user: User, issueId: number): Result {
	const issue = get<{ state: string; claimedBy: string | null; projectId: number }>(
		`SELECT i.state, i.claimedBy, i.projectId FROM issues i JOIN projects p ON p.id = i.projectId
		WHERE i.id = ? AND p.status = 'approved'`,
		issueId
	);
	if (!issue) return fail(404, 'Issue not found.');
	return tx(() => {
		const err = claimBlocker({
			applied: hasApplied(user.id),
			issueOpen: issue.state === 'open',
			claimedBy: issue.claimedBy,
			alreadyClaimed: !!get(
				"SELECT 1 FROM claims WHERE issueId = ? AND contributor = ? AND status IN ('pending', 'approved')",
				issueId,
				user.login
			),
			activeClaims: activeClaimCount(user.login)
		});
		if (err) return fail(400, err);
		run('INSERT INTO claims (issueId, contributor) VALUES (?, ?)', issueId, user.login);
		return { ok: true } as Result;
	});
}

function loadForMentor(mentor: User, claimId: number): ClaimCtx | Result {
	const c = get<ClaimCtx>(
		`SELECT c.id, c.issueId, c.contributor, c.status, i.number, i.claimedBy, i.state, p.owner, p.repo, p.id AS projectId
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId WHERE c.id = ?`,
		claimId
	);
	if (!c) return fail(404, 'Claim not found.');
	if (!isAdmin(mentor) && !mentorsProject(mentor.login, c.projectId)) return fail(403, 'You do not mentor this project.');
	return c;
}

async function announce(mentor: User, c: ClaimCtx, text: string): Promise<Result | null> {
	const token = commentTokenOf(mentor.id);
	if (!token) return null;
	try {
		await comment(c.owner, c.repo, c.number, text, token);
		return null;
	} catch (e) {
		return fail(502, `Could not comment on GitHub: ${(e as Error).message}`);
	}
}

function assignTx(c: ClaimCtx, mentor: string, login: string, claimId: number | null) {
	tx(() => {
		run(
			"UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE issueId = ? AND status = 'approved'",
			c.issueId
		);
		run(
			`UPDATE claims SET status = 'declined', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ')
			WHERE issueId = ? AND status = 'pending' AND id IS NOT ?`,
			mentor,
			c.issueId,
			claimId
		);
		if (claimId)
			run("UPDATE claims SET status = 'approved', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", mentor, claimId);
		else
			run(
				"INSERT INTO claims (issueId, contributor, mentor, status, decidedAt) VALUES (?, ?, ?, 'approved', strftime('%Y-%m-%dT%H:%M:%fZ'))",
				c.issueId,
				login,
				mentor
			);
		run('UPDATE issues SET claimedBy = ? WHERE id = ?', login, c.issueId);
	});
}

export async function approveClaim(mentor: User, claimId: number): Promise<Result> {
	const c = loadForMentor(mentor, claimId);
	if ('ok' in c) return c;
	if (c.status !== 'pending') return fail(400, 'This claim was already handled.');
	if (c.state !== 'open') return fail(400, 'This issue is closed.');
	const err = await announce(mentor, c, `Assigned to @${c.contributor} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor.login, c.contributor, c.id);
	const u = get<{ id: number; name: string | null }>('SELECT id, name FROM users WHERE login = ?', c.contributor);
	if (u) send(emailOf(u.id), 'claimApproved', { name: u.name?.split(' ')[0] || c.contributor, repo: `${c.owner}/${c.repo}`, number: c.number, mentor: mentor.login });
	return { ok: true };
}

export function declineClaim(mentor: User, claimId: number): Result {
	const c = loadForMentor(mentor, claimId);
	if ('ok' in c) return c;
	if (c.status !== 'pending') return fail(400, 'This claim was already handled.');
	run("UPDATE claims SET status = 'declined', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", mentor.login, c.id);
	return { ok: true };
}

export async function reassignClaim(mentor: User, claimId: number, login: string): Promise<Result> {
	const c = loadForMentor(mentor, claimId);
	if ('ok' in c) return c;
	const target = userByLogin(login.replace(/^@/, '').trim());
	if (!target) return fail(404, 'That GitHub user has not signed in to Winter of Code yet.');
	if (c.state !== 'open') return fail(400, 'This issue is closed.');
	if (target.login.toLowerCase() === c.claimedBy?.toLowerCase()) return fail(400, `Already assigned to @${target.login}.`);
	if (activeClaimCount(target.login) >= MAX_ACTIVE_CLAIMS) return fail(400, `@${target.login} already holds ${MAX_ACTIVE_CLAIMS} active claims.`);
	const err = await announce(mentor, c, `Reassigned to @${target.login} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor.login, target.login, null);
	return { ok: true };
}

export function releaseClaim(user: User, claimId: number): Result {
	const c = get<{ issueId: number; status: string }>('SELECT issueId, status FROM claims WHERE id = ? AND contributor = ?', claimId, user.login);
	if (!c || !['pending', 'approved'].includes(c.status)) return fail(404, 'No active claim to release.');
	tx(() => {
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", claimId);
		if (c.status === 'approved') run('UPDATE issues SET claimedBy = NULL WHERE id = ? AND claimedBy = ?', c.issueId, user.login);
	});
	return { ok: true };
}
