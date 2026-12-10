import { error, redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, cookieOptions, createSession, userByLogin } from '#lib/server/auth.ts';
import { env } from '#lib/server/env.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ cookies, url }) => {
	if (!env.devLogin) error(404, 'Not found');
	const user = userByLogin(url.searchParams.get('as') ?? '');
	if (!user) error(404, 'No such seeded user. Run npm run seed.');
	const session = createSession(user.id);
	cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
	redirect(302, url.searchParams.get('next')?.match(/^\/(?!\/)/) ? url.searchParams.get('next')! : '/dashboard');
};
