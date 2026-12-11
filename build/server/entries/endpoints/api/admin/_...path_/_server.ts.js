import { i as json } from "../../../../../chunks/exports.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { a as tx, i as run, n as db, o as env, r as get, t as all } from "../../../../../chunks/db.js";
import { a as declineClaimAs, l as releaseClaimAs, n as approveClaimAs, s as reassignClaimAs } from "../../../../../chunks/claims.js";
import { a as render, i as mailEnabled, n as emailOf, o as send, r as isEmail, t as deliver } from "../../../../../chunks/mail.js";
import { d as projects, m as rescoreAll, p as rescore, s as leaderboard } from "../../../../../chunks/queries.js";
import { n as saveRules, t as rulesNow } from "../../../../../chunks/settings.js";
import { n as syncAll, r as sendReminders } from "../../../../../chunks/sync.js";
import { i as linkMentorToProjects, s as schemas } from "../../../../../chunks/forms.js";
import { n as removeProject, t as addProject } from "../../../../../chunks/projects.js";
var signPayload = (ts, method, path, actor, body) => [
	ts,
	method.toUpperCase(),
	path,
	actor.toLowerCase(),
	body
].join("\n");
// src/lib/server/mailer.ts
var CONTRIBUTOR = "EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id AND s.form = 'contributor')";
var SPECIFIC = "Specific people";
var audiences = {
	"Approved mentors": "u.mentorStatus = 'approved'",
	"Pending mentors": "u.mentorStatus = 'pending'",
	"Mentors without a project": `u.mentorStatus = 'approved' AND NOT EXISTS (SELECT 1 FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status != 'rejected' WHERE m.login = u.login)`,
	Contributors: CONTRIBUTOR,
	"Contributors with no claim": `${CONTRIBUTOR} AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.contributor = u.login AND c.status IN ('pending', 'approved'))`,
	"Everyone who applied": "EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id)",
	[SPECIFIC]: ""
};
function recipients(audience, people = "") {
	const where = audiences[audience];
	if (where == null) return "Pick an audience.";
	if (where) return [...new Set(all(`SELECT u.id FROM users u WHERE u.blocked = 0 AND ${where} ORDER BY u.id`).map((u) => emailOf(u.id)?.toLowerCase()).filter((e) => !!e && isEmail(e)))];
	const out = /* @__PURE__ */ new Set(), unknown = [];
	for (const p of people.split(/[\s,]+/).filter(Boolean)) {
		const u = p.includes("@") && !p.startsWith("@") ? null : get("SELECT id FROM users WHERE login = ? COLLATE NOCASE", p.replace(/^@/, ""));
		const e = u ? emailOf(u.id) : isEmail(p) ? p : null;
		if (e) out.add(e.toLowerCase());
		else unknown.push(p);
	}
	return unknown.length ? `No email for: ${unknown.join(", ")}` : out.size ? [...out] : "List GitHub logins or email addresses.";
}
function compose(f) {
	const blocks = [];
	for (const para of (f.body ?? "").split(/\n\s*\n/)) {
		let prev = null;
		for (const l of para.split("\n").map((s) => s.trim()).filter(Boolean)) {
			const item = l.startsWith("- ") ? l.slice(2) : null;
			if (item != null && prev && typeof prev === "object" && "list" in prev) prev.list.push(item);
			else if (item == null && typeof prev === "string") blocks[blocks.length - 1] = prev = `${prev} ${l}`;
			else blocks.push(prev = item == null ? l : { list: [item] });
		}
	}
	if (f.button && f.path) blocks.push({ button: [f.button, f.path] });
	return {
		subject: f.subject,
		title: f.heading || f.subject,
		blocks
	};
}
var already = (subject, email) => !!get("SELECT 1 FROM mail_recipients r JOIN mail_log l ON l.id = r.logId WHERE l.subject = ? AND r.email = ? AND r.status != 'failed'", subject, email);
var previewed = /* @__PURE__ */ new Map();
var fail$1 = (message) => ({
	ok: false,
	message
});
var counts = (id) => get("SELECT sent, failed, recipients, archived FROM mail_log WHERE id = ?", id);
async function mail(f, actor) {
	if (!f.subject || !f.body?.trim()) return fail$1("Give a subject and a body.");
	if (!f.button !== !f.path) return fail$1("Give both a button label and a path, or neither.");
	if (f.path && !/^(\/|https:\/\/)/.test(f.path)) return fail$1("The button path starts with / or https://.");
	const to = recipients(f.audience ?? "", f.people);
	if (typeof to === "string") return fail$1(to);
	const fresh = f.force === "Yes" ? to : to.filter((e) => !already(f.subject, e));
	const skipped = to.length - fresh.length;
	const m = compose(f);
	const key = JSON.stringify([
		"audience",
		"people",
		"subject",
		"heading",
		"body",
		"button",
		"path",
		"force"
	].map((k) => f[k] ?? ""));
	const off = mailEnabled ? "" : " Mail is disabled on this server, so nothing will leave it.";
	if (f.mode !== "Send") {
		previewed.set(actor, key);
		return {
			ok: true,
			message: [
				`Preview only, nothing sent. ${fresh.length} recipients${skipped ? `, ${skipped} skipped because they already got this subject` : ""}.${off}`,
				`To: ${fresh.slice(0, 5).join(", ")}${fresh.length > 5 ? `, and ${fresh.length - 5} more` : ""}`,
				`Subject: ${m.subject}`,
				render(m).text,
				"To send it, set Mode to Send and submit again without changing anything else."
			].join("\n\n")
		};
	}
	if (previewed.get(actor) !== key) return fail$1("Preview this exact mail first, then send it unchanged.");
	if (!fresh.length) return fail$1("Nobody left to send to. Everyone already got this subject.");
	previewed.delete(actor);
	const audience = f.audience === SPECIFIC ? `${SPECIFIC}: ${f.people}`.slice(0, 300) : f.audience;
	const id = tx(() => {
		const id = Number(run("INSERT INTO mail_log (actor, audience, subject, recipients, skipped) VALUES (?, ?, ?, ?, ?)", actor, audience, m.subject, fresh.length, skipped).lastInsertRowid);
		const ins = db.prepare("INSERT INTO mail_recipients (logId, email) VALUES (?, ?)");
		for (const e of fresh) ins.run(id, e);
		return id;
	});
	const done = Promise.all(fresh.map(async (e) => {
		const r = await deliver(e, m);
		const status = r.sent ? "sent" : "failed";
		run("UPDATE mail_recipients SET status = ? WHERE logId = ? AND email = ?", status, id, e);
		run(`UPDATE mail_log SET ${status} = ${status} + 1, archived = archived + ? WHERE id = ?`, r.archived ? 1 : 0, id);
	}));
	const finished = await Promise.race([done.then(() => true), new Promise((r) => setTimeout(r, 2e4, false).unref())]);
	const c = counts(id);
	return {
		ok: true,
		message: `Sent ${c.sent}, failed ${c.failed} of ${c.recipients}${skipped ? `, skipped ${skipped} who already got it` : ""}.${mailEnabled ? ` Saved ${c.archived} to Sent.` : ""}${finished ? "" : " Still sending: watch the Mail log table."}${off}`
	};
}
var mailForm = {
	form: {
		title: "Send mail",
		submit: "Go",
		fields: [
			{
				name: "mode",
				label: "Mode",
				options: ["Preview", "Send"]
			},
			{
				name: "audience",
				label: "Audience",
				options: Object.keys(audiences)
			},
			{
				name: "people",
				label: "Specific people",
				placeholder: "GitHub logins or emails, comma separated"
			},
			{
				name: "subject",
				label: "Subject",
				required: true
			},
			{
				name: "heading",
				label: "Heading",
				placeholder: "Defaults to the subject"
			},
			{
				name: "body",
				label: "Body",
				long: true,
				placeholder: "A blank line starts a paragraph. Lines starting with \"- \" become a list."
			},
			{
				name: "button",
				label: "Button label",
				placeholder: "Optional"
			},
			{
				name: "path",
				label: "Button path",
				placeholder: "Optional, e.g. /projects"
			},
			{
				name: "force",
				label: "Resend to people who already got this subject",
				options: ["No", "Yes"]
			}
		]
	},
	run: mail
};
var MAIL_LOG = `SELECT l.createdAt, l.actor, l.audience, l.subject, l.recipients, l.sent, l.failed, l.skipped, l.archived,
	(SELECT group_concat(email, ', ') FROM mail_recipients r WHERE r.logId = l.id AND r.status = 'failed') AS failedTo
	FROM mail_log l ORDER BY l.id DESC`;
