<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	type Col = string | { label: string; num?: boolean; hide?: boolean; sr?: boolean };
	let { cols, rows, row, label, empty = 'Nothing here yet.', rs = true }: { cols: Col[]; rows: T[]; row: Snippet<[T, number]>; label: string; empty?: string; rs?: boolean } = $props();
	const cs = $derived(cols.map((c) => (typeof c === 'string' ? { label: c } : c)));
</script>

<div class="tvw">
	<table class={['tv', rs && 'rs']} aria-label={label}>
		<thead><tr>{#each cs as c}<th class={[c.num && 'num', c.hide && 'hm']}>{#if c.sr}<span class="sr">{c.label}</span>{:else}{c.label}{/if}</th>{/each}</tr></thead>
		<tbody>
			{#each rows as r, i}{@render row(r, i)}{:else}<tr><td colspan={cs.length} class="empty">{empty}</td></tr>{/each}
		</tbody>
	</table>
</div>
