// What colour the animal is at every point of its skin: regions, patterns, scars, the meeting of two animals, and the
// look of each covering (fur, feathers, scales, stone, shell, bark, metal, skin). Ported from the old shaders.
import { BLOCK, CELL, cells, clamp, fbm, hash, mix, pn, random, smooth } from './noise.js';
import { KIND, NATURAL, PAINT, kindOf, warm } from './matter.js';
export const REGIONS = ['ear_in', 'ear_out', 'nose', 'lid', 'lip', 'bridge', 'muzzle', 'chin', 'browspot', 'cheek', 'eyering', 'forehead', 'tail', 'tail_tip', 'pad', 'paw', 'leg_lower', 'leg_upper', 'throat', 'ruff', 'nape', 'belly', 'saddle', 'flank'];
export const PART_NAMES = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns', 'arms', 'belly', 'back', 'beak', 'fin', 'mane', 'shell', 'tusks', 'trunk'];
const PART_OF = { ear_in: 'ears', ear_out: 'ears', nose: 'muzzle', lip: 'muzzle', bridge: 'muzzle', muzzle: 'muzzle', chin: 'muzzle', lid: 'eyes', eyering: 'eyes', browspot: 'eyes', cheek: 'head', forehead: 'head', tail: 'tail', tail_tip: 'tail', pad: 'feet', paw: 'feet', leg_lower: 'legs', leg_upper: 'legs', throat: 'neck', ruff: 'neck', nape: 'neck', belly: 'belly', saddle: 'back', flank: 'body' };
export const COVERS = { fur: 0, wool: 0, skin: 1, wet: 2, scales: 3, stone: 4, clay: 4, chitin: 5, shell: 5, plates: 5, metal: 9, bark: 7, feathers: 8 };
// Colours beside one: the hues next to it on both sides, one darker and one paler.
const besides = memo => c => { const k = c.join(); if (memo.k === k) return memo.v; const hi = Math.max(...c), lo = Math.min(...c), t = (by, f) => { const g = hi - lo || 1e-6, h = (hi === c[0] ? (c[1] - c[2]) / g + 6 : hi === c[1] ? (c[2] - c[0]) / g + 2 : (c[0] - c[1]) / g + 4) + by; return [5, 3, 1].map(n => { const q = (n + h) % 6; return f * (hi - g * Math.max(0, Math.min(1, q, 4 - q))); }); }; memo.k = k; return memo.v = [t(-.35, .6), c, t(.2, 1.25), t(.35, 1.4), t(-.15, .9)]; }, family = besides({});
const FLOW = [[.55, .03, .22], [.80, .36, .02], [.02, .42, .34], [.06, .10, .62], [.30, .03, .50]];      // linear light
const PATTERNS = { none: 0, stripes: 1, zebra: 2, shoulder_band: 15, tear_spots: 16, rosettes: 3, rosettes_dot: 3, clouds: 3, spots: 4, soft_spots: 4, tabby: 5, thin_stripes: 5, faint_stripes: 5, brindle: 5, leg_stripes: 5, wild_dog: 6, white_spots: 7, patches: 8, giraffe: 9, ringed_tail: 10, mask_rings: 11, badger: 12, owl: 13, owl_heart: 14, bands: 17, big_spots: 18, flowing: 19, flowing_near: 20, broken_bands: 21, mackerel: 22, tiger: 23, leopard: 24, jaguar: 25, cheetah: 26, lynx: 27, sashes: 28, snake_saddles: 29, snake_diamonds: 30 };
const ONLY = o => ({ ...Object.fromEntries(REGIONS.map(r => [r, 0])), ...o }), INKS = { 9: [.20, .075, .022] }, COMMON = [.0105, .0059, .0036];
export const inkOf = (kind, ink) => INKS[kind] && (!ink || Math.abs(ink[0] - COMMON[0]) < .002) ? INKS[kind] : ink;          // a giraffe's patches are chestnut, not black
const BASE = { saddle: 1, flank: 1, nape: .9, ruff: .8, leg_upper: .7, leg_lower: .55, tail: .9, tail_tip: 1, forehead: .5, cheek: .45, belly: .28, throat: .2, paw: .15, eyering: .1, ear_out: 0 };
const FACE = { bridge: .02, muzzle: .02, cheek: .45, lid: .02, eyering: .1 }, ON_TOP = { saddle: 1, flank: .45, nape: .9, ruff: .7, forehead: 0, cheek: 0, muzzle: 0, bridge: 0, belly: 0, throat: 0, tail: .8 }, REACH = {
  mackerel: { forehead: .9, cheek: .6, eyering: .25, browspot: .7, bridge: .25, leg_upper: .55, leg_lower: .40, paw: 0, throat: .25, belly: .15, ear_out: 0 },
  tiger: { forehead: 1, cheek: 1, eyering: 1, browspot: 1, lid: .3, bridge: .1, leg_upper: .8, leg_lower: .5, throat: .2, ruff: .85, belly: .55, ear_out: 0 }, lynx: { forehead: .8, cheek: 1, eyering: .4, browspot: .6, bridge: .1, saddle: .6, flank: .7, leg_upper: .9, leg_lower: .9, paw: .3, belly: .4, tail: 0, tail_tip: 0, ear_out: 0 },
  leopard: { forehead: .5, cheek: .5, eyering: .3, browspot: .5, bridge: .15, muzzle: .1, ruff: .8, throat: .5, belly: .5, leg_upper: .72, leg_lower: .5, paw: .4, tail: .8, ear_out: 0 }, cheetah: { saddle: .66, flank: .66, nape: .6, ruff: .6, forehead: .4, cheek: .4, eyering: .1, browspot: .3, bridge: .1, throat: .1, belly: .12, leg_upper: .62, leg_lower: .5, paw: .2, tail: .8, tail_tip: 1, ear_out: 0 },
  tear_spots: FACE, shoulder_band: { forehead: 0, cheek: 0, eyering: 0, tail: 0, tail_tip: 0 },
  zebra: { belly: .55, leg_lower: 1, leg_upper: 1, paw: .8, cheek: 1, forehead: 1, ruff: 1, nape: 1, throat: 1, bridge: .8, eyering: .8, muzzle: 0, tail_tip: 0 }, tabby: { leg_lower: .8 }, sashes: { belly: 1, throat: 1, nape: 1, ruff: 1, cheek: 1, tail: 1 }, snake_saddles: ON_TOP, snake_diamonds: ON_TOP, bands: { leg_upper: 0, leg_lower: 0, paw: 0, pad: 0, forehead: 0, cheek: 0, nape: 0, ruff: 0, throat: 0, belly: .7, tail: 1, tail_tip: 1, ear_out: 0 }, broken_bands: { leg_upper: .7, leg_lower: .35, paw: 0, pad: 0, forehead: .5, bridge: .35, cheek: .3, muzzle: .1, nape: .9, ruff: .7, throat: .1, belly: 0, saddle: 1, flank: .75, tail: 1, tail_tip: 1, ear_out: 0 }, leg_stripes: { saddle: 0, flank: 0, nape: 0, ruff: 0, leg_upper: 1, leg_lower: .9, tail: 0, tail_tip: 0, forehead: 0, cheek: 0, belly: 0, throat: 0 },
  white_spots: { nape: .3, ruff: .15, leg_upper: .3, leg_lower: 0, tail: 0, tail_tip: 0, forehead: 0, cheek: 0, belly: 0, throat: 0, paw: 0 }, giraffe: { leg_lower: .4, forehead: .3, cheek: .3, nape: 1, ruff: 1, throat: 1, leg_upper: 1 },
  patches: { leg_lower: .3, forehead: .8, cheek: .8, belly: .6 }, wild_dog: { forehead: 0, cheek: 0, belly: 1, leg_lower: 1, leg_upper: 1, throat: .5 },
  ringed_tail: ONLY({ tail: 1, tail_tip: 1 }), mask_rings: ONLY({ tail: 1, tail_tip: 1, eyering: .5, lid: .5 }), badger: ONLY({ forehead: 1, cheek: 1, eyering: 1, lid: 1, browspot: 1, bridge: .8, ear_out: .6, nape: .5 }), owl: ONLY({ cheek: 1, eyering: 1, browspot: 1, lid: 1, bridge: 1, muzzle: 1, nose: 1, chin: 1 }),
};

