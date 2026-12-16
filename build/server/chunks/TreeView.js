import { a as derived, d as attr, f as clsx, o as ensure_array_like, p as escape_html, t as attr_class } from "./server2.js";
// src/lib/ui/TreeView.svelte
function TreeView($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { cols, rows, row, label, empty = "Nothing here yet.", rs = true } = $$props;
		const cs = derived(() => cols.map((c) => typeof c === "string" ? { label: c } : c));
		$$renderer.push(`<div class="tvw"><table${attr_class(clsx(["tv", rs && "rs"]))}${attr("aria-label", label)}><thead><tr><!--[-->`);
		const each_array = ensure_array_like(cs());
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let c = each_array[$$index];
			$$renderer.push(`<th${attr_class(clsx([c.num && "num", c.hide && "hm"]))}>`);
			if (c.sr) $$renderer.push(`<!--[0--><span class="sr">${escape_html(c.label)}</span>`);
			else $$renderer.push(`<!--[-1-->${escape_html(c.label)}`);
			$$renderer.push(`<!--]--></th>`);
		}
		$$renderer.push(`<!--]--></tr></thead><tbody>`);
		const each_array_1 = ensure_array_like(rows);
		if (each_array_1.length !== 0) {
			$$renderer.push("<!--[-->");
			for (let i = 0, $$length = each_array_1.length; i < $$length; i++) {
				row($$renderer, each_array_1[i], i);
				$$renderer.push(`<!---->`);
			}
		} else $$renderer.push(`<!--[!--><tr><td${attr("colspan", cs().length)} class="empty">${escape_html(empty)}</td></tr>`);
		$$renderer.push(`<!--]--></tbody></table></div>`);
	});
}
export { TreeView as t };

//# sourceMappingURL=TreeView.js.map