// Paints a machine and lights it: every material has a colour, a roughness, a share of metal and a coat of lacquer. The result has the same form as
// a baked creature (skin/bake.js), so Light, Medium, High, the shadow, the movement and the download all take it.
import { Shade, lit, mood } from '../skin/light.js';
import { Mesh } from '../skin/extras.js';
import { KIND, PLAIN } from '../skin/matter.js';
import { pn } from '../skin/noise.js';
import { wearables } from '../skin/wear.js';
import { lights, paint } from './lights.js';
import { sizeDrive } from './ride.js';
import { PLACES } from './more.js';
import { ACCENT, GROUND, JOINT, LAMP, MARK, PLATE, RELIEF, RUBBER, SHELL, robot } from './robot.js';
// colour (linear), roughness, metal, lacquer, how much the paint has worn off along the edges
const DARK = [.016, .017, .020], LIGHT = [.86, .84, .78], STUFF = [
  [[.640, .548, .400], .36, 0, .70, 1], [[.760, .088, .010], .32, 0, .75, 1], [[.030, .032, .037], .46, .25, .15, .45], [[.012, .012, .013], .78, 0, 0, 0], [[.52, .52, .53], .27, 1, 0, 0],
  [[.80, .74, .60], .42, 0, .6, 0], [[.012, .012, .014], .5, 0, 0, 0], [[.70, .035, .012], .35, 0, .4, 0], [[.95, .60, .20], .25, 0, .8, 0],
  [DARK, .42, 0, .3, 0], [LIGHT, .42, 0, .3, 0], [DARK, .42, 0, .3, 0], [LIGHT, .36, 0, .5, 0], [[.30, .60, .86], .14, 0, .9, 0], [[.86, .83, .76], .92, 0, 0, 0]];
const KEYS = ['shell', 'accent', 'joint', 'rubber', 'metal', 'dial', 'ink', 'warning', 'lamp', 'plate', 'mark', 'ground', 'relief', 'water', 'wool'], CELL = 8, CLEAR = 2.6, RUST = [.115, .040, .015], box_ = 1e9;
// A part with a colour of its own (phenotype.plate.parts): which of its materials take it.
const PARTS = { head: [0, SHELL], ears: [3, ACCENT, JOINT], neck: [4, JOINT, RUBBER], body: [5, SHELL], legs: [6, SHELL], feet: [7, SHELL, ACCENT], tail: [8, SHELL, ACCENT], horns: [11, SHELL, ACCENT], arms: [12, SHELL], back: [14, SHELL, ACCENT] };
const srgb = v => Math.round(255 * Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));

// Bare metal shows only what it mirrors, so it is brighter than paint of the same name. Every paint this machine needs: the nine materials in their finish, and after them the parts that have a colour of their own.
export function paints(P) {
  const F = P.finish || {}, bright = (c, finish) => finish?.[1] > .5 ? c.map(v => Math.min(.94, v * 1.55)) : c, list = STUFF.map((s, i) => [bright(P[KEYS[i]] || (i === LAMP && P.glow) || s[0], F[KEYS[i]]), ...(F[KEYS[i]] || s.slice(1))]), own = new Map();
  // What has to be read stands out: a plate against the body it is on, its letters against the plate, a sign against its ground. The second colour is taken where it is different enough.
  const far = (a, c) => { const [x, y] = [a, c].map(v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2] + .05).sort((p, q) => q - p); return x / y; }, best = c => far(c, DARK) > far(c, LIGHT) ? DARK : LIGHT, body = bright(P.parts?.body || list[SHELL][0], null), second = P.accent || STUFF[ACCENT][0], skull = P.parts?.head || list[SHELL][0];
  list[PLATE][0] = far(second, body) > CLEAR ? second : best(body); list[MARK][0] = best(list[PLATE][0]); list[RELIEF][0] = second; list[GROUND][0] = far(second, skull) > CLEAR ? skull : best(second);
  for (const [name, colour] of Object.entries(P.parts || {})) for (const m of PARTS[name]?.slice(1) || []) own.set(`${PARTS[name][0]}:${m}`, list.push([bright(colour, F[KEYS[m]]), ...list[m].slice(1)]) - 1);
  return { list, of: (part, mat) => own.get(`${part}:${mat}`) ?? mat };
}

