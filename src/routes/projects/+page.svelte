<script lang="ts">
	import { page } from '$app/state';
	import type { Project } from '#lib/types.ts';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Lang from '#lib/ui/Lang.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import { DIFF, initials, langColor } from '#lib/ui/util.ts';

	let { data } = $props();
	const all = $derived<Project[]>(data.projects ?? []);
	let q = $state(page.url.searchParams.get('owner') ?? ''), lang = $state(''), diff = $state(''), src = $state(''), view = $state('list');
	const lead = (p: Project) => p.language.split(/[\s·/]/)[0];
	const langs = $derived([...new Set(all.map(lead))].sort());
	const shown = $derived(
		all.filter((p) => (!q || `${p.owner} ${p.repo} ${p.tagline} ${p.language} ${p.stack}`.toLowerCase().includes(q.toLowerCase())) && (!lang || lead(p) === lang) && (!diff || p.difficulty === diff) && (!src || p.source === src))
	);
	const cats = $derived([['', 'All projects', all.length], ['org', 'OSDC org', all.filter((p) => p.source === 'org').length], ['community', 'Community', all.filter((p) => p.source === 'community').length]] as const);
	const go = (p: Project) => `/projects/${p.owner}/${p.repo}`;
</script>

<svelte:head><title>Projects - OSDC Winter of Code</title></svelte:head>

<div class="wrap app">
	<h1 class="sr">Projects</h1>
	<div class="frame">
		<div class="toolbar">
			<label class="entry"><span class="sr">Search projects</span><input type="search" bind:value={q} placeholder="Search projects, languages, stacks" /></label>
			<label class="cb"><span class="sr">Language</span><select bind:value={lang}><option value="">Any language</option>{#each langs as l}<option>{l}</option>{/each}</select></label>
			<label class="cb"><span class="sr">Difficulty</span><select bind:value={diff}><option value="">Any difficulty</option>{#each Object.entries(DIFF) as [k, d]}<option value={k}>{d.label}</option>{/each}</select></label>
			<span class="seg" role="group" aria-label="Source">{#each [['', 'All'], ['org', 'OSDC'], ['community', 'Community']] as [v, l]}<Button on={src === v} aria-pressed={src === v} onclick={() => (src = v)}>{l}</Button>{/each}</span>
			<span class="fill"></span>
			<span class="seg" role="group" aria-label="View">{#each [['list', 'List'], ['grid', 'Grid']] as [v, l]}<Button on={view === v} aria-pressed={view === v} onclick={() => (view = v)}>{l}</Button>{/each}</span>
			<Button variant="def" href="/apply/project">Propose a project</Button>
		</div>
		<div class="split">
			<nav class="side" aria-label="Filters">
				<h4>Browse</h4>
				{#each cats as [v, l, n]}<button aria-pressed={src === v} onclick={() => (src = v)}>{l}<span class="c">{n}</span></button>{/each}
				<h4>Languages</h4>
				{#each langs as l}<button aria-pressed={lang === l} onclick={() => (lang = lang === l ? '' : l)}><span class="lng" style="--c:{langColor(l)}"></span>{l}<span class="c">{all.filter((p) => lead(p) === l).length}</span></button>{/each}
			</nav>
			<div>
				{#if view === 'list'}
					<TreeView label="Projects" rows={shown} empty="No project matches these filters." cols={['Project', 'Language', 'Difficulty', { label: 'Open issues', num: true }, { label: 'Mentors', hide: true }, { label: 'Stars', num: true, hide: true }]}>
						{#snippet row(p)}
							<tr>
								<td><a class="pcell" href={go(p)}><b>{p.owner}/{p.repo}</b><small>{p.tagline}</small></a></td>
								<td><Lang lang={p.language} /></td>
								<td><Badge difficulty={p.difficulty} /></td>
								<td class="num">{p.openIssues}<span class="sr"> open issues</span></td>
								<td class="hm"><span class="row" title={p.mentors.join(', ')}>{#each p.mentors as m}<Avatar login={m} />{/each}</span></td>
								<td class="num hm">{p.stars} stars</td>
							</tr>
						{/snippet}
					</TreeView>
				{:else}
					<div class="iv">
						{#each shown as p}<a href={go(p)}><span class="mono-tile" aria-hidden="true">{initials(p.repo)}</span><b>{p.repo}</b><small>{p.language} · {p.openIssues} open</small></a>{:else}<p class="empty">No project matches these filters.</p>{/each}
						<a href="/apply/project"><span class="mono-tile" aria-hidden="true">+</span><b>Propose</b><small>your project</small></a>
					</div>
				{/if}
			</div>
		</div>
		<div class="status"><span>Showing {shown.length} of {all.length} projects · {shown.reduce((a, p) => a + p.openIssues, 0)} open issues</span><span>Synced from GitHub</span></div>
	</div>
</div>
