// What a machine can borrow from an animal: a long body on four, six or eight legs, hooves, paws and pincers for hands, and wings of metal plates.
// The long body has the skeleton every four-legged creature of this app has, with a second, upright one on its front end, so it walks, rears and dances like a centaur.
import { add, arch, ball, cross, cutout, hose, mix, rounded, soft, sub, swept, turned, unit } from './solids.js';
const BODY = 5, LEGS = 6, FEET = 7, ARMS = 12, BACK = 14, Y = [0, 1, 0], Z = [0, 0, 1];

// --- the long body ------------------------------------------------------------------------------------------------------------------
const legsOf = o => o.stands.legs, tallOf = o => (legsOf(o) > 4 ? .165 : .262) * o.legs ** .75, thick = o => o.girth ** .8, axis = o => tallOf(o) + (legsOf(o) > 4 ? .010 : .016);
export const seat = o => legsOf(o) < 4 ? tallOf(o) : axis(o) + (legsOf(o) > 4 ? .022 : .040) * thick(o);          // how high the hips of its upper half are
const longOf = o => legsOf(o) > 4 ? .150 : .165 + .30 * tallOf(o);
// Its bones from the back to the front. The upper half stands on the last one.
export function spine(o, bone) {
  const a = axis(o), L = longOf(o), p = z => [0, a, z], pelvis = bone('pelvis', -1, p(-L), p(-L * .72)), s1 = bone('spine1', pelvis, p(-L * .72), p(-L * .50)), s2 = bone('spine2', s1, p(-L * .50), p(-L * .28)), chest = bone('chest', s2, p(-L * .28), p(.03)); return { pelvis, s1, s2, chest, a, L, H: tallOf(o) };
}
export function stand(w, u, legs) {
  const { o, b, S, fine, M } = w, many = legsOf(o) > 4, g = thick(o), G = o.limb, { a, L, H } = u, out = many ? { wide: .092 * g, top: .044 * g, low: .046 * g, n: 2.4 } : { wide: .071 * g, top: .070 * g, low: .074 * g, n: 2.35 }, at = [0, a, 0], shell = (row, bone, mat, more = {}) => b.put(swept(arch(out), rounded(row, fine), { sides: S(88), ...more }), { at, z: Z, bone, part: BODY, mat });
  // Two shells and a belly of rubber rings between them, as at its waist.
  shell([[-L * .34, .030], [-L * .34, .004, .004], [-L * .16, 0, .05], [.030, .003, .04], [.066, .022, .030], [.080, .048, .014], [.084, .064]], u.chest, M.SHELL); shell([[-L - .092, .066], [-L - .086, .046, .016], [-L - .066, .018, .032], [-L - .020, 0, .04], [-L * .84, .001, .04], [-L * .66, .004, .004], [-L * .66, .030]], u.pelvis, M.SHELL);
  for (const [z, on] of [[-L * .345, u.chest], [-L * .655, u.pelvis]]) shell([[z - .008, .010], [z - .008, -.0015, .003], [z + .008, -.0015, .003], [z + .008, .010]], on, M.ACCENT, { first: false, last: false });
  const n = Math.max(3, Math.round(L * .30 / .017)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, z = -L * (.36 + .28 * t), h = L * .28 / n * .62; shell([[z - h, .026], [z - h, .012, .006], [z + h, .012, .006], [z + h, .026]], t < .5 ? u.s2 : u.s1, M.RUBBER); }
  b.put(turned(rounded([[.058, -.030], [.074, -.024, .004], [.074, .010, .004], [.060, .016, .003], [.050, .016]], fine), { sides: S(64), first: false, last: false }), { at: [0, a + out.top - (many ? .002 : .010), 0], z: Y, bone: u.chest, part: BODY, mat: M.JOINT, size: [g, .92 * g, 1] });          // the collar its upper half stands in
  if (many) b.put(ball(.074 * g, S(56), [1, .84, 1.12]), { at: [0, a + .020, -L - .110], bone: u.pelvis, part: BODY, mat: M.ACCENT });          // the round end of a spider or an ant
  const rows = legsOf(o) / 2; for (let i = 0; i < rows; i++) for (const s of [1, -1]) { const along = rows > 1 ? i / (rows - 1) : 1, front = along > .5, on = front ? u.chest : u.pelvis; legs.push({ bones: many ? thin(w, u, on, along, s, i, out) : strong(w, u, on, front, s, i, out), parent: on, front, side: s, pair: i, at: along }); }
}
// The same legs under a body that stands upright, as a faun has them.
export function upright(w, legs) { for (const s of [1, -1]) legs.push({ bones: strong(w, { H: w.leg, L: -.010 }, w.pelvis, false, s, 0, { wide: .066 + w.wider * .5 }), parent: w.pelvis, front: false, side: s, pair: 0, at: 0 }); }
const chain = (w, J, s, on, pair, front) => { const f = v => [v[0] * s, v[1], v[2]], ids = []; (front ? ['humerus', 'radius', 'metacarpus', 'forepaw'] : ['femur', 'tibia', 'metatarsus', 'hindpaw']).forEach((n, i) => ids.push(w.bone(`${n}#${pair}${s > 0 ? '.L' : '.R'}`, i ? ids[i - 1] : on, f(J[i]), f(J[i + 1])))); return ids; };
const rods = (w, s) => (a, c, prof, bone, mat, part = LEGS) => { const d = sub(c, a), l = Math.hypot(...d), G = w.o.limb; w.b.put(turned(rounded(prof.map(([r, t, e]) => [r * G, t * l, e]), w.fine), { sides: w.S(40) }), { at: a, z: d, bone, part, mat, mirror: s < 0 }); };
// A leg that carries: a hind one bends forward at the knee and back at the hock, a fore one is nearly straight.
function strong(w, u, on, front, s, pair, out) {
  const { o, b, S, fine, M } = w, { H, L } = u, G = o.limb, q = o.feet / 1.12, m = s < 0, x = out.wide * .80, z = front ? .004 : -L - .010, low = .056 * q, J = (front ? [[x, H, z], [x + .008, H * .54, z + .020], [x + .007, H * .26, z - .004], [x + .007, low, z + .006], [x + .007, .010, z + .034]] : [[x, H, z], [x + .008, H * .60, z + .030], [x + .007, H * .31, z - .036], [x + .007, low, z - .020], [x + .007, .010, z + .008]]);
  const ids = chain(w, J, s, on, pair, front), rod = rods(w, s), big = front ? .92 : 1.06, X = [1, 0, 0], F = { part: FEET, mirror: m, bone: ids[3] };
  b.put(ball(.0330 * G, S(36)), { at: J[0], bone: ids[0], part: LEGS, mat: M.JOINT, mirror: m }); b.put(turned(rounded([[.024, 0], [.027, .012, .004], [.018, .017, .003], [0, .017]], fine), { sides: S(40) }), { at: add(J[0], X, .020 * G), z: X, size: G, bone: ids[0], part: LEGS, mat: M.ACCENT, mirror: m });
  rod(J[0], J[1], [[0, 0], [.0145, 0], [.0145, 1], [0, 1]], ids[0], M.STEEL); rod(J[0], J[1], [[.020, .12], [.0375 * big, .20, .012], [.0265 * big, .82, .006], [.017, .86]], ids[0], M.SHELL);
  b.put(ball(.0215 * G, S(28)), { at: J[1], bone: ids[1], part: LEGS, mat: M.JOINT, mirror: m }); for (const k of [1, -1]) b.put(turned(rounded([[.0125, 0], [.0125, .005, .002], [0, .006]], fine), { sides: S(24) }), { at: add(J[1], X, k * .0175 * G), z: [k, 0, 0], size: G, bone: ids[1], part: LEGS, mat: M.STEEL, mirror: m });
  rod(J[1], J[2], [[0, 0], [.0120, 0], [.0120, 1], [0, 1]], ids[1], M.STEEL); rod(J[1], J[2], [[.014, .16], [.0245, .22, .006], [.0190, .78, .005], [.013, .82]], ids[1], M.SHELL); b.put(ball(.0165 * G, S(24)), { at: J[2], bone: ids[2], part: LEGS, mat: M.JOINT, mirror: m });
  rod(J[2], J[3], [[0, 0], [.0110, 0], [.0110, 1], [0, 1]], ids[2], M.STEEL); rod(J[2], J[3], [[.012, .20], [.0170, .26, .004], [.0185, .74, .004], [.012, .80]], ids[2], M.SHELL); b.put(ball(.0175 * Math.max(G, q), S(24)), { at: J[3], bone: ids[3], part: FEET, mat: M.RUBBER, mirror: m });
  if (o.stands.foot === 'hoof') {          // a hoof on its iron
    const D = { ...F, at: [J[3][0], 0, J[3][2] + .012 * q], z: Y, size: q }, shape = arch({ wide: .0350, top: .0400, low: .0330, n: 2.2, m: 2.6 }), lean = ([x_, y, h]) => [x_, y + .012 * (h / .05), h];
    b.put(swept(shape, rounded([[0, .003], [0, .0005, .001], [.0075, .0005, .001], [.0075, .004]], fine), { sides: S(60), warp: lean }), { ...D, mat: M.STEEL }); b.put(swept(shape, rounded([[.0070, .003], [.0085, .0015, .002], [.040, .0095, .012], [.050, .0140, .004], [.0505, .022]], fine), { sides: S(60), warp: lean }), { ...D, mat: M.ACCENT }); b.put(swept(shape, rounded([[.044, .013], [.0455, .0095, .003], [.055, .0125, .003], [.056, .022]], fine), { sides: S(60), warp: lean }), { ...D, mat: M.SHELL });
  } else if (o.stands.foot === 'claw') {          // three long toes in front and one behind, each with a claw
    const at = add([J[3][0], 0, J[3][2]], Y, .020 * q); b.put(ball(.0215 * q, S(26), [1, .8, 1.1]), { ...F, at, mat: M.ACCENT }); for (const [a, long] of [[-.52, .072], [0, .084], [.52, .072], [Math.PI, .048]]) { const d = [Math.sin(a), 0, Math.cos(a)], p = (t, y) => add([at[0], y * q, at[2]], d, t * q); b.put(hose(soft([p(.004, .020), p(long * .5, .0215), p(long, .0115)], 5), t => (.0125 - .0035 * t) * q, { sides: S(18) }), { ...F, mat: M.ACCENT }); b.put(ball(.0112 * q, S(18)), { ...F, at: p(long * .52, .0205), mat: M.JOINT });
      b.put(hose(soft([p(long * .98, .0125), p(long + .016, .0145), p(long + .030, .0020)], 4), t => (.0082 - .0076 * t) * q, { sides: 12 }), { ...F, mat: M.STEEL }); }
  } else if (o.stands.foot === 'web') {          // a broad flat foot like a paddle
    const at = [J[3][0], 0, J[3][2] - .010 * q], sheet = cutout(soft([[-.012, -.012], [.012, -.012], [.034, .050], [.054, .092], [.028, .088], [0, .104], [-.028, .088], [-.054, .092], [-.034, .050], [-.012, -.012]], 4), { low: .0006, high: .0105, cut: .004 }); b.put(sheet, { ...F, at, z: Y, y: [0, 0, 1], size: q, mat: M.ACCENT }); for (const a of [-.50, 0, .50]) { const d = [Math.sin(a), 0, Math.cos(a)], l = a ? .098 : .100; b.put(hose([.0, .5, 1].map(t => add([at[0], (.0150 - .006 * t) * q, at[2]], d, l * t * q)), t => (.0095 - .0035 * t) * q, { sides: S(16) }), { ...F, mat: M.SHELL }); } b.put(ball(.0200 * q, S(24), [1, .9, 1]), { ...F, at: add(at, Y, .018 * q), mat: M.JOINT });
  } else {          // a round paw with toes and short claws
    const at = [J[3][0], 0, J[3][2]]; b.put(swept(arch({ wide: .038, top: .046, low: .038, n: 2.5 }), rounded([[0, .010], [0, .002, .003], [.012, 0, .006], [.036, .006, .020], [.056, .026, .012], [.058, .036]], fine), { sides: S(64) }), { ...F, at: add(at, Z, .012 * q), z: Y, size: q, mat: M.SHELL });
    b.put(swept(arch({ wide: .036, top: .044, low: .036, n: 2.5 }), rounded([[-.0005, .006], [-.0005, .001, .001], [.006, .001, .001], [.006, .006]], fine), { sides: S(56) }), { ...F, at: add(at, Z, .012 * q), z: Y, size: q, mat: M.RUBBER });
    for (const k of [-1.5, -.5, .5, 1.5]) { const p = add(at, [k * .0170 * q, .0155 * q, (.058 - .0045 * k * k) * q]); b.put(ball(.0150 * q, S(22), [.86, 1, 1.05]), { ...F, at: p, mat: M.ACCENT }); b.put(hose([add(p, [0, 0, .006 * q]), add(p, [k * .0006, -.0015, .018 * q]), add(p, [k * .0010, -.0100 * q, .0275 * q])], t => (.0052 - .0044 * t) * q, { sides: 10 }), { ...F, mat: M.STEEL }); }
  } return ids;
}
// A thin leg of a creeping thing: up to the knee, down to a point. They stand round the body like the spokes of a wheel.
function thin(w, u, on, along, s, pair, out) {
  const { o, b, S, fine, M } = w, { a, L } = u, G = Math.max(.8, o.limb), q = o.legs ** .5, turn = (along - .5) * 1.9, d = [Math.cos(turn), 0, Math.sin(turn)], root = [out.wide * .82, a, -L * .94 + along * L * 1.02], p = (far, y) => add([root[0], y, root[2]], d, far * q), J = [root, p(.086, a + .092 * q), p(.168, .070), p(.186, .014), p(.189, .001)], ids = chain(w, J, s, on, pair, along > .5), rod = rods(w, s), one = { mirror: s < 0 };
  if (o.stands.foot === 'soft') return arm(w, J, ids, one, G);
  b.put(ball(.0225 * G, S(28)), { ...one, at: J[0], bone: ids[0], part: LEGS, mat: M.JOINT }); rod(J[0], J[1], [[.0075, .06], [.0165, .14, .006], [.0125, .88, .005], [.0075, .95]], ids[0], M.SHELL); b.put(ball(.0165 * G, S(24)), { ...one, at: J[1], bone: ids[1], part: LEGS, mat: M.JOINT });
  rod(J[1], J[2], [[.0065, .05], [.0140, .11, .005], [.0085, .92, .004], [.0050, .97]], ids[1], M.SHELL); rod(J[1], J[2], [[.0135, .125], [.0160, .13, .001], [.0155, .19, .001], [.0125, .195]], ids[1], M.ACCENT); b.put(ball(.0105 * G, S(20)), { ...one, at: J[2], bone: ids[2], part: LEGS, mat: M.JOINT });
  rod(J[2], J[3], [[.0050, 0], [.0085, .10, .003], [.0070, .85, .003], [.0045, 1]], ids[2], M.STEEL, FEET); b.put(ball(.0085 * G, S(18)), { ...one, at: J[3], bone: ids[3], part: FEET, mat: M.RUBBER }); b.put(turned(rounded([[.0075, .014], [.0078, .008, .002], [.0060, 0, .002], [0, 0]].reverse(), fine), { sides: S(20) }), { ...one, at: [J[4][0], 0, J[4][2]], z: Y, bone: ids[3], part: FEET, mat: M.RUBBER, size: G }); return ids;
}

