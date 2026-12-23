// What was decided must be seen. A finished creature is built as the page builds it, every thing it should have gets
// its own flat colour, and it is looked at from the front, from three quarters, from the side, from behind and from
// above. Then what can be seen is counted and held against what the plan and its lines say.
// What is worn is looked at once more with its paint on: from the front it must show and differ from what it lies on.
//   node tools/test/seen.mjs [--out DIR] [--worn] phenotype.json ...      (with --out, one flat-colour strip per creature; --worn: only what is worn)
// Exit code 1 when something is hidden or lost.
import { mkdirSync, readFileSync } from 'fs'; import { basename, join } from 'path'; import { fileURLToPath } from 'url';
import { modelOf } from './shot.mjs';                    // also gives Node the little of a browser that the builder asks for
const at = p => new URL('../../static/forge3d/' + p, import.meta.url);
const { loadPart } = await import(at('assembly/library.js')), { assemble } = await import(at('assembly/assemble.js')), { extras } = await import(at('skin/extras.js'));
const load = n => loadPart(n, async n => readFileSync(new URL('../../static/assets3d/lite/' + n + '.glb', import.meta.url)));
// The shapes only: nothing is painted, so a creature takes a few seconds.
async function shapes(ph) { const body = await assemble(ph.plan, load, .46); return { body, skin: { pos: body.pos, tri: body.tri, joints: body.joints, weights: body.weights }, extras: extras(body, ph), eyes: body.eyes }; }

const VIEWS = { front: [0, .08], quarter: [.6, .18], side: [1.57, .08], behind: [3.14, .16], above: [.01, 1.45] }, RES = 360;
const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
// The fewest pixels, in the best view of a 360 pixel picture, at which a thing is there for somebody who looks.
const LEAST = { eye: 12, head: 150, leg: 40, arm: 40, tail: 50, tentacle: 30, horns: 20, wings: 120, worn: 30, back: 150 };

// Which thing each bone belongs to. The first bone of a limb lies inside the body and does not show that the limb is there.
function owners(body) {
  const of = body.bones.map(b => /^head/.test(b.name) ? 'head ' + b.name : /^tail|^stalk/.test(b.name) ? 'tail' : /^flipper/.test(b.name) ? `arm ${b.name.replace(/\.\d+$/, '')}` : 'body');
  for (const [kind, list] of [['leg', body.legs], ['arm', body.arms], ['tentacle', body.chains]]) (list || []).forEach((l, i) => l.bones.slice(l.bones.length > 2 ? 1 : 0).forEach(b => { of[b] = `${kind} ${i}`; }));
  return of;
}

// A small ball for an eye: the page draws the eyes as balls of their own.
function ball(at, r) {
  const P = [], N = 8, p = (i, j) => { const a = Math.PI * i / N, b = 2 * Math.PI * j / (N * 2); return [at[0] + r * Math.sin(a) * Math.cos(b), at[1] + r * Math.cos(a), at[2] + r * Math.sin(a) * Math.sin(b)]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < N * 2; j++) P.push([p(i, j), p(i + 1, j), p(i + 1, j + 1)], [p(i, j), p(i + 1, j + 1), p(i, j + 1)]);
  return P;
}

export function things(m) {
  const names = [], id = n => { const i = names.indexOf(n); return i >= 0 ? i : names.push(n) - 1; }, tris = [], B = m.body, of = owners(B);
  const { pos, tri, joints, weights } = m.skin, at = v => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
  const lead = v => { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (weights[v * 4 + k] > w) { w = weights[v * 4 + k]; b = joints[v * 4 + k]; } return of[b] || 'body'; };
  const group = new Array(pos.length / 3).fill(null).map((_, v) => lead(v));
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]]; tris.push([at(a), at(b), at(c), id(group[b] === group[c] ? group[b] : group[a])]); }
  for (const e of m.extras || []) {
    if (e.mat === 3 && e.name !== 'wings') continue;                       // glass: what is inside a helmet is seen through it
    const kind = e.name === 'horns' || e.name === 'wings' ? e.name : e.name === 'tail' || e.name === 'fan' ? 'tail' : 'worn:' + e.name, P = e.pos, T = e.tri;
    for (let i = 0; i < T.length; i += 3) { const q = [T[i], T[i + 1], T[i + 2]].map(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); tris.push([...q, id(kind === 'horns' || kind === 'wings' ? `${kind} ${q[0][0] + q[1][0] + q[2][0] < 0 ? 'right' : 'left'}` : kind)]); }
  }
  (m.eyes || []).forEach((e, i) => { const k = id('eye ' + i); for (const t of ball(e.at, e.r * 1.05)) tris.push([...t, k]); });
  return { names, tris };
}

