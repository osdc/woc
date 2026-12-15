<script lang="ts">
	import Frame from '#lib/ui/Frame.svelte';
</script>

<svelte:head><title>Code of conduct - OSDC Winter of Code</title></svelte:head>

<div class="wrap app">
	<div class="sh" style="margin:0"><div><p class="eb">Code of conduct</p><h1 style="margin:0;font-size:clamp(26px,3vw,36px)">How we work together</h1><p class="sub">This applies to everyone in Winter of Code: contributors, mentors and organisers, on GitHub, Discord, email and in person.</p></div></div>
	<Frame title="Expected">
		<div class="fb g" style="max-width:70ch">
			<ul>
				<li>Be kind and patient. Most people here are making their first open source contributions.</li>
				<li>Critique code, not people. Explain what to change and why.</li>
				<li>Ask before you take over someone else's issue, and release claims you cannot finish.</li>
				<li>Submit your own work. You may use tools and AI, but you must understand and be able to explain every line you submit.</li>
				<li>Respect mentors' time: read the issue and the setup steps before asking, and reply when they review.</li>
			</ul>
		</div>
	</Frame>
	<Frame title="Not allowed">
		<div class="fb g" style="max-width:70ch">
			<ul>
				<li>Harassment, insults, threats, or unwelcome attention of any kind, including about gender, caste, religion, region, body, ability or experience.</li>
				<li>Spam pull requests, copied work, or gaming the points (splitting one change into many, claiming issues you do not work on).</li>
				<li>Sharing other people's private information.</li>
			</ul>
		</div>
	</Frame>
	<Frame title="Reporting">
		<div class="fb g" style="max-width:70ch">
			<p>Email <a href="mailto:info@osdc.dev">info@osdc.dev</a> or message any organiser on Discord. Include links or screenshots if you can. Reports stay private to the organisers.</p>
			<p>Organisers may warn, remove points, release claims, or remove someone from Winter of Code and the OSDC Discord. Blocked accounts no longer appear on the leaderboard.</p>
		</div>
	</Frame>
</div>
