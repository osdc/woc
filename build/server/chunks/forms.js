import { n as emailOf, o as send } from "./mail.js";
import { a as tx, i as run, r as get, t as all } from "./db.js";
import { s as questionError, u as validateAnswers } from "./settings.js";
// src/lib/server/forms.ts
var schemas = {
	contributor: {
		id: "contributor",
		title: "Contribute this winter",
		intro: "15 Dec to 1 Jan. Real repos, real code review. Answers save as you go.",
		questions: [
			{
				"id": "fullName",
				"type": "short",
				"label": "Full name",
				"help": "For certificates.",
				"required": true,
				"max": 80
			},
			{
				"id": "email",
				"type": "email",
				"label": "Email",
				"required": true
			},
			{
				"id": "year",
				"type": "choice",
				"label": "Year",
				"required": true,
				"options": [
					"1st year",
					"2nd year",
					"3rd year",
					"4th year",
					"Postgraduate"
				],
				"other": true
			},
			{
				"id": "branch",
				"type": "choice",
				"label": "Branch",
				"required": true,
				"options": [
					"CSE",
					"IT",
					"ECE",
					"Biotechnology"
				],
				"other": true
			},
			{
				"id": "languages",
				"type": "multi",
				"label": "Languages you can code in",
				"help": "Only ones you can debug without a tutorial.",
				"required": true,
				"options": [
					"C",
					"C++",
					"C#",
					"Python",
					"JavaScript",
					"TypeScript",
					"Go",
					"Rust",
					"Java",
					"Kotlin",
					"Swift",
					"Dart",
					"PHP",
					"Ruby",
					"Elixir",
					"Haskell",
					"Zig",
					"Lua",
					"SQL",
					"HTML/CSS",
					"Shell",
					"None yet"
				],
				"other": true
			},
			{
				"id": "areas",
				"type": "multi",
				"label": "What you want to work on",
				"required": true,
				"options": [
					"Frontend",
					"Backend",
					"Mobile",
					"Systems and compilers",
					"CLI tools",
					"Databases",
					"DevOps and CI",
					"WebAssembly",
					"Machine learning",
					"Security",
					"Embedded",
					"Game dev",
					"Documentation",
					"Design and UX"
				],
				"other": true
			},
			{
				"id": "git",
				"type": "scale",
				"label": "Git and pull requests",
				"help": "1 = never made a PR. 5 = rebase without thinking.",
				"required": true,
				"max": 5
			},
			{
				"id": "goal",
				"type": "choice",
				"label": "This winter",
				"required": true,
				"options": ["Ship things I can already do", "Level up: give me harder work"]
			},
			{
				"id": "learn",
				"type": "long",
				"label": "What do you want to learn?",
				"help": "Be specific: \"write a parser in Rust\", not \"learn Rust\".",
				"required": true,
				"max": 1200
			},
			{
				"id": "priorWork",
				"type": "long",
				"label": "Past work",
				"help": "Links, one per line. Blank is fine.",
				"max": 2e3
			},
			{
				"id": "github",
				"type": "url",
				"label": "Link to your best code",
				"help": "Optional."
			},
			{
				"id": "hours",
				"type": "choice",
				"label": "Hours per week",
				"help": "Exams count. Be honest.",
				"required": true,
				"options": [
					"Under 5",
					"5 to 10",
					"10 to 20",
					"More than 20"
				]
			},
			{
				"id": "projects",
				"type": "multi",
				"label": "Projects you like",
				"help": "Up to 3.",
				"required": true,
				"max": 3,
				"options": ["Not sure yet"]
			},
			{
				"id": "why",
				"type": "long",
				"label": "Anything else?",
				"max": 1e3
			}
		]
	},
	mentor: {
		id: "mentor",
		title: "Mentor this winter",
		intro: "15 Dec to 1 Jan. Label issues, approve claims, review PRs. The core team approves mentors.",
		questions: [
			{
				"id": "fullName",
				"type": "short",
				"label": "Full name",
				"required": true,
				"max": 80
			},
			{
				"id": "email",
				"type": "email",
				"label": "Email",
				"required": true
			},
			{
				"id": "affiliation",
				"type": "choice",
				"label": "Connection to OSDC",
				"required": true,
				"options": [
					"OSDC core team",
					"Student",
					"Alumni",
					"Outside maintainer"
				],
				"other": true
			},
			{
				"id": "projects",
				"type": "long",
				"label": "Repos you maintain",
				"help": "owner/repo, one per line. Example: osdc/forum",
				"required": true,
				"max": 1e3
			},
			{
				"id": "areas",
				"type": "multi",
				"label": "Areas you can review",
				"required": true,
				"options": [
					"Frontend",
					"Backend",
					"Mobile",
					"Systems and compilers",
					"CLI tools",
					"Databases",
					"DevOps and CI",
					"WebAssembly",
					"Machine learning",
					"Security",
					"Embedded",
					"Game dev",
					"Documentation",
					"Design and UX"
				],
				"other": true
			},
			{
				"id": "languages",
				"type": "multi",
				"label": "Languages you can review",
				"required": true,
				"options": [
					"C",
					"C++",
					"C#",
					"Python",
					"JavaScript",
					"TypeScript",
					"Go",
					"Rust",
					"Java",
					"Kotlin",
					"Swift",
					"Dart",
					"PHP",
					"Ruby",
					"Elixir",
					"Haskell",
					"Zig",
					"Lua",
					"SQL",
					"HTML/CSS",
					"Shell"
				],
				"other": true
			},
			{
				"id": "hours",
				"type": "choice",
				"label": "Hours per week",
				"required": true,
				"options": [
					"2 to 4",
					"4 to 8",
					"More than 8"
				]
			},
			{
				"id": "turnaround",
				"type": "choice",
				"label": "PR review time",
				"help": "Slow reviews make contributors quit.",
				"required": true,
				"options": [
					"Within 24 hours",
					"Within 2 days",
					"Within 4 days"
				]
			},
			{
				"id": "unavailable",
				"type": "short",
				"label": "Days you are away",
				"help": "Between 15 Dec and 1 Jan. Leave blank if none.",
				"max": 200
			},
			{
				"id": "experience",
				"type": "long",
				"label": "Mentoring or code review experience",
				"max": 1200
			}
		]
	},
	project: {
		id: "project",
		title: "Propose a project",
		intro: "Got a repo newcomers can ship to between 15 Dec and 1 Jan? Propose it. The core team reviews every one.",
		questions: [
			{
				"id": "repoUrl",
				"type": "url",
				"label": "Repo URL",
				"help": "Public repos only.",
				"required": true
			},
			{
				"id": "tagline",
				"type": "short",
				"label": "One-line description",
				"help": "Shown on the project card.",
				"required": true,
				"max": 90
			},
			{
				"id": "pitch",
				"type": "long",
				"label": "Why work on it?",
				"help": "What it does, who uses it, what contributors learn.",
				"required": true,
				"max": 2e3
			},
			{
				"id": "language",
				"type": "choice",
				"label": "Main language",
				"required": true,
				"options": [
					"C",
					"C++",
					"C#",
					"Python",
					"JavaScript",
					"TypeScript",
					"Go",
					"Rust",
					"Java",
					"Kotlin",
					"Swift",
					"Dart",
					"PHP",
					"Ruby",
					"Elixir",
					"Haskell",
					"Zig",
					"Lua",
					"SQL",
					"HTML/CSS",
					"Shell"
				],
				"other": true
			},
			{
				"id": "stack",
				"type": "short",
				"label": "Rest of the stack",
				"help": "Comma separated.",
				"required": true,
				"max": 160
			},
			{
				"id": "areas",
				"type": "multi",
				"label": "Areas",
				"required": true,
				"options": [
					"Frontend",
					"Backend",
					"Mobile",
					"Systems and compilers",
					"CLI tools",
					"Databases",
					"DevOps and CI",
					"WebAssembly",
					"Machine learning",
					"Security",
					"Embedded",
					"Game dev",
					"Documentation",
					"Design and UX"
				],
				"other": true
			},
			{
				"id": "difficulty",
				"type": "choice",
				"label": "Difficulty",
				"required": true,
				"options": [
					"easy",
					"medium",
					"hard"
				]
			},
			{
				"id": "setup",
				"type": "long",
				"label": "Local setup",
				"help": "Exact commands.",
				"required": true,
				"max": 2e3
			},
			{
				"id": "starterIssues",
				"type": "long",
				"label": "Starter issues",
				"help": "At least 3 GitHub issue links, one per line. Difficulty is read from GitHub labels when available.",
				"required": true,
				"max": 2e3
			},
			{
				"id": "mentors",
				"type": "short",
				"label": "Mentors",
				"help": "GitHub usernames, comma separated. You are added automatically.",
				"max": 200
			},
			{
				"id": "license",
				"type": "choice",
				"label": "OSI-approved license?",
				"required": true,
				"options": ["Yes", "Will add before the season"]
			}
		]
	}
};
Object.keys(schemas);
var isFormId = (id) => id in schemas;
var liveSlugs = () => all("SELECT owner || '/' || repo AS slug FROM projects WHERE status = 'approved' ORDER BY source = 'org' DESC, stars DESC, id").map((r) => r.slug);
var schemaOf = (form) => form === "contributor" ? {
	...schemas[form],
	questions: schemas[form].questions.map((q) => q.id === "projects" ? {
		...q,
		options: [...liveSlugs(), ...q.options ?? []]
	} : q)
} : schemas[form];
var draftOf = (userId, form) => JSON.parse(get("SELECT answers FROM form_drafts WHERE userId = ? AND form = ?", userId, form)?.answers ?? "{}");
var hasSubmitted = (userId, form) => !!get("SELECT 1 FROM form_submissions WHERE userId = ? AND form = ?", userId, form);
function saveDraft(userId, form, questionId, value) {
	const q = schemaOf(form).questions.find((q) => q.id === questionId);
	if (!q) return "Unknown question.";
	if (JSON.stringify(value ?? null).length > 8e3) return "Answer too long.";
	const err = questionError({
		...q,
		required: false
	}, value);
	if (err && !(typeof value === "string" && ["url", "email"].includes(q.type))) return err;
	run(`INSERT INTO form_drafts (userId, form, answers) VALUES (?, ?, json_object(?, json(?)))
		ON CONFLICT (userId, form) DO UPDATE SET answers = json_set(answers, '$.' || json_quote(?), json(?)),
		updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ')`, userId, form, questionId, JSON.stringify(value ?? null), questionId, JSON.stringify(value ?? null));
	return null;
}
var REPO_RE = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i;
var ISSUE_RE = /https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)(?:[/?#][^\s]*)?/gi;
var SLUG_RE = /\b([\w.-]+)\/([\w.-]+)\b/g;
var list = (v) => (Array.isArray(v) ? v : []).map((a) => String(a).replace(/,/g, " ").trim()).filter(Boolean);
var logins = (s) => String(s ?? "").split(/[\s,]+/).map((l) => l.replace(/^@/, "")).filter((l) => /^[\w-]{1,39}$/.test(l));
var starterIssueNumbers = (value, owner, repo) => [...String(value ?? "").matchAll(ISSUE_RE)].filter(([, issueOwner, issueRepo]) => issueOwner.toLowerCase() === owner.toLowerCase() && issueRepo.toLowerCase() === repo.toLowerCase()).map(([, , , number]) => Number(number)).filter((number) => Number.isSafeInteger(number) && number > 0).filter((number, i, numbers) => numbers.indexOf(number) === i);
function submitForm(user, form, posted = {}) {
	const ids = new Set(schemas[form].questions.map((q) => q.id));
	const answers = {
		...draftOf(user.id, form),
		...Object.fromEntries(Object.entries(posted).filter(([k]) => ids.has(k)))
	};
	const errors = validateAnswers(schemaOf(form), answers);
	if (form === "project" && !errors.repoUrl) {
		const m = REPO_RE.exec(String(answers.repoUrl));
		if (!m) errors.repoUrl = "Use a github.com/owner/repo link.";
		else if (get("SELECT 1 FROM projects WHERE owner = ? AND repo = ? AND status != 'rejected'", m[1], m[2])) errors.repoUrl = "This repository is already listed or proposed.";
	}
	if (Object.keys(errors).length) return { errors };
	tx(() => {
		if (form !== "project") run("DELETE FROM form_submissions WHERE userId = ? AND form = ?", user.id, form);
		run("INSERT INTO form_submissions (userId, form, answers) VALUES (?, ?, ?)", user.id, form, JSON.stringify(answers));
		if (form === "mentor" && user.mentorStatus !== "approved") run("UPDATE users SET mentorStatus = 'pending' WHERE id = ?", user.id);
		if (form === "project") {
			const [, owner, repo] = REPO_RE.exec(String(answers.repoUrl));
			const id = get(`INSERT INTO projects (owner, repo, tagline, description, language, stack, areas, source, difficulty, setup, status, proposedBy)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'proposed', ?)
				ON CONFLICT (owner, repo) DO UPDATE SET tagline = excluded.tagline, description = excluded.description, language = excluded.language,
				stack = excluded.stack, areas = excluded.areas, difficulty = excluded.difficulty, setup = excluded.setup, status = 'proposed', proposedBy = excluded.proposedBy
				RETURNING id`, owner, repo, String(answers.tagline), String(answers.pitch), String(answers.language), String(answers.stack), list(answers.areas).join(","), owner.toLowerCase() === "osdc" ? "org" : "community", String(answers.difficulty), String(answers.setup), user.id).id;
			for (const login of /* @__PURE__ */ new Set([user.login, ...logins(answers.mentors)])) run("INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)", id, login);
			const now = (/* @__PURE__ */ new Date()).toISOString();
			for (const number of starterIssueNumbers(answers.starterIssues, owner, repo)) run(`INSERT INTO issues (projectId, number, title, url, state, difficulty, labels, author, createdAt, updatedAt, curated)
					VALUES (?, ?, ?, ?, 'open', NULL, '[]', ?, ?, ?, 1)
					ON CONFLICT (projectId, number) DO UPDATE SET curated = 1`, id, number, `Issue #${number}`, `https://github.com/${owner}/${repo}/issues/${number}`, user.login, now, now);
			run("DELETE FROM form_drafts WHERE userId = ? AND form = ?", user.id, form);
		}
	});
	const name = user.name?.split(" ")[0] || user.login, to = typeof answers.email === "string" ? answers.email : emailOf(user.id);
	if (form === "contributor") send(to, "contributorWelcome", { name });
	else if (form === "mentor") send(to, "mentorReceived", { name });
	else send(to, "projectReceived", {
		name,
		repo: REPO_RE.exec(String(answers.repoUrl)).slice(1, 3).join("/")
	});
	return { ok: true };
}
function linkMentorToProjects(userId) {
	const sub = get(`SELECT s.answers, u.login FROM form_submissions s JOIN users u ON u.id = s.userId
		WHERE s.userId = ? AND s.form = 'mentor' ORDER BY s.id DESC`, userId);
	if (!sub) return;
	for (const [, owner, repo] of String(JSON.parse(sub.answers).projects ?? "").matchAll(SLUG_RE)) run("INSERT OR IGNORE INTO project_mentors (projectId, login) SELECT id, ? FROM projects WHERE owner = ? AND repo = ?", sub.login, owner, repo);
}
export { saveDraft as a, submitForm as c, linkMentorToProjects as i, hasSubmitted as n, schemaOf as o, isFormId as r, schemas as s, draftOf as t };

//# sourceMappingURL=forms.js.map