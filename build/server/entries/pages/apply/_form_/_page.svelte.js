import { a as derived, d as attr, f as clsx, l as stringify, n as attr_style, o as ensure_array_like, p as escape_html, s as head, t as attr_class } from "../../../../chunks/server2.js";
import "../../../../chunks/forms2.js";
import { t as tick } from "../../../../chunks/index-server.js";
import { t as Button } from "../../../../chunks/Button.js";
import { t as Notice } from "../../../../chunks/Notice.js";
import { t as Progress } from "../../../../chunks/Progress.js";
import { t as Window } from "../../../../chunks/Window.js";
// src/routes/apply/[form]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const qs = derived(() => data.schema.questions);
		const n = derived(() => qs().length);
		const filled = (v) => Array.isArray(v) ? v.length > 0 : v !== void 0 && v !== "";
		const init = () => {
			const d = { ...data.draft };
			const i = data.schema.questions.findIndex((x) => !filled(d[x.id]));
			return {
				d,
				i: i < 0 ? data.schema.questions.length : i
			};
		};
		const start = init();
		const answers = start.d;
		let step = start.i;
		const q = derived(() => qs()[step]);
		const done = derived(() => qs().filter((x) => filled(answers[x.id])).length);
		let error = "";
		async function go(to) {
			error = "";
			step = Math.max(0, Math.min(n(), to));
			await /* @__PURE__ */ tick();
		}
		function next() {
			if (!q()) return;
			if (q().required && !filled(answers[q().id])) error = "This question needs an answer.";
			else go(step + 1);
		}
		const otherOf = (x) => {
			const v = answers[x.id];
			const known = (o) => x.options?.includes(o);
			return (Array.isArray(v) ? v.find((o) => !known(o)) : typeof v === "string" && !known(v) ? v : "") ?? "";
		};
		const show = (v) => Array.isArray(v) ? v.join(", ") : filled(v) ? String(v) : "No answer";
		const placeholder = {
			short: "Type your answer",
			long: "Type your answer",
			url: "https://",
			email: "you@example.com"
		};
		if (typeof window !== "undefined") queueMicrotask(() => go(step));
		head("10w7wz0", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(data.schema.title)} - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app fit" style="max-width:960px"><div><p class="eb">Application</p><h1 style="margin:0 0 6px;font-size:clamp(26px,3vw,36px)">${escape_html(data.schema.title)}</h1><p class="sub">${escape_html(data.schema.intro)}</p></div> `);
		if (data.submitted || form?.success) {
			$$renderer.push("<!--[0-->");
			Window($$renderer, {
				title: `${stringify(data.schema.title)} - done`,
				children: ($$renderer) => {
					$$renderer.push(`<div class="done"><span class="as-n" aria-hidden="true">✓</span> <div class="col" style="gap:12px"><h2 style="font-size:20px">Thank you, your answers are in.</h2> <p class="fg2">The OSDC core team reads every submission. You will hear back on GitHub and by email. Meanwhile you can browse projects and pick issues.</p> <div class="row">`);
					if (data.schema.id === "project") {
						$$renderer.push("<!--[0-->");
						Button($$renderer, {
							variant: "def",
							href: "/apply/project",
							"data-sveltekit-reload": true,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Propose another project`);
							},
							$$slots: { default: true }
						});
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
					Button($$renderer, {
						variant: data.schema.id === "project" ? "" : "def",
						href: "/projects",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Browse projects`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!---->`);
					Button($$renderer, {
						href: "/dashboard",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Open dashboard`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></div></div></div>`);
				},
				$$slots: { default: true }
			});
		} else {
			$$renderer.push("<!--[-1-->");
			Window($$renderer, {
				title: data.schema.title,
				children: ($$renderer) => {
					$$renderer.push(`<div class="as"><ol class="as-side qsteps"><!--[-->`);
					const each_array = ensure_array_like(qs());
					for (let i = 0, $$length = each_array.length; i < $$length; i++) {
						let x = each_array[i];
						$$renderer.push(`<li${attr_class(clsx([i === step && "cur", i !== step && filled(answers[x.id]) && "ok"]))}><button${attr("aria-current", i === step ? "step" : void 0)}>${escape_html(i + 1)}. ${escape_html(x.label)}</button></li>`);
					}
					$$renderer.push(`<!--]--> <li${attr_class(clsx(step === n() ? "cur" : ""))}><button>Review and submit</button></li></ol> <div class="as-main" role="group" aria-labelledby="qh"><div class="as-head"><span class="as-n" aria-hidden="true">${escape_html(step < n() ? step + 1 : "✓")}</span> <div><h2 id="qh">`);
					if (q()) {
						$$renderer.push(`<!--[0-->${escape_html(q().label)}`);
						if (q().required) $$renderer.push(`<!--[0--><span class="fg3" style="font-weight:400"> · required</span>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]-->`);
					} else $$renderer.push(`<!--[-1-->Review your answers`);
					$$renderer.push(`<!--]--></h2> <p class="fg3">${escape_html(q() ? q().help ?? `Question ${step + 1} of ${n()}` : "Check everything, then submit once.")}</p></div></div> <div class="as-body">`);
					if (q()) {
						$$renderer.push("<!--[0-->");
						if (q().type === "long") {
							$$renderer.push(`<!--[0--><textarea class="entry" aria-labelledby="qh"${attr("placeholder", placeholder.long)} aria-describedby="hint"${attr("aria-invalid", !!error)}>`);
							const $$body = escape_html(answers[q().id]);
							if ($$body) $$renderer.push(`${$$body}`);
							$$renderer.push(`</textarea>`);
						} else if (q().type === "choice" || q().type === "multi") {
							$$renderer.push("<!--[1-->");
							const other = otherOf(q());
							$$renderer.push(`<fieldset${attr_class(clsx(["opts", (q().options?.length ?? 0) > 8 && "many"]))} aria-labelledby="qh"><!--[-->`);
							const each_array_1 = ensure_array_like(q().options ?? []);
							for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
								let o = each_array_1[$$index_1];
								$$renderer.push(`<label class="opt">`);
								if (q().type === "choice") $$renderer.push(`<!--[0--><input type="radio"${attr("name", q().id)}${attr("value", o)}${attr("checked", answers[q().id] === o, true)}/>`);
								else $$renderer.push(`<!--[-1--><input type="checkbox"${attr("value", o)}${attr("checked", answers[q().id]?.includes(o), true)}/>`);
								$$renderer.push(`<!--]--> ${escape_html(o)}</label>`);
							}
							$$renderer.push(`<!--]--> `);
							if (q().other) $$renderer.push(`<!--[0--><label class="opt other"><input${attr("type", q().type === "choice" ? "radio" : "checkbox")}${attr("checked", !!other, true)} tabindex="-1"/> <input type="text" class="entry"${attr("value", other)} maxlength="80" placeholder="Something else" aria-label="Something else"/></label>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--></fieldset>`);
						} else if (q().type === "scale") {
							$$renderer.push(`<!--[2--><fieldset class="opts" aria-labelledby="qh"><div class="scale"><!--[-->`);
							const each_array_2 = ensure_array_like(Array.from({ length: q().max ?? 5 }, (_, i) => i + 1));
							for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
								let v = each_array_2[$$index_2];
								$$renderer.push(`<label><input type="radio"${attr("name", q().id)}${attr("value", v)}${attr("checked", answers[q().id] === v, true)}/><span>${escape_html(v)}</span></label>`);
							}
							$$renderer.push(`<!--]--></div> <div class="row fg3"${attr_style(`font-size:13px;max-width:${stringify((q().max ?? 5) * 44)}px`)}><span>Low</span><span class="fill"></span><span>High</span></div></fieldset>`);
						} else $$renderer.push(`<!--[-1--><input class="entry" aria-labelledby="qh"${attr("type", q().type === "short" ? "text" : q().type)}${attr("value", answers[q().id])}${attr("placeholder", placeholder[q().type])}${attr("autocomplete", q().type === "email" ? "email" : "off")} aria-describedby="hint"${attr("aria-invalid", !!error)}/>`);
						$$renderer.push(`<!--]--> `);
						if (error) $$renderer.push(`<!--[0--><p class="err" role="alert">${escape_html(error)}</p>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> <p class="fg3" id="hint" style="font-size:13px">Press <span class="kbd">Enter</span> to continue${escape_html(q().type === "long" ? ", Shift + Enter for a new line" : "")}.</p>`);
					} else {
						$$renderer.push("<!--[-1-->");
						const missing = qs().filter((x) => x.required && !filled(answers[x.id]));
						$$renderer.push(`<dl class="rv"><!--[-->`);
						const each_array_3 = ensure_array_like(qs());
						for (let i = 0, $$length = each_array_3.length; i < $$length; i++) {
							let x = each_array_3[i];
							$$renderer.push(`<dt>${escape_html(i + 1)}. ${escape_html(x.label)}</dt><dd${attr_class(clsx(filled(answers[x.id]) ? "" : "fg3"))}>${escape_html(show(answers[x.id]))}`);
							if (form?.errors?.[x.id]) $$renderer.push(`<!--[0--><span class="err" style="display:block">${escape_html(form.errors[x.id])}</span>`);
							else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]--></dd>`);
							Button($$renderer, {
								size: "sm",
								onclick: () => go(i),
								"aria-label": `Edit answer ${stringify(i + 1)}`,
								children: ($$renderer) => {
									$$renderer.push(`<!---->Edit`);
								},
								$$slots: { default: true }
							});
							$$renderer.push(`<!---->`);
						}
						$$renderer.push(`<!--]--></dl> `);
						if (form?.errors) {
							$$renderer.push("<!--[0-->");
							Notice($$renderer, {
								tone: "bad",
								children: ($$renderer) => {
									$$renderer.push(`<!---->Some answers need fixing. See the notes above.`);
								},
								$$slots: { default: true }
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> `);
						if (missing.length) {
							$$renderer.push("<!--[0-->");
							Notice($$renderer, {
								tone: "bad",
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(missing.length)} required ${escape_html(missing.length === 1 ? "question has" : "questions have")} no answer yet.`);
								},
								$$slots: { default: true }
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> <form method="POST" action="?/submit" id="submit"><input type="hidden" name="answers"${attr("value", JSON.stringify(answers))}/></form>`);
					}
					$$renderer.push(`<!--]--></div> <div class="as-foot"><div class="fill" style="min-width:160px">`);
					Progress($$renderer, {
						label: `${stringify(done())} of ${stringify(n())} answered`,
						right: void 0,
						value: done() / Math.max(1, n())
					});
					$$renderer.push(`<!----></div> `);
					Button($$renderer, {
						onclick: () => go(step - 1),
						disabled: step === 0,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Back`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----> `);
					if (q()) {
						$$renderer.push("<!--[0-->");
						Button($$renderer, {
							variant: "def",
							onclick: next,
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(step === n() - 1 ? "Review" : "Next")}`);
							},
							$$slots: { default: true }
						});
					} else {
						$$renderer.push("<!--[-1-->");
						Button($$renderer, {
							variant: "def",
							type: "submit",
							form: "submit",
							disabled: qs().some((x) => x.required && !filled(answers[x.id])),
							children: ($$renderer) => {
								$$renderer.push(`<!---->Submit`);
							},
							$$slots: { default: true }
						});
					}
					$$renderer.push(`<!--]--></div></div></div>`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map