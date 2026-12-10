import { error, redirect } from '@sveltejs/kit';
import { generateState } from 'arctic';
import { github, scopesFor } from '#lib/server/auth.ts';
import { env } from '#lib/server/env.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ cookies, url }) => {
	if (!env.clientId) error(503, 'GitHub login is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.');
	const state = generateState();
	const next = url.searchParams.get('next') ?? '/dashboard';
	const opts = { path: '/', httpOnly: true, secure: env.production, maxAge: 600, sameSite: 'lax' as const };
	cookies.set('gh_state', state, opts);
	cookies.set('gh_next', /^\/(?!\/)/.test(next) ? next : '/dashboard', opts);
	redirect(302, github.createAuthorizationURL(state, scopesFor(url.searchParams.get('grant'))).toString(), { external: true });
};
