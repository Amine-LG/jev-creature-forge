// A machine that does not walk: it balances on one wheel, or floats above a ring of light. It still has the bones of legs, so every movement of the app knows how to handle it,
// but nothing hangs on them. Here are its pieces, and what its movement needs instead of steps: a wheel that turns exactly as far as it goes, and a body that leans when it gets faster.
import { TAU, add, arch, hose, rounded, swept, turned, unit } from './solids.js';
import { about, clamp, euler, plus, sub, swing, times, turned as turn } from '../motion.js';
const LEGS = 6, FEET = 7, Y = [0, 1, 0], X = [1, 0, 0], SPOKES = 6;

// Where a link of a track is, how far round it is (0 to 1), and how it is turned there: forwards on the ground, up in front, back above, down behind.
const along = (u, flat, round, all) => { let d = ((u % 1) + 1) % 1 * all; if (d < flat) return { y: 0, z: -flat / 2 + d, a: 0 }; d -= flat; if (d < Math.PI * round) return { y: round - Math.cos(d / round) * round, z: flat / 2 + Math.sin(d / round) * round, a: d / round }; d -= Math.PI * round; if (d < flat) return { y: 2 * round, z: flat / 2 - d, a: Math.PI }; d -= flat; const a = Math.PI + d / round; return { y: round - Math.cos(a) * round, z: -flat / 2 + Math.sin(a) * round, a }; };

// --- its pieces -------------------------------------------------------------------------------------------------------------------
export const lowest = o => o.treads || o.cart ? Math.max(.222 * o.legs, .205) : o.wheel ? Math.max(.222 * o.legs, .270) : .222 * o.legs;          // how high its hips are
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
  if (o.treads || o.cart) {          // a low car: two tracks, or four wheels
    const R = o.treads ? .040 : .046, L = .098 * G ** .5, wide = (o.treads ? .026 : .020) * G, x = .066 + wide + wider * .6, base = bone('base', pelvis, [0, R, 0], [0, R, .03]), on = { bone: base, part: LEGS }, wheels = [], top = R + .046;
    b.put(swept(arch({ wide: x - wide + .004, top: L + R * .55, n: 5 }), rounded([[R * .55, .012], [R * .62, 0, .008], [top - .014, 0, .010], [top, .016, .008], [top + .001, .030]], fine), { sides: S(72) }), { ...on, at: [0, 0, 0], z: Y, y: [0, 0, 1], mat: M.SHELL }); b.put(turned(rounded([[.060, top - .004], [.062, top + .006, .004], [.054, top + .012, .004], [.036, top + .013]], fine), { sides: S(56), first: false }), { ...on, z: Y, mat: M.JOINT }); for (const s of [1, -1]) b.put(turned(rounded([[0, -.004], [.0120, -.004], [.0120, .006, .003], [.009, .0085, .002], [0, .009]], fine), { sides: S(28) }), { ...on, at: [s * .034, (R + top) / 2 + .004, L + R * .55], z: [0, 0, 1], mat: M.LAMP });
    { const a = up(.262), n = Math.max(3, Math.round((a - top) / .0125)); for (let i = 0; i <= n; i++) { const t = i / n; b.put(turned(rounded([[.036, -.007], [.052 - .005 * (i % 2), -.0060, .005], [.052 - .005 * (i % 2), .0060, .005], [.036, .007]], fine), { sides: S(44) }), { at: [0, top + .010 + (a - top - .010) * t, 0], z: Y, bone: t > .45 ? pelvis : base, part: LEGS, mat: M.RUBBER }); } }
    const disc = (s, z, r, w_, mat, more = {}) => { const id = bone(`wheel${wheels.length}`, base, [s * x, r + (more.lift || 0), z], [s * x, r + (more.lift || 0), z + .02]); wheels.push({ bone: id, r }); const W = { bone: id, part: FEET, at: [s * x, r + (more.lift || 0), z], z: [s, 0, 0] }; b.put(turned(rounded([[0, -w_], [r * .82, -w_, .004], [r, -w_ * .7, .005], [r, w_ * .7, .005], [r * .82, w_, .004], [r * .60, w_], [r * .56, w_ * .72], [0, w_ * .72]], fine), { sides: S(52) }), { ...W, mat }); b.put(turned(rounded([[r * .54, w_ * .5], [r * .50, w_ * .98, .003], [r * .18, w_ * 1.02, .002], [r * .16, w_ * 1.14, .002], [0, w_ * 1.15]], fine), { sides: S(36), first: false }), { ...W, mat: M.ACCENT }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.put(turned(rounded([[r * .075, 0], [r * .075, .0035, .001], [0, .004]], fine), { sides: 12 }), { ...W, at: add(W.at, [s * w_ * .98, Math.cos(a) * r * .34, Math.sin(a) * r * .34]), mat: M.STEEL }); } };
    let track = null; if (o.cart) for (const s of [1, -1]) for (const z of [L * .72, -L * .72]) disc(s, z, R, wide, M.RUBBER); else {
      track = []; const n = 26, round = R, flat = 2 * L * .86, all = 2 * flat + TAU * round;
      for (const s of [1, -1]) { for (const z of [flat / 2, 0, -flat / 2]) disc(s, z, R - .0085, wide * .80, M.JOINT, { lift: .0085 }); for (let i = 0; i < n; i++) { const p = along(i / n, flat, round, all), c = [s * x, p.y, p.z], id = bone(`track${s > 0 ? '.L' : '.R'}.${i}`, base, c, add(c, [0, 0, .01])), up_ = [0, -Math.cos(p.a), Math.sin(p.a)]; track.push({ bone: id, i, s, u: i / n }); b.put(swept(arch({ wide, top: all / n * .47, n: 6 }), rounded([[-.0088, .001], [-.0088, 0, .001], [-.0030, 0, .0015], [0, .0030]], fine * .5), { sides: 24 }), { bone: id, part: FEET, at: c, z: up_, y: [0, Math.sin(p.a), Math.cos(p.a)], mat: M.RUBBER }); } } track = { list: track, flat, round, all };
    }
    return { base, drive: { wheels, track } };
  }
  // A body that runs out below in a point, and a ring of light round that point.
  const top = up(.236), end = Math.min(.034, leg * .2), long = top - end, wide = .068 + wider * .5, deep = .054 + (front + behind) * .25; b.put(swept(arch({ wide, top: deep, low: deep, n: 2.2 }), rounded([[0, 0], [.012, 0, .01], [long * .35, wide * .16, .08], [long * .72, wide * .52, .08], [long * .90, wide * .74, .01], [long * .90, wide * .80]], fine), { sides: S(72) }), { at: [0, top, 0], z: [0, -1, 0], y: [0, 0, 1], bone: pelvis, part: LEGS, mat: M.SHELL });
  const at = q => [0, top - long * q, 0], thin = wide * .26; b.put(turned(rounded([[thin * 1.12, -.010], [thin * 1.22, -.008, .002], [thin * 1.10, .012, .003], [thin * .5, .014]], fine), { sides: S(48), first: true }), { at: at(.88), z: [0, -1, 0], bone: pelvis, part: LEGS, mat: M.ACCENT }); b.put(turned(rounded([[thin * .8, 0], [thin * .74, long * .06, .004], [thin * .3, long * .12, .004], [0, long * .12]], fine), { sides: S(36) }), { at: at(.88), z: [0, -1, 0], bone: pelvis, part: LEGS, mat: M.LAMP });
  const r = .0105, R = Math.max(.078, thin + .040), id = bone('ring', pelvis, [0, r, 0], [0, r, .03]), loop = Array.from({ length: S(72) + 1 }, (_, i) => [Math.sin(i / S(72) * TAU) * R, r, Math.cos(i / S(72) * TAU) * R]); b.put(hose(loop, r, { sides: S(18), lids: false }), { bone: id, part: FEET, mat: M.LAMP }); return { ring: id, at: [0, r, 0] };
}

