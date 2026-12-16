import type { Difficulty, FormSchema, Question } from '../types.ts';

export const POINTS: Record<Difficulty, number> = { easy: 10, medium: 25, hard: 50 };
export const MAX_ACTIVE_CLAIMS = 2;

const LABELS: [RegExp, Difficulty][] = [
	[/\bhard\b|\badvanced\b/, 'hard'],
	[/\bmedium\b|\bintermediate\b/, 'medium'],
	[/\beasy\b|\bbeginner\b|good[ -]first[ -]issue/, 'easy']
];

export function difficultyFromLabels(labels: string[]): Difficulty | null {
	const text = labels.map((l) => l.toLowerCase().replace(/[_:]/g, ' ')).join('\n');
	return LABELS.find(([re]) => re.test(text))?.[1] ?? null;
}

export function linkedIssueNumber(body: string | null | undefined, title = ''): number | null {
	const m = /\b(?:fix(?:e[sd])?|close[sd]?|resolve[sd]?)\b:?\s+#(\d+)\b/i.exec(`${title}\n${body ?? ''}`);
	return m ? Number(m[1]) : null;
}

export const MERGE_GRACE_DAYS = 3;
type Window = { codingStarts: string; codingEnds: string };
export const scoringClosesAt = (w: Window) => new Date(Date.parse(w.codingEnds) + MERGE_GRACE_DAYS * 86400000).toISOString();

export function inWindow(pr: { mergedAt: string; createdAt?: string }, w: Window) {
	const t = Date.parse(pr.mergedAt), end = Date.parse(w.codingEnds);
	if (t < Date.parse(w.codingStarts)) return false;
	return t <= end || (!!pr.createdAt && Date.parse(pr.createdAt) <= end && t <= Date.parse(scoringClosesAt(w)));
}

export function pointsFor(
	pr: { state: string; mergedAt: string | null; linkedIssue: number | null; createdAt?: string },
	issueDifficulty: Difficulty | null | undefined,
	window: { codingStarts: string; codingEnds: string },
	points: Record<Difficulty, number> = POINTS
): number {
	if (pr.state !== 'merged' || !pr.mergedAt || pr.linkedIssue == null || issueDifficulty === undefined) return 0;
	if (!inWindow({ mergedAt: pr.mergedAt, createdAt: pr.createdAt }, window)) return 0;
	return points[issueDifficulty ?? 'easy'];
}

export function scorePrs(
	prs: { id: number; author: string; state: string; mergedAt: string | null; linkedIssue: number | null; createdAt?: string }[],
	issues: Map<number, { difficulty: Difficulty | null; owners: Set<string> }>,
	window: { codingStarts: string; codingEnds: string },
	points: Record<Difficulty, number> = POINTS
): Map<number, number> {
	const out = new Map<number, number>(),
		taken = new Set<number>();
	for (const pr of [...prs].sort((a, b) => (a.mergedAt ?? '~').localeCompare(b.mergedAt ?? '~'))) {
		const issue = pr.linkedIssue == null ? undefined : issues.get(pr.linkedIssue);
		const ok = issue && !taken.has(pr.linkedIssue!) && issue.owners.has(pr.author.toLowerCase());
		const pts = ok ? pointsFor(pr, issue.difficulty, window, points) : 0;
		if (pts) taken.add(pr.linkedIssue!);
		out.set(pr.id, pts);
	}
	return out;
}

export function claimBlocker(c: {
	blocked?: boolean;
	applied: boolean;
	issueOpen: boolean;
	claimedBy: string | null;
	githubAssignees?: string[];
	alreadyClaimed: boolean;
	activeClaims: number;
	max?: number;
}): string | null {
	if (c.blocked) return 'Your account is blocked from Winter of Code. Mail info@osdc.dev if you think this is a mistake.';
	if (!c.applied) return 'Submit the contributor application before claiming issues.';
	if (!c.issueOpen) return 'This issue is closed.';
	if (c.claimedBy) return `This issue is already assigned to @${c.claimedBy}.`;
	if (c.githubAssignees?.length) return `This issue is already assigned on GitHub to ${c.githubAssignees.map((login) => `@${login}`).join(', ')}.`;
	if (c.alreadyClaimed) return 'You already have a claim on this issue.';
	const max = c.max ?? MAX_ACTIVE_CLAIMS;
	if (c.activeClaims >= max) return `You can hold at most ${max} active claims. Finish or release one first.`;
	return null;
}

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

export function questionError(q: Question, v: unknown): string | null {
	if (empty(v)) return q.required ? 'This question is required.' : null;
	switch (q.type) {
		case 'short':
		case 'long': {
			const max = q.max ?? (q.type === 'short' ? 200 : 4000);
			if (typeof v !== 'string') return 'Expected text.';
			return v.length > max ? `Keep it under ${max} characters.` : null;
		}
		case 'url':
			return typeof v === 'string' && URL_RE.test(v.trim()) ? null : 'Enter a full http(s) link.';
		case 'email':
			return typeof v === 'string' && EMAIL_RE.test(v.trim()) ? null : 'Enter a valid email address.';
		case 'choice':
			return typeof v === 'string' && ((q.options ?? []).includes(v) || (q.other && v.length <= 80)) ? null : 'Pick one of the options.';
		case 'multi': {
			const extra = Array.isArray(v) ? v.filter((x) => !(q.options ?? []).includes(x)) : [];
			if (!Array.isArray(v) || (extra.length && !(q.other && extra.length === 1 && typeof extra[0] === 'string' && extra[0].length <= 80))) return 'Pick from the options.';
			return q.max && v.length > q.max ? `Pick at most ${q.max}.` : null;
		}
		case 'scale': {
			const n = Number(v);
			return Number.isInteger(n) && n >= 1 && n <= (q.max ?? 5) ? null : `Pick a number from 1 to ${q.max ?? 5}.`;
		}
	}
}

export function validateAnswers(schema: FormSchema, answers: Record<string, unknown>): Record<string, string> {
	const errors: Record<string, string> = {};
	for (const q of schema.questions) {
		const err = questionError(q, answers[q.id]);
		if (err) errors[q.id] = err;
	}
	return errors;
}
