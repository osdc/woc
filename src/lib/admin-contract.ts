export type Cell = string | number | null;
export type Tone = 'def' | 'red' | 'bad' | 'ok';
export type Person = { login: string; name?: string | null };
export type Detail = { label: string; value: string }[];
export type Item = { id: string; cells: Cell[]; person?: Person; link?: string; detail?: Detail; values?: Record<string, string> };
export type Action = { id: string; label: string; tone?: Tone; confirm?: string; fields?: Field[] };
export type Queue = { id: string; title: string; empty: string; detailLabel?: string; columns: string[]; actions: Action[]; items: Item[] };
export type Field = { name: string; label: string; options?: string[]; value?: string; required?: boolean; placeholder?: string; long?: boolean };
export type Form = { id: string; title: string; submit: string; fields: Field[] };
export type Stat = { label: string; value: number; tone?: Tone };
export type Manifest = { name: string; url: string; stats: Stat[]; queues: Queue[]; forms: Form[]; tables: { id: string; title: string }[] };
export type TableData = { columns: string[]; rows: Cell[][] };
export type Result = { ok: true; message?: string } | { ok: false; message: string };

export const SIG_WINDOW_MS = 60000;
export const signPayload = (ts: string, method: string, path: string, actor: string, body: string) =>
	[ts, method.toUpperCase(), path, actor.toLowerCase(), body].join('\n');
