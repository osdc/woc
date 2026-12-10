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

test('manifest lists every queue, form and table, and unknown actions are refused', () => {
	const m = manifest();
	assert.deepEqual(m.queues.map((q) => q.id), ['mentors', 'proposals', 'live', 'team']);
	assert.ok(m.tables.some((t) => t.id === 'contributors'));
	assert.equal(queueAction('mentors', 'delete', 1).ok, false);
	assert.equal(queueAction('mentors', 'approve', 0).ok, false);
});
