import { a as derived, d as attr, l as stringify, o as ensure_array_like, p as escape_html, s as head } from "../../../chunks/server2.js";
import "../../../chunks/forms2.js";
import { t as page } from "../../../chunks/state.js";
import { a as fmtDate, i as daysUntil, t as Avatar } from "../../../chunks/Avatar.js";
import { t as Badge } from "../../../chunks/Badge.js";
import { t as Button } from "../../../chunks/Button.js";
import { t as Frame } from "../../../chunks/Frame.js";
import { t as Notice } from "../../../chunks/Notice.js";
import { t as Progress } from "../../../chunks/Progress.js";
import { t as TreeView } from "../../../chunks/TreeView.js";
// src/routes/dashboard/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const user = derived(() => page.data.user);
		const mentor = derived(() => data.mentor?.login);
		const active = derived(() => data.activeClaims);
		const s = derived(() => page.data.season);
		const total = derived(() => s() ? Math.max(1, daysUntil(s().codingEnds) - daysUntil(s().codingStarts)) : 1);
		const left = derived(() => s() ? daysUntil(s().codingEnds) : 0);
		const next = derived(() => Math.ceil((data.points + 1) / 100) * 100);
		const CLAIM = {
			pending: ["mute", "Waiting for mentor"],
			approved: ["sky", "In progress"],
			declined: ["bad", "Declined"],
			released: ["mute", "Released"]
		};
		const PR = {
			open: ["sky", "Open"],
			merged: ["ok", "Merged"],
			closed: ["mute", "Closed"]
		};
		const change = derived(() => data.prs.find((p) => p.state === "open" && p.reviewState === "changes_requested"));
		head("x1i5gj", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Dashboard - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><div class="hello">`);
		Avatar($$renderer, {
			login: user().login,
			xl: true
		});
		$$renderer.push(`<!----> <div><h1>Hello, ${escape_html(user().name ?? user().login)}</h1><p class="fg2">Contributor · ${escape_html(active())} active ${escape_html(active() === 1 ? "claim" : "claims")}</p></div> <div class="pts"><b>${escape_html(data.points)}</b><span class="fg2">points${escape_html(data.rank ? ` · rank #${data.rank}` : "")}</span></div></div> `);
		if (form?.message) {
			$$renderer.push("<!--[0-->");
			Notice($$renderer, {
				tone: "bad",
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(form.message)}`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (!data.applied) {
			$$renderer.push("<!--[0-->");
			{
				function action($$renderer) {
					Button($$renderer, {
						size: "sm",
						variant: "def",
						href: "/apply/contributor",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Apply as contributor`);
						},
						$$slots: { default: true }
					});
				}
				Notice($$renderer, {
					action,
					children: ($$renderer) => {
						$$renderer.push(`<!---->You have not applied yet. Apply once so mentors can approve your claims.`);
					},
					$$slots: {
						action: true,
						default: true
					}
				});
			}
		} else if (change()) {
			$$renderer.push("<!--[1-->");
			{
				function action($$renderer) {
					Button($$renderer, {
						size: "sm",
						variant: "def",
						href: change().url,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Open pull request`);
						},
						$$slots: { default: true }
					});
				}
				Notice($$renderer, {
					action,
					children: ($$renderer) => {
						$$renderer.push(`<b>Next step:</b> changes were requested on #${escape_html(change().number)} ${escape_html(change().title)}. Reply or push a fix.`);
					},
					$$slots: {
						action: true,
						default: true
					}
				});
			}
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (data.certificate) {
			$$renderer.push("<!--[0-->");
			{
				function action($$renderer) {
					Button($$renderer, {
						size: "sm",
						variant: "def",
						href: `/certificate/${stringify(user().login)}`,
						children: ($$renderer) => {
							$$renderer.push(`<!---->Your certificate`);
						},
						$$slots: { default: true }
					});
				}
				Notice($$renderer, {
					tone: "ok",
					action,
					children: ($$renderer) => {
						$$renderer.push(`<!---->Winter of Code is over and the scores are final. Thank you for taking part.`);
					},
					$$slots: {
						action: true,
						default: true
					}
				});
			}
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (data.applied && !data.discordLinked) {
			$$renderer.push("<!--[0-->");
			Notice($$renderer, {
				children: ($$renderer) => {
					$$renderer.push(`<!---->Link your Discord to get your project's chat and help channels: type <b>/link</b> in the OSDC Discord server and open the link it sends you.`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (data.picks?.projects.length) {
			$$renderer.push("<!--[0-->");
			const pk = data.picks;
			Frame($$renderer, {
				title: "Picked for you",
				extra: `Your level: ${stringify(pk.level)}${pk.target !== pk.level ? `, aiming for ${pk.target}` : ""}`,
				children: ($$renderer) => {
					$$renderer.push(`<ul class="picks"><!--[-->`);
					const each_array = ensure_array_like(pk.projects);
					for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
						let m = each_array[$$index_1];
						$$renderer.push(`<li><a class="pcell"${attr("href", `/projects/${stringify(m.project.owner)}/${stringify(m.project.repo)}`)}><b>${escape_html(m.project.owner)}/${escape_html(m.project.repo)}</b><small>${escape_html(m.project.tagline)}</small></a> <span class="row"><!--[-->`);
						const each_array_1 = ensure_array_like(m.reasons);
						for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
							let r = each_array_1[$$index];
							$$renderer.push(`<span class="chip">${escape_html(r)}</span>`);
						}
						$$renderer.push(`<!--]--></span></li>`);
					}
					$$renderer.push(`<!--]--></ul> `);
					if (pk.issues.length) {
						$$renderer.push("<!--[0-->");
						{
							function row($$renderer, i) {
								$$renderer.push(`<tr><td><a${attr("href", i.url)}>#${escape_html(i.number)} ${escape_html(i.title)}</a></td><td class="hm mono"><a${attr("href", `/projects/${stringify(i.project)}`)}>${escape_html(i.project)}</a></td><td class="num">`);
								Button($$renderer, {
									size: "sm",
									href: `/projects/${stringify(i.project)}`,
									children: ($$renderer) => {
										$$renderer.push(`<!---->Open to claim`);
									},
									$$slots: { default: true }
								});
								$$renderer.push(`<!----></td></tr>`);
							}
							TreeView($$renderer, {
								label: "Issues picked for you",
								rows: pk.issues,
								cols: [
									"Issue at your target level",
									{
										label: "Project",
										hide: true
									},
									{
										label: "Claim",
										sr: true
									}
								],
								row,
								$$slots: { row: true }
							});
						}
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="g2"><div class="col">`);
		Frame($$renderer, {
			title: "Claimed issues",
			extra: `${stringify(active())} of 2 slots`,
			children: ($$renderer) => {
				{
					function row($$renderer, c) {
						$$renderer.push(`<tr><td><a${attr("href", c.issue.url)}>#${escape_html(c.issue.number)} ${escape_html(c.issue.title)}</a></td><td class="mono"><a${attr("href", `/projects/${stringify(c.project)}`)}>${escape_html(c.project.split("/")[1])}</a></td><td>`);
						if (c.issue.difficulty) {
							$$renderer.push("<!--[0-->");
							Badge($$renderer, {
								difficulty: c.issue.difficulty,
								points: true
							});
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></td><td>`);
						Badge($$renderer, {
							tone: c.completed ? "ok" : CLAIM[c.status][0],
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(c.completed ? "Completed" : CLAIM[c.status][1])}`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!---->`);
						if (!c.completed && c.status === "approved" && !c.ghAssigned) $$renderer.push(`<!--[0--><a${attr("href", c.issue.url)}>Comment on the issue to be assigned</a>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></td><td class="num">`);
						if (!c.completed && (c.status === "pending" || c.status === "approved")) {
							$$renderer.push(`<!--[0--><form method="POST" action="?/release"><input type="hidden" name="claimId"${attr("value", c.id)}/>`);
							Button($$renderer, {
								size: "sm",
								"aria-label": `Release issue #${stringify(c.issue.number)}`,
								children: ($$renderer) => {
									$$renderer.push(`<!---->Release`);
								},
								$$slots: { default: true }
							});
							$$renderer.push(`<!----></form>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Claimed issues",
						rows: data.claims,
						empty: "No claims yet. Pick an issue from a project.",
						cols: [
							"Issue",
							"Project",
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
				$$renderer.push(`<!----> <div class="status"><a href="/projects">Find another issue</a></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Pull requests",
			children: ($$renderer) => {
				{
					function row($$renderer, p) {
						$$renderer.push(`<tr><td><a${attr("href", p.url)}>#${escape_html(p.number)} ${escape_html(p.title)}</a>`);
						if (p.note) $$renderer.push(`<!--[0--><br/><small class="fg3">${escape_html(p.note)}</small>`);
						else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></td><td>`);
						Badge($$renderer, {
							tone: p.state === "open" && p.reviewState === "changes_requested" ? "mid" : PR[p.state][0],
							children: ($$renderer) => {
								$$renderer.push(`<!---->${escape_html(p.state === "open" && p.reviewState === "changes_requested" ? "Changes requested" : PR[p.state][1])}`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></td><td class="num">${escape_html(p.points ? `+${p.points}` : "-")}</td></tr>`);
					}
					TreeView($$renderer, {
						label: "Pull requests",
						rows: data.prs,
						empty: "No pull requests yet. Open one that says Fixes #number.",
						cols: [
							"Pull request",
							"Status",
							{
								label: "Points",
								num: true
							}
						],
						row,
						$$slots: { row: true }
					});
				}
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> <div class="col">`);
		Frame($$renderer, {
			title: "Your mentor",
			children: ($$renderer) => {
				$$renderer.push(`<div class="fb g">`);
				if (mentor()) {
					$$renderer.push(`<!--[0--><div class="ppl"><div>`);
					Avatar($$renderer, { login: mentor() });
					$$renderer.push(`<!----><span><b>${escape_html(mentor())}</b><small>Approves your claims and reviews your PRs</small></span></div></div>`);
					Button($$renderer, {
						size: "sm",
						href: `https://github.com/${stringify(mentor())}`,
						children: ($$renderer) => {
							$$renderer.push(`<!---->GitHub profile`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!---->`);
				} else $$renderer.push(`<!--[-1--><p class="fg2">You get a mentor when your first claim is approved.</p>`);
				$$renderer.push(`<!--]--></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Points",
			children: ($$renderer) => {
				$$renderer.push(`<div class="fb g"><div class="row"><span class="big">${escape_html(data.points)}</span><span class="fg2">points</span></div>`);
				Progress($$renderer, {
					label: "Next milestone",
					value: data.points % 100 / 100,
					right: `${stringify(next() - data.points)} to ${stringify(next())}`
				});
				$$renderer.push(`<!----></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		if (s()) {
			$$renderer.push("<!--[0-->");
			Frame($$renderer, {
				title: "Season",
				children: ($$renderer) => {
					$$renderer.push(`<div class="fb g">`);
					Progress($$renderer, {
						label: left() > 0 ? `${left()} days left` : "Season over",
						value: 1 - left() / total(),
						right: `Ends ${stringify(fmtDate(s().codingEnds))}`
					});
					$$renderer.push(`<!----></div>`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map