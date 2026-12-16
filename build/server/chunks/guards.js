import { a as redirect, n as fail, t as error } from "./exports.js";
import { c as isAdmin, l as isMentor } from "./auth.js";
// src/lib/server/guards.ts
function requireUser(event) {
	if (!event.locals.user) redirect(303, `/login/github?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	return event.locals.user;
}
function requireMentor(event) {
	const user = requireUser(event);
	if (!isMentor(user)) error(403, "Mentors only. Apply at /apply/mentor and wait for admin approval.");
	return user;
}
function requireAdmin(event) {
	const user = requireUser(event);
	if (!isAdmin(user)) error(403, "Admins only.");
	return user;
}
var field = async (request, ...names) => {
	const data = await request.formData();
	return names.map((n) => String(data.get(n) ?? "").trim());
};
var toAction = (r) => r.ok ? { success: true } : fail(r.status, { message: r.message });
export { toAction as a, requireUser as i, requireAdmin as n, requireMentor as r, field as t };

//# sourceMappingURL=guards.js.map