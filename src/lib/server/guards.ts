import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { User } from '../types.ts';
import { isAdmin, isMentor } from './auth.ts';

export function requireUser(event: Pick<RequestEvent, 'locals' | 'url'>): User {
	if (!event.locals.user) redirect(303, `/login/github?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	return event.locals.user;
}

export function requireMentor(event: Pick<RequestEvent, 'locals' | 'url'>): User {
	const user = requireUser(event);
	if (!isMentor(user)) error(403, 'Mentors only. Apply at /apply/mentor and wait for admin approval.');
	return user;
}

export function requireAdmin(event: Pick<RequestEvent, 'locals' | 'url'>): User {
	const user = requireUser(event);
	if (!isAdmin(user)) error(403, 'Admins only.');
	return user;
}

export const field = async (request: Request, ...names: string[]) => {
	const data = await request.formData();
	return names.map((n) => String(data.get(n) ?? '').trim());
};

export const toAction = (r: { ok: true } | { ok: false; status: number; message: string }) =>
	r.ok ? { success: true } : fail(r.status, { message: r.message });
