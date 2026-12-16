import { d as attr, f as clsx, l as stringify, p as escape_html, s as head, t as attr_class } from "../../../chunks/server2.js";
import { c as ptsText, t as Avatar } from "../../../chunks/Avatar.js";
import { t as Frame } from "../../../chunks/Frame.js";
import { t as TreeView } from "../../../chunks/TreeView.js";
// src/routes/leaderboard/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data } = $$props;
		head("c59208", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Leaderboard - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><div class="sh" style="margin:0"><div><p class="eb">Leaderboard</p><h1 style="margin:0;font-size:clamp(26px,3vw,36px)">${escape_html(data.final ? "Final results" : "Merged and scored")}</h1><p class="sub">Points come from merged pull requests that fix a claimed issue: ${escape_html(ptsText(data.rules))}. ${escape_html(data.final ? "Scores are final." : `Pull requests opened by the end of coding can still be merged until ${data.finalOn}.`)}</p></div></div> `);
		Frame($$renderer, {
			title: "All contributors",
			extra: `${stringify(data.rows.length)} ranked`,
			children: ($$renderer) => {
				{
					function row($$renderer, r, i) {
						$$renderer.push(`<tr${attr_class(clsx(i < 3 ? "un" : ""))}><td class="num mono fg3">${escape_html(i + 1)}</td><td><a class="row"${attr("href", data.final ? `/certificate/${r.login}` : `https://github.com/${r.login}`)}>`);
						Avatar($$renderer, { login: r.login });
						$$renderer.push(`<!---->${escape_html(r.login)}</a></td><td class="num">${escape_html(r.merged)} merged</td><td class="num">${escape_html(r.points)} pts</td></tr>`);
					}
					TreeView($$renderer, {
						rs: false,
						label: "Leaderboard",
						rows: data.rows,
						empty: "No merged pull requests yet. Be the first.",
						cols: [
							{
								label: "Rank",
								num: true
							},
							"Contributor",
							{
								label: "Merged",
								num: true
							},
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