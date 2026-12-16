import { emailOf, send } from './mail.ts';
import type { FormSchema, User } from '../types.ts';
import contributor from '../forms/contributor.json' with { type: 'json' };
import mentor from '../forms/mentor.json' with { type: 'json' };
import project from '../forms/project.json' with { type: 'json' };
import { all, get, run, tx } from './db.ts';
import { questionError, validateAnswers } from './rules.ts';

export const schemas = { contributor, mentor, project } as Record<FormSchema['id'], FormSchema>;
export const formIds = Object.keys(schemas) as FormSchema['id'][];
export const isFormId = (id: string): id is FormSchema['id'] => id in schemas;

const liveSlugs = () => all<{ slug: string }>("SELECT owner || '/' || repo AS slug FROM projects WHERE status = 'approved' ORDER BY source = 'org' DESC, stars DESC, id").map((r) => r.slug);

export const schemaOf = (form: FormSchema['id']): FormSchema =>
	form === 'contributor'
		? { ...schemas[form], questions: schemas[form].questions.map((q) => (q.id === 'projects' ? { ...q, options: [...liveSlugs(), ...(q.options ?? [])] } : q)) }
		: schemas[form];

type Answers = Record<string, unknown>;

export const draftOf = (userId: number, form: string): Answers =>
	JSON.parse(get<{ answers: string }>('SELECT answers FROM form_drafts WHERE userId = ? AND form = ?', userId, form)?.answers ?? '{}');

export const hasSubmitted = (userId: number, form: string) =>
	!!get('SELECT 1 FROM form_submissions WHERE userId = ? AND form = ?', userId, form);

export function saveDraft(userId: number, form: FormSchema['id'], questionId: string, value: unknown): string | null {
	const q = schemaOf(form).questions.find((q) => q.id === questionId);
	if (!q) return 'Unknown question.';
	if (JSON.stringify(value ?? null).length > 8000) return 'Answer too long.';
	const err = questionError({ ...q, required: false }, value);
	if (err && !(typeof value === 'string' && ['url', 'email'].includes(q.type))) return err;
	run(
		`INSERT INTO form_drafts (userId, form, answers) VALUES (?, ?, json_object(?, json(?)))
		ON CONFLICT (userId, form) DO UPDATE SET answers = json_set(answers, '$.' || json_quote(?), json(?)),
		updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ')`,
		userId,
		form,
		questionId,
		JSON.stringify(value ?? null),
		questionId,
		JSON.stringify(value ?? null)
	);
	return null;
}

