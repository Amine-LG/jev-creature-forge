// What colour the animal is at every point of its skin: regions, patterns, scars, the meeting of two animals, and the
// look of each covering (fur, feathers, scales, stone, shell, bark, metal, skin). Ported from the old shaders.
import { BLOCK, CELL, cells, clamp, fbm, hash, mix, pn, random, smooth } from './noise.js';
import { KIND, NATURAL, PAINT, warm } from './matter.js';
export const REGIONS = ['ear_in', 'ear_out', 'nose', 'lid', 'lip', 'bridge', 'muzzle', 'chin', 'browspot', 'cheek', 'eyering', 'forehead', 'tail', 'tail_tip', 'pad', 'paw', 'leg_lower', 'leg_upper', 'throat', 'ruff', 'nape', 'belly', 'saddle', 'flank'];
export const PART_NAMES = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns', 'arms', 'belly', 'back', 'beak', 'fin', 'mane', 'shell', 'tusks', 'trunk'];
const PART_OF = { ear_in: 'ears', ear_out: 'ears', nose: 'muzzle', lip: 'muzzle', bridge: 'muzzle', muzzle: 'muzzle', chin: 'muzzle', lid: 'eyes', eyering: 'eyes', browspot: 'eyes', cheek: 'head', forehead: 'head', tail: 'tail', tail_tip: 'tail', pad: 'feet', paw: 'feet', leg_lower: 'legs', leg_upper: 'legs', throat: 'neck', ruff: 'neck', nape: 'neck', belly: 'belly', saddle: 'back', flank: 'body' };
export const COVERS = { fur: 0, wool: 0, skin: 1, wet: 2, scales: 3, stone: 4, clay: 4, chitin: 5, shell: 5, plates: 5, metal: 9, bark: 7, feathers: 8 };
const PATTERNS = { none: 0, stripes: 1, zebra: 2, shoulder_band: 15, tear_spots: 16, rosettes: 3, rosettes_dot: 3, clouds: 3, spots: 4, soft_spots: 4, tabby: 5, thin_stripes: 5, faint_stripes: 5, brindle: 5, leg_stripes: 5, wild_dog: 6, white_spots: 7, patches: 8, giraffe: 9, ringed_tail: 10, mask_rings: 11, badger: 12, owl: 13, owl_heart: 14, bands: 17 };
const ONLY = o => ({ ...Object.fromEntries(REGIONS.map(r => [r, 0])), ...o }), INKS = { 9: [.20, .075, .022] }, COMMON = [.0105, .0059, .0036];
export const inkOf = (kind, ink) => INKS[kind] && (!ink || Math.abs(ink[0] - COMMON[0]) < .002) ? INKS[kind] : ink;          // a giraffe's patches are chestnut, not black
const BASE = { saddle: 1, flank: 1, nape: .9, ruff: .8, leg_upper: .7, leg_lower: .55, tail: .9, tail_tip: 1, forehead: .5, cheek: .45, belly: .28, throat: .2, paw: .15, eyering: .1, ear_out: 0 };
const FACE = { bridge: .02, muzzle: .02, cheek: .45, lid: .02, eyering: .1 }, REACH = {
  tear_spots: FACE, shoulder_band: { forehead: 0, cheek: 0, eyering: 0, tail: 0, tail_tip: 0 },
  zebra: { belly: .55, leg_lower: 1, leg_upper: 1, paw: .8, cheek: 1, forehead: 1, ruff: 1, nape: 1, throat: 1, bridge: .8, eyering: .8, muzzle: 0, tail_tip: 0 }, tabby: { leg_lower: .8 }, bands: { leg_upper: 0, leg_lower: 0, paw: 0, pad: 0, forehead: 0, cheek: 0, nape: 0, ruff: 0, throat: 0, belly: .7, tail: 1, tail_tip: 1, ear_out: 0 }, leg_stripes: { saddle: 0, flank: 0, nape: 0, ruff: 0, leg_upper: 1, leg_lower: .9, tail: 0, tail_tip: 0, forehead: 0, cheek: 0, belly: 0, throat: 0 },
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
// How much each corner belongs to each look. Smoothed, so a border has room to wander.
function share(body, W0, K) { const n = body.count, tri = body.tri; let W = W0; for (let pass = 0; pass < 3; pass++) { const s = new Float32Array(n * K), c = new Float32Array(n); for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], d = tri[t + 2]; for (let k = 0; k < K; k++) { const m = W[a * K + k] + W[b * K + k] + W[d * K + k]; s[a * K + k] += m; s[b * K + k] += m; s[d * K + k] += m; } c[a] += 3; c[b] += 3; c[d] += 3; } for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) s[i * K + k] = c[i] ? s[i * K + k] / c[i] : W[i * K + k]; W = s; } return W; }
// Shell, plates and quills are horn, darker than the coat; tusks are ivory. Neither has hair or a pattern.
function hard(row, o, g, s) { const sum = s + 26 * row[o + 9]; for (let k = 0; k < 3; k++) { const c = g === 4 ? [.70, .62, .46][k] : .45 * row[o + k] / sum + [.030, .022, .014][k]; row[o + k] = c * s; row[o + 3 + k] = Math.min(1, c * 1.5) * s; row[o + 6 + k] = c * .5 * s; } row[o + 9] = 0; row[o + 11] = .1 * s; }
// Clothes are a plain shirt over what is below: a round collar, sleeves to the middle of the upper arm, a straight hem at the hips.
// cloth: how far inside the shirt each corner lies; under: 1 where its bare skin shows, 2 where the trousers do, 3 where the animal below begins.
const TOP = ['flank', 'saddle', 'belly'], BARE = ['leg_upper', 'leg_lower'];
function shirt(body, ph) {
  const plan = ph.plan || {}, who = [plan.rise, plan.trunk].find(t => /_(human|woman)$/.test(t?.part || '')), up = who && who === plan.rise ? '.up' : '', at = n => body.bones.find(b => b.name === n + up), hips = at('pelvis'), neck = at('neck1'); if (!ph.clothes || !hips || !neck || !body.arms?.length) return null;
  const n = body.count, P = body.pos, U = body.unit, k = U * (who.size || 1), H = body.height, shift = ph.second?.edge?.shift || 0, unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z, spine = unit(less(neck.head, hips.head)), rise = less(neck.tail, neck.head), throat = unit(unit(rise).map((v, i) => v + 1.4 * spine[i])), long = Math.hypot(...rise), arms = body.arms.map(a => { const b = body.bones[a.bones[0]], d = less(b.tail, b.head); return { on: new Set(a.bones), low: new Set(a.bones.slice(1)), at: b.head, dir: unit(d), l: Math.hypot(...d) }; });
  const cloth = new Float32Array(n), under = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], hem = dot(spine, x - hips.head[0], y - hips.head[1], z - hips.head[2]) + .035 * k, collar = .30 * long - dot(throat, x - neck.head[0], y - neck.head[1], z - neck.head[2]); let d = Math.min(hem, collar), limb = false;
    for (const a of arms) { let w = 0, low = 0; for (let j = 0; j < 4; j++) { const b = body.joints[i * 4 + j], q = body.weights[i * 4 + j]; if (a.on.has(b)) w += q; if (a.low.has(b)) low += q; } if (w < .4) continue; limb = true; d = Math.min(collar, low > .5 ? -.05 * k : (.56 * a.l - dot(a.dir, x - a.at[0], y - a.at[1], z - a.at[2]))); }
    const beast = body.kin ? (who.owner && ph.second ? -1 : 1) * (body.kin[i] / H + shift) : -9; if (!limb && beast > -1) d = Math.min(d, ((up ? .075 : .15) - beast) * H);
    cloth[i] = d; under[i] = limb || collar < hem ? 1 : beast > -.14 ? hem < .03 * k ? 3 : 0 : 2;
  }
  return { cloth, under, own: !!who.owner && !!ph.second, k };
}
// Cloth hangs over the body: it does not show what lies beneath, and it stands off the skin.
export function drape({ pos, normal, tri, count }, { cloth, k }) {
  let P = pos; for (let pass = 0; pass < 6; pass++) { const s = new Float32Array(count * 3), c = new Uint16Array(count); for (let t = 0; t < tri.length; t += 3) for (let j = 0; j < 3; j++) { const a = tri[t + j]; if (cloth[a] <= 0) continue; const b = tri[t + (j + 1) % 3] * 3, d = tri[t + (j + 2) % 3] * 3, o = a * 3; for (let q = 0; q < 3; q++) s[o + q] += P[b + q] + P[d + q]; c[a] += 2; } const N = P.slice(); for (let i = 0; i < count; i++) if (c[i]) { const m = .6 * smooth(cloth[i], 0, .03 * k); for (let q = 0; q < 3; q++) N[i * 3 + q] = mix(P[i * 3 + q], s[i * 3 + q] / c[i], m); } P = N; }
  if (P === pos) P = pos.slice(); for (let i = 0; i < count; i++) if (cloth[i] > 0) { const h = k * (.008 + .006 * (1 - smooth(cloth[i], 0, .16 * k))) * smooth(cloth[i], 0, .012 * k); for (let q = 0; q < 3; q++) P[i * 3 + q] += normal[i * 3 + q] * h; } return P;
}
// Plain woven cloth, s: how far from its edge. No shine; soft folds that deepen towards the hem, and a sewn border.
export function woven(c, x, y, z, s) {
  const a = pn(x * 7 + 3, y * 3.2, z * 7), fold = Math.abs(2 * pn(x * 11 + 2 * a, y * 3.6 + 5, z * 11) - 1), weave = Math.sin(x * 330 + z * 330) * Math.sin(y * 330), sewn = 1 - smooth(Math.abs(s - .013), .001, .003), border = 1 - smooth(s, .010, .015), k = (.70 + .36 * smooth(fold, 0, .5)) * (.90 + .16 * a) * (1 + .035 * weave) * (1 - .34 * sewn) * (1 + .07 * border); for (let q = 0; q < 3; q++) c[q] = mix(c[q], .3 * c[0] + .5 * c[1] + .2 * c[2], .10) * k;
  return .010 * smooth(fold, 0, .6) + .0004 * weave + .0022 * border - .001 * sewn;
}
const ARMED = new Set(['legs', 'feet', 'body', 'back', 'belly'].map(p => PART_NAMES.indexOf(p)));
export function paint(body, ph, looks) {
  const n = body.count, R = body.regions, table = c => { const t = new Float32Array(24 * W); REGIONS.forEach((r, i) => { const s = c[r] || c.flank; if (s) t.set([s[0], s[1], s[2], s[4], s[5], s[6], s[8], s[9], s[10], s[3], s[7], s[11]], i * W); }); return t; };
  const A = table(ph.coat), two = ph.second && body.kin, B = two ? table(ph.second.coat) : null, AC = ph.looks?.arms?.coat ? table({ ...ph.coat, ...ph.looks.arms.coat }) : null, one = new Float32Array(n * W), other = two ? new Float32Array(n * W) : null, part = new Uint8Array(n), mark = new Float32Array(n), kind = PATTERNS[ph.pattern] ?? 0;
  // What clothes hide or leave bare: skin on arms and neck, trousers on the legs.
  const worn = !ph.material && COVERS[(two && [ph.plan?.rise, ph.plan?.trunk].some(t => t?.owner && /_(human|woman)$/.test(t.part)) ? ph.second.cover : null) || ph.cover] <= 2 && COVERS[ph.cover] !== undefined && !['all', 'body', 'back', 'belly'].some(p => ph.looks?.[p]?.material) ? shirt(body, ph) : null, mineT = worn?.own ? B : A, high = worn && mineT.slice(), low = worn && mineT.slice(), dyed = worn && new Float32Array(n * 3);
  if (worn) { const skin = AC || mineT, at = r => REGIONS.indexOf(r) * W; for (const r of TOP) { high.set(skin.subarray(at('leg_upper'), at('leg_upper') + W), at(r)); low.set(mineT.subarray(at('leg_upper'), at('leg_upper') + W), at(r)); } if (AC) for (const r of BARE) high.set(AC.subarray(at(r), at(r) + W), at(r)); }
  const reach = name => REGIONS.map(r => ({ ...BASE, ...REACH[name] })[r] ?? 0), amount = kind ? reach(ph.pattern) : new Array(24).fill(0), own = (looks?.list || []).map(l => l.pattern === undefined ? amount : l.pattern ? reach(l.named) : new Array(24).fill(0)), parts = REGIONS.map(r => PART_NAMES.indexOf(PART_OF[r]));
  const [NECK, MUZZLE, ARMS, MANE, BEAK, FIN, SHELL, TUSKS, TRUNK] = ['neck', 'muzzle', 'arms', 'mane', 'beak', 'fin', 'shell', 'tusks', 'trunk'].map(p => PART_NAMES.indexOf(p)), bird = /owl|eagle|bird|hawk|parrot|duck|crow/.test(ph.plan?.heads?.[0]?.part || '') || !!ph.plan?.heads?.[0]?.beak || !!ph.parts?.beak, K = looks?.list.length || 1, share0 = K > 1 ? new Float32Array(n * K) : null, armed = new Float32Array(n); { const on = new Set((body.arms || []).flatMap(a => a.bones || [])); if (on.size) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (on.has(body.joints[i * 4 + k])) armed[i] += body.weights[i * 4 + k]; }
  const shelled = kind === 17 && (ph.plan?.back || []).some(b => b.kind === 'snail');          // the bands of a snail lie on its shell
  // A mane is hair that is long next to the coat around it: a lion or a horse has one, a wolf's thick neck is a neck.
  const hairy = r => (ph.coat[r] || ph.coat.flank || [])[3] || 0, LONG = REGIONS.map(r => hairy(r) > .07 * body.unit && hairy(r) > 2.4 * hairy('flank')); if (looks && !['ruff', 'nape', 'throat'].some(r => LONG[REGIONS.indexOf(r)])) looks.of[NECK] = looks.of[NECK] || looks.of[MANE];
  // Only where the hair of this corner really is long: the neck of a horse that carries a human chest has a nape, but no mane.
  const maned = i => { let l = 0, s = 0; for (let r = 0; r < 24; r++) { const w = R[i * 24 + r]; l += w * hairy(REGIONS[r]); s += w; } return l > .055 * body.unit * s; };
  const name = (r, i) => { const p = parts[r]; const g = body.grown ? body.grown[i] : 0; return g === 2 ? FIN : g === 3 ? SHELL : g === 4 ? TUSKS : g === 5 ? TRUNK : g === 1 || body.claw[i] > .9 && R[i * 24 + 2] > .95 ? BEAK : armed[i] > .5 && ARMED.has(p) ? ARMS : p === NECK && LONG[r] && maned(i) ? MANE : p === MUZZLE && bird && (r === 2 || body.claw[i] > .4) ? BEAK : p; };
  for (let i = 0; i < n; i++) {
    let s = 0, top = 0; const o = i * W; for (let r = 0; r < 24; r++) { const w = R[i * 24 + r]; if (w <= 0) continue; s += w; const p = name(r, i); mark[i] += w * (looks ? own[looks.of[p]] : amount)[r]; if (w > top) { top = w; part[i] = p; } if (share0) share0[i * K + looks.of[p]] += w; const mine = worn?.under[i] === 1 ? high : worn?.under[i] === 2 ? low : AC && p === ARMS ? AC : null; add(one, o, mine && (!worn || !worn.own) ? mine : A, r * W, w); if (B) add(other, o, mine && (!worn || worn.own) ? mine : B, r * W, w); }
    if (worn?.cloth[i] > -.05 * body.unit) { let g = 0; const f = REGIONS.indexOf('flank') * W; for (const r of TOP) { const q = REGIONS.indexOf(r), w = R[i * 24 + q]; g += w; for (let k = 0; k < 3; k++) dyed[i * 3 + k] += w * mineT[q * W + k]; } for (let k = 0; k < 3; k++) dyed[i * 3 + k] = g > .15 * s ? dyed[i * 3 + k] / g : mineT[f + k]; }
    if (!s) s = 1; if (share0) for (let k = 0; k < K; k++) share0[i * K + k] /= s; mark[i] /= s; const coiled = shelled && body.grown?.[i] === 3; if (shelled) mark[i] = coiled ? .8 : 0; if (body.grown?.[i] === 3 || body.grown?.[i] === 4) { if (!coiled) mark[i] = 0; hard(one, o, body.grown[i], s); if (B) hard(other, o, body.grown[i], s); } even(one, o, s); if (B) even(other, o, s);
  }
  EYE[0] = Math.max(.012, Math.abs(body.eyes?.[0]?.at[0] || .05)); EYE[1] = body.eyes?.[0]?.at[1] ?? 9; EYE[2] = body.eyes?.[0]?.at[2] ?? 9; { const waist = body.eyes?.[0]?.facets && body.bones.find(b => b.name === 'spine2'); EYE[3] = waist ? waist.tail[2] : 9; }          // an insect wears its bands on the abdomen, behind the waist
  // A barn owl's face is a heart: the crown comes down in a point between the eyes, and the cheeks draw in to the chin.
  if (kind === 14 && body.eyes?.length) { const e = body.eyes[0].at, w = Math.abs(e[0]) || .05, crown = REGIONS.indexOf('nape') * W; for (let i = 0; i < n; i++) { let face = 0; for (let r = 2; r < 12; r++) face += R[i * 24 + r]; if (face < .05) { mark[i] = 0; continue; } face = smooth(face, .3, .7); const x = Math.abs(body.pos[i * 3]) / w, y = (body.pos[i * 3 + 1] - e[1]) / w, top = 1.35 - Math.max(0, .75 - x) * 1.9 - Math.max(0, x - 1.1) * 1.1, side = y > 0 ? 2.1 : 2.1 + y * .62, inside = smooth(Math.min(top - y, side - x), -.10, .22) * smooth(body.pos[i * 3 + 2], e[2] - 1.6 * w, e[2] - .8 * w); mark[i] = inside; for (let k = 0; k < 9; k++) one[i * W + k] = mix(one[i * W + k], A[crown + k], (1 - inside) * face); } }
  // A dark band that runs up both front legs and over the shoulders, as a giant panda has it.
  if (kind === 15) { const front = (body.legs || []).filter(l => l.front), back = (body.legs || []).filter(l => !l.front), z = l => body.bones[l.bones[0]].head[2], mid = a => a.reduce((s, l) => s + z(l), 0) / a.length; if (front.length) { const on = new Set(front.flatMap(l => l.bones)), zs = mid(front), wide = (back.length ? zs - mid(back) : .7 * body.unit) * .22; for (let i = 0; i < n; i++) { let limb = 0, face = 0; for (let k = 0; k < 4; k++) if (on.has(body.joints[i * 4 + k])) limb += body.weights[i * 4 + k]; for (let r = 0; r < 12; r++) face += R[i * 24 + r]; mark[i] = Math.max(limb, 1 - smooth(Math.abs(body.pos[i * 3 + 2] - zs + wide * .55), wide * .7, wide * 1.25)) * (1 - clamp(face * 2)); const m = smooth(mark[i] + .5 * (pn(body.pos[i * 3] * 20, body.pos[i * 3 + 1] * 20, body.pos[i * 3 + 2] * 20) - .5), .35, .65), leg = REGIONS.indexOf('leg_lower') * W; mark[i] = 0; for (let k = 0; k < 9; k++) one[i * W + k] = mix(one[i * W + k], A[leg + k], m); } } }
  // How much the second animal shows. The border runs in irregular tongues, never in a straight line.
  let blend = null; if (two) { const { spread: soft = .1, shift = 0 } = ph.second.edge || {}, spread = ph.clothes ? Math.min(soft, .022) : soft, H = body.height; blend = new Float32Array(n); for (let i = 0; i < n; i++) { const d = body.kin[i] / H + shift; if (Math.abs(d) > spread * 2.2) { blend[i] = d > 0 ? 3 : -3; continue; } const x = body.pos[i * 3] / H, y = body.pos[i * 3 + 1] / H, z = body.pos[i * 3 + 2] / H, q = (pn(x * 9, y * 5, z * 9) - .5) * .9 + (pn(x * 24, y * 15, z * 24) - .5) * .6; blend[i] = clamp((d + q * spread) / (spread * .55), -3, 3); } }
  if (blend && worn) for (let i = 0; i < n; i++) if (worn.under[i] === 3) blend[i] = worn.own ? -3 : 3;          // below the hem the animal begins
  if (blend && ph.second.plain) for (let i = 0; i < n; i++) mark[i] *= clamp(.5 - blend[i], 0, 1);      // the spots of one animal stop where the plain skin of the other begins
  return { one, other, blend, part, mark, kind, shares: share0 && share(body, share0, K), K, worn: worn && { ...worn, dyed } };
}

