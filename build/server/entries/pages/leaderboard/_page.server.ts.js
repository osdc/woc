import { s as leaderboard } from "../../../chunks/queries.js";
// src/routes/leaderboard/+page.server.ts
var load = () => ({ rows: leaderboard() });
export { load };

//# sourceMappingURL=_page.server.ts.js.map