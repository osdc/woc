import { l as stringify, n as attr_style, p as escape_html } from "./server2.js";
import { s as langColor } from "./Avatar.js";
// src/lib/ui/Lang.svelte
function Lang($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { lang } = $$props;
		$$renderer.push(`<span class="lng"${attr_style(`--c:${stringify(langColor(lang))}`)}>${escape_html(lang)}</span>`);
	});
}
export { Lang as t };

//# sourceMappingURL=Lang.js.map