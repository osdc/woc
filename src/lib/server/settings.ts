import type { Difficulty } from '../types.ts';
import { all, run, tx } from './db.ts';
import { MAX_ACTIVE_CLAIMS, POINTS } from './rules.ts';

export type Rules = { points: Record<Difficulty, number>; maxClaims: number };

export function rulesNow(): Rules {
	const s = new Map(all<{ key: string; value: string }>('SELECT key, value FROM settings').map((r) => [r.key, Number(r.value)]));
	const n = (k: string, d: number) => (Number.isFinite(s.get(k)) ? s.get(k)! : d);
	return { points: { easy: n('points.easy', POINTS.easy), medium: n('points.medium', POINTS.medium), hard: n('points.hard', POINTS.hard) }, maxClaims: n('claims.max', MAX_ACTIVE_CLAIMS) };
}

export const saveRules = (r: Rules) =>
	tx(() => {
		const set = (k: string, v: number) => run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', k, String(v));
		for (const [d, v] of Object.entries(r.points)) set(`points.${d}`, v);
		set('claims.max', r.maxClaims);
	});
