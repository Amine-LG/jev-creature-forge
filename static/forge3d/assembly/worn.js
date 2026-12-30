// Features that make one animal special, made to fit whoever carries them: tusks, great ears, and what a back can bear: a domed or a
// spiral shell, humps, quills, tall plates. Each takes its size from the head or the trunk it grows from.
import { add, cross, dot, len, mix, mul, posed, sub, unit } from './pose.js';
import { curve, noise, REGION, Sheet } from './grown.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// An elephant's own trunk, tusks and ears can be made larger, smaller or taken away: each shrinks or grows towards its root.
export function ownFeatures(m, plan, H, { nose, ears }) {
  const n = m.pos.length / 3, size = v => v === 0 ? .04 : v?.scale ? clamp(v.scale, .3, 2.2) : 1, about = (root, s, w) => { if (Math.abs(s - 1) < .01) return; for (let i = 0; i < n; i++) { const k = 1 + (s - 1) * w(i); for (let c = 0; c < 3; c++) m.pos[i * 3 + c] = root[c] + (m.pos[i * 3 + c] - root[c]) * k; } }, held = ids => i => { let w = 0; for (let j = 0; j < 4; j++) if (ids.has(m.joints[i * 4 + j])) w += m.weights[i * 4 + j]; return w; };
  // A trunk grows in length much more than in girth. Where it would reach the ground it sweeps forward in an even curve instead.
  const long = size(plan.nose), trunk = held(new Set(nose.ids)); if (long > 1.01) {
    const G = cross(nose.X, [0, 1, 0]), wide = long ** .2, rel = i => sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], nose.at); let deepest = 0; for (let i = 0; i < n; i++) if (trunk(i) > .5) deepest = Math.max(deepest, -(m.pos[i * 3 + 1] - nose.at[1]));
    const whole = deepest * long, room = Math.min(whole, nose.at[1] * .84); let turn = 1e-3; while (turn < 2.4 && Math.max(...[.4, .6, .8, 1].map(t => Math.sin(Math.min(turn * t, Math.PI / 2)) / turn)) * whole > room) turn += .02; const k = turn / Math.max(whole, 1e-6);
    for (let i = 0; i < n; i++) { const w = trunk(i); if (w <= 0) continue; const q = rel(i), run = -q[1] * long; if (run <= 0) continue; const a = k * run, f = dot(q, G) * wide, x = dot(q, nose.X) * wide, t = add(add(mul(nose.X, x), G, (1 - Math.cos(a)) / k + f * Math.cos(a)), [0, -Math.sin(a) / k + f * Math.sin(a), 0]); for (let c = 0; c < 3; c++) m.pos[i * 3 + c] += (t[c] - q[c]) * w; }
  } else about(nose.at, long, trunk);
  ears.forEach(e => about(e.at, size(H.ears), held(new Set([e.id]))));
  tuskSize(m, size(plan.tusks), nose.at, nose.X, cross(nose.X, [0, 1, 0]));
}
// Its own two tusks, larger or smaller from the root on. F is the way they grow.
export function tuskSize(m, s, middle, X, F) {
  const n = m.pos.length / 3, at = i => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]; if (Math.abs(s - 1) > .01) for (const side of [1, -1]) {
    const mine = [], f = i => dot(at(i), F); for (let i = 0; i < n; i++) if (m.claw[i] < -.5 && Math.sign(dot(sub(at(i), middle), X)) === side) mine.push(i); if (!mine.length) continue; const lo = Math.min(...mine.map(f)), hi = Math.max(...mine.map(f)), root = mine.filter(i => f(i) < lo + .12 * (hi - lo)), c = root.reduce((q, i) => add(q, at(i), 1 / root.length), [0, 0, 0]);
    for (const i of mine) for (let k = 0; k < 3; k++) m.pos[i * 3 + k] = c[k] + (m.pos[i * 3 + k] - c[k]) * s; }
}

// A matrix that lays a part's own axes (x out, y up, z front) along three given directions, scaled one by one.
const basis = (X, Y, Z, s, at) => { const m = new Float64Array(12); for (let r = 0; r < 3; r++) { m[r * 3] = X[r] * s[0]; m[r * 3 + 1] = Y[r] * s[1]; m[r * 3 + 2] = Z[r] * s[2]; m[9 + r] = at[r]; } return m; };

