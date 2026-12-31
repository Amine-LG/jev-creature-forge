// What makes one machine different from the next one at a glance: its name, its sign, what stands on its head and at its sides, what it carries on its back, its tail.
// Every function gets the workshop of robot.js (the bench, the measures of this body, its bones) and puts its pieces there. Sizes come from the library; no option is known by name.
import { TAU, add, arch, ball, band, cutout, hose, mix, rounded, soft, sub, swept, turned, unit } from './solids.js';
import { written } from './letters.js';
import { RUNS, behinds } from './more.js';
const HEAD = 0, EARS = 3, BODY = 5, TAIL = 8, HORNS = 11, BACK = 14, Y = [0, 1, 0];

// --- signs ---------------------------------------------------------------------------------------------------------------------
// A sign fits into a circle of one: { lines: [[x, y, ...]], fills: [[x, y, ...]], star: { points, waist, hollow }, turn: how often it is repeated round the middle, uneven: how much its rays differ, wide: the width of a line, smooth }.
const pairs = l => Array.from({ length: l.length >> 1 }, (_, i) => [l[i * 2], l[i * 2 + 1]]);
export function starred({ points = 4, waist = .3, hollow = 1.8 }) { const out = [], m = hollow === 1 ? 1 : 7; for (let i = 0; i < points; i++) for (let j = -m; j < m; j++) { const a = (i + j / m / 2) / points * TAU, r = waist + (1 - waist) * (1 - Math.abs(j / m)) ** hollow; out.push([Math.sin(a) * r, Math.cos(a) * r]); } return out.reverse(); }
export function figure(sign, o = {}) {
  const out = [], n = sign.turn || 1, wide = sign.wide || .16; for (let i = 0; i < n; i++) {
    const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), far = 1 - (sign.uneven || 0) * [0, .8, .25, 1, .1, .6, .35][i % 7], put = l => { const p = pairs(l).map(([x, y]) => [x * far, y * far]).map(([x, y]) => [x * c + y * s, y * c - x * s]); return sign.smooth ? soft(p) : p; };
    for (const l of sign.lines || []) out.push(band(put(l), wide, o)); for (const l of sign.fills || []) out.push(cutout(put(l), o));
  } if (sign.star) out.push(cutout(starred(sign.star), o)); return out;
}
// The sign on its forehead: a raised badge, half before the frame of the window and half above it.
export function badge(w) {
  const { o, b, at, q0, head, hs, S, fine, M } = w, r = .050 * Math.max(1, .84 / hs), D = { at: at(0, .600 + q0.top + r * .28, .112), z: [0, .10, 1], bone: head, part: HEAD, size: hs };
  b.put(turned(rounded([[0, -.012], [r * .92, -.012, .003], [r, -.006, .003], [r, .014, .004], [r * .93, .017, .002], [r * .90, .0135, .001], [0, .0135]], fine), { sides: S(72) }), { ...D, mat: M.GROUND }); for (const f of figure(o.sign, { low: .010 / r, high: .0195 / r, cut: .030 })) b.put(f, { ...D, size: r * .80 * hs, mat: M.RELIEF });
}