// An arm without bones, made of rings that grow smaller, with suckers below and a tip that rolls up.
function arm(w, J, ids, one, G) {
  const { b, S, M } = w, out = unit([J[3][0] - J[0][0], 0, J[3][2] - J[0][2]]), path = soft([J[0], add(J[1], [0, -.022, 0]), [J[2][0], .046, J[2][2]], add([J[3][0], .016, J[3][2]], out, .014)], 9), n = path.length - 1, R = t => (.0290 - .0190 * t) * G; ids.slice(0, 3).forEach((id, k) => { for (let i = Math.round(k / 3 * n); i <= Math.min(n, Math.round((k + 1) / 3 * n)); i++) { const t = i / n, d = sub(path[Math.min(n, i + 1)], path[Math.max(0, i - 1)]); b.put(ball(R(t), S(26), [1, 1, .78]), { ...one, at: path[i], z: d, bone: id, part: LEGS, mat: i % 3 === 2 ? M.ACCENT : M.SHELL }); } });
  const end = path.at(-1), curl = Array.from({ length: 12 }, (_, i) => { const a = i / 11 * 4.6, r = .0215 * (1 - i / 11 * .62); return add(add(end, out, Math.sin(a) * r), Y, .0215 - Math.cos(a) * r - .0055); }); b.put(hose(curl, t => R(1) * (1 - .62 * t), { sides: S(18) }), { ...one, bone: ids[3], part: FEET, mat: M.ACCENT }); return ids;
}

