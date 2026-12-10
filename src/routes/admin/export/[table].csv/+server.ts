import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { requireAdmin } from '#lib/server/guards.ts';
import type { RequestHandler } from './$types';

const QUERIES: Record<string, string> = {
	users: 'SELECT id, githubId, login, name, mentorStatus, createdAt FROM users ORDER BY id',
	submissions: `SELECT s.id, u.login, s.form, s.answers, s.createdAt FROM form_submissions s JOIN users u ON u.id = s.userId ORDER BY s.id`,
	claims: `SELECT c.id, p.owner || '/' || p.repo AS project, i.number AS issue, i.title, c.contributor, c.mentor, c.status, c.createdAt, c.decidedAt
		FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId ORDER BY c.id`,
	prs: `SELECT pr.id, p.owner || '/' || p.repo AS project, pr.number, pr.title, pr.author, pr.state, pr.linkedIssue, pr.points, pr.mergedAt, pr.url
		FROM pull_requests pr JOIN projects p ON p.id = pr.projectId ORDER BY pr.id`
};

const cell = (v: unknown) => {
	const s = v == null ? '' : String(v);
	return /[",\n\r]|^[=+\-@\t]/.test(s) ? `"${s.replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"` : s;
};

export const GET: RequestHandler = (event) => {
	requireAdmin(event);
	const sql = QUERIES[event.params.table];
	if (!sql) error(404, 'Unknown table');
	const stmt = db.prepare(sql);
	const cols = stmt.columns().map((c) => c.name);
	const rows = stmt.all() as Record<string, unknown>[];
	const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="woc-${event.params.table}.csv"`
		}
	});
};