// One view without perspective: which thing is nearest at every pixel, and how near.
export function draw(tris, [yaw, pitch], frame) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), Z = [sy * cp, sp, cy * cp], X = [cy, 0, -sy], Y = [-sy * sp, cp, -cy * sp], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ids = new Int32Array(RES * RES).fill(-1), depth = new Float32Array(RES * RES).fill(-1e9), k = RES * .96 / frame.size;
  const put = p => { const q = [p[0] - frame.c[0], p[1] - frame.c[1], p[2] - frame.c[2]]; return [RES / 2 + dot(q, X) * k, RES / 2 - dot(q, Y) * k, dot(q, Z)]; };
  for (const [a, b, c, id] of tris) {
    const A = put(a), B = put(b), C = put(c), area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(RES - 1, Math.ceil(Math.max(A[1], B[1], C[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(RES - 1, Math.ceil(Math.max(A[0], B[0], C[0]))); x++) {
      const px = x + .5, py = y + .5, u = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / area, v = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / area, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      const d = u * A[2] + v * B[2] + w * C[2], i = y * RES + x; if (d > depth[i]) { depth[i] = d; ids[i] = id; }
    }
  }
  return { ids, depth };
}
function frameOf(tris) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const t of tris) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], t[v][k]); hi[k] = Math.max(hi[k], t[v][k]); }
  const c = lo.map((v, k) => (v + hi[k]) / 2); let r = 0; for (const t of tris) for (let v = 0; v < 3; v++) r = Math.max(r, Math.hypot(t[v][0] - c[0], t[v][1] - c[1], t[v][2] - c[2])); return { c, size: 2 * r };
}

// What the plan asks for, and what the lines shown to the person promise.
export function asked(ph) {
  const p = ph.plan, limbs = p.limbs || [], count = role => 2 * limbs.filter(l => l.role === role).length, heads = p.heads?.length ?? 0;
  const want = { heads, eyes: p.eyes?.count ?? 0, legs: count('leg'), arms: count('arm') + (p.rise?.arms ? 2 : 0), tentacles: p.ring?.count ?? 0, tail: p.tail || p.tails?.length ? 1 : 0, wings: ph.parts?.wings ? 2 : 0, horns: ph.parts?.horns ? 1 : 0, back: (p.back || []).length, worn: (ph.worn || []).map(w => w.shape || w.id), clothes: !!ph.clothes, hair: !!ph.hair, lines: {} };
  for (const l of Object.values(ph.why || {}).flat()) for (const [, n, what] of String(l.text).matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(?:\w+\s+)?(arms|legs|eyes|heads|tails|tentacles|wings)\b/gi)) want.lines[what.toLowerCase()] = WORD[n.toLowerCase()];
  return want;
}

