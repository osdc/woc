import * as server from '../entries/pages/projects/_owner_/_repo_/_page.server.ts.js';

export const index = 10;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/projects/_owner_/_repo_/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/projects/[owner]/[repo]/+page.server.ts";
export const imports = ["_app/immutable/nodes/10.BD6czKXF.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/k-7aOLTL.js","_app/immutable/chunks/CPk8x-CW.js","_app/immutable/chunks/Be2oVDLG.js","_app/immutable/chunks/BWyfuR6G.js","_app/immutable/chunks/CJgCku-W.js","_app/immutable/chunks/Kugo0zVn.js","_app/immutable/chunks/CVJ597tC.js","_app/immutable/chunks/De87vA4R.js","_app/immutable/chunks/DzQYccTN.js","_app/immutable/chunks/CPhiXIAX.js"];
export const stylesheets = [];
export const fonts = [];
