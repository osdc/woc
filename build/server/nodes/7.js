import * as server from '../entries/pages/dashboard/_page.server.ts.js';

export const index = 7;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/dashboard/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/dashboard/+page.server.ts";
export const imports = ["_app/immutable/nodes/7.BKTmnGhZ.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/DFHKD5yz.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/CM0YSWOQ.js","_app/immutable/chunks/Cx742Snq.js","_app/immutable/chunks/Be2oVDLG.js","_app/immutable/chunks/BWyfuR6G.js","_app/immutable/chunks/CJgCku-W.js","_app/immutable/chunks/Kugo0zVn.js","_app/immutable/chunks/CVJ597tC.js","_app/immutable/chunks/DzQYccTN.js","_app/immutable/chunks/DL0XNuNs.js","_app/immutable/chunks/CPhiXIAX.js"];
export const stylesheets = [];
export const fonts = [];