// --- its name -----------------------------------------------------------------------------------------------------------------
// A plate as big as the chest allows, on the chest and on the back. When something hides its back the name goes on the back of its head, or along its rocket. A plate is a little
// flatter than the body under it, so no letter at its edge is seen from the side.
function letters(w, text, D, height, low, drop) {          // drop: how far the ground falls away at x, y
  for (const line of text.strokes) { const long = []; line.forEach((p, i) => { if (!i) { long.push(p); return; } const a = line[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / .012)); for (let k = 1; k <= n; k++) long.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); }); const f = band(long, text.thick, { low, high: low + .0045, cut: .0007, within: [-height / 2, height / 2] }); w.b.put({ P: f.P.map(([x, y, z]) => [x, y, z - drop(x, y)]), I: f.I }, { ...D, mat: w.M.MARK }); }
}
export function nameplate(w) {
  const { o, b, up, K, chest, head, at, q0, hs, S, fine, M } = w, busy = ['key', 'jets', 'rocket', 'cape', 'shell', 'quills', 'tanks', 'panels', 'bat', 'gauze'].some(k => o[k]) || w.tailed, H = .066 * o.body, tall = H * .80, depth = (x, wide, deep, n) => deep * Math.max(0, 1 - Math.abs(x / wide) ** n) ** (1 / n);
  const plate = (W, spot, z, bone, part, bow) => {
    const text = written(o.name, W * 1.84, tall); if (!text) return; const half = Math.min(W, text.wide / 2 + .010), n = S(120), D = { at: spot, z, y: Y, bone, part }, drop = x => bow * x * x, f = swept(arch({ wide: half, top: H / 2, n: 9 }), rounded([[-.030, .003], [.0060, 0, .0025], [.0060, .0030, .0008], [.0045, .0042]], fine), { sides: n, last: false, warp: ([x, y, q]) => [x, y, q - drop(x)] }), o_ = f.P.length - 1 - n;
    for (let i = 0; i < n / 2; i++) { const a = o_ + i, c = o_ + i + 1, d = o_ + n - i - 1, e = o_ + (n - i) % n; f.I.push(a, c, d, a, d, e); } b.put(f, { ...D, mat: M.PLATE }); letters(w, text, D, tall, .0035, drop);
  }, W = Math.max(.074, K.wide * .92), bowed = (wide, deep, n, at_) => (deep - depth(at_, wide, deep, n)) / (at_ * at_) * .55, y = up(.383);
  plate(W, [0, y, K.top + .0025], [0, 0, 1], chest, BODY, bowed(K.wide, K.top, K.n, W * .8));
  if (o.rocket) { const { R, low, L, back } = w.rocket, h = R * 1.5, text = written(o.name, L * .34, h * .84), D = { at: [0, low + L * .46, back], z: [0, 0, -1], y: [1, 0, 0], bone: chest, part: BACK }; if (text) { b.put(turned(rounded([[R * .98, L * .30], [R * 1.035, L * .30, .002], [R * 1.035, L * .62, .002], [R * .98, L * .62]], fine), { sides: S(72), first: false, last: false }), { at: [0, low, back], z: Y, bone: chest, part: BACK, mat: M.PLATE }); letters(w, text, D, h * .84, R * 1.035 - .002, (x, y) => R * 1.035 - Math.sqrt(Math.max(0, (R * 1.035) ** 2 - y * y))); } }
  else if (busy) plate(q0.wide * .60 * hs, at(0, .604, -.1335), [0, 0, -1], head, HEAD, 1.15 / hs); else plate(W, [0, y, -K.low - .0025], [0, 0, -1], chest, BACK, bowed(K.wide, K.low, K.n, W * .8));
}

