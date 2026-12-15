import { emailOf, send } from './mail.ts';
import type { User } from '../types.ts';
import { commentTokenOf, isAdmin, userByLogin } from './auth.ts';
import { all, get, run, tx } from './db.ts';
import { assignIssue, comment } from './github.ts';
import { activeClaimCount, mentorsProject } from './queries.ts';
import { claimBlocker } from './rules.ts';
import { rulesNow } from './settings.ts';

type Result = { ok: true } | { ok: false; status: number; message: string };
type Failure = Extract<Result, { ok: false }>;
const fail = (status: number, message: string): Failure => ({ ok: false, status, message });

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
			blocked: !!get('SELECT 1 FROM users WHERE id = ? AND blocked = 1', user.id),
			applied: hasApplied(user.id),
			issueOpen: issue.state === 'open',
			claimedBy: issue.claimedBy,
			alreadyClaimed: !!get(
				"SELECT 1 FROM claims WHERE issueId = ? AND contributor = ? AND status IN ('pending', 'approved')",
				issueId,
				user.login
			),
			activeClaims: activeClaimCount(user.login),
			max: rulesNow().maxClaims
		});
		if (err) return fail(400, err);
		run('INSERT INTO claims (issueId, contributor) VALUES (?, ?)', issueId, user.login);
		return { ok: true } as Result;
	});
}

const loadClaim = (claimId: number) =>
	get<ClaimCtx>(
		`SELECT c.id, c.issueId, c.contributor, c.status, i.number, i.claimedBy, i.state, p.owner, p.repo, p.id AS projectId
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId WHERE c.id = ?`,
		claimId
	);

function loadForMentor(mentor: User, claimId: number): ClaimCtx | Result {
	const c = loadClaim(claimId);
	if (!c) return fail(404, 'Claim not found.');
	if (!isAdmin(mentor) && !mentorsProject(mentor.login, c.projectId)) return fail(403, 'You do not mentor this project.');
	return c;
}

async function assignOnGithub(token: string | null, c: ClaimCtx, login: string): Promise<Failure | null> {
	if (!token) return null;
	try {
		await assignIssue(c.owner, c.repo, c.number, login, token);
		return null;
	} catch (e) {
		return fail(502, `Could not update the GitHub issue: ${(e as Error).message}`);
	}
}

async function announce(token: string | null, c: ClaimCtx, login: string, text: string): Promise<Result | null> {
	const assigned = await assignOnGithub(token, c, login);
	if (assigned) return assigned;
	if (!token) return null;
	try {
		await comment(c.owner, c.repo, c.number, text, token);
		return null;
	} catch (e) {
		return fail(502, `Could not update the GitHub issue: ${(e as Error).message}`);
	}
}

const tokenOfLogin = (login: string) => {
	const u = userByLogin(login);
	return u ? commentTokenOf(u.id) : null;
};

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

