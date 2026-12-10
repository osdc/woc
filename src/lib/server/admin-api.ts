import { createHmac, timingSafeEqual } from 'node:crypto';
import { SIG_WINDOW_MS, signPayload, type Cell, type Detail, type Form, type Manifest, type Queue, type Result, type TableData } from '../admin-contract.ts';
import type { FormSchema } from '../types.ts';
import { all, db, get, run, tx } from './db.ts';
import { env } from './env.ts';
import { linkMentorToProjects, schemas } from './forms.ts';
import { emailOf, send } from './mail.ts';
import { addProject, removeProject } from './projects.ts';
import { projects } from './queries.ts';
import { syncAll } from './sync.ts';

export function verify(req: Request, path: string, body: string): string | null {
	const h = (k: string) => req.headers.get(`x-osdc-${k}`) ?? '';
	const [ts, actor] = [h('ts'), h('actor')];
	if (!env.adminSecret || !actor || !(Math.abs(Date.now() - Number(ts)) <= SIG_WINDOW_MS)) return null;
	const want = createHmac('sha256', env.adminSecret).update(signPayload(ts, req.method, path, actor, body)).digest();
	const got = Buffer.from(h('sig'), 'hex');
	return got.length === want.length && timingSafeEqual(got, want) ? actor : null;
}

const str = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v));
const day = (iso: string) => iso.slice(0, 10);

type Sub = { a: Record<string, unknown>; at: string };
const parse = (r?: { answers: string; createdAt: string }): Sub => ({ a: JSON.parse(r?.answers ?? '{}'), at: r?.createdAt ?? '' });
const subOf = (userId: number, form: FormSchema['id']) =>
	parse(get('SELECT answers, createdAt FROM form_submissions WHERE userId = ? AND form = ? ORDER BY id DESC', userId, form));
const proposalOf = (userId: number | null, slug: string) =>
	parse(get("SELECT answers, createdAt FROM form_submissions WHERE userId = ? AND form = 'project' AND json_extract(answers, '$.repoUrl') LIKE ? ORDER BY id DESC", userId, `%${slug}%`));
const detail = (form: FormSchema['id'], a: Record<string, unknown>): Detail =>
	schemas[form].questions.filter((q) => str(a[q.id])).map((q) => ({ label: q.label, value: str(a[q.id]) }));

const notify = (userId: number, fn: (to: string | null, name: string) => void) => {
	const u = get<{ login: string; name: string | null }>('SELECT login, name FROM users WHERE id = ?', userId);
	if (u) fn(emailOf(userId), u.name?.split(' ')[0] || u.login);
};

type U = { id: number; login: string; name: string | null };
const mentorsBy = (status: string) => all<U>('SELECT id, login, name FROM users WHERE mentorStatus = ? ORDER BY createdAt', status);
const mentorItem = (u: U) => {
	const { a, at } = subOf(u.id, 'mentor');
	return { id: String(u.id), person: u, link: `https://github.com/${u.login}`, cells: [str(a.fullName) || u.name, str(a.affiliation), str(a.projects), str(a.hours), day(at)], detail: detail('mentor', a) };
};
const PROJECT_FIELDS = [
	{ name: 'tagline', label: 'Tagline' },
	{ name: 'language', label: 'Language' },
	{ name: 'stack', label: 'Stack' },
	{ name: 'areas', label: 'Areas', placeholder: 'Comma separated, e.g. Backend, CLI tools' },
	{ name: 'difficulty', label: 'Difficulty', options: ['easy', 'medium', 'hard'] },
	{ name: 'mentors', label: 'Mentors', placeholder: 'GitHub usernames, comma separated' },
	{ name: 'setup', label: 'Setup notes', long: true }
];
const MENTOR_COLS = ['Name', 'Connection', 'Repos', 'Hours/week', 'Applied'];

