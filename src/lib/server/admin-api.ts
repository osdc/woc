import { createHmac, timingSafeEqual } from 'node:crypto';
import { SIG_WINDOW_MS, signPayload, type Cell, type Detail, type Form, type Manifest, type Queue, type Result, type Stat, type TableData } from '../admin-contract.ts';
import type { FormSchema, Project } from '../types.ts';
import { type FormDef, type QueueDef, sqlTable, toolForms, toolQueues, toolStats, toolTables } from './admin-tools.ts';
import { all, get, run, tx } from './db.ts';
import { env } from './env.ts';
import { linkMentorToProjects, schemas } from './forms.ts';
import { decideMentorRequestAs, pendingMentorRequests } from './mentor-requests.ts';
import { emailOf, send } from './mail.ts';
import { addProject, removeProject } from './projects.ts';
import { approveClaimAs, declineClaimAs, releaseClaimAs } from './claims.ts';
import { projects, rescore } from './queries.ts';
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
export const LIMITS = { stuckClaimHours: 48, idleClaimDays: 5, reviewWaitDays: 3 };
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
const age = (iso: string | null) => {
	const h = iso ? Math.floor((Date.now() - Date.parse(iso)) / 3600000) : 0;
	return h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
};
const DIFF = ['easy', 'medium', 'hard'];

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

const projectItem = (p: Project, cells: Cell[], extra: Detail = []) => ({
	id: String(p.id),
	link: `https://github.com/${p.owner}/${p.repo}`,
	cells,
	detail: [...extra, { label: 'Tagline', value: p.tagline }, { label: 'Stack', value: p.stack }, { label: 'Areas', value: p.areas.join(', ') }, { label: 'Mentors', value: p.mentors.join(', ') }, { label: 'Setup', value: p.setup }].filter((d) => d.value),
	values: { tagline: p.tagline, language: p.language, stack: p.stack, areas: p.areas.join(', '), difficulty: p.difficulty, setup: p.setup, mentors: p.mentors.join(', ') }
});

function editProject(id: number, f: Record<string, string>) {
	if (!DIFF.includes(f.difficulty)) return 'Difficulty must be easy, medium or hard.';
	const mentors = (f.mentors ?? '').split(/[\s,]+/).map((l) => l.replace(/^@/, '')).filter(Boolean);
	if (mentors.some((l) => !/^[\w-]{1,39}$/.test(l))) return 'Mentors: GitHub usernames separated by commas.';
	const areas = (f.areas ?? '').split(',').map((a) => a.trim()).filter(Boolean).slice(0, 8).join(',');
	run('UPDATE projects SET tagline = ?, language = ?, stack = ?, areas = ?, difficulty = ?, setup = ? WHERE id = ?', (f.tagline ?? '').slice(0, 200), (f.language ?? '').slice(0, 40), (f.stack ?? '').slice(0, 120), areas, f.difficulty, (f.setup ?? '').slice(0, 4000), id);
	run('DELETE FROM project_mentors WHERE projectId = ?', id);
	for (const l of mentors) run('INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)', id, l);
}

const CLAIM_SQL = `SELECT c.id, c.contributor, c.createdAt, c.decidedAt, i.number, i.title, i.url, coalesce(i.difficulty, 'easy') AS difficulty,
	p.owner || '/' || p.repo AS slug, (SELECT group_concat(login, ', ') FROM project_mentors m WHERE m.projectId = p.id) AS mentors
	FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId`;
type ClaimRow = { id: number; contributor: string; createdAt: string; decidedAt: string | null; number: number; title: string; url: string; difficulty: string; slug: string; mentors: string | null };
const STUCK_WHERE = "c.status = 'pending' AND c.createdAt < ?";
const IDLE_WHERE = `c.status = 'approved' AND coalesce(c.decidedAt, c.createdAt) < ? AND NOT EXISTS (SELECT 1 FROM pull_requests pr
	WHERE pr.projectId = p.id AND pr.linkedIssue = i.number AND lower(pr.author) = lower(c.contributor) AND pr.state IN ('open', 'merged'))`;
