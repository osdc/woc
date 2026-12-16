import {
	ActionRowBuilder,
	ChannelType,
	Client,
	Events,
	GatewayIntentBits,
	GuildMember,
	MessageFlags,
	OverwriteType,
	PermissionFlagsBits,
	SlashCommandBuilder,
	StringSelectMenuBuilder,
	type Guild,
	type MessageCreateOptions,
	type TextChannel
} from 'discord.js';
import { desired, fitMessage, plan, sig, slugOf, type Seen } from './layout.ts';

const { DISCORD_TOKEN: token, DISCORD_GUILD_ID: guildId } = process.env;
if (!token || !guildId) {
	console.log('[bot] DISCORD_TOKEN or DISCORD_GUILD_ID is not set, not starting');
	process.exit(0);
}
process.env.WOC_SKIP_MIGRATIONS ||= '1';

const { all, get, run } = await import('../src/lib/server/db.ts');
const { env } = await import('../src/lib/server/env.ts');
const { projects } = await import('../src/lib/server/queries.ts');
const { signLink } = await import('../src/lib/server/discord-link.ts');
const { feedEvents, leaderboardText, linkedUsers, projectEvent, wantedRoles } = await import('./data.ts');

const ids = () => new Map(all<{ kind: string; key: string; discordId: string }>('SELECT kind, key, discordId FROM discord_objects').map((r) => [`${r.kind}:${r.key}`, r.discordId]));
const save = (kind: string, key: string, discordId: string) =>
	run('INSERT INTO discord_objects (kind, key, discordId) VALUES (?, ?, ?) ON CONFLICT (kind, key) DO UPDATE SET discordId = excluded.discordId', kind, key, discordId);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
let lock: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>) => (lock = lock.then(fn, fn)) as Promise<T>;

const sync = (g: Guild) =>
	serial(async () => {
		await Promise.all([g.roles.fetch(), g.channels.fetch()]);
		const map = ids();
		const rev = new Map([...map].map(([k, v]) => [v, k]));
		const me = client.user!.id;
		const tkey = (id: string) => (id === g.id ? 'everyone' : id === me ? 'bot' : (rev.get(id) ?? `id:${id}`));
		const seen = new Map<string, Seen>();
		for (const [k, did] of map) {
			if (k.startsWith('role:')) {
				const r = g.roles.cache.get(did);
				if (r) seen.set(k, { name: r.name });
			} else if (k.startsWith('category:') || k.startsWith('channel:')) {
				const c = g.channels.cache.get(did);
				if (c && 'permissionOverwrites' in c)
					seen.set(k, {
						name: c.name,
						parent: c.parentId ? rev.get(c.parentId)?.replace(/^category:/, '') : undefined,
						perms: sig(c.permissionOverwrites.cache.map((o) => [tkey(o.id), o.allow.toArray(), o.deny.toArray()]))
					});
			}
		}
		const known = [...map.keys()].filter((k) => k.startsWith('category:proj:')).map((k) => k.slice(14));
		const actions = plan(desired(projects(), known), seen);
		for (const a of actions) {
			const s = a.spec;
			const key = `${s.kind}:${s.key}`;
			const overwrites = (s.access ?? [])
				.map(([t, allow, deny]) => ({ id: t === 'everyone' ? g.id : t === 'bot' ? me : map.get(t)!, allow, deny, type: t === 'bot' ? OverwriteType.Member : OverwriteType.Role }))
				.filter((o) => o.id && (o.allow.length || o.deny.length)) as never[];
			const parent = s.parent ? map.get(`category:${s.parent}`) : undefined;
			if (s.kind === 'role') {
				if (a.op === 'create') save('role', s.key, (await g.roles.create({ name: s.name, mentionable: false })).id);
				else await g.roles.cache.get(map.get(key)!)!.setName(s.name);
			} else if (a.op === 'create') {
				const forum = s.type === 'forum';
				const c = await g.channels.create({
					name: s.name,
					type: s.kind === 'category' ? ChannelType.GuildCategory : forum ? ChannelType.GuildForum : ChannelType.GuildText,
					parent,
					permissionOverwrites: overwrites,
					...(forum && { availableTags: ['easy', 'medium', 'hard'].map((name) => ({ name })) })
				});
				save(s.kind, s.key, c.id);
			} else {
				const c = g.channels.cache.get(map.get(key)!)!;
				if ('edit' in c)
					await c.edit({
						...(a.changes.includes('name') && { name: s.name }),
						...(a.changes.includes('parent') && { parent }),
						...((a.changes.includes('perms') || a.changes.includes('parent')) && { permissionOverwrites: overwrites })
					} as never);
			}
			map.set(key, ids().get(key)!);
		}
		return actions.length;
	});

