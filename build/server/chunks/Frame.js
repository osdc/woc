import { f as clsx, p as escape_html, t as attr_class } from "./server2.js";
// src/lib/ui/Frame.svelte
function Frame($$renderer, $$props) {
	let { title, extra, flat = false, class: cls = "", children } = $$props;
	$$renderer.push(`<section${attr_class(clsx([
		"frame",
		flat && "flat",
		cls
	]))}>`);
	if (title) {
		$$renderer.push(`<!--[0--><div class="fh"><h2>${escape_html(title)}</h2><span class="fill"></span>`);
		if (typeof extra === "string") $$renderer.push(`<!--[0--><span class="fg3">${escape_html(extra)}</span>`);
		else if (extra) {
			$$renderer.push("<!--[1-->");
			extra($$renderer);
			$$renderer.push(`<!---->`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--> `);
	children($$renderer);
	$$renderer.push(`<!----></section>`);
}
export { Frame as t };

//# sourceMappingURL=Frame.js.map