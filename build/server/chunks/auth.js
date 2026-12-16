import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from "@oslojs/encoding";
import { GitHub } from "arctic";
import { i as run, o as env, r as get, t as all } from "./db.js";
// src/lib/server/auth.ts
var SESSION_COOKIE = "woc_session";
var TTL = 2592e6;
var github = new GitHub(env.clientId, env.clientSecret, `${env.origin}/login/github/callback`);
var scopesFor = (grant) => grant === "comment" ? ["read:user", "public_repo"] : ["read:user"];
var hashToken = (token) => encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
function createSession(userId) {
	const token = encodeBase32LowerCaseNoPadding(randomBytes(20));
	const expiresAt = Date.now() + TTL;
	run("INSERT INTO sessions (id, userId, expiresAt) VALUES (?, ?, ?)", hashToken(token), userId, expiresAt);
	return {
		token,
		expiresAt: new Date(expiresAt)
	};
}
function validateSession(token) {
	const id = hashToken(token);
	const row = get("SELECT userId, expiresAt FROM sessions WHERE id = ?", id);
	if (!row) return null;
	if (row.expiresAt <= Date.now()) {
		run("DELETE FROM sessions WHERE id = ?", id);
		return null;
	}
	let expiresAt = row.expiresAt;
	if (expiresAt - Date.now() < TTL / 2) {
		expiresAt = Date.now() + TTL;
		run("UPDATE sessions SET expiresAt = ? WHERE id = ?", expiresAt, id);
	}
	const user = userById(row.userId);
	return user ? {
		user,
		expiresAt: new Date(expiresAt)
	} : null;
}
var invalidateSession = (token) => run("DELETE FROM sessions WHERE id = ?", hashToken(token));
var cookieOptions = (expires) => ({
	path: "/",
	httpOnly: true,
	sameSite: "lax",
	secure: env.production,
	expires
});
var USER_SQL = `SELECT u.id, u.githubId, u.login, u.name, u.avatarUrl, u.mentorStatus,
	(SELECT group_concat(role) FROM roles r WHERE r.userId = u.id) AS granted FROM users u`;
function toUser({ granted, ...u }) {
	const roles = /* @__PURE__ */ new Set(["contributor", ...granted?.split(",") ?? []]);
	if (u.mentorStatus === "approved") roles.add("mentor");
	if (env.admins.has(u.login.toLowerCase())) roles.add("admin");
	return {
		...u,
		roles: [...roles]
	};
}
function userById(id) {
	const row = get(`${USER_SQL} WHERE u.id = ?`, id);
	return row ? toUser(row) : null;
}
function userByLogin(login) {
	const row = get(`${USER_SQL} WHERE u.login = ?`, login);
	return row ? toUser(row) : null;
}
var usersWhere = (where, ...p) => all(`${USER_SQL} WHERE ${where} ORDER BY u.createdAt`, ...p).map(toUser);
var isAdmin = (u) => !!u?.roles.includes("admin");
var isMentor = (u) => !!u && (u.mentorStatus === "approved" || isAdmin(u));
function upsertGithubUser(gh, accessToken, scopes) {
	run(`INSERT INTO users (githubId, login, name, avatarUrl, accessToken, canComment) VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT (githubId) DO UPDATE SET login = excluded.login, name = excluded.name,
		avatarUrl = excluded.avatarUrl, accessToken = excluded.accessToken, canComment = excluded.canComment`, gh.id, gh.login, gh.name, gh.avatar_url, encrypt(accessToken), /(^|[ ,])(public_)?repo([ ,]|$)/.test(scopes) ? 1 : 0);
	return get("SELECT id FROM users WHERE githubId = ?", gh.id).id;
}
var key = createHash("sha256").update(env.tokenKey).digest();
function encrypt(text) {
	const iv = randomBytes(12);
	const c = createCipheriv("aes-256-gcm", key, iv);
	const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
	return [
		iv,
		c.getAuthTag(),
		enc
	].map((b) => b.toString("base64url")).join(".");
}
function decrypt(blob) {
	try {
		const [iv, tag, enc] = blob.split(".").map((s) => Buffer.from(s, "base64url"));
		const d = createDecipheriv("aes-256-gcm", key, iv);
		d.setAuthTag(tag);
		return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
	} catch {
		return null;
	}
}
function commentTokenOf(userId) {
	const blob = get("SELECT accessToken FROM users WHERE id = ? AND canComment = 1", userId)?.accessToken;
	return blob ? decrypt(blob) : null;
}
var canComment = (userId) => !!get("SELECT 1 FROM users WHERE id = ? AND canComment = 1", userId);
export { createSession as a, isAdmin as c, upsertGithubUser as d, userByLogin as f, cookieOptions as i, isMentor as l, validateSession as m, canComment as n, github as o, usersWhere as p, commentTokenOf as r, invalidateSession as s, SESSION_COOKIE as t, scopesFor as u };

//# sourceMappingURL=auth.js.map