const channel = (g: Guild, key: string) => {
	const id = ids().get(`channel:${key}`);
	return (id && (g.channels.cache.get(id) as TextChannel | undefined)) || null;
};

async function pinned(g: Guild, key: string, chKey: string, body: MessageCreateOptions) {
	const ch = channel(g, chKey);
	if (!ch) return;
	const mid = ids().get(`message:${key}`);
	const m = mid ? await ch.messages.fetch(mid).catch(() => null) : null;
	if (m) await m.edit(body as never);
	else save('message', key, (await ch.send(body)).id);
}

const renderProjects = (g: Guild) => {
	const listed = projects();
	const list = listed.slice(0, 25);
	const menu = new StringSelectMenuBuilder()
		.setCustomId('join')
		.setPlaceholder('Pick projects to join')
		.setMinValues(1)
		.setMaxValues(Math.max(1, list.length))
		.addOptions(list.map((p) => ({ label: `${p.owner}/${p.repo}`.slice(0, 100), value: slugOf(p), description: (p.tagline || p.language || p.difficulty).slice(0, 100) })));
	return pinned(g, 'projects', 'find-a-project', {
		content: list.length
			? fitMessage(
					'Winter of Code projects. Pick one or more below to see their channels, or use /join.\n',
					listed.map((p) => `${p.owner}/${p.repo}: ${p.tagline || p.language} (${p.difficulty})`),
					(n) => `…and ${n} more at ${env.origin}/projects`
				)
			: 'No projects are listed yet.',
		components: list.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)] : [],
		allowedMentions: { parse: [] }
	});
};

async function feed(g: Guild) {
	const since = get<{ syncedAt: string }>("SELECT syncedAt FROM sync_state WHERE key = 'discord:feed'")?.syncedAt;
	if (!since) {
		run("INSERT INTO sync_state (key, syncedAt) VALUES ('discord:feed', strftime('%Y-%m-%dT%H:%M:%fZ'))");
		projects().forEach((p) => save('feed', `project:${p.id}`, '0'));
		return;
	}
	const posted = new Set(all<{ key: string }>("SELECT key FROM discord_objects WHERE kind = 'feed'").map((r) => r.key));
	const fresh = projects().filter((p) => !posted.has(`project:${p.id}`));
	if (fresh.length) await sync(g).then(() => renderProjects(g));
	for (const e of [...fresh.map(projectEvent), ...feedEvents(since)].filter((e) => !posted.has(e.key))) {
		const ch = channel(g, e.channel === 'announcements' ? 'announcements' : `${e.slug}:feed`);
		if (ch) save('feed', e.key, (await ch.send({ content: e.text, allowedMentions: { parse: [] } })).id);
	}
}

async function reconcile(g: Guild) {
	const map = ids();
	const managed = new Set([...map].filter(([k]) => k === 'role:mentor' || k === 'role:contributor' || k.startsWith('role:mentor:')).map(([, v]) => v));
	for (const u of linkedUsers()) {
		const m = await g.members.fetch(u.discordId).catch(() => null);
		if (!m) continue;
		const want = new Set(wantedRoles(u).map((k) => map.get(k)).filter(Boolean) as string[]);
		const add = [...want].filter((r) => !m.roles.cache.has(r));
		const remove = [...managed].filter((r) => !want.has(r) && m.roles.cache.has(r));
		if (add.length) await m.roles.add(add);
		if (remove.length) await m.roles.remove(remove);
	}
}

