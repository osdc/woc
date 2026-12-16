import * as server from '../entries/pages/discord/_page.server.ts.js';

export const index = 8;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/discord/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/discord/+page.server.ts";
export const imports = ["_app/immutable/nodes/8.D5h89b4-.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/CM0YSWOQ.js","_app/immutable/chunks/Cx742Snq.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/chunks/Kugo0zVn.js","_app/immutable/chunks/BIPMP8L2.js"];
export const stylesheets = [];
export const fonts = [];
