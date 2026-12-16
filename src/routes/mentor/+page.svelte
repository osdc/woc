<script lang="ts">
	import { goto } from '$app/navigation';
	import { enhance } from '$app/forms';
	import type { InboxItem, InboxKind } from '#lib/types.ts';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import { ago } from '#lib/ui/util.ts';

	let { data, form } = $props();
	const inbox = $derived<InboxItem[]>(data.inbox ?? []);
	const KIND: Record<InboxKind, string> = { claim: 'Claims', mentor_request: 'Mentor requests', new_issue: 'New issues', pr_review: 'PR reviews' };
	const VERB: Record<InboxKind, string> = { claim: 'Claim', mentor_request: 'Mentor request', new_issue: 'New issue', pr_review: 'Review' };
	let folder = $state<InboxKind | ''>('');
	let selKey = $state('');
	const key = (m: InboxItem) => `${m.kind}:${m.id}`;
	const rows = $derived(inbox.filter((m) => !folder || m.kind === folder));
	const sel = $derived(rows.find((m) => key(m) === selKey) ?? rows[0]);
	let assignTo = $state('');
</script>

<svelte:head><title>Mentor inbox - OSDC Winter of Code</title></svelte:head>

<div class="wrap app">
	<h1 class="sr">Mentor inbox</h1>
	{#if !data.canComment}<Notice>When you approve a claim, Winter of Code assigns the contributor and comments on the GitHub issue from your account. That needs access to your public repositories, which you give once.{#snippet action()}<Button variant="def" href="/login/github?grant=comment&amp;next=/mentor">Give GitHub access</Button>{/snippet}</Notice>{/if}
	{#if form?.message}<Notice tone="bad">{form.message}</Notice>{:else if form?.success}<Notice tone="ok">Done. They get an email, and the change shows in their dashboard.</Notice>{/if}
	<div class="frame mail">
		<nav class="side" aria-label="Folders">
			<h4>Mentor</h4>
			{#each [['', 'All'], ...Object.entries(KIND)] as [k, l]}
				<button aria-pressed={folder === k} onclick={() => (folder = k as InboxKind | '')}>{l}<span class="c">{inbox.filter((m) => !k || m.kind === k).length}</span></button>
			{/each}
			{#if data.admin}
				<h4>Projects</h4>
				{#each [[false, 'Mine'], [true, 'All projects']] as const as [all, l]}
					<button aria-pressed={data.everything === all} onclick={() => goto(all ? '/mentor?all' : '/mentor')}>{l}</button>
				{/each}
			{/if}
		</nav>
		<div class="mailm">
			<TreeView label="Messages" {rows} empty="Inbox zero. Nothing needs you right now." cols={['From', 'Subject', { label: 'Project', hide: true }, { label: 'Received', hide: true }]}>
				{#snippet row(m)}
					<tr class={[sel === m && 'sel', m.unread && 'un']} onclick={() => (selKey = key(m))}>
						<td><span class="row"><Avatar login={m.from} />{m.from}</span></td>
						<td><button class="lnk" aria-pressed={sel === m}>{VERB[m.kind]}: {m.title}</button></td>
						<td class="mono hm">{m.project}</td>
						<td class="fg3 hm">{ago(m.createdAt)}</td>
					</tr>
				{/snippet}
			</TreeView>
			{#if sel}
				<article class="prev" aria-live="polite">
					<div class="row"><Badge tone={sel.kind === 'claim' || sel.kind === 'mentor_request' ? 'mid' : sel.kind === 'pr_review' ? 'sky' : 'mute'}>{VERB[sel.kind]}</Badge><span class="fg2">{sel.from} · {sel.project} · {ago(sel.createdAt)}</span></div>
					<h2>{sel.title}</h2>
					<div class="quote">
						{#if sel.kind === 'claim'}{sel.from} asked to work on this issue. Approving posts "Assigned to @{sel.from}" on GitHub.
						{:else if sel.kind === 'mentor_request'}@{sel.from} is an approved mentor and asked to co-mentor {sel.project}. Approving lets them approve claims and review pull requests here, and emails them.
						{:else if sel.kind === 'pr_review'}{sel.from} opened a pull request that is waiting for your review.
						{:else}{sel.from} opened a new issue. Label it easy, medium or hard on GitHub so contributors can claim it.{/if}
					</div>
					{#if sel.kind === 'claim'}
						<div class="row">
							<form method="POST" action="?/approve" use:enhance><input type="hidden" name="claimId" value={sel.id} /><Button variant="def">Approve claim</Button></form>
							<form method="POST" action="?/decline" use:enhance><input type="hidden" name="claimId" value={sel.id} /><Button variant="red">Decline</Button></form>
							<Button href={sel.url}>Open on GitHub</Button>
						</div>
						<form class="row" method="POST" action="?/assign" use:enhance>
							<input type="hidden" name="claimId" value={sel.id} />
							<label class="entry" style="flex:1 1 220px;max-width:320px"><span class="fg3">Assign to</span><input name="login" required bind:value={assignTo} list="people" placeholder="github login" autocomplete="off" /></label>
							<Button>Assign someone else</Button>
						</form>
					{:else if sel.kind === 'mentor_request'}
						<div class="row">
							<form method="POST" action="?/approveMentor" use:enhance><input type="hidden" name="requestId" value={sel.id} /><Button variant="def">Approve mentor</Button></form>
							<form method="POST" action="?/declineMentor" use:enhance><input type="hidden" name="requestId" value={sel.id} /><Button variant="red">Decline</Button></form>
							<Button href={sel.url}>GitHub profile</Button>
						</div>
					{:else}
						<div class="row"><Button variant="def" href={sel.url}>{sel.kind === 'pr_review' ? 'Review on GitHub' : 'Open on GitHub'}</Button></div>
					{/if}
				</article>
			{/if}
		</div>
	</div>

	<datalist id="people">{#each data.contributors ?? [] as c}<option value={c.login}></option>{/each}</datalist>

	<Frame title="Approved claims" extra={String(data.approvedClaims?.length ?? 0)}>
		<div class="status">
			<span>Backfill GitHub updates for claims approved earlier. Existing comments are skipped.</span>
			<div class="row">
				<form method="POST" action="?/syncAssignments" use:enhance><Button size="sm" variant="def">Sync assignments</Button></form>
				<form method="POST" action="?/syncComments" use:enhance><Button size="sm">Sync comments</Button></form>
			</div>
		</div>
		<TreeView label="Approved claims" rows={data.approvedClaims ?? []} empty="No claims approved yet." cols={['Issue', 'Contributor', 'GitHub', { label: 'Project', hide: true }, { label: 'Approved', hide: true }, { label: 'Open', sr: true }]}>
			{#snippet row(c)}
				<tr>
					<td><a href={c.url}>#{c.number} {c.title}</a></td>
					<td><span class="row"><Avatar login={c.contributor} />{c.contributor}</span></td>
					<td>{#if c.ghAssigned}<Badge tone="ok">Assigned</Badge>{:else}<Badge tone="mid">Waiting for their comment</Badge>{/if}</td>
					<td class="mono hm">{c.project}</td>
					<td class="fg3 hm">{ago(c.approvedAt)}</td>
					<td class="num"><Button size="sm" href={c.url}>Open</Button></td>
				</tr>
			{/snippet}
		</TreeView>
	</Frame>

	<Frame title="Your contributors" extra="{data.contributors?.length ?? 0} people">
		<TreeView rs={false} label="Your contributors" rows={data.contributors ?? []} empty="No contributors on your projects yet." cols={['Contributor', { label: 'Points', num: true }, { label: 'Active claims', num: true }]}>
			{#snippet row(c)}<tr><td><span class="row"><Avatar login={c.login} /><b>{c.login}</b></span></td><td class="num">{c.points}</td><td class="num">{c.activeClaims}</td></tr>{/snippet}
		</TreeView>
	</Frame>

	<Frame title="Pull requests" extra={String(data.prs?.length ?? 0)}>
		<TreeView label="Pull requests" rows={data.prs ?? []} empty="No pull requests yet." cols={['Pull request', 'Author', 'Status', { label: 'Points', num: true }]}>
			{#snippet row(p)}<tr><td><a href={p.url}>#{p.number} {p.title}</a></td><td><span class="row"><Avatar login={p.author} />{p.author}</span></td><td>{#if p.state === 'merged'}<Badge tone="ok">Merged</Badge>{:else}<Badge tone={p.reviewState === 'approved' ? 'ok' : p.reviewState === 'changes_requested' ? 'mid' : 'mute'}>{p.reviewState === 'none' ? 'Needs review' : p.reviewState.replace('_', ' ')}</Badge>{/if}</td><td class="num">{p.points}</td></tr>{/snippet}
		</TreeView>
	</Frame>
</div>