// --- hands ---------------------------------------------------------------------------------------------------------------------------
// h: where the hand is and which way it looks (D along it, F across it, N out of its back), as robot.js lays it down. Gives back what can bend.
export function mitt(w, kind, h) {
  const { o, b, S, fine, M, bone } = w, { J, D, F, N, q, ids, s, flip } = h, m = s < 0, f = v => [v[0] * s, v[1], v[2]], P = (x, y = 0, z = 0) => add(add(add(J, D, x * q), F, y * q), N, z * q), on = { part: ARMS, mirror: m, bone: ids[2] }, along = { ...on, at: J, z: D, y: F, size: q }, none = { fingers: [], thumb: [], axis: [1, 0, 0], thumbAxis: [1, 0, 0] };
  if (kind === 'hoof') {
    const shape = arch({ wide: .0330, top: .0350, low: .0310, n: 2.3 }); b.put(turned(rounded([[.012, .004], [.0190, .010, .004], [.0215, .030, .004], [.015, .036]], fine), { sides: S(36) }), { ...along, mat: M.SHELL }); b.put(swept(shape, rounded([[.030, .022], [.031, .0125, .004], [.038, .0095, .003], [.078, .001, .010], [.0800, .003]], fine), { sides: S(56) }), { ...along, mat: M.ACCENT });
    b.put(swept(shape, rounded([[.0795, .004], [.0795, 0, .001], [.0870, 0, .002], [.0870, .006]], fine), { sides: S(56) }), { ...along, mat: M.STEEL }); b.put(swept(shape, rounded([[.0862, .0115], [.0874, .0115]], fine), { sides: S(44) }), { ...along, mat: M.RUBBER }); return none;
  }
  if (kind === 'paw') {
    b.put(swept(arch({ wide: .0275, top: .0380, n: 2.4 }), rounded([[.002, .020], [.006, .008, .008], [.030, 0, .016], [.058, .003, .014], [.068, .018]], fine), { sides: S(56) }), { ...along, mat: M.SHELL }); b.put(ball(.0205 * q, S(28), [1, 1, .42]), { ...on, at: P(.036, 0, .0225), z: N, mat: M.RUBBER });
    for (const k of [-1.5, -.5, .5, 1.5]) { const p = P(.0665 - .0025 * k * k, k * .0185, .003); b.put(ball(.0142 * q, S(22)), { ...on, at: p, mat: M.ACCENT }); b.put(hose([add(p, D, .006 * q), add(add(p, D, .020 * q), N, .001 * q), add(add(p, D, .032 * q), N, .010 * q)], t => (.0060 - .0051 * t) * q, { sides: 12 }), { ...on, mat: M.STEEL }); } return none;
  }
  if (kind === 'drill') {
    b.put(turned(rounded([[.014, .002], [.033, .009, .004], [.033, .032, .004], [.026, .040], [0, .040]], fine), { sides: S(36) }), { ...along, mat: M.ACCENT });
    b.put(turned([[.028, .033], [.028, .048], [.022, .052], [.002, .147], [0, .150]], { sides: S(36) }), { ...along, mat: M.JOINT });
    const bit = Array.from({ length: S(128) + 1 }, (_, i) => { const t = i / S(128), a = t * 8 * Math.PI, r = .024 - .021 * t; return [r * Math.cos(a), r * Math.sin(a), .050 + .094 * t]; });
    b.put(hose(bit, t => .009 - .006 * t, { sides: S(16) }), { ...along, mat: M.STEEL }); return none;
  }
  if (kind === 'hook') {          // one bent hook of steel in a cup
    b.put(turned(rounded([[.012, 0], [.0300, .004, .006], [.0270, .030, .006], [.0150, .042, .004], [0, .043]], fine), { sides: S(40) }), { ...along, mat: M.ACCENT }); b.put(hose(soft([P(.036), P(.062), P(.088, .010), P(.108, .034), P(.100, .062), P(.074, .070), P(.058, .054)], 6), t => (.0098 - .0072 * t ** 3) * q, { sides: S(20) }), { ...on, mat: M.STEEL }); return none;
  }
  if (kind === 'magnet') {          // a horseshoe that things of iron stick to
    b.put(turned(rounded([[.012, 0], [.0205, .004, .004], [.0205, .022, .004], [.012, .026]], fine), { sides: S(36) }), { ...along, mat: M.JOINT }); for (const k of [1, -1]) { b.put(hose(soft([P(.036, 0), P(.044, k * .020), P(.066, k * .031), P(.086, k * .031)], 6), .0145 * q, { sides: S(24) }), { ...on, mat: M.ACCENT }); b.put(hose([P(.084, k * .031), P(.098, k * .031), P(.112, k * .031)], .0150 * q, { sides: S(24) }), { ...on, mat: M.STEEL }); } return none;
  }
  if (kind === 'glove') {          // a big round boxing glove
    b.put(turned(rounded([[.015, .002], [.0290, .005, .004], [.0275, .030, .004], [.018, .034]], fine), { sides: S(44) }), { ...along, mat: M.STEEL }); b.put(ball(.0480 * q, S(48), [.86, 1.02, 1.04]), { ...on, at: P(.070), z: D, y: F, mat: M.ACCENT }); b.put(ball(.0205 * q, S(30), [.95, .95, 1.5]), { ...on, at: P(.056, .044, .010), z: unit(add(D, F, .28)), mat: M.ACCENT }); return none;
  }
  if (kind === 'shovel') {          // a broad scoop with teeth, for digging
    b.put(turned(rounded([[.012, 0], [.0215, .004, .004], [.0195, .030, .004], [.012, .034]], fine), { sides: S(36) }), { ...along, mat: M.JOINT }); b.put(swept(arch({ wide: .0135, top: .0500, n: 4 }), rounded([[.024, .030], [.034, .008, .010], [.076, 0, .012], [.092, .002]], fine), { sides: S(56), warp: ([x, y, z]) => [x - 5.5 * (y * y) + .010, y, z] }), { ...along, mat: M.ACCENT });
    for (const k of [-1.5, -.5, .5, 1.5]) { const y = k * .0245; b.put(turned(rounded([[.0092, -.006], [.0088, .004, .002], [.0014, .026], [0, .026]], fine), { sides: S(16) }), { ...on, at: P(.091, y, -(5.5 * y * y - .010)), z: D, size: q, mat: M.STEEL }); } return none;
  }
  if (kind === 'soft') {          // an arm of rings that rolls up at its end
    const curl = (x, y) => P(x, .60 * y, -.86 * y), pts = soft([P(-.004), curl(.048, 0), curl(.098, .014), curl(.118, .052), curl(.099, .090), curl(.057, .086), curl(.046, .056), curl(.070, .045)], 5), n = pts.length - 1; pts.forEach((p, i) => { const t = i / n; b.put(ball((.0215 - .0150 * t) * q, S(22), [1, 1, .8]), { ...on, at: p, z: sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]), mat: i % 3 === 2 ? M.ACCENT : M.SHELL }); }); return none;
  }
  // Pincers: a swollen hand and two jaws with teeth that open and close.
  b.put(ball(.0370 * q, S(40), [.80, 1, 1.15]), { ...on, at: P(.034), z: D, y: F, mat: M.SHELL }); b.put(turned(rounded([[.0125, 0], [.0215, .003, .003], [.0215, .013, .003], [.0125, .016]], fine), { sides: S(36) }), { ...along, mat: M.ACCENT });
  const jaw = (name, side, thick_) => { const pts = [[.052, .014], [.076, .035], [.104, .038], [.128, .024], [.137, .012]].map(([x, y]) => P(x, y * side)), id = bone(`${name}.0${s > 0 ? '.L' : '.R'}`, ids[3], f(pts[0]), f(pts[4])), line = soft(pts, 5); b.put(ball(.0150 * q * thick_, S(22)), { ...on, at: pts[0], bone: id, mat: M.JOINT }); b.put(hose(line, t => .0165 * q * thick_ * (1 - t ** 1.7 * .86), { sides: S(24) }), { ...on, bone: id, mat: M.SHELL }); for (const t of [.42, .58, .74]) { const p = line[Math.round(t * (line.length - 1))]; b.put(ball(.0052 * q, 12), { ...on, at: add(p, F, -side * .0110 * q * thick_ * (1.25 - t * .6)), bone: id, mat: M.STEEL }); } return [id]; };
  return { fingers: [jaw('finger1', 1, 1.06)], thumb: jaw('thumb', -1, .86), axis: flip(cross(F, D)), thumbAxis: flip(cross(D, F)), give: .16 };
}

