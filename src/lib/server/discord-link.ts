import { createHmac, timingSafeEqual } from 'node:crypto';
import { run, tx } from './db.ts';

export const LINK_TTL_MS = 15 * 60 * 1000;
const mac = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest('base64url');

export function signLink(secret: string, discordId: string, name: string, now = Date.now()) {
	const body = Buffer.from([discordId, now + LINK_TTL_MS, name].join('.')).toString('base64url');
	return `${body}.${mac(secret, body)}`;
}

export function verifyLink(secret: string, token: string, now = Date.now()) {
	const [body, sig, extra] = token.split('.');
	if (!secret || !body || !sig || extra !== undefined) return null;
	const a = Buffer.from(sig);
	const b = Buffer.from(mac(secret, body));
	if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
	const [id, exp, ...name] = Buffer.from(body, 'base64url').toString().split('.');
	return /^\d{5,25}$/.test(id) && Number(exp) > now ? { id, name: name.join('.') } : null;
}

export const linkDiscord = (userId: number, discordId: string) =>
	tx(() => {
		run('UPDATE users SET discordId = NULL WHERE discordId = ?', discordId);
		run('UPDATE users SET discordId = ? WHERE id = ?', discordId, userId);
	});
