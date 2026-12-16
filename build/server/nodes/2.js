import * as server from '../entries/pages/_page.server.ts.js';

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/+page.server.ts";
export const imports = ["_app/immutable/nodes/2.BIM9V7q6.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/CJgCku-W.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/Be2oVDLG.js","_app/immutable/chunks/BWyfuR6G.js","_app/immutable/chunks/Kugo0zVn.js","_app/immutable/chunks/CVJ597tC.js","_app/immutable/chunks/DL0XNuNs.js","_app/immutable/chunks/De87vA4R.js","_app/immutable/chunks/CPhiXIAX.js","_app/immutable/chunks/BIPMP8L2.js"];
export const stylesheets = [];
export const fonts = [];
