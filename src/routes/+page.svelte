<script lang="ts">
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Frame from '#lib/ui/Frame.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Progress from '#lib/ui/Progress.svelte';
	import ProjectCard from '#lib/ui/ProjectCard.svelte';
	import TreeView from '#lib/ui/TreeView.svelte';
	import Window from '#lib/ui/Window.svelte';
	import { fmtDate, ptsText, timeline } from '#lib/ui/util.ts';

	let { data } = $props();
	const tl = $derived(timeline(data.season));
	const span = $derived(tl.length > 1 ? { a: +new Date(tl[0].date), b: +new Date(tl[tl.length - 1].date) } : null);
	const prog = $derived(span ? (Date.now() - span.a) / (span.b - span.a) : 0);
	const range = $derived(span ? `${fmtDate(tl[0].date)} to ${fmtDate(tl[tl.length - 1].date)}` : '');
	const stats = $derived(data.stats ?? { mentors: 0, contributors: 0, projects: 0, mergedPrs: 0 });
	const steps = $derived([
		['Find a project', 'Filter by language and difficulty. Every project has a mentor and labelled issues.'],
		['Claim an issue', 'One click asks the mentor. Approval shows up on GitHub and in your dashboard.'],
		['Open a pull request', 'Work in your fork and open a PR that says "Fixes #number".'],
		['Get reviewed', 'Your mentor reviews the code with you until it is ready to merge.'],
		['Merge and score', `Points by difficulty: ${ptsText(data.rules)}. Prizes: TBD.`]
	]);
	const faq = $derived([
		['Do I need open-source experience?', 'No. Easy issues are written for first-timers, and your mentor walks you through forking, branching and opening a pull request.'],
		['How many issues can I claim?', `${data.rules?.maxClaims ?? 2} at a time. Finish or drop one before claiming the next, so issues do not sit locked.`],
		['How are points counted?', `When a pull request that references a claimed issue is merged, you get points by the issue difficulty: ${ptsText(data.rules)}.`],
		['What are the prizes?', 'TBD. We will announce them before coding ends.'],
		['Who sees my answers?', 'Only the OSDC core team and your mentor.']
	]);
</script>

