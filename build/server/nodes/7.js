import * as server from '../entries/pages/leaderboard/_page.server.ts.js';

export const index = 7;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/leaderboard/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/leaderboard/+page.server.ts";
export const imports = ["_app/immutable/nodes/7.DrkEx4bk.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/BWyfuR6G.js","_app/immutable/chunks/CVJ597tC.js","_app/immutable/chunks/CPhiXIAX.js"];
export const stylesheets = [];
export const fonts = [];
