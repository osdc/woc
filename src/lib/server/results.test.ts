import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { run } = await import('./db.ts');
const { certificateOf, resultsAt, sendResults } = await import('./results.ts');

run("INSERT INTO users (id, githubId, login, name) VALUES (1, 1, 'ada', 'Ada L'), (2, 2, 'mia', NULL), (3, 3, 'nobody', NULL)");
run("INSERT INTO projects (id, owner, repo, status) VALUES (1, 'o', 'r', 'approved')");
run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'mia')");
run("INSERT INTO pull_requests (projectId, number, title, url, author, state, points, mergedAt, createdAt, updatedAt) VALUES (1, 5, 't', 'u', 'ada', 'merged', 25, '2026-12-20T00:00:00Z', '2026-12-19T00:00:00Z', '2026-12-20T00:00:00Z')");

test('certificates cover scoring contributors and mentors only', () => {
	assert.deepEqual({ ...certificateOf('ADA'), season: '' }, { login: 'ada', name: 'Ada L', points: 25, rank: 1, merged: 1, contributed: ['o/r'], mentored: [], season: '' });
	assert.deepEqual(certificateOf('mia')?.mentored, ['o/r']);
	assert.equal(certificateOf('nobody'), null);
});

test('results cannot be sent before scores are final', () => {
	assert.equal(resultsAt() > new Date().toISOString(), true);
	assert.equal(sendResults().ok, false);
});
