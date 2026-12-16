import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desired, fitMessage, id, plan, sig, type Seen, type Spec } from './layout.ts';

const applied = (specs: Spec[], prev = new Map<string, Seen>()) => {
	const seen = new Map(prev);
	for (const a of plan(specs, prev)) seen.set(id(a.spec), { name: a.spec.name, parent: a.spec.parent, perms: a.spec.kind === 'role' ? undefined : sig(a.spec.access) });
	return seen;
};

const osdc = [{ owner: 'osdc', repo: 'Resrap' }, { owner: 'osdc', repo: 'minerva' }];

test('sync is idempotent', () => {
	const specs = desired(osdc, []);
	const first = plan(specs, new Map());
	assert.ok(first.every((a) => a.op === 'create'));
	assert.equal(first.filter((a) => a.spec.kind === 'role').length, 2 + 2 * osdc.length);
	assert.deepEqual(first.slice(0, 6).map((a) => a.spec.kind), Array(6).fill('role'));
	assert.deepEqual(plan(specs, applied(specs)), []);
	assert.ok(first.some((a) => a.spec.key === 'osdc/resrap:help' && a.spec.type === 'forum' && a.spec.name === 'resrap-help'));
});

test('removed projects are archived, never deleted, and come back', () => {
	const seen = applied(desired(osdc, []));
	const gone = plan(desired(osdc.slice(1), ['osdc/resrap']), seen);
	assert.ok(gone.every((a) => a.op === 'update'));
	assert.deepEqual(gone.filter((a) => a.spec.kind === 'channel').map((a) => a.spec.parent), ['archived', 'archived', 'archived']);
	assert.ok(gone.some((a) => a.spec.key === 'proj:osdc/resrap' && a.spec.kind === 'category'));
	const after = applied(desired(osdc.slice(1), ['osdc/resrap']), seen);
	assert.deepEqual(plan(desired(osdc.slice(1), ['osdc/resrap']), after), []);
	assert.equal(plan(desired(osdc.slice(1), ['osdc/never']), after).length, 0);
	const back = plan(desired(osdc, ['osdc/resrap']), after);
	assert.ok(back.filter((a) => a.spec.kind === 'channel').every((a) => a.op === 'update' && a.spec.parent === 'proj:osdc/resrap'));
});

test('hand edits are repaired', () => {
	const specs = desired(osdc, []);
	const seen = applied(specs);
	seen.set('channel:general', { name: 'chit-chat', parent: 'woc', perms: '' });
	seen.delete('channel:mentors');
	const fix = plan(specs, seen);
	assert.deepEqual(fix.map((a) => [a.op, a.spec.key]), [['update', 'general'], ['create', 'mentors']]);
});

test('project list message stays under the Discord limit', () => {
	const lines = Array.from({ length: 60 }, (_, i) => `owner${i}/repo${i}: ${'x'.repeat(60)} (easy)`);
	const text = fitMessage('Projects:\n', lines, (n) => `…and ${n} more at https://woc.osdc.dev/projects`);
	assert.ok(text.length <= 2000);
	assert.match(text, /and \d+ more/);
	assert.equal(fitMessage('h', ['a', 'b'], () => 'more'), 'h\na\nb');
});
