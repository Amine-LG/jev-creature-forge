// A machine that does not walk: it balances on one wheel, or floats above a ring of light. It still has the bones of legs, so every movement of the app knows how to handle it,
// but nothing hangs on them. Here are its pieces, and what its movement needs instead of steps: a wheel that turns exactly as far as it goes, and a body that leans when it gets faster.
import { TAU, add, arch, hose, rounded, swept, turned, unit } from './solids.js';
import { about, clamp, euler, plus, sub, swing, times, turned as turn } from '../motion.js';
const LEGS = 6, FEET = 7, Y = [0, 1, 0], X = [1, 0, 0], SPOKES = 6;

// --- its pieces -------------------------------------------------------------------------------------------------------------------
export const lowest = o => o.wheel ? Math.max(.222 * o.legs, .270) : .222 * o.legs;          // how high its hips are
export function ride(w) {
  const { o, b, up, leg, wider, front, behind, pelvis, S, fine, M, bone } = w, G = Math.max(.9, Math.min(1.35, o.limb));
  if (o.wheel) {
    const R = Math.min(.130, (leg - .030) / 2), hub = [0, R, 0], neck = [0, up(.262), 0], fork = bone('fork', pelvis, neck, hub), wheel = bone('wheel', fork, hub, [0, R, .03]), W = { at: hub, z: X, bone: wheel }, wide = .033 * G;
    b.put(turned(rounded([[R * .70, -wide * .74], [R * .90, -wide, .008], [R, -wide * .62, .010], [R, wide * .62, .010], [R * .90, wide, .008], [R * .70, wide * .74]], fine), { sides: S(96), first: false, last: false }), { ...W, part: FEET, mat: M.RUBBER }); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; b.put(swept(arch({ wide: wide * .60, top: .0042, n: 5 }), rounded([[R * .90, .001], [R - .0002, 0, .001]], fine * .5), { sides: 20 }), { at: hub, z: [0, Math.cos(a), Math.sin(a)], y: [0, -Math.sin(a), Math.cos(a)], bone: wheel, part: FEET, mat: M.JOINT }); }
    b.put(turned(rounded([[R * .60, -wide * .66], [R * .74, -wide * .80, .003], [R * .74, wide * .80, .003], [R * .60, wide * .66], [R * .60, -wide * .66]], fine), { sides: S(80), first: false, last: false }), { ...W, part: FEET, mat: M.ACCENT }); for (let i = 0; i < SPOKES; i++) { const a = i / SPOKES * TAU, d = [0, Math.cos(a), Math.sin(a)]; b.put(swept(arch({ wide: wide * .42, top: .0068, n: 3 }), rounded([[R * .12, .001], [R * .64, .001]], fine), { sides: S(24) }), { at: hub, z: d, y: [0, -d[2], d[1]], bone: wheel, part: FEET, mat: M.ACCENT }); }
    b.put(turned(rounded([[0, -wide * 1.02], [R * .20, -wide * 1.02, .003], [R * .20, wide * 1.02, .003], [0, wide * 1.02]], fine), { sides: S(36) }), { ...W, part: FEET, mat: M.STEEL });
    const x = wide + .013, crown = 2 * R + .014, on = { bone: fork, part: LEGS }; for (const s of [1, -1]) { b.put(swept(arch({ wide: .0062, top: .0125, n: 3 }), rounded([[0, .002], [crown - R + .004, .001]], fine), { sides: S(32) }), { ...on, at: [s * x, R, 0], z: Y, y: [0, 0, 1], mat: M.SHELL }); b.put(turned(rounded([[0, -.014], [.0165, -.014, .003], [.0165, .0065, .004], [.008, .0085, .002], [0, .0085]], fine), { sides: S(32) }), { ...on, at: [s * x, R, 0], z: [s, 0, 0], mat: M.STEEL }); }
    b.put(swept(arch({ wide: x + .012, top: .020, n: 3.2 }), rounded([[-.010, .004], [-.009, 0, .003], [.010, 0, .004], [.012, .006]], fine), { sides: S(56) }), { ...on, at: [0, crown, 0], z: Y, mat: M.ACCENT }); b.put(turned(rounded([[.0165 * G, 0], [.0165 * G, up(.262) - crown]], fine), { sides: S(32) }), { ...on, at: [0, crown, 0], z: Y, mat: M.STEEL });
    b.put(turned(rounded([[.021 * G, -.012], [.030 * G, -.012, .003], [.034 * G, .012, .003], [.02, .016]], fine), { sides: S(44), first: false, last: false }), { at: [0, up(.222), 0], z: Y, bone: pelvis, part: LEGS, mat: M.JOINT }); return { fork, wheel, hub, neck, r: R, half: wide * .62 };
  }
  // A body that runs out below in a point, and a ring of light round that point.
  const top = up(.236), end = Math.min(.034, leg * .2), long = top - end, wide = .068 + wider * .5, deep = .054 + (front + behind) * .25; b.put(swept(arch({ wide, top: deep, low: deep, n: 2.2 }), rounded([[0, 0], [.012, 0, .01], [long * .35, wide * .16, .08], [long * .72, wide * .52, .08], [long * .90, wide * .74, .01], [long * .90, wide * .80]], fine), { sides: S(72) }), { at: [0, top, 0], z: [0, -1, 0], y: [0, 0, 1], bone: pelvis, part: LEGS, mat: M.SHELL });
  const at = q => [0, top - long * q, 0], thin = wide * .26; b.put(turned(rounded([[thin * 1.12, -.010], [thin * 1.22, -.008, .002], [thin * 1.10, .012, .003], [thin * .5, .014]], fine), { sides: S(48), first: true }), { at: at(.88), z: [0, -1, 0], bone: pelvis, part: LEGS, mat: M.ACCENT }); b.put(turned(rounded([[thin * .8, 0], [thin * .74, long * .06, .004], [thin * .3, long * .12, .004], [0, long * .12]], fine), { sides: S(36) }), { at: at(.88), z: [0, -1, 0], bone: pelvis, part: LEGS, mat: M.LAMP });
  const r = .0105, R = Math.max(.078, thin + .040), id = bone('ring', pelvis, [0, r, 0], [0, r, .03]), loop = Array.from({ length: S(72) + 1 }, (_, i) => [Math.sin(i / S(72) * TAU) * R, r, Math.cos(i / S(72) * TAU) * R]); b.put(hose(loop, r, { sides: S(18), lids: false }), { bone: id, part: FEET, mat: M.LAMP }); return { ring: id, at: [0, r, 0] };
}

