<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { timeline } from '#lib/ui/util.ts';

	let { data, children } = $props();
	const user = $derived(data.user);
	const next = $derived(timeline(data.season).find((e) => e.days > 0));
	let open = $state(false);
	$effect(() => {
		page.url.pathname;
		open = false;
	});
	const nav = [['/projects', 'Projects'], ['/#timeline', 'Timeline'], ['/leaderboard', 'Leaderboard'], ['/#faq', 'FAQ']];
</script>

<svelte:head><title>OSDC Winter of Code</title></svelte:head>

<header class="panel top" {@attach (el) => { const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--top', `${el.offsetHeight}px`)); ro.observe(el); return () => ro.disconnect(); }}>
	<a class="pi brand" href="/"><span class="flake" aria-hidden="true"></span>Winter of Code</a>
	<span class="vsep"></span>
	<nav class="nav" aria-label="Main">
		{#each nav as [href, label]}<a class="pi" {href} aria-current={page.url.pathname === href ? 'page' : undefined}>{label}</a>{/each}
	</nav>
	<span class="fill"></span>
	{#if next}<span class="clock">{next.label} in {next.days} {next.days === 1 ? 'day' : 'days'}</span>{/if}
	{#if user}
		<details class="menu" bind:open>
			<summary class="pi"><Avatar login={user.login} />{user.login}</summary>
			<ul class="menu-l">
				<li><a href="/dashboard">Dashboard</a></li>
				{#if user.roles.includes('mentor')}<li><a href="/mentor">Mentor inbox</a></li>{/if}
				{#if user.roles.includes('admin')}<li><a href="/admin">Admin</a></li>{/if}
				<li><hr /></li>
				<li><form method="POST" action="/logout"><button>Sign out</button></form></li>
			</ul>
		</details>
	{:else}
		<Button size="sm" href="/login/github" data-sveltekit-reload>Sign in with GitHub</Button>
	{/if}
</header>

<main id="main">{@render children()}</main>

<footer class="wrap fg3" style="padding-block:8px 28px;font-size:13px"><a href="/conduct">Code of conduct</a> · <a href="mailto:info@osdc.dev">info@osdc.dev</a> · <a href="https://osdc.dev">osdc.dev</a></footer>
