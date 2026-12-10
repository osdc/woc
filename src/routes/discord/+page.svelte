<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '#lib/ui/Button.svelte';
	import Window from '#lib/ui/Window.svelte';
	let { data, form } = $props();
</script>

<svelte:head><title>Link Discord - OSDC Winter of Code</title></svelte:head>

<div class="wrap">
	<div class="dialog" role="dialog" aria-labelledby="dt">
		<Window title="Link Discord">
			<div class="body" style="background:var(--base)">
				<div>
					{#if form?.linked}
						<h1 id="dt">Linked</h1>
						<p class="fg2">Discord account {form.linked} is now linked to @{data.login}. Your roles update within two minutes.</p>
					{:else if data.discord}
						<h1 id="dt">Link {data.discord}?</h1>
						<p class="fg2">Discord account {data.discord} will get the Winter of Code roles of @{data.login}. Only continue if you ran /link yourself.</p>
						{#if form?.message}<p class="fg2">{form.message}</p>{/if}
					{:else}
						<h1 id="dt">Link expired</h1>
						<p class="fg2">Run /link in the OSDC Discord to get a new link. Links last 15 minutes.</p>
					{/if}
				</div>
			</div>
			<div class="as-foot">
				{#if data.discord && !form?.linked}
					<form method="POST" use:enhance><Button variant="def">Link account</Button></form>
				{:else}
					<Button variant="def" href="/dashboard">Dashboard</Button>
				{/if}
			</div>
		</Window>
	</div>
</div>
