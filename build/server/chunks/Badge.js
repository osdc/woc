import { f as clsx, l as stringify, o as ensure_array_like, p as escape_html, t as attr_class } from "./server2.js";
import { t as page } from "./state.js";
import { n as DIFF } from "./Avatar.js";
// src/lib/ui/Badge.svelte
function Badge($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { tone = "mute", difficulty, points = false, children } = $$props;
		if (difficulty) {
			$$renderer.push("<!--[0-->");
			const d = DIFF[difficulty];
			$$renderer.push(`<span${attr_class(`bd ${stringify(difficulty)}`)}><span class="dots" aria-hidden="true"><!--[-->`);
			const each_array = ensure_array_like([
				1,
				2,
				3
			]);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let n = each_array[$$index];
				$$renderer.push(`<i${attr_class(clsx(n <= d.n ? "on" : ""))}></i>`);
			}
			$$renderer.push(`<!--]--></span>${escape_html(d.label)}${escape_html(points ? ` · ${page.data.rules?.points[difficulty] ?? d.pts} pts` : "")}</span>`);
		} else {
			$$renderer.push(`<!--[-1--><span${attr_class(`bd ${stringify(tone)}`)}>`);
			children?.($$renderer);
			$$renderer.push(`<!----></span>`);
		}
		$$renderer.push(`<!--]-->`);
	});
}
export { Badge as t };

//# sourceMappingURL=Badge.js.map