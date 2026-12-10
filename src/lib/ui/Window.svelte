<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class="win">
	<div class="tb"><span class="flake" aria-hidden="true"></span><span class="t">{title}</span><span class="wb" aria-hidden="true">&ndash;</span><span class="wb" aria-hidden="true">&#9633;</span><span class="wb" aria-hidden="true">&times;</span></div>
	{@render children()}
</div>
