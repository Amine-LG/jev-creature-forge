// Heavy work away from the page: texture coordinates, picture compression, the printable solid, the archive.
import { unwrap, tangents } from './atlas.js';
import { png, stl, zip } from './files.js';
import { solid } from './solid.js';
const JOBS = { unwrap: a => { const u = unwrap(a); return { ...u, tangent: tangents(u.source.length ? pick(a.pos, u.source) : a.pos, pick(a.normal, u.source), u.uv, u.index) }; }, png: ({ image, channels }) => png(image, channels), zip: ({ files }) => zip(files), solid: a => { const s = solid(a, text => self.postMessage({ note: text })); return { ...s, file: stl(s.pos, s.tri, a.note) }; } };
function pick(a, ids) { const o = new Float32Array(ids.length * 3); for (let i = 0; i < ids.length; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[ids[i] * 3 + k]; return o; }
self.onmessage = async ({ data: { id, job, args } }) => { try { const result = await JOBS[job](args), share = new Set(); for (const v of [result, ...Object.values(result)]) if (ArrayBuffer.isView(v)) share.add(v.buffer); self.postMessage({ id, result }, [...share]); } catch (error) { self.postMessage({ id, error: String(error?.stack || error) }); } };
