// What a creature wears or holds: hats, glasses, things at the neck and in the hand. Each is a mesh of its own, made from a few smooth
// shapes and fitted to this body by what is measured on it (the width and top of its skull, where its eyes are, how thick its neck
// is, where its hand hangs), so the same top hat sits on an elephant and on a frog. Nothing goes through the skin, and every piece
// moves with the bone or the skin under it. library/worn.json says what exists; phenotype.worn names the shapes and colours.
import { gear } from './gear.js';
import { cut, hems, lay } from './shell.js';
import { REGION } from '../assembly/grown.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, len = a => Math.hypot(a[0], a[1], a[2]);
const mix = (a, b, t) => add(a, sub(b, a), t), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = [0, 1, 0], TAU = Math.PI * 2;
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)), line = (a, b, n = 10) => each(n + 1, i => mix(a, b, i / n)), pct = (list, q) => list.length ? [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))] : 0;
const pale = (c, k = .45) => c.map(v => v + (1 - v) * k), dark = (c, k = .45) => c.map(v => v * (1 - k));
const GOLD = [.90, .62, .18], STEEL = [.56, .58, .62], LEATHER = [.075, .035, .016], INK = [.012, .012, .014], CLEAR = [.55, .72, .76];

// --- what is measured on the body -------------------------------------------------------------------------------------------
export function measure(body, others = []) {
  const P = body.pos, Nn = body.normal, n = body.count, names = body.bones.map(b => b.name), id = s => names.indexOf(s), dom = new Uint16Array(n), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  for (let i = 0; i < n; i++) { let best = -1; for (let k = 0; k < 4; k++) if (body.weights[i * 4 + k] > best) { best = body.weights[i * 4 + k]; dom[i] = body.joints[i * 4 + k]; } }
  const head = body.thing && id('chest') >= 0 ? id('chest') : id('head') >= 0 ? id('head') : Math.max(0, id('neck2')), skull = [], ears = [], named = re => { const out = new Uint8Array(names.length); names.forEach((s, i) => { if (re.test(s)) out[i] = 1; }); return out; };
  const isEar = named(/^ear(\.[LR])?$/); for (let i = 0; i < n; i++) if (dom[i] === head) { if (!(P[i * 3 + 1] > body.roof + .01 * body.height)) skull.push(i); } else if (isEar[dom[i]]) ears.push(i);
  if (!skull.length) for (let i = 0; i < n; i++) if (P[i * 3 + 1] > body.height * .72) skull.push(i);
  const eyes = (body.eyes || []).filter(e => e.bone === head), seeing = eyes.length ? eyes : body.eyes || [];
  let c = [0, 0, 0]; for (const i of skull) c = add(c, at(i)); c = mul(c, 1 / skull.length);
  let F = [0, 0, 1]; if (seeing.length) { const m = mul(seeing.reduce((s, e) => add(s, e.at), [0, 0, 0]), 1 / seeing.length), d = sub(m, body.bones[head].head); d[1] = 0; if (len(d) > .02 * body.height) F = unit([d[0] * .5, 0, d[2] * .5 + Math.abs(d[2])]); }
  const X = unit(cross(UP, F)), ys = skull.map(i => P[i * 3 + 1]), top = pct(ys, .997), W = body.wide || Math.max(.02 * body.height, pct(skull.map(i => Math.abs(dot(sub(at(i), c), X))), body.lentEars ? .75 : .93));          // where a person's own ears were taken off the side of the skull has many corners
  const eyeY = seeing.length ? seeing.reduce((s, e) => s + e.at[1], 0) / seeing.length : top - W, eyeR = seeing.length ? Math.max(...seeing.map(e => e.r)) : .1 * W;
  // Everything a thing must stay outside of: the skin, the other parts that have grown on it, and the eyes.
  const sets = [{ pos: P, normal: Nn, count: n }, ...others.filter(e => e.pos?.length).map(e => ({ pos: e.pos, normal: e.normal, joints: e.joints, weights: e.weights, count: e.pos.length / 3, cloth: /^clothes_/.test(e.name || '') }))];
  const cell = Math.max(.012, Math.min(.06, W * .3)), grid = new Map(), key = (x, y, z) => ((x + 512) * 1048576) + ((y + 512) * 1024) + (z + 512);
  sets.forEach((s, k) => { for (let i = 0; i < s.count; i++) { const h = key(Math.floor(s.pos[i * 3] / cell), Math.floor(s.pos[i * 3 + 1] / cell), Math.floor(s.pos[i * 3 + 2] / cell)); let l = grid.get(h); if (!l) grid.set(h, l = []); l.push(k, i); } });
  const nearest = (p, reach = 1, ok = null) => { let best = null, far = 1e9; const x = Math.floor(p[0] / cell), y = Math.floor(p[1] / cell), z = Math.floor(p[2] / cell); for (let r = 1; r <= reach && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let d = -r; d <= r; d++) { const l = grid.get(key(x + a, y + b, z + d)); if (l) for (let j = 0; j < l.length; j += 2) { if (ok && !ok(l[j], l[j + 1])) continue; const s = sets[l[j]], i = l[j + 1], q = (s.pos[i * 3] - p[0]) ** 2 + (s.pos[i * 3 + 1] - p[1]) ** 2 + (s.pos[i * 3 + 2] - p[2]) ** 2; if (q < far) { far = q; best = [l[j], i]; } } } return best; };
  // p moved out of the skin until it is `gap` above it.
  const clear = (p, gap) => { for (let round = 0; round < 4; round++) { const hit = nearest(p); if (hit) { const s = sets[hit[0]], i = hit[1] * 3, N = [s.normal[i], s.normal[i + 1], s.normal[i + 2]], v = sub(p, [s.pos[i], s.pos[i + 1], s.pos[i + 2]]), h = dot(v, N); if (h < gap && len(v) < cell * 1.6) { p = add(p, N, gap - h); continue; } } for (const e of seeing) { const v = sub(p, e.at), d = len(v), R = e.r * 1.06 + gap; if (d < R) p = add(e.at, unit(d ? v : F), R); } break; } return p; };
  // How far forward the body reaches at this height and this far to the side; null where there is nothing.
  const front = (p, r, ok) => { let best = null; for (let i = 0; i < n; i++) { if (ok && !ok(i)) continue; const q = at(i); if (Math.abs(q[1] - p[1]) > r || Math.abs(dot(sub(q, p), X)) > r) continue; const f = dot(q, F); if (best === null || f > best) best = f; } return best; };
  // The same for what lies on the body already: clothes, and a beard that lies on the chest. One that hangs free before it, from a snout, is left alone.
  const cloths = others.filter(e => e.pos?.length && /^clothes_/.test(e.name || '')), beards = others.filter(e => e.pos?.length && e.name === 'beard');
  const fore = (p, rx, ry = rx) => { const a = ahead(cloths, p, rx, ry), b = ahead(beards, p, rx, ry); return b !== null && b - Math.max(a ?? -1e9, dot(p, F)) < .5 * W ? Math.max(a ?? b, b) : a; };
  // How far down a beard still covers something `wide` to each side: its thin tip may cross what lies under it.
  const covered = (p, wide) => { let y = 1e9; for (const e of beards) for (let i = 0; i < e.pos.length; i += 3) { const x = Math.abs((e.pos[i] - p[0]) * X[0] + (e.pos[i + 2] - p[2]) * X[2]); if (x > .32 * wide && x < wide) y = Math.min(y, e.pos[i + 1]); } return y; };
  const ahead = (list, p, rx, ry) => { let best = null; for (const e of list) for (let i = 0; i < e.pos.length; i += 3) { if (Math.abs(e.pos[i + 1] - p[1]) > ry) continue; const q = [e.pos[i], e.pos[i + 1], e.pos[i + 2]]; if (Math.abs(dot(sub(q, p), X)) > rx) continue; const f = dot(q, F); if (best === null || f > best) best = f; } return best; };
  // What a thing at the neck moves with: the skin or the clothes under it, never the head, which turns and nods on its own.
  const skullOf = named(/^(head|ear|nose|jaw)/), own = (k, i) => { if (k && !sets[k].cloth) return false; const J = k ? sets[k].joints : body.joints, V = k ? sets[k].weights : body.weights; if (!J) return false; let w = 0; for (let j = 0; j < 4; j++) if (skullOf[J[i * 4 + j]]) w += V[i * 4 + j]; return w < .35; };
  // Further away, the nearest corner that is its own, as nearest(p, 9, own) finds it: in the first shell of cells that holds one. Only the cells that hold one are
  // listed, once, in the order the shells are walked: searching the many empty cells around a hat took half a second.
  let owned = null;
  const within = (p, reach) => {
    owned ||= [...grid].map(([, l]) => { const of = []; for (let j = 0; j < l.length; j += 2) if (own(l[j], l[j + 1])) of.push(l[j], l[j + 1]); if (!of.length) return null; const P = sets[of[0]].pos, i = of[1] * 3; return [Math.floor(P[i] / cell), Math.floor(P[i + 1] / cell), Math.floor(P[i + 2] / cell), of]; }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const x = Math.floor(p[0] / cell), y = Math.floor(p[1] / cell), z = Math.floor(p[2] / cell); let shell = reach + 1, best = null, far = 1e9;
    for (const [a, b, c, of] of owned) { const r = Math.max(1, Math.abs(a - x), Math.abs(b - y), Math.abs(c - z)); if (r > shell || r > reach) continue; if (r < shell) { shell = r; best = null; far = 1e9; } for (let j = 0; j < of.length; j += 2) { const s = sets[of[j]], i = of[j + 1], q = (s.pos[i * 3] - p[0]) ** 2 + (s.pos[i * 3 + 1] - p[1]) ** 2 + (s.pos[i * 3 + 2] - p[2]) ** 2; if (q < far) { far = q; best = [of[j], i]; } } }
    return best;
  };
  const under = p => { const hit = nearest(p, 3, own) || within(p, 9) || nearest(p, 4); if (!hit) return null; const [k, i] = hit, J = k ? sets[k].joints : body.joints, V = k ? sets[k].weights : body.weights; return J ? [J, V, i * 4] : null; };
  return { fore, covered, under, clothed: cloths.length > 0, body, names, dom, at, head, skull, ears, eyes: seeing, c, F, X, W, top, eyeY, eyeR, clear, nearest, front, named, id, others };
}

// --- shapes ------------------------------------------------------------------------------------------------------------------
// Rings of points about an axis: O the middle, S to the side, U along the axis, T forward. rows: [radius, height] (either may depend
// on the angle). `n` above 2 makes the ring squarish.
const frame = (O, U = UP, side = [1, 0, 0]) => { const u = unit(U), S = unit(add(side, u, -dot(side, u))), T = cross(S, u); return { O, U: u, S, T, at: (x, y, z) => add(add(add(O, S, x), u, y), T, z) }; };
const ring = (f, r, h, a, sx = 1, sz = 1, n = 2) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / n; return f.at(Math.sign(c) * Math.abs(c) ** e * r * sx, h, Math.sign(s) * Math.abs(s) ** e * r * sz); };
const read = (v, a) => typeof v === 'function' ? v(a) : v;
function lathe(m, f, rows, paint, { sides = 36, sx = 1, sz = 1, n = 2, closed = false } = {}) {
  const rings = rows.map(([r, h]) => each(sides, j => { const a = j / sides * TAU; return ring(f, read(r, a), read(h, a), a, sx, sz, n); }));
  m.solid(rings, typeof paint === 'function' ? paint : () => paint, closed ? { capA: false, capB: false } : { capA: true, capB: true });
}
const ball = (m, p, r, colour, sq = 1) => lathe(m, frame(p), each(9, i => { const t = i / 8 * Math.PI; return [Math.max(.0001, r * Math.sin(t)), -r * sq * Math.cos(t)]; }), colour, { sides: 14 });
const tube = (m, points, r, colour, o = {}) => m.sweep(points, typeof r === 'function' ? r : () => Array.isArray(r) ? r : [r, r], typeof colour === 'function' ? colour : () => colour, { sides: 10, ...o });
// A smooth line through a few points.
const curve = (pts, n = 24) => each(n + 1, i => { const f = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k, p = j => pts[clamp(j, 0, pts.length - 1)], a = p(k - 1), b = p(k), c = p(k + 1), d = p(k + 2); return b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u)); });

