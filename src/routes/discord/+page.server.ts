import { fail } from '@sveltejs/kit';
import { linkDiscord, verifyLink } from '#lib/server/discord-link.ts';
import { env } from '#lib/server/env.ts';
import { requireUser } from '#lib/server/guards.ts';
import type { Actions, PageServerLoad } from './$types';

const token = (url: URL) => verifyLink(env.discordLinkSecret, url.searchParams.get('t') ?? '');

export const load: PageServerLoad = (event) => {
	const user = requireUser(event);
	return { login: user.login, discord: token(event.url)?.name ?? null };
};

export const actions: Actions = {
	default: (event) => {
		const user = requireUser(event);
		const t = token(event.url);
		if (!t) return fail(400, { message: 'This link has expired. Run /link in Discord again.' });
		linkDiscord(user.id, t.id);
		return { linked: t.name };
	}
};
