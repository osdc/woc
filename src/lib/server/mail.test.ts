import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { deliver, io, mailEnabled } = await import('./mail.ts');

const calls: string[] = [];
const sent: Buffer[] = [];
const appended: { box: string; raw: Buffer; flags: string[] }[] = [];
let failAppend = false;
let failSend = false;
io.transport = {
	sendMail: async (o: { raw: Buffer; envelope: { to: string } }) => {
		if (failSend) throw new Error('smtp down');
		calls.push(`send ${o.envelope.to}`);
		sent.push(o.raw);
		return {};
	}
} as never;
io.imap = () =>
	({
		connect: async () => void calls.push('connect'),
		list: async () => [{ path: 'INBOX' }, { path: 'Sent Items', specialUse: '\\Sent' }],
		append: async (box: string, raw: Buffer, flags: string[]) => {
			if (failAppend) throw new Error('imap down');
			calls.push('append');
			appended.push({ box, raw, flags });
			return {};
		},
		logout: async () => void calls.push('logout'),
		close: () => void calls.push('close')
	}) as never;

const m = { subject: 'Hi', title: 'Hello', blocks: ['Body'] };

test('mail stays off locally', () => assert.equal(mailEnabled, false));

test('each sent mail is appended to the Sent folder as the same bytes, over one connection', async () => {
	const r = await Promise.all(['a@x.org', 'b@x.org', 'c@x.org'].map((to) => deliver(to, m)));
	assert.deepEqual(r, Array(3).fill({ sent: true, archived: true }));
	assert.equal(calls.filter((c) => c === 'connect').length, 1);
	assert.ok(calls.indexOf('send a@x.org') < calls.indexOf('append'));
	assert.deepEqual(appended.map((a) => [a.box, a.flags]), Array(3).fill(['Sent Items', ['\\Seen']]));
	assert.deepEqual(appended.map((a) => a.raw), sent);
	assert.match(sent[0].toString(), /Subject: Hi/);
});

test('an append failure is logged, does not throw and does not resend', async () => {
	failAppend = true;
	const before = sent.length;
	assert.deepEqual(await deliver('d@x.org', m), { sent: true, archived: false });
	assert.equal(sent.length, before + 1);
	assert.ok(calls.includes('close'));
	failAppend = false;
	assert.deepEqual(await deliver('e@x.org', m), { sent: true, archived: true });
});

test('a failed send is not archived', async () => {
	failSend = true;
	const before = appended.length;
	assert.deepEqual(await deliver('f@x.org', m), { sent: false, archived: false });
	assert.equal(appended.length, before);
	failSend = false;
});