// --- where a hat sits ----------------------------------------------------------------------------------------------------------
// The hat is pulled down over the head by `sink` (x the half width of the skull) and is as wide and as deep as the head is there, never
// wider than `k` half widths and never much narrower than the skull: upright ears stand beside it or come up through its brim, so
// it is as wide on a long eared head as on a round one. Horns narrow it a little; eyes on top of the head make it smaller and push it back.
function seat(M, k, { sink = .4, min = .84 } = {}) {
  // A box or a pot is all head: a hat as wide as that would be larger than its body. It wears one of an ordinary size, on top.
  const { W, F, X, at, skull, top } = M, perch = M.body.perch || (M.body.thing === 2 ? .155 * M.body.height : 1e9); let mid = [0, 0, 0], n = 0; for (const i of skull) { const p = at(i); if (p[1] > top - .45 * W) { mid = add(mid, p); n++; } } mid = n ? mul(mid, 1 / n) : [M.c[0], top, M.c[2]];
  // Eyes on top of the head (a frog's): the hat goes behind them.
  const high = M.eyes.filter(e => e.at[1] + e.r > top - .35 * W); if (high.length) mid = add(mid, F, Math.min(0, Math.min(...high.map(e => dot(sub(e.at, mid), F) - e.r)) - .72 * Math.min(k, 1) * W));
  // The middle and the two half widths of the head at the height the hat is pulled down to.
  // Where the whole body is the head (a thing that has come to life) the brim stays above the eyes, and above glasses.
  const brow = M.eyeY + M.eyeR * (M.glasses ? 1.9 : 1.2), drop = Math.min(Math.max(sink * W, Math.min(.55 * (top - M.eyeY), 1.1 * W)), M.body.thing ? Math.max(.1 * W, top - brow) : 1e9, perch < W ? .16 * perch : 1e9), deep = skull.map(at).filter(p => p[1] > top - drop && Math.hypot(dot(sub(p, mid), X), dot(sub(p, mid), F)) < 1.8 * W);
  const span = d => { const v = deep.map(p => dot(sub(p, mid), d)); return v.length ? [pct(v, .02), pct(v, .98)] : [-W, W]; }, ex = span(X), ez = span(F);
  mid = high.length ? mid : add(add(mid, X, (ex[0] + ex[1]) / 2), F, (ez[0] + ez[1]) / 2);
  const rel = p => { const v = sub(p, mid); return { x: dot(v, X), y: p[1], z: dot(v, F) }; }, pts = skull.map(i => rel(at(i))).filter(q => Math.hypot(q.x, q.z) < 1.8 * W);
  // As wide as holds all of it (an oval as deep as the head is), never more than the hat allows.
  const Rx = (ex[1] - ex[0]) / 2, Rz = (ez[1] - ez[0]) / 2, sz = clamp(Rz / (Rx || 1), .92, 1.4), round = deep.map(p => { const q = rel(p); return Math.hypot(q.x, q.z / sz); });
  let R = clamp(pct(round, .985) * 1.04, min * W, k * 1.3 * W);
  R = Math.min(R, perch * k);
  if (M.others.some(e => e.locks)) R *= 1.05;                    // over the hair as well
  if (high.length) { R = Math.min(R, k * .66 * W); mid = add(mid, F, Math.min(0, Math.min(...high.map(e => dot(sub(e.at, mid), F) - e.r * .6)) - R * sz * .95)); }
  // Behind the eyes, but never further back than the head goes: most of the hat rests on it.
  if (high.length) { const rear = pct(skull.map(at).filter(p => p[1] > top - 1.1 * W).map(p => dot(sub(p, mid), F)), .02); mid = add(mid, F, Math.max(0, rear + .8 * R * sz)); }
  const block = p => { const q = rel(p); if (q.y > top - .25 * W) R = Math.min(R, Math.max(min * W, Math.hypot(q.x, q.z / sz) * .92)); };
  for (const e of M.others) if (e.pos && !e.locks && /horn|antler|crest|feeler|lamp|head/.test(e.part || e.name || '')) for (let i = 0; i < e.pos.length; i += 9) block([e.pos[i], e.pos[i + 1], e.pos[i + 2]]);
  // Tipped as the head slopes under its edge.
  const oval = q => Math.hypot(q.x, q.z / sz) / R, band = pts.filter(q => { const r = oval(q); return r >= .9 && r <= 1.25; }), bins = new Map(); for (const q of band) { const b = Math.floor((Math.atan2(q.z, q.x) / TAU + .5) * 12) % 12; if (!bins.has(b) || bins.get(b).y < q.y) bins.set(b, q); }
  let bx = 0, bz = 0; const l = [...bins.values()]; if (l.length >= 6) { const mean = f => l.reduce((s, q) => s + f(q), 0) / l.length, mx = mean(q => q.x), my = mean(q => q.y), mz = mean(q => q.z); let a = 0, b = 0, c = 0, d = 0; for (const q of l) { a += (q.x - mx) * (q.y - my); b += (q.z - mz) * (q.y - my); c += (q.x - mx) ** 2; d += (q.z - mz) ** 2; } bx = clamp(a / (c || 1), -.12, .12); bz = clamp(b / (d || 1), -.15, .3); }
  const level = q => q.y - bx * q.x - bz * q.z, sits = Math.max(top - drop - Math.max(0, bz) * .3 * W, band.length ? pct(band.map(level), .86) : -1e9);
  // The brim never lies over the eyes: a face is what a visitor looks at first.
  const h = high.length || !M.eyes.length ? sits : Math.max(sits, Math.min(top - .12 * W, Math.max(...M.eyes.map(e => level({ ...rel(e.at), y: e.at[1] + e.r * (M.glasses ? 1.5 : 1.15) + .05 * W })))));
  const U = unit(add(add(UP, X, -bx), F, -bz)), f = frame([mid[0], h, mid[2]], U, X), inside = [];
  for (const i of skull) { const v = sub(at(i), f.O), y = dot(v, U), r = Math.hypot(dot(v, f.S), dot(v, f.T) / sz) / R; if (r < 1 && y > 0) inside.push([r, y]); }
  return { f, R, W, sz, need: inside.reduce((s, [, y]) => Math.max(s, y + .06 * W), 0), dome: (H, flat) => inside.reduce((s, [r, y]) => Math.max(s, (y + .08 * W) / Math.max(.34, (1 - r ** flat) ** (1 / flat))), H) };
}

