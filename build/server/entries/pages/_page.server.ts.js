import { l as season } from "../../chunks/settings.js";
import { d as projects, g as stats, s as leaderboard } from "../../chunks/queries.js";
// src/routes/+page.server.ts
var load = () => ({
	season,
	featured: projects().slice(0, 6),
	stats: stats(),
	leaderboard: leaderboard(5)
});
export { load };

//# sourceMappingURL=_page.server.ts.js.map