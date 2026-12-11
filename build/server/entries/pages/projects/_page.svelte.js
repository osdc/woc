import { a as derived, d as attr, l as stringify, n as attr_style, o as ensure_array_like, p as escape_html, s as head } from "../../../chunks/server2.js";
import { t as page } from "../../../chunks/state.js";
import { n as DIFF, o as initials, s as langColor, t as Avatar } from "../../../chunks/Avatar.js";
import { t as Badge } from "../../../chunks/Badge.js";
import { t as Button } from "../../../chunks/Button.js";
import { t as Lang } from "../../../chunks/Lang.js";
import { t as TreeView } from "../../../chunks/TreeView.js";
// src/routes/projects/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data } = $$props;
		const all = derived(() => data.projects ?? []);
		let q = page.url.searchParams.get("owner") ?? "";
		let lang = "";
		let diff = "";
		let src = "";
		let view = "list";
		const lead = (p) => p.language.split(/[\s·/]/)[0];
		const langs = derived(() => [...new Set(all().map(lead))].sort());
		const shown = derived(() => all().filter((p) => (!q || `${p.owner} ${p.repo} ${p.tagline} ${p.language} ${p.stack}`.toLowerCase().includes(q.toLowerCase())) && (!src || p.source === src)));
		const cats = derived(() => [
			[
				"",
				"All projects",
				all().length
			],
			[
				"org",
				"OSDC org",
				all().filter((p) => p.source === "org").length
			],
			[
				"community",
				"Community",
				all().filter((p) => p.source === "community").length
			]
		]);
		const go = (p) => `/projects/${p.owner}/${p.repo}`;
		head("rqn88j", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Projects - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><h1 class="sr">Projects</h1> <div class="frame"><div class="toolbar"><label class="entry"><span class="sr">Search projects</span><input type="search"${attr("value", q)} placeholder="Search projects, languages, stacks"/></label> <label class="cb"><span class="sr">Language</span>`);
		$$renderer.select({ value: lang }, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`Any language`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array = ensure_array_like(langs());
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let l = each_array[$$index];
				$$renderer.option({}, l);
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</label> <label class="cb"><span class="sr">Difficulty</span>`);
		$$renderer.select({ value: diff }, ($$renderer) => {
			$$renderer.option({ value: "" }, ($$renderer) => {
				$$renderer.push(`Any difficulty`);
			});
			$$renderer.push(`<!--[-->`);
			const each_array_1 = ensure_array_like(Object.entries(DIFF));
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let [k, d] = each_array_1[$$index_1];
				$$renderer.option({ value: k }, ($$renderer) => {
					$$renderer.push(`${escape_html(d.label)}`);
				});
			}
			$$renderer.push(`<!--]-->`);
		});
		$$renderer.push(`</label> <span class="seg" role="group" aria-label="Source"><!--[-->`);
		const each_array_2 = ensure_array_like([
			["", "All"],
			["org", "OSDC"],
			["community", "Community"]
		]);
		for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
			let [v, l] = each_array_2[$$index_2];
			Button($$renderer, {
				on: src === v,
				"aria-pressed": src === v,
				onclick: () => src = v,
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(l)}`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></span> <span class="fill"></span> <span class="seg" role="group" aria-label="View"><!--[-->`);
		const each_array_3 = ensure_array_like([["list", "List"], ["grid", "Grid"]]);
		for (let $$index_3 = 0, $$length = each_array_3.length; $$index_3 < $$length; $$index_3++) {
			let [v, l] = each_array_3[$$index_3];
			Button($$renderer, {
				on: view === v,
				"aria-pressed": view === v,
				onclick: () => view = v,
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(l)}`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></span> `);
		Button($$renderer, {
			variant: "def",
			href: "/apply/project",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Propose a project`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> <div class="split"><nav class="side" aria-label="Filters"><h4>Browse</h4> <!--[-->`);
		const each_array_4 = ensure_array_like(cats());
		for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
			let [v, l, n] = each_array_4[$$index_4];
			$$renderer.push(`<button${attr("aria-pressed", src === v)}>${escape_html(l)}<span class="c">${escape_html(n)}</span></button>`);
		}
		$$renderer.push(`<!--]--> <h4>Languages</h4> <!--[-->`);
		const each_array_5 = ensure_array_like(langs());
		for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
			let l = each_array_5[$$index_5];
			$$renderer.push(`<button${attr("aria-pressed", lang === l)}><span class="lng"${attr_style(`--c:${stringify(langColor(l))}`)}></span>${escape_html(l)}<span class="c">${escape_html(all().filter((p) => lead(p) === l).length)}</span></button>`);
		}
		$$renderer.push(`<!--]--></nav> <div>`);
		if (view === "list") {
			$$renderer.push("<!--[0-->");
			{
				function row($$renderer, p) {
					$$renderer.push(`<tr><td><a class="pcell"${attr("href", go(p))}><b>${escape_html(p.owner)}/${escape_html(p.repo)}</b><small>${escape_html(p.tagline)}</small></a></td><td>`);
					Lang($$renderer, { lang: p.language });
					$$renderer.push(`<!----></td><td>`);
					Badge($$renderer, { difficulty: p.difficulty });
					$$renderer.push(`<!----></td><td class="num">${escape_html(p.openIssues)}<span class="sr">open issues</span></td><td class="hm"><span class="row"${attr("title", p.mentors.join(", "))}><!--[-->`);
					const each_array_6 = ensure_array_like(p.mentors);
					for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) {
						let m = each_array_6[$$index_6];
						Avatar($$renderer, { login: m });
					}
					$$renderer.push(`<!--]--></span></td><td class="num hm">${escape_html(p.stars)} stars</td></tr>`);
				}
				TreeView($$renderer, {
					label: "Projects",
					rows: shown(),
					empty: "No project matches these filters.",
					cols: [
						"Project",
						"Language",
						"Difficulty",
						{
							label: "Open issues",
							num: true
						},
						{
							label: "Mentors",
							hide: true
						},
						{
							label: "Stars",
							num: true,
							hide: true
						}
					],
					row,
					$$slots: { row: true }
				});
			}
		} else {
			$$renderer.push(`<!--[-1--><div class="iv">`);
			const each_array_7 = ensure_array_like(shown());
			if (each_array_7.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index_7 = 0, $$length = each_array_7.length; $$index_7 < $$length; $$index_7++) {
					let p = each_array_7[$$index_7];
					$$renderer.push(`<a${attr("href", go(p))}><span class="mono-tile" aria-hidden="true">${escape_html(initials(p.repo))}</span><b>${escape_html(p.repo)}</b><small>${escape_html(p.language)} · ${escape_html(p.openIssues)} open</small></a>`);
				}
			} else $$renderer.push(`<!--[!--><p class="empty">No project matches these filters.</p>`);
			$$renderer.push(`<!--]--> <a href="/apply/project"><span class="mono-tile" aria-hidden="true">+</span><b>Propose</b><small>your project</small></a></div>`);
		}
		$$renderer.push(`<!--]--></div></div> <div class="status"><span>Showing ${escape_html(shown().length)} of ${escape_html(all().length)} projects · ${escape_html(shown().reduce((a, p) => a + p.openIssues, 0))} open issues</span><span>Synced from GitHub</span></div></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map