// --- the shapes, each returns [{ name, mesh, mat, gloss, two, bind, part }] ---------------------------------------------------------
const SHAPES = {
  top_hat(M, c, t, make) {
    const { f, R, need, W, sz } = seat(M, 1.05, { sink: .7 }), H = clamp(need + .12 * W, 1.35 * R, 2.1 * R), felt = make(), band = make(), g = .028 * W;
    lathe(felt, f, [[R * 1.03, -g], [R * 1.0, H * .2], [R * 1.02, H * .65], [R * 1.11, H * .96], [R * 1.08, H], [R * 1.08, H], [R * .6, H * 1.015]], c, { sz });
    const curl = a => .17 * R * Math.cos(a) ** 2 - .03 * R * Math.max(0, Math.sin(a));
    lathe(felt, f, [[R, curl], [R * 1.5, a => curl(a) * 1.0], [R * 1.58, a => curl(a) + .045 * R], [R * 1.5, a => curl(a) + .1 * R], [R, a => curl(a) * .3 + .09 * R]], c, { closed: true, sz });
    lathe(band, f, [[R * 1.045, .08 * R], [R * 1.055, .36 * R], [R * 1.0, .36 * R], [R * 1.0, .08 * R]], t, { closed: true, sz });
    return [{ mesh: felt, gloss: .16 }, { name: 'band', mesh: band, gloss: .45 }];
  },
  bowler(M, c, t, make) {
    const { f, R, dome, W, sz } = seat(M, 1.1, { sink: .8 }), H = Math.min(1.2 * R, dome(.9 * R, 3)) + .05 * W, felt = make(), band = make(), curl = a => .2 * R * Math.cos(a) ** 4;
    lathe(felt, f, each(11, i => { const u = i / 10 * Math.PI / 2; return [Math.max(.001, R * 1.05 * Math.cos(u) ** .62), H * Math.sin(u) ** .75 - .02 * R]; }), c, { sz });
    lathe(felt, f, [[R, curl], [R * 1.32, a => curl(a) * .9 + .01 * R], [R * 1.4, a => curl(a) + .08 * R], [R * 1.31, a => curl(a) + .11 * R], [R, a => curl(a) * .3 + .09 * R]], c, { closed: true, sz });
    lathe(band, f, [[R * 1.07, .09 * R], [R * 1.055, .27 * R], [R * .98, .27 * R], [R * .98, .09 * R]], t, { closed: true, sz });
    return [{ mesh: felt, gloss: .3 }, { name: 'band', mesh: band, gloss: .5 }];
  },
  flat_cap(M, c, t, make) {
    const { f, R, dome, W, sz } = seat(M, 1.12, { sink: .68 }), H = clamp(dome(.44 * R, 4) * 1.06, .44 * R, 1.1 * R) + .04 * W, cap = make(), peak = make(), lean = u => .16 * R * Math.sin(u * Math.PI) ;
    const rows = [[1.02, -.03], [1.12, .2], [1.13, .5], [1.04, .78], [.74, .97], [.36, 1.04], [.02, 1.06]];
    cap.solid(rows.map(([r, h], i) => each(36, j => { const a = j / 36 * TAU, s = Math.sin(a); return f.at(Math.cos(a) * R * r, H * h * (1 - .14 * Math.max(0, s)) , s * R * r * sz + lean(i / 6)); })), (_, v) => Math.floor(v * 36) % 6 === 0 ? dark(c, .2) : c);
    const arc = (k, drop) => each(17, i => { const a = Math.PI * (.2 + .6 * i / 16), w = Math.sin((i / 16) * Math.PI); return f.at(Math.cos(a) * R * (1.04 + .06 * k), .1 * H - drop * w * R, Math.sin(a) * R * (sz + .02) + k * .48 * R * w ** .6 + lean(0)); });
    peak.loft([arc(0, 0), arc(.5, .03), arc(1, .12), arc(.98, .17), arc(.45, .09), arc(0, .07)], () => dark(c, .1), { closed: false });
    ball(cap, f.at(0, H * 1.07, lean(1)), .07 * R, dark(c, .2), .5);
    return [{ mesh: cap, gloss: .06 }, { name: 'peak', mesh: peak, gloss: .1, two: true }];
  },
  party_hat(M, c, t, make) {
    const s = seat(M, .58, { sink: .2, min: .4 }), { R, W } = s, lean = unit(add(s.f.U, M.X, .16)), f = frame(add(s.f.O, s.f.U, -.02 * W), lean, M.X), H = Math.max(2.5 * R, s.need + 1.3 * R), paper = make(), trim = make();
    lathe(paper, f, each(25, i => [Math.max(.002, R * (1 - i / 24)), H * i / 24]), v => Math.floor(v * 24 / 3) % 2 ? t : c, { sides: 28 });
    for (let j = 0; j < 9; j++) { const u = j / 9 * TAU; ball(trim, add(f.at(0, H, 0), [Math.cos(u) * R * .13, Math.sin(u * 2) * R * .08, Math.sin(u) * R * .13]), R * .15, t); }
    ball(trim, f.at(0, H + R * .06, 0), R * .2, pale(t)); tube(trim, each(29, i => ring(f, R * 1.02, .03 * R, i / 28 * TAU)), R * .06, t, { sides: 8, up: UP });
    return [{ mesh: paper, gloss: .35 }, { name: 'tuft', mesh: trim, gloss: .2 }];
  },
  wizard_hat(M, c, t, make) {
    const { f, R, need, W, sz } = seat(M, 1.05, { sink: .55 }), H = Math.max(2.9 * R, need + 1.6 * R), felt = make(), band = make(), stars = make();
    // A tall cone whose point has flopped backwards and a little to one side.
    const bend = u => add(mul(f.T, -.62 * R * u ** 3.2), f.S, .2 * R * u ** 4), rows = each(17, i => { const u = i / 16; return each(32, j => { const a = j / 32 * TAU, r = R * Math.max(.02, (1 - u) ** 1.12 + .07 * Math.sin(u * Math.PI * 3) * (1 - u));
      return add(ring(f, r, H * u * (1 - .09 * u ** 3), a, 1, sz), bend(u)); }); });
    felt.solid(rows, () => c, { capA: true, capB: true });
    const wave = a => .05 * R * Math.sin(2 * a + 1);
    lathe(felt, f, [[R * .98, wave], [R * 1.55, a => wave(a) * 1.6 - .02 * R], [R * 1.66, a => wave(a) * 1.8 + .02 * R], [R * 1.52, a => wave(a) * 1.5 + .08 * R], [R * .96, a => wave(a) * .4 + .1 * R]], c, { closed: true, sz });
    // The band lies on the felt, wherever that bulges.
    const at = h => { const u = h * R / H; return R * ((1 - u) ** 1.12 + .07 * Math.sin(u * Math.PI * 3) * (1 - u)); }, over = [.08, .145, .21, .275, .34].map(h => [at(h) + .035 * R, h * R]);
    lathe(band, f, [...over, [at(.34) - .03 * R, .34 * R], [at(.08) - .03 * R, .08 * R]], t, { closed: true, sz });
    for (let k = 0; k < 7; k++) { const u = .2 + .085 * k, a = 1.57 + (k % 2 ? .9 : -.55) + .25 * k, r = R * (1 - u) ** 1.12 * 1.04 + .02 * R; ball(stars, add(ring(f, r, H * u * (1 - .09 * u ** 3), a, 1, sz), bend(u)), R * (.09 - .006 * k), pale(t, .35)); }
    return [{ mesh: felt, gloss: .08 }, { name: 'band', mesh: band, gloss: .45 }, { name: 'stars', mesh: stars, mat: 2 }];
  },
  pointed_cap(M, c, t, make) {
    const { f, R, need, W, sz } = seat(M, 1.05, { sink: .5 }), H = Math.max(2.5 * R, need + 1.3 * R), felt = make(), rim = make();
    // A knitted cone that sinks into folds and lets its tip fall to one side and back.
    const bend = u => add(add(mul(f.T, -.75 * R * u ** 2.6), f.S, .55 * R * u ** 3), f.U, -.95 * R * Math.max(0, u - .55) ** 1.5 * 2.2), rows = each(20, i => { const u = i / 19; return each(32, j => { const a = j / 32 * TAU, r = R * Math.max(.05, (1 - u) ** .85 * 1.04 + .05 * Math.sin(u * 19) * (1 - u)); return add(ring(f, r, H * u, a, 1, sz), bend(u)); }); });
    felt.solid(rows, v => v * 20 % 2 < 1 ? c : dark(c, .08), { capA: true, capB: true });
    tube(rim, each(37, i => ring(f, R * 1.04, .05 * R, i / 36 * TAU, 1, sz)), R * .085, t, { sides: 10, up: UP });
    return [{ mesh: felt, gloss: .05 }, { name: 'rim', mesh: rim, gloss: .05 }];
  },
  chef_hat(M, c, t, make) {
    const { f, R, need, W, sz } = seat(M, .95, { sink: .5 }), H = Math.max(1.55 * R, need + .7 * R), band = make(), puff = make(), fold = a => 1 + .085 * Math.abs(Math.sin(a * 7));
    lathe(band, f, [[R * 1.04, -.02 * R], [R * 1.06, H * .2], [R * 1.04, H * .42], [R * .96, H * .42]], c, { sz, sides: 48 });
    lathe(puff, f, [[R * .98, H * .4], [a => R * 1.2 * fold(a), H * .58], [a => R * 1.36 * fold(a), H * .76], [a => R * 1.3 * fold(a), H * .92], [a => R * .98 * fold(a), H * 1.03], [R * .5, H * 1.08], [R * .02, H * 1.09]], c, { sz, sides: 56 });
    return [{ mesh: band, gloss: .2 }, { name: 'puff', mesh: puff, gloss: .12 }];
  },
  hard_hat(M, c, t, make) {
    const { f, R, dome, W, sz } = seat(M, 1.1, { sink: .55 }), H = Math.min(1.15 * R, dome(.8 * R, 2.4)) + .05 * W, shell = make(), ribs = make();
    const height = u => H * Math.sin(u) ** .85, radius = u => R * 1.08 * Math.max(.002, Math.cos(u)) ** .75;
    lathe(shell, f, each(12, i => { const u = i / 11 * Math.PI / 2; return [radius(u), height(u)]; }), c, { sz });
    const peak = a => 1.2 + .32 * Math.max(0, Math.sin(a)) ** 3;
    lathe(shell, f, [[R, .0], [a => R * peak(a), -.01 * R], [a => R * peak(a), .06 * R], [R, .12 * R]], c, { closed: true, sz });
    // Three ribs from front to back over the crown.
    for (const x of [0, .34, -.34]) tube(ribs, curve(each(15, i => { const v = (i / 14 - .5) * 2, u = Math.acos(clamp(Math.abs(v), 0, 1)) , r = radius(u) / R; return f.at(x * R * r, height(u) * (x ? .95 : 1) + .015 * R, Math.sign(v) * R * sz * Math.sqrt(Math.max(0, r * r - x * x * r * r))); }), 28), x ? R * .045 : R * .075, c, { sides: 6 });
    return [{ mesh: shell, gloss: .75 }, { name: 'ribs', mesh: ribs, gloss: .75 }];
  },
  crown(M, c, t, make) {
    const s = seat(M, .92, { sink: .32, min: .55 }), { R, W } = s, f = frame(add(s.f.O, s.f.U, -.01 * W), s.f.U, M.X), gold = make(), gem = make(), N = 8, tip = a => Math.max(0, 1 - Math.abs(((a * N / TAU + .5) % 1) - .5) * 2.1), h = a => .34 * R + .52 * R * tip(a) ** 1.3, flare = a => R * (1.1 + .1 * tip(a));
    lathe(gold, f, [[R * 1.0, 0], [R * 1.09, 0], [flare, h], [flare, h], [a => flare(a) - .09 * R, h], [R * 1.0, .06 * R]], c, { sides: 64, closed: true });
    for (const y of [.015, .3]) tube(gold, each(49, i => ring(f, R * 1.1, y * R, i / 48 * TAU)), R * .045, c, { sides: 8, up: UP });
    for (let j = 0; j < N; j++) { const a = j / N * TAU; ball(gold, ring(f, R * 1.19, h(a) + .04 * R, a), .085 * R, c); ball(gem, ring(f, R * 1.115, .165 * R, a), .1 * R, j % 2 ? t : pale(t, .25), .8); }
    return [{ mesh: gold, mat: 2 }, { name: 'gems', mesh: gem, gloss: .95 }];
  },
  helmet(M, c, t, make) {
    const { W, F, X, eyeY, eyes, at, head, dom, top, eyeR } = M, body = M.body, eyeF = eyes.length ? eyes.reduce((s, e) => s + dot(e.at, F), 0) / eyes.length : dot(M.c, F) + W * .6;
    const brow = Math.min(top - .3 * W, eyeY + Math.max(eyeR * 1.5, .22 * W)), back = eyeF - .42 * W, low = Math.min(brow - .5 * W, eyeY - .62 * W), neck = M.named(/^(head|neck2)$/);
    const field = i => { if (dom[i] !== M.head && !neck[dom[i]]) return -1; const p = at(i); let v = Math.max(p[1] - brow, Math.min(back - dot(p, F), p[1] - low)); for (const e of eyes) v = Math.min(v, len(sub(p, e.at)) - 1.55 * e.r); return v; };
    const shape = lay(body, cut(body, field), .1 * W, 40), steel = make(), trim = make(), plume = make();
    const iron = dark(c, .42); pour(steel, shape, () => iron); const rim = .045 * W;
    for (const h of hems(shape)) { const pts = h.map(i => [shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]]); tube(steel, [...smoothed(pts, 4), pts.length ? smoothed(pts, 4)[0] : pts[0]], rim, pale(c, .2), { sides: 8 }); }
    // The highest line of the dome, from the brow to the back: the comb of the helmet and the root of the plume.
    const ridge = []; for (let k = 0; k <= 12; k++) { const z = eyeF + .1 * W - k / 12 * 1.55 * W; let best = null; for (let i = 0; i < shape.pos.length; i += 3) { const p = [shape.pos[i], shape.pos[i + 1], shape.pos[i + 2]]; if (Math.abs(dot(sub(p, M.c), X)) < .16 * W && Math.abs(dot(p, F) - z) < .1 * W && (!best || p[1] > best[1])) best = p; } if (best) ridge.push(add(best, UP, .02 * W)); }
    if (ridge.length > 3) {
      const comb = smoothed(ridge, 2); tube(trim, comb, [.05 * W, .08 * W], pale(c, .15), { up: X });
      const root = comb[Math.floor(comb.length * .3)];
      for (let j = 0; j < 11; j++) { const u = j / 10 - .5, len_ = W * (1.25 - .5 * Math.abs(u)), end = add(add(add(root, F, -len_ * (.55 + .5 * (j % 3) / 3)), UP, W * (.5 - .5 * Math.abs(u) - .2 * (j % 2))), X, u * .55 * W); tube(plume, curve([root, add(add(root, UP, W * (.62 + .1 * (j % 2))), X, u * .2 * W), add(add(root, F, -len_ * .3), UP, W * .7), end], 16), s => { const w = W * .12 * Math.sin(Math.PI * clamp(.1 + .88 * s, 0, 1)) + .0008; return [w, w * .5]; }, s => s > .7 ? pale(t, .12) : t, { sides: 6, up: X }); }
    }
    return [{ mesh: steel, mat: 1, two: true }, { name: 'comb', mesh: trim, mat: 1 }, { name: 'plume', mesh: plume, gloss: .12 }];
  },
  dark_glasses: (M, c, t, make) => spectacles(M, c, make, { dim: true }),
  round_glasses: (M, c, t, make) => spectacles(M, c, make, {}),
  monocle: (M, c, t, make) => spectacles(M, c, make, { one: true }),
  moustache(M, c, t, make) {
    const { W, F, X, eyeY, eyeR, at, skull, c: C } = M; let nose = null; for (const i of skull) { const p = at(i); if (Math.abs(dot(sub(p, C), X)) < .2 * W && p[1] < eyeY - eyeR && (!nose || dot(p, F) > dot(nose, F))) nose = p; } nose ||= add(C, F, W);
    const hair = make(), y0 = nose[1] - .2 * W, mine = i => M.dom[i] === M.head, zAt = (x, y) => M.front(add(add(C, X, x), UP, y - C[1]), .09 * W, mine);
    const z0 = zAt(0, y0) ?? dot(nose, F) - .1 * W, put = (x, y, z) => add(add(add(C, X, x), UP, y - C[1]), F, z - dot(C, F));
    for (const s of [1, -1]) { let z = z0; const pts = each(9, i => { const u = i / 8, x = s * (.03 + .72 * u) * W, y = y0 - .17 * W * Math.sin(u * Math.PI * .85) + .2 * W * u ** 3; z = Math.max(zAt(x, y) ?? z - .12 * W, z - .14 * W); return M.clear(put(x, y, z + .06 * W), .045 * W); });
      for (const [dy, fat] of [[0, 1], [.05, .7], [-.045, .75]]) tube(hair, curve(pts.map((p, i) => add(p, UP, dy * W * Math.sin(Math.PI * i / 8))), 28), u => { const r = W * .09 * fat * (1 - u ** 1.6) * (.7 + .5 * Math.sin(Math.PI * Math.min(1, u * 1.6))) + .002 * W; return [r, r * .8]; }, u => dy ? pale(c, .08) : c, { sides: 8 }); }
    return [{ mesh: hair, gloss: .2 }];
  },
  headphones(M, c, t, make) {
    const { W, F, X, eyeY, c: C, at, skull, top } = M, y = Math.min(eyeY, top - .5 * W), z = dot(C, F) - .15 * W, band = make(), cups = make(), pad = make();
    const side = s => { let best = .35 * W; for (const i of skull) { const p = at(i); if (Math.abs(p[1] - y) < .28 * W && Math.abs(dot(p, F) - z) < .28 * W) best = Math.max(best, s * dot(sub(p, C), X)); } return best; };
    const put = (x, h) => add(add(add(C, X, x), UP, h - C[1]), F, z - dot(C, F)), sides = [1, -1].map(s => side(s));
    [1, -1].forEach((s, k) => { const f = frame(put(s * (sides[k] + .05 * W), y), mul(X, s), F);
      lathe(pad, f, [[.24 * W, -.03 * W], [.36 * W, -.02 * W], [.38 * W, .07 * W], [.3 * W, .1 * W]], INK, { sides: 24 }); lathe(cups, f, [[.34 * W, .09 * W], [.35 * W, .2 * W], [.27 * W, .27 * W], [.12 * W, .29 * W]], c, { sides: 24 }); lathe(pad, f, [[.13 * W, .28 * W], [.11 * W, .31 * W]], t, { sides: 24 }); });
    const pts = each(17, i => { const a = i / 16 * Math.PI, s = Math.cos(a), k = s > 0 ? 0 : 1; return M.clear(put(s * (sides[k] + .2 * W), y + .3 * W * Math.sin(a) ** .3 + (top + .1 * W - y - .3 * W) * Math.sin(a) ** .8), .08 * W); });
    tube(band, curve(smoothed(pts, 1, false), 40), [.11 * W, .05 * W], c, { up: F });
    return [{ name: 'band', mesh: band, gloss: .55 }, { mesh: cups, gloss: .7 }, { name: 'pads', mesh: pad, gloss: .15 }];
  },
  bow_tie(M, c, t, make) {
    const N = neckline(M), s = Math.max(N.size, .84 * M.W), p = N.shown(.48 * s, .6 * s), cloth = make(), q = add(p, N.front, .1 * s), side = N.side, g = N.size;
    for (const e of [1, -1]) tube(cloth, curve([q, add(add(q, side, e * .45 * s), N.front, .1 * s), add(add(q, side, e * 1.0 * s), N.front, .03 * s)], 14), u => [s * (.13 + .36 * u ** .8) * (u > .92 ? 1 - (u - .92) * 6 : 1), s * (.13 - .07 * u)], u => u > .25 && u < .33 ? dark(c, .25) : c, { sides: 16, up: N.up });
    lathe(cloth, frame(add(q, N.front, .03 * s), N.up, side), [[.11 * s, -.2 * s], [.17 * s, -.14 * s], [.17 * s, .14 * s], [.11 * s, .2 * s]], dark(c, .12), { sides: 20, n: 4 });
    const collar = make(); N.band(collar, p, [.12 * g, .045 * g], dark(c, .3));
    return [{ mesh: cloth, gloss: .4, part: 'neck', bind: 'one', at: p }, { name: 'band', mesh: collar, gloss: .2, part: 'neck', bind: 'skin' }];
  },
  tie(M, c, t, make) {
    const N = neckline(M), s = Math.max(N.size, .62 * M.W), cloth = make(), knot = add(N.shown(.16 * s, .2 * s), N.front, .09 * s), pts = N.hang(knot, Math.max(3.1 * s, .5 * N.chest), .09 * s);
    tube(cloth, curve(pts, 30), u => [s * (u < .85 ? .14 + .26 * u : Math.max(.01, .36 * (1 - u) / .15)), s * .045], u => Math.floor(u * 14 + .5) % 4 === 0 ? t : c, { sides: 12, up: N.side });
    lathe(cloth, frame(knot, N.up, N.side), [[.12 * s, -.17 * s], [.2 * s, .06 * s], [.17 * s, .15 * s]], c, { sides: 18, n: 3.5 });
    N.band(cloth, knot, [.12 * N.size, .045 * N.size], dark(c, .2));
    return [{ mesh: cloth, gloss: .4, part: 'neck', bind: 'skin' }];
  },
  scarf(M, c, t, make) {
    // Soft knitted wool: a full wrap with a second fold over it, and two flat ends that widen as they hang. One colour, with two
    // thin lines near each end, and a short fine fringe. Where the face sits on the shoulders (an owl) it lies lower and thinner, below the beak.
    const N = neckline(M), high = Math.max(0, 1.22 + (N.surface(0, 0)[1] - M.eyeY) / M.W), r = clamp(.27 * N.girth, .24 * M.W, .40 * M.W) * (high ? .68 : 1), sunk = high * M.W, wool = make(), knit = (u, a) => dark(c, .07 * (1 - Math.cos(a * 2 + u * 34)) / 2);
    const fold = (at, lift, k, turn) => { const pts = curve(N.loop(at, r * lift).map(p => sunk ? add(p, UP, -sunk) : p).map((p, i) => add(p, N.up, r * .22 * Math.sin(i / 48 * TAU + turn))), 96); tube(wool, pts, u => { const q = r * k * (1 + .10 * Math.sin(u * TAU * 3 + turn)); return [q, q * .92]; }, knit, { sides: 20, up: N.up, relief: (u, a) => 1 + .05 * Math.sin(a * 3 + u * 22) }); };
    fold(.02, .85, 1.15, 0); fold(.2, .7, .9, 2.4);
    const knot = add(add(add(N.surface(.02, .4), N.outward(.4), 1.5 * r), N.up, -.5 * r), UP, -sunk); ball(wool, knot, 1.05 * r, c, .85);
    for (const [long, s] of [[6.2, 1], [4.6, -1]]) {
      const start = add(add(knot, N.side, s * .5 * r), N.front, .15 * r), pts = curve(N.hang(start, Math.min(long * Math.max(N.size, r * 1.6), long / 6.2 * Math.max(N.chest * 1.1, 2.2 * M.W), long / 6.2 * .7 * start[1]), r * 1.1).map((p, i) => add(p, N.side, s * r * .09 * i)), 48);
      tube(wool, pts, u => [r * (1.0 + .75 * u), r * (.36 - .14 * u)], (u, a) => u > .80 && u < .83 || u > .88 && u < .91 ? t : knit(u, a), { sides: 16, up: N.side });
      const end = pts[pts.length - 1]; for (let j = -5; j <= 5; j++) { const p = add(end, N.side, j * r * .34); tube(wool, [p, add(p, UP, -r * .55)], u => { const q = r * .055 * (1 - .5 * u); return [q, q]; }, c, { sides: 5 }); }
    }
    return [{ mesh: wool, gloss: .02, part: 'neck', bind: 'skin' }];
  },
  medal(M, c, t, make) {
    const N = neckline(M), s = Math.max(N.size, .55 * M.W), ribbon = make(), gold = make(), low = add(N.shown(.1 * s, .2 * s), N.front, .12 * s), D = N.hang(low, Math.min(1.9 * s, .4 * N.chest), .14 * s).pop(), R = clamp(.62 * s, .34 * M.W, .5 * M.W);
    for (const e of [1, -1]) { const from = N.surface(.5, e * 1.15), pts = each(11, i => M.clear(add(mix(from, add(D, UP, R * .9), i / 10), N.front, .05 * s), .08 * s)); tube(ribbon, curve([add(from, N.outward(e * 1.15), .08 * s), ...pts.slice(1)], 26), [s * .17, s * .035], (u, a) => Math.abs(Math.cos(a)) < .45 ? pale(t, .6) : t, { up: N.side, sides: 12 }); }
    const f = frame(D, N.front, N.side);
    lathe(gold, f, [[R * .7, -.04 * R], [R, -.02 * R], [R, .12 * R], [R * .84, .16 * R], [R * .78, .08 * R], [R * .4, .1 * R]], c, { sides: 40 });
    const star = a => R * (.28 + .34 * Math.max(0, 1 - Math.abs(((a * 5 / TAU + .75) % 1) - .5) * 2.6)); lathe(gold, f, [[star, .08 * R], [a => star(a) * .92, .18 * R], [a => star(a) * .2, .23 * R]], pale(c, .15), { sides: 60 });
    tube(gold, each(17, i => add(add(D, N.side, Math.cos(i / 16 * TAU) * R * .2), UP, R * (1.08 + .16 * Math.sin(i / 16 * TAU)))), R * .06, c, { sides: 8 });
    return [{ name: 'ribbon', mesh: ribbon, gloss: .35, part: 'neck', bind: 'skin' }, { mesh: gold, mat: 2, part: 'body', bind: 'one' }];
  },
  wrench(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; const S = h.size, x = add(h.at, h.away || h.out, h.away ? 0 : h.wide * .5), D = h.away ? M.X : unit(add(UP, M.F, .55)), N = unit(add(M.F, D, -(M.F[0] * D[0] + M.F[1] * D[1] + M.F[2] * D[2]))), m = make(), at = (u, v) => add(add(x, D, u * S), N, v * S), bar = (pts, r) => tube(m, pts.map(([u, v]) => at(u, v)), r, STEEL, { sides: 8 });
    bar([[-.07, 0], [.07, 0]], [.011 * S, .006 * S]); const jaw = each(13, i => { const a = .7 + i / 12 * (TAU - 1.4); return [.095 + Math.cos(a) * .024, Math.sin(a) * .024]; }), eye = each(17, i => { const a = i / 16 * TAU; return [-.085 + Math.cos(a) * .017, Math.sin(a) * .017]; }); bar(jaw, .0105 * S); bar(eye, .009 * S);
    return [{ mesh: m, mat: 1, part: h.away ? 'muzzle' : 'arms', joint: h.bone }];
  },
  fishing_rod(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; const S = h.size, x = add(h.at, h.away || h.out, h.away ? 0 : h.wide * .5), D = unit(add(add(UP, M.F, .75), h.out || M.X, .15)), rod = make(), reel = make(), wire = make(), pts = each(15, i => { const u = i / 14; return add(add(add(x, D, (-.10 + .95 * u) * S), M.F, .16 * u * u * S), UP, -.12 * u ** 3 * S); }), tip = pts[14];
    tube(rod, pts, u => { const r = (u < .16 ? .010 : .0062 * (1 - u) + .0018) * S; return [r, r]; }, u => u < .16 ? LEATHER : c); ball(reel, add(add(x, D, .035 * S), M.F, .022 * S), .02 * S, STEEL, .7);
    const down = Math.max(.05 * S, tip[1] - .62 * S); tube(wire, [tip, add(tip, UP, down * -.5 + .12 * S), [tip[0], down, tip[2]]], .0013 * S, [.75, .75, .75], { sides: 5 }); ball(reel, [tip[0], down, tip[2]], .014 * S, t);
    return [{ mesh: rod, gloss: .5, part: h.away ? 'muzzle' : 'arms', joint: h.bone }, { name: 'reel', mesh: reel, gloss: .6, part: 'arms', joint: h.bone }, { name: 'line', mesh: wire, part: 'arms', joint: h.bone }];
  },
  hose(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; const S = h.size, x = add(h.at, h.away || h.out, h.away ? 0 : h.wide * .5), m = make(), brass = make(), R = .062 * S, mid = add(x, UP, -R - .004 * S), turns = 4;
    tube(m, each(turns * 24 + 1, i => { const a = i / 24 * TAU, r = R * (1 + .06 * Math.sin(a * .37)), side = (i / (turns * 24) - .5) * .052 * S; return add(add(add(mid, UP, Math.cos(a) * r), M.F, Math.sin(a) * r), M.X, side); }), .0085 * S, c, { sides: 8 });
    const end = add(add(mid, M.F, R * .5), UP, -R * .95); tube(m, [add(mid, UP, -R), end, add(add(end, M.F, .045 * S), UP, -.008 * S)], .0085 * S, c, { sides: 8 }); tube(brass, [add(end, M.F, .04 * S), add(end, M.F, .10 * S)], u => [(.013 - .006 * u) * S, (.013 - .006 * u) * S], t, { sides: 12 });
    return [{ mesh: m, gloss: .15, part: h.away ? 'muzzle' : 'arms', joint: h.bone }, { name: 'nozzle', mesh: brass, mat: 2, part: 'arms', joint: h.bone }];
  },
  walking_stick(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; if (h.away) { const m = make(), e = make(), r = .011 * h.size, at = k => add(add(h.at, M.X, k * .34 * h.size), M.F, .02 * h.size); tube(m, curve([at(-1), at(-.3), at(.3), at(.8), add(at(1), M.F, .05 * h.size), add(at(.86), M.F, .09 * h.size)], 28), r, c); ball(e, at(-1), r * 1.3, t); return [{ mesh: m, gloss: .6, part: 'muzzle' }, { name: 'brass', mesh: e, mat: 2, part: 'muzzle' }]; }          // crosswise
    const S = h.size, wood = make(), brass = make(), x = add(h.at, h.out, h.wide * .55), foot = [x[0] + h.out[0] * .03 * S, .006 * S, x[2] + .03 * S], top = add(x, UP, .035 * S), r = .0085 * S;
    tube(wood, line(foot, top, 24).map(p => M.clear(p, r * 1.2)), u => [r * (.72 + .28 * u), r * (.72 + .28 * u)], c);
    tube(wood, curve([top, add(top, UP, .035 * S), add(add(top, UP, .045 * S), M.F, .025 * S), add(add(top, UP, .015 * S), M.F, .052 * S)], 16), r * 1.15, c);
    lathe(brass, frame(foot), [[r * .9, -.006 * S], [r * .85, .035 * S]], t, { sides: 12 }); lathe(brass, frame(top), [[r * 1.3, -.012 * S], [r * 1.3, .006 * S]], t, { sides: 12 });
    return [{ mesh: wood, gloss: .6, part: 'arms', joint: h.bone }, { name: 'brass', mesh: brass, mat: 2, part: 'arms', joint: h.bone }];
  },
  umbrella(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; const S = h.size, cloth = make(), metal = make(), wood = make(), grip = add(h.at, h.out, h.wide * .45);
    let top = M.top; for (const i of M.ears) top = Math.max(top, M.body.pos[i * 3 + 1]); if (M.crest) top = Math.max(top, M.crest); const Rc = Math.max(Math.min(2.3 * M.W, .40 * S), .24 * S), deep = .34 * Rc, apex = [grip[0] * .35 + M.c[0] * .65, Math.max(top + .1 * S + deep, grip[1] + .4 * S), grip[2] * .35 + M.c[2] * .65], axis = unit(sub(apex, grip)), f = frame(apex, axis, M.X), sides = 64;
    const edge = a => Math.abs(Math.sin(a * 4)), rows = each(9, i => { const u = i / 8; return each(sides, j => { const a = j / sides * TAU; return ring(f, Rc * Math.sin(u * 1.42) * (1 - .04 * edge(a) * u), -deep * u ** 1.9 + .06 * deep * edge(a) * u ** 3 - .02 * deep * edge(a) * u, a); }); });
    cloth.loft(rows, (u, v) => Math.floor(v * 8 + .001) % 2 ? t : c);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; tube(metal, rows.map((row, i) => ring(f, Rc * Math.sin(i / 8 * 1.42) * 1.005, -deep * (i / 8) ** 1.9 + .012 * S * .3, a)), .0028 * S, STEEL, { sides: 5 }); ball(metal, rows[8][k * 8], .006 * S, STEEL); }
    tube(metal, line(add(grip, axis, -.02 * S), add(apex, axis, .045 * S), 16), .005 * S, STEEL);
    tube(wood, curve([add(grip, axis, .02 * S), add(grip, axis, -.05 * S), add(add(grip, axis, -.085 * S), M.F, .02 * S), add(add(grip, axis, -.065 * S), M.F, .048 * S)], 18), .0095 * S, LEATHER);
    return [{ mesh: cloth, gloss: .45, two: true, part: 'arms', joint: h.bone }, { name: 'frame', mesh: metal, mat: 1, part: 'arms', joint: h.bone }, { name: 'grip', mesh: wood, gloss: .5, part: 'arms', joint: h.bone }];
  },
  lantern(M, c, t, make) {
    const h = hand(M, 1); if (!h) return []; const S = h.size, w = .045 * S, H = .085 * S, iron = make(), glow = make(); if (h.rest) h.at = add(h.at, UP, 1.1 * H + .06 * S); const O = add(h.at, h.away || h.out, h.rest || h.fist ? 0 : h.away ? w : h.wide * .5 + w * .8), y = Math.max(H + .06 * S, h.at[1] - .06 * S), mid = [O[0], y - H * .55, O[2]], f = frame(mid, UP, M.X);
    tube(iron, each(21, i => add(add([mid[0], h.at[1] - .012 * S, mid[2]], M.X, Math.cos(i / 20 * TAU) * .016 * S), UP, Math.sin(i / 20 * TAU) * .022 * S)), .004 * S, c, { sides: 7 });
    tube(iron, [[mid[0], h.at[1] - .03 * S, mid[2]], [mid[0], mid[1] + H * .8, mid[2]]], .004 * S, c, { sides: 7 });
    lathe(iron, f, [[w * .25, H * .86], [w * .4, H * .8], [w * 1.25, H * .54], [w * 1.25, H * .48], [w * .9, H * .48]], c, { sides: 6 }); lathe(iron, f, [[w * 1.15, -H * .5], [w * 1.2, -H * .4], [w * .9, -H * .34]], c, { sides: 6 });
    for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU; tube(iron, [ring(f, w * .98, -H * .4, a), ring(f, w * 1.06, 0, a), ring(f, w * .98, H * .5, a)], .0042 * S, c, { sides: 6 }); }
    lathe(glow, f, [[w * .78, -H * .36], [w * .92, 0], [w * .78, H * .46]], t, { sides: 18 });
    return [{ mesh: iron, mat: 1, part: 'arms', joint: h.bone }, { name: 'glow', mesh: glow, mat: 7, part: 'arms', joint: h.bone }];
  },
  briefcase(M, c, t, make) {
    const h = hand(M, -1); if (!h) return []; const S = h.size, wide = .1 * S, high = .072 * S, thin = .027 * S, leather = make(), brass = make();
    let O = add(h.at, h.out, h.wide * .3); O = [O[0], h.rest ? h.rest + .97 * high : Math.max(high + .004 * S, h.at[1] - .05 * S - high), O[2]];
    for (let k = 0; k < 14; k++) { const hit = [-1, 0, 1].some(a => [-1, 0, 1].some(b => { const p = add(add(add(O, M.F, a * wide * .85), UP, b * high * .8), h.out, -thin); return len(sub(M.clear(p, .002 * S), p)) > 1e-5; })); if (!hit || h.rest) break; O = add(O, h.away || h.out, .012 * S); }
    const f = frame(O, h.out, M.F);
    lathe(leather, f, [[.86, -thin], [.97, -thin * .7], [1, -thin * .3], [1, thin * .3], [.97, thin * .7], [.86, thin]], c, { sides: 56, sx: wide, sz: high, n: 7 });
    for (const y of [-.02, .02]) tube(leather, each(57, i => ring(f, 1.005, y * thin * 12, i / 56 * TAU, wide, high, 7)), .0024 * S, dark(c, .45), { sides: 5, up: h.out });
    tube(leather, curve([add(add(O, M.F, -.035 * S), UP, high), add(add(O, M.F, -.03 * S), UP, high + .03 * S), add(add(O, M.F, .03 * S), UP, high + .03 * S), add(add(O, M.F, .035 * S), UP, high)], 16), .0075 * S, dark(c, .3), { up: h.out });
    for (const e of [-1, 1]) { ball(brass, add(add(O, M.F, e * .045 * S), UP, high * .97), .0085 * S, t); ball(brass, add(add(add(O, M.F, e * .05 * S), UP, high * .55), h.out, thin), .009 * S, t, .7); }
    return [{ mesh: leather, gloss: .42, part: 'arms', joint: h.bone }, { name: 'clasps', mesh: brass, mat: 2, part: 'arms', joint: h.bone }];
  },
};
// A closed or open line made gentler.
function smoothed(pts, rounds, closed = true) { let l = pts; for (let k = 0; k < rounds; k++) l = l.map((p, i) => !closed && (i === 0 || i === l.length - 1) ? p : mix(p, mix(l[(i + l.length - 1) % l.length], l[(i + 1) % l.length], .5), .7)); return l; }
function pour(m, shape, colour) { const from = m.count; for (let i = 0; i < shape.pos.length / 3; i++) m.vert([shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]], colour(i)); for (const v of shape.tri) m.i.push(from + v); }

