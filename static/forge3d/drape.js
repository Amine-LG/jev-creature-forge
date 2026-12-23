// Cloth that hangs free: a skirt, the tails of a coat, an apron. Its cloth is never welded to the legs, which would throw a wide hem
// about like a balloon whenever a knee comes up. It hangs from the hips on a ring of short bones, one to each side of the body, and a
// side swings out only as far as the leg under it pushes. Each side bends once, halfway down: over a raised thigh the cloth lies, and from
// the knee it falls. At rest nothing moves. Plain arithmetic, no DOM.
const SIDES = 12, STEPS = 8, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The ring of bones for one hanging garment (all its pieces name the same `drape`). The pieces get their new weights here.
export function hang(pieces, bones) {
  const D = pieces[0].drape, { centre: [cx, cz], root } = D, hip = D.waist, top = new Array(SIDES).fill(undefined), low = new Array(SIDES).fill(undefined), near = new Array(SIDES).fill(Infinity), far = new Array(SIDES).fill(-Infinity);
  const where = (e, i) => { const x = e.pos[i * 3] - cx, z = e.pos[i * 3 + 2] - cz, f = (Math.atan2(z, x) / TAU + 1) * SIDES % SIDES; return [f, Math.hypot(x, z), e.pos[i * 3 + 1]]; };
  let end = hip; for (const e of pieces) for (let i = 0; i < e.pos.length / 3; i++) end = Math.min(end, e.pos[i * 3 + 1]);
  const long = Math.max(1e-3, hip - end);
  for (const e of pieces) for (let i = 0; i < e.pos.length / 3; i++) { const [f, r, y] = where(e, i), k = Math.round(f) % SIDES, d = hip - y; if (d < near[k]) { near[k] = d; top[k] = r; } if (d > far[k]) { far[k] = d; low[k] = r; } }
  // A side with no cloth of its own (an apron has no back) takes the shape of its neighbour; it is never used.
  const full = a => a.map((v, k) => { for (let j = 0; v === undefined && j < SIDES; j++) v = a[(k + j) % SIDES] ?? a[(k - j + SIDES) % SIDES]; return v; }), R0 = full(top), R1 = full(low);
  // And how wide each side is on the way down: a flared skirt lies inside the straight line from its waist to its hem.
  const deep = Array.from({ length: SIDES }, () => new Array(STEPS).fill(0));
  for (const e of pieces) for (let i = 0; i < e.pos.length / 3; i++) { const [f, r, y] = where(e, i), k = Math.round(f) % SIDES, j = Math.round(clamp((hip - y) / long, 0, 1) * (STEPS - 1)); deep[k][j] = Math.max(deep[k][j], r); }
  const sides = R0.map((r, k) => {
    const a = k / SIDES * TAU, out = [Math.cos(a), 0, Math.sin(a)], head = [cx + out[0] * r, hip, cz + out[2] * r];
    const half = Math.max(r, (deep[k][3] || 0) / 2 + (deep[k][4] || 0) / 2 || r + (R1[k] - r) / 2), knee = [cx + out[0] * half, hip - long / 2, cz + out[2] * half];
    bones.push({ name: `drape.${k}`, parent: root, head, tail: knee }, { name: `drape.${k}.low`, parent: bones.length, head: knee, tail: [cx + out[0] * R1[k], end, cz + out[2] * R1[k]] });
    const lean = Math.atan2(R1[k] - r, long);
    return { bone: bones.length - 2, low: bones.length - 1, knee, out, head, lean, width: deep[k].map((w, j) => w || r + (R1[k] - r) * j / (STEPS - 1)) };
  });
  for (const e of pieces) for (let i = 0; i < e.pos.length / 3; i++) {
    const [f, , y] = where(e, i); if (y > hip + 1e-6) continue;          // above the hips the cloth stays with the body under it
    const k = Math.floor(f) % SIDES, t = f - Math.floor(f);
    const a = sides[k], b = sides[(k + 1) % SIDES], u = clamp(((hip - y) / long - .36) / .28, 0, 1), under = u * u * (3 - 2 * u);
    e.joints.set([a.bone, b.bone, a.low, b.low], i * 4); e.weights.set([(1 - t) * (1 - under), t * (1 - under), (1 - t) * under, t * under], i * 4);
  }
  return { root, centre: [cx, cz], long, sides, legs: D.legs };
}

