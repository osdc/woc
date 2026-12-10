<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	type Props = { href?: string; variant?: 'def' | 'red' | ''; size?: 'sm' | 'lg' | ''; on?: boolean; children: Snippet } & HTMLButtonAttributes & HTMLAnchorAttributes;
	let { href, variant = '', size = '', on = false, children, class: cls = '', ...rest }: Props = $props();
	const c = $derived(['btn', variant, size, on && 'on', cls].filter(Boolean).join(' '));
</script>

{#if href}<a {href} class={c} {...rest as HTMLAnchorAttributes}>{@render children()}</a>{:else}<button class={c} {...rest as HTMLButtonAttributes}>{@render children()}</button>{/if}
