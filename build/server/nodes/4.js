import * as server from '../entries/pages/apply/_form_/_page.server.ts.js';

export const index = 4;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/apply/_form_/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/apply/[form]/+page.server.ts";
export const imports = ["_app/immutable/nodes/4.Dtw2Ogcj.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/k-7aOLTL.js","_app/immutable/chunks/CPk8x-CW.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/chunks/Kugo0zVn.js","_app/immutable/chunks/DzQYccTN.js","_app/immutable/chunks/DL0XNuNs.js","_app/immutable/chunks/BIPMP8L2.js"];
export const stylesheets = [];
export const fonts = [];
