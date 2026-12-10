import { error, json } from '@sveltejs/kit';
import { isFormId, saveDraft } from '#lib/server/forms.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) error(401, 'Sign in first');
	if (!isFormId(params.form)) error(404, 'Unknown form');
	const body = (await request.json().catch(() => null)) as { questionId?: unknown; value?: unknown } | null;
	if (!body || typeof body.questionId !== 'string') error(400, 'Expected {questionId, value}');
	const err = saveDraft(locals.user.id, params.form, body.questionId, body.value);
	return err ? json({ ok: false, error: err }, { status: 400 }) : json({ ok: true });
};