const REPO_RE = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i;
const ISSUE_RE = /https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)(?:[/?#][^\s]*)?/gi;
const SLUG_RE = /\b([\w.-]+)\/([\w.-]+)\b/g;
const list = (v: unknown) => (Array.isArray(v) ? v : []).map((a) => String(a).replace(/,/g, ' ').trim()).filter(Boolean);
const logins = (s: unknown) => String(s ?? '').split(/[\s,]+/).map((l) => l.replace(/^@/, '')).filter((l) => /^[\w-]{1,39}$/.test(l));
const starterIssueNumbers = (value: unknown, owner: string, repo: string) =>
	[...String(value ?? '').matchAll(ISSUE_RE)]
		.filter(([, issueOwner, issueRepo]) => issueOwner.toLowerCase() === owner.toLowerCase() && issueRepo.toLowerCase() === repo.toLowerCase())
		.map(([, , , number]) => Number(number))
		.filter((number) => Number.isSafeInteger(number) && number > 0)
		.filter((number, i, numbers) => numbers.indexOf(number) === i);

export function submitForm(user: User, form: FormSchema['id'], posted: Record<string, unknown> = {}): { errors: Record<string, string> } | { ok: true } {
	const ids = new Set(schemas[form].questions.map((q) => q.id));
	const answers = { ...draftOf(user.id, form), ...Object.fromEntries(Object.entries(posted).filter(([k]) => ids.has(k))) };
	const errors = validateAnswers(schemaOf(form), answers);
	if (form === 'project' && !errors.repoUrl) {
		const m = REPO_RE.exec(String(answers.repoUrl));
		if (!m) errors.repoUrl = 'Use a github.com/owner/repo link.';
		else if (get("SELECT 1 FROM projects WHERE owner = ? AND repo = ? AND status != 'rejected'", m[1], m[2])) errors.repoUrl = 'This repository is already listed or proposed.';
	}
	if (Object.keys(errors).length) return { errors };
	tx(() => {
		if (form !== 'project') run('DELETE FROM form_submissions WHERE userId = ? AND form = ?', user.id, form);
		run('INSERT INTO form_submissions (userId, form, answers) VALUES (?, ?, ?)', user.id, form, JSON.stringify(answers));
		if (form === 'mentor' && user.mentorStatus !== 'approved') run("UPDATE users SET mentorStatus = 'pending' WHERE id = ?", user.id);
		if (form === 'project') {
			const [, owner, repo] = REPO_RE.exec(String(answers.repoUrl))!;
			const id = get<{ id: number }>(
				`INSERT INTO projects (owner, repo, tagline, description, language, stack, areas, source, difficulty, setup, status, proposedBy)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'proposed', ?)
				ON CONFLICT (owner, repo) DO UPDATE SET tagline = excluded.tagline, description = excluded.description, language = excluded.language,
				stack = excluded.stack, areas = excluded.areas, difficulty = excluded.difficulty, setup = excluded.setup, status = 'proposed', proposedBy = excluded.proposedBy
				RETURNING id`,
				owner,
				repo,
				String(answers.tagline),
				String(answers.pitch),
				String(answers.language),
				String(answers.stack),
				list(answers.areas).join(','),
				owner.toLowerCase() === 'osdc' ? 'org' : 'community',
				String(answers.difficulty),
				String(answers.setup),
				user.id
			)!.id;
			for (const login of new Set([user.login, ...logins(answers.mentors)]))
				run('INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)', id, login);
			const now = new Date().toISOString();
			for (const number of starterIssueNumbers(answers.starterIssues, owner, repo))
				run(
					`INSERT INTO issues (projectId, number, title, url, state, difficulty, labels, author, createdAt, updatedAt, curated)
					VALUES (?, ?, ?, ?, 'open', NULL, '[]', ?, ?, ?, 1)
					ON CONFLICT (projectId, number) DO UPDATE SET curated = 1`,
					id,
					number,
					`Issue #${number}`,
					`https://github.com/${owner}/${repo}/issues/${number}`,
					user.login,
					now,
					now
				);
			run('DELETE FROM form_drafts WHERE userId = ? AND form = ?', user.id, form);
		}
	});
	const name = user.name?.split(' ')[0] || user.login,
		to = typeof answers.email === 'string' ? answers.email : emailOf(user.id);
	if (form === 'contributor') send(to, 'contributorWelcome', { name });
	else if (form === 'mentor') send(to, 'mentorReceived', { name });
	else send(to, 'projectReceived', { name, repo: REPO_RE.exec(String(answers.repoUrl))!.slice(1, 3).join('/') });
	return { ok: true };
}

export function linkMentorToProjects(userId: number) {
	const sub = get<{ answers: string; login: string }>(
		`SELECT s.answers, u.login FROM form_submissions s JOIN users u ON u.id = s.userId
		WHERE s.userId = ? AND s.form = 'mentor' ORDER BY s.id DESC`,
		userId
	);
	if (!sub) return;
	for (const [, owner, repo] of String(JSON.parse(sub.answers).projects ?? '').matchAll(SLUG_RE))
		run(
			'INSERT OR IGNORE INTO project_mentors (projectId, login) SELECT id, ? FROM projects WHERE owner = ? AND repo = ?',
			sub.login,
			owner,
			repo
		);
}
