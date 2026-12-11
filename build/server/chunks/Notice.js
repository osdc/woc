import { d as attr, f as clsx, t as attr_class } from "./server2.js";
// src/lib/ui/Notice.svelte
function Notice($$renderer, $$props) {
	let { tone = "info", children, action } = $$props;
	$$renderer.push(`<div${attr_class(clsx(["ib", tone]))}${attr("role", tone === "bad" ? "alert" : "status")}><p>`);
	children($$renderer);
	$$renderer.push(`<!----></p>`);
	action?.($$renderer);
	$$renderer.push(`<!----></div>`);
}
export { Notice as t };

//# sourceMappingURL=Notice.js.map