// --- how it goes --------------------------------------------------------------------------------------------------------------------
// As far and as fast as it would have walked or run, without the steps.
export function cruise(mo, dt, walk) {
  const pace = mo.pace; mo.cycle = pace.cycle; mo.duty = pace.duty; mo.stride = pace.stride; const dp = walk > 0 ? dt / pace.cycle * Math.max(.35, walk) : 0; mo.phase += dp; mo.travel += dp * pace.stride / pace.duty * walk; for (const g of mo.legs) { g.x = g.home[0]; g.z = g.home[2]; g.up = g.mu = g.rho = g.roll = g.tuck = 0; g.down = true; g.step = null; }
}
// What the whole body does, after every movement has had its say: it leans into a start and back into a stop, rocks a little on its wheel or bobs in the air, and stays upright in the wildest dance.
export function balance(mo, root, dt, walk, dance) {
  const g = mo.gear.ride, U = mo.U, s = mo.riding ||= { at: mo.travel, v: 0, lean: 0, z: 0, spin: 0 }, near = (v, m) => m * Math.tanh(v / m), way = mo.travel - s.at, was = s.v; s.at = mo.travel; if (dt > 0) s.v = mo.steady ? way / dt : s.v + (way / dt - s.v) * (1 - Math.exp(-dt * 5)); const push = dt > 0 && !mo.steady ? (s.v - was) / dt : 0, goal = clamp(.20 * push / U + .085 * s.v / U, -.30, .34); s.lean += (goal - s.lean) * (mo.steady ? 1 : 1 - Math.exp(-dt * 6));
  const t = mo.steady ? mo.t * TAU / 6 : mo.t, still = 1 - walk, rock = mo.steady ? Math.sin(t * 3) * .6 : Math.sin(t * 2.3) * .6 + Math.sin(t * 3.7 + 1) * .4; if (mo.steady && walk > 0) s.lean = clamp(.085 * mo.stride / mo.duty / mo.cycle / U, 0, .34);
  root.x = near(root.x, .045 * U); root.z = near(root.z, .10 * U); root.rx = near(root.rx, .22) + s.lean; root.rz = near(root.rz, .16); mo.centre = [0, 0];
  if (g.wheel !== undefined) {          // the wheel rolls under the body; the body tips over it
    const h = mo.H[0][1] - g.r; root.y = near(root.y, .040 * U); const z = root.z + rock * .020 * U * still * (1 - .6 * dance), before = s.z; s.z = z; s.spin += (way + z - before) / g.r; root.z = z - rock * .012 * U * still + Math.sin(s.lean) * h; root.rx -= rock * .022 * still; root.x -= Math.sin(root.rz) * h; if (mo.steady) s.spin = turnsOf(mo, g, walk) + (z / g.r);
  } else { const up = (.050 + .016 * Math.sin(mo.steady ? t * 3 : t * 1.9) * (1 - .5 * walk) + .014 * dance) * U; root.y = near(root.y - .012 * U, .035 * U) + up; root.z += .010 * U * rock * still; }
}
// In a loop for the download the wheel ends as it began: its spokes stand where they stood.
const turnsOf = (mo, g, walk) => walk > .5 ? mo.phase * Math.max(1, Math.round(mo.stride / mo.duty / g.r / (TAU / SPOKES))) * TAU / SPOKES : 0;

// Where the wheel and its fork, or the ring, are now: the ground says how high, not the body.
export function carry(mo, root) {
  const g = mo.gear.ride, { P, R, H } = mo, s = mo.riding || { z: 0, spin: 0 }, yaw = about(Y, root.ry || 0); if (g.wheel !== undefined) {
    const top = plus(P[0], turn(R[0], sub(H[g.fork], H[0]))), rest = [0, 1, 0]; let hub = [0, g.r + (root.air || 0), s.z]; const d = unit(sub(top, hub)), tip = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.hypot(d[1], d[0] * Math.sin(root.ry || 0) + d[2] * Math.cos(root.ry || 0))) ** 2)); hub = add(hub, [0, g.half * tip - (g.r - g.half * .4) * (1 - Math.sqrt(1 - tip * tip)), 0]);
    const q = times(swing(rest, unit(sub(top, hub))), yaw); R[g.fork] = q; P[g.fork] = plus(hub, turn(q, sub(H[g.fork], g.hub))); R[g.wheel] = times(q, about(X, s.spin)); P[g.wheel] = hub; return;
  }
  const tip = plus(P[0], turn(R[0], sub(g.at, H[0]))); P[g.ring] = tip; R[g.ring] = times(euler((root.rx || 0) * .4, 0, (root.rz || 0) * .4), yaw);
}
