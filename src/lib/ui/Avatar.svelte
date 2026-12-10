<script lang="ts">
	import { initials, hue } from './util';
	let { login, xl = false }: { login: string; xl?: boolean } = $props();
</script>

<span class={['av', xl && 'xl']} style="--c:{hue(login)}" aria-hidden="true">{initials(login)}</span>
