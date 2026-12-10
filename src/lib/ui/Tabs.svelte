<script lang="ts">
	let { tabs, value = $bindable(), panel }: { tabs: [string, string][]; value: string; panel: string } = $props();
	function key(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		const i = (tabs.findIndex((t) => t[0] === value) + d + tabs.length) % tabs.length;
		value = tabs[i][0];
		document.getElementById(`tab-${value}`)?.focus();
	}
</script>

<div class="tabs" role="tablist" tabindex="-1" onkeydown={key}>
	{#each tabs as [id, label]}
		<button class="tab" role="tab" id="tab-{id}" aria-selected={value === id} aria-controls={panel} tabindex={value === id ? 0 : -1} onclick={() => (value = id)}>{label}</button>
	{/each}
</div>
