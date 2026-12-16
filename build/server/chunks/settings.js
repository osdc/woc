import { a as tx, i as run, t as all } from "./db.js";
// src/lib/season.ts
var defaults = {
	name: "OSDC Winter of Code 2026",
	applyOpens: "2026-12-11T00:00:00+05:30",
	applyCloses: "2026-12-14T23:59:59+05:30",
	codingStarts: "2026-12-15T00:00:00+05:30",
	codingEnds: "2027-01-01T23:59:59+05:30"
};
function load() {
	if (typeof process === "undefined") return defaults;
	try {
		process.loadEnvFile();
	} catch {}
	try {
		return {
			...defaults,
			...JSON.parse(process.env.SEASON_JSON || "{}")
		};
	} catch {
		return defaults;
	}
}
var season = load();
// src/lib/server/rules.ts
var POINTS = {
	easy: 10,
	medium: 25,
	hard: 50
};
var LABELS = [
	[/\bhard\b|\badvanced\b/, "hard"],
	[/\bmedium\b|\bintermediate\b/, "medium"],
	[/\beasy\b|\bbeginner\b|good[ -]first[ -]issue/, "easy"]
];
function difficultyFromLabels(labels) {
	const text = labels.map((l) => l.toLowerCase().replace(/[_:]/g, " ")).join("\n");
	return LABELS.find(([re]) => re.test(text))?.[1] ?? null;
}
function linkedIssueNumber(body, title = "") {
	const m = /\b(?:fix(?:e[sd])?|close[sd]?|resolve[sd]?)\b:?\s+#(\d+)\b/i.exec(`${title}\n${body ?? ""}`);
	return m ? Number(m[1]) : null;
}
var scoringClosesAt = (w) => new Date(Date.parse(w.codingEnds) + 2592e5).toISOString();
function inWindow(pr, w) {
	const t = Date.parse(pr.mergedAt), end = Date.parse(w.codingEnds);
	if (t < Date.parse(w.codingStarts)) return false;
	return t <= end || !!pr.createdAt && Date.parse(pr.createdAt) <= end && t <= Date.parse(scoringClosesAt(w));
}
function pointsFor(pr, issueDifficulty, window, points = POINTS) {
	if (pr.state !== "merged" || !pr.mergedAt || pr.linkedIssue == null || issueDifficulty === void 0) return 0;
	if (!inWindow({
		mergedAt: pr.mergedAt,
		createdAt: pr.createdAt
	}, window)) return 0;
	return points[issueDifficulty ?? "easy"];
}
function scorePrs(prs, issues, window, points = POINTS) {
	const out = /* @__PURE__ */ new Map(), taken = /* @__PURE__ */ new Set();
	for (const pr of [...prs].sort((a, b) => (a.mergedAt ?? "~").localeCompare(b.mergedAt ?? "~"))) {
		const issue = pr.linkedIssue == null ? void 0 : issues.get(pr.linkedIssue);
		const pts = issue && !taken.has(pr.linkedIssue) && issue.owners.has(pr.author.toLowerCase()) ? pointsFor(pr, issue.difficulty, window, points) : 0;
		if (pts) taken.add(pr.linkedIssue);
		out.set(pr.id, pts);
	}
	return out;
}
function claimBlocker(c) {
	if (c.blocked) return "Your account is blocked from Winter of Code. Mail info@osdc.dev if you think this is a mistake.";
	if (!c.applied) return "Submit the contributor application before claiming issues.";
	if (!c.issueOpen) return "This issue is closed.";
	if (c.claimedBy) return `This issue is already assigned to @${c.claimedBy}.`;
	if (c.githubAssignees?.length) return `This issue is already assigned on GitHub to ${c.githubAssignees.map((login) => `@${login}`).join(", ")}.`;
	if (c.alreadyClaimed) return "You already have a claim on this issue.";
	const max = c.max ?? 2;
	if (c.activeClaims >= max) return `You can hold at most ${max} active claims. Finish or release one first.`;
	return null;
}
var URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var empty = (v) => v == null || v === "" || Array.isArray(v) && v.length === 0;
function questionError(q, v) {
	if (empty(v)) return q.required ? "This question is required." : null;
	switch (q.type) {
		case "short":
		case "long": {
			const max = q.max ?? (q.type === "short" ? 200 : 4e3);
			if (typeof v !== "string") return "Expected text.";
			return v.length > max ? `Keep it under ${max} characters.` : null;
		}
		case "url": return typeof v === "string" && URL_RE.test(v.trim()) ? null : "Enter a full http(s) link.";
		case "email": return typeof v === "string" && EMAIL_RE.test(v.trim()) ? null : "Enter a valid email address.";
		case "choice": return typeof v === "string" && ((q.options ?? []).includes(v) || q.other && v.length <= 80) ? null : "Pick one of the options.";
		case "multi": {
			const extra = Array.isArray(v) ? v.filter((x) => !(q.options ?? []).includes(x)) : [];
			if (!Array.isArray(v) || extra.length && !(q.other && extra.length === 1 && typeof extra[0] === "string" && extra[0].length <= 80)) return "Pick from the options.";
			return q.max && v.length > q.max ? `Pick at most ${q.max}.` : null;
		}
		case "scale": {
			const n = Number(v);
			return Number.isInteger(n) && n >= 1 && n <= (q.max ?? 5) ? null : `Pick a number from 1 to ${q.max ?? 5}.`;
		}
	}
}
function validateAnswers(schema, answers) {
	const errors = {};
	for (const q of schema.questions) {
		const err = questionError(q, answers[q.id]);
		if (err) errors[q.id] = err;
	}
	return errors;
}
// src/lib/server/settings.ts
function rulesNow() {
	const s = new Map(all("SELECT key, value FROM settings").map((r) => [r.key, Number(r.value)]));
	const n = (k, d) => Number.isFinite(s.get(k)) ? s.get(k) : d;
	return {
		points: {
			easy: n("points.easy", POINTS.easy),
			medium: n("points.medium", POINTS.medium),
			hard: n("points.hard", POINTS.hard)
		},
		maxClaims: n("claims.max", 2)
	};
}
var saveRules = (r) => tx(() => {
	const set = (k, v) => run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", k, String(v));
	for (const [d, v] of Object.entries(r.points)) set(`points.${d}`, v);
	set("claims.max", r.maxClaims);
});
export { inWindow as a, scorePrs as c, season as d, difficultyFromLabels as i, scoringClosesAt as l, saveRules as n, linkedIssueNumber as o, claimBlocker as r, questionError as s, rulesNow as t, validateAnswers as u };

//# sourceMappingURL=settings.js.map