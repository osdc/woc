import { t as error } from "../../../../../chunks/exports.js";
import { n as db } from "../../../../../chunks/db.js";
import { n as requireAdmin } from "../../../../../chunks/guards.js";
// src/routes/admin/export/[table].csv/+server.ts
var QUERIES = {
	users: "SELECT id, githubId, login, name, mentorStatus, createdAt FROM users ORDER BY id",
	submissions: `SELECT s.id, u.login, s.form, s.answers, s.createdAt FROM form_submissions s JOIN users u ON u.id = s.userId ORDER BY s.id`,
	claims: `SELECT c.id, p.owner || '/' || p.repo AS project, i.number AS issue, i.title, c.contributor, c.mentor, c.status, c.createdAt, c.decidedAt
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId ORDER BY c.id`,
	prs: `SELECT pr.id, p.owner || '/' || p.repo AS project, pr.number, pr.title, pr.author, pr.state, pr.linkedIssue, pr.points, pr.mergedAt, pr.url
		FROM pull_requests pr JOIN projects p ON p.id = pr.projectId ORDER BY pr.id`
};
var cell = (v) => {
	const s = v == null ? "" : String(v);
	return /[",\n\r]|^[=+\-@\t]/.test(s) ? `"${s.replace(/^([=+\-@\t])/, "'$1").replace(/"/g, "\"\"")}"` : s;
};
var GET = (event) => {
	requireAdmin(event);
	const sql = QUERIES[event.params.table];
	if (!sql) error(404, "Unknown table");
	const stmt = db.prepare(sql);
	const cols = stmt.columns().map((c) => c.name);
	const rows = stmt.all();
	const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
	return new Response(csv, { headers: {
		"content-type": "text/csv; charset=utf-8",
		"content-disposition": `attachment; filename="woc-${event.params.table}.csv"`
	} });
};
export { GET };

//# sourceMappingURL=_server.ts.js.map