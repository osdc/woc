import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
const { formAction, queueAction, table } = await import('./admin-api.ts');
const { all, get, run } = await import('./db.ts');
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
