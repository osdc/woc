import { a as redirect, t as error } from "../../../../chunks/exports.js";
import { a as createSession, f as userByLogin, i as cookieOptions, t as SESSION_COOKIE } from "../../../../chunks/auth.js";
import { o as env } from "../../../../chunks/db.js";
// src/routes/login/dev/+server.ts
var GET = ({ cookies, url }) => {
	if (!env.devLogin) error(404, "Not found");
	const user = userByLogin(url.searchParams.get("as") ?? "");
	if (!user) error(404, "No such seeded user. Run npm run seed.");
	const session = createSession(user.id);
	cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
	redirect(302, url.searchParams.get("next")?.match(/^\/(?!\/)/) ? url.searchParams.get("next") : "/dashboard");
};
export { GET };

//# sourceMappingURL=_server.ts.js.map