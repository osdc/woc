import * as server from '../entries/pages/certificate/_login_/_page.server.ts.js';

export const index = 5;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/certificate/_login_/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/certificate/[login]/+page.server.ts";
export const imports = ["_app/immutable/nodes/5.a3Nm5sqo.js","_app/immutable/chunks/CVs2tmhh.js","_app/immutable/chunks/Kugo0zVn.js"];
export const stylesheets = ["_app/immutable/assets/5.QD6_KxdH.css"];
export const fonts = [];