// src/lib/server/admin-tools.ts
var sqlTable = (sql) => {
	const s = db.prepare(sql);
	const columns = s.columns().map((c) => c.name);
	return {
		columns,
		rows: s.all().map((r) => columns.map((c) => r[c]))
	};
};
var fail = (message) => ({
	ok: false,
	message
});
var userOf = (login) => get("SELECT id, login, name FROM users WHERE login = ? COLLATE NOCASE", login.replace(/^@/, "").trim());
var UNFINISHED = `FROM form_drafts d JOIN users u ON u.id = d.userId
	WHERE u.blocked = 0 AND NOT EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = d.userId AND s.form = d.form)`;
var toolStats = () => [{
	label: "Unfinished applications",
	value: get(`SELECT count(*) AS n ${UNFINISHED}`).n
}];
var setBlocked = (id, reason) => {
	run("UPDATE users SET blocked = ?, blockedReason = ? WHERE id = ?", reason == null ? 0 : 1, reason ?? "", id);
	if (reason != null) {
		run("UPDATE issues SET claimedBy = NULL WHERE id IN (SELECT issueId FROM claims WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status = 'approved')", id);
		run("UPDATE claims SET status = 'released', decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE contributor = (SELECT login FROM users WHERE id = ?) AND status IN ('pending', 'approved')", id);
	}
	rescoreAll();
};
var ACTIVE = `SELECT c.id, c.contributor, c.mentor, c.decidedAt, i.number, i.title, i.url, p.owner || '/' || p.repo AS repo
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
	WHERE c.status = 'approved'`;
