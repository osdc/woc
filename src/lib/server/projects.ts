import { run } from './db.ts';

const SLUG = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i;
const LEVELS = new Set(['easy', 'medium', 'hard']);

export function addProject(slug: string, difficulty: string, tagline = '', stack = '') {
	const m = SLUG.exec(slug.trim());
	if (!m) return { ok: false as const, message: 'Use owner/repo or a github.com link.' };
	if (!LEVELS.has(difficulty)) return { ok: false as const, message: 'Difficulty must be easy, medium or hard.' };
	const [, owner, repo] = m;
	run(
		`INSERT INTO projects (owner, repo, tagline, stack, source, difficulty, status) VALUES (?, ?, ?, ?, ?, ?, 'approved')
		ON CONFLICT (owner, repo) DO UPDATE SET status = 'approved', difficulty = excluded.difficulty,
		tagline = coalesce(nullif(excluded.tagline, ''), tagline), stack = coalesce(nullif(excluded.stack, ''), stack)`,
		owner,
		repo,
		tagline,
		stack,
		owner.toLowerCase() === 'osdc' ? 'org' : 'community',
		difficulty
	);
	return { ok: true as const, owner, repo };
}

export const removeProject = (id: number) => run("UPDATE projects SET status = 'rejected' WHERE id = ?", id);