const stuckClaims = () => all<ClaimRow>(`${CLAIM_SQL} WHERE ${STUCK_WHERE} ORDER BY c.createdAt`, hoursAgo(LIMITS.stuckClaimHours));
const idleClaims = () => all<ClaimRow>(`${CLAIM_SQL} WHERE ${IDLE_WHERE} ORDER BY c.decidedAt`, hoursAgo(LIMITS.idleClaimDays * 24));
const claimItem = (c: ClaimRow, since: string | null, sinceLabel: string) => ({
	id: String(c.id),
	person: { login: c.contributor },
	link: c.url,
	cells: [`#${c.number} ${c.title}`, c.slug, c.contributor, c.mentors ?? 'none', age(since)],
	detail: [
		{ label: 'Issue', value: `${c.slug}#${c.number}: ${c.title}` },
		{ label: 'Link', value: c.url },
		{ label: 'Difficulty', value: c.difficulty },
		{ label: 'Contributor', value: `@${c.contributor}` },
		{ label: 'Mentors', value: c.mentors ?? 'No mentor on this project' },
		{ label: sinceLabel, value: `${age(since)} ago (${since ?? ''})` }
	]
});
const CLAIM_COLS = ['Issue', 'Project', 'Contributor', 'Mentors', 'Waiting'];

const PR_SQL = `SELECT pr.id, pr.projectId, pr.number, pr.title, pr.url, pr.author, pr.updatedAt, pr.mergedAt, pr.linkedIssue,
	p.owner || '/' || p.repo AS slug, (SELECT group_concat(login, ', ') FROM project_mentors m WHERE m.projectId = p.id) AS mentors
	FROM pull_requests pr JOIN projects p ON p.id = pr.projectId`;
type PrRow = { id: number; projectId: number; number: number; title: string; url: string; author: string; updatedAt: string; mergedAt: string | null; linkedIssue: number | null; slug: string; mentors: string | null };
const WAITING_WHERE = "pr.state = 'open' AND pr.reviewState = 'none' AND pr.updatedAt < ?";
const ZERO_WHERE = "pr.state = 'merged' AND pr.points = 0";
const waitingPrs = () => all<PrRow>(`${PR_SQL} WHERE ${WAITING_WHERE} ORDER BY pr.updatedAt`, hoursAgo(LIMITS.reviewWaitDays * 24));
const zeroPrs = () => all<PrRow>(`${PR_SQL} WHERE ${ZERO_WHERE} ORDER BY pr.mergedAt DESC`);

function whyZero(pr: PrRow): string {
	if (get('SELECT 1 FROM users WHERE login = ? AND blocked = 1', pr.author)) return `@${pr.author} is blocked.`;
	if (pr.linkedIssue == null) return 'No linked issue. The PR does not say Fixes #n.';
	const i = get<{ difficulty: string | null; claimedBy: string | null }>('SELECT difficulty, claimedBy FROM issues WHERE projectId = ? AND number = ?', pr.projectId, pr.linkedIssue);
	if (!i) return `Linked issue #${pr.linkedIssue} is not in ${pr.slug}.`;
	const owner = get("SELECT 1 FROM claims c JOIN issues x ON x.id = c.issueId WHERE x.projectId = ? AND x.number = ? AND c.status = 'approved' AND lower(c.contributor) = lower(?)", pr.projectId, pr.linkedIssue, pr.author);
	if (!owner && i.claimedBy?.toLowerCase() !== pr.author.toLowerCase()) return `@${pr.author} is not the approved claimant of #${pr.linkedIssue}${i.claimedBy ? ` (@${i.claimedBy} is)` : ''}.`;
	if (!i.difficulty) return `Issue #${pr.linkedIssue} has no difficulty label.`;
	return 'Merged outside the coding window, or another PR already scored this issue.';
}

const unlabelled = () => new Map(all<{ projectId: number; n: number }>("SELECT projectId, count(*) AS n FROM issues WHERE state = 'open' AND difficulty IS NULL GROUP BY projectId").map((r) => [r.projectId, r.n]));
const gapsOf = (p: Project, u: Map<number, number>) =>
	[!p.areas.length && 'no areas', !p.mentors.length && 'no mentors', u.get(p.id) && `${u.get(p.id)} unlabelled issues`].filter(Boolean) as string[];

