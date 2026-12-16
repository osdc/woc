import { a as derived, p as escape_html, s as head } from "../../../../chunks/server2.js";
import { t as Button } from "../../../../chunks/Button.js";
// src/routes/certificate/[login]/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data } = $$props;
		const c = derived(() => data.cert);
		const role = derived(() => c().points && c().mentored.length ? "contributor and mentor" : c().points ? "contributor" : "mentor");
		head("1gkhz5i", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(c().name)}: ${escape_html(c().season)} certificate</title>`);
			});
		});
		$$renderer.push(`<div class="wrap app"><div class="row noprint svelte-1gkhz5i">`);
		Button($$renderer, {
			variant: "def",
			onclick: () => print(),
			children: ($$renderer) => {
				$$renderer.push(`<!---->Print or save as PDF`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!---->`);
		Button($$renderer, {
			href: "/leaderboard",
			children: ($$renderer) => {
				$$renderer.push(`<!---->Final leaderboard`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div> <article class="cert svelte-1gkhz5i"><p class="eb">Open Source Developers Community</p> <h1 class="svelte-1gkhz5i">Certificate of participation</h1> <p class="lead svelte-1gkhz5i">This certifies that</p> <p class="who svelte-1gkhz5i">${escape_html(c().name)}</p> <p class="mono fg2">github.com/${escape_html(c().login)}</p> <p class="lead svelte-1gkhz5i">took part in <b>${escape_html(c().season)}</b> as a ${escape_html(role())}.</p> <dl class="svelte-1gkhz5i">`);
		if (c().points) {
			$$renderer.push(`<!--[0--><div><dt class="svelte-1gkhz5i">Points</dt><dd class="svelte-1gkhz5i">${escape_html(c().points)}</dd></div> `);
			if (c().rank) $$renderer.push(`<!--[0--><div><dt class="svelte-1gkhz5i">Rank</dt><dd class="svelte-1gkhz5i">#${escape_html(c().rank)}</dd></div>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <div><dt class="svelte-1gkhz5i">Merged pull requests</dt><dd class="svelte-1gkhz5i">${escape_html(c().merged)}</dd></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></dl> `);
		if (c().contributed.length) $$renderer.push(`<!--[0--><p><span class="fg2">Contributed to</span> <span class="mono">${escape_html(c().contributed.join(", "))}</span></p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (c().mentored.length) $$renderer.push(`<!--[0--><p><span class="fg2">Mentored</span> <span class="mono">${escape_html(c().mentored.join(", "))}</span></p>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <p class="fg3 small svelte-1gkhz5i">Verify at woc.osdc.dev/certificate/${escape_html(c().login)}</p></article></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map