<div class="hero">
	<div class="wrap hero-g">
		<div>
			<span class="chip"><span class="flake" aria-hidden="true"></span>OSDC{data.season?.name ? ` · ${data.season.name}` : ''}{range ? ` · ${range}` : ''}</span>
			<h1>Spend the winter shipping <span>real open source.</span></h1>
			<p class="lead">Pick a project, claim an issue and get every pull request reviewed by a mentor. Open to every student, no prior open-source experience needed.</p>
			<div class="row">
				<Button variant="def" size="lg" href="/apply/contributor">Apply as contributor</Button>
				<Button size="lg" href="/apply/mentor">Become a mentor</Button>
				<Button size="lg" href="/projects">Browse projects</Button>
			</div>
			<ul class="facts">
				<li><b>{stats.projects}</b> projects</li>
				<li><b>{stats.mentors}</b> mentors</li>
				<li><b>{stats.contributors}</b> contributors</li>
				<li><b>{stats.mergedPrs}</b> merged pull requests</li>
			</ul>
		</div>
		<Window title="Getting started - Winter of Code">
			<div class="as">
				<ol class="as-side">
					<li class="ok">Sign in with GitHub</li>
					<li class="cur">Pick a project</li>
					<li>Claim an issue</li>
					<li>Open a pull request</li>
					<li>Get it reviewed</li>
					<li>Merge and score</li>
				</ol>
				<div class="as-main">
					<div class="as-head"><span class="as-n">2</span><div><h2>Pick a project</h2><p class="fg3">Step 2 of 6</p></div></div>
					<div class="as-body">
						{#each data.featured?.slice(0, 3) ?? [] as p}
							<a class="opt" href="/projects/{p.owner}/{p.repo}">
								<span class="pcell fill"><b>{p.owner}/{p.repo}</b><small>{p.tagline}</small></span>
								<Badge difficulty={p.difficulty} />
							</a>
						{:else}
							<p class="fg2">Projects appear here once mentors list them.</p>
						{/each}
					</div>
					<div class="as-foot"><Button href="/apply/project">Propose a project</Button><Button variant="def" href="/projects">Browse all</Button></div>
				</div>
			</div>
		</Window>
	</div>
</div>

<section class="sec" aria-labelledby="how">
	<div class="wrap">
		<div class="sh"><div><p class="eb">How it works</p><h2 id="how">From first issue to merged in five steps</h2></div></div>
		<ol class="steps">
			{#each steps as [h, p], i}<li class="step"><span class="n">0{i + 1}</span><h3>{h}</h3><p>{p}</p></li>{/each}
		</ol>
	</div>
</section>

<section class="sec band" aria-labelledby="proj">
	<div class="wrap">
		<div class="sh">
			<div><p class="eb">Projects</p><h2 id="proj">OSDC projects and community picks</h2><p class="sub">Club projects from github.com/osdc plus community repos. Mentors can propose their own.</p></div>
			<div class="row"><Button href="/apply/project">Propose a project</Button><Button href="/projects">See all projects</Button></div>
		</div>
		<div class="cards">
			{#each data.featured ?? [] as p}<ProjectCard {p} />{:else}<p class="fg2">No approved projects yet.</p>{/each}
		</div>
	</div>
</section>

<section class="sec" id="timeline" aria-labelledby="tl">
	<div class="wrap duo">
		<div>
			<p class="eb">Timeline</p><h2 id="tl">{data.season?.name ?? 'This season'}</h2>
			<div style="margin-top:22px"><Frame flat>
				<TreeView rs={false} label="Season dates" cols={['Date', 'What happens']} rows={tl}>
					{#snippet row(e)}<tr class={e.days > 0 ? '' : 'fg3'}><td class="mono">{fmtDate(e.date)}</td><td>{e.label}</td></tr>{/snippet}
				</TreeView>
			</Frame></div>
			{#if span}<div style="margin-top:18px"><Progress label="Season progress" value={prog} right={prog <= 0 ? `Starts ${fmtDate(tl[0].date)}` : undefined} /></div>{/if}
		</div>
		<div class="col" id="roles">
			<Frame class="role"><h3>For contributors</h3><ul><li>Any year, any branch, any level</li><li>Work on real issues with a mentor</li><li>Points and certificates. Prizes: TBD</li></ul><div class="row"><Button variant="def" href="/apply/contributor">Apply as contributor</Button><Button href="/guides/participant.pdf">Participant guide</Button></div></Frame>
			<Frame class="role"><h3>For mentors</h3><ul><li>Bring your own repo or adopt an OSDC one</li><li>Approve claims and review PRs in one inbox</li><li>About 2 hours a week</li></ul><div class="row"><Button variant="red" href="/apply/mentor">Become a mentor</Button><Button href="/apply/project">Propose a project</Button><Button href="/guides/mentor.pdf">Mentor guide</Button></div></Frame>
		</div>
	</div>
</section>

<section class="sec band" id="faq" aria-labelledby="fq">
	<div class="wrap faq">
		<div>
			<p class="eb">FAQ</p><h2 id="fq" style="margin-bottom:16px">Questions</h2>
			{#each faq as [q, a], i}<details class="ex" open={i === 0}><summary>{q}</summary><p>{a}</p></details>{/each}
		</div>
		<div class="col">
			<Frame title="Top contributors" extra={'points'}>
				<TreeView rs={false} label="Top contributors" cols={['#', 'Contributor', { label: 'Points', num: true }]} rows={data.leaderboard?.slice(0, 5) ?? []} empty="No merged pull requests yet.">
					{#snippet row(r, i)}<tr><td class="mono fg3">{i + 1}</td><td><span class="row"><Avatar login={r.login} />{r.login}</span></td><td class="num">{r.points}</td></tr>{/snippet}
				</TreeView>
				<div class="status"><a href="/leaderboard">Full leaderboard</a></div>
			</Frame>
			<Frame title="Still stuck?"><div class="fb g"><p class="fg2">Ask in the Winter of Code channel on the OSDC Discord. Mentors answer there every evening.</p><Button href="https://osdc.dev">Visit osdc.dev</Button></div></Frame>
		</div>
	</div>
</section>

<footer class="foot"><div class="wrap foot-g"><span><b>OSDC Winter of Code</b> · Open Source Developers Community</span><span class="row"><a href="/guides/participant.pdf">Participant guide</a><a href="/guides/mentor.pdf">Mentor guide</a><a href="https://github.com/osdc/woc">Source on GitHub</a></span></div></footer>