const EYE = [.05, 9, 9, 9];            // how far the eyes sit from the middle: a badger's stripes run through them
// Adds the coat pattern to colour c (three numbers, changed in place). geo: distance from the nose along the body.
export function patterned(c, x, y, z, geo, m, kind, colour, U) {
  if (!kind || m < .01) return; x /= U; y /= U; z /= U; geo /= U; let a = 0; const ax = Math.abs(x) + .013 * Math.sin(y * 31);
  if (kind === 1 || kind === 5) { const wob = pn(x * 5, y * 3.2, z * 5) + .5 * pn(x * 13, y * 13, z * 13), k = kind === 5 ? 1.7 : 1, w = Math.sin(6.2832 * (geo * 13.5 * k + 1.25 * wob)), cut = .30 + 2.1 * (pn(x * 8 + 7, y * 4 + 7, z * 13 + 7) - .47) + .35 * (1 - m); a = smooth(w, cut, cut + .22) * (kind === 5 ? .55 : 1); }
  else if (kind === 2) { a = smooth(Math.sin(6.2832 * (geo * 9.5 + .55 * pn(x * 3, y * 2.4, z * 3))), -.02, .16); }
  else if (kind === 3) { const f = mix(26, 15.5, m), j = .35 * pn(x * 20, y * 20, z * 20); cells(x * f + j, y * f + j, z * f + j); const d = CELL[0], ring = smooth(d, .17, .23) * (1 - smooth(d, .33, .40)) * smooth(pn(x * f * 2.3 + CELL[2] * 9, y * f * 2.3, z * f * 2.3), .28, .42), dot = 1 - smooth(d, .24, .31), big = smooth(m, .55, .8), in_ = big * (1 - smooth(d, .2, .3)); a = mix(dot, ring, big); c[0] *= 1 - .3 * in_; c[1] *= 1 - .42 * in_; c[2] *= 1 - .54 * in_; }
  else if (kind === 4 || kind === 16) {
    // Two dark lines from the inner corners of the eyes to the mouth, as a cheetah has them.
    if (kind === 16) { const e = EYE[0], d = (EYE[1] - y) / e, line = (1 - smooth(Math.abs(Math.abs(x) / e - .56 - .10 * d + .05 * (pn(x * 60, y * 60, z * 60) - .5)), .07, .17)) * smooth(d, .05, .35) * (1 - smooth(d, 1.5, 1.9)) * smooth((z - EYE[2]) / e, -.3, .1); if (line > 0) for (let k = 0; k < 3; k++) c[k] = mix(c[k], colour[k], line); }
    cells(x * 27, y * 27, z * 27); a = 1 - smooth(CELL[0], .20 + .10 * CELL[2], .27 + .10 * CELL[2]); }
  else if (kind === 17) { const s = Math.sin(6.2832 * (z * 7.2 + .03 * pn(x * 9, y * 9, z * 9))); a = smooth(s, -.10, .12) * (1 - smooth(z, EYE[3] - .04, EYE[3])); }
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