const queues: Record<string, { build: () => Omit<Queue, 'id'>; run: Record<string, (id: number, f: Record<string, string>) => unknown> }> = {
	mentors: {
		build: () => ({
			title: 'Mentor applications',
			detailLabel: 'Application',
			empty: 'No mentor applications waiting.',
			columns: MENTOR_COLS,
			actions: [{ id: 'approve', label: 'Approve', tone: 'def' }, { id: 'reject', label: 'Reject', tone: 'red' }],
			items: mentorsBy('pending').map(mentorItem)
		}),
		run: {
			approve: (id) => {
				run("UPDATE users SET mentorStatus = 'approved' WHERE id = ?", id);
				linkMentorToProjects(id);
				notify(id, (to, name) => send(to, 'mentorApproved', { name }));
			},
			reject: (id) => run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id)
		}
	},
	proposals: {
		build: () => ({
			title: 'Project proposals',
			detailLabel: 'Proposal',
			empty: 'No project proposals waiting.',
			columns: ['Repository', 'Language', 'Difficulty', 'Proposed by', 'Submitted'],
			actions: [{ id: 'approve', label: 'List it', tone: 'def' }, { id: 'reject', label: 'Reject', tone: 'red' }],
			items: all<{ id: number; owner: string; repo: string; language: string; difficulty: string; proposedBy: number | null; login: string | null; name: string | null }>(
				"SELECT p.id, p.owner, p.repo, p.language, p.difficulty, p.proposedBy, u.login, u.name FROM projects p LEFT JOIN users u ON u.id = p.proposedBy WHERE p.status = 'proposed' ORDER BY p.createdAt"
			).map((p) => {
				const slug = `${p.owner}/${p.repo}`;
				const { a, at } = proposalOf(p.proposedBy, slug);
				return { id: String(p.id), link: `https://github.com/${slug}`, person: p.login ? { login: p.login, name: p.name } : undefined, cells: [slug, str(a.language) || p.language, p.difficulty, p.login, day(at)], detail: detail('project', a) };
			})
		}),
		run: {
			approve: (id) => {
				run("UPDATE projects SET status = 'approved' WHERE id = ?", id);
				run("UPDATE users SET mentorStatus = 'approved' WHERE id = (SELECT proposedBy FROM projects WHERE id = ?)", id);
				const p = get<{ owner: string; repo: string; proposedBy: number | null }>('SELECT owner, repo, proposedBy FROM projects WHERE id = ?', id);
				if (p?.proposedBy) notify(p.proposedBy, (to, name) => send(to, 'projectListed', { name, repo: `${p.owner}/${p.repo}`, path: `/projects/${p.owner}/${p.repo}` }));
			},
			reject: removeProject
		}
	},
	live: {
		build: () => ({
			title: 'Live projects',
			empty: 'No projects listed yet.',
			columns: ['Repository', 'Language', 'Difficulty', 'Mentors', 'Open issues'],
			actions: [{ id: 'edit', label: 'Edit', fields: PROJECT_FIELDS }, { id: 'remove', label: 'Remove', tone: 'red', confirm: 'Remove this project from the site?' }],
			items: projects().map((p) => ({
				id: String(p.id),
				link: `https://github.com/${p.owner}/${p.repo}`,
				cells: [`${p.owner}/${p.repo}`, p.language, p.difficulty, p.mentors.join(', '), p.openIssues],
				detail: [{ label: 'Tagline', value: p.tagline }, { label: 'Stack', value: p.stack }, { label: 'Areas', value: p.areas.join(', ') }, { label: 'Setup', value: p.setup }].filter((d) => d.value),
				values: { tagline: p.tagline, language: p.language, stack: p.stack, areas: p.areas.join(', '), difficulty: p.difficulty, setup: p.setup, mentors: p.mentors.join(', ') }
			}))
		}),
		run: {
			remove: removeProject,
			edit: (id, f) => {
				if (!['easy', 'medium', 'hard'].includes(f.difficulty)) return 'Difficulty must be easy, medium or hard.';
				const mentors = (f.mentors ?? '').split(/[\s,]+/).map((l) => l.replace(/^@/, '')).filter(Boolean);
				if (mentors.some((l) => !/^[\w-]{1,39}$/.test(l))) return 'Mentors: GitHub usernames separated by commas.';
				const areas = (f.areas ?? '').split(',').map((a) => a.trim()).filter(Boolean).slice(0, 8).join(',');
				run('UPDATE projects SET tagline = ?, language = ?, stack = ?, areas = ?, difficulty = ?, setup = ? WHERE id = ?', (f.tagline ?? '').slice(0, 200), (f.language ?? '').slice(0, 40), (f.stack ?? '').slice(0, 120), areas, f.difficulty, (f.setup ?? '').slice(0, 4000), id);
				run('DELETE FROM project_mentors WHERE projectId = ?', id);
				for (const l of mentors) run('INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)', id, l);
			}
		}
	},
	team: {
		build: () => ({
			title: 'Approved mentors',
			detailLabel: 'Application',
			empty: 'No mentors approved yet.',
			columns: MENTOR_COLS,
			actions: [{ id: 'revoke', label: 'Revoke', tone: 'red', confirm: 'Revoke mentor access?' }],
			items: mentorsBy('approved').map(mentorItem)
		}),
		run: {
			revoke: (id) => {
				run('DELETE FROM project_mentors WHERE login = (SELECT login FROM users WHERE id = ?)', id);
				run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id);
			}
		}
	}
};

const forms: Record<string, { form: Omit<Form, 'id'>; run: (f: Record<string, string>) => Result | Promise<Result> }> = {
	addProject: {
		form: {
			title: 'Add a project',
			submit: 'Add project',
			fields: [
				{ name: 'slug', label: 'Repository', placeholder: 'owner/repo', required: true },
				{ name: 'tagline', label: 'Tagline', placeholder: 'Defaults to the GitHub description' },
				{ name: 'stack', label: 'Stack' },
				{ name: 'difficulty', label: 'Difficulty', options: ['easy', 'medium', 'hard'], value: 'medium' }
			]
		},
		run: (f) => {
			const r = addProject(f.slug ?? '', f.difficulty ?? 'medium', f.tagline, f.stack);
			return r.ok ? { ok: true, message: `Listed ${r.owner}/${r.repo}.` } : r;
		}
	},
	sync: {
		form: { title: 'GitHub sync', submit: 'Sync now', fields: [] },
		run: async () => {
			await syncAll();
			return { ok: true, message: 'Synced all live projects.' };
		}
	}
};

