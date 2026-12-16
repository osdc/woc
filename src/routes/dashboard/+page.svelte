<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Progress from '#lib/ui/Progress.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import { daysUntil, fmtDate } from '#lib/ui/util.ts';

	let { data, form } = $props();
	const user = $derived(page.data.user);
	const mentor = $derived(data.mentor?.login);
	const active = $derived(data.activeClaims);
	const s = $derived(page.data.season);
	const total = $derived(s ? Math.max(1, daysUntil(s.codingEnds) - daysUntil(s.codingStarts)) : 1);
	const left = $derived(s ? daysUntil(s.codingEnds) : 0);
	const next = $derived(Math.ceil((data.points + 1) / 100) * 100);
	const CLAIM = { pending: ['mute', 'Waiting for mentor'], approved: ['sky', 'In progress'], declined: ['bad', 'Declined'], released: ['mute', 'Released'] } as const;
	const PR = { open: ['sky', 'Open'], merged: ['ok', 'Merged'], closed: ['mute', 'Closed'] } as const;
	const change = $derived(data.prs.find((p) => p.state === 'open' && p.reviewState === 'changes_requested'));
</script>

<svelte:head><title>Dashboard - OSDC Winter of Code</title></svelte:head>

<div class="wrap app">
	<div class="hello">
		<Avatar login={user.login} xl />
		<div><h1>Hello, {user.name ?? user.login}</h1><p class="fg2">Contributor · {active} active {active === 1 ? 'claim' : 'claims'}</p></div>
		<div class="pts"><b>{data.points}</b><span class="fg2">points{data.rank ? ` · rank #${data.rank}` : ''}</span></div>
	</div>

	{#if form?.message}<Notice tone="bad">{form.message}</Notice>{/if}
	{#if !data.applied}
		<Notice>You have not applied yet. Apply once so mentors can approve your claims.{#snippet action()}<Button size="sm" variant="def" href="/apply/contributor">Apply as contributor</Button>{/snippet}</Notice>
	{:else if change}
		<Notice><b>Next step:</b> changes were requested on #{change.number} {change.title}. Reply or push a fix.{#snippet action()}<Button size="sm" variant="def" href={change.url}>Open pull request</Button>{/snippet}</Notice>
	{/if}
	{#if data.certificate}<Notice tone="ok">Winter of Code is over and the scores are final. Thank you for taking part.{#snippet action()}<Button size="sm" variant="def" href="/certificate/{user.login}">Your certificate</Button>{/snippet}</Notice>{/if}
	{#if data.applied && !data.discordLinked}<Notice>Link your Discord to get your project's chat and help channels: type <b>/link</b> in the OSDC Discord server and open the link it sends you.</Notice>{/if}

	{#if data.picks?.projects.length}
		{@const pk = data.picks}
		<Frame title="Picked for you" extra="Your level: {pk.level}{pk.target !== pk.level ? `, aiming for ${pk.target}` : ''}">
			<ul class="picks">
				{#each pk.projects as m}
					<li>
						<a class="pcell" href="/projects/{m.project.owner}/{m.project.repo}"><b>{m.project.owner}/{m.project.repo}</b><small>{m.project.tagline}</small></a>
						<span class="row">{#each m.reasons as r}<span class="chip">{r}</span>{/each}</span>
					</li>
				{/each}
			</ul>
			{#if pk.issues.length}
				<TreeView label="Issues picked for you" rows={pk.issues} cols={['Issue at your target level', { label: 'Project', hide: true }, { label: 'Claim', sr: true }]}>
					{#snippet row(i)}
						<tr>
							<td><a href={i.url}>#{i.number} {i.title}</a></td>
							<td class="hm mono"><a href="/projects/{i.project}">{i.project}</a></td>
							<td class="num"><Button size="sm" href="/projects/{i.project}">Open to claim</Button></td>
						</tr>
					{/snippet}
				</TreeView>
			{/if}
		</Frame>
	{/if}

	<div class="g2">
		<div class="col">
			<Frame title="Claimed issues" extra="{active} of 2 slots">
				<TreeView label="Claimed issues" rows={data.claims} empty="No claims yet. Pick an issue from a project." cols={['Issue', 'Project', 'Difficulty', 'Status', { label: 'Action', sr: true }]}>
					{#snippet row(c)}
						<tr>
							<td><a href={c.issue.url}>#{c.issue.number} {c.issue.title}</a></td>
							<td class="mono"><a href="/projects/{c.project}">{c.project.split('/')[1]}</a></td>
							<td>{#if c.issue.difficulty}<Badge difficulty={c.issue.difficulty} points />{/if}</td>
							<td><Badge tone={c.completed ? 'ok' : CLAIM[c.status][0]}>{c.completed ? 'Completed' : CLAIM[c.status][1]}</Badge>{#if !c.completed && c.status === 'approved' && !c.ghAssigned} <a href={c.issue.url}>Comment on the issue to be assigned</a>{/if}</td>
							<td class="num">{#if !c.completed && (c.status === 'pending' || c.status === 'approved')}<form method="POST" action="?/release" use:enhance><input type="hidden" name="claimId" value={c.id} /><Button size="sm" aria-label="Release issue #{c.issue.number}">Release</Button></form>{/if}</td>
						</tr>
					{/snippet}
				</TreeView>
				<div class="status"><a href="/projects">Find another issue</a></div>
			</Frame>
			<Frame title="Pull requests">
				<TreeView label="Pull requests" rows={data.prs} empty="No pull requests yet. Open one that says Fixes #number." cols={['Pull request', 'Status', { label: 'Points', num: true }]}>
					{#snippet row(p)}
						<tr>
							<td><a href={p.url}>#{p.number} {p.title}</a>{#if p.note}<br /><small class="fg3">{p.note}</small>{/if}</td>
							<td><Badge tone={p.state === 'open' && p.reviewState === 'changes_requested' ? 'mid' : PR[p.state][0]}>{p.state === 'open' && p.reviewState === 'changes_requested' ? 'Changes requested' : PR[p.state][1]}</Badge></td>
							<td class="num">{p.points ? `+${p.points}` : '-'}</td>
						</tr>
					{/snippet}
				</TreeView>
			</Frame>
		</div>
		<div class="col">
			<Frame title="Your mentor">
				<div class="fb g">
					{#if mentor}<div class="ppl"><div><Avatar login={mentor} /><span><b>{mentor}</b><small>Approves your claims and reviews your PRs</small></span></div></div><Button size="sm" href="https://github.com/{mentor}">GitHub profile</Button>
					{:else}<p class="fg2">You get a mentor when your first claim is approved.</p>{/if}
				</div>
			</Frame>
			<Frame title="Points">
				<div class="fb g"><div class="row"><span class="big">{data.points}</span><span class="fg2">points</span></div><Progress label="Next milestone" value={(data.points % 100) / 100} right="{next - data.points} to {next}" /></div>
			</Frame>
			{#if s}
				<Frame title="Season">
					<div class="fb g"><Progress label={left > 0 ? `${left} days left` : 'Season over'} value={1 - left / total} right="Ends {fmtDate(s.codingEnds)}" /></div>
				</Frame>
			{/if}
		</div>
	</div>
</div>