// --- eyes ------------------------------------------------------------------------------------------------------------------------
function spectacles(M, c, make, { dim = false, one = false }) {
  const { F, X, W, eyes } = M; if (!eyes.length) return [];
  // The two eyes that look forward the most, one on each side; a single eye gets a single glass.
  const score = e => e.r * 2 + .3 * W * dot(e.dir, F) - .2 * Math.abs(e.at[1] - M.eyeY), pick = s => eyes.filter(e => s * dot(sub(e.at, M.c), X) > .02 * W).sort((a, b) => score(b) - score(a))[0];
  let pair = [pick(1), pick(-1)].filter(Boolean); if (!pair.length || eyes.length === 1) pair = [eyes[0]]; if (one) pair = [pair[pair.length - 1]];
  const rim = make(), glass = make(), apart = pair.length > 1 ? len(sub(pair[0].at, pair[1].at)) : 9 * W;
  const lenses = pair.map(e => {
    // The glass faces the way the eye looks, so its middle is over the eye whether that is in front, on the side or on top.
    const N = unit(add(e.dir, F, .25 + .75 * clamp(.8 - dot(e.dir, F), 0, .8))), r = Math.max(e.r * 1.45, Math.min(clamp(e.r * 1.7, .40 * W, .56 * W), Math.max(.45 * apart, .26 * W))), s = Math.sign(dot(sub(e.at, M.c), X)) || 1;
    const flat = Math.abs(N[1]) > .9 ? F : UP, S = unit(cross(flat, N)), in_ = add(mul(X, -s), F, .8), I = unit(add(in_, N, -dot(in_, N)));
    let d = e.r * 1.05; for (const i of M.skull) { const v = sub(M.at(i), e.at), h = dot(v, N); if (h > d && h < e.r * 2 + r && len(sub(v, mul(N, h))) < r * .8) d = h; } d = Math.min(d, e.r * 1.25 + .3 * r) + .025 * W;
    return { e, N, S, U: cross(N, S), I, r, at: add(e.at, N, d), s };
  });
  const tall = dim ? .82 : 1, wide = dim ? 1.12 : 1, shape = (L, a, k = 1) => { const x = Math.cos(a), y = Math.sin(a), n = dim ? 2.6 : 2, e = 2 / n; return add(add(L.at, L.S, Math.sign(x) * Math.abs(x) ** e * L.r * wide * k), L.U, Math.sign(y) * Math.abs(y) ** e * L.r * tall * k); };
  const thick = L => L.r * (dim ? .14 : one ? .11 : .12);
  for (const L of lenses) {
    tube(rim, each(37, i => shape(L, i / 36 * TAU)), thick(L), c, { sides: 8, up: L.N });
    const rows = [.02, .45, .8, 1].map(k => each(36, j => add(shape(L, j / 36 * TAU, k), L.N, (1 - k * k) * L.r * .12))); glass.loft(rows, dim ? () => INK : () => CLEAR);
  }
  // The top of the head over a point of the ground plane: the bridge goes over it, never through.
  const crown = (p, r) => { let y = -1e9; for (const i of M.skull) { const q = M.at(i); if (Math.abs(q[0] - p[0]) < r && Math.abs(q[2] - p[2]) < r && q[1] > y) y = q[1]; } return y; };
  const side = (L, u) => add(L.at, L.I, u * L.r * wide);
  if (lenses.length > 1) {
    const [a, b] = lenses, ia = side(a, 1), ib = side(b, 1), up = a.r * .45, across = dot(a.N, b.N) < .5;
    const base = each(17, i => { const u = i / 16; return add(add(mix(ia, ib, u), UP, Math.sin(u * Math.PI) * up * .6), F, Math.sin(u * Math.PI) * up * .2); });
    // Between eyes on the two sides of a head it goes over the top of the head or round the front of it, whichever way is shorter. One
    // way for the whole bridge, and how far out is smoothed, so that it is a bent wire and not a zigzag.
    const ways = [[UP, p => crown(p, .12 * W) + .05 * W - p[1]], [F, p => { const f = M.front(p, .12 * W, j => M.dom[j] === M.head); return f === null ? 0 : f + .05 * W - dot(p, F); }]].map(([d, need]) => ({ d, push: base.map((p, i) => across && i % 16 ? Math.max(0, need(p)) : 0) }));
    const way = ways.sort((p, q) => Math.max(...p.push) - Math.max(...q.push))[0]; let push = way.push.map((v, i) => i % 16 ? Math.max(...way.push.slice(Math.max(0, i - 2), i + 3)) : 0);
    for (let n = 0; n < 4; n++) push = push.map((v, i) => i % 16 ? (push[i - 1] + 2 * v + push[i + 1]) / 4 : 0);
    const pts = base.map((p, i) => add(p, way.d, push[i]));
    tube(rim, curve(pts, 28), thick(a) * .85, c, { sides: 8 });
  }
  if (!one) for (const L of lenses) {
    // From the outer side of the glass back along the head towards the ear.
    const from = side(L, -1), end = add(add(add(from, F, -Math.max(1.6 * L.r, .55 * W)), X, L.s * .12 * W), UP, L.at[1] - from[1]);
    const pts = [from, ...[.35, .7, 1].map(u => M.clear(add(mix(from, end, u), X, L.s * Math.sin(u * Math.PI) * .08 * W), .05 * W))];
    pts.push(M.clear(add(add(pts[3], F, -.16 * W), UP, -.18 * W), .04 * W)); tube(rim, curve(pts, 30), u => { const q = thick(L) * (1 - .3 * u); return [q, q]; }, c, { sides: 7 });
  }
  if (one) { const L = lenses[0], from = shape(L, -Math.PI / 2), N = neckline(M), end = add(N.surface(.1, -.5), N.front, .05 * W);
    tube(rim, curve([from, M.clear(add(add(from, UP, -.5 * W), X, L.s * .25 * W), .05 * W), M.clear(add(mix(from, end, .7), X, L.s * .25 * W), .06 * W), end], 30), .012 * W, c, { sides: 5 }); }
  return [{ mesh: rim, ...(one || c[0] > .3 && c[2] < .2 ? { mat: 2 } : { gloss: .75 }), bind: one ? 'skin' : null }, dim ? { name: 'glass', mesh: glass, gloss: .97, two: true } : { name: 'glass', mesh: glass, mat: 3, two: true }];
}