const sqlTable = (sql: string): TableData => {
	const s = db.prepare(sql);
	const columns = s.columns().map((c) => c.name);
	return { columns, rows: (s.all() as Record<string, Cell>[]).map((r) => columns.map((c) => r[c])) };
};
const formTable = (form: FormSchema['id']): TableData => {
	const qs = schemas[form].questions;
	const rows = all<{ login: string; createdAt: string; answers: string }>(
		'SELECT u.login, s.createdAt, s.answers FROM form_submissions s JOIN users u ON u.id = s.userId WHERE s.form = ? ORDER BY s.id',
		form
	);
	return { columns: ['GitHub', 'Submitted', ...qs.map((q) => q.label)], rows: rows.map((r) => [r.login, r.createdAt, ...qs.map((q) => str(JSON.parse(r.answers)[q.id]))]) };
};

const tables: Record<string, { title: string; data: () => TableData }> = {
	contributors: { title: 'Contributor applications', data: () => formTable('contributor') },
	mentorForms: { title: 'Mentor applications', data: () => formTable('mentor') },
	proposalForms: { title: 'Project proposals', data: () => formTable('project') },
	users: { title: 'Accounts', data: () => sqlTable("SELECT login, name, mentorStatus AS mentor, canComment AS commentAccess, createdAt FROM users ORDER BY id") },
	issues: { title: 'Open issues', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number, i.title, i.difficulty, i.claimedBy, i.updatedAt FROM issues i JOIN projects p ON p.id = i.projectId WHERE i.state = 'open' ORDER BY p.owner, p.repo, i.number") },
	claims: { title: 'Claims', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number AS issue, i.title, c.contributor, c.mentor, c.status, c.createdAt, c.decidedAt FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId ORDER BY c.id DESC") },
	prs: { title: 'Pull requests', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, pr.number, pr.title, pr.author, pr.state, pr.reviewState, pr.linkedIssue, pr.points, pr.mergedAt, pr.url FROM pull_requests pr JOIN projects p ON p.id = pr.projectId ORDER BY pr.updatedAt DESC") },
	sync: { title: 'Sync state', data: () => sqlTable("SELECT s.key, p.owner || '/' || p.repo AS project, s.syncedAt, s.error FROM sync_state s LEFT JOIN projects p ON p.id = CAST(s.key AS INTEGER) ORDER BY s.error IS NULL, s.key") }
};

export function manifest(): Manifest {
	const n = (sql: string) => get<{ n: number }>(`SELECT count(*) AS n FROM ${sql}`)!.n;
	const syncErrors = n('sync_state WHERE error IS NOT NULL');
	return {
		name: 'Winter of Code',
		url: env.origin,
		stats: [
			{ label: 'Accounts', value: n('users') },
			{ label: 'Contributors', value: n("(SELECT DISTINCT userId FROM form_submissions WHERE form = 'contributor')") },
			{ label: 'Mentors waiting', value: n("users WHERE mentorStatus = 'pending'"), tone: 'bad' },
			{ label: 'Mentors', value: n("users WHERE mentorStatus = 'approved'") },
			{ label: 'Proposals waiting', value: n("projects WHERE status = 'proposed'"), tone: 'bad' },
			{ label: 'Live projects', value: n("projects WHERE status = 'approved'") },
			{ label: 'Open issues', value: n("issues WHERE state = 'open'") },
			{ label: 'Claims waiting', value: n("claims WHERE status = 'pending'"), tone: 'bad' },
			{ label: 'Merged PRs', value: n("pull_requests WHERE state = 'merged'") },
			{ label: 'Sync errors', value: syncErrors, tone: syncErrors ? 'bad' : undefined }
		],
		queues: Object.entries(queues).map(([id, q]) => ({ id, ...q.build() })),
		forms: Object.entries(forms).map(([id, f]) => ({ id, ...f.form })),
		tables: Object.entries(tables).map(([id, t]) => ({ id, title: t.title }))
	};
}

export const table = (id: string) => tables[id]?.data() ?? null;

export function queueAction(queue: string, action: string, id: number, fields: Record<string, string> = {}): Result {
	const fn = queues[queue]?.run[action];
	if (!fn) return { ok: false, message: 'Unknown action.' };
	if (!Number.isInteger(id) || id <= 0) return { ok: false, message: 'Missing id.' };
	const err = tx(() => fn(id, fields));
	return typeof err === 'string' ? { ok: false, message: err } : { ok: true };
}

export const formAction = async (form: string, fields: Record<string, string>): Promise<Result> =>
	forms[form] ? forms[form].run(fields) : { ok: false, message: 'Unknown form.' };
