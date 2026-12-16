<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';

	let { data, form } = $props();
	const exports = ['users', 'submissions', 'claims', 'prs'];
</script>

<svelte:head><title>Admin - OSDC Winter of Code</title></svelte:head>

{#snippet decide(kind: string, id: number, name: string)}
	<span class="row" style="justify-content:flex-end">
		<form method="POST" action="?/approve{kind}" use:enhance><input type="hidden" name="id" value={id} /><Button size="sm" variant="def" aria-label="Approve {name}">Approve</Button></form>
		<form method="POST" action="?/reject{kind}" use:enhance><input type="hidden" name="id" value={id} /><Button size="sm" variant="red" aria-label="Reject {name}">Reject</Button></form>
	</span>
{/snippet}

<div class="wrap app">
	<h1 class="sr">Admin</h1>
	{#if form?.message}<Notice tone="bad">{form.message}</Notice>{:else if form?.success}<Notice tone="ok">Saved.</Notice>{/if}
	<div class="g3">
		{#each Object.entries(data.counts ?? {}) as [k, v]}<Frame flat><div class="fb"><span class="big">{v}</span><p class="fg2">{k.replace(/_/g, ' ')}</p></div></Frame>{/each}
	</div>
	<Frame title="Pending mentors" extra="{data.pendingMentors.length} waiting">
		<TreeView label="Pending mentors" rows={data.pendingMentors} empty="No mentor applications waiting." cols={['Mentor', { label: 'Name', hide: true }, { label: 'Decision', sr: true }]}>
			{#snippet row(m)}<tr><td><a class="row" href="https://github.com/{m.login}"><Avatar login={m.login} />{m.login}</a></td><td class="hm">{m.name ?? ''}</td><td class="num">{@render decide('Mentor', m.id, m.login)}</td></tr>{/snippet}
		</TreeView>
	</Frame>
	<Frame title="Proposed projects" extra="{data.pendingProjects.length} waiting">
		<TreeView label="Proposed projects" rows={data.pendingProjects} empty="No project proposals waiting." cols={['Project', { label: 'Language', hide: true }, { label: 'Difficulty', hide: true }, { label: 'Decision', sr: true }]}>
			{#snippet row(p)}<tr><td><a class="pcell" href="https://github.com/{p.owner}/{p.repo}"><b>{p.owner}/{p.repo}</b><small>{p.tagline}</small></a></td><td class="hm">{p.language}</td><td class="hm"><Badge difficulty={p.difficulty} /></td><td class="num">{@render decide('Project', p.id, `${p.owner}/${p.repo}`)}</td></tr>{/snippet}
		</TreeView>
	</Frame>
	<Frame title="Live projects" extra="{data.liveProjects.length} listed">
		<form class="fb row" method="POST" action="?/addProject" use:enhance>
			<label class="entry" style="flex:2 1 220px"><span class="sr">Repository</span><input name="slug" required placeholder="owner/repo" /></label>
			<label class="entry" style="flex:3 1 260px"><span class="sr">Tagline</span><input name="tagline" placeholder="Tagline (defaults to the GitHub description)" /></label>
			<label class="entry" style="flex:1 1 160px"><span class="sr">Stack</span><input name="stack" placeholder="Stack" /></label>
			<label class="cb"><span class="sr">Difficulty</span><select name="difficulty"><option>easy</option><option selected>medium</option><option>hard</option></select></label>
			<Button variant="def">Add project</Button>
		</form>
		<TreeView label="Live projects" rows={data.liveProjects} empty="No projects listed yet." cols={['Project', { label: 'Language', hide: true }, { label: 'Difficulty', hide: true }, { label: 'Remove', sr: true }]}>
			{#snippet row(p)}<tr><td><a class="pcell" href="https://github.com/{p.owner}/{p.repo}"><b>{p.owner}/{p.repo}</b><small>{p.tagline}</small></a></td><td class="hm">{p.language}</td><td class="hm"><Badge difficulty={p.difficulty} /></td><td class="num"><form method="POST" action="?/rejectProject" use:enhance><input type="hidden" name="id" value={p.id} /><Button size="sm" variant="red" aria-label="Remove {p.owner}/{p.repo}">Remove</Button></form></td></tr>{/snippet}
		</TreeView>
	</Frame>
	<Frame title="Recover released points" extra="{data.releasedClaims.length} available">
		<TreeView label="Recover released points" rows={data.releasedClaims} empty="No released completed claims to recover." cols={['Issue', 'Contributor', 'Completion', { label: 'Action', sr: true }]}>
			{#snippet row(c)}
				<tr>
					<td>{c.repo}#{c.number} {c.title}</td>
					<td>{c.contributor}</td>
					<td>{c.state === 'closed' ? 'Issue closed' : 'PR merged'}</td>
					<td class="num"><form method="POST" action="?/recoverClaim" use:enhance><input type="hidden" name="id" value={c.id} /><Button size="sm" variant="def" aria-label="Recover points for {c.contributor} on {c.repo} issue {c.number}">Recover points</Button></form></td>
				</tr>
			{/snippet}
		</TreeView>
	</Frame>
	<Frame title="Export">
		<div class="fb row">{#each exports as e}<Button href="/admin/export/{e}.csv" download>{e}.csv</Button>{/each}</div>
	</Frame>
</div>
