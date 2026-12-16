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

test('digests run Mondays before coding and daily during it, from 10:00 IST, once a day', async () => {
	const { reminderDue } = await import('./reminders.ts');
	const mon = new Date('2026-12-21T04:30:00Z');
	assert.equal(reminderDue(mon, null), true);
	assert.equal(reminderDue(mon, '2026-12-21'), false);
	assert.equal(reminderDue(new Date('2026-12-21T04:29:00Z'), null), false);
	assert.equal(reminderDue(new Date('2026-12-22T04:30:00Z'), null), true);
	assert.equal(reminderDue(new Date('2026-12-12T04:30:00Z'), null), false);
	assert.equal(reminderDue(new Date('2027-01-11T04:30:00Z'), null), false);
});

test('mentor digests only count claims waiting a day; idle claims are warned, then released', async () => {
	const { sendDigests, expireClaims } = await import('./reminders.ts');
	run("INSERT INTO users (githubId, login, name) VALUES (10, 'mo', 'Mo'), (11, 'di', 'Di')");
	run("INSERT INTO form_submissions (userId, form, answers) SELECT id, 'contributor', '{\"email\":\"x@y.z\"}' FROM users WHERE login IN ('mo', 'di')");
	run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'mo')");
	const a = seedIssue(5), b = seedIssue(6), c = seedIssue(7);
	run("INSERT INTO claims (issueId, contributor, status, decidedAt, createdAt) VALUES (?, 'di', 'approved', '2026-12-10T00:00:00Z', '2026-12-10T00:00:00Z'), (?, 'di', 'pending', NULL, '2026-12-20T00:00:00Z'), (?, 'mo', 'approved', '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z')", a, b, c);
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, reviewState, createdAt, updatedAt) VALUES (1, 90, 't', 'u', 'mo', 'open', 'approved', '2026-12-17T00:00:00Z', '2026-12-17T00:00:00Z')");
	assert.equal(sendDigests(new Date('2026-12-20T12:00:00Z')), 0);
	assert.equal(sendDigests(new Date('2026-12-21T04:30:00Z')), 1);
	assert.deepEqual(expireClaims(new Date('2026-12-18T00:00:00Z')), { warned: 0, released: 0 });
	assert.deepEqual(expireClaims(new Date('2026-12-19T12:00:00Z')), { warned: 1, released: 0 });
	assert.deepEqual(expireClaims(new Date('2026-12-21T00:00:00Z')), { warned: 0, released: 0 });
	assert.deepEqual(expireClaims(new Date('2026-12-22T12:00:00Z')), { warned: 0, released: 1 });
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE issueId = ?', a)!.status, 'released');
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE issueId = ?', c)!.status, 'approved');
});

test('unfinished applications are counted and nudged once, only when the draft has an email', async () => {
	const { manifest } = await import('./admin-api.ts');
	const count = () => manifest().stats.find((s) => s.label === 'Unfinished applications')!.value;
	const before = count();
	run("INSERT INTO users (githubId, login, name) VALUES (20, 'dr', 'Dr'), (21, 'ne', 'Ne')");
	run(`INSERT INTO form_drafts (userId, form, answers) SELECT id, 'contributor', CASE login WHEN 'dr' THEN '{"email":"d@r.io"}' ELSE '{}' END FROM users WHERE login IN ('dr', 'ne')`);
	assert.equal(count(), before + 2);
	assert.match((await formAction('nudge', {}, 'admin')).message!, /Nudged 1\./);
	assert.match((await formAction('nudge', {}, 'admin')).message!, /Nudged 0\./);
});

test('reassigning an active claim moves it in one step and respects blocks and the claim limit', async () => {
	run("INSERT INTO users (githubId, login, name) VALUES (30, 'old', 'Old'), (31, 'new', 'New'), (32, 'full', 'Full')");
	const issue = seedIssue(30, 'old');
	const claim = Number(run("INSERT INTO claims (issueId, contributor, status, decidedAt) VALUES (?, 'old', 'approved', '2026-12-16T00:00:00Z')", issue).lastInsertRowid);
	for (const n of [31, 32]) run("INSERT INTO claims (issueId, contributor, status) VALUES (?, 'full', 'pending')", seedIssue(n));
	assert.match((await queueAction('claims', 'reassign', claim, { to: 'full' }, 'admin')).message!, /2 active claims/);
	await formAction('block', { login: 'cy', reason: 'x' }, 'admin');
	assert.match((await queueAction('claims', 'reassign', claim, { to: 'cy' }, 'admin')).message!, /blocked/);
	assert.match((await queueAction('claims', 'reassign', claim, { to: 'ghost' }, 'admin')).message!, /not signed/);
	assert.equal((await queueAction('claims', 'reassign', claim, { to: '@new' }, 'admin')).ok, true);
	assert.equal(get<{ claimedBy: string }>('SELECT claimedBy FROM issues WHERE id = ?', issue)!.claimedBy, 'new');
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE id = ?', claim)!.status, 'released');
	assert.equal(get<{ mentor: string }>("SELECT mentor FROM claims WHERE contributor = 'new' AND status = 'approved'")!.mentor, 'admin');
	assert.equal((await queueAction('claims', 'reassign', claim, { to: 'old' }, 'admin')).ok, false);
});

test('rules are data: the form is prefilled, saving rescores, and the claim limit follows', async () => {
	const { manifest } = await import('./admin-api.ts');
	const { rulesNow } = await import('./settings.ts');
	const prefill = () => Object.fromEntries(manifest().forms.find((f) => f.id === 'rules')!.fields.map((x) => [x.name, x.value]));
	assert.deepEqual(prefill(), { easy: '10', medium: '25', hard: '50', maxClaims: '2' });
	assert.equal((await formAction('rules', { easy: '-1', medium: '25', hard: '50', maxClaims: '2' })).ok, false);
	assert.equal((await formAction('rules', { easy: '10', medium: '25', hard: '50', maxClaims: '0' })).ok, false);
	assert.match((await formAction('rules', { easy: '12', medium: '25', hard: '50', maxClaims: '3' })).message!, /rescored/);
	assert.deepEqual(rulesNow(), { points: { easy: 12, medium: 25, hard: 50 }, maxClaims: 3 });
	assert.equal(prefill().easy, '12');
	assert.equal((await queueAction('claims', 'reassign', Number(get<{ id: number }>("SELECT id FROM claims WHERE contributor = 'new' AND status = 'approved'")!.id), { to: 'full' }, 'admin')).ok, true);
	await formAction('rules', { easy: '10', medium: '25', hard: '50', maxClaims: '2' });
});

test('end-of-season exports rank contributors and list mentors', async () => {
	await formAction('adjust', { login: 'ana', points: '7', reason: 'Talk' }, 'admin');
	const final = table('final')!;
	assert.deepEqual(final.columns, ['rank', 'login', 'name', 'points', 'mergedPrs']);
	assert.deepEqual(final.rows.find((r) => r[1] === 'ana'), [1, 'ana', 'Ana', 7, 0]);
	assert.ok(table('certificates')!.rows.every((r) => Number(r[3]) > 0));
	assert.ok(table('mentorThanks')!.rows.some((r) => r[0] === 'mo'));
});
