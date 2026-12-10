<script lang="ts">
	import { langColor } from './util';
	let { lang }: { lang: string } = $props();
</script>

<span class="lng" style="--c:{langColor(lang)}">{lang}</span>
