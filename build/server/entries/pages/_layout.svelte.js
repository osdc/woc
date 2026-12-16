import { a as derived, d as attr, o as ensure_array_like, p as escape_html, s as head } from "../../chunks/server2.js";
import { t as page } from "../../chunks/state.js";
import { l as timeline, t as Avatar } from "../../chunks/Avatar.js";
import { t as Button } from "../../chunks/Button.js";
// src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { data, children } = $$props;
		const user = derived(() => data.user);
		const next = derived(() => timeline(data.season).find((e) => e.days > 0));
		let open = false;
		const nav = [
			["/projects", "Projects"],
			["/#timeline", "Timeline"],
			["/leaderboard", "Leaderboard"],
			["/#faq", "FAQ"]
		];
		head("12qhfyh", $$renderer, ($$renderer) => {
			$$renderer.title(($$renderer) => {
				$$renderer.push(`<title>OSDC Winter of Code</title>`);
			});
		});
		$$renderer.push(`<header class="panel top"><a class="pi brand" href="/"><span class="flake" aria-hidden="true"></span>Winter of Code</a> <span class="vsep"></span> <nav class="nav" aria-label="Main"><!--[-->`);
		const each_array = ensure_array_like(nav);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [href, label] = each_array[$$index];
			$$renderer.push(`<a class="pi"${attr("href", href)}${attr("aria-current", page.url.pathname === href ? "page" : void 0)}>${escape_html(label)}</a>`);
		}
		$$renderer.push(`<!--]--></nav> <span class="fill"></span> `);
		if (next()) $$renderer.push(`<!--[0--><span class="clock">${escape_html(next().label)} in ${escape_html(next().days)} ${escape_html(next().days === 1 ? "day" : "days")}</span>`);
		else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (user()) {
			$$renderer.push(`<!--[0--><details class="menu"${attr("open", open, true)}><summary class="pi">`);
			Avatar($$renderer, { login: user().login });
			$$renderer.push(`<!---->${escape_html(user().login)}</summary> <ul class="menu-l"><li><a href="/dashboard">Dashboard</a></li> `);
			if (user().roles.includes("mentor")) $$renderer.push(`<!--[0--><li><a href="/mentor">Mentor inbox</a></li>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			if (user().roles.includes("admin")) $$renderer.push(`<!--[0--><li><a href="/admin">Admin</a></li>`);
			else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <li><hr/></li> <li><form method="POST" action="/logout"><button>Sign out</button></form></li></ul></details>`);
		} else {
			$$renderer.push("<!--[-1-->");
			Button($$renderer, {
				size: "sm",
				href: "/login/github",
				"data-sveltekit-reload": true,
				children: ($$renderer) => {
					$$renderer.push(`<!---->Sign in with GitHub`);
				},
				$$slots: { default: true }
			});
		}
		$$renderer.push(`<!--]--></header> <main id="main">`);
		children($$renderer);
		$$renderer.push(`<!----></main> <footer class="wrap fg3" style="padding-block:8px 28px;font-size:13px"><a href="/conduct">Code of conduct</a> · <a href="mailto:info@osdc.dev">info@osdc.dev</a> · <a href="https://osdc.dev">osdc.dev</a></footer>`);
	});
}
export { _layout as default };

//# sourceMappingURL=_layout.svelte.js.map