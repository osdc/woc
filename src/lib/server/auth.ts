import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { sha256 } from '@oslojs/crypto/sha2';
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from '@oslojs/encoding';
import { GitHub } from 'arctic';
import type { Role, User } from '../types.ts';
import { all, get, run } from './db.ts';
import { env } from './env.ts';

export const SESSION_COOKIE = 'woc_session';
const DAY = 86400000;
const TTL = 30 * DAY;

export const github = new GitHub(env.clientId, env.clientSecret, `${env.origin}/login/github/callback`);
export const scopesFor = (grant: string | null) => (grant === 'comment' ? ['read:user', 'public_repo'] : ['read:user']);

const hashToken = (token: string) => encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

export function createSession(userId: number) {
	const token = encodeBase32LowerCaseNoPadding(randomBytes(20));
	const expiresAt = Date.now() + TTL;
	run('INSERT INTO sessions (id, userId, expiresAt) VALUES (?, ?, ?)', hashToken(token), userId, expiresAt);
	return { token, expiresAt: new Date(expiresAt) };
}

export function validateSession(token: string): { user: User; expiresAt: Date } | null {
	const id = hashToken(token);
	const row = get<{ userId: number; expiresAt: number }>('SELECT userId, expiresAt FROM sessions WHERE id = ?', id);
	if (!row) return null;
	if (row.expiresAt <= Date.now()) {
		run('DELETE FROM sessions WHERE id = ?', id);
		return null;
	}
	let expiresAt = row.expiresAt;
	if (expiresAt - Date.now() < TTL / 2) {
		expiresAt = Date.now() + TTL;
		run('UPDATE sessions SET expiresAt = ? WHERE id = ?', expiresAt, id);
	}
	const user = userById(row.userId);
	return user ? { user, expiresAt: new Date(expiresAt) } : null;
}

export const invalidateSession = (token: string) => run('DELETE FROM sessions WHERE id = ?', hashToken(token));

export const cookieOptions = (expires: Date) => ({
	path: '/',
	httpOnly: true,
	sameSite: 'lax' as const,
	secure: env.production,
	expires
});

type UserRow = Omit<User, 'roles'> & { granted: string | null };
const USER_SQL = `SELECT u.id, u.githubId, u.login, u.name, u.avatarUrl, u.mentorStatus,
	(SELECT group_concat(role) FROM roles r WHERE r.userId = u.id) AS granted FROM users u`;

function toUser({ granted, ...u }: UserRow): User {
	const roles = new Set<Role>(['contributor', ...((granted?.split(',') ?? []) as Role[])]);
	if (u.mentorStatus === 'approved') roles.add('mentor');
	if (env.admins.has(u.login.toLowerCase())) roles.add('admin');
	return { ...u, roles: [...roles] };
}

export function userById(id: number): User | null {
	const row = get<UserRow>(`${USER_SQL} WHERE u.id = ?`, id);
	return row ? toUser(row) : null;
}

export function userByLogin(login: string): User | null {
	const row = get<UserRow>(`${USER_SQL} WHERE u.login = ?`, login);
	return row ? toUser(row) : null;
}

export const usersWhere = (where: string, ...p: (string | number)[]) =>
	all<UserRow>(`${USER_SQL} WHERE ${where} ORDER BY u.createdAt`, ...p).map(toUser);

export const isAdmin = (u: User | null) => !!u?.roles.includes('admin');
export const isMentor = (u: User | null) => !!u && (u.mentorStatus === 'approved' || isAdmin(u));

export function upsertGithubUser(
	gh: { id: number; login: string; name: string | null; avatar_url: string },
	accessToken: string,
	scopes: string
): number {
	run(
		`INSERT INTO users (githubId, login, name, avatarUrl, accessToken, canComment) VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT (githubId) DO UPDATE SET login = excluded.login, name = excluded.name,
		avatarUrl = excluded.avatarUrl, accessToken = excluded.accessToken, canComment = excluded.canComment`,
		gh.id,
		gh.login,
		gh.name,
		gh.avatar_url,
		encrypt(accessToken),
		/(^|[ ,])(public_)?repo([ ,]|$)/.test(scopes) ? 1 : 0
	);
	return get<{ id: number }>('SELECT id FROM users WHERE githubId = ?', gh.id)!.id;
}

const key = createHash('sha256').update(env.tokenKey).digest();

export function encrypt(text: string): string {
	const iv = randomBytes(12);
	const c = createCipheriv('aes-256-gcm', key, iv);
	const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
	return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(blob: string): string | null {
	try {
		const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64url'));
		const d = createDecipheriv('aes-256-gcm', key, iv);
		d.setAuthTag(tag);
		return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
	} catch {
		return null;
	}
}

export function commentTokenOf(userId: number): string | null {
	const blob = get<{ accessToken: string | null }>('SELECT accessToken FROM users WHERE id = ? AND canComment = 1', userId)?.accessToken;
	return blob ? decrypt(blob) : null;
}

export const canComment = (userId: number) => !!get('SELECT 1 FROM users WHERE id = ? AND canComment = 1', userId);