async function toggle(member: GuildMember, slugs: string[], on: boolean) {
	const map = ids();
	const roles = slugs.map((s) => map.get(`role:proj:${s}`)).filter(Boolean) as string[];
	if (!roles.length) return 'That project is not on Winter of Code. Pick one from the list.';
	await (on ? member.roles.add(roles) : member.roles.remove(roles));
	return on ? `Joined ${slugs.join(', ')}. The channels are in the sidebar.` : `Left ${slugs.join(', ')}.`;
}

const project = (b: SlashCommandBuilder, verb: string) =>
	b.setName(verb).setDescription(`${verb[0].toUpperCase()}${verb.slice(1)} a project's channels`).addStringOption((o) => o.setName('project').setDescription('owner/repo').setRequired(true).setAutocomplete(true));

const commands = [
	new SlashCommandBuilder().setName('sync').setDescription('Create or fix Winter of Code channels and roles').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
	project(new SlashCommandBuilder(), 'join'),
	project(new SlashCommandBuilder(), 'leave'),
	new SlashCommandBuilder().setName('link').setDescription('Link this Discord account to your Winter of Code account')
];

client.on(Events.InteractionCreate, async (i) => {
	try {
		if (i.isAutocomplete()) {
			const q = String(i.options.getFocused()).toLowerCase();
			return await i.respond(projects().map(slugOf).filter((s) => s.includes(q)).slice(0, 25).map((s) => ({ name: s, value: s })));
		}
		if (!i.inCachedGuild()) return;
		const reply = (content: string) => (i.isRepliable() && (i.deferred ? i.editReply(content) : i.reply({ content, flags: MessageFlags.Ephemeral })));
		if (i.isStringSelectMenu() && i.customId === 'join') return await reply(await toggle(i.member, i.values, true));
		if (!i.isChatInputCommand()) return;
		if (i.commandName === 'link') return await reply(`Open this within 15 minutes while signed in to the site: ${env.origin}/discord?t=${signLink(env.discordLinkSecret, i.user.id, i.user.username)}`);
		if (i.commandName === 'join' || i.commandName === 'leave') return await reply(await toggle(i.member, [i.options.getString('project', true).toLowerCase()], i.commandName === 'join'));
		if (i.commandName === 'sync') {
			if (!i.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return await reply('Only server managers can run /sync.');
			await i.deferReply({ flags: MessageFlags.Ephemeral });
			const n = await sync(i.guild);
			await renderProjects(i.guild);
			return await reply(n ? `Done: ${n} changes.` : 'Everything is already in place.');
		}
	} catch (e) {
		console.error('[bot]', e);
		if (i.isRepliable() && !i.replied) await (i.deferred ? i.editReply('Something went wrong.') : i.reply({ content: 'Something went wrong.', flags: MessageFlags.Ephemeral })).catch(() => {});
	}
});

const every = (ms: number, fn: () => Promise<unknown>) => {
	const go = () => fn().catch((e) => console.error('[bot]', e)).finally(() => setTimeout(go, ms));
	go();
};

process.on('unhandledRejection', (e) => console.error('[bot] unhandled', e));

client.once(Events.ClientReady, async (c) => {
	const g = await c.guilds.fetch(guildId);
	await g.commands.set(commands.map((x) => x.toJSON()));
	const n = await sync(g);
	await renderProjects(g).catch((e) => console.error('[bot] projects message', e));
	console.log(`[bot] ready as ${c.user.tag} in ${g.name}, sync made ${n} changes`);
	every(60_000, () => feed(g));
	every(120_000, () => reconcile(g));
	every(300_000, () => pinned(g, 'leaderboard', 'leaderboard', { content: leaderboardText(), allowedMentions: { parse: [] } }));
});

await client.login(token);