// How far each side has to swing so that the legs, where they are now, stay under it: { up, low }, the turn of its upper and of its lower
// half against rest. `at` are the joints of the legs as seen from the hips at rest; `rest` the same joints when it stands still.
export function swung(D, at) {
  const [cx, cz] = D.centre, half = D.long / 2, spots = [];
  for (const [n, leg] of D.legs.entries()) for (let j = 0; j + 1 < leg.bones.length; j++) for (let s = 1; s <= 4; s++) { const t = s / 4, mix = q => [0, 1, 2].map(c => q[j][c] + (q[j + 1][c] - q[j][c]) * t); spots.push([mix(at[n]), mix(leg.rest), leg.thick[j] + (leg.thick[j + 1] - leg.thick[j]) * t]); }
  // The leg as it lies on one side of the body, seen from a hinge of the cloth there: how far out from straight down it reaches, and how much it counts.
  const push = (side, hinge, long, first) => { let most = 0; for (const [p, was, thick] of spots) {
    const reach = (q, [ho, hd]) => {
      const x = q[0] - cx, z = q[2] - cz, flat = Math.hypot(x, z), facing = flat ? (x * side.out[0] + z * side.out[2]) / flat : 0, out = (q[0] - side.head[0]) * side.out[0] + (q[2] - side.head[2]) * side.out[2] - ho, down = side.head[1] - q[1] - hd, far = Math.hypot(out, down);
      return [Math.atan2(out, down) + Math.asin(clamp(1.15 * thick / (far + 1e-6), 0, 1)), clamp((facing - .25) / .6, 0, 1) * clamp((far - thick * .5) / (thick + 1e-6), 0, 1) * clamp((long * 1.5 + thick - far) / (long * .5 + 1e-6), 0, 1), down + hd]; };
    const [now, counts, down] = reach(p, hinge); if (counts <= 0) continue; const lies = first ? [0, 0] : side.at, [still, , deep] = reach(was, lies);
    const j = clamp(deep / D.long, 0, 1) * (STEPS - 1), lo = Math.floor(j), w = side.width[lo] + (side.width[Math.min(STEPS - 1, lo + 1)] - side.width[lo]) * (j - lo), cloth = deep - lies[1] > D.long * .12 ? Math.atan2(w - side.r - lies[0], deep - lies[1]) : side.lean;
    most = Math.max(most, (now - Math.max(Math.min(side.lean, cloth), still)) * counts * (first ? 1.3 : 1.9)); } return most; };
  const over = (want, a, b, most) => want.map((v, k) => clamp(Math.max(v, a * want[(k + 1) % SIDES], a * want[(k + SIDES - 1) % SIDES], b * want[(k + 2) % SIDES], b * want[(k + SIDES - 2) % SIDES]), 0, most(D.sides[k])));          // cloth is one piece: a side takes its neighbours with it
  for (const s of D.sides) { s.r = Math.hypot(s.head[0] - cx, s.head[2] - cz); s.at = [Math.hypot(s.knee[0] - cx, s.knee[2] - cz) - s.r, s.head[1] - s.knee[1]]; }
  const up = over(D.sides.map(s => push(s, [0, 0], half, true)), .6, .25, s => Math.max(0, 1.5 - s.lean));
  const low = over(D.sides.map((s, k) => { const c = Math.cos(up[k]), n = Math.sin(up[k]), [o, d] = s.at; return push(s, [o * c + d * n, d * c - o * n], half, false); }), .5, .15, s => Math.max(0, 1.4 - s.lean));
  return up.map((v, k) => ({ up: v, low: low[k] }));
}
