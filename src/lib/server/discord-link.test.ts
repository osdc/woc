import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
const { LINK_TTL_MS, linkDiscord, signLink, verifyLink } = await import('./discord-link.ts');
const { get, run } = await import('./db.ts');

test('link tokens verify, expire and reject tampering', () => {
	const t = signLink('s', '123456789012', 'ana.dev', 1000);
	assert.deepEqual(verifyLink('s', t, 1000), { id: '123456789012', name: 'ana.dev' });
	assert.equal(verifyLink('s', t, 1000 + LINK_TTL_MS), null);
	assert.equal(verifyLink('other', t, 1000), null);
	assert.equal(verifyLink('', t, 1000), null);
	const [body, sig] = t.split('.');
	const forged = Buffer.from(Buffer.from(body, 'base64url').toString().replace('123456789012', '999999999999')).toString('base64url');
	assert.equal(verifyLink('s', `${forged}.${sig}`, 1000), null);
	assert.equal(verifyLink('s', 'garbage', 1000), null);
});

test('a Discord account links to one GitHub user at a time', () => {
	run("INSERT INTO users (githubId, login) VALUES (1, 'ana'), (2, 'bo')");
	linkDiscord(1, '123456789012');
	linkDiscord(2, '123456789012');
	assert.equal(get<{ discordId: string | null }>("SELECT discordId FROM users WHERE login = 'ana'")!.discordId, null);
	assert.equal(get<{ discordId: string }>("SELECT discordId FROM users WHERE login = 'bo'")!.discordId, '123456789012');
});
