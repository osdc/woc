<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import type { Question } from '#lib/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Progress from '#lib/ui/Progress.svelte';
	import Window from '#lib/ui/Window.svelte';

	type Value = string | number | string[];
	let { data, form } = $props();
	const qs = $derived<Question[]>(data.schema.questions);
	const n = $derived(qs.length);
	const filled = (v: Value | undefined) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '');
	const init = () => {
		const d = { ...data.draft } as Record<string, Value>;
		const i = data.schema.questions.findIndex((x: Question) => !filled(d[x.id]));
		return { d, i: i < 0 ? data.schema.questions.length : i };
	};
	const start = init();
	const answers = $state(start.d);
	let step = $state(start.i);
	const q = $derived(qs[step]);
	const done = $derived(qs.filter((x) => filled(answers[x.id])).length);
	let error = $state('');
	let saved = $state<'' | 'saving' | 'saved' | 'failed'>('');
	let body = $state<HTMLElement>();
	const timers: Record<string, ReturnType<typeof setTimeout>> = {};

	async function save(id: string) {
		delete timers[id];
		saved = 'saving';
		const r = await fetch(`/api/forms/${data.schema.id}/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ questionId: id, value: answers[id] }) }).catch(() => null);
		saved = r?.ok ? 'saved' : 'failed';
	}
	function queue(id: string) {
		error = '';
		clearTimeout(timers[id]);
		timers[id] = setTimeout(() => save(id), 400);
	}
	const flush = () => Promise.all(Object.keys(timers).map((id) => (clearTimeout(timers[id]), save(id))));

	async function go(to: number) {
		error = '';
		step = Math.max(0, Math.min(n, to));
		await tick();
		body?.querySelector<HTMLElement>('input,textarea,button[type=submit]')?.focus();
	}

	function next() {
		if (!q) return;
		const el = body?.querySelector<HTMLInputElement>('input[type=url],input[type=email]');
		if (q.required && !filled(answers[q.id])) error = 'This question needs an answer.';
		else if (el && !el.checkValidity()) error = el.validationMessage;
		else go(step + 1);
	}

	const otherOf = (x: Question) => {
		const v = answers[x.id];
		const known = (o: unknown) => x.options?.includes(o as string);
		return (Array.isArray(v) ? v.find((o) => !known(o)) : typeof v === 'string' && !known(v) ? v : '') ?? '';
	};
	function setOther(x: Question, text: string) {
		const v = answers[x.id];
		if (x.type === 'choice') answers[x.id] = text;
		else {
			const kept = (Array.isArray(v) ? v : []).filter((o) => x.options?.includes(o));
			answers[x.id] = text ? [...kept, text] : kept;
		}
		queue(x.id);
	}
	let advance: ReturnType<typeof setTimeout>;
	function pick(e: MouseEvent) {
		clearTimeout(advance);
		if (e.detail > 0) advance = setTimeout(next, 220);
	}

	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing || t.closest('button,a,summary,header') || step === n || data.submitted || form?.success) return;
		e.preventDefault();
		next();
	}

	const show = (v: Value | undefined) => (Array.isArray(v) ? v.join(', ') : filled(v) ? String(v) : 'No answer');
	const placeholder = { short: 'Type your answer', long: 'Type your answer', url: 'https://', email: 'you@example.com' } as Record<string, string>;
	if (typeof window !== 'undefined') queueMicrotask(() => go(step));
</script>

<svelte:window onkeydown={key} />

<svelte:head><title>{data.schema.title} - OSDC Winter of Code</title></svelte:head>

<div class="wrap app fit" style="max-width:960px">
	<div><p class="eb">Application</p><h1 style="margin:0 0 6px;font-size:clamp(26px,3vw,36px)">{data.schema.title}</h1><p class="sub">{data.schema.intro}</p></div>

	{#if data.submitted || form?.success}
		<Window title="{data.schema.title} - done">
			<div class="done">
				<span class="as-n" aria-hidden="true">&#10003;</span>
				<div class="col" style="gap:12px">
					<h2 style="font-size:20px">Thank you, your answers are in.</h2>
					<p class="fg2">The OSDC core team reads every submission. You will hear back on GitHub and by email. Meanwhile you can browse projects and pick issues.</p>
					<div class="row">{#if data.schema.id === 'project'}<Button variant="def" href="/apply/project" data-sveltekit-reload>Propose another project</Button>{/if}<Button variant={data.schema.id === 'project' ? '' : 'def'} href="/projects">Browse projects</Button><Button href="/dashboard">Open dashboard</Button></div>
				</div>
			</div>
		</Window>
	{:else}
		<Window title={data.schema.title}>
			<div class="as">
				<ol class="as-side qsteps">
					{#each qs as x, i}
						<li class={[i === step && 'cur', i !== step && filled(answers[x.id]) && 'ok']}><button onclick={() => go(i)} aria-current={i === step ? 'step' : undefined}>{i + 1}. {x.label}</button></li>
					{/each}
					<li class={step === n ? 'cur' : ''}><button onclick={() => go(n)}>Review and submit</button></li>
				</ol>
				<div class="as-main" role="group" aria-labelledby="qh">
					<div class="as-head">
						<span class="as-n" aria-hidden="true">{step < n ? step + 1 : '✓'}</span>
						<div>
							<h2 id="qh">{#if q}{q.label}{#if q.required}<span class="fg3" style="font-weight:400">&nbsp;&middot; required</span>{/if}{:else}Review your answers{/if}</h2>
							<p class="fg3">{q ? (q.help ?? `Question ${step + 1} of ${n}`) : 'Check everything, then submit once.'}</p>
						</div>
					</div>
					<div class="as-body" bind:this={body} oninput={() => q && queue(q.id)}>
						{#if q}
							{#if q.type === 'long'}
								<textarea class="entry" aria-labelledby="qh" bind:value={answers[q.id]} placeholder={placeholder.long} aria-describedby="hint" aria-invalid={!!error}></textarea>
							{:else if q.type === 'choice' || q.type === 'multi'}
								{@const other = otherOf(q)}
								<fieldset class={['opts', (q.options?.length ?? 0) > 8 && 'many']} aria-labelledby="qh">
									{#each q.options ?? [] as o}
										<label class="opt">
											{#if q.type === 'choice'}<input type="radio" name={q.id} value={o} bind:group={answers[q.id]} onclick={pick} />
											{:else}<input type="checkbox" value={o} checked={(answers[q.id] as string[] | undefined)?.includes(o)} onchange={(e) => { const cur = (answers[q.id] as string[] | undefined) ?? []; answers[q.id] = e.currentTarget.checked ? [...cur, o] : cur.filter((x) => x !== o); }} />{/if}
											{o}
										</label>
									{/each}
									{#if q.other}
										<label class="opt other">
											<input type={q.type === 'choice' ? 'radio' : 'checkbox'} checked={!!other} tabindex="-1" onchange={(e) => { if (!e.currentTarget.checked) setOther(q, ''); else e.currentTarget.closest('label')?.querySelector<HTMLInputElement>('input[type=text]')?.focus(); }} />
											<input type="text" class="entry" value={other} maxlength="80" placeholder="Something else" aria-label="Something else" oninput={(e) => setOther(q, e.currentTarget.value)} />
										</label>
									{/if}
								</fieldset>
							{:else if q.type === 'scale'}
								<fieldset class="opts" aria-labelledby="qh">
																		<div class="scale">{#each Array.from({ length: q.max ?? 5 }, (_, i) => i + 1) as v}<label><input type="radio" name={q.id} value={v} bind:group={answers[q.id]} onclick={pick} /><span>{v}</span></label>{/each}</div>
									<div class="row fg3" style="font-size:13px;max-width:{(q.max ?? 5) * 44}px"><span>Low</span><span class="fill"></span><span>High</span></div>
								</fieldset>
							{:else}
								<input class="entry" aria-labelledby="qh" type={q.type === 'short' ? 'text' : q.type} bind:value={answers[q.id]} placeholder={placeholder[q.type]} autocomplete={q.type === 'email' ? 'email' : 'off'} aria-describedby="hint" aria-invalid={!!error} />
							{/if}
							{#if error}<p class="err" role="alert">{error}</p>{/if}
							<p class="fg3" id="hint" style="font-size:13px">Press <span class="kbd">Enter</span> to continue{q.type === 'long' ? ', Shift + Enter for a new line' : ''}.</p>
						{:else}
							<dl class="rv">
								{#each qs as x, i}<dt>{i + 1}. {x.label}</dt><dd class={filled(answers[x.id]) ? '' : 'fg3'}>{show(answers[x.id])}{#if form?.errors?.[x.id]}<span class="err" style="display:block">{form.errors[x.id]}</span>{/if}</dd><Button size="sm" onclick={() => go(i)} aria-label="Edit answer {i + 1}">Edit</Button>{/each}
							</dl>
							{#if form?.errors}<Notice tone="bad">Some answers need fixing. See the notes above.</Notice>{/if}
							{@const missing = qs.filter((x) => x.required && !filled(answers[x.id]))}
							{#if missing.length}<Notice tone="bad">{missing.length} required {missing.length === 1 ? 'question has' : 'questions have'} no answer yet.</Notice>{/if}
							<form method="POST" action="?/submit" id="submit" use:enhance={async () => { await flush(); }}>
								<input type="hidden" name="answers" value={JSON.stringify(answers)} />
							</form>
						{/if}
					</div>
					<div class="as-foot">
						<div class="fill" style="min-width:160px"><Progress label="{done} of {n} answered" right={saved === 'saving' ? 'Saving' : saved === 'saved' ? 'Saved' : saved === 'failed' ? 'Not saved, check your connection' : undefined} value={done / Math.max(1, n)} /></div>
						<Button onclick={() => go(step - 1)} disabled={step === 0}>Back</Button>
						{#if q}<Button variant="def" onclick={next}>{step === n - 1 ? 'Review' : 'Next'}</Button>
						{:else}<Button variant="def" type="submit" form="submit" disabled={qs.some((x) => x.required && !filled(answers[x.id]))}>Submit</Button>{/if}
					</div>
				</div>
			</div>
		</Window>
	{/if}
</div>