// --- on its head ----------------------------------------------------------------------------------------------------------------
// Each gives back how far it stands above the roof, so that no hand goes through it.
export function crowns(w) {
  const { o, b, at, q0, head, hs, S, fine, M, bone, gear } = w, top = .600 + q0.top, on = { bone: head, part: HORNS }; let high = 0; const stand = (q, h) => { high = Math.max(high, h * q); return { at: at(0, top, -.012), z: Y, ...on, size: hs * q }; };
  if (o.nose) {          // the tip of a rocket
    const D = stand(o.nose, .190), R = .088; b.put(turned(rounded([[R * .9, -.085], [R, -.060], [R, .012, .01], [R * .985, .040, .02], [R * .84, .085, .05], [R * .56, .130, .06], [R * .36, .152]], fine), { sides: S(72), first: false, last: false }), { ...D, mat: M.SHELL }); b.put(turned(rounded([[R * .40, .148], [R * .385, .150, .001], [R * .20, .173, .02], [.004, .190, .004], [0, .190]], fine), { sides: S(48), first: true }), { ...D, mat: M.ACCENT }); b.put(turned(rounded([[R * .98, .014], [R * 1.045, .014, .003], [R * 1.035, .032, .003], [R * .95, .032]], fine), { sides: S(72), first: false, last: false }), { ...D, mat: M.ACCENT });
  }
  if (o.burst) {          // a great sun that stands up behind its forehead
    const D = stand(o.burst, .200), r = .150; for (const f of figure({ lines: [[0, 0, 0, 1]], turn: 14, uneven: .28, wide: .20 }, { low: -.075, high: .075, cut: .030 })) { twin(f); b.put(f, { ...D, at: add(D.at, [0, .056 * D.size, 0]), z: [0, 0, 1], size: r * D.size, mat: M.ACCENT }); } const C = { ...D, at: add(D.at, [0, .056 * D.size, 0]), z: [0, 0, 1] }; b.put(turned(rounded([[0, -.017], [.042, -.017, .007], [.042, .017, .007], [0, .017]], fine), { sides: S(48) }), { ...C, mat: M.ACCENT });
  }
  if (o.star) {          // one star that floats on a stalk and comes late, like the wire (gears.js)
    const D = stand(o.star, .02), L = .066 * D.size, foot = add(D.at, [0, -.004 * D.size, 0]), pts = [0, 1, 2, 3].map(i => add(foot, [0, i / 3 * L, 0])), ids = []; for (let i = 0; i < 3; i++) ids.push(bone(`antenna.${i}`, i ? ids[i - 1] : head, pts[i], i < 2 ? pts[i + 1] : add(pts[3], [0, .1 * D.size, 0]))); gear.antenna = ids;
    b.put(turned(rounded([[.026, -.016], [.026, .005, .003], [.014, .009, .003], [.010, .016, .003], [0, .016]], fine), { sides: S(32) }), { ...D, at: foot, mat: M.JOINT }); ids.forEach((id, i) => b.put(hose([0, .5, 1.05].map(t => mix(pts[i], pts[i + 1], t)), .0052 * D.size, { sides: S(14) }), { bone: id, part: HORNS, mat: M.STEEL }));
    const C = { at: add(pts[3], [0, .088 * D.size, 0]), bone: ids[2], part: HORNS, mat: M.ACCENT }, f = cutout(starred({ points: 4, waist: .27, hollow: 1.9 }), { low: 0, high: .20, cut: .16 }), g = { P: f.P.map(([x, y, z]) => [x, y, Math.max(0, z) * (1 - .55 * Math.hypot(x, y))]), I: f.I }; for (const s of [1, -1]) b.put(g, { ...C, z: [0, 0, s], size: .108 * D.size });
  }
  if (o.tall_ears) for (const s of [1, -1]) {          // two long upright ears, a little hollow in front
    const D = stand(o.tall_ears, .185), x = q0.wide * .50, foot = at(s * x, .600 + q0.top * (1 - .50 ** q0.n) ** (1 / q0.n) - .020, -.030), z = unit([s * .13, 1, -.05]), id = bone(`ear.${s > 0 ? 'L' : 'R'}`, head, foot, add(foot, z, .2 * D.size)), E = { at: foot, z, y: [0, 0, 1], bone: id, part: HORNS, size: D.size }, leaf = (wide, deep, long, from) => swept(arch({ wide, top: deep, low: deep * .8, n: 2.2 }), rounded([[from, wide * .30], [long * .30, wide * .05, .05], [long * .58, .001, .06], [long * .86, wide * .52, .03], [long, wide * .93, .006]], fine), { sides: S(40), warp: ([a, c, q]) => [a, c - 2.2 * (q - .05) ** 2 * (q > .05 ? 1 : 0), q] });
    b.put(leaf(.037, .0165, .205, 0), { ...E, mat: M.SHELL }); b.put(leaf(.021, .0085, .155, .035), { ...E, at: add(foot, [0, 0, .0125 * D.size]), mat: M.ACCENT });
  }
  if (o.spout) {          // a jet of water that falls back on all sides
    const D = stand(o.spout, .115); b.put(turned(rounded([[.040, -.020], [.040, .006, .004], [.026, .012, .003], [.022, .026, .003], [.014, .026, .002], [.013, .018]], fine), { sides: S(44) }), { ...D, mat: M.STEEL }); const p = (a, r, y) => add(D.at, [Math.sin(a) * r, y, Math.cos(a) * r], D.size); b.put(hose([p(0, 0, .015), p(0, 0, .045), p(0, 0, .075), p(0, 0, .100)], t => (.0125 + .004 * t) * D.size, { sides: S(20) }), { ...on, mat: M.WATER });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, far = .078 + .012 * (i % 2), arc = [[.004, .092], [.020, .120], [.045, .127], [.066, .108], [far, .070], [far + .004, .046]].map(([r, y]) => p(a, r, y)), line = soft(arc, 4); b.put(hose(line, t => (.0125 - .0045 * t) * D.size, { sides: S(14) }), { ...on, mat: M.WATER }); b.put(ball(.0125 * D.size, S(20), [1, 1.25, 1]), { at: p(a, far + .004, .044), ...on, mat: M.WATER }); }
  }
  if (o.chimney) {          // a chimney like a tall hat
    const D = stand(o.chimney, .150); b.put(turned(rounded([[.086, -.095], [.096, -.030, .01], [.104, -.006, .004], [.101, .006, .004], [.072, .010, .006], [.066, .020, .01], [.068, .124, .004], [.078, .130, .004], [.080, .150, .005], [.068, .152, .003], [.062, .134], [0, .130]], fine), { sides: S(72) }), { ...D, mat: M.SHELL }); b.put(turned(rounded([[.064, .022], [.0705, .022, .002], [.0712, .048, .002], [.064, .048]], fine), { sides: S(72), first: false, last: false }), { ...D, mat: M.ACCENT }); b.put(turned([[.0630, .1345], [0, .1355]], { sides: S(48), first: false }), { ...D, mat: M.INK });
  }
  return high;
}
// A ray that is seen from behind as well: its lower rim is closed.
function twin(f) { const n = Math.floor(f.P.length / 6); for (let i = 0; i + 1 < n; i++) { const a = i * 6, d = a + 6; f.I.push(a, d, a + 5, a + 5, d, d + 5); } }

