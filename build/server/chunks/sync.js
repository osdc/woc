import { a as tx, i as run, o as env, r as get, t as all } from "./db.js";
import { d as season, i as difficultyFromLabels, o as linkedIssueNumber } from "./settings.js";
import { n as emailOf, o as send } from "./mail.js";
import { r as gh } from "./github.js";
import { m as rescore } from "./queries.js";
import { m as retryAssignments, p as releaseClaimAs, t as adoptGithubAssignees } from "./claims.js";
var DAY = 864e5;
var KEY = "reminders:last";
var first = (u) => u.name?.split(" ")[0] || u.login;
var ago = (now, ms) => new Date(now.getTime() - ms).toISOString();
var iso = (s) => new Date(s).toISOString();
var istDay = (t) => new Date(t + 198e5).toISOString().slice(0, 10);
var mentored = (alias) => `JOIN project_mentors pm ON pm.projectId = ${alias}.projectId AND pm.login = u.login JOIN projects p ON p.id = pm.projectId AND p.status = 'approved'`;
function sendDigests(now = /* @__PURE__ */ new Date()) {
	let mentors = 0;
	for (const m of all(`SELECT u.id, u.login, u.name,
		(SELECT count(*) FROM claims c JOIN issues i ON i.id = c.issueId ${mentored("i")} WHERE c.status = 'pending' AND c.createdAt < ?) AS claims,
		(SELECT count(*) FROM pull_requests pr ${mentored("pr")} WHERE pr.state = 'open' AND pr.reviewState = 'none' AND pr.updatedAt < ?) AS prs
		FROM users u WHERE u.blocked = 0 AND u.login IN (SELECT login FROM project_mentors)`, ago(now, DAY), ago(now, 3 * DAY))) {
		const to = emailOf(m.id);
		if (!to || !m.claims && !m.prs) continue;
		send(to, "mentorDigest", {
			name: first(m),
			claims: m.claims,
			prs: m.prs
		});
		mentors++;
	}
	return mentors;
}
function expireClaims(now = /* @__PURE__ */ new Date()) {
	const start = iso(season.codingStarts);
	if (now.toISOString() < start || now.toISOString() > iso(season.codingEnds)) return {
		warned: 0,
		released: 0
	};
	const held = all(`SELECT u.id, u.login, u.name, c.id AS claimId, p.owner || '/' || p.repo AS repo, i.number, max(c.decidedAt, ?1) AS clock, c.warnedAt
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved' JOIN users u ON u.login = c.contributor
		WHERE c.status = 'approved' AND i.state = 'open' AND u.blocked = 0 AND max(c.decidedAt, ?1) < ?2
		AND NOT EXISTS (SELECT 1 FROM pull_requests pr WHERE pr.projectId = i.projectId AND pr.author = c.contributor AND pr.state != 'closed'
			AND (pr.linkedIssue = i.number OR pr.createdAt > max(c.decidedAt, ?1)))`, start, ago(now, 4 * DAY));
	let warned = 0, released = 0;
	for (const c of held) {
		const to = emailOf(c.id);
		if (!c.warnedAt) {
			const on = Math.max(Date.parse(c.clock) + 7 * DAY, now.getTime() + 2 * DAY);
			run("UPDATE claims SET warnedAt = ? WHERE id = ?", now.toISOString(), c.claimId);
			send(to, "idleClaim", {
				name: first(c),
				repo: c.repo,
				number: c.number,
				releaseOn: istDay(on)
			});
			warned++;
		} else if (c.clock < ago(now, 7 * DAY) && c.warnedAt < ago(now, 2 * DAY)) {
			if (!releaseClaimAs(c.claimId).ok) continue;
			send(to, "claimExpired", {
				name: first(c),
				repo: c.repo,
				number: c.number
			});
			released++;
		}
	}
	return {
		warned,
		released
	};
}
var sendReminders = (now = /* @__PURE__ */ new Date()) => ({
	mentors: sendDigests(now),
	...expireClaims(now)
});
function reminderDue(now, last) {
	const ist = new Date(now.getTime() + 198e5);
	const t = now.getTime();
	if (ist.getUTCHours() < 10) return false;
	if (t < Date.parse(season.applyOpens) || t > Date.parse(season.codingEnds)) return false;
	if (t < Date.parse(season.codingStarts) && ist.getUTCDay() !== 1) return false;
	return last !== ist.toISOString().slice(0, 10);
}
function startReminders() {
	const g = globalThis;
	if (g.__wocReminders) return;
	g.__wocReminders = true;
	const tick = () => {
		const now = /* @__PURE__ */ new Date();
		const e = expireClaims(now);
		if (e.warned || e.released) console.log(`[reminders] claims warned ${e.warned}, released ${e.released}`);
		if (!reminderDue(now, get("SELECT syncedAt FROM sync_state WHERE key = ?", KEY)?.syncedAt)) return;
		run("INSERT INTO sync_state (key, syncedAt) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET syncedAt = excluded.syncedAt", KEY, istDay(now.getTime()));
		console.log(`[reminders] mentor digests ${sendDigests(now)}`);
	};
	setInterval(tick, 9e5).unref();
	tick();
}
// src/lib/server/sync.ts
var MAX_PAGES = 10;
async function fetchPages(key, url, stop) {
	const etag = get("SELECT etag FROM sync_state WHERE key = ?", key)?.etag;
	let res = await gh(url, env.syncToken, { etag });
	if (res.status === 304) return null;
	const firstEtag = res.etag;
	const items = [].concat(res.data);
	for (let page = 1; res.next && page < MAX_PAGES && !(stop && stop(items[items.length - 1])); page++) {
		res = await gh(res.next, env.syncToken);
		items.push(...res.data);
	}
	run(`INSERT INTO sync_state (key, etag, syncedAt, error) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ'), NULL)
		ON CONFLICT (key) DO UPDATE SET etag = excluded.etag, syncedAt = excluded.syncedAt, error = NULL`, key, firstEtag);
	return items;
}
var latest = (table, projectId, extra = "") => get(`SELECT max(updatedAt) AS t FROM ${table} WHERE projectId = ? ${extra}`, projectId).t;
async function syncRepo(p) {
	const base = `/repos/${p.owner}/${p.repo}`;
	const [repo] = await fetchPages(`${p.id}:repo`, base) ?? [];
	if (repo) run(`UPDATE projects SET stars = ?, description = coalesce(?, description), language = CASE WHEN language = '' THEN coalesce(?, '') ELSE language END,
			tagline = CASE WHEN tagline = '' THEN coalesce(?, '') ELSE tagline END WHERE id = ?`, repo.stargazers_count, repo.description, repo.language, repo.description, p.id);
	const since = latest("issues", p.id, "AND curated = 0");
	const hasCurated = !!get("SELECT 1 FROM issues WHERE projectId = ? AND curated = 1", p.id);
	const issues = await fetchPages(`${p.id}:issues`, `${base}/issues?per_page=100&sort=updated&direction=asc&${since ? `state=all&since=${since}` : `state=${hasCurated ? "all" : "open"}`}`);
	if (issues) tx(() => {
		for (const i of issues.filter((i) => !i.pull_request)) {
			const labels = i.labels.map((l) => l.name);
			run(`INSERT INTO issues (projectId, number, title, body, url, state, difficulty, labels, author, createdAt, updatedAt, githubAssignees)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (projectId, number) DO UPDATE SET title = excluded.title, body = excluded.body, state = excluded.state,
					difficulty = excluded.difficulty, labels = excluded.labels, updatedAt = excluded.updatedAt,
					githubAssignees = excluded.githubAssignees`, p.id, i.number, i.title, (i.body ?? "").slice(0, 2e4), i.html_url, i.state, difficultyFromLabels(labels), JSON.stringify(labels), i.user.login, i.created_at, i.updated_at, JSON.stringify((i.assignees ?? []).map((a) => a.login)));
		}
	});
	rescore(p.id);
	adoptGithubAssignees(p.id);
	const cutoff = latest("pull_requests", p.id) ?? (/* @__PURE__ */ new Date(Date.parse(season.applyOpens) - 2592e6)).toISOString();
	const fresh = (await fetchPages(`${p.id}:pulls`, `${base}/pulls?state=all&per_page=100&sort=updated&direction=desc`, (pr) => pr.updated_at < cutoff) ?? []).filter((pr) => pr.updated_at >= cutoff);
	const reviews = /* @__PURE__ */ new Map();
	for (const pr of fresh.filter((pr) => pr.state === "open")) reviews.set(pr.number, await reviewState(`${base}/pulls/${pr.number}/reviews?per_page=100`).catch(() => "none"));
	tx(() => {
		for (const pr of fresh) run(`INSERT INTO pull_requests (projectId, number, title, body, url, author, state, reviewState, linkedIssue, mergedAt, createdAt, updatedAt)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT (projectId, number) DO UPDATE SET title = excluded.title, body = excluded.body, state = excluded.state,
				reviewState = excluded.reviewState, linkedIssue = CASE WHEN linkedManual = 1 THEN linkedIssue ELSE excluded.linkedIssue END, mergedAt = excluded.mergedAt, updatedAt = excluded.updatedAt`, p.id, pr.number, pr.title, (pr.body ?? "").slice(0, 2e4), pr.html_url, pr.user.login, pr.merged_at ? "merged" : pr.state, reviews.get(pr.number) ?? "none", linkedIssueNumber(pr.body, pr.title), pr.merged_at, pr.created_at, pr.updated_at);
		rescore(p.id);
	});
}
async function reviewState(url) {
	const res = await gh(url, env.syncToken);
	const last = /* @__PURE__ */ new Map();
	for (const r of res.data ?? []) if (r.user && r.state !== "COMMENTED") last.set(r.user.login, r.state);
	const states = [...last.values()];
	return states.includes("CHANGES_REQUESTED") ? "changes_requested" : states.includes("APPROVED") ? "approved" : "none";
}
async function syncAll() {
	for (const p of all("SELECT id, owner, repo FROM projects WHERE status = 'approved'")) try {
		await syncRepo(p);
	} catch (e) {
		const msg = e.message;
		console.error(`[sync] ${p.owner}/${p.repo}: ${msg}`);
		run("INSERT INTO sync_state (key, error) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET error = excluded.error", `${p.id}:error`, msg);
	}
}
var g = globalThis;
function startSync() {
	if (g.__wocSync) return;
	g.__wocSync = true;
	if (!env.syncToken) return console.warn("[sync] GITHUB_SYNC_TOKEN not set, GitHub sync disabled");
	const tick = async () => {
		try {
			await syncAll();
			await retryAssignments();
		} catch (e) {
			console.error("[sync]", e);
		}
		setTimeout(tick, env.syncInterval).unref();
	};
	setTimeout(tick, 1e3).unref();
}
export { startReminders as i, syncAll as n, sendReminders as r, startSync as t };

//# sourceMappingURL=sync.js.map