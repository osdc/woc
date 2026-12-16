import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FormSchema, Question, User } from '../types.ts';
import { questionError, claimBlocker, difficultyFromLabels, linkedIssueNumber, pointsFor, scorePrs, validateAnswers } from './rules.ts';

process.env.DATABASE_PATH = ':memory:';

const window = { codingStarts: '2026-12-22T00:00:00Z', codingEnds: '2027-01-31T23:59:59Z' };

test('label to difficulty', () => {
	assert.equal(difficultyFromLabels(['good first issue']), 'easy');
	assert.equal(difficultyFromLabels(['Good-First-Issue']), 'easy');
	assert.equal(difficultyFromLabels(['difficulty: Medium']), 'medium');
	assert.equal(difficultyFromLabels(['level/hard', 'bug']), 'hard');
	assert.equal(difficultyFromLabels(['easy', 'hard']), 'hard');
	assert.equal(difficultyFromLabels(['bug', 'enhancement']), null);
	assert.equal(difficultyFromLabels(['easyfix-later']), null);
	assert.equal(difficultyFromLabels([]), null);
});

test('PR body links to issue', () => {
	assert.equal(linkedIssueNumber('This fixes #12 properly'), 12);
	assert.equal(linkedIssueNumber('Closes: #7'), 7);
	assert.equal(linkedIssueNumber('resolved #3'), 3);
	assert.equal(linkedIssueNumber('FIXED #45\n'), 45);
	assert.equal(linkedIssueNumber(null, 'Resolves #9: tidy'), 9);
	assert.equal(linkedIssueNumber('related to #4'), null);
	assert.equal(linkedIssueNumber('prefixes #4'), null);
	assert.equal(linkedIssueNumber(''), null);
});

test('points by difficulty and season window', () => {
	const merged = { state: 'merged', mergedAt: '2026-12-25T10:00:00Z', linkedIssue: 1 };
	assert.equal(pointsFor(merged, 'easy', window), 10);
	assert.equal(pointsFor(merged, 'medium', window), 25);
	assert.equal(pointsFor(merged, 'hard', window), 50);
	assert.equal(pointsFor(merged, null, window), 10);
	assert.equal(pointsFor(merged, undefined, window), 0);
	assert.equal(pointsFor({ ...merged, linkedIssue: null }, 'hard', window), 0);
	assert.equal(pointsFor({ ...merged, state: 'open', mergedAt: null }, 'hard', window), 0);
	assert.equal(pointsFor({ ...merged, mergedAt: '2026-11-01T00:00:00Z' }, 'hard', window), 0);
	assert.equal(pointsFor({ ...merged, mergedAt: '2027-02-02T00:00:00Z' }, 'hard', window), 0);
});

test('form validation', () => {
	const schema: FormSchema = {
		id: 'contributor',
		title: 't',
		intro: 'i',
		questions: [
			{ id: 'name', type: 'short', label: 'n', required: true, max: 5 },
			{ id: 'mail', type: 'email', label: 'm', required: true },
			{ id: 'site', type: 'url', label: 's' },
			{ id: 'year', type: 'choice', label: 'y', required: true, options: ['1', '2'] },
			{ id: 'langs', type: 'multi', label: 'l', options: ['a', 'b', 'c'], max: 2 },
			{ id: 'git', type: 'scale', label: 'g', max: 5 }
		]
	};
	assert.deepEqual(validateAnswers(schema, { name: 'Ana', mail: 'a@b.co', year: '2', langs: ['a'], git: 4 }), {});
	const errors = validateAnswers(schema, { name: 'Too long', mail: 'nope', site: 'ftp://x', year: '3', langs: ['a', 'b', 'c'], git: 9 });
	assert.deepEqual(Object.keys(errors).sort(), ['git', 'langs', 'mail', 'name', 'site', 'year']);
	assert.deepEqual(Object.keys(validateAnswers(schema, { langs: [] })).sort(), ['mail', 'name', 'year']);
});

