import { d as attr, l as stringify, o as ensure_array_like, p as escape_html, s as head } from "../../../chunks/server2.js";
import "../../../chunks/forms2.js";
import { t as Avatar } from "../../../chunks/Avatar.js";
import { t as Badge } from "../../../chunks/Badge.js";
import { t as Button } from "../../../chunks/Button.js";
import { t as Frame } from "../../../chunks/Frame.js";
import { t as Notice } from "../../../chunks/Notice.js";
import { t as TreeView } from "../../../chunks/TreeView.js";
// src/routes/admin/+page.svelte
function decide($$renderer, kind, id, name) {
	$$renderer.push(`<span class="row" style="justify-content:flex-end"><form method="POST"${attr("action", `?/approve${stringify(kind)}`)}><input type="hidden" name="id"${attr("value", id)}/>`);
	Button($$renderer, {
		size: "sm",
		variant: "def",
		"aria-label": `Approve ${stringify(name)}`,
		children: ($$renderer) => {
			$$renderer.push(`<!---->Approve`);
		},
		$$slots: { default: true }
	});
	$$renderer.push(`<!----></form> <form method="POST"${attr("action", `?/reject${stringify(kind)}`)}><input type="hidden" name="id"${attr("value", id)}/>`);
	Button($$renderer, {
		size: "sm",
		variant: "red",
		"aria-label": `Reject ${stringify(name)}`,
		children: ($$renderer) => {
			$$renderer.push(`<!---->Reject`);
		},
		$$slots: { default: true }
	});
	$$renderer.push(`<!----></form></span>`);
}
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const exports = [
			"users",
			"submissions",
			"claims",
			"prs"
		];
		head("1jef3w8", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Admin - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><h1 class="sr">Admin</h1> `);
		if (form?.message) {
			$$renderer.push("<!--[0-->");
			Notice($$renderer, {
				tone: "bad",
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(form.message)}`);
				},
				$$slots: { default: true }
			});
		} else if (form?.success) {
			$$renderer.push("<!--[1-->");
			Notice($$renderer, {
				tone: "ok",
				children: ($$renderer) => {
					$$renderer.push(`<!---->Saved.`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="g3"><!--[-->`);
		const each_array = ensure_array_like(Object.entries(data.counts ?? {}));
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [k, v] = each_array[$$index];
			Frame($$renderer, {
				flat: true,
				children: ($$renderer) => {
					$$renderer.push(`<div class="fb"><span class="big">${escape_html(v)}</span><p class="fg2">${escape_html(k.replace(/_/g, " "))}</p></div>`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></div> `);
		Frame($$renderer, {
			title: "Pending mentors",
			extra: `${stringify(data.pendingMentors.length)} waiting`,
			children: ($$renderer) => {
				{
					function row($$renderer, m) {
						$$renderer.push(`<tr><td><a class="row"${attr("href", `https://github.com/${stringify(m.login)}`)}>`);
						Avatar($$renderer, { login: m.login });
						$$renderer.push(`<!---->${escape_html(m.login)}</a></td><td class="hm">${escape_html(m.name ?? "")}</td><td class="num">`);
						decide($$renderer, "Mentor", m.id, m.login);
						$$renderer.push(`<!----></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Pending mentors",
						rows: data.pendingMentors,
						empty: "No mentor applications waiting.",
						cols: [
							"Mentor",
							{
								label: "Name",
								hide: true
							},
							{
								label: "Decision",
								sr: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Proposed projects",
			extra: `${stringify(data.pendingProjects.length)} waiting`,
			children: ($$renderer) => {
				{
					function row($$renderer, p) {
						$$renderer.push(`<tr><td><a class="pcell"${attr("href", `https://github.com/${stringify(p.owner)}/${stringify(p.repo)}`)}><b>${escape_html(p.owner)}/${escape_html(p.repo)}</b><small>${escape_html(p.tagline)}</small></a></td><td class="hm">${escape_html(p.language)}</td><td class="hm">`);
						Badge($$renderer, { difficulty: p.difficulty });
						$$renderer.push(`<!----></td><td class="num">`);
						decide($$renderer, "Project", p.id, `${p.owner}/${p.repo}`);
						$$renderer.push(`<!----></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Proposed projects",
						rows: data.pendingProjects,
						empty: "No project proposals waiting.",
						cols: [
							"Project",
							{
								label: "Language",
								hide: true
							},
							{
								label: "Difficulty",
								hide: true
							},
							{
								label: "Decision",
								sr: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Live projects",
			extra: `${stringify(data.liveProjects.length)} listed`,
			children: ($$renderer) => {
				$$renderer.push(`<form class="fb row" method="POST" action="?/addProject"><label class="entry" style="flex:2 1 220px"><span class="sr">Repository</span><input name="slug" required="" placeholder="owner/repo"/></label> <label class="entry" style="flex:3 1 260px"><span class="sr">Tagline</span><input name="tagline" placeholder="Tagline (defaults to the GitHub description)"/></label> <label class="entry" style="flex:1 1 160px"><span class="sr">Stack</span><input name="stack" placeholder="Stack"/></label> <label class="cb"><span class="sr">Difficulty</span><select name="difficulty">`);
				$$renderer.option({}, ($$renderer) => {
					$$renderer.push(`easy`);
				});
				$$renderer.option({ selected: true }, ($$renderer) => {
					$$renderer.push(`medium`);
				});
				$$renderer.option({}, ($$renderer) => {
					$$renderer.push(`hard`);
				});
				$$renderer.push(`</select></label> `);
				Button($$renderer, {
					variant: "def",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Add project`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> `);
				{
					function row($$renderer, p) {
						$$renderer.push(`<tr><td><a class="pcell"${attr("href", `https://github.com/${stringify(p.owner)}/${stringify(p.repo)}`)}><b>${escape_html(p.owner)}/${escape_html(p.repo)}</b><small>${escape_html(p.tagline)}</small></a></td><td class="hm">${escape_html(p.language)}</td><td class="hm">`);
						Badge($$renderer, { difficulty: p.difficulty });
						$$renderer.push(`<!----></td><td class="num"><form method="POST" action="?/rejectProject"><input type="hidden" name="id"${attr("value", p.id)}/>`);
						Button($$renderer, {
							size: "sm",
							variant: "red",
							"aria-label": `Remove ${stringify(p.owner)}/${stringify(p.repo)}`,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Remove`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></form></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Live projects",
						rows: data.liveProjects,
						empty: "No projects listed yet.",
						cols: [
							"Project",
							{
								label: "Language",
								hide: true
							},
							{
								label: "Difficulty",
								hide: true
							},
							{
								label: "Remove",
								sr: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
				$$renderer.push(`<!---->`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Recover released points",
			extra: `${stringify(data.releasedClaims.length)} available`,
			children: ($$renderer) => {
				{
					function row($$renderer, c) {
						$$renderer.push(`<tr><td>${escape_html(c.repo)}#${escape_html(c.number)} ${escape_html(c.title)}</td><td>${escape_html(c.contributor)}</td><td>${escape_html(c.state === "closed" ? "Issue closed" : "PR merged")}</td><td class="num"><form method="POST" action="?/recoverClaim"><input type="hidden" name="id"${attr("value", c.id)}/>`);
						Button($$renderer, {
							size: "sm",
							variant: "def",
							"aria-label": `Recover points for ${stringify(c.contributor)} on ${stringify(c.repo)} issue ${stringify(c.number)}`,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Recover points`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></form></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Recover released points",
						rows: data.releasedClaims,
						empty: "No released completed claims to recover.",
						cols: [
							"Issue",
							"Contributor",
							"Completion",
							{
								label: "Action",
								sr: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Export",
			children: ($$renderer) => {
				$$renderer.push(`<div class="fb row"><!--[-->`);
				const each_array_1 = ensure_array_like(exports);
				for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
					let e = each_array_1[$$index_1];
					Button($$renderer, {
						href: `/admin/export/${stringify(e)}.csv`,
						download: true,
						children: ($$renderer) => {
							$$renderer.push(`<!---->${escape_html(e)}.csv`);
						},
						$$slots: { default: true }
					});
				}
				$$renderer.push(`<!--]--></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map