// Values kept at every corner: main 0-2, tip 3-5, root 6-8, hair length 9, share of light tips 10, wet 11.
export const W = 12;
// Long hair lies over its neighbours, so where regions meet its colour wins.
const add = (O, o, A, a, w) => { const c = w * (1 + 26 * A[a + 9]); for (let k = 0; k < 9; k++) O[o + k] += c * A[a + k]; for (let k = 9; k < W; k++) O[o + k] += w * A[a + k]; };
const even = (O, o, s) => { const c = s + 26 * O[o + 9]; for (let k = 0; k < 9; k++) O[o + k] /= c; for (let k = 9; k < W; k++) O[o + k] /= s; };
// A part without a look of its own takes the look of what it belongs to.
const UP = { trunk: 'head', shell: 'back', tusks: 'head', beak: 'muzzle', muzzle: 'head', ears: 'head', eyes: 'head', mane: 'neck', feet: 'legs', belly: 'body', back: 'body' }, CLEARISH = [.72, .86, .84];
const DARK = [.01, .006, .004];
// The pattern and ink a look wears: its own, or those of the whole animal.
export const wears = (look, coat, ph) => look?.pattern !== undefined ? [look.pattern, look.ink] : [coat.kind, inkOf(coat.kind, ph.ink) || DARK];
export function looksOf(ph, layer) {
  // A beak or a fin that is part of the skin is described under parts, like horns.
  const L = { ...(ph.looks || {}) }; for (const k of ['beak', 'fin', 'shell', 'tusks', 'trunk']) { const p = ph.parts?.[k]; if (p && (p.main || p.material || p.over)) L[k] = { material: p.material, over: p.over, color: p.color || p.main, ...L[k] }; }
  const whole = { ...(L.coat || {}), ...(L.all || {}) }, own = M => PAINT[M] === undefined ? null : PAINT[M] === 15 ? 0 : PAINT[M], base = { cover: null, color: null, over: null }, dress = (e, l) => { if (l?.material && own(l.material) !== null) { e.cover = own(l.material); e.color = l.color || null; } else if (l?.color) e.color = l.color; if (l?.over) e.over = layer(l.over); if (l?.pattern !== undefined) { e.named = l.pattern; e.pattern = PATTERNS[l.pattern] ?? 0; e.ink = inkOf(e.pattern, l.ink) || DARK; } return e; };
  if (KIND[ph.material]) { base.cover = PAINT[ph.material]; const g = ph.glass; base.color = KIND[ph.material] <= 2 ? null : g && g.some((v, k) => Math.abs(v - CLEARISH[k]) > .01) ? g : NATURAL[ph.material]; }
  if (ph.state?.moss > .05) base.over = layer({ kind: 'moss', amount: .22 + .38 * ph.state.moss });          // old damp stone and bark
  dress(base, whole); const list = [base], of = PART_NAMES.map(p => { const chain = []; for (let q = p; q; q = UP[q]) chain.unshift(q === 'eyes' ? L.eyes?.over && { over: L.eyes.over } : L[q]); if (!chain.some(Boolean)) return 0; list.push(chain.reduce(dress, { ...base })); return list.length - 1; });
  // Energy on one part only: the coat stays, and thin veins of light run through it, in the colour of the eyes when no other was named.
  for (const l of list) if (l !== base && l.cover === PAINT.energy && base.cover !== PAINT.energy) { const c = l.color || ph.looks?.eyes?.color || ph.eye?.iris || NATURAL.energy, most = Math.max(...c.slice(0, 3)) || 1; l.glow = c.slice(0, 3).map(v => v / most); l.cover = base.cover; l.color = base.color; }
  for (const l of list) if (l.cover === PAINT.energy && warm(l.color || ph.coat?.flank)) l.cover = PAINT.lava;
  return { list, of, plain: list.length === 1 && base.cover === null && !base.color && !base.over };
}
// Where the two skins meet. A part keeps its own material, and a head that is lent keeps its own skin: then the seam is a
// few centimetres wide and stays at the neck. Two coats of one kind still run into each other as far as was asked.
export function seam(ph) {
  const { spread = .1, shift = 0 } = ph.second?.edge || {}, plan = ph.plan || {}, lent = !plan.rise && (plan.heads?.[0]?.owner || 0) !== (plan.trunk?.owner || 0), mixed = COVERS[ph.cover] !== COVERS[ph.second?.cover], clean = ph.clothes || mixed;
  return { spread: clean ? Math.min(spread, .022) : spread, shift: lent ? Math.max(-.02, Math.min(.02, shift)) : shift };
}
// Who lies next to whom, and in how many triangles. Found once for a body: smoothing then visits each neighbour once.
const rings = new WeakMap();
function ringOf(body) {
  let r = rings.get(body); if (r) return r; const { count: n, tri } = body, start = new Int32Array(n + 1); for (const v of tri) start[v + 1] += 2; for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const all = new Int32Array(start[n]), fill = start.slice(0, n); for (let t = 0; t < tri.length; t += 3) for (let j = 0; j < 3; j++) { const a = tri[t + j]; all[fill[a]++] = tri[t + (j + 1) % 3]; all[fill[a]++] = tri[t + (j + 2) % 3]; }
  const at = new Int32Array(n + 1), to = new Int32Array(start[n]), times = new Float64Array(start[n]), seen = new Int32Array(n).fill(-1); let m = 0;
  for (let i = 0; i < n; i++) { at[i] = m; for (let e = start[i]; e < start[i + 1]; e++) { const b = all[e]; if (seen[b] >= at[i]) times[seen[b]]++; else { seen[b] = m; to[m] = b; times[m++] = 1; } } } at[n] = m;
  rings.set(body, r = { at, to, times }); return r;
}
// Every corner takes the mean of its neighbours, 120 times over. The same power of the same step is a short sum of Chebyshev polynomials,
// x^n = sum of c[k] T[k](x), whose terms die out like exp(-k*k/2n): 44 steps give what 120 give, to less than a thousandth.
const POWER = new Map();
function chebyshev(n) { let c = POWER.get(n); if (c) return c; const last = Math.min(n, Math.ceil(4 * Math.sqrt(n))); let a = Float64Array.of(1); for (let p = 0; p < n; p++) { const b = new Float64Array(p + 2); for (let k = 0; k <= p; k++) { if (!k) b[1] += a[0]; else { b[k + 1] += a[k] / 2; b[k - 1] += a[k] / 2; } } a = b; } c = a.slice(0, last + 1); POWER.set(n, c); return c; }
function ramp(body, rows, passes = 120, keep = .6) {
  const n = body.count, { at, to, times } = ringOf(body), c = chebyshev(passes); let was = new Float32Array(n * 9), now = new Float32Array(n * 9); const A = new Float32Array(n * 9), part = new Float64Array(times.length);
  for (let i = 0; i < n; i++) { let sum = 0; for (let e = at[i]; e < at[i + 1]; e++) sum += times[e]; for (let e = at[i]; e < at[i + 1]; e++) part[e] = times[e] / sum; for (let k = 0; k < 9; k++) was[i * 9 + k] = rows[i * W + k]; }
  for (let q = 0; q < A.length; q++) A[q] = c[0] * was[q];
  for (let pass = 1; pass < c.length; pass++) {
    const twice = pass > 1 ? 2 : 1, less = pass > 1 ? 1 : 0, much = c[pass], next = pass > 1 ? was : now, from = pass > 1 ? now : was;          // T[k+1] = 2 x T[k] - T[k-1], written over the one before
    for (let i = 0; i < n; i++) {
      const o = i * 9, end = at[i + 1]; let e = at[i], s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, s5 = 0, s6 = 0, s7 = 0, s8 = 0; if (e === end) { s0 = from[o]; s1 = from[o + 1]; s2 = from[o + 2]; s3 = from[o + 3]; s4 = from[o + 4]; s5 = from[o + 5]; s6 = from[o + 6]; s7 = from[o + 7]; s8 = from[o + 8]; }
      for (; e < end; e++) { const j = to[e] * 9, w = part[e]; s0 += w * from[j]; s1 += w * from[j + 1]; s2 += w * from[j + 2]; s3 += w * from[j + 3]; s4 += w * from[j + 4]; s5 += w * from[j + 5]; s6 += w * from[j + 6]; s7 += w * from[j + 7]; s8 += w * from[j + 8]; }
      next[o] = s0 = twice * s0 - less * next[o]; next[o + 1] = s1 = twice * s1 - less * next[o + 1]; next[o + 2] = s2 = twice * s2 - less * next[o + 2]; next[o + 3] = s3 = twice * s3 - less * next[o + 3]; next[o + 4] = s4 = twice * s4 - less * next[o + 4]; next[o + 5] = s5 = twice * s5 - less * next[o + 5]; next[o + 6] = s6 = twice * s6 - less * next[o + 6]; next[o + 7] = s7 = twice * s7 - less * next[o + 7]; next[o + 8] = s8 = twice * s8 - less * next[o + 8];
      if (much) { A[o] += much * s0; A[o + 1] += much * s1; A[o + 2] += much * s2; A[o + 3] += much * s3; A[o + 4] += much * s4; A[o + 5] += much * s5; A[o + 6] += much * s6; A[o + 7] += much * s7; A[o + 8] += much * s8; }
    }
    if (pass > 1) [was, now] = [now, was];
  }
  const all = new Float64Array(9); for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) all[k] += A[i * 9 + k] / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) rows[i * W + k] = mix(all[k], A[i * 9 + k], keep);
}
// How much each corner belongs to each look. Smoothed, so a border has room to wander.
function share(body, W0, K) { const n = body.count, tri = body.tri; let W = W0; for (let pass = 0; pass < 3; pass++) { const s = new Float32Array(n * K), c = new Float32Array(n); for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], d = tri[t + 2]; for (let k = 0; k < K; k++) { const m = W[a * K + k] + W[b * K + k] + W[d * K + k]; s[a * K + k] += m; s[b * K + k] += m; s[d * K + k] += m; } c[a] += 3; c[b] += 3; c[d] += 3; } for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) s[i * K + k] = c[i] ? s[i * K + k] / c[i] : W[i * K + k]; W = s; } return W; }
// Shell, plates and quills are horn, darker than the coat; tusks are ivory. Neither has hair or a pattern.
function hard(row, o, g, s) { const sum = s + 26 * row[o + 9]; for (let k = 0; k < 3; k++) { const c = g === 4 ? [.70, .62, .46][k] : .45 * row[o + k] / sum + [.030, .022, .014][k]; row[o + k] = c * s; row[o + 3 + k] = Math.min(1, c * 1.5) * s; row[o + 6 + k] = c * .5 * s; } row[o + 9] = 0; row[o + 11] = .1 * s; }
const ARMED = new Set(['legs', 'feet', 'body', 'back', 'belly'].map(p => PART_NAMES.indexOf(p)));
export function paint(body, ph, looks) {
  const n = body.count, R = body.regions, table = c => { const t = new Float32Array(24 * W); REGIONS.forEach((r, i) => { const s = c[r] || c.flank; if (s) t.set([s[0], s[1], s[2], s[4], s[5], s[6], s[8], s[9], s[10], s[3], s[7], s[11]], i * W); }); return t; };
  const A = table(ph.coat), two = ph.second && body.kin, B = two ? table(ph.second.coat) : null, AC = ph.looks?.arms?.coat ? table({ ...ph.coat, ...ph.looks.arms.coat }) : null, one = new Float32Array(n * W), other = two ? new Float32Array(n * W) : null, part = new Uint8Array(n), mark = new Float32Array(n), drawn = ph.marks?.[ph.pattern] || ph.pattern, kind = PATTERNS[ph.flow ? `flowing_${ph.flow}` : drawn] ?? 0;          // marks: how this animal wears a pattern, a cat its stripes
  const reach = name => REGIONS.map(r => ({ ...BASE, ...REACH[name] })[r] ?? 0), trim = ph.plan?.thing?.trim || {}, amount = kind ? reach(drawn).map((v, r) => trim[REGIONS[r]] ? 0 : v) : new Array(24).fill(0), own = (looks?.list || []).map(l => l.pattern === undefined ? amount : l.pattern ? reach(l.named) : new Array(24).fill(0)), parts = REGIONS.map(r => PART_NAMES.indexOf(ph.plan?.thing && PART_OF[r] === 'neck' ? 'body' : PART_OF[r]));          // a thing has no neck: what bears that colour is a piece of its body
  const [NECK, MUZZLE, ARMS, MANE, BEAK, FIN, SHELL, TUSKS, TRUNK] = ['neck', 'muzzle', 'arms', 'mane', 'beak', 'fin', 'shell', 'tusks', 'trunk'].map(p => PART_NAMES.indexOf(p)), bird = !!body.sockets?.billed || !!ph.parts?.beak, K = looks?.list.length || 1, share0 = K > 1 ? new Float32Array(n * K) : null, armed = new Float32Array(n); { const on = new Set((body.arms || []).flatMap(a => a.bones || [])); if (on.size) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (on.has(body.joints[i * 4 + k])) armed[i] += body.weights[i * 4 + k]; }
  const shelled = kind === 17 && (ph.plan?.back || []).some(b => b.kind === 'snail');          // the bands of a snail lie on its shell
  // A mane is hair that is long next to the coat around it: a lion or a horse has one, a wolf's thick neck is a neck.
  const hairy = r => (ph.coat[r] || ph.coat.flank || [])[3] || 0, LONG = REGIONS.map(r => hairy(r) > .07 * body.unit && hairy(r) > 2.4 * hairy('flank')); if (looks && !['ruff', 'nape', 'throat'].some(r => LONG[REGIONS.indexOf(r)])) looks.of[NECK] = looks.of[NECK] || looks.of[MANE];
  // Only where the hair of this corner really is long: the neck of a horse that carries a human chest has a nape, but no mane.
  const maned = i => { let l = 0, s = 0; for (let r = 0; r < 24; r++) { const w = R[i * 24 + r]; l += w * hairy(REGIONS[r]); s += w; } return l > .055 * body.unit * s; };
  const name = (r, i) => { const p = parts[r]; const g = body.grown ? body.grown[i] : 0; return g === 2 ? FIN : g === 3 ? SHELL : g === 4 ? TUSKS : g === 5 ? TRUNK : g === 1 || body.claw[i] > .9 && R[i * 24 + 2] > .95 ? BEAK : armed[i] > .5 && ARMED.has(p) ? ARMS : p === NECK && LONG[r] && maned(i) ? MANE : p === MUZZLE && bird && (r === 2 || body.claw[i] > .4) ? BEAK : p; };
  // A neck borrowed from another animal: how much each corner belongs to the bones of the neck.
  const lent = ph.looks?.neck?.coat, NC = lent && looks ? table(Object.fromEntries(REGIONS.map(r => [r, lent[r] || (r === 'belly' ? lent.throat : lent.nape)]))) : null, necked = NC ? new Float32Array(n) : null; if (necked) body.bones.forEach((b, at) => { if (/^neck\d/.test(b.name)) for (let i = 0; i < n * 4; i++) if (body.joints[i] === at) necked[i >> 2] += body.weights[i]; });
  // It ends at the skull: the back of a head moves with the neck, and would carry the borrowed pattern up to the crown.
  const jaw = necked && body.bones.find(b => b.name === 'head'), last = jaw && body.bones.filter(b => /^neck\d$/.test(b.name)).at(-1); if (last) { const d = [0, 1, 2].map(k => jaw.head[k] - last.head[k]), l = Math.hypot(...d) || 1; for (let i = 0; i < n; i++) if (necked[i]) { const up = ([0, 1, 2].reduce((t, k) => t + (body.pos[i * 3 + k] - jaw.head[k]) * d[k], 0)) / l / body.unit; necked[i] *= 1 - smooth(up, -.012, .012); } }
  // A face nobody has seen has a bare skull: no hair grows on it and no dark cap is left where hair was.
  const skull = ph.plan?.heads?.some(h => h.form?.shape?.bald) ? new Float32Array(n) : null, [NAPE, RUFF, CHEEK] = ['nape', 'ruff', 'cheek'].map(r => REGIONS.indexOf(r)); if (skull) body.bones.forEach((b, at) => { if (/^head\d?$/.test(b.name)) for (let i = 0; i < n * 4; i++) if (body.joints[i] === at) skull[i >> 2] += body.weights[i]; });
  for (let i = 0; i < n; i++) {
    let s = 0, top = 0; const o = i * W; for (let r = 0; r < 24; r++) { const w = R[i * 24 + r]; if (w <= 0) continue; s += w; const p = name(r, i), at = skull && skull[i] > .5 && (r === NAPE || r === RUFF) ? CHEEK : r; mark[i] += w * (looks ? own[looks.of[p]] : amount)[r]; if (w > top) { top = w; part[i] = p; } if (share0) share0[i * K + looks.of[p]] += w; const mine = AC && p === ARMS ? AC : null, k = NC && necked ? necked[i] : 0; add(one, o, mine || A, at * W, w * (1 - k)); if (B) add(other, o, mine || B, at * W, w * (1 - k)); if (k) { add(one, o, NC, r * W, w * k); if (B) add(other, o, NC, r * W, w * k); if (share0) { share0[i * K + looks.of[p]] -= w * k; share0[i * K + looks.of[NECK]] += w * k; } mark[i] += w * k * (own[looks.of[NECK]][r] - own[looks.of[p]][r]); } }
    if (!s) s = 1; if (share0) for (let k = 0; k < K; k++) share0[i * K + k] /= s; mark[i] /= s; const coiled = shelled && body.grown?.[i] === 3; if (shelled) mark[i] = coiled ? .8 : 0; if (body.grown?.[i] === 3 || body.grown?.[i] === 4) { if (!coiled) mark[i] = 0; hard(one, o, body.grown[i], s); if (B) hard(other, o, body.grown[i], s); } even(one, o, s); if (B) even(other, o, s); if (skull && skull[i] > .3) { one[o + 9] = 0; if (B) other[o + 9] = 0; }
  }
  EYE[0] = Math.max(.012, Math.abs(body.eyes?.[0]?.at[0] || .05)); EYE[1] = body.eyes?.[0]?.at[1] ?? 9; EYE[2] = body.eyes?.[0]?.at[2] ?? 9; { const waist = body.eyes?.[0]?.facets && body.bones.find(b => b.name === 'spine2'); EYE[3] = waist ? waist.tail[2] : 9; }          // an insect wears its bands on the abdomen, behind the waist
  // Many small eyes are lost in a dark coat: each gets a pale ring of bare skin round it.
  if (body.eyes?.length > 2) for (const e of body.eyes) for (let i = 0; i < n; i++) { const d = Math.hypot(body.pos[i * 3] - e.at[0], body.pos[i * 3 + 1] - e.at[1], body.pos[i * 3 + 2] - e.at[2]) / e.r; if (d > 1.9) continue; const o = i * W; for (const A of other ? [one, other] : [one]) { const t = clamp((.16 - .3 * A[o] - .55 * A[o + 1] - .15 * A[o + 2]) / .08, 0, 1) * (1 - smooth(d, 1.3, 1.9)); for (let k = 0; k < 9; k++) A[o + k] = mix(A[o + k], [.52, .42, .30][k % 3], t); } }
  // A barn owl's face is a heart: the crown comes down in a point between the eyes, and the cheeks draw in to the chin.
  if (kind === 14 && body.eyes?.length) { const e = body.eyes[0].at, w = Math.abs(e[0]) || .05, crown = REGIONS.indexOf('nape') * W; for (let i = 0; i < n; i++) { let face = 0; for (let r = 2; r < 12; r++) face += R[i * 24 + r]; if (face < .05) { mark[i] = 0; continue; } face = smooth(face, .3, .7); const x = Math.abs(body.pos[i * 3]) / w, y = (body.pos[i * 3 + 1] - e[1]) / w, top = 1.35 - Math.max(0, .75 - x) * 1.9 - Math.max(0, x - 1.1) * 1.1, side = y > 0 ? 2.1 : 2.1 + y * .62, inside = smooth(Math.min(top - y, side - x), -.10, .22) * smooth(body.pos[i * 3 + 2], e[2] - 1.6 * w, e[2] - .8 * w); mark[i] = inside; for (let k = 0; k < 9; k++) one[i * W + k] = mix(one[i * W + k], A[crown + k], (1 - inside) * face); } }
  // A dark band that runs up both front legs and over the shoulders, as a giant panda has it.
  if (kind === 15) { const front = (body.legs || []).filter(l => l.front), back = (body.legs || []).filter(l => !l.front), z = l => body.bones[l.bones[0]].head[2], mid = a => a.reduce((s, l) => s + z(l), 0) / a.length; if (front.length) { const on = new Set(front.flatMap(l => l.bones)), zs = mid(front), wide = (back.length ? zs - mid(back) : .7 * body.unit) * .22; for (let i = 0; i < n; i++) { let limb = 0, face = 0; for (let k = 0; k < 4; k++) if (on.has(body.joints[i * 4 + k])) limb += body.weights[i * 4 + k]; for (let r = 0; r < 12; r++) face += R[i * 24 + r]; mark[i] = Math.max(limb, 1 - smooth(Math.abs(body.pos[i * 3 + 2] - zs + wide * .55), wide * .7, wide * 1.25)) * (1 - clamp(face * 2)); const m = smooth(mark[i] + .5 * (pn(body.pos[i * 3] * 20, body.pos[i * 3 + 1] * 20, body.pos[i * 3 + 2] * 20) - .5), .35, .65), leg = REGIONS.indexOf('leg_lower') * W; mark[i] = 0; for (let k = 0; k < 9; k++) one[i * W + k] = mix(one[i * W + k], A[leg + k], m); } } }
  // How much the second animal shows. The border runs in irregular tongues, never in a straight line.
  let blend = null; if (two) { const { spread, shift } = seam(ph), H = body.height; blend = new Float32Array(n); for (let i = 0; i < n; i++) { const d = body.kin[i] / H + shift; if (Math.abs(d) > spread * 2.2) { blend[i] = d > 0 ? 3 : -3; continue; } const x = body.pos[i * 3] / H, y = body.pos[i * 3 + 1] / H, z = body.pos[i * 3 + 2] / H, q = (pn(x * 9, y * 5, z * 9) - .5) * .9 + (pn(x * 24, y * 15, z * 24) - .5) * .6; blend[i] = clamp((d + q * spread) / (spread * .55), -3, 3); } }
  if (blend && ph.second.plain) for (let i = 0; i < n; i++) mark[i] *= clamp(.5 - blend[i], 0, 1);      // the spots of one animal stop where the plain skin of the other begins
  // Metal, glass and stone have no hair to break the edge between the colour of the back and of the belly: there it would read
  // as a flat plate laid on the chest. So it fades over a wide margin, and the belly stays nearer the colour of the back.
  if (looks && [KIND.metal, KIND.gold, KIND.glass].includes(kindOf(looks.list[0].cover)) || looks && looks.list[0].cover === PAINT.stone) for (const rows of other ? [one, other] : [one]) ramp(body, rows);
  return { one, other, blend, part, mark, kind, shares: share0 && share(body, share0, K), K };
}