var toolQueues = {
	claims: {
		build: () => ({
			title: "Active claims",
			empty: "No approved claims right now.",
			columns: [
				"Issue",
				"Contributor",
				"Approved by",
				"Since"
			],
			actions: [{
				id: "reassign",
				label: "Reassign",
				fields: [{
					name: "to",
					label: "New assignee (GitHub username)",
					required: true
				}]
			}],
			items: all(`${ACTIVE} AND i.state = 'open' ORDER BY c.decidedAt`).map((c) => ({
				id: String(c.id),
				link: c.url,
				cells: [
					`${c.repo}#${c.number} ${c.title}`,
					c.contributor,
					c.mentor,
					(c.decidedAt ?? "").slice(0, 10)
				]
			}))
		}),
		run: { reassign: (id, f, actor) => get(`${ACTIVE} AND c.id = ?`, id) ? reassignClaimAs(actor, id, f.to ?? "") : "That claim is no longer active." }
	},
	blocked: {
		build: () => ({
			title: "Blocked users",
			empty: "Nobody is blocked.",
			columns: ["Name", "Reason"],
			actions: [{
				id: "unblock",
				label: "Unblock",
				confirm: "Unblock and restore their points?"
			}],
			items: all("SELECT id, login, name, blockedReason FROM users WHERE blocked = 1 ORDER BY login").map((u) => ({
				id: String(u.id),
				person: {
					login: u.login,
					name: u.name
				},
				cells: [u.name || u.login, u.blockedReason]
			}))
		}),
		run: { unblock: (id) => setBlocked(id, null) }
	}
};
var toolForms = {
	rules: {
		get form() {
			const r = rulesNow();
			return {
				title: "Rules",
				submit: "Save rules",
				fields: [
					{
						name: "easy",
						label: "Points for easy",
						value: String(r.points.easy),
						required: true
					},
					{
						name: "medium",
						label: "Points for medium",
						value: String(r.points.medium),
						required: true
					},
					{
						name: "hard",
						label: "Points for hard",
						value: String(r.points.hard),
						required: true
					},
					{
						name: "maxClaims",
						label: "Active claims per contributor",
						value: String(r.maxClaims),
						required: true
					}
				]
			};
		},
		run: (f) => {
			const [easy, medium, hard, maxClaims] = [
				"easy",
				"medium",
				"hard",
				"maxClaims"
			].map((k) => Number(f[k]));
			if (![
				easy,
				medium,
				hard
			].every((n) => Number.isInteger(n) && n >= 0 && n <= 1e3)) return fail("Points: whole numbers from 0 to 1000.");
			if (!Number.isInteger(maxClaims) || maxClaims < 1 || maxClaims > 10) return fail("Active claims: a whole number from 1 to 10.");
			const old = rulesNow().points;
			saveRules({
				points: {
					easy,
					medium,
					hard
				},
				maxClaims
			});
			const rescored = old.easy !== easy || old.medium !== medium || old.hard !== hard;
			if (rescored) tx(rescoreAll);
			return {
				ok: true,
				message: rescored ? "Saved. Every merged PR was rescored." : "Saved."
			};
		}
	},
	nudge: {
		form: {
			title: "Unfinished applications",
			submit: "Nudge them",
			fields: []
		},
		run: () => {
			let sent = 0;
			for (const d of all(`SELECT u.id, u.login, u.name, d.form, json_extract(d.answers, '$.email') AS email ${UNFINISHED}
				AND NOT EXISTS (SELECT 1 FROM nudges n WHERE n.userId = d.userId AND n.form = d.form)`)) {
				if (!d.email || !isEmail(d.email)) continue;
				run("INSERT INTO nudges (userId, form) VALUES (?, ?)", d.id, d.form);
				send(d.email, "unfinishedApplication", {
					name: d.name?.split(" ")[0] || d.login,
					form: d.form
				});
				sent++;
			}
			return {
				ok: true,
				message: `Nudged ${sent}. Drafts without an email, and people already nudged, are skipped.`
			};
		}
	},
	reminders: {
		form: {
			title: "Weekly reminders",
			submit: "Send reminders now",
			fields: []
		},
		run: () => {
			const r = sendReminders();
			return {
				ok: true,
				message: `Mailed ${r.mentors} mentors and ${r.contributors} idle contributors. They also go out every Monday at 10:00 IST.`
			};
		}
	},
	mail: mailForm,
	block: {
		form: {
			title: "Block user",
			submit: "Block",
			fields: [{
				name: "login",
				label: "GitHub username",
				required: true
			}, {
				name: "reason",
				label: "Reason",
				required: true,
				long: true
			}]
		},
		run: (f) => {
			const u = userOf(f.login ?? "");
			if (!u) return fail("No account with that GitHub username.");
			if (!f.reason) return fail("Give a reason.");
			tx(() => setBlocked(u.id, f.reason.slice(0, 500)));
			return {
				ok: true,
				message: `Blocked @${u.login}. Their claims are released and their PRs score 0.`
			};
		}
	},
	adjust: {
		form: {
			title: "Adjust points",
			submit: "Apply",
			fields: [
				{
					name: "login",
					label: "GitHub username",
					required: true
				},
				{
					name: "points",
					label: "Points, negative to deduct",
					required: true
				},
				{
					name: "reason",
					label: "Reason",
					required: true,
					long: true
				}
			]
		},
		run: (f, actor) => {
			const u = userOf(f.login ?? "");
			if (!u) return fail("No account with that GitHub username.");
			const pts = Number(f.points);
			if (!Number.isInteger(pts) || !pts || Math.abs(pts) > 1e3) return fail("Points: a whole number from -1000 to 1000, not 0.");
			if (!f.reason) return fail("Give a reason.");
			run("INSERT INTO point_adjustments (login, points, reason, actor) VALUES (?, ?, ?, ?)", u.login, pts, f.reason.slice(0, 500), actor);
			return {
				ok: true,
				message: `${pts > 0 ? "+" : ""}${pts} points for @${u.login}.`
			};
		}
	}
};
var person = (alias) => `coalesce((SELECT json_extract(answers, '$.fullName') FROM form_submissions WHERE userId = ${alias}.id AND json_extract(answers, '$.fullName') IS NOT NULL ORDER BY id DESC LIMIT 1), ${alias}.name, ${alias}.login) AS name,
	(SELECT json_extract(answers, '$.email') FROM form_submissions WHERE userId = ${alias}.id AND json_extract(answers, '$.email') IS NOT NULL ORDER BY id DESC LIMIT 1) AS email`;