// --- at the sides of its head -------------------------------------------------------------------------------------------------------
export function sideways(w) {
  const { o, b, at, q0, head, hs, S, fine, M } = w, on = { bone: head, part: EARS };
  if (o.horned) for (const s of [1, -1]) {          // two short bent horns
    const q = o.horned, x = q0.wide * .74, y = .600 + q0.top * (1 - .74 ** q0.n) ** (1 / q0.n), p = [[-.018, -.030], [.012, .004], [.038, .024], [.055, .052], [.056, .086], [.044, .112]].map(([a, c]) => at(s * (x + a * q), y + c * q, -.018)), line = soft(p, 4), foot = p[1], z = sub(p[2], p[0]);
    b.put(hose(line, t => .0245 * (1 - t ** 1.5 * .93) * hs * q, { sides: S(28) }), { ...on, mat: M.ACCENT }); b.put(turned(rounded([[.020, -.016], [.031, -.014, .004], [.031, .004, .004], [.022, .006]], fine), { sides: S(36), first: false, last: false }), { ...on, at: add(foot, unit(z), -.006 * hs), z, size: hs * q, mat: M.JOINT });
  }
  if (o.fins) for (const s of [1, -1]) {          // two fins that point outwards and back
    const q = o.fins, f = cutout(soft([[-.050, -.022], [.046, -.022], [.048, .020], [.020, .056], [-.048, .098], [-.066, .092], [-.052, .040], [-.050, -.022]], 4), { low: -.0085, high: .0085, cut: .0035, both: true }); b.put(f, { ...on, at: at(q0.wide - .010, .606, -.030), z: unit([-.38, 0, 1]), y: unit([1, 0, .38]), size: hs * q, mirror: s < 0, mat: M.ACCENT });
  }
}

