import { a as redirect, t as error } from "../../../../chunks/exports.js";
import { generateState } from "arctic";
import { o as github, u as scopesFor } from "../../../../chunks/auth.js";
import { o as env } from "../../../../chunks/db.js";
// src/routes/login/github/+server.ts
var GET = ({ cookies, url }) => {
	if (!env.clientId) error(503, "GitHub login is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.");
	const state = generateState();
	const next = url.searchParams.get("next") ?? "/dashboard";
	const opts = {
		path: "/",
		httpOnly: true,
		secure: env.production,
		maxAge: 600,
		sameSite: "lax"
	};
	cookies.set("gh_state", state, opts);
	cookies.set("gh_next", /^\/(?!\/)/.test(next) ? next : "/dashboard", opts);
	redirect(302, github.createAuthorizationURL(state, scopesFor(url.searchParams.get("grant"))).toString(), { external: true });
};
export { GET };

//# sourceMappingURL=_server.ts.js.map