const EYE = [.05, 9, 9, 9];            // how far the eyes sit from the middle: a badger's stripes run through them
// Adds the coat pattern to colour c (three numbers, changed in place). geo: distance from the nose along the body.
export function patterned(c, x, y, z, geo, m, kind, colour, U) {
  if (!kind || m < .01) return; x /= U; y /= U; z /= U; geo /= U; let a = 0; const ax = Math.abs(x) + .013 * Math.sin(y * 31);
  if (kind === 1 || kind === 5) { const wob = pn(x * 5, y * 3.2, z * 5) + .5 * pn(x * 13, y * 13, z * 13), k = kind === 5 ? 1.7 : 1, w = Math.sin(6.2832 * (geo * 13.5 * k + 1.25 * wob)), cut = .30 + Math.min(.40, 2.1 * (pn(x * 8 + 7, y * 4 + 7, z * 13 + 7) - .47)) + .35 * (1 - m); a = smooth(w, cut, cut + .22) * (kind === 5 ? .55 : 1); }
  // A tabby: narrow broken bars down the sides, a line along the back, rings on legs and tail, an M on the brow and lines that run back from the eyes.
  else if (kind === 22) {
    const e = EYE[0], u = Math.abs(x) / e, t = (y - EYE[1]) / e, b = (z - EYE[2]) / e, face = 1 - smooth(Math.hypot(u, t, b + .8), 3.1, 4.0), wob = pn(x * 6, y * 4, z * 6) + .4 * pn(x * 17, y * 17, z * 17), line = (d, w) => 1 - smooth(Math.abs(d), w * .45, w);
    if (face < 1) { const thick = pn(x * 9 + 3, y * 5 + 3, z * 15 + 3), w = Math.sin(6.2832 * (geo * 21 + 1.25 * wob)), cut = .38 + 2.1 * (thick - .5) + .30 * (1 - m); a = smooth(w, cut, cut + .40) * .72; if (y > EYE[1] - 3.4 * e) a = Math.max(a, line(x + .010 * (wob - .7), .022) * smooth(m, .85, .98) * .8); }
    if (face > 0) { const j = .16 * (wob - .7), brow = smooth(t, .62, .95), back = smooth(b, .2, -1.4), M = Math.max(line(u - .30 - .10 * back - j, .17), line(u - .86 - .16 * back + j, .19), .9 * line(u - 1.42 - .12 * back - j, .17) * smooth(t, .8, 1.2)) * brow, side = smooth(u, 1.42, 1.75) * smooth(b, .35, -.1), q = t + .30 * (b + 1) - .15 * (u - 1.6) + j, C = Math.max(line(q + .12, .16), line(q + .95, .20), .8 * line(q + 1.75, .20)) * side * (1 - brow); a = mix(a, Math.max(M, C) * .88, face); }
  }
  // The great cats, each as it is marked in nature. The face is drawn in steps of the distance between its eyes: u sideways, t up, b forward.
  else if (kind >= 23 && kind <= 27) {
    const e = EYE[0], u = Math.abs(x) / e, t = (y - EYE[1]) / e, b = (z - EYE[2]) / e, face = 1 - smooth(Math.hypot(u, t, b + .8), 2.9, 3.7), line = (d, w) => 1 - smooth(Math.abs(d), w * .45, w), wob = pn(x * 5, y * 3.2, z * 5) + .5 * pn(x * 13, y * 13, z * 13), pale = (k, l) => { if (k > 0) { c[0] = mix(c[0], .78 * l, k); c[1] = mix(c[1], .70 * l, k); c[2] = mix(c[2], .58 * l, k); } };
    if (kind === 23) {
      // Narrow stripes that taper, some of them split; on the brow bows one above the other, white over the eyes, bars that run round the cheek.
      if (face < 1) { const w = Math.sin(6.2832 * (geo * 14 + 1.15 * wob)), thick = pn(x * 7 + 7, y * 3.4 + 7, z * 12 + 7), cut = .46 + clamp(1.9 * (thick - .47), -.42, .5) + .38 * (1 - m); a = smooth(w, cut, cut + .16) * (1 - .85 * smooth(w, .955, .985) * smooth(pn(x * 9, y * 5, z * 9 + 5), .5, .62)); }
      if (face > 0) {
        const j = .22 * (wob - .7), q = t - .50 * (b + .3) + .16 * u * u + j, brow = smooth(t, .75, 1.05) * (1 - smooth(u, 1.25, 1.75)), bow = smooth(Math.sin(6.2832 * (q * 1.75 + .05)), .25 + .55 * smooth(u, .5, 1.6), .62 + .4 * smooth(u, .5, 1.6)) * (1 - .8 * line(u, .10)), r = Math.hypot(u - .85, t + .1, .75 * b) + j, side = smooth(u, 1.35, 1.75) * (1 - smooth(t, .55, 1.0)), bar = smooth(Math.sin(6.2832 * (r * 1.45 - .28)), .30, .62) * smooth(r, 1.25, 1.5), corner = line(t + .06 - .34 * (u - 1.4) + j * .4, .13) * smooth(u, 1.3, 1.5) * (1 - smooth(u, 2.0, 2.3)) * smooth(b, -1.1, -.6);
        pale(face * line(Math.hypot((u - 1.02) * .8, (t - .78) * 1.15), .62) * smooth(b, -1.2, -.7), 1); pale(face * .8 * side * (1 - smooth(t, -.1, .5)), .92); a = mix(a, Math.max(bow * brow, bar * side, corner), face);
      }
    } else if (kind === 24 || kind === 25) {
      // Rosettes: a ring of three to five dark dabs round a darker yellow. A jaguar's are larger, fewer and hold small spots. Head, legs and belly carry plain spots.
      const big = m > .80 && face < .5, f = big ? kind === 25 ? 11.5 : 13.5 : 30, j = .30 * pn(x * 22, y * 22, z * 22), broken = pn(x * f * 1.7 + 5, y * f * 1.7, z * f * 1.7);
      cells(x * f + j, y * f + j, z * f + j); const d = CELL[0], g = CELL[1], id = CELL[2];
      if (!big) a = (1 - smooth(d, .24 + .10 * id, .31 + .10 * id)) * (1 - face * smooth(b, .0, .5));
      else { const ring = kind === 25 ? smooth(g, .10, .15) * (1 - smooth(g, .25, .33)) * (1 - smooth(d, .58, .68)) : smooth(d, .22, .27) * (1 - smooth(d, .40, .46)) * smooth(g, .02, .08), within = kind === 25 ? smooth(g, .22, .32) : 1 - smooth(d, .24, .36); a = ring * (kind === 25 ? smooth(broken, .34, .46) : smooth(broken, .22, .34)); if (kind === 25 && id > .35) a = Math.max(a, 1 - smooth(d + .10 * (broken - .5), .07, .12)); c[0] *= 1 - .24 * within; c[1] *= 1 - .34 * within; c[2] *= 1 - .44 * within; }
    } else if (kind === 26) {
      // Small full spots everywhere, rings on the last third of the tail, and a thin black line from the inner corner of each eye down beside the nose to the mouth.
      const f = mix(28, 40, face); cells(x * f, y * f, z * f); a = (1 - smooth(CELL[0], .23 + .10 * CELL[2], .30 + .10 * CELL[2])) * (1 - face * smooth(b, -.6, .1)); if (m > .84) a = mix(a, smooth(Math.sin(6.2832 * geo * 8), -.05, .2), smooth(m, .84, .92));
      const d = -t, tear = line(u - .50 - .10 * d - .06 * d * d, .105) * smooth(d, .02, .16) * (1 - smooth(d, 2.0, 2.3)) * smooth(b, -.5, -.1); pale(face * line(Math.hypot((u - 1.0) * .75, (t + .55) * 1.1), .5) * smooth(b, -.7, -.2), .95); if (tear > 0) { a = Math.max(a, tear); m = Math.max(m, tear); }
    } else {
      // Soft brown spots; on the cheek two dark bars that run back into the ruff, on the brow thin lines.
      const f = 17; cells(x * f, y * f, z * f); a = .62 * (1 - smooth(CELL[0], .20 + .10 * CELL[2], .34 + .10 * CELL[2])) * (1 - face);
      if (face > 0) { const j = .16 * (wob - .7), side = smooth(u, 1.25, 1.6) * smooth(b, .2, -.3), q = t + .28 * (b + 1) + j; pale(face * line(Math.hypot((u - 1.0) * .8, (t + .1) * .9), .95) * smooth(b, -.9, -.3) * .7, .95); a = mix(a, Math.max(.9 * line(q + .35, .13) * side, line(q + 1.25, .20) * side, .7 * (line(u - .30, .11) + line(u - .80, .12)) * smooth(t, .85, 1.15)), face); }
    }
  }
  else if (kind === 2) { a = smooth(Math.sin(6.2832 * (geo * 9.5 + .55 * pn(x * 3, y * 2.4, z * 3))), -.02, .16); }
  else if (kind === 3) { const f = mix(26, 15.5, m), j = .35 * pn(x * 20, y * 20, z * 20); cells(x * f + j, y * f + j, z * f + j); const d = CELL[0], ring = smooth(d, .17, .23) * (1 - smooth(d, .33, .40)) * smooth(pn(x * f * 2.3 + CELL[2] * 9, y * f * 2.3, z * f * 2.3), .28, .42), dot = 1 - smooth(d, .24, .31), big = smooth(m, .55, .8), in_ = big * (1 - smooth(d, .2, .3)); a = mix(dot, ring, big); c[0] *= 1 - .3 * in_; c[1] *= 1 - .42 * in_; c[2] *= 1 - .54 * in_; }
  else if (kind === 4 || kind === 16) {
    // Two dark lines from the inner corners of the eyes to the mouth, as a cheetah has them.
    if (kind === 16) { const e = EYE[0], d = (EYE[1] - y) / e, line = (1 - smooth(Math.abs(Math.abs(x) / e - .56 - .10 * d + .05 * (pn(x * 60, y * 60, z * 60) - .5)), .07, .17)) * smooth(d, .05, .35) * (1 - smooth(d, 1.5, 1.9)) * smooth((z - EYE[2]) / e, -.3, .1); if (line > 0) for (let k = 0; k < 3; k++) c[k] = mix(c[k], colour[k], line); }
    cells(x * 27, y * 27, z * 27); a = 1 - smooth(CELL[0], .20 + .10 * CELL[2], .27 + .10 * CELL[2]); }
  else if (kind === 19 || kind === 20) { const FLOWS = kind === 20 ? family(colour) : FLOW;
    // Several strong colours that run into one another in wide, slow bends.
    const w = .9 * pn(x * 2.6, y * 2.6, z * 2.6), t = (((y * 2.1 + z * 1.3 + x * .5 + w * 1.7 + .35 * pn(x * 6, y * 6, z * 6)) % 1) + 1) % 1 * FLOWS.length, i = Math.floor(t), k = smooth(t - i, .25, .75);
    for (let j = 0; j < 3; j++) c[j] = mix(c[j], mix(FLOWS[i % FLOWS.length][j], FLOWS[(i + 1) % FLOWS.length][j], k), .92); return; }
  else if (kind === 18) { cells(x * 8.5 + .3, y * 8.5, z * 8.5 + .6); a = (1 - smooth(CELL[0], .30, .35)) * smooth(y - EYE[1], -.02, .04); }
  else if (kind === 17) { const s = Math.sin(6.2832 * (z * 7.2 + .03 * pn(x * 9, y * 9, z * 9))); a = smooth(s, -.10, .12) * (1 - smooth(z, EYE[3] - .04, EYE[3])); }
  else if (kind === 28) { let d = 9; for (const at of [.235, .47, .70]) d = Math.min(d, Math.abs(geo + .02 * Math.cos(y * 14) - at) - (at > .6 ? .022 : .036)); const rim = smooth(d, -.004, .003) * (1 - smooth(d, .012, .018)); a = 1 - smooth(d, -.004, .003); for (let k = 0; k < 3; k++) c[k] = mix(c[k], .012, rim * m); }          // three white sashes with a black edge: behind the eyes, round the middle, before the tail
  else if (kind >= 29) {          // the back of a snake: dark saddles that widen towards the spine, or a chain of diamonds with a pale edge
    const f = kind === 29 ? 5.2 : 6.6, u = geo * f + .10 * (pn(x * 9, y * 9, z * 9) - .5), d = Math.abs(u - Math.floor(u) - .5) * 2, top = smooth(m, .40, 1), e = kind === 29 ? d - .22 - .46 * top * top : d + 1.05 * (1 - top) - .74, pale = smooth(e, -.02, .05) * (1 - smooth(e, .16, .26)) * smooth(m, .30, .45), heart = kind === 30 ? 1 - .45 * smooth(-e, .18, .42) : 1 - .25 * smooth(-e, .10, .30);
    a = .86 * heart * (1 - smooth(e, -.05, .02)); for (let k = 0; k < 3; k++) c[k] = mix(c[k], Math.min(1, c[k] * 1.7 + .05), pale * .8); m = smooth(m, .30, .42); }
  else if (kind === 21) { const w = pn(x * 3.2, y * 3.2, z * 3.2) - .5, s = Math.sin(6.2832 * (z * 5.4 + 1.1 * w)) + 1.9 * (pn(x * 11 + 3, y * 7, z * 11) - .5) + .8 * (pn(x * 34, y * 26, z * 34) - .5); a = .72 * smooth(s, .05, .95) * smooth(m, .12, .8); m = 1; }          // bands that break up and fade towards the belly, as on a large lizard
  else if (kind === 7) { cells(x * 17, y * 17, z * 15); a = 1 - smooth(CELL[0], .15, .23); }
  else if (kind === 6) { const p = smooth(pn(x * 6.5, y * 6.5, z * 6.5) + .35 * pn(x * 15, y * 15, z * 15), .72, .78), q = smooth(pn(x * 5.5 + 11, y * 5.5 + 11, z * 5.5 + 11) + .35 * pn(x * 14 + 5, y * 14 + 5, z * 14 + 5), .86, .91) * m; c[0] = mix(mix(c[0], .40, p), .82, q); c[1] = mix(mix(c[1], .20, p), .76, q); c[2] = mix(mix(c[2], .07, p), .66, q); return; }
  else if (kind === 8) a = smooth(pn(x * 3.1 + 2, y * 3.1 + 2, z * 3.1 + 2) + .22 * pn(x * 9, y * 9, z * 9), .60, .64);
  else if (kind === 10 || kind === 11) { const ring = smooth(Math.sin(6.2832 * (geo * 9.5 + .12 * pn(x * 9, y * 9, z * 9))), -.05, .30); a = kind === 11 && m < .72 ? smooth(m, .16, .34) : ring * smooth(m, .55, .8); }
  else if (kind === 12) { const q = Math.abs(x) / EYE[0] + .22 * (pn(x * 34, y * 34, z * 34) - .5); a = smooth(q, .42, .56) * (1 - smooth(q, 1.45, 1.65)); }
  else if (kind === 13 || kind === 14) { const e = m + .10 * (pn(x * 70, y * 70, z * 70) - .5); a = smooth(e, .22, .36) * (1 - smooth(e, .48, .66)) * .8; m = 1; }
  else if (kind === 9) { const j = .25 * pn(x * 9, y * 9, z * 9); cells(x * 7.5 + j, y * 7.5 + j, z * 7.5 + j); a = smooth(CELL[1], .05, .13); }
  a *= smooth(m, 0, .35); const v = .75 + .5 * pn(x * 90, y * 90, z * 90); for (let k = 0; k < 3; k++) c[k] = mix(c[k], colour[k] * v, a);
}

