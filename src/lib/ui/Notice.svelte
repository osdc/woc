<script lang="ts">
	import type { Snippet } from 'svelte';
	let { tone = 'info', children, action }: { tone?: 'info' | 'ok' | 'bad'; children: Snippet; action?: Snippet } = $props();
</script>

<div class={['ib', tone]} role={tone === 'bad' ? 'alert' : 'status'}><p>{@render children()}</p>{@render action?.()}</div>
