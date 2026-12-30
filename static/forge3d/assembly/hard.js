// Jointed limbs in a hard skin: the arched legs of a spider, crab or insect and an arm that ends in pincers. Every segment stays rigid
// and bends only at its hinge, in one upright plane that turns outward from the body like a fan.
import { add, cross, dot, len, mix, mul, posed, sub, unit } from './pose.js';
import { outward } from './flesh.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rad = Math.PI / 180;
// Slope of each segment, in degrees above the ground: coxa, femur, patella, tibia, metatarsus, tarsus. The femur's slope is solved so the foot lands.
// A part may bring its own: slope for a leg, turn and rise for an arm, fan for the direction its plane points to.
const SLOPE = [12, 0, -14, -56, -72, -48], TURN = [70, 58, 22, -12, -14], RISE = [8, 26, 4, -6, -4], SHELLED = /^(arachnid|insect|crustacean|crab|lobster)$/;

// Arms of a crab or a mantis on any other body are as long as that body can carry in front of it.
export function hard(l, i, p, B, { U, bones, details, count, h }) {
  const size = B.spec.size ?? 1, own = B.part.donor === p.donor || SHELLED.test(B.part.donor), whole = U / p.height * size, reach = p.bones.reduce((s, b) => s + len(sub(b.tail, b.head)), 0) * whole,
    k = l.role === 'arm' && !own ? whole * Math.min(1, .72 * U * size / reach) : whole, r = p.bones.map(b => b.head).concat([p.bones.at(-1).tail]), n = p.bones.length, L = r.slice(1).map((q, j) => len(sub(q, r[j])) * k * (l.length ?? 1)), thick = k * (l.thick ?? 1), out = [];
  const f = B.local(3, B.part.sockets.fore), q = B.local(0, B.part.sockets.hind), at = l.at ?? 1, arm = l.role === 'arm', native = own, slope = l.slope || p.slope || SLOPE, give = l.slope || p.slope ? 0 : .25;
  let root = arm && native && !p.turn ? add(f, [-.02 * U, 0, .05 * U]) : mix(q, f, at); root[0] *= l.one ? 0 : l.spread ?? 1; if (!native && !l.one) { const c = [0, root[1], root[2]], w = outward([B.bare || B.mesh], c, [1, 0, 0]); root[0] = Math.max(root[0], w * .72); }
  const fan = (arm ? 22 : l.fan ?? p.fan ?? (count > 1 ? 148 - 114 * at : 90)) * rad, J = [root], bend = l.bend ?? 0; let up = [];
  if (arm) { const turn = l.turn || p.turn || TURN, rise = l.rise || p.rise || RISE; for (let j = 0; j < n; j++) { const a = turn[j] * rad, e = (rise[j] + 30 * (l.swing ?? 0)) * rad; J.push(add(J[j], [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], L[j])); } }
  else { const o = [Math.sin(fan), 0, Math.cos(fan)], drop = e => L.reduce((s, v, j) => s + v * Math.sin((j === 1 ? e : slope[j] + (j === 2 ? e * give : 0)) * rad), root[1]); let lo = -75, hi = 84; for (let t = 0; t < 26; t++) { const m = (lo + hi) / 2; drop(m) > .006 * U ? hi = m : lo = m; } const e = (lo + hi) / 2 + bend; for (let j = 0; j < n; j++) { const s = (j === 1 ? e : slope[j] + (j === 2 ? e * give : 0)) * rad; J.push(add(add(J[j], o, Math.cos(s) * L[j]), [0, Math.sin(s), 0], L[j])); } }
  const M = r.slice(0, -1).map((a, j) => { const d0 = unit(sub(r[j + 1], a)), d1 = unit(sub(J[j + 1], J[j])), u0 = unit(sub([0, 1, 0], mul(d0, d0[1]))), flat = arm ? [0, 1, 0] : [0, 1, 0], u1 = unit(sub(flat, mul(d1, dot(flat, d1)))), x0 = cross(u0, d0), x1 = cross(u1, d1), s = L[j] / (len(sub(r[j + 1], a)) || 1), m = new Float64Array(12); for (let c = 0; c < 3; c++) for (let e = 0; e < 3; e++) m[c * 3 + e] = x1[c] * thick * x0[e] + u1[c] * thick * u0[e] + d1[c] * s * d0[e]; for (let c = 0; c < 3; c++) m[9 + c] = J[j][c] - (m[c * 3] * a[0] + m[c * 3 + 1] * a[1] + m[c * 3 + 2] * a[2]); return m; });
  void up; void h; const front = at > .5, tag = `#${i}`; for (const side of l.one ? [1] : [1, -1]) {          // a leg in the middle has no twin
    const flip = v => [v[0] * side, v[1], v[2]], parent = B.ids[native && B.part.long ? Math.round(3 * at) : arm || !native ? (front ? 3 : at < .25 ? 0 : 1) : 3], ids = []; J.slice(0, -1).forEach((v, j) => ids.push(bones.push({ name: p.bones[j].name.replace(/\.L$/, '') + tag + (side > 0 ? '.L' : '.R'), parent: j ? ids[j - 1] : parent, head: flip(v), tail: flip(J[j + 1]) }) - 1));
    const m = posed(p, M, ids, { mirror: side < 0 }); m.owner = l.owner || 0; m.count = m.pos.length / 3; m.ao = Float32Array.from(m.ao); details.push(m); out.push({ role: l.role, bones: ids, parent, front, side, pair: i, at, hard: true });
  } return out;
}
void clamp;
