// Turns an assembled body and its phenotype into one light, finished picture of the creature: a mesh, a texture that
// already holds colour, fur, relief and wear, light per corner, and a few thousand locks of hair. Everything is worked
// out here once, so drawing it later costs almost nothing. Pure and synchronous: runs in a worker and in Node.
import { BLOCK, clamp, fbm, mix, pn, smooth } from './noise.js';
import { FLAT, unwrap } from './atlas.js';
import { COVERS, PART_NAMES, W, covering, paint, patterned, scarred, scars } from './coat.js';
import { SUN, Shade, lit, mood } from './light.js';
import { hair, hairMap } from './hair.js';
export { PART_NAMES };
const GLOSS = [.10, .20, .75, .42, .12, .60, .85, .05, .10], CLEAR = { glass: 1, crystal: 1, ice: 1, energy: 1, slime: 1, smoke: 1 };
const ENC = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const v = (i / 4096) ** 2; ENC[i] = Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }

// A body keeps its texture layout, so a new colour on the same body skips that work.
const layouts = new WeakMap(), room = new Map();
function layoutOf(body, size) { let m = layouts.get(body); if (m?.size !== size) layouts.set(body, m = { ...unwrap(body.pos, body.normal, body.tri, size), size }); return m; }
// Large work arrays are kept between creatures: asking the system for fresh ones costs more than the work itself.
function scratch(name, Type, n, fill = 0) { let a = room.get(name); if (!a || a.length !== n) room.set(name, a = new Type(n)); a.fill(fill); return a; }

export function bake(body, ph, extras = [], { size = 1024, hairs = 2000 } = {}) {
  const now = () => performance.now(), ms = {}; let t0 = now(); const lap = k => { const t = now(); ms[k] = Math.round(t - t0); t0 = t; };
  const U = body.unit, S = ph.state || {}, wet = S.wet || 0, moss = S.moss || 0, clear = CLEAR[ph.material], coverA = clear ? 1 : COVERS[ph.cover] ?? 0, coverB = clear ? 1 : COVERS[ph.second?.cover] ?? coverA, coverH = clear ? null : COVERS[ph.head_cover] ?? null, box = bounds(body.pos);
  const map = layoutOf(body, size); lap('layout');
  const coat = paint(body, ph); lap('coat');
  const M = mood(ph.scene), shade = new Shade([body, ...extras.filter(e => e.pos.length)], box), light = lightOf(body, shade, M, body.ao); smoothLight(light, body.tri); lap('light');
  const color = texture(body, ph, map, coat, { size, coverA, coverB, coverH, wet, moss, scale: S.scale || 92 }, lap);
  const src = map.source, take = (A, w, Type = A.constructor) => { const o = new Type(src.length * w); for (let i = 0; i < src.length; i++) for (let k = 0; k < w; k++) o[i * w + k] = A[src[i] * w + k]; return o; };
  const skin = { pos: take(body.pos, 3), normal: take(body.normal, 3), uv: map.uv.slice(), tri: map.tri.slice(), light: take(light, 3), joints: take(body.joints, 4, Uint16Array), weights: take(body.weights, 4), part: take(coat.part, 1), gloss: Math.max(GLOSS[coverA], wet * (coverA === 4 ? .45 : .7)), clear: clear ? (ph.glass || [.72, .86, .84]) : null };
  const vane = coverA === 8, furry = [coverA, coverB, coverH].some(c => c === 0 || c === 8), cards = furry && !skin.clear ? hair(body, coat, light, ph, vane, hairs) : null; lap('hair');
  for (const e of extras) e.light = lightOf({ pos: e.pos, normal: e.normal, count: e.pos.length / 3 }, shade, M, null, e.twoSided); lap('extras');
  return { skin, map: { size, color }, hair: cards, hairMap: cards ? hairMap(vane) : null, eyes: body.eyes, eye: ph.eye, extras, ms, charts: map.charts, box };
}
function bounds(p) { const min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9]; for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < min[k]) min[k] = p[i]; if (p[i] > max[k]) max[k] = p[i]; } return { min, max }; }
function lightOf(m, shade, M, ao, two) { const n = m.count, L = new Float32Array(n * 3), P = m.pos, N = m.normal, other = [0, 0, 0]; for (let i = 0; i < n; i++) { const o = i * 3, a = ao ? clamp(ao[i]) : 1; lit(L, o, M, shade, P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], a * a); if (two) { lit(other, 0, M, shade, P[o], P[o + 1], P[o + 2], -N[o], -N[o + 1], -N[o + 2], a); for (let k = 0; k < 3; k++) L[o + k] = Math.max(L[o + k], .5 * (L[o + k] + other[k])); } } return L; }
// One gentle pass over the mesh hides the grid the shadow was drawn on.
function smoothLight(L, tri) { const n = L.length / 3, s = new Float32Array(L.length), c = new Uint16Array(n); for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], d = tri[t + 2]; for (let k = 0; k < 3; k++) { const m = L[a * 3 + k] + L[b * 3 + k] + L[d * 3 + k]; s[a * 3 + k] += m; s[b * 3 + k] += m; s[d * 3 + k] += m; } c[a] += 3; c[b] += 3; c[d] += 3; } for (let i = 0; i < n; i++) if (c[i]) for (let k = 0; k < 3; k++) L[i * 3 + k] = s[i * 3 + k] / c[i]; }

