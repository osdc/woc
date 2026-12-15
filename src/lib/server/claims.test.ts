import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { get, run } = await import('./db.ts');
const { encrypt } = await import('./auth.ts');
const { approveClaimAs, commentApprovedClaims, retryAssignments } = await import('./claims.ts');
const { userByLogin } = await import('./auth.ts');

run("INSERT INTO users (id, githubId, login, accessToken, canComment) VALUES (1, 1, 'mentor', ?, 1), (2, 2, 'kid', NULL, 0)", encrypt('tok'));
run("INSERT INTO projects (id, owner, repo, status) VALUES (1, 'o', 'r', 'approved')");
run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'mentor')");
run("INSERT INTO issues (id, projectId, number, title, url, state, author, createdAt, updatedAt) VALUES (1, 1, 7, 't', 'u', 'open', 'o', '2026-12-01', '2026-12-01')");
run("INSERT INTO claims (id, issueId, contributor) VALUES (1, 1, 'kid')");

const calls: string[] = [];
let assignable = false;
globalThis.fetch = (async (url: string, init: RequestInit) => {
	calls.push(`${init.method} ${url}`);
	if (String(url).includes('/comments?')) return Response.json([]);
	if (String(url).endsWith('/assignees')) return Response.json({ assignees: assignable ? [{ login: 'kid' }] : [] });
	return Response.json({});
}) as typeof fetch;

const claim = () => get<{ status: string; ghAssigned: number }>('SELECT status, ghAssigned FROM claims WHERE id = 1')!;

test('approval stands when GitHub cannot assign, then the sync assigns after a comment', async () => {
	assert.deepEqual(await approveClaimAs('admin', 1), { ok: true });
	assert.deepEqual({ ...claim() }, { status: 'approved', ghAssigned: 0 });
	assert.ok(calls.some((c) => c === 'POST https://api.github.com/repos/o/r/issues/7/comments'));

	calls.length = 0;
	await retryAssignments();
	assert.equal(calls.length, 0, 'no retry until the issue changes');

	assignable = true;
	run("UPDATE issues SET updatedAt = '2999-01-01T00:00:00Z' WHERE id = 1");
	await retryAssignments();
	assert.equal(claim().ghAssigned, 1);
});

test('bulk comment sync posts missing comments and skips an existing comment', async () => {
	let existing = false;
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		calls.push(`${init.method} ${url}`);
		if (String(url).includes('/comments?')) return Response.json(existing ? [{ body: 'Assigned to @kid for OSDC Winter of Code.' }] : []);
		if (String(url).endsWith('/assignees')) return Response.json({ assignees: [{ login: 'kid' }] });
		if (String(url).endsWith('/comments')) {
			existing = true;
			return Response.json({});
		}
		return Response.json({});
	}) as typeof fetch;
	const mentor = userByLogin('mentor')!;
	calls.length = 0;
	await commentApprovedClaims(mentor);
	assert.equal(calls.filter((c) => c.endsWith('/comments')).length, 1);
	calls.length = 0;
	await commentApprovedClaims(mentor);
	assert.equal(calls.filter((c) => c.endsWith('/comments')).length, 0);
});

test('a GitHub outage does not block approval', async () => {
	run("INSERT INTO issues (id, projectId, number, title, url, state, author, createdAt, updatedAt) VALUES (2, 1, 8, 't', 'u', 'open', 'o', '2026-12-01', '2026-12-01')");
	run("INSERT INTO claims (id, issueId, contributor) VALUES (2, 2, 'kid')");
	globalThis.fetch = (async () => new Response('down', { status: 502 })) as unknown as typeof fetch;
	assert.deepEqual(await approveClaimAs('admin', 2), { ok: true });
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE id = 2')!.status, 'approved');
});

test('GitHub assignees who registered become approved claims, others stay assigned on GitHub only', async () => {
	const { adoptGithubAssignees } = await import('./claims.ts');
	run("INSERT INTO users (id, githubId, login) VALUES (10, 10, 'gh1'), (11, 11, 'stranger')");
	run("INSERT INTO form_submissions (userId, form, answers) VALUES (10, 'contributor', '{}')");
	run(`INSERT INTO issues (id, projectId, number, title, url, state, author, createdAt, updatedAt, githubAssignees) VALUES
		(20, 1, 20, 't', 'u', 'open', 'o', '2026-12-01', '2026-12-01', '["stranger","GH1"]'),
		(21, 1, 21, 't', 'u', 'open', 'o', '2026-12-01', '2026-12-01', '["stranger"]')`);
	run("INSERT INTO claims (issueId, contributor) VALUES (20, 'gh1'), (20, 'kid')");
	assert.equal(adoptGithubAssignees(1), 1);
	assert.equal(get<{ claimedBy: string }>('SELECT claimedBy FROM issues WHERE id = 20')!.claimedBy, 'gh1');
	assert.equal(get<{ claimedBy: string | null }>('SELECT claimedBy FROM issues WHERE id = 21')!.claimedBy, null);
	const rows = get<{ s: string }>("SELECT group_concat(contributor || ':' || status || ':' || ghAssigned, ',') s FROM (SELECT * FROM claims WHERE issueId = 20 ORDER BY id)")!.s;
	assert.equal(rows, 'gh1:approved:1,kid:declined:0');
	assert.equal(adoptGithubAssignees(1), 0);
});
