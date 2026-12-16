import { a as derived, d as attr, i as bind_props, l as stringify, o as ensure_array_like, p as escape_html, s as head } from "../../../../../chunks/server2.js";
import "../../../../../chunks/forms2.js";
import { t as page } from "../../../../../chunks/state.js";
import { c as ptsText, t as Avatar } from "../../../../../chunks/Avatar.js";
import { t as Badge } from "../../../../../chunks/Badge.js";
import { t as Button } from "../../../../../chunks/Button.js";
import { t as Frame } from "../../../../../chunks/Frame.js";
import { t as Lang } from "../../../../../chunks/Lang.js";
import { t as Notice } from "../../../../../chunks/Notice.js";
import { t as TreeView } from "../../../../../chunks/TreeView.js";
// src/lib/ui/Tabs.svelte
function Tabs($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { tabs, value = void 0, panel } = $$props;
		$$renderer.push(`<div class="tabs" role="tablist" tabindex="-1"><!--[-->`);
		const each_array = ensure_array_like(tabs);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [id, label] = each_array[$$index];
			$$renderer.push(`<button class="tab" role="tab"${attr("id", `tab-${stringify(id)}`)}${attr("aria-selected", value === id)}${attr("aria-controls", panel)}${attr("tabindex", value === id ? 0 : -1)}>${escape_html(label)}</button>`);
		}
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, { value });
	});
}
// src/routes/projects/[owner]/[repo]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const p = derived(() => data.project);
		const issues = derived(() => data.issues ?? []);
		const mine = derived(() => new Map((data.myClaims ?? []).map((c) => [c.issueId, c])));
		const open = derived(() => issues().filter((i) => i.state === "open"));
		let tab = "issues";
		let busy = null;
		const status = (i) => {
			const c = mine().get(i.id);
			if (c?.status === "pending") return ["sky", "Claim requested"];
			if (c?.status === "approved") return ["ok", "Assigned to you"];
			if (i.state === "closed") return ["mute", "Closed"];
			if (i.claimedBy) return ["mute", `Claimed · ${i.claimedBy}`];
			if (i.githubAssignees.length) return ["mute", `Already assigned on GitHub · ${i.githubAssignees.map((login) => `@${login}`).join(", ")}`];
			return ["mute", "Open"];
		};
		const claimable = (i) => i.state === "open" && !i.claimedBy && !i.githubAssignees.length && !["pending", "approved"].includes(mine().get(i.id)?.status ?? "");
		function people($$renderer) {
			$$renderer.push(`<div class="fb ppl">`);
			const each_array = ensure_array_like(p().mentors);
			if (each_array.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
					let m = each_array[$$index];
					$$renderer.push(`<div>`);
					Avatar($$renderer, { login: m });
					$$renderer.push(`<!----><span><b>${escape_html(m)}</b><small>Mentor</small></span></div>`);
				}
			} else $$renderer.push(`<!--[!--><p class="fg3">No mentor assigned yet.</p>`);
			$$renderer.push(`<!--]--></div>`);
		}
		let $$settled = true;
		let $$inner_renderer;
		function $$render_inner($$renderer) {
			head("zodufk", $$renderer, ($$renderer) => {
				$$renderer.title(($$renderer) => {
					$$renderer.push(`<title>${escape_html(p().owner)}/${escape_html(p().repo)} - OSDC Winter of Code</title>`);
				});
			});
			$$renderer.push(`<div class="wrap app"><div class="frame"><nav class="path" aria-label="Location">`);
			Button($$renderer, {
				size: "sm",
				href: "/projects",
				children: ($$renderer) => {
					$$renderer.push(`<!---->Projects`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!---->`);
			Button($$renderer, {
				size: "sm",
				href: `/projects?owner=${stringify(p().owner)}`,
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(p().owner)}`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!---->`);
			Button($$renderer, {
				size: "sm",
				href: `/projects/${stringify(p().owner)}/${stringify(p().repo)}`,
				"aria-current": "page",
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(p().repo)}`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></nav> <div class="dh"><span class="mono-tile" aria-hidden="true">${escape_html(p().repo.slice(0, 2).toUpperCase())}</span> <div><h1>${escape_html(p().repo)}</h1> <p>${escape_html(p().tagline)}</p> <div class="row">`);
			Lang($$renderer, { lang: p().language });
			$$renderer.push(`<!----><span>${escape_html(p().stars)} stars</span><span>${escape_html(open().length)} open of ${escape_html(issues().length)} issues</span>`);
			Badge($$renderer, { difficulty: p().difficulty });
			$$renderer.push(`<!----></div></div> <div class="row">`);
			Button($$renderer, {
				href: `https://github.com/${stringify(p().owner)}/${stringify(p().repo)}`,
				children: ($$renderer) => {
					$$renderer.push(`<!---->View on GitHub`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!---->`);
			if (data.mentorAsk === "can") {
				$$renderer.push(`<!--[0--><form method="POST" action="?/mentor">`);
				Button($$renderer, {
					children: ($$renderer) => {
						$$renderer.push(`<!---->Mentor this project`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form>`);
			} else if (data.mentorAsk === "pending") {
				$$renderer.push("<!--[1-->");
				Button($$renderer, {
					disabled: true,
					children: ($$renderer) => {
						$$renderer.push(`<!---->Mentor request sent`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
			Button($$renderer, {
				variant: "def",
				onclick: () => tab = "issues",
				children: ($$renderer) => {
					$$renderer.push(`<!---->Claim an issue`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----></div></div> `);
			if (form?.message || form?.success) {
				$$renderer.push(`<!--[0--><div style="margin:0 20px 14px">`);
				if (form?.message) {
					$$renderer.push("<!--[0-->");
					Notice($$renderer, {
						tone: "bad",
						children: ($$renderer) => {
							$$renderer.push(`<!---->${escape_html(form.message)}`);
						},
						$$slots: { default: true }
					});
				} else if (form?.asked) {
					$$renderer.push("<!--[1-->");
					Notice($$renderer, {
						tone: "ok",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Request sent. The project's mentors got an email, and you will get one when they decide.`);
						},
						$$slots: { default: true }
					});
				} else {
					$$renderer.push("<!--[-1-->");
					{
						function action($$renderer) {
							Button($$renderer, {
								size: "sm",
								href: "/dashboard",
								children: ($$renderer) => {
									$$renderer.push(`<!---->Open dashboard`);
								},
								$$slots: { default: true }
							});
						}
						Notice($$renderer, {
							tone: "ok",
							action,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Claim sent to the mentor. Now leave a short comment on the GitHub issue, so you can be assigned there once it is approved.`);
							},
							$$slots: {
								action: true,
								default: true
							}
						});
					}
				}
				$$renderer.push(`<!--]--></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			Tabs($$renderer, {
				panel: "ptab",
				tabs: [
					["issues", `Issues (${issues().length})`],
					["about", "About"],
					["mentors", "Mentors"],
					["contrib", "How to contribute"]
				],
				get value() {
					return tab;
				},
				set value($$value) {
					tab = $$value;
					$$settled = false;
				}
			});
			$$renderer.push(`<!----> <div class="dg"><div class="frame flat" role="tabpanel" id="ptab"${attr("aria-labelledby", `tab-${stringify(tab)}`)}>`);
			if (tab === "issues") {
				$$renderer.push("<!--[0-->");
				{
					function row($$renderer, i) {
						const [tone, text] = status(i);
						$$renderer.push(`<tr><td class="mono fg3">#${escape_html(i.number)}</td><td><a${attr("href", i.url)}>${escape_html(i.title)}</a></td><td>`);
						if (i.difficulty) {
							$$renderer.push("<!--[0-->");
							Badge($$renderer, {
								difficulty: i.difficulty,
								points: true
							});
						} else $$renderer.push(`<!--[-1--><span class="sr">No difficulty label</span>`);
						$$renderer.push(`<!--]--></td><td>`);
						Badge($$renderer, {
							tone,
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(text)}`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></td><td class="num">`);
						if (!page.data.user) {
							$$renderer.push("<!--[0-->");
							if (claimable(i)) {
								$$renderer.push("<!--[0-->");
								Button($$renderer, {
									size: "sm",
									href: "/login/github",
									"data-sveltekit-reload": true,
									children: ($$renderer) => {
										$$renderer.push(`<!---->Sign in to claim`);
									},
									$$slots: { default: true }
								});
							} else $$renderer.push("<!--[-1-->");
							$$renderer.push(`<!--]-->`);
						} else {
							$$renderer.push(`<!--[-1--><form method="POST" action="?/claim"><input type="hidden" name="issueId"${attr("value", i.id)}/> `);
							Button($$renderer, {
								size: "sm",
								variant: claimable(i) ? "def" : "",
								disabled: !claimable(i) || busy === i.id,
								"aria-label": `Claim issue #${stringify(i.number)}`,
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(mine().get(i.id)?.status === "pending" ? "Requested" : busy === i.id ? "Sending" : "Claim")}`);
								},
								$$slots: { default: true }
							});
							$$renderer.push(`<!----></form>`);
						}
						$$renderer.push(`<!--]--></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Issues",
						rows: issues(),
						empty: "No issues synced yet.",
						cols: [
							{
								label: "Number",
								sr: true
							},
							"Issue",
							"Difficulty",
							"Status",
							{
								label: "Action",
								sr: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
			} else if (tab === "about") $$renderer.push(`<!--[1--><div class="fb g" style="max-width:70ch"><p style="white-space:pre-line">${escape_html(p().description || p().tagline)}</p><p class="fg2">Points: ${escape_html(ptsText(data.rules))}. Mentors set the difficulty label before an issue opens for claims.</p></div>`);
			else if (tab === "mentors") {
				$$renderer.push("<!--[2-->");
				people($$renderer);
			} else {
				$$renderer.push(`<!--[-1--><div class="fb g" style="max-width:70ch"><p>1. Fork the repo and set it up locally.</p>`);
				if (p().setup) $$renderer.push(`<!--[0--><pre class="code">${escape_html(p().setup)}</pre>`);
				else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--><p>2. Claim an issue here and wait for the mentor to approve it.</p><p>3. Open a pull request whose description says <span class="mono">Fixes #number</span>.</p><p>4. Points land on the leaderboard when it is merged.</p></div>`);
			}
			$$renderer.push(`<!--]--></div> <div class="col">`);
			Frame($$renderer, {
				flat: true,
				title: "About",
				children: ($$renderer) => {
					$$renderer.push(`<div class="fb"><dl class="kv"><dt>Repo</dt><dd class="mono">${escape_html(p().owner)}/${escape_html(p().repo)}</dd><dt>Stack</dt><dd>${escape_html(p().stack || p().language)}</dd><dt>Source</dt><dd>${escape_html(p().source === "org" ? "OSDC org" : "Community")}</dd></dl></div>`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			Frame($$renderer, {
				flat: true,
				title: "Mentors",
				children: ($$renderer) => {
					people($$renderer);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----> `);
			if (p().setup) {
				$$renderer.push("<!--[0-->");
				Frame($$renderer, {
					flat: true,
					title: "Set up",
					children: ($$renderer) => {
						$$renderer.push(`<div class="fb"><pre class="code">${escape_html(p().setup)}</pre></div>`);
					},
					$$slots: { default: true }
				});
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div></div></div></div>`);
		}
		do {
			$$settled = true;
			$$inner_renderer = $$renderer.copy();
			$$render_inner($$inner_renderer);
		} while (!$$settled);
		$$renderer.subsume($$inner_renderer);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map