// Old wounds sit where fights leave them: face, shoulder, flank and foreleg.
export function scars(body, amount, seed = 3) {
  if (!amount) return []; const rnd = random(seed * 9301 + 7), P = body.pos, N = body.normal, out = [];
  [['cheek', .055, .55], ['bridge', .045, .4], ['ruff', .10, 1.1], ['flank', .13, 1.4], ['leg_upper', .10, 1.2], ['flank', .10, 1.1]].forEach(([region, len, wide], k) => {
    const r = REGIONS.indexOf(region), pool = []; for (let i = 0; i < body.count; i++) if (body.regions[i * 24 + r] > .45 && (P[i * 3] > 0) === (k !== 5)) pool.push(i); if (!pool.length) return;
    const i = pool[(rnd() * pool.length) | 0] * 3, a = rnd() * 6.283, n = [N[i], N[i + 1], N[i + 2]]; let d = [Math.cos(a), Math.sin(a) * .8, Math.sin(a + 1)]; const q = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, j) => v - n[j] * q); const l = Math.hypot(...d) || 1, L = len * body.unit / 2; out.push({ a: [0, 1, 2].map(j => P[i + j] - d[j] / l * L), ab: d.map(v => v / l * 2 * L), w: wide * .0045 * body.unit * amount });
  }); return out;
}
export function scarred(list, x, y, z) { let s = 0; for (const { a, ab, w } of list) { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * ab[0] + py * ab[1] + pz * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)), d = Math.hypot(px - ab[0] * t, py - ab[1] * t, pz - ab[2] * t), r = w * (.35 + .65 * Math.sin(3.1416 * clamp(t, .04, .96))); s = Math.max(s, 1 - smooth(d, r * .7, r * 1.25)); } return s; }

