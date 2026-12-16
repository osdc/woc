import { a as derived, d as attr, l as stringify, n as attr_style, p as escape_html } from "./server2.js";
// src/lib/ui/Progress.svelte
function Progress($$renderer, $$props) {
	let { value, label, right } = $$props;
	const v = derived(() => Math.round(Math.min(1, Math.max(0, value)) * 100));
	$$renderer.push(`<div class="pbl"><div class="row"><span>${escape_html(label)}</span><span class="fill"></span><span class="fg2">${escape_html(right ?? `${v()}%`)}</span></div> <div class="pb" role="progressbar"${attr("aria-label", label)}${attr("aria-valuenow", v())}${attr("aria-valuemin", 0)}${attr("aria-valuemax", 100)}${attr_style(`--v:${stringify(v())}%`)}><b></b></div></div>`);
}
export { Progress as t };

//# sourceMappingURL=Progress.js.map