// --- on its back --------------------------------------------------------------------------------------------------------------------
export function burdens(w) {
  const { o, b, up, K, behind, chest, spine, pelvis, neckAt, HX, hs, q0, S, fine, M, tailed } = w, on = { bone: chest, part: BACK };
  if (o.rocket) {          // one rocket, as tall as the machine itself, on two brackets
    const q = o.rocket, R = .056 * q, back = -Math.max(.150 * hs, .086 + behind) - R - .026, top = HX(.600 + q0.top) + .070 * q, low = up(tailed ? .335 : .290), L = top - low, D = { ...on, at: [0, low, back], z: Y }; w.rocket = { R, low, L, back };
    b.put(turned(rounded([[R * .62, 0], [R * .80, 0, .003], [R, L * .16, .10], [R, L * .66, .16], [R * .74, L * .85, .08], [R * .50, L * .925]], fine), { sides: S(64) }), { ...D, mat: M.SHELL }); b.put(turned(rounded([[R * .56, L * .915], [R * .53, L * .918, .001], [R * .26, L * .972, .03], [.004, L, .004], [0, L]], fine), { sides: S(48) }), { ...D, mat: M.ACCENT }); for (const y of [.30, .62]) b.put(turned(rounded([[R * .97, L * y - .009], [R * 1.045, L * y - .009, .002], [R * 1.045, L * y + .009, .002], [R * .97, L * y + .009]], fine), { sides: S(64), first: false, last: false }), { ...D, mat: M.ACCENT });
    b.put(turned(rounded([[R * .45, .012], [R * .42, -.004, .004], [R * .74, -.034, .002], [R * .68, -.034, .001], [R * .36, -.006], [0, -.004]].reverse(), fine), { sides: S(48) }), { ...D, z: Y, mat: M.STEEL });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI, X = [Math.sin(a), 0, Math.cos(a)], f = cutout(soft([[R * .5, L * .30], [R * .5, L * .02], [R * 1.75, -.030], [R * 2.15, -.024], [R * 2.05, L * .10], [R * 1.35, L * .20], [R * .5, L * .30]], 4), { low: -.006, high: .006, cut: .002, both: true }); b.put({ P: f.P.map(([x, y, z]) => [D.at[0] + X[0] * x + X[2] * z, D.at[1] + y, D.at[2] + X[2] * x - X[0] * z]), I: f.I }, { ...on, flip: true, mat: M.ACCENT }); }
    for (const y of [up(.372), up(.412)]) b.put(swept(arch({ wide: .034, top: .009, n: 5 }), rounded([[.040 + behind, .002], [-back - R * .80, .002]], fine), { sides: S(40) }), { ...on, at: [0, y, 0], z: [0, 0, -1], mat: M.JOINT });
  }
  if (o.cape) {          // rows of thin plates that lie over one another like the tiles of a roof, down to the hips
    const rows = [[.424, 3, chest, .012], [.391, 4, chest, .019], [.355, 5, chest, .027], [.318, 4, spine, .035], [.280, 5, pelvis, .043]].slice(0, tailed ? 4 : 5); rows.forEach(([y, n, bone_, out], j) => { const half = (.060 + .0075 * j) * Math.max(.85, K.wide / .098); for (let i = 0; i < n; i++) { const x = n > 1 ? (i / (n - 1) * 2 - 1) * half : 0, wide = half / n * 1.42, bend = .30 * (x / half) ** 2 * .12, z = -(K.low + out) * (1 - bend) + .016 * (i % 2 ? .4 : 0) * .6;
      b.put(swept(arch({ wide, top: .034, low: .031, n: 2.6, m: 2.1 }), rounded([[-.0035, .002], [.0030, 0, .0015], [.0045, .004, .002]], fine), { sides: S(40) }), { at: [x, up(y - .012), z], z: unit([x / half * .30, .20, -1]), y: Y, bone: bone_, part: BACK, size: o.cape, mat: (i + j) % 2 ? M.ACCENT : M.SHELL }); } });
    b.put(swept(arch({ wide: Math.min(.075, K.wide * .74), top: .011, n: 4 }), rounded([[K.low * .5, .003], [K.low + .018, 0, .005], [K.low + .024, .005]], fine), { sides: S(48) }), { ...on, at: [0, up(.424), 0], z: [0, 0, -1], mat: M.JOINT });
  }
  if (o.wool) {          // a thick collar of foam balls round its neck, higher when the neck is longer
    const q = o.wool, floor = up(.436), rise = neckAt.y - up(.462), rows = 1 + Math.round(Math.min(rise, .10) / .026); for (let j = 0; j <= rows; j++) { const t = j / rows, y = floor + j * .0255 * q, n = Math.round(15 - 4 * t), r = (.074 - .026 * t) * Math.max(.9, K.wide / .098), g = (.0255 - .003 * t) * q; if (j && y + g * .7 > neckAt.y - .004) break; for (let i = 0; i < n; i++) { const a = (i + j * .5) / n * TAU, one = 1 + .13 * Math.sin(i * 5.3 + j * 2.1); b.put(ball(g * one, S(20)), { at: [Math.sin(a) * r * 1.10, y + .004 * Math.sin(i * 3.7), Math.cos(a) * r * .96], bone: neckAt.on(y), part: BACK, mat: M.WOOL }); } }
  }
}