var ranked = (cols, pick) => {
	const people = new Map(all(`SELECT u.login, ${person("u")} FROM users u`).map((p) => [p.login.toLowerCase(), p]));
	return {
		columns: cols,
		rows: leaderboard(1e5).map((r, i) => pick({
			...r,
			...people.get(r.login.toLowerCase())
		}, i + 1))
	};
};
var toolTables = {
	final: {
		title: "Final leaderboard",
		data: () => ranked([
			"rank",
			"login",
			"name",
			"points",
			"mergedPrs"
		], (r, i) => [
			i,
			r.login,
			r.name,
			r.points,
			r.merged
		])
	},
	certificates: {
		title: "Certificates",
		data: () => ranked([
			"name",
			"login",
			"email",
			"points",
			"rank"
		], (r, i) => [
			r.name,
			r.login,
			r.email,
			r.points,
			i
		])
	},
	mentorThanks: {
		title: "Mentor thanks",
		data: () => sqlTable(`SELECT u.login, ${person("u")},
			(SELECT group_concat(p.owner || '/' || p.repo, ', ') FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved' WHERE m.login = u.login) AS projects,
			(SELECT count(*) FROM claims c WHERE c.mentor = u.login AND c.status IN ('approved', 'released')) AS claimsApproved,
			(SELECT count(*) FROM pull_requests pr JOIN project_mentors m ON m.projectId = pr.projectId AND m.login = u.login WHERE pr.state = 'merged') AS prsMerged
			FROM users u WHERE u.blocked = 0 AND (u.mentorStatus = 'approved' OR u.login IN (SELECT m.login FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved'))
			ORDER BY prsMerged DESC, claimsApproved DESC, u.login`)
	},
	mailLog: {
		title: "Mail log",
		data: () => sqlTable(MAIL_LOG)
	},
	adjustments: {
		title: "Point adjustments",
		data: () => sqlTable("SELECT login, points, reason, actor, createdAt FROM point_adjustments ORDER BY id DESC")
	}
};
// src/lib/server/admin-api.ts
function verify(req, path, body) {
	const h = (k) => req.headers.get(`x-osdc-${k}`) ?? "";
	const [ts, actor] = [h("ts"), h("actor")];
	if (!env.adminSecret || !actor || !(Math.abs(Date.now() - Number(ts)) <= 6e4)) return null;
	const want = createHmac("sha256", env.adminSecret).update(signPayload(ts, req.method, path, actor, body)).digest();
	const got = Buffer.from(h("sig"), "hex");
	return got.length === want.length && timingSafeEqual(got, want) ? actor : null;
}
var str = (v) => Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v);
var day = (iso) => iso.slice(0, 10);
var parse = (r) => ({
	a: JSON.parse(r?.answers ?? "{}"),
	at: r?.createdAt ?? ""
});
var subOf = (userId, form) => parse(get("SELECT answers, createdAt FROM form_submissions WHERE userId = ? AND form = ? ORDER BY id DESC", userId, form));
var proposalOf = (userId, slug) => parse(get("SELECT answers, createdAt FROM form_submissions WHERE userId = ? AND form = 'project' AND json_extract(answers, '$.repoUrl') LIKE ? ORDER BY id DESC", userId, `%${slug}%`));
var detail = (form, a) => schemas[form].questions.filter((q) => str(a[q.id])).map((q) => ({
	label: q.label,
	value: str(a[q.id])
}));
var notify = (userId, fn) => {
	const u = get("SELECT login, name FROM users WHERE id = ?", userId);
	if (u) fn(emailOf(userId), u.name?.split(" ")[0] || u.login);
};
var mentorsBy = (status) => all("SELECT id, login, name FROM users WHERE mentorStatus = ? ORDER BY createdAt", status);
var mentorItem = (u) => {
	const { a, at } = subOf(u.id, "mentor");
	return {
		id: String(u.id),
		person: u,
		link: `https://github.com/${u.login}`,
		cells: [
			str(a.fullName) || u.name,
			str(a.affiliation),
			str(a.projects),
			str(a.hours),
			day(at)
		],
		detail: detail("mentor", a)
	};
};
var LIMITS = {
	stuckClaimHours: 48,
	idleClaimDays: 5,
	reviewWaitDays: 3
};
var hoursAgo = (h) => (/* @__PURE__ */ new Date(Date.now() - h * 36e5)).toISOString();
var age = (iso) => {
	const h = iso ? Math.floor((Date.now() - Date.parse(iso)) / 36e5) : 0;
	return h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
};
var DIFF = [
	"easy",
	"medium",
	"hard"
];
var PROJECT_FIELDS = [
	{
		name: "tagline",
		label: "Tagline"
	},
	{
		name: "language",
		label: "Language"
	},
	{
		name: "stack",
		label: "Stack"
	},
	{
		name: "areas",
		label: "Areas",
		placeholder: "Comma separated, e.g. Backend, CLI tools"
	},
	{
		name: "difficulty",
		label: "Difficulty",
		options: [
			"easy",
			"medium",
			"hard"
		]
	},
	{
		name: "mentors",
		label: "Mentors",
		placeholder: "GitHub usernames, comma separated"
	},
	{
		name: "setup",
		label: "Setup notes",
		long: true
	}
];
var MENTOR_COLS = [
	"Name",
	"Connection",
	"Repos",
	"Hours/week",
	"Applied"
];
var projectItem = (p, cells, extra = []) => ({
	id: String(p.id),
	link: `https://github.com/${p.owner}/${p.repo}`,
	cells,
	detail: [
		...extra,
		{
			label: "Tagline",
			value: p.tagline
		},
		{
			label: "Stack",
			value: p.stack
		},
		{
			label: "Areas",
			value: p.areas.join(", ")
		},
		{
			label: "Mentors",
			value: p.mentors.join(", ")
		},
		{
			label: "Setup",
			value: p.setup
		}
	].filter((d) => d.value),
	values: {
		tagline: p.tagline,
		language: p.language,
		stack: p.stack,
		areas: p.areas.join(", "),
		difficulty: p.difficulty,
		setup: p.setup,
		mentors: p.mentors.join(", ")
	}
});
function editProject(id, f) {
	if (!DIFF.includes(f.difficulty)) return "Difficulty must be easy, medium or hard.";
	const mentors = (f.mentors ?? "").split(/[\s,]+/).map((l) => l.replace(/^@/, "")).filter(Boolean);
	if (mentors.some((l) => !/^[\w-]{1,39}$/.test(l))) return "Mentors: GitHub usernames separated by commas.";
	const areas = (f.areas ?? "").split(",").map((a) => a.trim()).filter(Boolean).slice(0, 8).join(",");
	run("UPDATE projects SET tagline = ?, language = ?, stack = ?, areas = ?, difficulty = ?, setup = ? WHERE id = ?", (f.tagline ?? "").slice(0, 200), (f.language ?? "").slice(0, 40), (f.stack ?? "").slice(0, 120), areas, f.difficulty, (f.setup ?? "").slice(0, 4e3), id);
	run("DELETE FROM project_mentors WHERE projectId = ?", id);
	for (const l of mentors) run("INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)", id, l);
}
var CLAIM_SQL = `SELECT c.id, c.contributor, c.createdAt, c.decidedAt, i.number, i.title, i.url, coalesce(i.difficulty, 'easy') AS difficulty,
	p.owner || '/' || p.repo AS slug, (SELECT group_concat(login, ', ') FROM project_mentors m WHERE m.projectId = p.id) AS mentors
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId`;
var STUCK_WHERE = "c.status = 'pending' AND c.createdAt < ?";
var IDLE_WHERE = `c.status = 'approved' AND coalesce(c.decidedAt, c.createdAt) < ? AND NOT EXISTS (SELECT 1 FROM pull_requests pr
	WHERE pr.projectId = p.id AND pr.linkedIssue = i.number AND lower(pr.author) = lower(c.contributor) AND pr.state IN ('open', 'merged'))`;
