<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/ui/Button.svelte';
	import Window from '#lib/ui/Window.svelte';
	const title = $derived(page.status === 404 ? 'Page not found' : page.status === 403 ? 'Not allowed' : 'Something went wrong');
</script>

<svelte:head><title>{title} - OSDC Winter of Code</title></svelte:head>

<div class="wrap">
	<div class="dialog" role="alertdialog" aria-labelledby="et" aria-describedby="ed">
		<Window title="Error {page.status}">
			<div class="body" style="background:var(--base)">
				<span class="mark" aria-hidden="true">!</span>
				<div><h1 id="et">{title}</h1><p id="ed" class="fg2">{page.status === 404 ? 'That page does not exist or has moved.' : (page.error?.message ?? 'Unknown error')}</p></div>
			</div>
			<div class="as-foot"><Button onclick={() => history.back()}>Go back</Button><Button variant="def" href="/">Home</Button></div>
		</Window>
	</div>
</div>