// What is worn, on the painted creature. Its own pixels are counted from the front (what hangs on the back: from the best side), and along its
// outline each pixel is held against the one a little further out: the share of the outline where the two differ clearly (OKLab, .10) is its
// contrast. A growth such as moss counts; single hairs, which are drawn as thin cards, do not. Against empty space
// an outline is always clear. The light of the page is not part of it.
const CLEAR = .10, OUTLINE = .4, AWAY = 4, lab = ([r, g, b]) => { const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .6300 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const light = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export async function wearing(ph) {
  const list = ph.worn || []; if (!list.length) return [];
  const m = await modelOf(ph, { size: 512 }), tris = [], of = [], paint = [], { pos, tri, uv } = m.skin, C = m.map.color, W = m.map.size, names = list.map(w => w.shape || w.id);
  const add = (P, a, b, c, who, colour) => { tris.push([...[a, b, c].map(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), tris.length]); of.push(who); paint.push(lab(colour)); };
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]], at = k => Math.min(W - 1, Math.max(0, Math.floor((uv[a * 2 + k] + uv[b * 2 + k] + uv[c * 2 + k]) / 3 * W))), o = (at(1) * W + at(0)) * 4; add(pos, a, b, c, -1, [light(C[o]), light(C[o + 1]), light(C[o + 2])]); }
  for (const e of m.extras) {
    if (e.mat === 3) continue; const who = names.reduce((best, n, i) => e.name.startsWith('worn_' + n) && (best < 0 || n.length > names[best].length) ? i : best, -1);
    for (let i = 0; i < e.tri.length; i += 3) { const [a, b, c] = [e.tri[i], e.tri[i + 1], e.tri[i + 2]]; add(e.pos, a, b, c, who, [0, 1, 2].map(k => (e.color[a * 3 + k] + e.color[b * 3 + k] + e.color[c * 3 + k]) / 3)); }
  }
  const frame = frameOf(tris), look = v => { const { ids } = draw(tris, v, frame); return list.map((_, w) => { let n = 0, edge = 0, clear = 0; const own = i => ids[i] >= 0 && of[ids[i]] === w;
    for (let y = AWAY; y < RES - AWAY; y++) for (let x = AWAY; x < RES - AWAY; x++) { const i = y * RES + x; if (!own(i)) continue; n++; for (const s of [1, -1, RES, -RES]) { if (own(i + s)) continue; const o = i + s * AWAY; if (own(o)) continue; edge++; if (ids[o] < 0) { clear++; continue; } const p = paint[ids[i]], q = paint[ids[o]]; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= CLEAR) clear++; } }
    return { pixels: n, contrast: edge ? clear / edge : 0 }; }); }, front = look(VIEWS.front), rest = list.some(w => w.at === 'back') ? ['quarter', 'side', 'behind'].map(k => look(VIEWS[k])) : [];
  return list.map((w, i) => { const r = w.at === 'back' ? [front, ...rest].map(v => v[i]).sort((a, b) => b.pixels - a.pixels)[0] : front[i]; return { name: names[i], pixels: r.pixels, contrast: Math.round(r.contrast * 100) / 100, seen: r.pixels >= LEAST.worn && r.contrast >= OUTLINE }; });
}

