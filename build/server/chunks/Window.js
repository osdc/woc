import { p as escape_html } from "./server2.js";
// src/lib/ui/Window.svelte
function Window($$renderer, $$props) {
	let { title, children } = $$props;
	$$renderer.push(`<div class="win"><div class="tb"><span class="flake" aria-hidden="true"></span><span class="t">${escape_html(title)}</span><span class="wb" aria-hidden="true">–</span><span class="wb" aria-hidden="true">□</span><span class="wb" aria-hidden="true">×</span></div> `);
	children($$renderer);
	$$renderer.push(`<!----></div>`);
}
export { Window as t };

//# sourceMappingURL=Window.js.map