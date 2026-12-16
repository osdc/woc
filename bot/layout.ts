export type Kind = 'role' | 'category' | 'channel';
export type Target = 'everyone' | 'bot' | string;
export type Access = [Target, string[], string[]][];
export type Spec = { kind: Kind; key: string; name: string; type?: 'text' | 'forum'; parent?: string; access?: Access; onlyIfExists?: boolean };
export type Seen = { name: string; parent?: string; perms?: string };
export type Action = { op: 'create'; spec: Spec } | { op: 'update'; spec: Spec; changes: ('name' | 'parent' | 'perms')[] };
export type ProjectRef = { owner: string; repo: string };

const V = 'ViewChannel';
const S = 'SendMessages';
const M = 'ManageMessages';
const BOT: Access[number] = ['bot', [V, S, M], []];
const MENTOR = 'role:mentor';

export const slugOf = (p: ProjectRef) => `${p.owner}/${p.repo}`.toLowerCase();
export const chan = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90) || 'project';

const hidden = (...a: Access): Access => [['everyone', [], [V]], BOT, ...a];
const projectAccess = (slug: string, readOnly = false): Access =>
	hidden([`role:proj:${slug}`, [V], readOnly ? [S] : []], [MENTOR, [V], readOnly ? [S] : []], [`role:mentor:${slug}`, [V, M], []]);

export const LAYOUT = {
	roles: [
		{ key: 'mentor', name: 'WoC Mentor' },
		{ key: 'contributor', name: 'WoC Contributor' }
	],
	category: { key: 'woc', name: 'Winter of Code' },
	channels: [
		{ key: 'announcements', access: [['everyone', [], [S]], [MENTOR, [S], []], BOT] as Access },
		{ key: 'general', access: [BOT] as Access },
		{ key: 'find-a-project', access: [['everyone', [], [S]], BOT] as Access },
		{ key: 'leaderboard', access: [['everyone', [], [S]], BOT] as Access },
		{ key: 'mentors', access: hidden([MENTOR, [V], []]) }
	],
	archived: { key: 'archived', name: 'Archived' },
	project: ['chat', 'help', 'feed'] as const
};

export function desired(projects: ProjectRef[], knownSlugs: string[]): Spec[] {
	const live = new Map(projects.map((p) => [slugOf(p), p.repo]));
	const repoCount = new Map<string, number>();
	projects.forEach((p) => repoCount.set(p.repo.toLowerCase(), (repoCount.get(p.repo.toLowerCase()) ?? 0) + 1));
	const label = (slug: string) => {
		const repo = live.get(slug) ?? slug.split('/')[1];
		return (repoCount.get(repo.toLowerCase()) ?? 0) > 1 ? slug.replace('/', '-') : repo;
	};
	const specs: Spec[] = [
		...LAYOUT.roles.map((r) => ({ kind: 'role' as const, key: r.key, name: r.name })),
		{ kind: 'category', key: LAYOUT.category.key, name: LAYOUT.category.name, access: [BOT] },
		...LAYOUT.channels.map((c) => ({ kind: 'channel' as const, key: c.key, name: c.key, type: 'text' as const, parent: LAYOUT.category.key, access: c.access })),
		{ kind: 'category', key: LAYOUT.archived.key, name: LAYOUT.archived.name, access: hidden() }
	];
	for (const slug of new Set([...live.keys(), ...knownSlugs])) {
		const on = live.has(slug);
		const name = label(slug);
		const cat = `proj:${slug}`;
		if (on) specs.push({ kind: 'role', key: `proj:${slug}`, name }, { kind: 'role', key: `mentor:${slug}`, name: `${name} mentor` });
		specs.push({ kind: 'category', key: cat, name, access: on ? projectAccess(slug) : hidden(), onlyIfExists: !on });
		for (const c of LAYOUT.project)
			specs.push({
				kind: 'channel',
				key: `${slug}:${c}`,
				name: chan(`${name}-${c}`),
				type: c === 'help' ? 'forum' : 'text',
				parent: on ? cat : LAYOUT.archived.key,
				access: on ? projectAccess(slug, c === 'feed') : hidden(),
				onlyIfExists: !on
			});
	}
	return specs;
}

export const sig = (a: Access = []) =>
	a
		.filter(([, allow, deny]) => allow.length || deny.length)
		.map(([t, allow, deny]) => `${t}:+${[...allow].sort().join(',')}-${[...deny].sort().join(',')}`)
		.sort()
		.join(';');

export const id = (s: Pick<Spec, 'kind' | 'key'>) => `${s.kind}:${s.key}`;

export function plan(specs: Spec[], seen: Map<string, Seen>): Action[] {
	const order: Record<Kind, number> = { role: 0, category: 1, channel: 2 };
	const out: Action[] = [];
	for (const spec of [...specs].sort((a, b) => order[a.kind] - order[b.kind])) {
		const s = seen.get(id(spec));
		if (!s) {
			if (!spec.onlyIfExists) out.push({ op: 'create', spec });
			continue;
		}
		const changes = (['name', 'parent', 'perms'] as const).filter((c) =>
			c === 'name' ? s.name !== spec.name : c === 'parent' ? spec.kind === 'channel' && s.parent !== spec.parent : spec.kind !== 'role' && s.perms !== sig(spec.access)
		);
		if (changes.length) out.push({ op: 'update', spec, changes });
	}
	return out;
}

export function fitMessage(head: string, lines: string[], more: (left: number) => string, max = 2000) {
	let text = head;
	for (let i = 0; i < lines.length; i++) {
		const tail = i + 1 < lines.length ? more(lines.length - i - 1) : '';
		if (`${text}\n${lines[i]}\n${tail}`.length > max) return `${text}\n${more(lines.length - i)}`;
		text += `\n${lines[i]}`;
	}
	return text;
}
