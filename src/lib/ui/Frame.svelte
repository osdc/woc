<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, extra, flat = false, class: cls = '', children }: { title?: string; extra?: Snippet | string; flat?: boolean; class?: string; children: Snippet } = $props();
</script>

<section class={['frame', flat && 'flat', cls]}>
	{#if title}
		<div class="fh"><h2>{title}</h2><span class="fill"></span>{#if typeof extra === 'string'}<span class="fg3">{extra}</span>{:else if extra}{@render extra()}{/if}</div>
	{/if}
	{@render children()}
</section>