// The body scales points. The wheels and the path of a track need the same scale.
export function sizeDrive(g, k) {
  if (!g?.drive) return;
  const { wheels, track } = g.drive; delete g.drive;
  g.wheels = wheels.map(w => ({ ...w, r: w.r * k }));
  if (track) g.track = { list: track.list, flat: track.flat * k, round: track.round * k, all: track.all * k };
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
  } else if (g.base !== undefined) {
    root.y = near(root.y + root.air, .022 * U); root.air = 0; root.rx *= .55; root.rz *= .55; root.z = near(root.z, .035 * U) + .004 * U * rock * still; s.roll = mo.steady && walk > .5 ? null : (s.roll || 0) + way;
    // Long arms hang outside the wheels. Let them swing freely higher up.
    const high = 2 * mo.H[g.base][1];
    for (const a of mo.arms) {
      const tip = mo.bones[a.bones.at(-1)].tail[1], out = clamp((1.5 * high - tip) / high);
      mo.bend(a.bones[0], 0, 0, a.side * .16 * out * (1 - dance));
    }
    const heading = root.ry + mo.yaw, delta = heading - (s.heading ?? 0);
    s.heading = heading; s.turn = (s.turn || 0) + Math.atan2(Math.sin(delta), Math.cos(delta));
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
  if (g.base !== undefined) {          // the car stays on the ground; its wheels turn as far as it goes, and its tracks run round
    const seat = plus(P[0], turn(yaw, sub(H[g.base], H[0]))); P[g.base] = [seat[0], H[g.base][1], seat[2]]; R[g.base] = yaw; const loop = s.roll === null, far = loop ? 0 : s.roll || 0, gone = q => plus(P[g.base], turn(yaw, sub(q, H[g.base])));
    // The inside travels less by its distance from the centre times the angle turned.
    // In a download a full turn ends on a whole spoke or link.
    const arc = (bone, step) => { const x = H[bone][0]; return (s.turn || 0) * (mo.steady ? Math.round(x * TAU / step) * step / TAU : x); };
    for (const w of g.wheels) {
      const step = TAU * w.r / 5, distance = loop ? mo.phase * Math.max(1, Math.round(mo.stride / mo.duty / step)) * step : far;
      P[w.bone] = gone(H[w.bone]); R[w.bone] = times(yaw, about(X, (distance - arc(w.bone, step)) / w.r));
    }
    if (g.track) {
      const { list, flat, round, all } = g.track, step = all / (list.length / 2), distance = loop ? mo.phase * Math.max(1, Math.round(mo.stride / mo.duty / step)) * step : far;
      for (const l of list) { const p = along(l.u - (distance - arc(l.bone, step)) / all, flat, round, all), q = along(l.u, flat, round, all); P[l.bone] = gone([H[l.bone][0], p.y, p.z]); R[l.bone] = times(yaw, about(X, -(p.a - q.a))); }
    }
    return;
  }
  const tip = plus(P[0], turn(R[0], sub(g.at, H[0]))); P[g.ring] = tip; R[g.ring] = times(euler((root.rx || 0) * .4, 0, (root.rz || 0) * .4), yaw);
}
