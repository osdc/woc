import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
const { formAction, queueAction, table } = await import('./admin-api.ts');
const { get, run } = await import('./db.ts');
const { leaderboard } = await import('./queries.ts');

run("INSERT INTO users (githubId, login, name) VALUES (1, 'ana', 'Ana'), (2, 'bo', 'Bo'), (3, 'cy', 'Cy')");

test('point adjustments add to the leaderboard and are logged with the actor', async () => {
	assert.equal((await formAction('adjust', { login: 'nobody', points: '5', reason: 'x' }, 'admin')).ok, false);
	assert.equal((await formAction('adjust', { login: 'ana', points: '0', reason: 'x' }, 'admin')).ok, false);
	assert.equal((await formAction('adjust', { login: 'ana', points: '5', reason: '' }, 'admin')).ok, false);
	assert.equal((await formAction('adjust', { login: '@ANA', points: '15', reason: 'Docs help' }, 'admin')).ok, true);
	assert.deepEqual(leaderboard().map((r) => [r.login, r.points, r.merged]), [['ana', 15, 0]]);
	assert.deepEqual(table('adjustments')!.rows[0].slice(0, 4), ['ana', 15, 'Docs help', 'admin']);
	await formAction('adjust', { login: 'ana', points: '-15', reason: 'Undo' }, 'admin');
	assert.equal(leaderboard().length, 0);
});

const seedIssue = (n: number, claimedBy: string | null = null, difficulty = 'easy') => {
	run("INSERT OR IGNORE INTO projects (id, owner, repo, status) VALUES (1, 'osdc', 'demo', 'approved')");
	return Number(run("INSERT INTO issues (projectId, number, title, url, state, difficulty, claimedBy, author, createdAt, updatedAt) VALUES (1, ?, 't', 'u', 'open', ?, ?, 'o', '2026-12-01', '2026-12-01')", n, difficulty, claimedBy).lastInsertRowid);
};

test('blocking releases claims, zeroes points and hides from the leaderboard; unblocking restores', async () => {
	const issue = seedIssue(1, 'bo');
	run("INSERT INTO claims (issueId, contributor, status) VALUES (?, 'bo', 'approved')", issue);
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, linkedIssue, mergedAt, createdAt, updatedAt) VALUES (1, 100, 't', 'u', 'bo', 'merged', 1, '2026-12-20T00:00:00Z', '2026-12-20', '2026-12-20')");
	(await import('./queries.ts')).rescoreAll();
	assert.equal(get<{ points: number }>('SELECT points FROM pull_requests WHERE number = 100')!.points, 10);
	assert.equal((await formAction('block', { login: 'bo', reason: 'Spam PRs' }, 'admin')).ok, true);
	assert.equal(get<{ points: number }>('SELECT points FROM pull_requests WHERE number = 100')!.points, 0);
	assert.equal(get<{ claimedBy: string | null }>('SELECT claimedBy FROM issues WHERE id = ?', issue)!.claimedBy, null);
	assert.equal(get<{ status: string }>("SELECT status FROM claims WHERE contributor = 'bo'")!.status, 'released');
	const bo = get<{ id: number }>("SELECT id FROM users WHERE login = 'bo'")!.id;
	assert.deepEqual(await queueAction('blocked', 'unblock', bo), { ok: true });
	assert.equal(get<{ blocked: number }>('SELECT blocked FROM users WHERE id = ?', bo)!.blocked, 0);
});
