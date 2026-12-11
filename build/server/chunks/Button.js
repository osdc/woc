import { a as derived, f as clsx, r as attributes } from "./server2.js";
// src/lib/ui/Button.svelte
function Button($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { href, variant = "", size = "", on = false, children, class: cls = "", $$slots, $$events, ...rest } = $$props;
		const c = derived(() => [
			"btn",
			variant,
			size,
			on && "on",
			cls
		].filter(Boolean).join(" "));
		if (href) {
			$$renderer.push(`<!--[0--><a${attributes({
				href,
				class: clsx(c()),
				...rest
			})}>`);
			children($$renderer);
			$$renderer.push(`<!----></a>`);
		} else {
			$$renderer.push(`<!--[-1--><button${attributes({
				class: clsx(c()),
				...rest
			})}>`);
			children($$renderer);
			$$renderer.push(`<!----></button>`);
		}
		$$renderer.push(`<!--]-->`);
	});
}
export { Button as t };

//# sourceMappingURL=Button.js.map