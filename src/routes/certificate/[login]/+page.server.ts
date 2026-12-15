import { error } from '@sveltejs/kit';
import { certificateOf, resultsAt, resultsOpen } from '#lib/server/results.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	if (!resultsOpen()) error(404, `Certificates are available from ${resultsAt().slice(0, 10)}, once the scores are final.`);
	const cert = certificateOf(params.login);
	if (!cert) error(404, 'No certificate for this GitHub user.');
	return { cert };
};
