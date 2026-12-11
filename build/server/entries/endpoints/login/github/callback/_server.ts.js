import { a as redirect, t as error } from "../../../../../chunks/exports.js";
import { a as createSession, d as upsertGithubUser, i as cookieOptions, o as github, t as SESSION_COOKIE } from "../../../../../chunks/auth.js";
import { n as gh } from "../../../../../chunks/github.js";
// src/routes/login/github/callback/+server.ts
var GET = async ({ cookies, url }) => {
	const state = url.searchParams.get("state");
	const code = url.searchParams.get("code");
	if (!state || !code || state !== cookies.get("gh_state")) error(400, "Login expired. Please try again.");
	let userId;
	try {
		const tokens = await github.validateAuthorizationCode(code);
		const accessToken = tokens.accessToken();
		const { data } = await gh("/user", accessToken);
		userId = upsertGithubUser(data, accessToken, String(tokens.data.scope ?? ""));
	} catch (e) {
		console.error("[auth]", e);
		error(400, "GitHub login failed. Please try again.");
	}
	const session = createSession(userId);
	cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
	const next = cookies.get("gh_next") ?? "/dashboard";
	cookies.delete("gh_state", { path: "/" });
	cookies.delete("gh_next", { path: "/" });
	redirect(302, next);
};
export { GET };

//# sourceMappingURL=_server.ts.js.map