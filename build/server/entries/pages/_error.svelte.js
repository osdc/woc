import { a as derived, l as stringify, p as escape_html, s as head } from "../../chunks/server2.js";
import { t as page } from "../../chunks/state.js";
import { t as Button } from "../../chunks/Button.js";
import { t as Window } from "../../chunks/Window.js";
// src/routes/+error.svelte
function _error($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const title = derived(() => page.status === 404 ? "Page not found" : page.status === 403 ? "Not allowed" : "Something went wrong");
		head("1j96wlh", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>${escape_html(title())} - OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<div class="wrap"><div class="dialog" role="alertdialog" aria-labelledby="et" aria-describedby="ed">`);
		Window($$renderer, {
			title: `Error ${stringify(page.status)}`,
			children: ($$renderer) => {
				$$renderer.push(`<div class="body" style="background:var(--base)"><span class="mark" aria-hidden="true">!</span> <div><h1 id="et">${escape_html(title())}</h1><p id="ed" class="fg2">${escape_html(page.status === 404 ? "That page does not exist or has moved." : page.error?.message ?? "Unknown error")}</p></div></div> <div class="as-foot">`);
				Button($$renderer, {
					onclick: () => history.back(),
					children: ($$renderer) => {
						$$renderer.push(`<!---->Go back`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!---->`);
				Button($$renderer, {
					variant: "def",
					href: "/",
					children: ($$renderer) => {
						$$renderer.push(`<!---->Home`);
					},
					$$slots: { default: true }
				});
				$$renderer.push(`<!----></div>`);
			},
			$$slots: { default: true }
		});
		$$renderer.push(`<!----></div></div>`);
	});
}
export { _error as default };

//# sourceMappingURL=_error.svelte.js.map