test('claim blocker rules', () => {
	const ok = { applied: true, issueOpen: true, claimedBy: null, alreadyClaimed: false, activeClaims: 1 };
	assert.equal(claimBlocker(ok), null);
	assert.match(claimBlocker({ ...ok, activeClaims: 2 })!, /at most 2/);
	assert.match(claimBlocker({ ...ok, applied: false })!, /contributor application/);
	assert.match(claimBlocker({ ...ok, claimedBy: 'x' })!, /already assigned/);
	assert.match(claimBlocker({ ...ok, githubAssignees: ['x'] })!, /already assigned on GitHub/);
	assert.match(claimBlocker({ ...ok, issueOpen: false })!, /closed/);
	assert.match(claimBlocker({ ...ok, blocked: true })!, /blocked/);
	assert.equal(claimBlocker({ ...ok, activeClaims: 3, max: 4 }), null);
	assert.equal(pointsFor({ state: 'merged', mergedAt: '2026-12-25T00:00:00Z', linkedIssue: 1 }, 'hard', window, { easy: 1, medium: 2, hard: 3 }), 3);
});

test('claim flow enforces two active claims and mentor ownership', async () => {
	const { run, get } = await import('./db.ts');
	const { userByLogin } = await import('./auth.ts');
	const { claimIssue, approveClaim, declineClaim, releaseClaim } = await import('./claims.ts');
	const { activeClaimCount } = await import('./queries.ts');
	run("INSERT INTO users (githubId, login, avatarUrl, mentorStatus) VALUES (1, 'c', '', 'none'), (2, 'm', '', 'approved'), (3, 'x', '', 'approved'), (4, 'scorer', '', 'none')");
	run("INSERT INTO projects (owner, repo, status) VALUES ('o', 'r', 'approved')");
	run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'm')");
	for (let n = 1; n <= 4; n++)
		run("INSERT INTO issues (projectId, number, title, url, state, author, createdAt, updatedAt) VALUES (1, ?, 't', 'u', 'open', 'm', '', '')", n);
	const c = userByLogin('c')!;
	assert.equal(claimIssue(c, 1).ok, false);
	run("INSERT INTO form_submissions (userId, form, answers) VALUES (1, 'contributor', '{}')");
	assert.equal(claimIssue(c, 1).ok, true);
	assert.equal(claimIssue(c, 1).ok, false);
	assert.equal(claimIssue(c, 2).ok, true);
	const third = claimIssue(c, 3);
	assert.equal(third.ok, false);
	assert.match((third as { message: string }).message, /at most 2/);
	assert.equal((await approveClaim(userByLogin('x') as User, 1)).ok, false);
	assert.equal((await approveClaim(userByLogin('m')!, 1)).ok, true);
	assert.equal(get<{ claimedBy: string }>('SELECT claimedBy FROM issues WHERE id = 1')!.claimedBy, 'c');
	assert.equal(declineClaim(userByLogin('m')!, 2).ok, true);
	assert.equal(claimIssue(c, 3).ok, true);
	assert.equal(releaseClaim(c, 1).ok, true);
	assert.equal(get<{ claimedBy: string | null }>('SELECT claimedBy FROM issues WHERE id = 1')!.claimedBy, null);
	assert.equal(claimIssue(c, 4).ok, true);

	run("INSERT INTO form_submissions (userId, form, answers) VALUES (4, 'contributor', '{}')");
	for (let n = 5; n <= 7; n++)
		run("INSERT INTO issues (id, projectId, number, title, url, state, author, createdAt, updatedAt) VALUES (?, 1, ?, 't', 'u', 'open', 'm', '', '')", n, n);
	run("INSERT INTO claims (issueId, contributor, status) VALUES (5, 'scorer', 'approved'), (6, 'scorer', 'approved')");
	const scorer = userByLogin('scorer')!;
	assert.equal(activeClaimCount(scorer.login), 2);
	assert.equal(claimIssue(scorer, 7).ok, false);
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, linkedIssue, points, mergedAt, createdAt, updatedAt) VALUES (1, 505, 'p', 'u', 'scorer', 'merged', 5, 25, '2027-01-05', '2027-01-04', '2027-01-05')");
	assert.equal(activeClaimCount(scorer.login), 1);
	assert.equal(claimIssue(scorer, 7).ok, true);
});

