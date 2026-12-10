import { season } from '#lib/season.ts';
import { leaderboard, projects, stats } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	season,
	featured: projects().slice(0, 6),
	stats: stats(),
	leaderboard: leaderboard(5)
});