// --- its tail ------------------------------------------------------------------------------------------------------------------------
// Four or five pieces, each on a bone of its own, so it wags, follows and curls up on the ground like every other tail (gait.js, floor.js). It rises, unless something hangs above it.
// Where each kind of tail runs, from its root: up, and back.
const TAILS = { fluke: [[0, 0], [-.004, -.060], [.004, -.118], [.026, -.170], [.056, -.212]], plug: [[0, 0], [-.026, -.044], [-.030, -.094], [.004, -.136], [.052, -.150], [.094, -.146]], brush: [[0, 0], [.008, -.046], [.038, -.086], [.078, -.108]],
  sting: [[0, 0], [.004, -.062], [.044, -.118], [.108, -.152], [.180, -.158], [.246, -.132], [.292, -.084]], strands: [[0, 0], [.012, -.034], [-.002, -.068], [-.050, -.092], [-.104, -.102], [-.152, -.108]], curl: [[0, 0], [-.022, -.052], [-.030, -.108], [-.004, -.158], [.050, -.182], [.104, -.170], [.132, -.130]], ridge: [[0, 0], [-.020, -.070], [-.050, -.138], [-.068, -.204], [-.064, -.266], [-.044, -.322]], ...RUNS }, HIGH = new Set(['sting']);
export function tail(w) {
  const { o, b, up, behind, pelvis, S, fine, M, bone } = w, free = o.key || o.jets || o.rocket || o.cape || o.shell || o.quills || o.tanks ? .12 : 1, seat = w.rear?.bone ?? pelvis, root = w.rear?.at || [0, up(.262), -(.056 + behind * .55)], kind = Object.keys(TAILS).find(k => o[k]); if (!kind) return null; const q = o[kind], pack = w.rear ? 0 : o.rocket || o.loaded ? .13 : o.key || o.jets || o.cape || o.wings || o.bat || o.gauze || o.panels ? .045 : o.shell || o.quills || o.tanks ? .075 : 0;
  // A sting is carried over the head, however high that is.
  const over = w.at(0, .600 + w.q0.top, 0)[1] + .030 - root[1], tall = kind === 'sting' ? Math.max(1, over / .292) : 1, wide_ = kind === 'sting' && !w.rear ? 1.30 * Math.max(1, w.hs) ** .5 : 1;
  const line = TAILS[kind].map(([y, z], i) => add(root, HIGH.has(kind) ? [0, y * q * tall, z * q * wide_ - pack * Math.min(1, i / 2)] : [0, y * (y > 0 && !w.rear ? free : 1) * q, z * (free < 1 ? 1.15 : 1) * q])), ids = line.slice(1).map((p, i) => 0); ids.forEach((_, i) => { ids[i] = bone(`tail.${i}`, i ? ids[i - 1] : seat, line[i], line[i + 1]); }); const last = ids.at(-1), tip = line.at(-1), way = unit(sub(tip, line.at(-2)));
  b.put(turned(rounded([[.034, -.014], [.034, .006, .004], [.024, .010, .003], [0, .010]], fine), { sides: S(36) }), { at: root, z: sub(line[1], root), bone: seat, part: TAIL, mat: M.JOINT });
  if (RUNS[kind]) behinds(w, { line, ids, way, q });
  else if (o.fluke) {          // a whale's: thick rings that grow thinner, and two broad lobes
    const R = i => (.040 - .0062 * i) * q; ids.forEach((id, i) => { const d = sub(line[i + 1], line[i]), L = Math.hypot(...d), r = R(i), e = R(i + 1); b.put(ball(r * .86, S(28)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[r * .55, L * .10], [r, L * .13, .004], [e * 1.10, L * .97, .004], [e * .5, L]], fine), { sides: S(44) }), { at: line[i], z: d, bone: id, part: TAIL, mat: M.SHELL }); });
    const lobe = soft([[0, -.012], [.020, .004], [.062, .022], [.112, .058], [.140, .092], [.094, .086], [.044, .070], [0, .046], [-.044, .070], [-.094, .086], [-.140, .092], [-.112, .058], [-.062, .022], [-.020, .004], [0, -.012]], 4), flat = unit([0, way[2] * -1, way[1]]); b.put(cutout(lobe, { low: -.0095, high: .0095, cut: .0045, both: true }), { at: tip, z: flat, y: way, bone: last, part: TAIL, size: q, mat: M.ACCENT });
  } else if (o.plug) {          // a cable that ends in a plug
    const path = soft(line, 6); ids.forEach((id, i) => { b.put(hose(path.slice(i * 6, i * 6 + 7), .0105 * q, { sides: S(18) }), { bone: id, part: TAIL, mat: M.RUBBER }); if (i) b.put(ball(.0112 * q, S(18)), { at: line[i], bone: id, part: TAIL, mat: M.RUBBER }); });
    const D = { at: tip, z: way, y: [0, -way[2], way[1]], bone: last, part: TAIL, size: q * 1.25 }; b.put(turned(rounded([[.009, -.012], [.015, -.010, .003], [.017, .006, .003], [.030, .014, .006], [.031, .042, .005], [0, .043]], fine), { sides: S(44) }), { ...D, mat: M.ACCENT }); for (const s of [1, -1]) b.put(turned(rounded([[.0052, 0], [.0052, .032, .003], [0, .034]], fine), { sides: S(18) }), { ...D, at: add(add(tip, [s * .013 * q * 1.25, 0, 0]), way, .040 * q * 1.25), mat: M.STEEL });
  } else if (o.sting) {          // a scorpion's: swollen rings that carry a bulb with a sting over its back
    const R = i => (.0300 - .0016 * i) * q * Math.min(1.3, tall ** .4); ids.forEach((id, i) => { const d = sub(line[i + 1], line[i]), L = Math.hypot(...d), r = R(i); b.put(ball(r * .66, S(24)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[r * .50, L * .08], [r * .84, L * .13, .004], [r * 1.10, L * .52, .020], [r * .90, L * .90, .005], [r * .50, L * .95]], fine), { sides: S(44) }), { at: line[i], z: d, bone: id, part: TAIL, mat: M.SHELL }); b.put(turned(rounded([[r * .96, L * .45], [r * 1.16, L * .47, .002], [r * 1.16, L * .57, .002], [r * .96, L * .59]], fine), { sides: S(44), first: false, last: false }), { at: line[i], z: d, bone: id, part: TAIL, mat: M.ACCENT }); });
    const side = unit([0, -way[2], way[1]]), low = side[1] > 0 ? side.map(v => -v) : side, p = (a, c) => add(add(tip, way, a * q), low, c * q); b.put(ball(.0310 * q, S(40), [.94, .94, 1.18]), { at: p(.024, 0), z: way, bone: last, part: TAIL, mat: M.SHELL }); b.put(hose(soft([p(.044, .002), p(.066, .006), p(.084, .024), p(.090, .050)], 5), t => (.0150 * (1 - t) ** .8 + .0008) * q, { sides: S(24) }), { bone: last, part: TAIL, mat: M.STEEL });
  } else if (o.curl) {          // a cat's or a lizard's: many slim joints that curl up at the end
    const R = i => (.0205 - .0019 * i) * q; ids.forEach((id, i) => { const d = sub(line[i + 1], line[i]), L = Math.hypot(...d), r = R(i), e = R(i + 1); b.put(ball(r * .98, S(22)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[r * .5, L * .16], [r, L * .20, .003], [e, L * .92, .003], [e * .5, L * .95]], fine), { sides: S(32) }), { at: line[i], z: d, bone: id, part: TAIL, mat: i % 2 ? M.ACCENT : M.SHELL }); }); b.put(ball(R(ids.length) * 1.45, S(26)), { at: tip, bone: last, part: TAIL, mat: M.ACCENT });
  } else if (o.ridge) {          // a crocodile's or a dragon's: heavy at its root, with a row of plates along it
    const R = i => (.0480 - .0072 * i) * q; ids.forEach((id, i) => { const d = sub(line[i + 1], line[i]), u = unit(d), L = Math.hypot(...d), r = R(i), e = Math.max(.006 * q, R(i + 1)), top = unit([0, -u[2], u[1]]); b.put(ball(r * .88, S(28)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[r * .55, L * .08], [r, L * .12, .004], [e * 1.12, L * .95, .004], [e * .5, L * .99]], fine), { sides: S(44) }), { at: line[i], z: d, bone: id, part: TAIL, mat: M.SHELL });
      for (const t of [.32, .74]) { const at_ = mix(line[i], line[i + 1], t), h = (.040 - .0052 * (i + t)) * q, in_ = r + (e - r) * t; b.put(cutout([[-h * .62, 0], [h * .62, 0], [h * -.34, h * 1.25]], { low: -.0048 * q, high: .0048 * q, cut: .0018, both: true }), { at: add(at_, top, in_ * .80), z: [1, 0, 0], y: top, bone: id, part: TAIL, mat: M.ACCENT }); } }); b.put(turned(rounded([[R(5) * 1.1, -.004], [R(5) * .9, .012, .004], [.001, .050], [0, .050]], fine), { sides: S(28) }), { at: tip, z: way, bone: last, part: TAIL, mat: M.STEEL });
  } else if (o.strands) {          // a horse's: a short jointed root and a long fall of cords
    const X = [1, 0, 0]; ids.forEach((id, i) => { const d = unit(sub(line[i + 1], line[i])), V = unit([0, -d[2], d[1]]), e = i + 1 < ids.length ? unit(sub(line[i + 2], line[i + 1])) : d, W = unit([0, -e[2], e[1]]); if (i < 2) { b.put(ball(.0185 * q, S(22)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[.010, .003], [.0190 + .003 * i, .006, .003], [.0190 + .003 * i, Math.hypot(...sub(line[i + 1], line[i])) / q - .002, .003], [.010, Math.hypot(...sub(line[i + 1], line[i])) / q]], fine), { sides: S(32) }), { at: line[i], z: d, bone: id, part: TAIL, size: q, mat: M.SHELL }); return; }
      const full = [0, 0, .75, 1.05, 1.0, .80, .34]; for (const [n, r] of [[1, 0], [6, .0125], [11, .0235]]) for (let k = 0; k < n; k++) { const a = (k + r * 40) / n * TAU, at_ = (c, A, f) => add(add(c, X, Math.cos(a) * r * f * q), A, Math.sin(a) * r * f * q), from = at_(line[i], V, full[i]), to = at_(line[i + 1], W, full[i + 1]); b.put(hose([from, mix(from, to, .5), mix(from, to, 1.06)], t => (.0062 - (i === ids.length - 1 ? .0040 * t : 0)) * q, { sides: 8 }), { bone: id, part: TAIL, mat: M.ACCENT }); } });
  } else {          // a brush: a thin handle, a ferrule and a bundle of bristles
    ids.forEach((id, i) => { const d = sub(line[i + 1], line[i]); b.put(ball(.0135 * q, S(20)), { at: line[i], bone: id, part: TAIL, mat: M.JOINT }); b.put(turned(rounded([[.008, .004], [.0125, .008, .003], [.0125, Math.hypot(...d), .003], [.008, Math.hypot(...d) + .003]], fine), { sides: S(28) }), { at: line[i], z: d, bone: id, part: TAIL, mat: M.SHELL }); });
    const D = { at: tip, z: way, bone: last, part: TAIL, size: q }; b.put(turned(rounded([[.012, -.004], [.022, .004, .004], [.026, .026, .003], [0, .027]], fine), { sides: S(36) }), { ...D, mat: M.STEEL }); const X = [1, 0, 0], V = [0, -way[2], way[1]]; for (const [n, r] of [[1, 0], [7, .011], [13, .020]]) for (let i = 0; i < n; i++) { const a = (i + r * 30) / n * TAU, p = (k, l) => add(add(add(tip, way, l * q), X, Math.cos(a) * r * k * q), V, Math.sin(a) * r * k * q); b.put(hose([p(1, .020), p(1.25, .046), p(1.75, .074), p(1.75 - r * 26, .108 - r * .5)], t => (.0068 - .0035 * t ** 3) * q, { sides: 8 }), { bone: last, part: TAIL, mat: M.ACCENT }); }
  } return ids;
}
