import { c as isAdmin } from "./auth.js";
import { a as tx, i as run, r as get, t as all } from "./db.js";
import { n as emailOf, o as send } from "./mail.js";
import { l as mentorsProject } from "./queries.js";
// src/lib/server/mentor-requests.ts
var fail = (status, message) => ({
	ok: false,
	status,
	message
});
var OK = { ok: true };
var load = (id) => get("SELECT r.id, r.projectId, r.login, r.status, p.owner || '/' || p.repo AS slug FROM mentor_requests r JOIN projects p ON p.id = r.projectId WHERE r.id = ?", id);
function mailTo(login) {
	const u = get("SELECT id, name FROM users WHERE login = ? COLLATE NOCASE", login);
	return u ? {
		to: emailOf(u.id),
		name: u.name?.split(" ")[0] || login
	} : null;
}
function mentorAsk(user, projectId) {
	if (!user || user.mentorStatus !== "approved") return null;
	if (mentorsProject(user.login, projectId)) return "mentor";
	return get("SELECT 1 FROM mentor_requests WHERE projectId = ? AND login = ? AND status = 'pending'", projectId, user.login) ? "pending" : "can";
}
function requestToMentor(user, projectId) {
	const p = get("SELECT owner || '/' || repo AS slug FROM projects WHERE id = ? AND status = 'approved'", projectId);
	if (!p) return fail(404, "Project not found.");
	const state = mentorAsk(user, projectId);
	if (!state) return fail(403, "Only approved mentors can ask to mentor a project.");
	if (state === "mentor") return fail(400, "You already mentor this project.");
	if (state === "pending") return fail(400, "Your request is already waiting for the maintainer.");
	run("INSERT INTO mentor_requests (projectId, login) VALUES (?, ?)", projectId, user.login);
	for (const { login } of all("SELECT login FROM project_mentors WHERE projectId = ?", projectId)) {
		const m = mailTo(login);
		if (m) send(m.to, "mentorRequested", {
			name: m.name,
			login: user.login,
			repo: p.slug
		});
	}
	return OK;
}
function decide(r, by, approve) {
	if (r.status !== "pending") return fail(400, "This request was already handled.");
	tx(() => {
		run("UPDATE mentor_requests SET status = ?, decidedBy = ?, decidedAt = strftime('%Y-%m-%dT%H:%M:%fZ') WHERE id = ?", approve ? "approved" : "declined", by, r.id);
		if (approve) run("INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)", r.projectId, r.login);
	});
	const m = mailTo(r.login);
	if (m) send(m.to, approve ? "mentorRequestApproved" : "mentorRequestDeclined", {
		name: m.name,
		repo: r.slug,
		by
	});
	return OK;
}
function decideMentorRequest(mentor, id, approve) {
	const r = load(id);
	if (!r) return fail(404, "Request not found.");
	if (!isAdmin(mentor) && !mentorsProject(mentor.login, r.projectId)) return fail(403, "You do not mentor this project.");
	return decide(r, mentor.login, approve);
}
function decideMentorRequestAs(actor, id, approve) {
	const r = load(id);
	return r ? decide(r, actor, approve) : fail(404, "Request not found.");
}
var pendingMentorRequests = () => all(`SELECT r.id, p.owner || '/' || p.repo AS slug, r.login, u.name, r.createdAt,
			(SELECT group_concat(m.login, ', ') FROM project_mentors m WHERE m.projectId = p.id) AS mentors
		FROM mentor_requests r JOIN projects p ON p.id = r.projectId LEFT JOIN users u ON u.login = r.login COLLATE NOCASE
		WHERE r.status = 'pending' ORDER BY r.createdAt`);
export { requestToMentor as a, pendingMentorRequests as i, decideMentorRequestAs as n, mentorAsk as r, decideMentorRequest as t };

//# sourceMappingURL=mentor-requests.js.map