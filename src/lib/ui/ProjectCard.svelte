<script lang="ts">
	import type { Project } from '#lib/types.ts';
	import Badge from './Badge.svelte';
	import Lang from './Lang.svelte';
	let { p }: { p: Project } = $props();
</script>

<a class="card" href="/projects/{p.owner}/{p.repo}">
	<div><b>{p.repo}</b><small>{p.owner}/{p.repo}</small></div>
	<p>{p.tagline}</p>
	<div class="card-f"><Lang lang={p.language} /><Badge difficulty={p.difficulty} /><span>{p.openIssues} open issues</span></div>
</a>
