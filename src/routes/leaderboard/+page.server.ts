import { leaderboard } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ rows: leaderboard() });
