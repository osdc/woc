import { leaderboard } from '#lib/server/queries.ts';
import { resultsAt, resultsOpen } from '#lib/server/results.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ rows: leaderboard(), final: resultsOpen(), finalOn: resultsAt().slice(0, 10) });
