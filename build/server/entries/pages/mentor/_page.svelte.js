import { a as derived, d as attr, f as clsx, l as stringify, o as ensure_array_like, p as escape_html, s as head, t as attr_class } from "../../../chunks/server2.js";
import "../../../chunks/navigation.js";
import "../../../chunks/forms2.js";
import { r as ago, t as Avatar } from "../../../chunks/Avatar.js";
import { t as Badge } from "../../../chunks/Badge.js";
import { t as Button } from "../../../chunks/Button.js";
import { t as Frame } from "../../../chunks/Frame.js";
import { t as Notice } from "../../../chunks/Notice.js";
import { t as TreeView } from "../../../chunks/TreeView.js";
// src/routes/mentor/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		const inbox = derived(() => data.inbox ?? []);
		const KIND = {
			claim: "Claims",
			mentor_request: "Mentor requests",
			new_issue: "New issues",
			pr_review: "PR reviews"
		};
		const VERB = {
			claim: "Claim",
			mentor_request: "Mentor request",
			new_issue: "New issue",
			pr_review: "Review"
		};
		let folder = "";
		let selKey = "";
		const key = (m) => `${m.kind}:${m.id}`;
		const rows = derived(() => inbox().filter((m) => true));
		const sel = derived(() => rows().find((m) => key(m) === selKey) ?? rows()[0]);
		let assignTo = "";
		head("1068c7y", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Mentor inbox - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><h1 class="sr">Mentor inbox</h1> `);
		if (!data.canComment) {
			$$renderer.push("<!--[0-->");
			{
				function action($$renderer) {
					Button($$renderer, {
						variant: "def",
						href: "/login/github?grant=comment&next=/mentor",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Give GitHub access`);
						},
						$$slots: { default: true }
					});
				}
				Notice($$renderer, {
					action,
					children: ($$renderer) => {
						$$renderer.push(`<!---->When you approve a claim, Winter of Code assigns the contributor and comments on the GitHub issue from your account. That needs access to your public repositories, which you give once.`);
					},
					$$slots: {
						action: true,
						default: true
					}
				});
			}
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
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
					$$renderer.push(`<!---->Done. They get an email, and the change shows in their dashboard.`);
				},
				$$slots: { default: true }
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="frame mail"><nav class="side" aria-label="Folders"><h4>Mentor</h4> <!--[-->`);
		const each_array = ensure_array_like([["", "All"], ...Object.entries(KIND)]);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [k, l] = each_array[$$index];
			$$renderer.push(`<button${attr("aria-pressed", folder === k)}>${escape_html(l)}<span class="c">${escape_html(inbox().filter((m) => !k || m.kind === k).length)}</span></button>`);
		}
		$$renderer.push(`<!--]--> `);
		if (data.admin) {
			$$renderer.push(`<!--[0--><h4>Projects</h4> <!--[-->`);
			const each_array_1 = ensure_array_like([[false, "Mine"], [true, "All projects"]]);
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let [all, l] = each_array_1[$$index_1];
				$$renderer.push(`<button${attr("aria-pressed", data.everything === all)}>${escape_html(l)}</button>`);
			}
			$$renderer.push(`<!--]-->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></nav> <div class="mailm">`);
		{
			function row($$renderer, m) {
				$$renderer.push(`<tr${attr_class(clsx([sel() === m && "sel", m.unread && "un"]))}><td><span class="row">`);
				Avatar($$renderer, { login: m.from });
				$$renderer.push(`<!---->${escape_html(m.from)}</span></td><td><button class="lnk"${attr("aria-pressed", sel() === m)}>${escape_html(VERB[m.kind])}: ${escape_html(m.title)}</button></td><td class="mono hm">${escape_html(m.project)}</td><td class="fg3 hm">${escape_html(ago(m.createdAt))}</td></tr>`);
			}
			TreeView($$renderer, {
				label: "Messages",
				rows: rows(),
				empty: "Inbox zero. Nothing needs you right now.",
				cols: [
					"From",
					"Subject",
					{
						label: "Project",
						hide: true
					},
					{
						label: "Received",
						hide: true
					}
				],
				row,
				$$slots: { row: true }
			});
		}
		$$renderer.push(`<!----> `);
		if (sel()) {
			$$renderer.push(`<!--[0--><article class="prev" aria-live="polite"><div class="row">`);
			Badge($$renderer, {
				tone: sel().kind === "claim" || sel().kind === "mentor_request" ? "mid" : sel().kind === "pr_review" ? "sky" : "mute",
				children: ($$renderer) => {
					$$renderer.push(`<!---->${escape_html(VERB[sel().kind])}`);
				},
				$$slots: { default: true }
			});
			$$renderer.push(`<!----><span class="fg2">${escape_html(sel().from)} · ${escape_html(sel().project)} · ${escape_html(ago(sel().createdAt))}</span></div> <h2>${escape_html(sel().title)}</h2> <div class="quote">`);
			if (sel().kind === "claim") $$renderer.push(`<!--[0-->${escape_html(sel().from)} asked to work on this issue. Approving posts "Assigned to @${escape_html(sel().from)}" on GitHub.`);
			else if (sel().kind === "mentor_request") $$renderer.push(`<!--[1-->@${escape_html(sel().from)} is an approved mentor and asked to co-mentor ${escape_html(sel().project)}. Approving lets them approve claims and review pull requests here, and emails them.`);
			else if (sel().kind === "pr_review") $$renderer.push(`<!--[2-->${escape_html(sel().from)} opened a pull request that is waiting for your review.`);
			else $$renderer.push(`<!--[-1-->${escape_html(sel().from)} opened a new issue. Label it easy, medium or hard on GitHub so contributors can claim it.`);
			$$renderer.push(`<!--]--></div> `);
			if (sel().kind === "claim") {
				$$renderer.push(`<!--[0--><div class="row"><form method="POST" action="?/approve"><input type="hidden" name="claimId"${attr("value", sel().id)}/>`);
				Button($$renderer, {
					variant: "def",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Approve claim`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> <form method="POST" action="?/decline"><input type="hidden" name="claimId"${attr("value", sel().id)}/>`);
				Button($$renderer, {
					variant: "red",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Decline`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> `);
				Button($$renderer, {
					href: sel().url,
					children: ($$renderer) => {
						$$renderer.push(`<!---->Open on GitHub`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div> <form class="row" method="POST" action="?/assign"><input type="hidden" name="claimId"${attr("value", sel().id)}/> <label class="entry" style="flex:1 1 220px;max-width:320px"><span class="fg3">Assign to</span><input name="login" required=""${attr("value", assignTo)} list="people" placeholder="github login" autocomplete="off"/></label> `);
				Button($$renderer, {
					children: ($$renderer) => {
						$$renderer.push(`<!---->Assign someone else`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form>`);
			} else if (sel().kind === "mentor_request") {
				$$renderer.push(`<!--[1--><div class="row"><form method="POST" action="?/approveMentor"><input type="hidden" name="requestId"${attr("value", sel().id)}/>`);
				Button($$renderer, {
					variant: "def",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Approve mentor`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> <form method="POST" action="?/declineMentor"><input type="hidden" name="requestId"${attr("value", sel().id)}/>`);
				Button($$renderer, {
					variant: "red",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Decline`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> `);
				Button($$renderer, {
					href: sel().url,
					children: ($$renderer) => {
						$$renderer.push(`<!---->GitHub profile`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			} else {
				$$renderer.push(`<!--[-1--><div class="row">`);
				Button($$renderer, {
					variant: "def",
					href: sel().url,
					children: ($$renderer) => {
						$$renderer.push(`<!---->${escape_html(sel().kind === "pr_review" ? "Review on GitHub" : "Open on GitHub")}`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			}
			$$renderer.push(`<!--]--></article>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div></div> <datalist id="people"><!--[-->`);
		const each_array_2 = ensure_array_like(data.contributors ?? []);
		for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
			let c = each_array_2[$$index_2];
			$$renderer.option({ value: c.login }, ($$renderer) => {});
		}
		$$renderer.push(`<!--]--></datalist> `);
		Frame($$renderer, {
			title: "Approved claims",
			extra: String(data.approvedClaims?.length ?? 0),
			children: ($$renderer) => {
				$$renderer.push(`<div class="status"><span>Backfill GitHub updates for claims approved earlier. Existing comments are skipped.</span> <div class="row"><form method="POST" action="?/syncAssignments">`);
				Button($$renderer, {
					size: "sm",
					variant: "def",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Sync assignments`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form> <form method="POST" action="?/syncComments">`);
				Button($$renderer, {
					size: "sm",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Sync comments`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></form></div></div> `);
				{
					function row($$renderer, c) {
						$$renderer.push(`<tr><td><a${attr("href", c.url)}>#${escape_html(c.number)} ${escape_html(c.title)}</a></td><td><span class="row">`);
						Avatar($$renderer, { login: c.contributor });
						$$renderer.push(`<!---->${escape_html(c.contributor)}</span></td><td>`);
						if (c.ghAssigned) {
							$$renderer.push("<!--[0-->");
							Badge($$renderer, {
								tone: "ok",
								children: ($$renderer) => {
									$$renderer.push(`<!---->Assigned`);
								},
								$$slots: { default: true }
							});
						} else {
							$$renderer.push("<!--[-1-->");
							Badge($$renderer, {
								tone: "mid",
								children: ($$renderer) => {
									$$renderer.push(`<!---->Waiting for their comment`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></td><td class="mono hm">${escape_html(c.project)}</td><td class="fg3 hm">${escape_html(ago(c.approvedAt))}</td><td class="num">`);
						Button($$renderer, {
							size: "sm",
							href: c.url,
							children: ($$renderer) => {
								$$renderer.push(`<!---->Open`);
							},
							$$slots: { default: true }
						});
						$$renderer.push(`<!----></td></tr>`);
					}
					TreeView($$renderer, {
						label: "Approved claims",
						rows: data.approvedClaims ?? [],
						empty: "No claims approved yet.",
						cols: [
							"Issue",
							"Contributor",
							"GitHub",
							{
								label: "Project",
								hide: true
							},
							{
								label: "Approved",
								hide: true
							},
							{
								label: "Open",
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
			title: "Your contributors",
			extra: `${stringify(data.contributors?.length ?? 0)} people`,
			children: ($$renderer) => {
				{
					function row($$renderer, c) {
						$$renderer.push(`<tr><td><span class="row">`);
						Avatar($$renderer, { login: c.login });
						$$renderer.push(`<!----><b>${escape_html(c.login)}</b></span></td><td class="num">${escape_html(c.points)}</td><td class="num">${escape_html(c.activeClaims)}</td></tr>`);
					}
					TreeView($$renderer, {
						rs: false,
						label: "Your contributors",
						rows: data.contributors ?? [],
						empty: "No contributors on your projects yet.",
						cols: [
							"Contributor",
							{
								label: "Points",
								num: true
							},
							{
								label: "Active claims",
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
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Pull requests",
			extra: String(data.prs?.length ?? 0),
			children: ($$renderer) => {
				{
					function row($$renderer, p) {
						$$renderer.push(`<tr><td><a${attr("href", p.url)}>#${escape_html(p.number)} ${escape_html(p.title)}</a></td><td><span class="row">`);
						Avatar($$renderer, { login: p.author });
						$$renderer.push(`<!---->${escape_html(p.author)}</span></td><td>`);
						if (p.state === "merged") {
							$$renderer.push("<!--[0-->");
							Badge($$renderer, {
								tone: "ok",
								children: ($$renderer) => {
									$$renderer.push(`<!---->Merged`);
								},
								$$slots: { default: true }
							});
						} else {
							$$renderer.push("<!--[-1-->");
							Badge($$renderer, {
								tone: p.reviewState === "approved" ? "ok" : p.reviewState === "changes_requested" ? "mid" : "mute",
								children: ($$renderer) => {
									$$renderer.push(`<!---->${escape_html(p.reviewState === "none" ? "Needs review" : p.reviewState.replace("_", " "))}`);
								},
								$$slots: { default: true }
							});
						}
						$$renderer.push(`<!--]--></td><td class="num">${escape_html(p.points)}</td></tr>`);
					}
					TreeView($$renderer, {
						label: "Pull requests",
						rows: data.prs ?? [],
						empty: "No pull requests yet.",
						cols: [
							"Pull request",
							"Author",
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
		$$renderer.push(`<!----></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map