const queues: Record<string, QueueDef> = {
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
	mentorRequests: {
		build: () => ({
			title: 'Mentor requests',
			detailLabel: 'Request',
			empty: 'No mentor requests waiting.',
			columns: ['Mentor', 'Project', 'Current mentors', 'Asked'],
			actions: [{ id: 'approve', label: 'Approve', tone: 'def' }, { id: 'decline', label: 'Decline', tone: 'red' }],
			items: pendingMentorRequests().map((r) => ({
				id: String(r.id),
				link: `https://github.com/${r.login}`,
				person: { login: r.login, name: r.name },
				cells: [r.login, r.slug, r.mentors ?? 'none', day(r.createdAt)]
			}))
		}),
		run: {
			approve: (id, _f, actor) => decideMentorRequestAs(actor ?? 'admin', id, true),
			decline: (id, _f, actor) => decideMentorRequestAs(actor ?? 'admin', id, false)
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
			items: projects().map((p) => projectItem(p, [`${p.owner}/${p.repo}`, p.language, p.difficulty, p.mentors.join(', '), p.openIssues]))
		}),
		run: {
			remove: removeProject,
			edit: editProject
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
	},
	stuck: {
		build: () => ({
			title: `Claims waiting over ${LIMITS.stuckClaimHours} h`,
			detailLabel: 'Claim',
			empty: 'No claims stuck with mentors.',
			columns: CLAIM_COLS,
			actions: [{ id: 'approve', label: 'Approve', tone: 'def' }, { id: 'decline', label: 'Decline', tone: 'red' }],
			items: stuckClaims().map((c) => claimItem(c, c.createdAt, 'Claimed'))
		}),
		run: {
			approve: (id, _f, actor) => approveClaimAs(actor, id),
			decline: (id, _f, actor) => declineClaimAs(actor, id)
		}
	},
	idle: {
		build: () => ({
			title: `Approved claims with no PR after ${LIMITS.idleClaimDays} days`,
			detailLabel: 'Claim',
			empty: 'Every approved claim has a pull request.',
			columns: ['Issue', 'Project', 'Contributor', 'Mentors', 'Idle'],
			actions: [{ id: 'release', label: 'Release', tone: 'red', confirm: 'Free this issue for others?' }],
			items: idleClaims().map((c) => claimItem(c, c.decidedAt ?? c.createdAt, 'Approved'))
		}),
		run: { release: (id) => releaseClaimAs(id) }
	},
	review: {
		build: () => ({
			title: `PRs with no review after ${LIMITS.reviewWaitDays} days`,
			detailLabel: 'PR',
			empty: 'No pull requests waiting on mentors.',
			columns: ['Pull request', 'Project', 'Author', 'Mentors', 'Waiting'],
			actions: [],
			items: waitingPrs().map((pr) => ({
				id: String(pr.id),
				person: { login: pr.author },
				link: pr.url,
				cells: [`#${pr.number} ${pr.title}`, pr.slug, pr.author, pr.mentors ?? 'none', age(pr.updatedAt)],
				detail: [{ label: 'Pull request', value: pr.url }, { label: 'Linked issue', value: pr.linkedIssue ? `#${pr.linkedIssue}` : 'none' }, { label: 'Mentors to nudge', value: pr.mentors ?? 'No mentor on this project' }, { label: 'Last update', value: `${age(pr.updatedAt)} ago` }]
			}))
		}),
		run: {}
	},
	zero: {
		build: () => ({
			title: 'Merged PRs that scored 0',
			detailLabel: 'Why',
			empty: 'Every merged PR scored.',
			columns: ['Pull request', 'Project', 'Author', 'Linked issue', 'Merged'],
			actions: [{ id: 'link', label: 'Link issue', fields: [{ name: 'issue', label: 'Issue number', placeholder: 'e.g. 12', required: true }] }],
			items: zeroPrs().map((pr) => ({
				id: String(pr.id),
				person: { login: pr.author },
				link: pr.url,
				cells: [`#${pr.number} ${pr.title}`, pr.slug, pr.author, pr.linkedIssue ? `#${pr.linkedIssue}` : 'none', day(pr.mergedAt ?? '')],
				detail: [{ label: 'Reason', value: whyZero(pr) }, { label: 'Pull request', value: pr.url }, { label: 'Mentors', value: pr.mentors ?? 'none' }],
				values: { issue: pr.linkedIssue ? String(pr.linkedIssue) : '' }
			}))
		}),
		run: {
			link: (id, f) => {
				const pr = get<{ projectId: number }>('SELECT projectId FROM pull_requests WHERE id = ?', id);
				const n = Number(String(f.issue ?? '').replace(/^#/, ''));
				if (!pr) return 'Pull request not found.';
				if (!Number.isInteger(n) || n <= 0 || !get('SELECT 1 FROM issues WHERE projectId = ? AND number = ?', pr.projectId, n)) return 'That issue is not in this project.';
				run('UPDATE pull_requests SET linkedIssue = ?, linkedManual = 1 WHERE id = ?', n, id);
				rescore(pr.projectId);
			}
		}
	},
	gaps: {
		build: () => {
			const u = unlabelled();
			return {
				title: 'Project setup gaps',
				detailLabel: 'Details',
				empty: 'Every live project has areas, mentors and labelled issues.',
				columns: ['Repository', 'Missing', 'Mentors', 'Open issues'],
				actions: [{ id: 'edit', label: 'Edit', fields: PROJECT_FIELDS }],
				items: projects()
					.map((p) => ({ p, gaps: gapsOf(p, u) }))
					.filter((x) => x.gaps.length)
					.map(({ p, gaps }) => projectItem(p, [`${p.owner}/${p.repo}`, gaps.join(', '), p.mentors.join(', ') || 'none', p.openIssues], [{ label: 'Missing', value: gaps.join(', ') }]))
			};
		},
		run: { edit: editProject }
	},
	...toolQueues
};

const forms: Record<string, FormDef> = {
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
	},
	...toolForms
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
	issues: { title: 'Open issues', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number, i.title, i.difficulty, i.claimedBy, i.updatedAt FROM issues i JOIN projects p ON p.id = i.projectId WHERE i.state = 'open' AND p.status = 'approved' ORDER BY p.owner, p.repo, i.number") },
	claims: { title: 'Claims', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, i.number AS issue, i.title, c.contributor, c.mentor, c.status, c.createdAt, c.decidedAt FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId ORDER BY c.id DESC") },
	prs: { title: 'Pull requests', data: () => sqlTable("SELECT p.owner || '/' || p.repo AS project, pr.number, pr.title, pr.author, pr.state, pr.reviewState, pr.linkedIssue, pr.points, pr.mergedAt, pr.url FROM pull_requests pr JOIN projects p ON p.id = pr.projectId ORDER BY pr.updatedAt DESC") },
	sync: { title: 'Sync state', data: () => sqlTable("SELECT s.key, p.owner || '/' || p.repo AS project, s.syncedAt, s.error FROM sync_state s LEFT JOIN projects p ON p.id = CAST(s.key AS INTEGER) ORDER BY s.error IS NULL, s.key") },
	...toolTables
};

export function health(): Stat[] {
	const ps = projects();
	const bad = (label: string, value: number): Stat => ({ label, value, tone: value ? 'bad' : undefined });
	return [
		bad('Projects without areas', ps.filter((p) => !p.areas.length).length),
		bad('Projects without mentors', ps.filter((p) => !p.mentors.length).length),
		bad('Unlabelled open issues', get<{ n: number }>("SELECT count(*) AS n FROM issues i JOIN projects p ON p.id = i.projectId AND p.status = 'approved' WHERE i.state = 'open' AND i.difficulty IS NULL")!.n),
		bad('Stuck claims', stuckClaims().length),
		bad('Idle claims', idleClaims().length),
		bad('PRs waiting on review', waitingPrs().length),
		bad('Merged PRs with 0 points', zeroPrs().length)
	];
}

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
			{ label: 'Open issues', value: n("issues WHERE state = 'open' AND projectId IN (SELECT id FROM projects WHERE status = 'approved')") },
			{ label: 'Claims waiting', value: n("claims WHERE status = 'pending'"), tone: 'bad' },
			{ label: 'Merged PRs', value: n("pull_requests WHERE state = 'merged'") },
			{ label: 'Sync errors', value: syncErrors, tone: syncErrors ? 'bad' : undefined },
			...health(),
			...toolStats()
		],
		queues: Object.entries(queues).map(([id, q]) => ({ id, ...q.build() })),
		forms: Object.entries(forms).map(([id, f]) => ({ id, ...f.form })),
		tables: Object.entries(tables).map(([id, t]) => ({ id, title: t.title }))
	};
}

export const table = (id: string) => tables[id]?.data() ?? null;

export async function queueAction(queue: string, action: string, id: number, fields: Record<string, string> = {}, actor = 'admin'): Promise<Result> {
	const fn = queues[queue]?.run[action];
	if (!fn) return { ok: false, message: 'Unknown action.' };
	if (!Number.isInteger(id) || id <= 0) return { ok: false, message: 'Missing id.' };
	const out = await tx(() => fn(id, fields, actor));
	if (typeof out === 'string') return { ok: false, message: out };
	if (out && typeof out === 'object' && 'ok' in out && out.ok === false) return { ok: false, message: String((out as { message?: string }).message ?? 'Failed.') };
	return { ok: true };
}

export const formAction = async (form: string, fields: Record<string, string>, actor = ''): Promise<Result> =>
	forms[form] ? forms[form].run(fields, actor) : { ok: false, message: 'Unknown form.' };
