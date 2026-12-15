<script lang="ts">
	import Avatar from '#lib/ui/Avatar.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import { ptsText } from '#lib/ui/util.ts';

	let { data } = $props();
</script>

<svelte:head><title>Leaderboard - OSDC Winter of Code</title></svelte:head>

<div class="wrap app">
	<div class="sh" style="margin:0"><div><p class="eb">Leaderboard</p><h1 style="margin:0;font-size:clamp(26px,3vw,36px)">{data.final ? 'Final results' : 'Merged and scored'}</h1><p class="sub">Points come from merged pull requests that fix a claimed issue: {ptsText(data.rules)}. {data.final ? 'Scores are final.' : `Pull requests opened by the end of coding can still be merged until ${data.finalOn}.`}</p></div></div>
	<Frame title="All contributors" extra="{data.rows.length} ranked">
		<TreeView rs={false} label="Leaderboard" rows={data.rows} empty="No merged pull requests yet. Be the first." cols={[{ label: 'Rank', num: true }, 'Contributor', { label: 'Merged', num: true }, { label: 'Points', num: true }]}>
			{#snippet row(r, i)}
				<tr class={i < 3 ? 'un' : ''}>
					<td class="num mono fg3">{i + 1}</td>
					<td><a class="row" href={data.final ? `/certificate/${r.login}` : `https://github.com/${r.login}`}><Avatar login={r.login} />{r.login}</a></td>
					<td class="num">{r.merged} merged</td>
					<td class="num">{r.points} pts</td>
				</tr>
			{/snippet}
		</TreeView>
	</Frame>
</div>
