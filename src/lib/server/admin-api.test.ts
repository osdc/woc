import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { signPayload } from '../admin-contract.ts';

process.env.DATABASE_PATH = ':memory:';
process.env.ADMIN_API_SECRET = 'test-secret';
const { verify, manifest, queueAction } = await import('./admin-api.ts');

const req = (path: string, body: string, opts: { ts?: number; secret?: string; actor?: string } = {}) => {
	const ts = String(opts.ts ?? Date.now());
	const actor = opts.actor ?? 'life2harsh';
	const sig = createHmac('sha256', opts.secret ?? 'test-secret').update(signPayload(ts, 'POST', path, actor, body)).digest('hex');
	return new Request(`http://x${path}`, { method: 'POST', body, headers: { 'x-osdc-ts': ts, 'x-osdc-actor': actor, 'x-osdc-sig': sig } });
};

test('admin requests need a fresh signature from the shared secret', () => {
	const path = '/api/admin/queue/mentors/approve';
	assert.equal(verify(req(path, '{"id":1}'), path, '{"id":1}'), 'life2harsh');
	assert.equal(verify(req(path, '{"id":1}'), path, '{"id":2}'), null);
	assert.equal(verify(req(path, '{"id":1}'), '/api/admin/queue/team/revoke', '{"id":1}'), null);
	assert.equal(verify(req(path, '', { secret: 'wrong' }), path, ''), null);
	assert.equal(verify(req(path, '', { ts: Date.now() - 120000 }), path, ''), null);
	assert.equal(verify(new Request('http://x', { method: 'POST' }), path, ''), null);
});

test('manifest lists every queue, form and table, and unknown actions are refused', async () => {
	const m = manifest();
	assert.deepEqual(m.queues.map((q) => q.id).slice(0, 10), ['mentors', 'mentorRequests', 'proposals', 'live', 'team', 'stuck', 'idle', 'review', 'zero', 'gaps']);
	assert.ok(m.tables.some((t) => t.id === 'contributors'));
	assert.equal((await queueAction('mentors', 'delete', 1)).ok, false);
	assert.equal((await queueAction('mentors', 'approve', 0)).ok, false);
});

test('editing a live project updates its fields and mentors, and rejects bad input', async () => {
	const { run, get, all } = await import('./db.ts');
	run("INSERT INTO projects (owner, repo, status) VALUES ('osdc', 'demo', 'approved')");
	const id = get<{ id: number }>("SELECT id FROM projects WHERE repo = 'demo'")!.id;
	assert.equal((await queueAction('live', 'edit', id, { tagline: 'New', language: 'Go', stack: 'Go', difficulty: 'hard', setup: '', mentors: '@alice, bob' })).ok, true);
	assert.deepEqual({ ...get<{ tagline: string; difficulty: string }>("SELECT tagline, difficulty FROM projects WHERE id = ?", id)! }, { tagline: 'New', difficulty: 'hard' });
	assert.deepEqual(all<{ login: string }>('SELECT login FROM project_mentors WHERE projectId = ? ORDER BY login', id).map((r) => r.login), ['alice', 'bob']);
	assert.equal((await queueAction('live', 'edit', id, { difficulty: 'extreme' })).ok, false);
	assert.equal((await queueAction('live', 'edit', id, { difficulty: 'easy', mentors: 'not a login!' })).ok, false);
	assert.equal(get<{ difficulty: string }>('SELECT difficulty FROM projects WHERE id = ?', id)!.difficulty, 'hard');
});

const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
const setup = async () => {
	const { run, get } = await import('./db.ts');
	const slug = `r${Math.random().toString(36).slice(2, 8)}`;
	run("INSERT INTO projects (owner, repo, status, areas) VALUES ('osdc', ?, 'approved', 'Backend')", slug);
	const pid = get<{ id: number }>('SELECT id FROM projects WHERE repo = ?', slug)!.id;
	run('INSERT INTO project_mentors (projectId, login) VALUES (?, ?)', pid, 'mentor1');
	const issue = (n: number, difficulty: string | null) => {
		run("INSERT INTO issues (projectId, number, title, url, state, difficulty, author, createdAt, updatedAt) VALUES (?, ?, 't', 'u', 'open', ?, 'm', ?, ?)", pid, n, difficulty, ago(0), ago(0));
		return get<{ id: number }>('SELECT id FROM issues WHERE projectId = ? AND number = ?', pid, n)!.id;
	};
	return { pid, issue };
};

test('admins can approve a stuck claim on behalf of the mentor', async () => {
	const { run, get } = await import('./db.ts');
	const { issue } = await setup();
	const iid = issue(1, 'easy');
	run('INSERT INTO claims (issueId, contributor, createdAt) VALUES (?, ?, ?)', iid, 'kid', ago(50));
	const cid = get<{ id: number }>('SELECT id FROM claims WHERE issueId = ?', iid)!.id;
	const ids = () => manifest().queues.find((q) => q.id === 'stuck')!.items.map((i) => i.id);
	assert.ok(ids().includes(String(cid)));
	assert.equal((await queueAction('stuck', 'approve', cid, {}, 'boss')).ok, true);
	assert.deepEqual({ ...get<{ status: string; mentor: string }>('SELECT status, mentor FROM claims WHERE id = ?', cid)! }, { status: 'approved', mentor: 'boss' });
	assert.equal(get<{ claimedBy: string }>('SELECT claimedBy FROM issues WHERE id = ?', iid)!.claimedBy, 'kid');
	assert.equal((await queueAction('stuck', 'approve', cid, {}, 'boss')).ok, false);
	assert.ok(!ids().includes(String(cid)));
});