var stuckClaims = () => all(`${CLAIM_SQL} WHERE ${STUCK_WHERE} ORDER BY c.createdAt`, hoursAgo(LIMITS.stuckClaimHours));
var idleClaims = () => all(`${CLAIM_SQL} WHERE ${IDLE_WHERE} ORDER BY c.decidedAt`, hoursAgo(LIMITS.idleClaimDays * 24));
var claimItem = (c, since, sinceLabel) => ({
	id: String(c.id),
	person: { login: c.contributor },
	link: c.url,
	cells: [
		`#${c.number} ${c.title}`,
		c.slug,
		c.contributor,
		c.mentors ?? "none",
		age(since)
	],
	detail: [
		{
			label: "Issue",
			value: `${c.slug}#${c.number}: ${c.title}`
		},
		{
			label: "Link",
			value: c.url
		},
		{
			label: "Difficulty",
			value: c.difficulty
		},
		{
			label: "Contributor",
			value: `@${c.contributor}`
		},
		{
			label: "Mentors",
			value: c.mentors ?? "No mentor on this project"
		},
		{
			label: sinceLabel,
			value: `${age(since)} ago (${since ?? ""})`
		}
	]
});
var CLAIM_COLS = [
	"Issue",
	"Project",
	"Contributor",
	"Mentors",
	"Waiting"
];
var PR_SQL = `SELECT pr.id, pr.projectId, pr.number, pr.title, pr.url, pr.author, pr.updatedAt, pr.mergedAt, pr.linkedIssue,
	p.owner || '/' || p.repo AS slug, (SELECT group_concat(login, ', ') FROM project_mentors m WHERE m.projectId = p.id) AS mentors
	FROM pull_requests pr JOIN projects p ON p.id = pr.projectId`;
