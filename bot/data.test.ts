import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
const { run } = await import('../src/lib/server/db.ts');
const { feedEvents, leaderboardText, projectEvent, wantedRoles } = await import('./data.ts');

run("INSERT INTO users (githubId, login, mentorStatus) VALUES (1, 'ana', 'none'), (2, 'mo', 'approved')");
run("INSERT INTO projects (id, owner, repo, status) VALUES (1, 'osdc', 'Resrap', 'approved'), (2, 'osdc', 'gone', 'rejected')");
run("INSERT INTO project_mentors VALUES (1, 'mo')");
run("INSERT INTO issues (id, projectId, number, title, url, state, difficulty, author, createdAt, updatedAt) VALUES (1, 1, 7, 'Fix lexer', 'https://g/7', 'open', 'medium', 'mo', 'x', 'x'), (2, 2, 1, 'Old', 'https://g/1', 'open', NULL, 'mo', 'x', 'x')");
run("INSERT INTO claims (issueId, contributor, mentor, status, decidedAt) VALUES (1, 'ana', 'mo', 'approved', '2026-12-15T10:00:00.000Z'), (2, 'ana', 'mo', 'approved', '2026-12-15T10:00:00.000Z')");
run(`INSERT INTO pull_requests (id, projectId, number, title, url, author, state, points, mergedAt, createdAt, updatedAt) VALUES
	(1, 1, 9, 'Lexer fix', 'https://g/9', 'ana', 'merged', 25, '2026-12-16T09:00:00Z', '2026-12-15T12:00:00Z', 'x'),
	(2, 1, 3, 'Old PR', 'https://g/3', 'ana', 'open', 0, NULL, '2026-12-01T00:00:00Z', 'x')`);
run("INSERT INTO form_submissions (userId, form, answers) VALUES (1, 'contributor', '{}')");

test('feed lists claims, PRs and merges after the cursor, live projects only, in order', () => {
	assert.deepEqual(
		feedEvents('2026-12-14T00:00:00Z').map((e) => [e.key, e.slug, e.text]),
		[
			['claim:1', 'osdc/resrap', 'ana claimed #7 "Fix lexer" (medium), approved by mo. https://g/7'],
			['pr:1', 'osdc/resrap', 'ana opened PR #9 "Lexer fix". https://g/9'],
			['merge:1', 'osdc/resrap', 'PR #9 by ana merged, 25 points. https://g/9']
		]
	);
	assert.equal(projectEvent({ id: 1, owner: 'osdc', repo: 'Resrap', tagline: 'A parser' }).text, 'New project: osdc/Resrap. A parser. Join it with /join or in #find-a-project.');
	assert.match(leaderboardText(), /1\. ana +25 pts {2}1 merged/);
});

test('roles follow the site', () => {
	assert.deepEqual(wantedRoles({ id: 1, login: 'ana', blocked: 0 }).sort(), ['role:contributor', 'role:proj:osdc/resrap']);
	assert.deepEqual(wantedRoles({ id: 2, login: 'mo', blocked: 0 }).sort(), ['role:mentor', 'role:mentor:osdc/resrap', 'role:proj:osdc/resrap']);
	assert.deepEqual(wantedRoles({ id: 1, login: 'ana', blocked: 1 }), []);
});