test('approved claims with no PR after the idle limit show up and can be released', async () => {
	const { run, get } = await import('./db.ts');
	const { pid, issue } = await setup();
	const [a, b] = [issue(1, 'easy'), issue(2, 'easy')];
	run("INSERT INTO claims (issueId, contributor, status, decidedAt) VALUES (?, 'idler', 'approved', ?), (?, 'worker', 'approved', ?)", a, ago(24 * 6), b, ago(24 * 6));
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, reviewState, linkedIssue, createdAt, updatedAt) VALUES (?, 9, 'p', 'u', 'worker', 'open', 'none', 2, ?, ?)", pid, ago(0), ago(0));
	const idle = manifest().queues.find((q) => q.id === 'idle')!.items;
	const mine = idle.filter((i) => i.person?.login === 'idler' || i.person?.login === 'worker').map((i) => i.person!.login);
	assert.deepEqual(mine, ['idler']);
	const cid = get<{ id: number }>("SELECT id FROM claims WHERE contributor = 'idler'")!.id;
	assert.equal((await queueAction('idle', 'release', cid)).ok, true);
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE id = ?', cid)!.status, 'released');
});

test('admins can recover points from a released completed claim', async () => {
	const { run, get } = await import('./db.ts');
	const { leaderboard } = await import('./queries.ts');
	const { pid, issue } = await setup();
	const iid = issue(8, 'hard');
	run("INSERT INTO users (githubId, login) VALUES (40, 'dev')");
	run("INSERT INTO claims (issueId, contributor, status) VALUES (?, 'dev', 'released')", iid);
	const claim = get<{ id: number }>('SELECT id FROM claims WHERE issueId = ?', iid)!.id;
	run("UPDATE issues SET state = 'closed' WHERE id = ?", iid);
	assert.ok(manifest().queues.find((q) => q.id === 'released')!.items.some((i) => i.id === String(claim)));
	assert.deepEqual(await queueAction('released', 'recover', claim, {}, 'admin'), { ok: true });
	assert.equal(get<{ status: string }>('SELECT status FROM claims WHERE id = ?', claim)!.status, 'approved');
	assert.equal(get<{ claimedBy: string }>('SELECT claimedBy FROM issues WHERE id = ?', iid)!.claimedBy, 'dev');
	assert.equal(leaderboard().find((r) => r.login === 'dev')!.points, 50);
});

test('linking an issue to a zero-point merged PR rescores it and checks the project', async () => {
	const { run, get } = await import('./db.ts');
	const { pid, issue } = await setup();
	const other = await setup();
	const iid = issue(3, 'medium');
	other.issue(7, 'easy');
	run("INSERT INTO claims (issueId, contributor, status, decidedAt) VALUES (?, 'dev', 'approved', ?)", iid, ago(1));
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, reviewState, mergedAt, createdAt, updatedAt) VALUES (?, 5, 'p', 'u', 'dev', 'merged', 'approved', '2026-12-20T10:00:00Z', ?, ?)", pid, ago(0), ago(0));
	const prid = get<{ id: number }>('SELECT id FROM pull_requests WHERE projectId = ? AND number = 5', pid)!.id;
	const zero = manifest().queues.find((q) => q.id === 'zero')!.items.find((i) => i.id === String(prid))!;
	assert.match(zero.detail![0].value, /Not linked to an issue/);
	assert.equal((await queueAction('zero', 'link', prid, { issue: '7' })).ok, false);
	assert.equal((await queueAction('zero', 'link', prid, { issue: '#3' })).ok, true);
	assert.deepEqual({ ...get<{ linkedIssue: number; points: number; linkedManual: number }>('SELECT linkedIssue, points, linkedManual FROM pull_requests WHERE id = ?', prid)! }, { linkedIssue: 3, points: 25, linkedManual: 1 });
});

test('health stats count setup gaps and mentor backlog', async () => {
	const { run } = await import('./db.ts');
	const stat = (l: string) => manifest().stats.find((s) => s.label === l)!;
	const before = { areas: stat('Projects without areas').value, mentors: stat('Projects without mentors').value, unl: stat('Unlabelled open issues').value, rev: stat('PRs waiting on review').value };
	run("INSERT INTO projects (owner, repo, status) VALUES ('osdc', 'bare', 'approved')");
	const { pid, issue } = await setup();
	issue(1, null);
	run("INSERT INTO pull_requests (projectId, number, title, url, author, state, reviewState, createdAt, updatedAt) VALUES (?, 4, 'p', 'u', 'x', 'open', 'none', ?, ?)", pid, ago(24 * 4), ago(24 * 4));
	assert.equal(stat('Projects without areas').value, before.areas + 1);
	assert.equal(stat('Projects without mentors').value, before.mentors + 1);
	assert.equal(stat('Unlabelled open issues').value, before.unl + 1);
	assert.equal(stat('PRs waiting on review').value, before.rev + 1);
	assert.equal(stat('PRs waiting on review').tone, 'bad');
	assert.ok(manifest().queues.find((q) => q.id === 'gaps')!.items.some((i) => i.cells[0] === 'osdc/bare' && String(i.cells[1]).includes('no areas')));
});

test('the contributor form offers only live projects', async () => {
	const { run } = await import('./db.ts');
	const { schemaOf } = await import('./forms.ts');
	run("INSERT INTO projects (owner, repo, status) VALUES ('osdc', 'gone', 'rejected'), ('osdc', 'here', 'approved')");
	const opts = schemaOf('contributor').questions.find((q) => q.id === 'projects')!.options!;
	assert.ok(opts.includes('osdc/here'));
	assert.ok(!opts.includes('osdc/gone'));
	assert.equal(opts.at(-1), 'Not sure yet');
});
