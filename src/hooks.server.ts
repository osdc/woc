import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { SESSION_COOKIE, cookieOptions, validateSession } from '#lib/server/auth.ts';
import { startSync } from '#lib/server/sync.ts';

export const init: ServerInit = () => {
	if (!building) startSync();
};

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	const session = token ? validateSession(token) : null;
	if (token && !session) event.cookies.delete(SESSION_COOKIE, { path: '/' });
	if (session) event.cookies.set(SESSION_COOKIE, token!, cookieOptions(session.expiresAt));
	event.locals.user = session?.user ?? null;
	return resolve(event);
};