// --- wings ---------------------------------------------------------------------------------------------------------------------------
// Two arms of steel, each with a fan of plates like feathers. They hang on one bone each, so they can beat (gears.js).
export function wings(w) {
  const { o, b, up, K, behind, chest, S, fine, M, bone, gear } = w, q = o.wings; gear.vanes = [];
  b.put(swept(arch({ wide: .050, top: .024, n: 4 }), rounded([[-.010, .003], [.012, .003, .005], [.016, .010]], fine), { sides: S(48) }), { at: [0, up(.402), -.078 - behind], z: [0, 0, -1], bone: chest, part: BACK, mat: M.JOINT });
  for (const s of [1, -1]) {
    const root = [.034, up(.404), -.094 - behind], p = (x, y, z) => add(root, [x * q, y * q, z * q]), bend = p(.085, .085, -.030), end = p(.205, .098, -.052), id = bone(`vane${s > 0 ? '.L' : '.R'}`, chest, [root[0] * s, root[1], root[2]], [end[0] * s, end[1], end[2]]), on = { bone: id, part: BACK, mirror: s < 0 }; gear.vanes.push({ bone: id, side: s });
    b.put(ball(.0165 * q, S(24)), { ...on, at: root, mat: M.STEEL }); b.put(hose(soft([root, mix(root, bend, .55), bend, end], 5), t => (.0125 - .0050 * t) * q, { sides: S(18) }), { ...on, mat: M.STEEL }); b.put(ball(.0145 * q, S(24)), { ...on, at: bend, mat: M.JOINT });
    for (const [n, from, long, a0, a1, deep, mat] of [[7, .30, .175, .30, -1.45, 0, M.SHELL], [6, .18, .100, .05, -1.45, -.0075, M.ACCENT]]) for (let i = 0; i < n; i++) {          // long plates, and a short row over them
      const t = i / (n - 1), a = a0 + (a1 - a0) * t ** .85, at = t < 1 - from ? mix(end, bend, t / (1 - from)) : mix(bend, root, (t - 1 + from) / from * .62), l = long * (1 - .42 * t), wide = .0215 * (1 - .10 * t), leaf = cutout(soft([[0, 0], [wide * .62, .010], [wide, l * .45], [wide * .80, l * .84], [0, l], [-wide * .80, l * .84], [-wide, l * .45], [-wide * .62, .010], [0, 0]], 4), { low: -.0026, high: .0026, cut: .0014, both: true });
      b.put(leaf, { ...on, at: add(at, [0, 0, (deep - .0034 * (i % 2) - .004) * q]), z: unit([.20, 0, -1]), y: unit([Math.cos(a), Math.sin(a), Math.cos(a) * .20]), size: q, mat }); }
  }
}