export function tusks(spec, face, bone) {
  const { at, F, X, wide, half, top, low } = face, k = clamp(spec.scale ?? 1, .4, 2.4), Y = [0, 1, 0], S = new Sheet(), P = (x, y, z) => add(add(add(at, X, x * wide), Y, y * wide), F, z * wide), lip = (low + (top - low) * .30 - at[1]) / wide, side = half / wide;
  const one = (pts, r, n = 1.15) => S.tube(curve(pts, 26), s => { const w = r * wide * (1 - s) ** n * (1 - .25 * Math.exp(-s * 30)) + .0006; return [w, w * .92]; }, (s, q, T) => ({ region: REGION.lip, claw: -1, ao: s < .12 ? .55 : 1, dir: T, bones: [[bone, 1]] }), 14);
  if (spec.kind === 'narwhal') {                               // one straight tusk with a groove wound round it
    const L = 5.2 * k, N = 90, M = 16, a = P(0, .05, -.35), D = unit(add(F, Y, .10)), U_ = unit(sub(Y, mul(D, dot(Y, D)))), V = cross(D, U_), rows = []; for (let i = 0; i <= N; i++) { const s = i / N, r = wide * .19 * k ** .5 * ((1 - s) ** .85 + .03), c = add(a, D, L * wide * s), row = []; for (let j = 0; j < M; j++) { const q = j / M * 2 * Math.PI, w = r * (1 - .13 * Math.max(0, Math.cos(2 * q - s * 46)) ** 2); row.push(S.point(add(add(c, U_, Math.cos(q) * w), V, Math.sin(q) * w), { region: REGION.lip, claw: -1, ao: 1, dir: D, bones: [[bone, 1]] })); } rows.push(row); }
    for (let i = 1; i <= N; i++) for (let j = 0; j < M; j++) { const p = rows[i - 1][j], b = rows[i - 1][(j + 1) % M], c = rows[i][j], d = rows[i][(j + 1) % M]; S.t.push(p, b, c, b, d, c); } for (const [row, c, f] of [[rows[0], a, 0], [rows[N], add(a, D, L * wide), 1]]) { const m = S.point(c, { region: REGION.lip, claw: -1, bones: [[bone, 1]] }); for (let j = 0; j < M; j++) f ? S.t.push(row[j], row[(j + 1) % M], m) : S.t.push(row[(j + 1) % M], row[j], m); }
  } else for (const e of [1, -1]) {
    if (spec.kind === 'walrus') one([P(e * side * .38, lip + .10, -.30), P(e * side * .44, lip - .25 * k, -.14), P(e * side * .48, lip - 1.1 * k, -.10), P(e * side * .44, lip - 2.1 * k, -.30)], .21 * k ** .4, .6);
    else if (spec.kind === 'boar') one([P(e * side * .60, lip - .16, -.52), P(e * side * 1.02, lip - .04, -.36), P(e * side * 1.22, lip + .32 * k, -.24), P(e * side * 1.10, lip + .72 * k, -.34)], .13 * k ** .4, .8);
    else one([P(e * side * .52, lip + .06, -.55), P(e * side * .78, lip - .20, .10), P(e * (side * .95 + .10 * k), lip - .42 * k, .95 * k), P(e * (side * .95 + .06 * k), lip - .30 * k, 1.9 * k), P(e * (side * .80), lip + .12 * k, 2.6 * k)], .25 * k ** .4, .62);
  }
  return { ...S.build(), grown: 4 };
}

