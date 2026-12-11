import { p as escape_html, s as head } from "../../../chunks/server2.js";
import "../../../chunks/forms2.js";
import { t as Button } from "../../../chunks/Button.js";
import { t as Window } from "../../../chunks/Window.js";
// src/routes/discord/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, form } = $$props;
		head("1ebwzv3", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>Link Discord - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap"><div class="dialog" role="dialog" aria-labelledby="dt">`);
		Window($$renderer, {
			title: "Link Discord",
			children: ($$renderer) => {
				$$renderer.push(`<div class="body" style="background:var(--base)"><div>`);
				if (form?.linked) $$renderer.push(`<!--[0--><h1 id="dt">Linked</h1> <p class="fg2">Discord account ${escape_html(form.linked)} is now linked to @${escape_html(data.login)}. Your roles update within two minutes.</p>`);
				else if (data.discord) {
					$$renderer.push(`<!--[1--><h1 id="dt">Link ${escape_html(data.discord)}?</h1> <p class="fg2">Discord account ${escape_html(data.discord)} will get the Winter of Code roles of @${escape_html(data.login)}. Only continue if you ran /link yourself.</p> `);
					if (form?.message) $$renderer.push(`<!--[0--><p class="fg2">${escape_html(form.message)}</p>`);
					else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]-->`);
				} else $$renderer.push(`<!--[-1--><h1 id="dt">Link expired</h1> <p class="fg2">Run /link in the OSDC Discord to get a new link. Links last 15 minutes.</p>`);
				$$renderer.push(`<!--]--></div></div> <div class="as-foot">`);
				if (data.discord && !form?.linked) {
					$$renderer.push(`<!--[0--><form method="POST">`);
					Button($$renderer, {
						variant: "def",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Link account`);
						},
						$$slots: { default: true }
					});
					$$renderer.push(`<!----></form>`);
				} else {
					$$renderer.push("<!--[-1-->");
					Button($$renderer, {
						variant: "def",
						href: "/dashboard",
						children: ($$renderer) => {
							$$renderer.push(`<!---->Dashboard`);
						},
						$$slots: { default: true }
					});
				}
				$$renderer.push(`<!--]--></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div>`);
	});
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map