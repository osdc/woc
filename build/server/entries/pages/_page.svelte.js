import { a as derived, d as attr, f as clsx, l as stringify, o as ensure_array_like, p as escape_html, t as attr_class } from "../../chunks/server2.js";
import { t as Badge } from "../../chunks/Badge.js";
import { t as Button } from "../../chunks/Button.js";
import { t as Frame } from "../../chunks/Frame.js";
import { a as fmtDate, c as ptsText, l as timeline, t as Avatar } from "../../chunks/Avatar.js";
import { t as Progress } from "../../chunks/Progress.js";
import { t as Lang } from "../../chunks/Lang.js";
import { t as TreeView } from "../../chunks/TreeView.js";
import { t as Window } from "../../chunks/Window.js";
// src/lib/ui/ProjectCard.svelte
function ProjectCard($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { p } = $$props;
		$$renderer.push(`<a class="card"${attr("href", `/projects/${stringify(p.owner)}/${stringify(p.repo)}`)}><div><b>${escape_html(p.repo)}</b><small>${escape_html(p.owner)}/${escape_html(p.repo)}</small></div> <p>${escape_html(p.tagline)}</p> <div class="card-f">`);
		Lang($$renderer, { lang: p.language });
		$$renderer.push(`<!---->`);
		Badge($$renderer, { difficulty: p.difficulty });
		$$renderer.push(`<!----><span>${escape_html(p.openIssues)} open issues</span></div></a>`);
	});
}
// src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data } = $$props;
		const tl = derived(() => timeline(data.season));
		const span = derived(() => tl().length > 1 ? {
			a: +new Date(tl()[0].date),
			b: +new Date(tl()[tl().length - 1].date)
		} : null);
		const prog = derived(() => span() ? (Date.now() - span().a) / (span().b - span().a) : 0);
		const range = derived(() => span() ? `${fmtDate(tl()[0].date)} to ${fmtDate(tl()[tl().length - 1].date)}` : "");
		const stats = derived(() => data.stats ?? {
			mentors: 0,
			contributors: 0,
			projects: 0,
			mergedPrs: 0
		});
		const steps = derived(() => [
			["Find a project", "Filter by language and difficulty. Every project has a mentor and labelled issues."],
			["Claim an issue", "One click asks the mentor. Approval shows up on GitHub and in your dashboard."],
			["Open a pull request", "Work in your fork and open a PR that says \"Fixes #number\"."],
			["Get reviewed", "Your mentor reviews the code with you until it is ready to merge."],
			["Merge and score", `Points by difficulty: ${ptsText(data.rules)}. Prizes: TBD.`]
		]);
		const faq = derived(() => [
			["Do I need open-source experience?", "No. Easy issues are written for first-timers, and your mentor walks you through forking, branching and opening a pull request."],
			["How many issues can I claim?", `${data.rules?.maxClaims ?? 2} at a time. Finish or drop one before claiming the next, so issues do not sit locked.`],
			["How are points counted?", `When a pull request that references a claimed issue is merged, you get points by the issue difficulty: ${ptsText(data.rules)}.`],
			["What are the prizes?", "TBD. We will announce them before coding ends."],
			["Who sees my answers?", "Only the OSDC core team and your mentor."]
		]);
		$$renderer.push(`<div class="hero"><div class="wrap hero-g"><div><span class="chip"><span class="flake" aria-hidden="true"></span>OSDC${escape_html(data.season?.name ? ` · ${data.season.name}` : "")}${escape_html(range() ? ` · ${range()}` : "")}</span> <h1>Spend the winter shipping <span>real open source.</span></h1> <p class="lead">Pick a project, claim an issue and get every pull request reviewed by a mentor. Open to every student, no prior open-source experience needed.</p> <div class="row">`);
		Button($$renderer, {
			variant: "def",
			size: "lg",
			href: "/apply/contributor",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Apply as contributor`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Button($$renderer, {
			size: "lg",
			href: "/apply/mentor",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Become a mentor`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Button($$renderer, {
			size: "lg",
			href: "/projects",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Browse projects`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> <ul class="facts"><li><b>${escape_html(stats().projects)}</b> projects</li> <li><b>${escape_html(stats().mentors)}</b> mentors</li> <li><b>${escape_html(stats().contributors)}</b> contributors</li> <li><b>${escape_html(stats().mergedPrs)}</b> merged pull requests</li></ul></div> `);
		Window($$renderer, {
			title: "Getting started - Winter of Code",
			children: ($$renderer) => {
				$$renderer.push(`<div class="as"><ol class="as-side"><li class="ok">Sign in with GitHub</li> <li class="cur">Pick a project</li> <li>Claim an issue</li> <li>Open a pull request</li> <li>Get it reviewed</li> <li>Merge and score</li></ol> <div class="as-main"><div class="as-head"><span class="as-n">2</span><div><h2>Pick a project</h2><p class="fg3">Step 2 of 6</p></div></div> <div class="as-body">`);
				const each_array = ensure_array_like(data.featured?.slice(0, 3) ?? []);
				if (each_array.length !== 0) {
					$$renderer.push("<!--[-->");
					for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
						let p = each_array[$$index];
						$$renderer.push(`<a class="opt"${attr("href", `/projects/${stringify(p.owner)}/${stringify(p.repo)}`)}><span class="pcell fill"><b>${escape_html(p.owner)}/${escape_html(p.repo)}</b><small>${escape_html(p.tagline)}</small></span> `);
						Badge($$renderer, { difficulty: p.difficulty });
						$$renderer.push(`<!----></a>`);
					}
				} else $$renderer.push(`<!--[!--><p class="fg2">Projects appear here once mentors list them.</p>`);
				$$renderer.push(`<!--]--></div> <div class="as-foot">`);
				Button($$renderer, {
					href: "/apply/project",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Propose a project`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!---->`);
				Button($$renderer, {
					variant: "def",
					href: "/projects",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Browse all`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div></div></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div> <section class="sec" aria-labelledby="how"><div class="wrap"><div class="sh"><div><p class="eb">How it works</p><h2 id="how">From first issue to merged in five steps</h2></div></div> <ol class="steps"><!--[-->`);
		const each_array_1 = ensure_array_like(steps());
		for (let i = 0, $$length = each_array_1.length; i < $$length; i++) {
			let [h, p] = each_array_1[i];
			$$renderer.push(`<li class="step"><span class="n">0${escape_html(i + 1)}</span><h3>${escape_html(h)}</h3><p>${escape_html(p)}</p></li>`);
		}
		$$renderer.push(`<!--]--></ol></div></section> <section class="sec band" aria-labelledby="proj"><div class="wrap"><div class="sh"><div><p class="eb">Projects</p><h2 id="proj">OSDC projects and community picks</h2><p class="sub">Club projects from github.com/osdc plus community repos. Mentors can propose their own.</p></div> <div class="row">`);
		Button($$renderer, {
			href: "/apply/project",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Propose a project`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!---->`);
		Button($$renderer, {
			href: "/projects",
			children: ($$renderer) => {
				$$renderer.push(`<!---->See all projects`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div> <div class="cards">`);
		const each_array_2 = ensure_array_like(data.featured ?? []);
		if (each_array_2.length !== 0) {
			$$renderer.push("<!--[-->");
			for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) ProjectCard($$renderer, { p: each_array_2[$$index_2] });
		} else $$renderer.push(`<!--[!--><p class="fg2">No approved projects yet.</p>`);
		$$renderer.push(`<!--]--></div></div></section> <section class="sec" id="timeline" aria-labelledby="tl"><div class="wrap duo"><div><p class="eb">Timeline</p><h2 id="tl">${escape_html(data.season?.name ?? "This season")}</h2> <div style="margin-top:22px">`);
		Frame($$renderer, {
			flat: true,
			children: ($$renderer) => {
				{
					function row($$renderer, e) {
						$$renderer.push(`<tr${attr_class(clsx(e.days > 0 ? "" : "fg3"))}><td class="mono">${escape_html(fmtDate(e.date))}</td><td>${escape_html(e.label)}</td></tr>`);
					}
					TreeView($$renderer, {
						rs: false,
						label: "Season dates",
						cols: ["Date", "What happens"],
						rows: tl(),
						row,
						$$slots: { row: true }
					});
				}
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> `);
		if (span()) {
			$$renderer.push(`<!--[0--><div style="margin-top:18px">`);
			Progress($$renderer, {
				label: "Season progress",
				value: prog(),
				right: prog() <= 0 ? `Starts ${fmtDate(tl()[0].date)}` : void 0
			});
			$$renderer.push(`<!----></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div> <div class="col" id="roles">`);
		Frame($$renderer, {
			class: "role",
			children: ($$renderer) => {
				$$renderer.push(`<h3>For contributors</h3><ul><li>Any year, any branch, any level</li><li>Work on real issues with a mentor</li><li>Points and certificates. Prizes: TBD</li></ul><div class="row">`);
				Button($$renderer, {
					variant: "def",
					href: "/apply/contributor",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Apply as contributor`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!---->`);
				Button($$renderer, {
					href: "/guides/participant.pdf",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Participant guide`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			class: "role",
			children: ($$renderer) => {
				$$renderer.push(`<h3>For mentors</h3><ul><li>Bring your own repo or adopt an OSDC one</li><li>Approve claims and review PRs in one inbox</li><li>About 2 hours a week</li></ul><div class="row">`);
				Button($$renderer, {
					variant: "red",
					href: "/apply/mentor",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Become a mentor`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!---->`);
				Button($$renderer, {
					href: "/apply/project",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Propose a project`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!---->`);
				Button($$renderer, {
					href: "/guides/mentor.pdf",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Mentor guide`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div></section> <section class="sec band" id="faq" aria-labelledby="fq"><div class="wrap faq"><div><p class="eb">FAQ</p><h2 id="fq" style="margin-bottom:16px">Questions</h2> <!--[-->`);
		const each_array_3 = ensure_array_like(faq());
		for (let i = 0, $$length = each_array_3.length; i < $$length; i++) {
			let [q, a] = each_array_3[i];
			$$renderer.push(`<details class="ex"${attr("open", i === 0, true)}><summary>${escape_html(q)}</summary><p>${escape_html(a)}</p></details>`);
		}
		$$renderer.push(`<!--]--></div> <div class="col">`);
		Frame($$renderer, {
			title: "Top contributors",
			extra: "points",
			children: ($$renderer) => {
				{
					function row($$renderer, r, i) {
						$$renderer.push(`<tr><td class="mono fg3">${escape_html(i + 1)}</td><td><span class="row">`);
						Avatar($$renderer, { login: r.login });
						$$renderer.push(`<!---->${escape_html(r.login)}</span></td><td class="num">${escape_html(r.points)}</td></tr>`);
					}
					TreeView($$renderer, {
						rs: false,
						label: "Top contributors",
						cols: [
							"#",
							"Contributor",
							{
								label: "Points",
								num: true
							}
						],
						rows: data.leaderboard?.slice(0, 5) ?? [],
						empty: "No merged pull requests yet.",
						row,
						$$slots: { row: true }
					});
				}
				$$renderer.push(`<!----> <div class="status"><a href="/leaderboard">Full leaderboard</a></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----> `);
		Frame($$renderer, {
			title: "Still stuck?",
			children: ($$renderer) => {
				$$renderer.push(`<div class="fb g"><p class="fg2">Ask in the Winter of Code channel on the OSDC Discord. Mentors answer there every evening.</p>`);
				Button($$renderer, {
					href: "https://osdc.dev",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Visit osdc.dev`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div></section> <footer class="foot"><div class="wrap foot-g"><span><b>OSDC Winter of Code</b> · Open Source Developers Community</span><span class="row"><a href="/guides/participant.pdf">Participant guide</a><a href="/guides/mentor.pdf">Mentor guide</a><a href="https://github.com/osdc/woc">Source on GitHub</a></span></div></footer>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map