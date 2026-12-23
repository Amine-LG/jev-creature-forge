// One picture of a creature twice: without any place, and at home in the habitat of its own answers. Without a browser.
//   node tests/proof/place.mjs OUT FILES...
// The place is painted by the app's own code (static/forge3d/habitat.js), with the ground under the feet; the soft shadow is left out.
import { mkdirSync, readFileSync } from 'fs'; import { basename, dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import sharp from 'sharp';
const at = p => pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '../..', p)).href;
const { modelOf, label } = await import(at('tools/test/shot.mjs')), { Soft } = await import(at('static/forge3d/soft.js'));
globalThis.document ||= { createElement: () => ({ getContext: () => ({}) }) };
const { Habitat, known } = await import(at('static/forge3d/habitat.js'));
const TAN = Math.tan(13 * Math.PI / 180), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const VIEWS = [[.55, .12], [1.57, .08]];
// Two pictures (three-quarter and side) without a place, and the same two at home.
export function views(m, habitat, res = 300) {
  const soft = new Soft(); soft.load(m); const W = res * 2, sets = [m.skin, ...(m.extras || [])], lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const { pos } of sets) for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); }
  const c = lo.map((v, k) => (v + hi[k]) / 2), place = known(habitat) ? habitat : 'studio', floor = { x: c[0], z: c[2], y: lo[1], reach: Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2 * 1.35 || 1, travel: 0 }, out = { plain: [], home: [], place };
  for (const [yaw, pitch] of VIEWS) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), Z = [sy * cp, sp, cy * cp], X = [cy, 0, -sy], Y = cross(Z, X);
    const camera = room => { let d = 1e-9; for (const { pos } of sets) for (let i = 0; i < pos.length; i += 9) { const p = [pos[i] - c[0], pos[i + 1] - c[1], pos[i + 2] - c[2]], x = p[0] * X[0] + p[2] * X[2], y = p[0] * Y[0] + p[1] * Y[1] + p[2] * Y[2]; d = Math.max(d, Math.max(Math.abs(x), Math.abs(y)) / (TAN * room) + p[0] * Z[0] + p[1] * Z[1] + p[2] * Z[2]); } return { X, Y, Z, eye: c.map((v, k) => v + Z[k] * d), d, dist: d, focal: W / 2 / TAN, cx: W / 2, cy: W / 2, lift: 0, tanX: TAN, tanY: TAN }; };
    const laid = (cam, back) => { soft.size(W, W); for (const _ of soft.frame(cam)); const C = soft.rgba, b = Buffer.alloc(res * res * 3); for (let y = 0, o = 0; y < res; y++) for (let x = 0; x < res; x++, o += 3) { let r = 0, g = 0, u = 0, a = 0; for (const i of [y * 2 * W + x * 2, y * 2 * W + x * 2 + 1, (y * 2 + 1) * W + x * 2, (y * 2 + 1) * W + x * 2 + 1]) { const q = C[i], k = q >>> 24; r += (q & 255) * k; g += (q >>> 8 & 255) * k; u += (q >>> 16 & 255) * k; a += k; } const k = 1 - a / 1020, B = back(x, y); b[o] = r / 1020 + B[0] * k; b[o + 1] = g / 1020 + B[1] * k; b[o + 2] = u / 1020 + B[2] * k; } return b; };
    out.plain.push(laid(camera(.92), (x, y) => { const g = 148 - 34 * y / res; return [g, g + 2, g + 6]; }));
    const cam = camera(.74), px = new Uint32Array(res * res); new Habitat().render(px, new Float32Array(res * res), res, res, cam, place, floor, 0, false); out.home.push(laid(cam, (x, y) => { const p = px[y * res + x]; return [p & 255, p >>> 8 & 255, p >>> 16 & 255]; }));
  }
  return out;
}
// The two pictures side by side, without a word on them.
export const strip = (two, res = 300) => sharp({ create: { width: res * 2, height: res, channels: 3, background: '#1b1c18' } }).composite(two.map((b, i) => ({ input: b, raw: { width: res, height: res, channels: 3 }, left: i * res, top: 0 }))).jpeg({ quality: 92 });
export { label, modelOf, sharp };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...files] = process.argv.slice(2); mkdirSync(out, { recursive: true });
  for (const f of files) try { const d = JSON.parse(readFileSync(f)), ph = d.phenotype || d, name = basename(f, '.json'), v = views(await modelOf(ph), ph.habitat); await strip([v.plain[0], v.home[0]]).toFile(join(out, name + '.jpg')); console.log(name, 'drawn', v.place); } catch (e) { console.log(basename(f), 'FAILED', e.message); }
}
