import { s as leaderboard } from "../../../chunks/queries.js";
import { n as resultsAt, r as resultsOpen } from "../../../chunks/results.js";
// src/routes/leaderboard/+page.server.ts
var load = () => ({
	rows: leaderboard(),
	final: resultsOpen(),
	finalOn: resultsAt().slice(0, 10)
});
export { load };

//# sourceMappingURL=_page.server.ts.js.map