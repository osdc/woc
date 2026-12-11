import { l as season, t as rulesNow } from "../../chunks/settings.js";
// src/routes/+layout.server.ts
var load = ({ locals }) => ({
	user: locals.user,
	season,
	rules: rulesNow()
});
export { load };

//# sourceMappingURL=_layout.server.ts.js.map