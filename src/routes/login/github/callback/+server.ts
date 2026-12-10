import { error, redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, cookieOptions, createSession, github, upsertGithubUser } from '#lib/server/auth.ts';
import { gh } from '#lib/server/github.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const state = url.searchParams.get('state');
	const code = url.searchParams.get('code');
	if (!state || !code || state !== cookies.get('gh_state')) error(400, 'Login expired. Please try again.');
	let userId: number;
	try {
		const tokens = await github.validateAuthorizationCode(code);
		const accessToken = tokens.accessToken();
		const { data } = await gh<{ id: number; login: string; name: string | null; avatar_url: string }>('/user', accessToken);
		userId = upsertGithubUser(data!, accessToken, String((tokens.data as { scope?: string }).scope ?? ''));
	} catch (e) {
		console.error('[auth]', e);
		error(400, 'GitHub login failed. Please try again.');
	}
	const session = createSession(userId);
	cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
	const next = cookies.get('gh_next') ?? '/dashboard';
	cookies.delete('gh_state', { path: '/' });
	cookies.delete('gh_next', { path: '/' });
	redirect(302, next);
};
