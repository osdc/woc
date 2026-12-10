<script lang="ts">
	let { value, label, right }: { value: number; label: string; right?: string } = $props();
	const v = $derived(Math.round(Math.min(1, Math.max(0, value)) * 100));
</script>

<div class="pbl">
	<div class="row"><span>{label}</span><span class="fill"></span><span class="fg2">{right ?? `${v}%`}</span></div>
	<div class="pb" role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} style="--v:{v}%"><b></b></div>
</div>
