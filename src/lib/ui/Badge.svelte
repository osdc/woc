<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Difficulty } from '#lib/types.ts';
	import { page } from '$app/state';
	import { DIFF } from './util';
	let { tone = 'mute', difficulty, points = false, children }: { tone?: string; difficulty?: Difficulty | null; points?: boolean; children?: Snippet } = $props();
</script>

{#if difficulty}
	{@const d = DIFF[difficulty]}
	<span class="bd {difficulty}"><span class="dots" aria-hidden="true">{#each [1, 2, 3] as n}<i class={n <= d.n ? 'on' : ''}></i>{/each}</span>{d.label}{points ? ` · ${page.data.rules?.points[difficulty] ?? d.pts} pts` : ''}</span>
{:else}
	<span class="bd {tone}">{@render children?.()}</span>
{/if}