function texture(body, ph, map, coat, { size, coverA, coverB, coverH, wet, moss, scale }, lap) {
  const { uv, source, tri, face, scale: ppu } = map, P = body.pos, N = body.normal, D = body.dir, U = body.unit, area = size * size, T = tri.length / 3, own = scratch('own', Int32Array, area, -1), BU = scratch('u', Float32Array, area), BV = scratch('v', Float32Array, area);
  // 1. Which triangle, and where in it, each texel shows.
  for (let t = 0; t < T; t++) {
    const a = tri[t * 3] * 2, b = tri[t * 3 + 1] * 2, c = tri[t * 3 + 2] * 2, ax = uv[a] * size - .5, ay = uv[a + 1] * size - .5, bx = uv[b] * size - .5, by = uv[b + 1] * size - .5, cx = uv[c] * size - .5, cy = uv[c + 1] * size - .5, det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(det) < 1e-9) continue; const e = 1 / det, x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .01)), x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx) + .01)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .01)), y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, cy) + .01));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) * e, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * e; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const i = y * size + x; own[i] = t; BU[i] = u; BV[i] = v; }
  }
  lap('raster');
  // 2. Fur: noise combed along the groom, in a fine grain and in locks.
  const furA = coverA === 0, furB = coverB === 0, combing = furA || furB || coverH === 0, head = coverH === null ? null : headOf(body), fine = combing ? scratch('fine', Float32Array, area) : null, lock = combing ? scratch('lock', Float32Array, area) : null;
  if (combing) comb(own, size, tri, source, face, P, D, U, ppu, fine, lock); lap('comb');
  // 3. Colour and height.
  const n = body.count, big = new Float32Array(n), tone = new Float32Array(n), cuts = scars(body, S(ph)), hurt = cuts.length ? new Uint8Array(n) : null; for (let i = 0; i < n; i++) { const x = P[i * 3] / U, y = P[i * 3 + 1] / U, z = P[i * 3 + 2] / U; big[i] = fbm(x * 9, y * 9, z * 9); tone[i] = pn(x * 7, y * 7, z * 7) - .5; if (hurt && scarred(cuts.map(c => ({ ...c, w: c.w + .02 * U })), P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) > 0) hurt[i] = 1; }
  const RGB = scratch('rgb', Float32Array, area * 3), H = scratch('height', Float32Array, area), c = [0, 0, 0], tip = [0, 0, 0], root = [0, 0, 0], Tn = [0, 0, 0], Sn = [0, 0, 0], { one, other, blend, mark, kind } = coat, ink = ph.ink || [.01, .006, .004], v = new Float64Array(W), claw = body.claw, along = body.along, ao = body.ao, FACE = PART_NAMES.indexOf('eyes'), CLAW = [.055, .044, .036];
  for (let i = 0; i < area; i++) {
    const t = own[i]; if (t < 0) continue; const u = BU[i], w = BV[i], q = 1 - u - w, a = source[tri[t * 3]], b = source[tri[t * 3 + 1]], d = source[tri[t * 3 + 2]], A = a * 3, B = b * 3, E = d * 3;
    const px = P[A] * q + P[B] * u + P[E] * w, py = P[A + 1] * q + P[B + 1] * u + P[E + 1] * w, pz = P[A + 2] * q + P[B + 2] * u + P[E + 2] * w, x = px / U, y = py / U, z = pz / U;
    let set = one, cover = coverA; if (blend) { let k = blend[a] * q + blend[b] * u + blend[d] * w; if (k > -1.8 && k < 1.8) k += (pn(x * 60, y * 40, z * 60) - .5) * .9 + (combing ? (lock[i] - .5) * 1.2 + (fine[i] - .5) * 1.4 : (pn(x * 160, y * 110, z * 160) - .5) * 1.4); if (k > 0) { set = other; cover = coverB; } } if (head) { const k = head[a] * q + head[b] * u + head[d] * w; if (k > .02 && k + (pn(x * 45, y * 45, z * 45) - .5) * .5 > .5) cover = coverH; }
    const oa = a * W, ob = b * W, od = d * W; for (let k = 0; k < W; k++) v[k] = set[oa + k] * q + set[ob + k] * u + set[od + k] * w; c[0] = v[0]; c[1] = v[1]; c[2] = v[2]; const len = v[9], cl = claw[a] * q + claw[b] * u + claw[d] * w, o = ao[a] * q + ao[b] * u + ao[d] * w, B0 = big[a] * q + big[b] * u + big[d] * w, tn = tone[a] * q + tone[b] * u + tone[d] * w, m = mark[a] * q + mark[b] * u + mark[d] * w; let h = 0;
    if (kind) patterned(c, px, py, pz, along[a] * q + along[b] * u + along[d] * w, m, kind, ink, 1);
    const scar = hurt && (hurt[a] || hurt[b] || hurt[d]) ? scarred(cuts, px, py, pz) : 0;
    if (cover === 0) {
      const bare = 1 - smooth(len, .0008, .0032), deep = smooth(len / U, .010, .040), f = fine[i], l = lock[i], r = .30 + .45 * deep; let s = clamp(mix(f, .62 * f + .38 * l, .3 + .7 * deep));
      if (bare < 1) { const lift = smooth(s, .12, .60), light = smooth(f, 1 - v[10] * 1.1, 1.02) * .75; for (let k = 0; k < 3; k++) c[k] = mix(c[k] * mix(mix(1, clamp(v[6 + k] / Math.max(1e-4, v[k]), .2, 2), r), 1, lift), kind ? c[k] * clamp(v[3 + k] / Math.max(1e-4, v[k]), .5, 2.2) : v[3 + k], light); const g = mix(.96 + .10 * l, .74 + .46 * l, deep) * mix(.84 + .24 * s, .56 + .62 * s, deep) * (1 - .42 * wet) * (1 + .30 * tn) * (1 - bare) + bare; c[0] *= g * (1 + .07 * tn); c[1] *= g; c[2] *= g * (1 - .10 * tn); h = s * mix(.0010, .0034, deep) * (1 - bare); }
      if (bare > 0) { const k = .95 + .10 * pn(x * 120, y * 120, z * 120); c[0] *= mix(1, k, bare); c[1] *= mix(1, k, bare); c[2] *= mix(1, k, bare); h += bare * .0005 * pn(x * 170, y * 170, z * 170); }
    } else {
      let tx = D[A] * q + D[B] * u + D[E] * w, ty = D[A + 1] * q + D[B + 1] * u + D[E + 1] * w, tz = D[A + 2] * q + D[B + 2] * u + D[E + 2] * w, l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const nx = N[A] * q + N[B] * u + N[E] * w, ny = N[A + 1] * q + N[B + 1] * u + N[E + 1] * w, nz = N[A + 2] * q + N[B + 2] * u + N[E + 2] * w; Tn[0] = tx; Tn[1] = ty; Tn[2] = tz; Sn[0] = ty * nz - tz * ny; Sn[1] = tz * nx - tx * nz; Sn[2] = tx * ny - ty * nx; tip[0] = v[3]; tip[1] = v[4]; tip[2] = v[5];
      const smoothSkin = v[11] > .3 && cover !== 4 && cover !== 7 && cover !== 6 ? 1 : cover; h = covering(smoothSkin, c, tip, x, y, z, Tn, Sn, B0, coat.part[a] < 3 ? 1 : 0, ny, o, wet, moss, scale); c[0] *= 1 + .18 * tn; c[1] *= 1 + .16 * tn; c[2] *= 1 + .12 * tn;
    }
    if (scar) { const k = scar * .7, s = .8 + .4 * pn(x * 160, y * 160, z * 160); c[0] = mix(c[0], (cover === 4 ? .16 : .42) * s, k); c[1] = mix(c[1], (cover === 4 ? .15 : .20) * s, k); c[2] = mix(c[2], (cover === 4 ? .14 : .17) * s, k); h -= .002 * scar; }
    if (cl > .05 && cover !== 4 && cover !== 6 && cover !== 7) { const k = smooth(cl, .25, .6), s = .75 + .5 * pn(x * 22, y * 90, z * 22); for (let j = 0; j < 3; j++) c[j] = mix(c[j], CLAW[j] * s, k); h *= 1 - k; }
    if (cl < -.05) { const k = smooth(-cl, .25, .6); for (let q = 0; q < 3; q++) c[q] = mix(c[q], [.62, .55, .42][q], k); h *= 1 - k; }          // teeth
    const j = i * 3; RGB[j] = c[0]; RGB[j + 1] = c[1]; RGB[j + 2] = c[2]; H[i] = h;
  }
  lap('shade');
  // 4. Relief: light the small bumps from the key light's side and paint the result in.
  const out = new Uint8ClampedArray(area * 4), dir = Array.from({ length: 6 }, (_, f) => { const F = FLAT[f >> 1]; return [SUN[F[0]], SUN[F[1]]]; }), k = ppu * U * .5 * .85;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const t = own[i]; if (t < 0) continue; const h = H[i], L = x && own[i - 1] >= 0 ? H[i - 1] : h, R = x < size - 1 && own[i + 1] >= 0 ? H[i + 1] : h, B = y && own[i - size] >= 0 ? H[i - size] : h, F = y < size - 1 && own[i + size] >= 0 ? H[i + size] : h, s = dir[face[t]]; let g = -((R - L) * s[0] + (F - B) * s[1]) * k; g = 1 + (g > 0 ? .75 * g / (1 + g) : .85 * g / (1 - g)); const o = i * 4, j = i * 3; out[o] = ENC[(Math.sqrt(clamp(RGB[j] * g)) * 4096) | 0]; out[o + 1] = ENC[(Math.sqrt(clamp(RGB[j + 1] * g)) * 4096) | 0]; out[o + 2] = ENC[(Math.sqrt(clamp(RGB[j + 2] * g)) * 4096) | 0]; out[o + 3] = 255; }
  // 5. Colours run on past every cut, so filtering never picks up emptiness.
  let edge = []; for (let i = 0; i < area; i++) if (out[i * 4 + 3] === 0) { const x = i % size; if (x && out[i * 4 - 1] || x < size - 1 && out[i * 4 + 7] || i >= size && out[(i - size) * 4 + 3] || i < area - size && out[(i + size) * 4 + 3]) edge.push(i); }
  for (let pass = 0; pass < 5 && edge.length; pass++) { const vals = new Uint8Array(edge.length * 3), next = []; edge.forEach((i, e) => { let r = 0, g = 0, b = 0, n = 0; const x = i % size, y = (i / size) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= size || Y >= size) continue; const o = (Y * size + X) * 4; if (out[o + 3]) { r += out[o]; g += out[o + 1]; b += out[o + 2]; n++; } } vals[e * 3] = r / n; vals[e * 3 + 1] = g / n; vals[e * 3 + 2] = b / n; }); edge.forEach((i, e) => { const o = i * 4; out[o] = vals[e * 3]; out[o + 1] = vals[e * 3 + 1]; out[o + 2] = vals[e * 3 + 2]; out[o + 3] = 255; }); if (pass < 4) { for (const i of edge) { const x = i % size; if (x && !out[i * 4 - 1]) { out[i * 4 - 1] = 1; next.push(i - 1); } if (x < size - 1 && !out[i * 4 + 7]) { out[i * 4 + 7] = 1; next.push(i + 1); } if (i >= size && !out[(i - size) * 4 + 3]) { out[(i - size) * 4 + 3] = 1; next.push(i - size); } if (i < area - size && !out[(i + size) * 4 + 3]) { out[(i + size) * 4 + 3] = 1; next.push(i + size); } } for (const i of next) out[i * 4 + 3] = 0; } edge = next; }
  // Far mip levels average in the empty ground: give it the creature's own middle colour.
  let r = 0, g = 0, b = 0, m = 0; for (let i = 0; i < area; i += 37) if (own[i] >= 0) { r += out[i * 4]; g += out[i * 4 + 1]; b += out[i * 4 + 2]; m++; } m ||= 1; for (let i = 0; i < area; i++) if (!out[i * 4 + 3]) { out[i * 4] = r / m; out[i * 4 + 1] = g / m; out[i * 4 + 2] = b / m; out[i * 4 + 3] = 255; }
  lap('relief'); return out;
}
const S = ph => ph.state?.scars || 0;
// How much each corner belongs to the head: it follows the head bone or one of the bones that hang from it.
function headOf({ bones, joints, weights, count }) { const on = bones.map(b => /^(head|skull)/.test(b.name)); bones.forEach((b, i) => { let p = i; for (let k = 0; k < 40 && p >= 0; k++) { if (on[p]) { on[i] = true; break; } p = bones[p].parent; } }); const o = new Float32Array(count); for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) if (on[joints[i * 4 + k]]) o[i] += weights[i * 4 + k]; return o; }