test('only the claimant scores, once per issue', () => {
	const m = '2027-01-05T00:00:00Z';
	const issues = new Map([[5, { difficulty: 'medium' as const, owners: new Set(['ana']) }]]);
	const s = scorePrs(
		[
			{ id: 1, author: 'Mallory', state: 'merged', mergedAt: '2027-01-02T00:00:00Z', linkedIssue: 5 },
			{ id: 2, author: 'Ana', state: 'merged', mergedAt: m, linkedIssue: 5 },
			{ id: 3, author: 'ana', state: 'merged', mergedAt: '2027-01-09T00:00:00Z', linkedIssue: 5 }
		],
		issues,
		window
	);
	assert.deepEqual([s.get(1), s.get(2), s.get(3)], [0, 25, 0]);
});

test('rescoring a claim after its difficulty changes updates stored PR points', async () => {
	const { run, get } = await import('./db.ts');
	const { rescore } = await import('./queries.ts');
	run("INSERT INTO projects (id, owner, repo, status) VALUES (20, 'o', 'difficulty-change', 'approved')");
	run("INSERT INTO issues (id, projectId, number, title, url, state, difficulty, author, claimedBy, createdAt, updatedAt) VALUES (20, 20, 1, 't', 'u', 'open', 'easy', 'm', 'dev', '2026-12-20', '2026-12-20')");
	run("INSERT INTO claims (issueId, contributor, status) VALUES (20, 'dev', 'approved')");
	run("INSERT INTO pull_requests (id, projectId, number, title, url, author, state, linkedIssue, points, mergedAt, createdAt, updatedAt) VALUES (20, 20, 1, 'p', 'u', 'dev', 'merged', 1, 10, '2026-12-25', '2026-12-20', '2026-12-25')");
	rescore(20);
	assert.equal(get<{ points: number }>('SELECT points FROM pull_requests WHERE id = 20')!.points, 10);
	run("UPDATE issues SET difficulty = 'hard' WHERE id = 20");
	rescore(20);
	assert.equal(get<{ points: number }>('SELECT points FROM pull_requests WHERE id = 20')!.points, 50);
});

test('"something else" answers pass only when the question allows them', () => {
	const multi: Question = { id: 'l', type: 'multi', label: 'l', options: ['C'], other: true };
	assert.equal(questionError(multi, ['C', 'Nim']), null);
	assert.ok(questionError(multi, ['Nim', 'Odin']));
	assert.ok(questionError({ ...multi, other: false }, ['Nim']));
	assert.equal(questionError({ ...multi, type: 'choice' }, 'Nim'), null);
	assert.ok(questionError({ ...multi, type: 'choice', other: false }, 'Nim'));
});

test('PRs opened before the end may merge during the grace days', () => {
	const w = { codingStarts: '2026-12-15T00:00:00+05:30', codingEnds: '2027-01-01T23:59:59+05:30' };
	const pr = (createdAt: string, mergedAt: string) => ({ state: 'merged', linkedIssue: 1, createdAt, mergedAt });
	assert.equal(pointsFor(pr('2026-12-30T00:00:00Z', '2027-01-03T10:00:00Z'), 'hard', w), 50);
	assert.equal(pointsFor(pr('2027-01-02T00:00:00Z', '2027-01-03T10:00:00Z'), 'hard', w), 0);
	assert.equal(pointsFor(pr('2026-12-30T00:00:00Z', '2027-01-06T00:00:00Z'), 'hard', w), 0);
	assert.equal(pointsFor(pr('2026-12-10T00:00:00Z', '2026-12-14T00:00:00Z'), 'easy', w), 0);
});
