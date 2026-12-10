import type { Difficulty } from '#lib/types.ts';
import type { Season } from '#lib/season.ts';

export const DIFF: Record<Difficulty, { label: string; pts: number; n: number }> = {
	easy: { label: 'Easy', pts: 10, n: 1 },
	medium: { label: 'Medium', pts: 25, n: 2 },
	hard: { label: 'Hard', pts: 50, n: 3 }
};

const PAL = ['#3465a4', '#75507b', '#4e9a06', '#ce5c00', '#8f5902', '#cc0000', '#204a87', '#5c3566'];
const LANG: Record<string, string> = { Go: '#729fcf', Rust: '#ce5c00', Elixir: '#75507b', JavaScript: '#c4a000', TypeScript: '#204a87', Python: '#3465a4', Markdown: '#888a85', Svelte: '#f57900' };
const sum = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);

export const ptsText = (r?: { points: Record<Difficulty, number> } | null) =>
	`easy ${r?.points.easy ?? DIFF.easy.pts}, medium ${r?.points.medium ?? DIFF.medium.pts}, hard ${r?.points.hard ?? DIFF.hard.pts}`;
export const hue = (s: string) => PAL[sum(s) % PAL.length];
export const langColor = (l: string) => LANG[l.split(/[\s·/]/)[0]] ?? hue(l);
export const initials = (login: string) => {
	const p = login.replace('@', '').split(/[-_.]/).filter(Boolean);
	return ((p[0]?.[0] ?? '?') + (p[1]?.[0] ?? p[0]?.[1] ?? '')).toUpperCase();
};

const DAY = 864e5;
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const ago = (d: string) => {
	const m = Math.round((Date.now() - +new Date(d)) / 6e4);
	return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`;
};
export const daysUntil = (d: string | Date) => Math.ceil((+new Date(d) - Date.now()) / DAY);

export type TimelineEntry = { date: string; label: string; days: number };
const STEPS: [keyof Omit<Season, 'name'>, string][] = [
	['applyOpens', 'Applications open'],
	['applyCloses', 'Applications close'],
	['codingStarts', 'Coding starts'],
	['codingEnds', 'Coding ends, results announced']
];
export const timeline = (s?: Season | null): TimelineEntry[] => (s ? STEPS.map(([k, label]) => ({ date: s[k], label, days: daysUntil(s[k]) })) : []);