// --- the neck: where it is, how thick all round, and how something hangs from it --------------------------------------------------
export function neckline(M) {
  if (M.neck) return M.neck;
  const { body, names, F, X, dom, at, W } = M, B = n => body.bones[names.indexOf(n)], h = B('head'), n2 = B('neck2') || B('neck1') || B('chest');
  let a = n2 ? n2.head : add(M.c, UP, -W * 1.5), b = h ? h.head : M.c; if (len(sub(b, a)) < .25 * W) a = add(b, UP, -W);
  const n1 = B('neck1'); if (n1 && len(sub(n2.head, n1.head)) + len(sub(b, n2.head)) > 2.2 * W) a = mix(n2.head, b, .5);        // on a long neck it is tied right under the head, never halfway
  const d = unit(add(unit(sub(b, a)), UP, .35)), ref = unit(add(F, UP, -.45)), front = unit(add(ref, d, -dot(ref, d))), side = unit(cross(d, front)), own = M.named(/^(neck\d|chest|head)$/), neck = M.named(/^neck\d$/);
  const sections = new Map(), BINS = 32;
  // The reach of the neck all round, on a slice at `t` of the way from its foot to the skull.
  const section = t => {
    if (sections.has(t)) return sections.get(t); const p0 = mix(a, b, t), slab = Math.max(.2 * W, .012), rad = new Array(BINS).fill(0), all = [], pts = [];
    for (let i = 0; i < body.count; i++) { if (!own[dom[i]]) continue; const v = sub(at(i), p0), h_ = dot(v, d); if (Math.abs(h_) > slab) continue; const q = sub(v, mul(d, h_)), r = len(q); pts.push([Math.atan2(dot(q, side), dot(q, front)), r, neck[dom[i]]]); if (neck[dom[i]]) all.push(r); }
    const mid = all.length > 20 ? pct(all, .6) : pct(pts.map(q => q[1]), .4) || W * .7, cap = mid * 1.75;
    for (const [u, r, own_] of pts) { if (r > (own_ || all.length <= 20 ? cap : mid * 1.3)) continue; const k = Math.round((u / TAU + 1) * BINS) % BINS; rad[k] = Math.max(rad[k], r); }
    for (let k = 0; k < BINS; k++) if (!rad[k]) { let j = 1; while (j < BINS && !rad[(k + j) % BINS] && !rad[(k - j + BINS) % BINS]) j++; rad[k] = Math.max(rad[(k + j) % BINS], rad[(k - j + BINS) % BINS]) || mid; }
    let soft = rad; for (let r = 0; r < 2; r++) soft = soft.map((v, k) => Math.max(v, (soft[(k + BINS - 1) % BINS] + soft[(k + 1) % BINS]) / 2));
    soft = soft.map((v, k) => (soft[(k + BINS - 1) % BINS] + 2 * v + soft[(k + 1) % BINS]) / 4);
    const s = { p0, rad: soft, mid }; sections.set(t, s); return s;
  };
  const outward = u => unit(add(mul(front, Math.cos(u)), side, Math.sin(u))), reach = (s, u) => { const f = ((u / TAU) % 1 + 1) % 1 * BINS, k = Math.floor(f) % BINS; return s.rad[k] + (s.rad[(k + 1) % BINS] - s.rad[k]) * (f - Math.floor(f)); };
  const surface = (t, u) => { const s = section(t); return add(s.p0, outward(u), reach(s, u)); };
  const girth = section(.3).mid, size = clamp(girth * .85, .3 * W, .6 * W), trunk = M.named(M.body.scheme === 'ring' ? /^(neck\d|chest|spine\d|pelvis|scapula\.[LR]|arm#\d+\.[0-4])$/ : /^(neck\d|chest|spine\d|pelvis|scapula\.[LR])$/);          // the roots of arms in a ring are its lap
  // Down the front of the body from `p`, never inside it; where the body draws back the thing hangs straight.
  // Under a neck that is carried forward (four legs) the breast lies behind the throat: there it lies on the neck, mane and breast, and ends with them.
  const c1 = B('chest') || B('spine2'), p1 = B('pelvis') || B('spine1'), level = !!c1 && !!p1 && c1 !== p1 && unit(sub(c1.tail, p1.head))[1] < .6;
  const hang = (p, long, gap) => { let z = dot(p, F); if (level) { let n = 12; while (n > 5 && M.front(add(p, UP, -long * n / 12), Math.max(.18 * W, long / 18), j => trunk[dom[j]]) === null) n--; long *= n / 12; } const back = level ? .1 : .02; return each(13, i => { const y = Math.max(.02, p[1] - long * i / 12), q = add(p, UP, y - p[1]), r = Math.max(.18 * W, long / 18), f = Math.max(M.front(q, r, j => trunk[dom[j]]) ?? -1e9, M.fore(q, r) ?? -1e9); z = Math.max(f + gap, z - long * back); return i ? add(q, F, z - dot(q, F)) : p; }); };
  // A closed line round the neck that lies on the skin: where the slice is wider than the neck under it, it is drawn in.
  const loop = (t, gap) => { const s = section(M.body.scheme === 'ring' ? .4 + t * .5 : t), pts = each(48, i => { const u = i / 48 * TAU; let r = reach(s, u) + gap; for (let k = 0; k < 24; k++) { const p = add(s.p0, outward(u), r * .965), q = M.clear(p, gap * .8); if (len(sub(q, p)) > 1e-5 || !M.nearest(p, 2)) break; r *= .965; } return add(s.p0, outward(u), r); }); const l = smoothed(pts, 3); return [...l, l[0]]; };
  const c0 = B('chest') || B('spine2'), p0 = B('pelvis') || B('spine1'), chest = c0 && p0 ? Math.max(.1 * body.height, len(sub(a, p0.head))) : W * 3;
  // Where something under the chin is seen: on the front of the neck, or below the jaw, the beak or the snout that hangs before it, and
  // always outside a beard and a collar. high and wide: how far the thing reaches up and to each side.
  const shown = (high, wide) => {
    let p = surface(.3, 0), jaw = 1e9; for (const i of M.skull) { const q = at(i); if (dot(sub(q, p), F) > -.1 * W && Math.abs(dot(sub(q, p), X)) < Math.max(.4 * W, wide * .6)) jaw = Math.min(jaw, q[1]); }
    jaw = Math.min(jaw, M.covered(p, wide)); const y = Math.max(jaw - 1.02 * high, p[1] - 1.6 * W, a[1] - .35 * chest); if (y < p[1]) { const q = [p[0], y, p[2]], f = M.front(q, Math.max(.15 * W, high * .6), j => trunk[dom[j]]); if (f !== null) p = add(q, F, f - dot(q, F)); }
    const ahead = q => { const f = M.fore(q, wide * .7, high); return f === null ? 0 : Math.max(0, f - dot(q, F)); };
    // Over a shirt it is tied at the collar: right under a snout that hangs before the throat it would float in the air.
    if (M.clothed && M.fore(p, .1 * W) === null) for (let k = 1; k < 10; k++) { const q = add(p, UP, -.2 * k * W), f = M.fore(q, .1 * W); if (q[1] < a[1] - .35 * chest) break; if (f !== null) { p = add(q, F, f - dot(q, F)); break; } }
    // A body that lies flat (a fish) wears it below: there it sits on its band, not further back where the belly is lowest.
    if (front[1] < -.75) return add(surface(.36, 0), front, .02 * W);
    return add(p, F, ahead(p));
  };
  // The band a tie hangs on: round the neck and down to the knot in front. Under a collar it is not seen, so there is none.
  const size0 = size, band = (mesh, knot, thick, colour) => { if (M.clothed) return; const l = loop(.36, .02 * size0), drop = sub(knot, l[0]); tube(mesh, l.map((p, i) => { const w = Math.max(0, Math.cos(i / 48 * TAU)) ** 2; return M.clear(add(p, UP, drop[1] * w), .02 * size0); }), thick, colour, { up: d, sides: 8 }); };
  return M.neck = { band, up: d, front, side, size, girth, outward, surface, loop, hang, shown, chest };
}
// Whoever has no hands carries a thing in its trunk, if it has one that long, or in its mouth, as a dog does: the front of the jaw, below the middle of the face.
function mouth(M) {
  const nose = M.body.bones.map((b, i) => /^nose\d/.test(b.name) ? i : -1).filter(i => i >= 0);
  if (nose.length > 2) { const bone = nose[nose.length - 1]; let tip = null; for (let i = 0; i < M.body.count; i++) if (M.dom[i] === bone) { const q = M.at(i); if (!tip || dot(q, M.F) > dot(tip, M.F)) tip = q; } if (tip) return { at: [M.c[0], tip[1], tip[2]], bone, out: M.X, away: M.F, wide: 0, size: .95 * M.body.height }; }
  let far = -1e9, low = 1e9, top = -1e9; for (const i of M.skull) { const q = M.at(i); low = Math.min(low, q[1]); top = Math.max(top, q[1]); } if (top < low) return null;
  // Where the lips are known it lies between them, under the nose; else at the front of the lower half of the face.
  const G = M.body.regions; let lips = null; if (G) for (const i of M.skull) { const q = M.at(i); if (G[i * 24 + REGION.lip] > .5 && Math.abs(q[0] - M.c[0]) < .22 * M.W && (!lips || dot(q, M.F) > dot(lips, M.F))) lips = q; }
  let tip = lips; if (!tip) for (const i of M.skull) { const q = M.at(i), f = dot(q, M.F); if (q[1] < low + .5 * (top - low) && Math.abs(q[0] - M.c[0]) < .5 * M.W && f > far) { far = f; tip = q; } } if (!tip) return null;
  return { at: [M.c[0], tip[1], tip[2] - .10 * M.W], bone: M.head, out: M.X, away: M.F, wide: 0, size: M.near ? Math.max(.72 * M.body.height, Math.min(1.1 * M.body.height, 4.2 * M.W)) : Math.max(.45 * M.body.height, Math.min(M.body.height, 2.6 * M.W)) };
}
// The hand that holds things: its place, the way away from the body, and the bone it moves with.
function hand(M, prefer) {
  const arms = M.body.arms || [], near = q => { const b = M.body.bones[q.bones[q.bones.length - 1]].head; return dot(sub(b, M.body.bones[0].head), M.F) > .06 * M.body.height; }; if (M.near && prefer < 0 && !M.body.fists && arms.length > 1 && !arms.some(near)) prefer = 1;          // arms that hang beside a broad belly (a penguin): the thing is on the side that is seen first
  const a = arms.find(q => !q.soft && q.side === prefer) || arms.find(q => q.side === prefer) || arms[0];
  if (!a && M.body.scheme === 'ring') {          // of arms in a ring the front one on that side holds it, close to the body
    const front = (M.body.legs || []).filter(q => q.soft && q.front && q.side === prefer).sort((p, q) => q.at - p.at)[0]; if (front) { const bone = front.bones[Math.floor(front.bones.length * .55)], b = M.body.bones[bone], out = unit([b.head[0] - M.body.bones[0].head[0], 0, b.head[2] - M.body.bones[0].head[2]]); let rest = -1e9; for (let i = 0; i < M.body.count; i++) if (M.dom[i] === bone) rest = Math.max(rest, M.at(i)[1]); if (rest > -1e9) return { at: [b.head[0], rest, b.head[2]], rest, bone, out, away: UP, wide: 0, size: .8 * M.body.height }; }
  }
  if (!a) {          // eyes larger than the face hide a mouth: what it holds comes out in front of them
    const h = mouth(M); if (h) for (const e of M.eyes) { const v = sub(h.at, e.at), R = e.r * 1.15, d = dot(v, M.F), room = d * d - dot(v, v) + R * R; if (room > 0 && Math.sqrt(room) > d) h.at = add(h.at, M.F, Math.sqrt(room) - d); }
    return h;
  }
  const bone = a.bones[a.bones.length - 1], b = M.body.bones[bone], g = M.body.grips?.[bone]; if (g) return { at: g.at, fist: g, bone, out: mul(M.X, Math.sign(dot(sub(g.at, M.body.bones[0].head), M.X)) || prefer), wide: 0, size: M.body.height };          // closed round it (grip.js)
  let c = [0, 0, 0], n = 0; for (let i = 0; i < M.body.count; i++) if (M.dom[i] === bone) { c = add(c, M.at(i)); n++; }
  c = n > 8 ? mul(c, 1 / n) : mix(b.head, b.tail, .5); let wide = 0; for (let i = 0; i < M.body.count; i += 3) if (M.dom[i] === bone) wide = Math.max(wide, Math.abs(dot(sub(M.at(i), c), M.X)));
  const out = mul(M.X, Math.sign(dot(sub(c, M.body.bones[0].head), M.X)) || prefer);
  return { at: c, bone, out, wide: Math.max(wide, .012 * M.body.height), size: M.body.height };
}

// list: [{ shape, color, trim }]. others: the parts grown on the body, to stay outside of. make(): an empty mesh.
export function wearables(body, list, others, make, near = false) {
  const M = measure(body, others.filter(Boolean)), out = []; M.near = near; M.glasses = (list || []).some(i => /_glasses|monocle/.test(i.shape));          // a body without a head leaves gaps in the list
  for (const item of [...(list || [])].sort((a, b) => (a.at === 'hand') - (b.at === 'hand'))) {          // what is held comes last: an umbrella opens above the hat
    const build = SHAPES[item.shape]; if (!build) continue; M.held = item.at === 'hand'; M.dim = item.dim; M.lies = item.lies; M.much = item.much || 1;
    for (const q of build(M, item.color || INK, item.trim || GOLD, make)) {
      if (!q.mesh.count) continue;
      const bone = q.joint ?? M.head, e = q.mesh.done(`worn_${item.shape}${q.name ? '_' + q.name : ''}`, bone, q.gloss || 0, !!q.two);
      if (q.bind) { const n = e.pos.length / 3, whole = q.bind === 'one' ? M.under(q.at || [0, 1, 2].map(k => { let v = 0; for (let i = 0; i < n; i++) v += e.pos[i * 3 + k] / n; return v; })) : null; let one = null; for (let i = 0; i < n; i++) { one = whole || M.under([e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]]) || one; if (one) for (let k = 0; k < 4; k++) { e.joints[i * 4 + k] = one[0][one[2] + k]; e.weights[i * 4 + k] = one[1][one[2] + k]; } } }
      if (item.at === 'head') for (let i = 1; i < e.pos.length; i += 3) M.crest = Math.max(M.crest ?? -1e9, e.pos[i]);
      out.push({ ...e, own: true, part: q.part === 'arms' && !(body.arms || []).length ? 'muzzle' : q.part || 'head', ...(q.mat ? { mat: q.mat } : {}) });
    }
  }
  return out;
}
Object.assign(SHAPES, gear({ add, sub, mul, dot, cross, unit, len, mix, clamp, pct, each, line, curve, frame, ring, lathe, ball, tube, seat, neckline, hand, smoothed, pour, dark, pale, cut, lay, hems, UP, TAU, INK, STEEL }));
export const shapes = Object.keys(SHAPES);
