import { n as fail } from "../../../chunks/exports.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { a as tx, i as run, o as env } from "../../../chunks/db.js";
import { i as requireUser } from "../../../chunks/guards.js";
// src/lib/server/discord-link.ts
var mac = (secret, body) => createHmac("sha256", secret).update(body).digest("base64url");
function verifyLink(secret, token, now = Date.now()) {
	const [body, sig, extra] = token.split(".");
	if (!secret || !body || !sig || extra !== void 0) return null;
	const a = Buffer.from(sig);
	const b = Buffer.from(mac(secret, body));
	if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
	const [id, exp, ...name] = Buffer.from(body, "base64url").toString().split(".");
	return /^\d{5,25}$/.test(id) && Number(exp) > now ? {
		id,
		name: name.join(".")
	} : null;
}
var linkDiscord = (userId, discordId) => tx(() => {
	run("UPDATE users SET discordId = NULL WHERE discordId = ?", discordId);
	run("UPDATE users SET discordId = ? WHERE id = ?", discordId, userId);
});
// src/routes/discord/+page.server.ts
var token = (url) => verifyLink(env.discordLinkSecret, url.searchParams.get("t") ?? "");
var load = (event) => {
	return {
		login: requireUser(event).login,
		discord: token(event.url)?.name ?? null
	};
};
var actions = { default: (event) => {
	const user = requireUser(event);
	const t = token(event.url);
	if (!t) return fail(400, { message: "This link has expired. Run /link in Discord again." });
	linkDiscord(user.id, t.id);
	return { linked: t.name };
} };
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map