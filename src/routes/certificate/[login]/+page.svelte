<script lang="ts">
	import Button from '#lib/ui/Button.svelte';

	let { data } = $props();
	const c = $derived(data.cert);
	const role = $derived(c.points && c.mentored.length ? 'contributor and mentor' : c.points ? 'contributor' : 'mentor');
</script>

<svelte:head><title>{c.name}: {c.season} certificate</title></svelte:head>

<div class="wrap app">
	<div class="row noprint"><Button variant="def" onclick={() => print()}>Print or save as PDF</Button><Button href="/leaderboard">Final leaderboard</Button></div>
	<article class="cert">
		<p class="eb">Open Source Developers Community</p>
		<h1>Certificate of participation</h1>
		<p class="lead">This certifies that</p>
		<p class="who">{c.name}</p>
		<p class="mono fg2">github.com/{c.login}</p>
		<p class="lead">took part in <b>{c.season}</b> as a {role}.</p>
		<dl>
			{#if c.points}
				<div><dt>Points</dt><dd>{c.points}</dd></div>
				{#if c.rank}<div><dt>Rank</dt><dd>#{c.rank}</dd></div>{/if}
				<div><dt>Merged pull requests</dt><dd>{c.merged}</dd></div>
			{/if}
		</dl>
		{#if c.contributed.length}<p><span class="fg2">Contributed to</span> <span class="mono">{c.contributed.join(', ')}</span></p>{/if}
		{#if c.mentored.length}<p><span class="fg2">Mentored</span> <span class="mono">{c.mentored.join(', ')}</span></p>{/if}
		<p class="fg3 small">Verify at woc.osdc.dev/certificate/{c.login}</p>
	</article>
</div>

<style>
	.cert { border: 3px double var(--line); background: var(--win); padding: clamp(28px, 6vw, 64px); text-align: center; display: grid; gap: 10px; max-width: 900px; margin: 0 auto; }
	.cert h1 { margin: 0; font-size: clamp(28px, 4vw, 44px); }
	.who { font-size: clamp(26px, 4vw, 40px); font-weight: 700; margin: 6px 0 0; }
	.lead { margin: 0; }
	dl { display: flex; justify-content: center; gap: 36px; margin: 14px 0; flex-wrap: wrap; }
	dt { font-size: 13px; color: var(--fg2); }
	dd { margin: 0; font-size: 26px; font-weight: 700; }
	.small { font-size: 13px; margin-top: 18px; }
	@media print {
		:global(header), :global(footer), .noprint { display: none !important; }
		:global(body) { background: #fff; }
		.cert { border-color: #888; }
	}
</style>
