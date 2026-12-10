import { json } from '@sveltejs/kit';
import { formAction, manifest, queueAction, table, verify } from '#lib/server/admin-api.ts';
import type { RequestHandler } from './$types';

const notFound = () => new Response('Not found', { status: 404 });

export const fallback: RequestHandler = async ({ request, params, url }) => {
	const body = request.method === 'POST' ? await request.text() : '';
	const actor = verify(request, url.pathname, body);
	if (!actor) return notFound();
	const [kind = '', id = '', action = ''] = params.path.split('/');
	const key = `${request.method} ${kind}`;
	if (key === 'GET ') return json(manifest());
	if (key === 'GET table') {
		const t = table(id);
		return t ? json(t) : notFound();
	}
	if (request.method !== 'POST') return notFound();
	const input = JSON.parse(body || '{}') as { id?: unknown; fields?: Record<string, unknown> };
	console.log(`[admin] ${actor} ${kind}/${id}/${action}`);
	const fields = Object.fromEntries(Object.entries(input.fields ?? {}).map(([k, v]) => [k, String(v ?? '').trim()]));
	if (kind === 'queue') return json(await queueAction(id, action, Number(input.id), fields, actor));
	if (kind === 'form') return json(await formAction(id, fields, actor));
	return notFound();
};