const none = list => Object.fromEntries(list.map(k => [k, 0]));
export function machine(ph, { detail = 1 } = {}) {
  const phones = (ph.worn || []).some(w => /^head(phones|set)$/.test(w.shape)), on = new Set((ph.worn || []).filter(w => !/^head(phones|set)$/.test(w.shape)).map(w => w.at)), body = robot({ ...ph.plan, machine: { ...ph.plan.machine, ...(on.has('head') ? { ...none(PLACES.head), sign: null } : {}), ...(phones ? { phones: 0, flag: 0, round_ears: 0, sails: 0, floppy: 0, bolts: 0 } : {}), ...(on.has('back') ? { ...none(PLACES.back), loaded: 1 } : {}), ...(on.has('neck') ? { wool: 0 } : {}) } }, detail), P = ph.plate || {}, { list: stuff, of } = paints(P), wear = P.wear ?? .5, rust = P.rust || 0, b = body.solid, n = b.count, pos = Float32Array.from(b.pos), normal = Float32Array.from(b.normal), tri = Uint32Array.from(b.tri), k = body.unit;
  sizeDrive(body.gear.ride, k);
  const lo = [box_, box_, box_], hi = [-box_, -box_, -box_], one = (bone, m) => { const J = new Uint16Array(m * 4), W = new Float32Array(m * 4); for (let i = 0; i < m; i++) { J[i * 4] = bone[i]; W[i * 4] = 1; } return { joints: J, weights: W }; }, bones = one(b.bone, n);
  // What it wears or holds is made by the same tailor as for everybody else (skin/wear.js). For the tailor its eyes are the two places on the glass where the lights are.
  const w = body.gear.window, look = [-1, 1].map(s => ({ at: [(w.at[0] + s * w.W * .45 * w.size) * k, (w.at[1] + .02 * w.size) * k, (w.at[2] + .118 * w.size) * k], r: .030 * w.size * k, bone: body.gear.head, dir: [0, 0, 1] }));
  // Its head is much wider than its neck: what goes round the neck or on the back is cut for the neck and the chest, and a hat is one of an ordinary size.
  const twice = new Set(body.bones.filter(b => b.name.endsWith('.up')).map(b => b.name.slice(0, -3))), frame = twice.size ? body.bones.map(b => ({ ...b, name: twice.has(b.name) ? `under.${b.name}` : b.name.replace(/\.up$/, '') })) : body.bones;          // on the body of an animal the clothes belong to the part that stands up
  const tailor = (ats, more) => { const list = (ph.worn || []).filter(w => ats.includes(w.at)); return list.length ? wearables({ pos, normal, count: n, tri, ...bones, bones: frame, height: body.height, unit: k, roof: box_, eyes: look, legs: body.legs, arms: body.arms.map(a => ({ ...a, bones: a.bones.slice(0, 3) })), ...more }, list, [], () => new Mesh(), true) : []; }, slim = .062 * (ph.plan.machine?.body || 1) * k;
  const worn = [...tailor(['head'], { perch: .115 * k, roof: (w.at[1] + (w.T + .04) * w.size) * k }), ...tailor(['eyes', 'lip'], {}), ...tailor(['neck'], { wide: slim }), ...tailor(['back', 'waist'], { wide: slim * 1.5 }), ...tailor(['hand'], {})];
  for (const p of [pos, ...worn.map(e => e.pos)]) for (let i = 0; i < p.length; i++) { const q = i % 3; lo[q] = Math.min(lo[q], p[i]); hi[q] = Math.max(hi[q], p[i]); }
  const box = { min: lo, max: hi }, M = mood(ph.scene, ph.habitat), shade = new Shade([{ pos, tri }, ...worn.filter(e => e.pos.length)], box, 256), light = (p, q, two) => { const L = new Float32Array(p.length), o = [0, 0, 0]; for (let i = 0; i < p.length; i += 3) { lit(L, i, M, shade, p[i], p[i + 1], p[i + 2], q[i], q[i + 1], q[i + 2], 1); if (two) { lit(o, 0, M, shade, p[i], p[i + 1], p[i + 2], -q[i], -q[i + 1], -q[i + 2], 1); for (let j = 0; j < 3; j++) L[i + j] = Math.max(L[i + j], .5 * (L[i + j] + o[j])); } } return L; };
  // The paints lie side by side in one small picture. Where there is rust each has a row of its own, which goes over into rust from left to right.
  const SIDE = rust ? 256 : 64, ROW = rust ? 1 : SIDE / CELL, color = new Float32Array(n * 3), hull = new Float32Array(n * 4), uv = new Float32Array(n * 2), gloss = new Float32Array(n), glow = light(pos, normal);
  for (let i = 0; i < n; i++) {
    const m = of(b.part[i], b.mat[i]), s = stuff[m]; color.set(s[0], i * 3); hull.set([s[1], s[2], s[3], b.mat[i] === LAMP ? 2 : Math.min(1, b.edge[i] * s[4] * wear * 2)], i * 4); uv[i * 2] = (m % ROW + .5) * CELL / SIDE; uv[i * 2 + 1] = (Math.floor(m / ROW) + .5) * CELL / SIDE; gloss[i] = s[2] > .5 ? .9 : s[3] * .8;
    if (b.mat[i] === LAMP) for (let j = 0; j < 3; j++) glow[i * 3 + j] = Math.max(glow[i * 3 + j], 1.6);          // a lamp is bright on its dark side, too
    if (rust && (b.mat[i] === SHELL || b.mat[i] === ACCENT)) { const x = pos[i * 3] / k, y = pos[i * 3 + 1] / k, z = pos[i * 3 + 2] / k, r = Math.min(1, Math.max(0, (pn(x * 9, y * 9, z * 9) * .6 + pn(x * 31, y * 31, z * 31) * .4 - .62 + .27 * rust) * 6)) * rust; uv[i * 2] = (.5 * CELL + r * (SIDE - CELL)) / SIDE; gloss[i] *= 1 - r; }
  }
  const map = new Uint8ClampedArray(SIDE * SIDE * 4), kind = new Uint8Array(SIDE * SIDE).fill(PLAIN), hard = new Uint8Array(SIDE * SIDE * 4), lamps = new Uint8Array(SIDE * SIDE * 4); for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const q = Math.floor(y / CELL) * ROW + (rust ? 0 : Math.floor(x / CELL)), [c, rough, metal] = stuff[q] || stuff[0], r = rust ? Math.min(1, Math.max(0, (x - CELL) / (SIDE - 2 * CELL))) : 0, i = y * SIDE + x, m = metal * (1 - r); map.set([...c.map((v, j) => srgb(v + (RUST[j] - v) * r)), 255], i * 4); hard.set([255, Math.round((rough + (.92 - rough) * r) * 255), Math.round(m * 255), 255], i * 4); lamps.set(q === LAMP ? [...c.map(srgb), 255] : [0, 0, 0, 255], i * 4); if (m > .5) kind[i] = KIND.metal << 4;
  }
  const g = body.glass, gp = Float32Array.from(g.pos), gn = Float32Array.from(g.normal), glass = { name: 'screen', part: 'eyes', own: true, pos: gp, normal: gn, uv: Float32Array.from(g.uv), tri: Uint32Array.from(g.tri), ...one(g.bone, g.count), color: new Float32Array(gp.length).fill(.006), light: light(gp, gn), gloss: .85, mat: 0, twoSided: false };
  const lamp = b.mat.map((m, i) => m === LAMP ? i : -1).filter(i => i >= 0), form = ph.plan.machine?.eyes || {}; for (const e of worn) e.light = light(e.pos, e.normal, e.twoSided);
  const eyes = paint(lights(w, k, body.gear.head, form), ph.plan.machine?.face || 'neutral', { colour: P.glow || null });          // it looks like itself before it moves, too
  return { height: body.height, unit: body.unit, box, bones: body.bones, eyes: [], eye: ph.eye, used: [], scene: ph.scene, sockets: {}, skin: { pos, normal, uv, tri, light: glow, ...bones, part: Uint8Array.from(b.part), gloss: 1, glossAt: gloss, clear: null, color, hull }, map: { size: SIDE, color: map, kind, hard, lamps }, hair: null, hairMap: null, glow: null, extras: [glass, eyes, ...worn], ids: body.ids,
    rig: { legs: body.legs, arms: body.arms, chains: body.tail && !body.sting ? [{ kind: 'tail', bones: body.tail }] : [], upper: body.upper, sting: body.sting, gear: { ...body.gear, skull: { at: [w.at[0] * k, (w.at[1] + (w.T - w.L) / 2 * w.size + body.above / 2) * k, w.at[2] * k], half: [(w.W + .035) * w.size + body.aside, ((w.T + w.L) / 2 + .034) * w.size + body.above / 2, .130 * w.size].map(v => v * k) }, names: Object.fromEntries(['L', 'R'].flatMap(s => [['femur', 'femur#0'], ['tibia', 'tibia#0'], ['foot', 'metatarsus#0'], ['toes', 'hindpaw#0']].map(([a, b]) => [`${a}.${s}`, `${b}.${s}`]))), lamp: lamp.length ? [lamp[0], lamp.length] : null } }, machine: { glow: P.glow || null, face: ph.plan.machine?.face || null, form, rust, ratio: 2 * w.W / (w.T + w.L) }, stats: {} };
}
