import type { Difficulty, Issue, Project } from '../types.ts';
import { get } from './db.ts';
import { issues, projects } from './queries.ts';

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];
const NAME: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

export type Profile = { languages: string[]; areas: string[]; liked: string[]; git: number; priorWork: boolean; levelUp: boolean };
export type Match = { project: Project; score: number; reasons: string[] };
export type Picks = { level: Difficulty; target: Difficulty; projects: Match[]; issues: (Issue & { project: string })[] };

export function levelOf(p: Pick<Profile, 'git' | 'priorWork' | 'levelUp'>) {
	const base = p.git >= 5 ? 2 : p.git >= 3 && p.priorWork ? 1 : 0;
	return { level: LEVELS[base], target: LEVELS[Math.min(2, base + (p.levelUp ? 1 : 0))] };
}

export function profileOf(userId: number): Profile | null {
	const row = get<{ answers: string }>("SELECT answers FROM form_submissions WHERE userId = ? AND form = 'contributor' ORDER BY id DESC", userId);
	if (!row) return null;
	const a = JSON.parse(row.answers);
	return {
		languages: arr(a.languages).filter((l) => l !== 'None yet'),
		areas: arr(a.areas),
		liked: arr(a.projects),
		git: Number(a.git) || 1,
		priorWork: !!String(a.priorWork ?? '').trim(),
		levelUp: String(a.goal ?? '').startsWith('Level up')
	};
}

const openFor = (projectId: number, target: Difficulty, fallback: Difficulty) =>
	issues("projectId = ? AND state = 'open' AND claimedBy IS NULL AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.issueId = issues.id AND c.status = 'pending')", projectId)
		.filter((i) => (i.difficulty ?? fallback) === target);

export function score(p: Project, me: Profile, target: Difficulty, level: Difficulty, open: number, anyOpen: boolean): Match {
	const reasons: string[] = [];
	let s = 0;
	const tokens = new Set([p.language, ...p.stack.split(/[,\s]+/)].map((t) => t.toLowerCase()).filter(Boolean));
	const lang = me.languages.find((l) => tokens.has(l.toLowerCase()));
	if (lang) (s += 4), reasons.push(`You know ${lang}`);
	const shared = p.areas.filter((a) => me.areas.includes(a));
	s += Math.min(6, shared.length * 3);
	reasons.push(...shared.slice(0, 2).map((a) => `You want ${a}`));
	const gap = LEVELS.indexOf(p.difficulty) - LEVELS.indexOf(target);
	s += gap === 0 ? 3 : Math.abs(gap) === 1 ? 1 : -2;
	if (gap === 0) reasons.push(`${NAME[p.difficulty]}, ${target === level ? 'your level' : 'one step up'}`);
	else if (Math.abs(gap) === 1) reasons.push(`${NAME[p.difficulty]}, ${gap > 0 ? 'a stretch' : 'a warm-up'}`);
	if (me.liked.includes(`${p.owner}/${p.repo}`)) (s += 2), reasons.push('You picked it');
	if (open) (s += 1), reasons.push(`${open} open ${target} ${open === 1 ? 'issue' : 'issues'}`);
	if (!anyOpen) s -= 3;
	if (p.mentors.length) s += 1;
	return { project: p, score: s, reasons };
}

export function recommend(userId: number, limit = 3): Picks | null {
	const me = profileOf(userId);
	if (!me) return null;
	const { level, target } = levelOf(me);
	const ranked = projects()
		.map((p) => {
			const open = openFor(p.id, target, p.difficulty);
			return { ...score(p, me, target, level, open.length, p.openIssues > 0), open };
		})
		.sort((a, b) => b.score - a.score || b.project.stars - a.project.stars)
		.slice(0, limit);
	return {
		level,
		target,
		projects: ranked.map(({ open, ...r }) => r),
		issues: ranked.flatMap((r) => r.open.map((i) => ({ ...i, project: `${r.project.owner}/${r.project.repo}` }))).slice(0, 5)
	};
}
