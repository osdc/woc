import { t as building } from "../chunks/server.js";
import { i as cookieOptions, m as validateSession, t as SESSION_COOKIE } from "../chunks/auth.js";
import { i as startReminders, t as startSync } from "../chunks/sync.js";
// src/hooks.server.ts
var init = () => {
	if (building) return;
	startSync();
	startReminders();
};
var handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	const session = token ? validateSession(token) : null;
	if (token && !session) event.cookies.delete(SESSION_COOKIE, { path: "/" });
	if (session) event.cookies.set(SESSION_COOKIE, token, cookieOptions(session.expiresAt));
	event.locals.user = session?.user ?? null;
	return resolve(event);
};
export { handle, init };

//# sourceMappingURL=hooks.server.js.map