// Great flat ears: a plate of skin on a short stalk, turned a little back from the face.
export function greatEars(part, spec, roots, face, bones) {
  const k = 1.12 * face.wide / .15 * clamp(spec.scale ?? 1, .4, 2); return [1, -1].map((e, i) => {
    const X = unit(add(mul(face.X, e), face.F, -.42)), Z = unit(sub(face.F, mul(X, dot(face.F, X)))), at = add(add(roots[i], face.X, -e * .16 * face.wide), [0, 1, 0], -.12 * face.wide), m = posed({ ...part, deltas: {} }, [basis(X, [0, 1, 0], Z, [k, k, k], at)], [bones[i]]);
    if (e < 0) for (let t = 0; t < m.tri.length; t += 3) { const q = m.tri[t]; m.tri[t] = m.tri[t + 1]; m.tri[t + 1] = q; } if (e < 0) for (let q = 0; q < m.normal.length; q++) m.normal[q] *= -1;
    return { mesh: { ...m, count: m.pos.length / 3, ao: Float32Array.from(m.ao) }, tip: add(at, X, .32 * k) }; });
}

// Ears for a head that was sculpted without them or with others: a cupped fold of skin that grows out of the side of the skull and turns forward.
// Sizes are shares of the width of the head; wide: half the width; front: how far the opening looks forward; lean: how far the ear stands outward.
const EAR = { bat: { tall: 1.45, wide: .56, cup: .24, tip: .55, up: .80, side: .66, lean: .34, front: .86 }, pointed: { tall: .78, wide: .30, cup: .16, tip: 1.15, up: .80, side: .60, lean: .28, front: .62 }, round: { tall: .42, wide: .30, cup: .12, tip: .30, up: .74, side: .67, lean: .42, front: .72 }, long: { tall: 1.75, wide: .235, cup: .15, tip: .75, up: .88, side: .46, lean: .20, front: .50 } };
export const earKinds = Object.keys(EAR);
export function smallEars(spec, m, p, face, eyes, h1, bones) {
  const E = EAR[spec.kind], k = clamp(spec.scale ?? 1, .4, 2.2), W = face.wide, Y = [0, 1, 0], pts = []; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] >= 1) w += p.weights[i * 4 + j]; if (w > .6) pts.push([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); }
  const mid = eyes.length ? mul(eyes.reduce((s, e) => add(s, e.at), [0, 0, 0]), 1 / eyes.length) : add(face.at, face.F, -1.3 * W), c = add(add(h1, face.F, clamp(dot(sub(mid, h1), face.F) - .62 * W, -.2 * W, 2 * W)), Y, mid[1] - h1[1]);
  return [1, -1].map((e, s) => {
    const D = unit(add(mul(face.X, e * E.side), Y, E.up)); let best = -9, at = c; for (const q of pts) { const v = sub(q, c), f = dot(v, D), side = len(sub(v, mul(D, f))), score = f - 2.2 * side; if (score > best) { best = score; at = add(c, D, f); } }
    const T = unit(add(add(mul(Y, 1), mul(face.X, e), E.lean), face.F, -.10)), O0 = unit(add(mul(face.F, E.front), mul(face.X, e), 1 - E.front)), O = unit(sub(O0, mul(T, dot(O0, T)))), A = mul(cross(T, O), 1), H = E.tall * W * k, half = E.wide * W * k ** .7, S = new Sheet(), N = 20, M = 14, root = add(at, D, -.10 * W);
    const width = t => half * (t < .28 ? .80 + .20 * Math.sin(t / .28 * Math.PI / 2) : Math.max(0, 1 - ((t - .28) / .72) ** (E.tip < .5 ? 3.2 : 1 + 1 / (1 + E.tip))) ** (E.tip < .5 ? .5 : .85)), row = (t, f) => Array.from({ length: M + 1 }, (_, j) => {
      const u = j / M * 2 - 1, w = width(t), cup = E.cup * W * k ** .6 * (1 - .55 * t) * (1 - u * u), thin = (.030 * W * (1 - .6 * t) + .004 * W) * (Math.abs(u) === 1 || t === 1 ? 0 : 1), curl = .20 * H * t * t * (spec.kind === 'long' ? .5 : .22);
      return S.point(add(add(add(add(root, T, t * H), A, u * w), O, -cup + curl + f * thin), face.X, e * .05 * W * Math.sin(Math.PI * t)), { region: f > 0 ? REGION.ear_in : REGION.ear_out, dir: T, ao: f > 0 ? .55 + .45 * Math.max(t, u * u) : 1, bones: [[bones[s], 1]] }); });
    for (const f of [1, -1]) { const R = Array.from({ length: N + 1 }, (_, i) => row(i / N, f)); for (let i = 1; i <= N; i++) for (let j = 1; j <= M; j++) { const a = R[i - 1][j - 1], b = R[i - 1][j], d = R[i][j - 1], g = R[i][j]; if (f > 0) S.t.push(a, d, b, b, d, g); else S.t.push(a, b, d, b, g, d); } }
    const mesh = S.build(); let turn = 0; for (let t = 0; t < mesh.tri.length / 2; t += 3) turn += [0, 1, 2].reduce((q, i) => q + mesh.normal[mesh.tri[t] * 3 + i] * O[i], 0); if (turn < 0) { for (let t = 0; t < mesh.tri.length; t += 3) { const q = mesh.tri[t]; mesh.tri[t] = mesh.tri[t + 1]; mesh.tri[t + 1] = q; } for (let i = 0; i < mesh.normal.length; i++) mesh.normal[i] *= -1; }
    return { mesh, root, tip: add(root, T, H) }; });
}