var WAITING_WHERE = "pr.state = 'open' AND pr.reviewState = 'none' AND pr.updatedAt < ?";
var ZERO_WHERE = "pr.state = 'merged' AND pr.points = 0";
var waitingPrs = () => all(`${PR_SQL} WHERE ${WAITING_WHERE} ORDER BY pr.updatedAt`, hoursAgo(LIMITS.reviewWaitDays * 24));
var zeroPrs = () => all(`${PR_SQL} WHERE ${ZERO_WHERE} ORDER BY pr.mergedAt DESC`);
function whyZero(pr) {
	if (get("SELECT 1 FROM users WHERE login = ? AND blocked = 1", pr.author)) return `@${pr.author} is blocked.`;
	if (pr.linkedIssue == null) return "No linked issue. The PR does not say Fixes #n.";
	const i = get("SELECT difficulty, claimedBy FROM issues WHERE projectId = ? AND number = ?", pr.projectId, pr.linkedIssue);
	if (!i) return `Linked issue #${pr.linkedIssue} is not in ${pr.slug}.`;
	if (!get("SELECT 1 FROM claims c JOIN issues x ON x.id = c.issueId WHERE x.projectId = ? AND x.number = ? AND c.status = 'approved' AND lower(c.contributor) = lower(?)", pr.projectId, pr.linkedIssue, pr.author) && i.claimedBy?.toLowerCase() !== pr.author.toLowerCase()) return `@${pr.author} is not the approved claimant of #${pr.linkedIssue}${i.claimedBy ? ` (@${i.claimedBy} is)` : ""}.`;
	if (!i.difficulty) return `Issue #${pr.linkedIssue} has no difficulty label.`;
	return "Merged outside the coding window, or another PR already scored this issue.";
}
var unlabelled = () => new Map(all("SELECT projectId, count(*) AS n FROM issues WHERE state = 'open' AND difficulty IS NULL GROUP BY projectId").map((r) => [r.projectId, r.n]));
var gapsOf = (p, u) => [
	!p.areas.length && "no areas",
	!p.mentors.length && "no mentors",
	u.get(p.id) && `${u.get(p.id)} unlabelled issues`
].filter(Boolean);
var queues = {
	mentors: {
		build: () => ({
			title: "Mentor applications",
			detailLabel: "Application",
			empty: "No mentor applications waiting.",
			columns: MENTOR_COLS,
			actions: [{
				id: "approve",
				label: "Approve",
				tone: "def"
			}, {
				id: "reject",
				label: "Reject",
				tone: "red"
			}],
			items: mentorsBy("pending").map(mentorItem)
		}),
		run: {
			approve: (id) => {
				run("UPDATE users SET mentorStatus = 'approved' WHERE id = ?", id);
				linkMentorToProjects(id);
				notify(id, (to, name) => send(to, "mentorApproved", { name }));
			},
			reject: (id) => run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id)
		}
	},
	proposals: {
		build: () => ({
			title: "Project proposals",
			detailLabel: "Proposal",
			empty: "No project proposals waiting.",
			columns: [
				"Repository",
				"Language",
				"Difficulty",
				"Proposed by",
				"Submitted"
			],
			actions: [{
				id: "approve",
				label: "List it",
				tone: "def"
			}, {
				id: "reject",
				label: "Reject",
				tone: "red"
			}],
			items: all("SELECT p.id, p.owner, p.repo, p.language, p.difficulty, p.proposedBy, u.login, u.name FROM projects p LEFT JOIN users u ON u.id = p.proposedBy WHERE p.status = 'proposed' ORDER BY p.createdAt").map((p) => {
				const slug = `${p.owner}/${p.repo}`;
				const { a, at } = proposalOf(p.proposedBy, slug);
				return {
					id: String(p.id),
					link: `https://github.com/${slug}`,
					person: p.login ? {
						login: p.login,
						name: p.name
					} : void 0,
					cells: [
						slug,
						str(a.language) || p.language,
						p.difficulty,
						p.login,
						day(at)
					],
					detail: detail("project", a)
				};
			})
		}),
		run: {
			approve: (id) => {
				run("UPDATE projects SET status = 'approved' WHERE id = ?", id);
				run("UPDATE users SET mentorStatus = 'approved' WHERE id = (SELECT proposedBy FROM projects WHERE id = ?)", id);
				const p = get("SELECT owner, repo, proposedBy FROM projects WHERE id = ?", id);
				if (p?.proposedBy) notify(p.proposedBy, (to, name) => send(to, "projectListed", {
					name,
					repo: `${p.owner}/${p.repo}`,
					path: `/projects/${p.owner}/${p.repo}`
				}));
			},
			reject: removeProject
		}
	},
	live: {
		build: () => ({
			title: "Live projects",
			empty: "No projects listed yet.",
			columns: [
				"Repository",
				"Language",
				"Difficulty",
				"Mentors",
				"Open issues"
			],
			actions: [{
				id: "edit",
				label: "Edit",
				fields: PROJECT_FIELDS
			}, {
				id: "remove",
				label: "Remove",
				tone: "red",
				confirm: "Remove this project from the site?"
			}],
			items: projects().map((p) => projectItem(p, [
				`${p.owner}/${p.repo}`,
				p.language,
				p.difficulty,
				p.mentors.join(", "),
				p.openIssues
			]))
		}),
		run: {
			remove: removeProject,
			edit: editProject
		}
	},
	team: {
		build: () => ({
			title: "Approved mentors",
			detailLabel: "Application",
			empty: "No mentors approved yet.",
			columns: MENTOR_COLS,
			actions: [{
				id: "revoke",
				label: "Revoke",
				tone: "red",
				confirm: "Revoke mentor access?"
			}],
			items: mentorsBy("approved").map(mentorItem)
		}),
		run: { revoke: (id) => {
			run("DELETE FROM project_mentors WHERE login = (SELECT login FROM users WHERE id = ?)", id);
			run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id);
		} }
	},
	stuck: {
		build: () => ({
			title: `Claims waiting over ${LIMITS.stuckClaimHours} h`,
			detailLabel: "Claim",
			empty: "No claims stuck with mentors.",
			columns: CLAIM_COLS,
			actions: [{
				id: "approve",
				label: "Approve",
				tone: "def"
			}, {
				id: "decline",
				label: "Decline",
				tone: "red"
			}],
			items: stuckClaims().map((c) => claimItem(c, c.createdAt, "Claimed"))
		}),
		run: {
			approve: (id, _f, actor) => approveClaimAs(actor, id),
			decline: (id, _f, actor) => declineClaimAs(actor, id)
		}
	},
	idle: {
		build: () => ({
			title: `Approved claims with no PR after ${LIMITS.idleClaimDays} days`,
			detailLabel: "Claim",
			empty: "Every approved claim has a pull request.",
			columns: [
				"Issue",
				"Project",
				"Contributor",
				"Mentors",
				"Idle"
			],
			actions: [{
				id: "release",
				label: "Release",
				tone: "red",
				confirm: "Free this issue for others?"
			}],
			items: idleClaims().map((c) => claimItem(c, c.decidedAt ?? c.createdAt, "Approved"))
		}),
		run: { release: (id) => releaseClaimAs(id) }
	},
	review: {
		build: () => ({
			title: `PRs with no review after ${LIMITS.reviewWaitDays} days`,
			detailLabel: "PR",
			empty: "No pull requests waiting on mentors.",
			columns: [
				"Pull request",
				"Project",
				"Author",
				"Mentors",
				"Waiting"
			],
			actions: [],
			items: waitingPrs().map((pr) => ({
				id: String(pr.id),
				person: { login: pr.author },
				link: pr.url,
				cells: [
					`#${pr.number} ${pr.title}`,
					pr.slug,
					pr.author,
					pr.mentors ?? "none",
					age(pr.updatedAt)
				],
				detail: [
					{
						label: "Pull request",
						value: pr.url
					},
					{
						label: "Linked issue",
						value: pr.linkedIssue ? `#${pr.linkedIssue}` : "none"
					},
					{
						label: "Mentors to nudge",
						value: pr.mentors ?? "No mentor on this project"
					},
					{
						label: "Last update",
						value: `${age(pr.updatedAt)} ago`
					}
				]
			}))
		}),
		run: {}
	},
	zero: {
		build: () => ({
			title: "Merged PRs that scored 0",
			detailLabel: "Why",
			empty: "Every merged PR scored.",
			columns: [
				"Pull request",
				"Project",
				"Author",
				"Linked issue",
				"Merged"
			],
			actions: [{
				id: "link",
				label: "Link issue",
				fields: [{
					name: "issue",
					label: "Issue number",
					placeholder: "e.g. 12",
					required: true
				}]
			}],
			items: zeroPrs().map((pr) => ({
				id: String(pr.id),
				person: { login: pr.author },
				link: pr.url,
				cells: [
					`#${pr.number} ${pr.title}`,
					pr.slug,
					pr.author,
					pr.linkedIssue ? `#${pr.linkedIssue}` : "none",
					day(pr.mergedAt ?? "")
				],
				detail: [
					{
						label: "Reason",
						value: whyZero(pr)
					},
					{
						label: "Pull request",
						value: pr.url
					},
					{
						label: "Mentors",
						value: pr.mentors ?? "none"
					}
				],
				values: { issue: pr.linkedIssue ? String(pr.linkedIssue) : "" }
			}))
		}),
		run: { link: (id, f) => {
			const pr = get("SELECT projectId FROM pull_requests WHERE id = ?", id);
			const n = Number(String(f.issue ?? "").replace(/^#/, ""));
			if (!pr) return "Pull request not found.";
			if (!Number.isInteger(n) || n <= 0 || !get("SELECT 1 FROM issues WHERE projectId = ? AND number = ?", pr.projectId, n)) return "That issue is not in this project.";
			run("UPDATE pull_requests SET linkedIssue = ?, linkedManual = 1 WHERE id = ?", n, id);
			rescore(pr.projectId);
		} }
	},
	gaps: {
		build: () => {
			const u = unlabelled();
			return {
				title: "Project setup gaps",
				detailLabel: "Details",
				empty: "Every live project has areas, mentors and labelled issues.",
				columns: [
					"Repository",
					"Missing",
					"Mentors",
					"Open issues"
				],
				actions: [{
					id: "edit",
					label: "Edit",
					fields: PROJECT_FIELDS
				}],
				items: projects().map((p) => ({
					p,
					gaps: gapsOf(p, u)
				})).filter((x) => x.gaps.length).map(({ p, gaps }) => projectItem(p, [
					`${p.owner}/${p.repo}`,
					gaps.join(", "),
					p.mentors.join(", ") || "none",
					p.openIssues
				], [{
					label: "Missing",
					value: gaps.join(", ")
				}]))
			};
		},
		run: { edit: editProject }
	},
	...toolQueues
};
var forms = {
	addProject: {
		form: {
			title: "Add a project",
			submit: "Add project",
			fields: [
				{
					name: "slug",
					label: "Repository",
					placeholder: "owner/repo",
					required: true
				},
				{
					name: "tagline",
					label: "Tagline",
					placeholder: "Defaults to the GitHub description"
				},
				{
					name: "stack",
					label: "Stack"
				},
				{
					name: "difficulty",
					label: "Difficulty",
					options: [
						"easy",
						"medium",
						"hard"
					],
					value: "medium"
				}
			]
		},
		run: (f) => {
			const r = addProject(f.slug ?? "", f.difficulty ?? "medium", f.tagline, f.stack);
			return r.ok ? {
				ok: true,
				message: `Listed ${r.owner}/${r.repo}.`
			} : r;
		}
	},
	sync: {
		form: {
			title: "GitHub sync",
			submit: "Sync now",
			fields: []
		},
		run: async () => {
			await syncAll();
			return {
				ok: true,
				message: "Synced all live projects."
			};
		}
	},
	...toolForms
};
var formTable = (form) => {
	const qs = schemas[form].questions;
	const rows = all("SELECT u.login, s.createdAt, s.answers FROM form_submissions s JOIN users u ON u.id = s.userId WHERE s.form = ? ORDER BY s.id", form);
	return {
		columns: [
			"GitHub",
			"Submitted",
			...qs.map((q) => q.label)
		],
		rows: rows.map((r) => [
			r.login,
			r.createdAt,
			...qs.map((q) => str(JSON.parse(r.answers)[q.id]))
		])
	};
};
var tables = {
	contributors: {
		title: "Contributor applications",
		data: () => formTable("contributor")
	},
	mentorForms: {
		title: "Mentor applications",
		data: () => formTable("mentor")
	},
	proposalForms: {
		title: "Project proposals",
		data: () => formTable("project")
	},
	users: {
		title: "Accounts",
		data: () => sqlTable("SELECT login, name, mentorStatus AS mentor, canComment AS commentAccess, createdAt FROM users ORDER BY id")
	},
	issues: {
		title: "Open issues",
		data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number, i.title, i.difficulty, i.claimedBy, i.updatedAt FROM issues i JOIN projects p ON p.id = i.projectId WHERE i.state = 'open' AND p.status = 'approved' ORDER BY p.owner, p.repo, i.number")
	},
	claims: {
		title: "Claims",
		data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number AS issue, i.title, c.contributor, c.mentor, c.status, c.createdAt, c.decidedAt FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId ORDER BY c.id DESC")
	},
	prs: {
		title: "Pull requests",
		data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, pr.number, pr.title, pr.author, pr.state, pr.reviewState, pr.linkedIssue, pr.points, pr.mergedAt, pr.url FROM pull_requests pr JOIN projects p ON p.id = pr.projectId ORDER BY pr.updatedAt DESC")
	},
	sync: {
		title: "Sync state",
		data: () => sqlTable("SELECT s.key, p.owner || '/' || p.repo AS project, s.syncedAt, s.error FROM sync_state s LEFT JOIN projects p ON p.id = CAST(s.key AS INTEGER) ORDER BY s.error IS NULL, s.key")
	},
	...toolTables
};
function health() {
	const ps = projects();
	const bad = (label, value) => ({
		label,
		value,
		tone: value ? "bad" : void 0
	});
	return [
		bad("Projects without areas", ps.filter((p) => !p.areas.length).length),
		bad("Projects without mentors", ps.filter((p) => !p.mentors.length).length),
		bad("Unlabelled open issues", get("SELECT count(*) AS n FROM issues i JOIN projects p ON p.id = i.projectId AND p.status = 'approved' WHERE i.state = 'open' AND i.difficulty IS NULL").n),
		bad("Stuck claims", stuckClaims().length),
		bad("Idle claims", idleClaims().length),
		bad("PRs waiting on review", waitingPrs().length),
		bad("Merged PRs with 0 points", zeroPrs().length)
	];
}
function manifest() {
	const n = (sql) => get(`SELECT count(*) AS n FROM ${sql}`).n;
	const syncErrors = n("sync_state WHERE error IS NOT NULL");
	return {
		name: "Winter of Code",
		url: env.origin,
		stats: [
			{
				label: "Accounts",
				value: n("users")
			},
			{
				label: "Contributors",
				value: n("(SELECT DISTINCT userId FROM form_submissions WHERE form = 'contributor')")
			},
			{
				label: "Mentors waiting",
				value: n("users WHERE mentorStatus = 'pending'"),
				tone: "bad"
			},
			{
				label: "Mentors",
				value: n("users WHERE mentorStatus = 'approved'")
			},
			{
				label: "Proposals waiting",
				value: n("projects WHERE status = 'proposed'"),
				tone: "bad"
			},
			{
				label: "Live projects",
				value: n("projects WHERE status = 'approved'")
			},
			{
				label: "Open issues",
				value: n("issues WHERE state = 'open' AND projectId IN (SELECT id FROM projects WHERE status = 'approved')")
			},
			{
				label: "Claims waiting",
				value: n("claims WHERE status = 'pending'"),
				tone: "bad"
			},
			{
				label: "Merged PRs",
				value: n("pull_requests WHERE state = 'merged'")
			},
			{
				label: "Sync errors",
				value: syncErrors,
				tone: syncErrors ? "bad" : void 0
			},
			...health(),
			...toolStats()
		],
		queues: Object.entries(queues).map(([id, q]) => ({
			id,
			...q.build()
		})),
		forms: Object.entries(forms).map(([id, f]) => ({
			id,
			...f.form
		})),
		tables: Object.entries(tables).map(([id, t]) => ({
			id,
			title: t.title
		}))
	};
}
var table = (id) => tables[id]?.data() ?? null;
async function queueAction(queue, action, id, fields = {}, actor = "admin") {
	const fn = queues[queue]?.run[action];
	if (!fn) return {
		ok: false,
		message: "Unknown action."
	};
	if (!Number.isInteger(id) || id <= 0) return {
		ok: false,
		message: "Missing id."
	};
	const out = await tx(() => fn(id, fields, actor));
	if (typeof out === "string") return {
		ok: false,
		message: out
	};
	if (out && typeof out === "object" && "ok" in out && out.ok === false) return {
		ok: false,
		message: String(out.message ?? "Failed.")
	};
	return { ok: true };
}
var formAction = async (form, fields, actor = "") => forms[form] ? forms[form].run(fields, actor) : {
	ok: false,
	message: "Unknown form."
};
// src/routes/api/admin/[...path]/+server.ts
var notFound = () => new Response("Not found", { status: 404 });
var fallback = async ({ request, params, url }) => {
	const body = request.method === "POST" ? await request.text() : "";
	const actor = verify(request, url.pathname, body);
	if (!actor) return notFound();
	const [kind = "", id = "", action = ""] = params.path.split("/");
	const key = `${request.method} ${kind}`;
	if (key === "GET ") return json(manifest());
	if (key === "GET table") {
		const t = table(id);
		return t ? json(t) : notFound();
	}
	if (request.method !== "POST") return notFound();
	const input = JSON.parse(body || "{}");
	console.log(`[admin] ${actor} ${kind}/${id}/${action}`);
	const fields = Object.fromEntries(Object.entries(input.fields ?? {}).map(([k, v]) => [k, String(v ?? "").trim()]));
	if (kind === "queue") return json(await queueAction(id, action, Number(input.id), fields, actor));
	if (kind === "form") return json(await formAction(id, fields, actor));
	return notFound();
};
export { fallback };

//# sourceMappingURL=_server.ts.js.map