// Hard and bare coverings. c: colour, changed in place; returns the height of the surface in units of the body.
// t: groom direction, s: across it, big: slow noise prepared per corner, face: 1 on the face, up: how much it looks at the sky.
export function covering(cover, c, tip, x, y, z, T, S, big, face, up, ao, wet, moss, scale, comb = .5) {
  let h = 0, k = 1;
  if (cover === 1 || cover === 2) {                   // bare skin: soft mottling, faint creases, warmer in the folds
    const slow = pn(x * 34, y * 34, z * 34), fine = pn(x * 150, y * 150, z * 150), t = smooth(big, .50, .66) * .45; for (let j = 0; j < 3; j++) c[j] = mix(c[j], tip[j], t);
    k = (.93 + .10 * slow) * (.955 + .09 * fine); h = .0005 * fine; if (cover === 2) { cells(x * 60, y * 60, z * 60); const crease = 1 - smooth(CELL[1], 0, .16); k *= 1 - .20 * crease; h += .0010 * (1 - smooth(CELL[0], .05, .45)) - .0007 * crease; } k *= 1 - .22 * wet; const warm = (1 - ao) * (1 - ao) * .5; c[0] *= 1 + .35 * warm; c[1] *= 1 + .08 * warm;
  } else if (cover === 3 && face < 0) {               // the dome of a turtle: large plates that meet in grooves, with a ring for every year
    cells(x * 8.2 + 2, y * 8.2, z * 8.2); const groove = 1 - smooth(CELL[1], .015, .085), ring = .5 + .5 * Math.sin(CELL[1] * 62), fine = pn(x * 120, y * 120, z * 120), t = smooth(CELL[1], .10, .42) * .55 + .2 * CELL[2]; for (let j = 0; j < 3; j++) c[j] = mix(c[j], tip[j], t); k = (.82 + .30 * CELL[2]) * (1 - .66 * groove) * (.90 + .10 * ring) * (.92 + .14 * fine) * (1 - .15 * wet); h = .0050 * smooth(CELL[1], 0, .14) + .0008 * ring * (1 - groove);
  } else if (cover === 3 && scale > 80) {             // the hide of a dinosaur: large flat scales among small pebbles, which meet in grooves and never overlap
    const f = scale * (face ? 1.25 : 1), few = pn(x * 7 + 5, y * 7, z * 7); cells(x * f * .40 + 3, y * f * .40, z * f * .40); const plate = smooth(CELL[2] * .55 + few * .75, .62, .74) * smooth(CELL[1], .02, .16), tint = CELL[2]; cells(x * f, y * f, z * f); const groove = 1 - smooth(CELL[1], .02, .20), dome = smooth(CELL[1], 0, .42), cut = mix(groove, .10, plate), t = smooth(big, .42, .72) * .55; for (let j = 0; j < 3; j++) c[j] = mix(c[j], tip[j], t);
    k = (.90 + .20 * mix(CELL[2], tint, plate)) * (1 - .40 * cut) * (.80 + .40 * smooth(big, .3, .7)) * (1 + .12 * plate) * (1 - .25 * wet); h = .0017 * (dome * (1 - plate) + 1.5 * plate); 
  } else if (cover === 3) {                           // overlapping scales, each lifted at its free edge
    const f = scale * (face ? 1.7 : 1); shingle(x * f, y * f, z * f, T, S); const edge = 1 - smooth(TILE[1], .02, .13), along = TILE[3], t = smooth(big, .45, .7) * .5 + .25 * along; for (let j = 0; j < 3; j++) c[j] = mix(c[j], tip[j], t); k = (.80 + .30 * TILE[2]) * (.46 + .66 * smooth(along, .05, .75)) * (1 - .55 * edge) * (1 + .10 * (1 - smooth(Math.abs(TILE[4]), .02, .10))); h = .0034 * Math.min(2.2, 46 / f) * (along + .5 * smooth(TILE[1], 0, .2)); k *= 1 - .2 * wet;
  } else if (cover === 4) {                           // stone: strata, pits, cracks, lichen, and moss where rain settles
    const fine = fbm(x * 46 + big * 3, y * 46, z * 46), grain = pn(x * 230, y * 230, z * 230), strata = pn(x * 3, y * 38 + big * 7, z * 3), j = big * 1.7; cells(x * 7 + j, y * 7 + j, z * 7 + j); const crack = (1 - smooth(CELL[1], 0, .045)) * smooth(pn(x * 5.3 + 2, y * 5.3 + 2, z * 5.3 + 2), .42, .6), g = c[0] * .3 + c[1] * .5 + c[2] * .2, pit = smooth(pn(x * 85 + 4, y * 85 + 4, z * 85 + 4), .66, .78);
    cells(x * 17 + 3, y * 17, z * 17); const flat = CELL[2], ridge = 1 - smooth(CELL[1], .02, .10), cut = .5 + .5 * Math.sin((x * (flat - .5) + y * .6 + z * (.5 - flat)) * 330);          // the mason's work: flat strokes that meet in edges
    k = (.62 + .55 * big + .55 * (fine - .5) + .26 * (strata - .5)) * (.88 + .24 * grain) * (1 - .82 * crack) * (1 - .35 * pit) * (.84 + .34 * flat) * (1 + .16 * ridge) * (.94 + .10 * cut); for (let q = 0; q < 3; q++) c[q] = mix(g, c[q], .72) * k;
    const li = smooth(pn(x * 13 + 21, y * 13 + 21, z * 13 + 21), .60, .80) * (1 - face) * .34 * (1 - .4 * wet), lv = .7 + .6 * fine; c[0] = mix(c[0], .27 * lv, li); c[1] = mix(c[1], .27 * lv, li); c[2] = mix(c[2], .20 * lv, li);
    const m = moss ? moss * smooth(up + (fine - .5) * 1.2, .2, .9) * smooth(big + .10 * moss, .42, .58) * (1 - face) : 0; if (m > 0) { const v = .55 + 1.1 * pn(x * 210, y * 210, z * 210); c[0] = mix(c[0], .055 * v, m); c[1] = mix(c[1], .095 * v, m); c[2] = mix(c[2], .022 * v, m); }
    k = 1 - .46 * wet * (1 - m); h = .0036 * fine + .0008 * grain - .0048 * crack - .0014 * pit + .004 * m + .0045 * flat + .0004 * cut;
  } else if (cover === 5) {                           // hard shell: lacquer, fine punctures, growth lines
    cells(x * 60, y * 60, z * 60); const pit = 1 - smooth(CELL[0], .10, .30), line = pn(x * 9 + big * 3, y * 9 + big * 3, z * 60 + big * 3); k = (.72 + .55 * big) * (1 - .3 * pit) * (.88 + .24 * line); h = -.0010 * pit + .0010 * line;
  } else if (cover === 7) {                           // bark: ridges that run with the limb
    const w = pn(x * 16, y * 5, z * 16) * 2, u = x * S[0] + y * S[1] + z * S[2], rid = Math.abs(pn(x * 26 + w, y * 6 + w, z * 26 + w) * 2 - 1), fine = pn(x * 120, y * 120, z * 120); k = (.45 + .9 * rid) * (.8 + .4 * fine); h = .007 * smooth(rid, 0, .5) + .001 * fine + 0 * u; const m = moss ? moss * smooth(big + .15 * up, .5, .7) * (1 - face) : 0; for (let q = 0; q < 3; q++) c[q] = mix(c[q] * k, [.05, .09, .02][q] * (.5 + fine), m); k = 1 - .3 * wet;
  } else if (cover === 8) {                           // feathers: overlapping vanes with a shaft and barbs
    const f = face ? 74 : 40, soft = face ? .35 : 1, wob = (comb - .5) * .5; tile(x * f, y * f, z * f, T, S, .50); const a = TILE[3] + wob, s = TILE[4], edge = 1 - smooth(TILE[1] + wob * .4, 0, .30), shaft = 1 - smooth(Math.abs(s), .01, .05), t = smooth(a, .05, .60); for (let j = 0; j < 3; j++) c[j] = mix(c[j], tip[j], t * .55 * soft); k = (1 + (.12 * TILE[2] - .06) * soft) * mix(1, mix(.80, 1.05, smooth(a, -.6, .35)), soft) * (1 - .16 * edge * soft) * (.80 + .36 * comb) * (1 + .10 * shaft * soft); h = .0014 * comb; k *= 1 - .35 * wet;
  }
  c[0] *= k; c[1] *= k; c[2] *= k; return h;
}
// Scales like shingles: of all that reach this place the one from furthest ahead lies on top, and its tip covers the next.
// TILE: [1] distance to its border, [2] its random number, [3] place along it, 0 to 1, [4] place across it.
export function shingle(x, y, z, T, S) {
  const n0 = T[1] * S[2] - T[2] * S[1], n1 = T[2] * S[0] - T[0] * S[2], n2 = T[0] * S[1] - T[1] * S[0], bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z); let top = -9; TILE[1] = 0; TILE[2] = .3; TILE[3] = 0; TILE[4] = 1;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const cx = bx + i, cy = by + j, cz = bz + k, r = hash(cx, cy, cz), dx = x - cx - .5 - (r - .5) * .42, dy = y - cy - .5 - (hash(cx + 11, cy + 5, cz + 3) - .5) * .42, dz = z - cz - .5 - (r * 7 % 1 - .5) * .42, off = (dx * n0 + dy * n1 + dz * n2) / .74; if (off > 1 || off < -1) continue;
    const al = dx * T[0] + dy * T[1] + dz * T[2]; if (al < -.45 || al <= top) continue; const size = Math.sqrt(1 - off * off), L = 1.12 * size, la = Math.abs(dx * S[0] + dy * S[1] + dz * S[2]); if (al >= L) continue; const q = Math.max(0, al / L), wide = .74 * size * Math.pow(1 - q * q, .62); if (la >= wide) continue;
    top = al; TILE[1] = Math.min(wide - la, (L - al) * .8); TILE[2] = r; TILE[3] = q; TILE[4] = la;
  }
}
// Nearest overlapping tile along the groom: [1] gap to the next, [2] its random number, [3] place along it, [4] place across it.
export const TILE = new Float64Array(5);
export function tile(x, y, z, T, S, squash) {
  const bx = Math.floor(x - .5), by = Math.floor(y - .5), bz = Math.floor(z - .5); let best = 99, second = 99;
  for (let k = 0; k < 8; k++) { const cx = bx + (k & 1), cy = by + (k >> 1 & 1), cz = bz + (k >> 2), dx = x - cx - .5 - (hash(cx, cy, cz) - .5) * .45, dy = y - cy - .5 - (hash(cx + 11, cy + 5, cz + 3) - .5) * .45, dz = z - cz - .5 - (hash(cx + 7, cy + 19, cz + 13) - .5) * .45, al = dx * T[0] + dy * T[1] + dz * T[2], d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - al * al * (1 - squash * squash))) - al * .22; if (d < best) { second = best; best = d; TILE[2] = hash(cx + 3, cy + 23, cz + 29); TILE[3] = al; TILE[4] = dx * S[0] + dy * S[1] + dz * S[2]; } else if (d < second) second = d; }
  TILE[1] = second - best; TILE[0] = best;
}