// Everything on a back. back(t) gives a point of the back line (0 hips .. 1 neck), its outward direction and the bone under it.
export function onBack(D, { back, girth, deep, base, U, details, flesh, shell }) {
  const k = clamp(D.scale ?? 1, .4, 2.2), mid = back(.42), w = Math.max(...[.15, .3, .45, .6, .75].map(girth)), span = len(sub(back(.95).p, back(.05).p)), side = [1, 0, 0];
  if (D.kind === 'shell') { const up = mid.n[1] < .6, a = back(up ? .06 : .02), b = back(up ? .60 : .80), L = len(sub(b.p, a.p)), Z = unit(sub(b.p, a.p)), Y = unit(sub(mid.n, mul(Z, dot(mid.n, Z)))), sx = w * 1.50 * k ** .5 / .338, sz = Math.max(L * (up ? .62 : .66) * k ** .5 / .385, sx * (up ? .62 : .88)), sy = clamp((sx + sz) / 2 * 1.35, sx * .8, sx * 1.7) * k ** .5, rim = Math.min(w * .85, deep(.42) * .42), at = add(mix(a.p, b.p, .5), Y, dot(sub(mid.p, mix(a.p, b.p, .5)), Y) - rim), m = posed(shell, [basis(side, Y, Z, [sx, sy, sz], at)], [mid.bone]); details.push({ ...m, count: m.pos.length / 3, ao: Float32Array.from(m.ao), grown: 3 }); return; }
  if (D.kind === 'snail') {                                    // a tube wound round itself in the upright plane, wider with every turn
    const R = Math.max(w * 1.5, .40 * span) * k, turns = 2.6, n = 120, path = [], Z = mul(mid.back, -1), c = add(mid.p, mid.n, R * .74), rad = s => R * .43 * Math.exp((s - 1) * 1.95); for (let i = 0; i < n; i++) { const s = i / (n - 1), q = -(1 - s) * turns * 2 * Math.PI - .35, r = R * .60 * Math.exp((s - 1) * 1.95); path.push(add(add(add(c, Z, Math.sin(q) * r * -1), mid.n, -Math.cos(q) * r), side, R * (.42 * (1 - Math.exp((s - 1) * 2.2)) - .12))); }
    const S = new Sheet(); S.tube(path, s => { const g = 1 + .030 * Math.sin(150 * s ** 1.6); return [rad(s) * 1.16 * g, rad(s) * g]; }, (s, q, T) => ({ region: REGION.saddle, claw: 1, ao: (s < .985 ? 1 : .6) * (Math.abs(Math.sin(q * 1.5 + .4)) > .80 ? .42 : 1), dir: T, bones: [[mid.bone, 1]] }), 40, side); details.push({ ...S.build(), grown: 3 }); return; }
  if (D.kind === 'hump') {
    const n = clamp(D.count || 1, 1, 3), high = mid.n[1] < .6 ? .10 : 0, half = n > 1 ? .15 : .19; for (let i = 0; i < n; i++) {
      const c = n > 1 ? (high ? .20 + .40 * i / (n - 1) : .20 + .46 * i / (n - 1)) : .44 + high, h = (n > 1 ? w * 1.05 : Math.max(w * 1.9, .24 * U)) * k * (D.tall ?? 1), arch = (tall, half) => Array.from({ length: 9 }, (_, j) => { const u = j / 4 - 1, q = back(c + u * half); return add(q.p, q.n, -.36 * w + h * tall * .62 * Math.cos(u * Math.PI / 2) ** 1.1); });
      // One rope of flesh over the back is an arch with a hole under it: a tall hump is filled with a lower and a longer one.
      for (const [tall, wide, thick] of D.tall ? [[1, .72, .85], [.62, .85, 1], [.25, 1.1, 1.05]] : [[1, 1, 1]]) flesh.push({ path: arch(tall, half * wide), radius: t => w * thick * (n > 1 ? .50 : .56) * (.45 + .55 * Math.sin(Math.PI * t)), k: .10 * U, share: .5, region: { saddle: 1 }, bones: t => [[back(c + (t * 2 - 1) * half * wide).bone, 1]] });
    } return; }
  if (D.kind === 'plates') { const S = new Sheet(), n = D.count || 13; for (let i = 0; i < n; i++) { const t = .97 - .97 * i / (n - 1), q = back(t), H = .27 * U * k * (.36 + .64 * Math.sin(Math.PI * clamp(.10 + .84 * i / (n - 1), 0, 1))), e = i & 1 ? 1 : -1, lean = unit(add(add(q.n, side, e * .20), q.back, .12)), path = Array.from({ length: 9 }, (_, j) => add(add(q.p, side, e * w * .10), lean, H * (j / 8 * 1.12 - .12))); S.tube(path, s => [H * .055 * (1 - s) ** .7 + .001, H * .42 * (s < .42 ? .62 + .38 * smooth(s / .42) : Math.max(0, 1 - ((s - .42) / .58) ** 1.5)) + .001], (s, a, T) => ({ region: REGION.saddle, claw: 1, ao: s < .15 ? .5 : 1, dir: T, bones: [[q.bone, 1]] }), 14, q.back); } details.push({ ...S.build(), grown: 3 }); return; }
  // Quills: hundreds of stiff hairs over the whole back and the flanks, each rooted in the skin and swept towards the tail.
  const m = base.mesh, rnd = noise(77), n = m.pos.length / 3, area = i => m.regions[i * 24 + REGION.saddle] + m.regions[i * 24 + REGION.nape] + m.regions[i * 24 + REGION.flank], cells = new Map(), g = .037 * U, S = new Sheet(), order = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let made = 0; for (const i of order) { if (made > 640) break; const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], N = [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]], up = dot(N, mid.n); if (area(i) < .5 || up < .12) continue; const c = p.map(v => Math.floor(v / g)); let free = true; for (let a = -1; a < 2 && free; a++) for (let b = -1; b < 2 && free; b++) for (let d = -1; d < 2 && free; d++) for (const o of cells.get(`${c[0] + a},${c[1] + b},${c[2] + d}`) || []) if (len(sub(o, p)) < g * .9) { free = false; break; } if (!free) continue; const key = c.join(); cells.set(key, [...cells.get(key) || [], p]); made++;
    const L = .125 * U * k * (.75 + .4 * rnd()) * smooth(.45 + up), D_ = unit(add(add(N, mid.back, .75), [(rnd() - .5), (rnd() - .5), (rnd() - .5)], .22)), path = [-.10, .45, 1].map(s => add(add(p, D_, L * s), mid.back, L * .10 * s * s)); let b = 0; for (let j = 1; j < 4; j++) if (m.weights[i * 4 + j] > m.weights[i * 4 + b]) b = j; const bone = m.joints[i * 4 + b]; S.tube(path, s => { const r = L * .085 * (1 - s) ** .7 + .0004; return [r, r]; }, (s, a, T) => ({ region: REGION.saddle, claw: 1, ao: s < .3 ? .55 : 1, dir: T, bones: [[bone, 1]] }), 4); }
  details.push({ ...S.build(), grown: 3 });
}
