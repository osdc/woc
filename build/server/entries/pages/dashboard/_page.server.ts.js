import { f as releaseClaim } from "../../../chunks/claims.js";
import { r as get } from "../../../chunks/db.js";
import { n as hasSubmitted } from "../../../chunks/forms.js";
import { a as toAction, i as requireUser, t as field } from "../../../chunks/guards.js";
import { a as issueById, f as projects, g as standing, n as avatarOf, o as issues, p as pulls, r as claims, t as activeClaimCount, u as prNote } from "../../../chunks/queries.js";
import { r as resultsOpen, t as certificateOf } from "../../../chunks/results.js";
// src/lib/server/recommend.ts
var LEVELS = [
	"easy",
	"medium",
	"hard"
];
var NAME = {
	easy: "Easy",
	medium: "Medium",
	hard: "Hard"
};
var arr = (v) => Array.isArray(v) ? v.map(String) : [];
function levelOf(p) {
	const base = p.git >= 5 ? 2 : p.git >= 3 && p.priorWork ? 1 : 0;
	return {
		level: LEVELS[base],
		target: LEVELS[Math.min(2, base + (p.levelUp ? 1 : 0))]
	};
}
function profileOf(userId) {
	const row = get("SELECT answers FROM form_submissions WHERE userId = ? AND form = 'contributor' ORDER BY id DESC", userId);
	if (!row) return null;
	const a = JSON.parse(row.answers);
	return {
		languages: arr(a.languages).filter((l) => l !== "None yet"),
		areas: arr(a.areas),
		liked: arr(a.projects),
		git: Number(a.git) || 1,
		priorWork: !!String(a.priorWork ?? "").trim(),
		levelUp: String(a.goal ?? "").startsWith("Level up")
	};
}
var openFor = (projectId, target) => issues("projectId = ? AND state = 'open' AND claimedBy IS NULL AND githubAssignees = '[]' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.issueId = issues.id AND c.status = 'pending')", projectId).filter((i) => (i.difficulty ?? "easy") === target);
function score(p, me, target, level, open, anyOpen) {
	const reasons = [];
	let s = 0;
	const tokens = new Set([p.language, ...p.stack.split(/[,\s]+/)].map((t) => t.toLowerCase()).filter(Boolean));
	const lang = me.languages.find((l) => tokens.has(l.toLowerCase()));
	if (lang) s += 4, reasons.push(`You know ${lang}`);
	const shared = p.areas.filter((a) => me.areas.includes(a));
	s += Math.min(6, shared.length * 3);
	reasons.push(...shared.slice(0, 2).map((a) => `You want ${a}`));
	const gap = LEVELS.indexOf(p.difficulty) - LEVELS.indexOf(target);
	s += gap === 0 ? 3 : Math.abs(gap) === 1 ? 1 : -2;
	if (gap === 0) reasons.push(`${NAME[p.difficulty]}, ${target === level ? "your level" : "one step up"}`);
	else if (Math.abs(gap) === 1) reasons.push(`${NAME[p.difficulty]}, ${gap > 0 ? "a stretch" : "a warm-up"}`);
	if (me.liked.includes(`${p.owner}/${p.repo}`)) s += 2, reasons.push("You picked it");
	if (open) s += 1, reasons.push(`${open} open ${target} ${open === 1 ? "issue" : "issues"}`);
	if (!anyOpen) s -= 3;
	if (p.mentors.length) s += 1;
	return {
		project: p,
		score: s,
		reasons
	};
}
function recommend(userId, limit = 3) {
	const me = profileOf(userId);
	if (!me) return null;
	const { level, target } = levelOf(me);
	const ranked = projects().map((p) => {
		const open = openFor(p.id, target);
		return {
			...score(p, me, target, level, open.length, p.openIssues > 0),
			open
		};
	}).sort((a, b) => b.score - a.score || b.project.stars - a.project.stars).slice(0, limit);
	return {
		level,
		target,
		projects: ranked.map(({ open, ...r }) => r),
		issues: ranked.flatMap((r) => r.open.map((i) => ({
			...i,
			project: `${r.project.owner}/${r.project.repo}`
		}))).slice(0, 5)
	};
}
// src/routes/dashboard/+page.server.ts
var load = (event) => {
	const user = requireUser(event);
	const mine = claims("c.contributor = ?", user.login).map((c) => ({
		...c,
		completed: c.status === "approved" && !!get(`SELECT 1 FROM issues i
				WHERE i.id = ? AND (
					i.state = 'closed' OR EXISTS (
						SELECT 1 FROM pull_requests pr
						WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
							AND pr.author = ? COLLATE NOCASE AND pr.points > 0
					)
				)`, c.issueId, user.login),
		issue: issueById(c.issueId),
		project: get("SELECT p.owner || '/' || p.repo AS slug FROM projects p JOIN issues i ON i.projectId = p.id WHERE i.id = ?", c.issueId).slug
	}));
	const mentor = mine.find((c) => c.status === "approved" && c.mentor)?.mentor;
	return {
		mentor: mentor ? {
			login: mentor,
			avatarUrl: avatarOf(mentor)
		} : null,
		claims: mine,
		activeClaims: activeClaimCount(user.login),
		prs: pulls("author = ?", user.login).map((p) => ({
			...p,
			note: prNote(p)
		})),
		certificate: resultsOpen() && !!certificateOf(user.login),
		discordLinked: !!get("SELECT 1 FROM users WHERE id = ? AND discordId IS NOT NULL", user.id),
		...standing(user.login),
		applied: hasSubmitted(user.id, "contributor"),
		picks: recommend(user.id)
	};
};
var actions = { release: async (event) => {
	const user = requireUser(event);
	const [claimId] = await field(event.request, "claimId");
	return toAction(releaseClaim(user, Number(claimId)));
} };
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map