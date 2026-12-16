import { create_server } from './index.js';
const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set(["favicon.svg","guides/mentor.pdf","guides/participant.pdf","osdc-logo.svg","robots.txt"]),
	mime_types: {".svg":"image/svg+xml",".pdf":"application/pdf",".txt":"text/plain"},
	client: {start:"_app/immutable/entry/start.BWZ37r_n.js",app:"_app/immutable/entry/app.D9Jd-dx7.js",imports:["_app/immutable/entry/start.BWZ37r_n.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DUTjbZNf.js","_app/immutable/chunks/BxaO5DNz.js","_app/immutable/chunks/Cx742Snq.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/entry/app.D9Jd-dx7.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js')),
		__memo(() => import('./nodes/3.js')),
		__memo(() => import('./nodes/4.js')),
		__memo(() => import('./nodes/5.js')),
		__memo(() => import('./nodes/6.js')),
		__memo(() => import('./nodes/7.js')),
		__memo(() => import('./nodes/8.js')),
		__memo(() => import('./nodes/9.js')),
		__memo(() => import('./nodes/10.js')),
		__memo(() => import('./nodes/11.js')),
		__memo(() => import('./nodes/12.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 2 },
			endpoint: null
		},
		{
			id: "/admin",
			pattern: /^\/admin\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 3 },
			endpoint: null
		},
		{
			id: "/admin/export/[table].csv",
			pattern: /^\/admin\/export\/([^/]+?)\.csv\/?$/,
			params: [{"name":"table","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/admin/export/_table_.csv/_server.ts.js'))
		},
		{
			id: "/api/admin/[...path]",
			pattern: /^\/api\/admin(?:\/([^]*))?\/?$/,
			params: [{"name":"path","optional":false,"rest":true,"chained":true}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/admin/_...path_/_server.ts.js'))
		},
		{
			id: "/api/forms/[form]/draft",
			pattern: /^\/api\/forms\/([^/]+?)\/draft\/?$/,
			params: [{"name":"form","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/forms/_form_/draft/_server.ts.js'))
		},
		{
			id: "/apply/[form]",
			pattern: /^\/apply\/([^/]+?)\/?$/,
			params: [{"name":"form","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 4 },
			endpoint: null
		},
		{
			id: "/certificate/[login]",
			pattern: /^\/certificate\/([^/]+?)\/?$/,
			params: [{"name":"login","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 5 },
			endpoint: null
		},
		{
			id: "/conduct",
			pattern: /^\/conduct\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 6 },
			endpoint: null
		},
		{
			id: "/dashboard",
			pattern: /^\/dashboard\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 7 },
			endpoint: null
		},
		{
			id: "/discord",
			pattern: /^\/discord\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 8 },
			endpoint: null
		},
		{
			id: "/leaderboard",
			pattern: /^\/leaderboard\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 9 },
			endpoint: null
		},
		{
			id: "/login/dev",
			pattern: /^\/login\/dev\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/login/dev/_server.ts.js'))
		},
		{
			id: "/login/github",
			pattern: /^\/login\/github\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/login/github/_server.ts.js'))
		},
		{
			id: "/login/github/callback",
			pattern: /^\/login\/github\/callback\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/login/github/callback/_server.ts.js'))
		},
		{
			id: "/logout",
			pattern: /^\/logout\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/logout/_server.ts.js'))
		},
		{
			id: "/mentor",
			pattern: /^\/mentor\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 10 },
			endpoint: null
		},
		{
			id: "/projects",
			pattern: /^\/projects\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 11 },
			endpoint: null
		},
		{
			id: "/projects/[owner]/[repo]",
			pattern: /^\/projects\/([^/]+?)\/([^/]+?)\/?$/,
			params: [{"name":"owner","optional":false,"rest":false,"chained":false},{"name":"repo","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 12 },
			endpoint: null
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		return {};
	},
	server_assets: {}
}
})();
export const server = create_server(manifest);