export async function seen(ph, { out, name } = {}) {
  const m = await shapes(ph), { names, tris } = things(m), frame = frameOf(tris), best = names.map(() => 0), pictures = [], depths = {};
  for (const [view, v] of Object.entries(VIEWS)) { const d = draw(tris, v, frame), n = names.map(() => 0); for (const i of d.ids) if (i >= 0) n[i]++; n.forEach((c, i) => { best[i] = Math.max(best[i], c); }); pictures.push(d.ids); depths[view] = d; }
  // Eyes are counted close up: somebody who wants to see a face comes nearer.
  const face = tris.filter(t => /^(head|eye)/.test(names[t[3]]));
  if (m.eyes?.length && face.length) { const near = frameOf(face); for (const v of [VIEWS.front, VIEWS.quarter, [-.6, .18], VIEWS.side, [-1.57, .08], VIEWS.above]) { const d = draw(tris, v, near), n = names.map(() => 0); for (const i of d.ids) if (i >= 0) n[i]++; names.forEach((x, i) => { if (x.startsWith('eye ')) best[i] = Math.max(best[i], n[i]); }); } }
  const want = asked(ph), found = kind => names.map((n, i) => [n, best[i]]).filter(([n]) => n.split(/[ :]/)[0] === kind), shown = (kind, least = LEAST[kind]) => found(kind).filter(([, c]) => c >= least).length, lost = [];
  const short = (what, need, have, built) => { if (have < need) lost.push(`${what}: ${need} asked, ${have} to be seen${built !== undefined && built < need ? `, only ${built} built` : ''}`); };
  short('heads', want.heads, shown('head'), found('head').length);
  short('eyes', want.eyes, shown('eye'), m.eyes?.length ?? 0);
  short('legs', want.legs, shown('leg'), m.body.legs.length);
  short('arms', want.arms, shown('arm'), new Set(found('arm').map(([n]) => n)).size);
  short('tentacles', want.tentacles, shown('tentacle'), m.body.chains?.length ?? 0);
  if (want.tail && found('tail').length) short('tail', 1, shown('tail'));          // a tail that is part of the trunk has no bones of its own
  short('wings', want.wings, shown('wings'), found('wings').length);
  if (want.horns) short('horns or antlers', 1, shown('horns'), found('horns').length);
  const worn = found('worn');
  for (const w of want.worn) if (!worn.some(([n, c]) => n.includes(w) && c >= LEAST.worn)) lost.push(`worn: ${w} ${worn.some(([n]) => n.includes(w)) ? 'is hidden' : 'was not made'}`);
  const looks = await wearing(ph); for (const w of looks) if (!w.seen) lost.push(`worn: ${w.name} ${w.pixels < LEAST.worn ? `shows only ${w.pixels} pixels from the front` : `is lost in what lies around it (${Math.round(w.contrast * 100)} % of its outline differs)`}`);
  if (want.clothes && !worn.some(([n, c]) => n.startsWith('worn:clothes') && c >= LEAST.worn)) lost.push('clothes: not to be seen');
  if (want.hair && !worn.some(([n, c]) => n === 'worn:hair' && c >= LEAST.worn)) lost.push('hair: not to be seen');
  // What sits on the back is fused into the skin: it is seen as far as the creature looks different without it.
  for (const [i, D] of (ph.plan.back || []).entries()) {
    const bare = things(await shapes({ ...ph, plan: { ...ph.plan, back: ph.plan.back.filter((_, k) => k !== i) } })); let most = 0;
    for (const [view, v] of Object.entries(VIEWS)) { const a = depths[view], b = draw(bare.tris, v, frame); let c = 0; for (let k = 0; k < a.ids.length; k++) if ((a.ids[k] < 0) !== (b.ids[k] < 0) || (a.ids[k] >= 0 && Math.abs(a.depth[k] - b.depth[k]) > .012 * frame.size)) c++; most = Math.max(most, c); }
    if (most < LEAST.back) lost.push(`back: ${D.kind} changes only ${most} pixels`);
  }
  const have = { eyes: shown('eye'), legs: shown('leg'), arms: shown('arm'), heads: shown('head'), tails: shown('tail'), tentacles: shown('tentacle'), wings: shown('wings') };
  for (const [what, n] of Object.entries(want.lines)) if (what in have && have[what] !== n && !(/^(arms|legs)$/.test(what) && have.tentacles + have[what] >= n) && !(what === 'tails' && have.tails) && !(what === 'wings' && n > 2)) lost.push(`the lines say ${n} ${what}, ${have[what]} to be seen`);
  if (out) { const sharp = (await import('sharp')).default, w = RES * pictures.length, raw = Buffer.alloc(w * RES * 3, 40); pictures.forEach((ids, v) => { for (let i = 0; i < ids.length; i++) if (ids[i] >= 0) { const n = names[ids[i]], o = (Math.floor(i / RES) * w + v * RES + i % RES) * 3, h = n === 'body' ? null : (ids[i] * 137.5) % 360; const c = h === null ? [170, 170, 170] : [0, 8, 4].map(k => { const t = (k + h / 30) % 12; return Math.round(255 * (.55 - .4 * Math.max(-1, Math.min(t - 3, 9 - t, 1)))); }); raw.set(c, o); } }); mkdirSync(out, { recursive: true }); await sharp(raw, { raw: { width: w, height: RES, channels: 3 } }).jpeg({ quality: 85 }).toFile(join(out, `${name || 'seen'}.jpg`)); }
  return { lost, have, want, worn: looks, things: Object.fromEntries(names.map((n, i) => [n, best[i]])) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--out'), out = i >= 0 ? args.splice(i, 2)[1] : null, k = args.indexOf('--worn'), only = k >= 0 && !!args.splice(k, 1); let bad = 0, all = 0, clear = 0;
  for (const f of args) {
    const name = basename(f, '.json');
    try { const d = JSON.parse(readFileSync(f));
      if (only) { const r = await wearing(d.phenotype || d); if (!r.length) continue; all += r.length; const poor = r.filter(w => !w.seen); clear += r.length - poor.length; bad += poor.length > 0; console.log(`${poor.length ? 'LOST' : 'ok  '} ${name}: ${r.map(w => `${w.seen ? '' : '!'}${w.name} ${w.pixels} px ${Math.round(w.contrast * 100)} %`).join(', ')}`); continue; }
      const r = await seen(d.phenotype || d, { out, name }); if (r.lost.length) { bad++; console.log(`LOST ${name}: ${r.lost.join('; ')}`); } else console.log(`ok   ${name}`); }
    catch (e) { bad++; console.log(`FAILED ${name}: ${e.message}`); }
  }
  console.log(only ? `${clear} of ${all} things worn are seen` : `${args.length - bad} of ${args.length} show everything`); process.exitCode = bad ? 1 : 0;
}
