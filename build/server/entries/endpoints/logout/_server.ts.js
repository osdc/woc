import { a as redirect } from "../../../chunks/exports.js";
import { s as invalidateSession, t as SESSION_COOKIE } from "../../../chunks/auth.js";
// src/routes/logout/+server.ts
var POST = ({ cookies }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) invalidateSession(token);
	cookies.delete(SESSION_COOKIE, { path: "/" });
	redirect(303, "/");
};
export { POST };

//# sourceMappingURL=_server.ts.js.map