async function approve(c: ClaimCtx, mentor: string, token: string | null): Promise<Result> {
	if (c.status !== 'pending') return fail(400, 'This claim was already handled.');
	if (c.state !== 'open') return fail(400, 'This issue is closed.');
	const err = await announce(token, c, c.contributor, `Assigned to @${c.contributor} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor, c.contributor, c.id);
	const u = get<{ id: number; name: string | null }>('SELECT id, name FROM users WHERE login = ?', c.contributor);
	if (u) send(emailOf(u.id), 'claimApproved', { name: u.name?.split(' ')[0] || c.contributor, repo: `${c.owner}/${c.repo}`, number: c.number, mentor });
	return { ok: true };
}

function decline(c: ClaimCtx, mentor: string): Result {
	if (c.status !== 'pending') return fail(400, 'This claim was already handled.');
	run("UPDATE claims SET status = 'declined', mentor = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", mentor, c.id);
	return { ok: true };
}

export async function approveClaim(mentor: User, claimId: number): Promise<Result> {
	const c = loadForMentor(mentor, claimId);
	return 'ok' in c ? c : approve(c, mentor.login, commentTokenOf(mentor.id));
}

export function declineClaim(mentor: User, claimId: number): Result {
	const c = loadForMentor(mentor, claimId);
	return 'ok' in c ? c : decline(c, mentor.login);
}

export async function approveClaimAs(login: string, claimId: number): Promise<Result> {
	const c = loadClaim(claimId);
	return c ? approve(c, login, tokenOfLogin(login)) : fail(404, 'Claim not found.');
}

export async function assignApprovedClaims(mentor: User): Promise<Result> {
	const token = commentTokenOf(mentor.id);
	if (!token) return fail(403, 'Give GitHub access before syncing issue assignments.');
	const claims = all<ClaimCtx>(
		`SELECT c.id, c.issueId, c.contributor, c.status, i.number, i.claimedBy, i.state,
			p.owner, p.repo, p.id AS projectId
		FROM claims c
		JOIN issues i ON i.id = c.issueId
		JOIN projects p ON p.id = i.projectId
		WHERE c.status = 'approved' AND p.status = 'approved'`
	).filter((c) => isAdmin(mentor) || mentorsProject(mentor.login, c.projectId));
	let assigned = 0;
	const errors: string[] = [];
	for (const c of claims) {
		const err = await assignOnGithub(token, c, c.contributor);
		if (err) errors.push(`@${c.contributor} on ${c.owner}/${c.repo}#${c.number}: ${err.message}`);
		else assigned++;
	}
	return errors.length
		? fail(502, `Assigned ${assigned} existing claim${assigned === 1 ? '' : 's'}, but ${errors.join('; ')}`)
		: { ok: true };
}

export function declineClaimAs(login: string, claimId: number): Result {
	const c = loadClaim(claimId);
	return c ? decline(c, login) : fail(404, 'Claim not found.');
}

async function reassign(c: ClaimCtx, mentor: string, token: string | null, login: string): Promise<Result> {
	const target = userByLogin(login.replace(/^@/, '').trim());
	if (!target) return fail(404, 'That GitHub user has not signed in to Winter of Code yet.');
	if (c.state !== 'open') return fail(400, 'This issue is closed.');
	if (get('SELECT 1 FROM users WHERE id = ? AND blocked = 1', target.id)) return fail(400, `@${target.login} is blocked.`);
	if (target.login.toLowerCase() === c.claimedBy?.toLowerCase()) return fail(400, `Already assigned to @${target.login}.`);
	const max = rulesNow().maxClaims;
	if (activeClaimCount(target.login) >= max) return fail(400, `@${target.login} already holds ${max} active claims.`);
	const err = await announce(token, c, target.login, `Reassigned to @${target.login} for OSDC Winter of Code.`);
	if (err) return err;
	assignTx(c, mentor, target.login, null);
	send(emailOf(target.id), 'claimApproved', { name: target.name?.split(' ')[0] || target.login, repo: `${c.owner}/${c.repo}`, number: c.number, mentor });
	return { ok: true };
}

export async function reassignClaim(mentor: User, claimId: number, login: string): Promise<Result> {
	const c = loadForMentor(mentor, claimId);
	return 'ok' in c ? c : reassign(c, mentor.login, commentTokenOf(mentor.id), login);
}

export async function reassignClaimAs(actor: string, claimId: number, login: string): Promise<Result> {
	const c = loadClaim(claimId);
	return c ? reassign(c, actor, tokenOfLogin(actor), login) : fail(404, 'Claim not found.');
}

function release(claimId: number, contributor?: string): Result {
	const c = get<{ issueId: number; status: string; contributor: string }>(
		'SELECT issueId, status, contributor FROM claims WHERE id = ? AND contributor = coalesce(?, contributor)',
		claimId,
		contributor ?? null
	);
	if (!c || !['pending', 'approved'].includes(c.status)) return fail(404, 'No active claim to release.');
	tx(() => {
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", claimId);
		if (c.status === 'approved') run('UPDATE issues SET claimedBy = NULL WHERE id = ? AND claimedBy = ?', c.issueId, c.contributor);
	});
	return { ok: true };
}

export const releaseClaim = (user: User, claimId: number) => release(claimId, user.login);
export const releaseClaimAs = (claimId: number) => release(claimId);
