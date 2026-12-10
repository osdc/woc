import type { Cell, Form, Queue, Result, Stat, TableData } from '../admin-contract.ts';
import { db, get, run } from './db.ts';

export type QueueDef = { build: () => Omit<Queue, 'id'>; run: Record<string, (id: number, f: Record<string, string>, actor: string) => unknown> };
export type FormDef = { form: Omit<Form, 'id'>; run: (f: Record<string, string>, actor: string) => Result | Promise<Result> };
export type TableDef = { title: string; data: () => TableData };

export const sqlTable = (sql: string): TableData => {
	const s = db.prepare(sql);
	const columns = s.columns().map((c) => c.name);
	return { columns, rows: (s.all() as Record<string, Cell>[]).map((r) => columns.map((c) => r[c])) };
};

const fail = (message: string): Result => ({ ok: false, message });
export const userOf = (login: string) =>
	get<{ id: number; login: string; name: string | null }>('SELECT id, login, name FROM users WHERE login = ? COLLATE NOCASE', login.replace(/^@/, '').trim());

export const toolStats = (): Stat[] => [];

export const toolQueues: Record<string, QueueDef> = {};

export const toolForms: Record<string, FormDef> = {
	adjust: {
		form: {
			title: 'Adjust points',
			submit: 'Apply',
			fields: [
				{ name: 'login', label: 'GitHub username', required: true },
				{ name: 'points', label: 'Points, negative to deduct', required: true },
				{ name: 'reason', label: 'Reason', required: true, long: true }
			]
		},
		run: (f, actor) => {
			const u = userOf(f.login ?? '');
			if (!u) return fail('No account with that GitHub username.');
			const pts = Number(f.points);
			if (!Number.isInteger(pts) || !pts || Math.abs(pts) > 1000) return fail('Points: a whole number from -1000 to 1000, not 0.');
			if (!f.reason) return fail('Give a reason.');
			run('INSERT INTO point_adjustments (login, points, reason, actor) VALUES (?, ?, ?, ?)', u.login, pts, f.reason.slice(0, 500), actor);
			return { ok: true, message: `${pts > 0 ? '+' : ''}${pts} points for @${u.login}.` };
		}
	}
};

export const toolTables: Record<string, TableDef> = {
	adjustments: { title: 'Point adjustments', data: () => sqlTable('SELECT login, points, reason, actor, createdAt FROM point_adjustments ORDER BY id DESC') }
};
