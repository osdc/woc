import { s as head } from "../../../chunks/server2.js";
import { t as Frame } from "../../../chunks/Frame.js";
// src/routes/conduct/+page.svelte
function _page($$renderer) {
	head("1d209pr", $$renderer, ($$renderer) => {
		$$renderer.title(($$renderer) => {
			$$renderer.push(`<title>Code of conduct - OSDC Winter of Code</title>`);
		});
	});
	$$renderer.push(`<div class="wrap app"><div class="sh" style="margin:0"><div><p class="eb">Code of conduct</p><h1 style="margin:0;font-size:clamp(26px,3vw,36px)">How we work together</h1><p class="sub">This applies to everyone in Winter of Code: contributors, mentors and organisers, on GitHub, Discord, email and in person.</p></div></div> `);
	Frame($$renderer, {
		title: "Expected",
		children: ($$renderer) => {
			$$renderer.push(`<div class="fb g" style="max-width:70ch"><ul><li>Be kind and patient. Most people here are making their first open source contributions.</li> <li>Critique code, not people. Explain what to change and why.</li> <li>Ask before you take over someone else's issue, and release claims you cannot finish.</li> <li>Submit your own work. You may use tools and AI, but you must understand and be able to explain every line you submit.</li> <li>Respect mentors' time: read the issue and the setup steps before asking, and reply when they review.</li></ul></div>`);
		},
		$$slots: { default: true }
	});
	$$renderer.push(`<!----> `);
	Frame($$renderer, {
		title: "Not allowed",
		children: ($$renderer) => {
			$$renderer.push(`<div class="fb g" style="max-width:70ch"><ul><li>Harassment, insults, threats, or unwelcome attention of any kind, including about gender, caste, religion, region, body, ability or experience.</li> <li>Spam pull requests, copied work, or gaming the points (splitting one change into many, claiming issues you do not work on).</li> <li>Sharing other people's private information.</li></ul></div>`);
		},
		$$slots: { default: true }
	});
	$$renderer.push(`<!----> `);
	Frame($$renderer, {
		title: "Reporting",
		children: ($$renderer) => {
			$$renderer.push(`<div class="fb g" style="max-width:70ch"><p>Email <a href="mailto:info@osdc.dev">info@osdc.dev</a> or message any organiser on Discord. Include links or screenshots if you can. Reports stay private to the organisers.</p> <p>Organisers may warn, remove points, release claims, or remove someone from Winter of Code and the OSDC Discord. Blocked accounts no longer appear on the leaderboard.</p></div>`);
		},
		$$slots: { default: true }
	});
	$$renderer.push(`<!----></div>`);
}
export { _page as default };

//# sourceMappingURL=_page.svelte.js.map