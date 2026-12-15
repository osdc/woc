<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import type { Claim, Issue } from '#lib/types.ts';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import Lang from '#lib/ui/Lang.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Tabs from '#lib/ui/Tabs.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import { ptsText } from '#lib/ui/util.ts';

	let { data, form } = $props();
	const p = $derived(data.project);
	const issues = $derived<Issue[]>(data.issues ?? []);
	const mine = $derived(new Map((data.myClaims ?? []).map((c: Claim) => [c.issueId, c])));
	const open = $derived(issues.filter((i) => i.state === 'open'));
	let tab = $state('issues');
	let busy = $state<number | null>(null);
	const status = (i: Issue): [string, string] => {
		const c = mine.get(i.id);
		if (c?.status === 'pending') return ['sky', 'Claim requested'];
		if (c?.status === 'approved') return ['ok', 'Assigned to you'];
		if (i.state === 'closed') return ['mute', 'Closed'];
		if (i.claimedBy) return ['mute', `Claimed · ${i.claimedBy}`];
		if (i.githubAssignees.length) return ['mute', `Already assigned on GitHub · ${i.githubAssignees.map((login) => `@${login}`).join(', ')}`];
		return ['mute', 'Open'];
	};
	const claimable = (i: Issue) =>
		i.state === 'open' && !i.claimedBy && !i.githubAssignees.length && !['pending', 'approved'].includes(mine.get(i.id)?.status ?? '');
</script>

<svelte:head><title>{p.owner}/{p.repo} - OSDC Winter of Code</title></svelte:head>

{#snippet people()}
	<div class="fb ppl">{#each p.mentors as m}<div><Avatar login={m} /><span><b>{m}</b><small>Mentor</small></span></div>{:else}<p class="fg3">No mentor assigned yet.</p>{/each}</div>
{/snippet}

<div class="wrap app">
	<div class="frame">
		<nav class="path" aria-label="Location"><Button size="sm" href="/projects">Projects</Button><Button size="sm" href="/projects?owner={p.owner}">{p.owner}</Button><Button size="sm" href="/projects/{p.owner}/{p.repo}" aria-current="page">{p.repo}</Button></nav>
		<div class="dh">
			<span class="mono-tile" aria-hidden="true">{p.repo.slice(0, 2).toUpperCase()}</span>
			<div>
				<h1>{p.repo}</h1>
				<p>{p.tagline}</p>
				<div class="row"><Lang lang={p.language} /><span>{p.stars} stars</span><span>{open.length} open of {issues.length} issues</span><Badge difficulty={p.difficulty} /></div>
			</div>
			<div class="row"><Button href="https://github.com/{p.owner}/{p.repo}">View on GitHub</Button>{#if data.mentorAsk === 'can'}<form method="POST" action="?/mentor" use:enhance><Button>Mentor this project</Button></form>{:else if data.mentorAsk === 'pending'}<Button disabled>Mentor request sent</Button>{/if}<Button variant="def" onclick={() => (tab = 'issues')}>Claim an issue</Button></div>
		</div>
		{#if form?.message || form?.success}
			<div style="margin:0 20px 14px">
				{#if form?.message}<Notice tone="bad">{form.message}</Notice>{:else if form?.asked}<Notice tone="ok">Request sent. The project's mentors got an email, and you will get one when they decide.</Notice>{:else}<Notice tone="ok">Claim sent to the mentor. Now leave a short comment on the GitHub issue, so you can be assigned there once it is approved.{#snippet action()}<Button size="sm" href="/dashboard">Open dashboard</Button>{/snippet}</Notice>{/if}
			</div>
		{/if}
		<Tabs bind:value={tab} panel="ptab" tabs={[['issues', `Issues (${issues.length})`], ['about', 'About'], ['mentors', 'Mentors'], ['contrib', 'How to contribute']]} />
		<div class="dg">
			<div class="frame flat" role="tabpanel" id="ptab" aria-labelledby="tab-{tab}">
				{#if tab === 'issues'}
					<TreeView label="Issues" rows={issues} empty="No issues synced yet." cols={[{ label: 'Number', sr: true }, 'Issue', 'Difficulty', 'Status', { label: 'Action', sr: true }]}>
						{#snippet row(i)}
							{@const [tone, text] = status(i)}
							<tr>
								<td class="mono fg3">#{i.number}</td>
								<td><a href={i.url}>{i.title}</a></td>
								<td>{#if i.difficulty}<Badge difficulty={i.difficulty} points />{:else}<span class="sr">No difficulty label</span>{/if}</td>
								<td><Badge {tone}>{text}</Badge></td>
								<td class="num">
									{#if !page.data.user}
										{#if claimable(i)}<Button size="sm" href="/login/github" data-sveltekit-reload>Sign in to claim</Button>{/if}
									{:else}
										<form method="POST" action="?/claim" use:enhance={() => { busy = i.id; return async ({ update }) => { await update(); busy = null; }; }}>
											<input type="hidden" name="issueId" value={i.id} />
											<Button size="sm" variant={claimable(i) ? 'def' : ''} disabled={!claimable(i) || busy === i.id} aria-label="Claim issue #{i.number}">{mine.get(i.id)?.status === 'pending' ? 'Requested' : busy === i.id ? 'Sending' : 'Claim'}</Button>
										</form>
									{/if}
								</td>
							</tr>
						{/snippet}
					</TreeView>
				{:else if tab === 'about'}
					<div class="fb g" style="max-width:70ch"><p style="white-space:pre-line">{p.description || p.tagline}</p><p class="fg2">Points: {ptsText(data.rules)}. Mentors set the difficulty label before an issue opens for claims.</p></div>
				{:else if tab === 'mentors'}
					{@render people()}
				{:else}
					<div class="fb g" style="max-width:70ch"><p>1. Fork the repo and set it up locally.</p>{#if p.setup}<pre class="code">{p.setup}</pre>{/if}<p>2. Claim an issue here and wait for the mentor to approve it.</p><p>3. Open a pull request whose description says <span class="mono">Fixes #number</span>.</p><p>4. Points land on the leaderboard when it is merged.</p></div>
				{/if}
			</div>
			<div class="col">
				<Frame flat title="About"><div class="fb"><dl class="kv"><dt>Repo</dt><dd class="mono">{p.owner}/{p.repo}</dd><dt>Stack</dt><dd>{p.stack || p.language}</dd><dt>Source</dt><dd>{p.source === 'org' ? 'OSDC org' : 'Community'}</dd></dl></div></Frame>
				<Frame flat title="Mentors">{@render people()}</Frame>
				{#if p.setup}<Frame flat title="Set up"><div class="fb"><pre class="code">{p.setup}</pre></div></Frame>{/if}
			</div>
		</div>
	</div>
</div>
