import { i as run } from "./db.js";
// src/lib/server/projects.ts
var SLUG = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i;
var LEVELS = /* @__PURE__ */ new Set([
	"easy",
	"medium",
	"hard"
]);
function addProject(slug, difficulty, tagline = "", stack = "") {
	const m = SLUG.exec(slug.trim());
	if (!m) return {
		ok: false,
		message: "Use owner/repo or a github.com link."
	};
	if (!LEVELS.has(difficulty)) return {
		ok: false,
		message: "Difficulty must be easy, medium or hard."
	};
	const [, owner, repo] = m;
	run(`INSERT INTO projects (owner, repo, tagline, stack, source, difficulty, status) VALUES (?, ?, ?, ?, ?, ?, 'approved')
		ON CONFLICT (owner, repo) DO UPDATE SET status = 'approved', difficulty = excluded.difficulty,
		tagline = coalesce(nullif(excluded.tagline, ''), tagline), stack = coalesce(nullif(excluded.stack, ''), stack)`, owner, repo, tagline, stack, owner.toLowerCase() === "osdc" ? "org" : "community", difficulty);
	return {
		ok: true,
		owner,
		repo
	};
}
var removeProject = (id) => run("UPDATE projects SET status = 'rejected' WHERE id = ?", id);
export { removeProject as n, addProject as t };

//# sourceMappingURL=projects.js.map