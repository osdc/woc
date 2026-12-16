import { f as clsx, l as stringify, n as attr_style, p as escape_html, t as attr_class } from "./server2.js";
// src/lib/ui/util.ts
var DIFF = {
	easy: {
		label: "Easy",
		pts: 10,
		n: 1
	},
	medium: {
		label: "Medium",
		pts: 25,
		n: 2
	},
	hard: {
		label: "Hard",
		pts: 50,
		n: 3
	}
};
var PAL = [
	"#3465a4",
	"#75507b",
	"#4e9a06",
	"#ce5c00",
	"#8f5902",
	"#cc0000",
	"#204a87",
	"#5c3566"
];
var LANG = {
	Go: "#729fcf",
	Rust: "#ce5c00",
	Elixir: "#75507b",
	JavaScript: "#c4a000",
	TypeScript: "#204a87",
	Python: "#3465a4",
	Markdown: "#888a85",
	Svelte: "#f57900"
};
var sum = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
var ptsText = (r) => `easy ${r?.points.easy ?? DIFF.easy.pts}, medium ${r?.points.medium ?? DIFF.medium.pts}, hard ${r?.points.hard ?? DIFF.hard.pts}`;
var hue = (s) => PAL[sum(s) % PAL.length];
var langColor = (l) => LANG[l.split(/[\s·/]/)[0]] ?? hue(l);
var initials = (login) => {
	const p = login.replace("@", "").split(/[-_.]/).filter(Boolean);
	return ((p[0]?.[0] ?? "?") + (p[1]?.[0] ?? p[0]?.[1] ?? "")).toUpperCase();
};
var DAY = 864e5;
var fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", {
	day: "numeric",
	month: "short"
});
var ago = (d) => {
	const m = Math.round((Date.now() - +new Date(d)) / 6e4);
	return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? "yesterday" : `${Math.round(m / 1440)} days ago`;
};
var daysUntil = (d) => Math.ceil((+new Date(d) - Date.now()) / DAY);
var STEPS = [
	["applyOpens", "Applications open"],
	["applyCloses", "Applications close"],
	["codingStarts", "Coding starts"],
	["codingEnds", "Coding ends, results announced"]
];
var timeline = (s) => s ? STEPS.map(([k, label]) => ({
	date: s[k],
	label,
	days: daysUntil(s[k])
})) : [];
// src/lib/ui/Avatar.svelte
function Avatar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { login, xl = false } = $$props;
		$$renderer.push(`<span${attr_class(clsx(["av", xl && "xl"]))}${attr_style(`--c:${stringify(hue(login))}`)} aria-hidden="true">${escape_html(initials(login))}</span>`);
	});
}
export { fmtDate as a, ptsText as c, daysUntil as i, timeline as l, DIFF as n, initials as o, ago as r, langColor as s, Avatar as t };

//# sourceMappingURL=Avatar.js.map