// Smears noise along the hair direction inside each piece of skin.
function comb(own, size, tri, source, face, P, D, U, ppu, fine, lock) {
  const area = size * size, dx = new Float32Array(tri.length / 3), dy = new Float32Array(tri.length / 3), white = scratch('white', Float32Array, area), soft = scratch('soft', Float32Array, area);
  for (let t = 0; t < dx.length; t++) { const F = FLAT[face[t] >> 1]; let u = 0, v = 0; for (let j = 0; j < 3; j++) { const q = source[tri[t * 3 + j]] * 3; u += D[q + F[0]]; v += D[q + F[1]]; } const l = Math.hypot(u, v) || 1; dx[t] = u / l; dy[t] = v / l; }
  let s = 77; for (let i = 0; i < area; i++) { if (own[i] < 0) continue; s = (Math.imul(s, 1664525) + 1013904223) >>> 0; white[i] = s / 4294967296; }
  // Locks are a few texels wide.
  const c = 1 / 3.4; for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { if (own[i] < 0) continue; const X = x * c, Y = y * c, a = X | 0, b = Y | 0, u = X - a, v = Y - b, p = BLOCK[(b * 97 + a) & 32767], q = BLOCK[(b * 97 + a + 1) & 32767], r = BLOCK[(b * 97 + 97 + a) & 32767], w = BLOCK[(b * 97 + 98 + a) & 32767]; soft[i] = p + (q - p) * u + (r + (w - r) * u - p - (q - p) * u) * v; }
  const run = (from, to, steps, stride, gain) => { for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { if (own[i] < 0) continue; let sum = from[i] * 1.2, w = 1.2; for (let way = -1; way <= 1; way += 2) { let X = x + .5, Y = y + .5, t = own[i]; for (let k = 1; k <= steps; k++) { X += dx[t] * way * stride; Y += dy[t] * way * stride; const j = (Y | 0) * size + (X | 0), e = own[j]; if (e === undefined || e < 0) break; const g = 1 - .6 * k / steps; sum += from[j] * g; w += g; t = e; } } const v = (sum / w - .5) * gain + .5; to[i] = v < 0 ? 0 : v > 1 ? 1 : v; } };
  run(white, fine, 7, 1, 2.7); run(soft, lock, 7, 2, 2.4);
}
