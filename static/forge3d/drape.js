// Cloth that hangs free: a skirt, the tails of a coat, an apron. Its cloth is never welded to the legs, which would throw a wide hem
// about like a balloon whenever a knee comes up. It hangs from the hips on a ring of short bones, one to each side of the body, and a
// side swings out only as far as the leg under it pushes. At rest nothing moves. Plain arithmetic, no DOM.
const SIDES = 12, STEPS = 8, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The ring of bones for one hanging garment (all its pieces name the same `drape`). The pieces get their new weights here.
export function hang(pieces, bones) {
  const D = pieces[0].drape, { centre: [cx, cz], root } = D, hip = D.waist, top = [], low = [], near = new Array(SIDES).fill(Infinity), far = new Array(SIDES).fill(-Infinity);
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
    bones.push({ name: `drape.${k}`, parent: root, head, tail: [cx + out[0] * R1[k], end, cz + out[2] * R1[k]] });
    const lean = Math.atan2(R1[k] - r, long);
    return { bone: bones.length - 1, out, head, lean, width: deep[k].map((w, j) => w || r + (R1[k] - r) * j / (STEPS - 1)) };
  });
  for (const e of pieces) for (let i = 0; i < e.pos.length / 3; i++) {
    const [f, , y] = where(e, i); if (y > hip + 1e-6) continue;          // above the hips the cloth stays with the body under it
    const k = Math.floor(f) % SIDES, t = f - Math.floor(f);
    e.joints.set([sides[k].bone, sides[(k + 1) % SIDES].bone, 0, 0], i * 4); e.weights.set([1 - t, t, 0, 0], i * 4);
  }
  return { root, centre: [cx, cz], long, sides, legs: D.legs };
}

// How far each side has to swing so that the legs, where they are now, stay under it. `at` are the joints of the legs as seen from
// the hips at rest; `rest` the same joints when it stands still.
export function swung(D, at) {
  const want = new Array(SIDES).fill(0), [cx, cz] = D.centre;
  for (const [n, leg] of D.legs.entries()) for (let j = 0; j + 1 < leg.bones.length; j++) for (let s = 1; s <= 4; s++) {
    const t = s / 4, mix = q => [0, 1, 2].map(c => q[j][c] + (q[j + 1][c] - q[j][c]) * t), p = mix(at[n]), was = mix(leg.rest), thick = leg.thick[j] + (leg.thick[j + 1] - leg.thick[j]) * t;
    for (let k = 0; k < SIDES; k++) {
      const side = D.sides[k], angle = q => {          // how far out from straight down this place of the leg reaches on this side, and how much it counts
        const x = q[0] - cx, z = q[2] - cz, flat = Math.hypot(x, z), facing = flat ? (x * side.out[0] + z * side.out[2]) / flat : 0;
        const out = (q[0] - side.head[0]) * side.out[0] + (q[2] - side.head[2]) * side.out[2], down = side.head[1] - q[1], far = Math.hypot(out, down);
        const counts = clamp((facing - .25) / .6, 0, 1) * clamp((far - thick * .5) / (thick + 1e-6), 0, 1) * clamp((D.long * 1.5 + thick - far) / (D.long * .5 + 1e-6), 0, 1);
        const j = clamp(down / D.long, 0, 1) * (STEPS - 1), lo = Math.floor(j), w = side.width[lo] + (side.width[Math.min(STEPS - 1, lo + 1)] - side.width[lo]) * (j - lo), cloth = down > D.long * .15 ? Math.atan2(w - Math.hypot(side.head[0] - cx, side.head[2] - cz), down) : side.lean;
        return [Math.atan2(out, down) + Math.asin(clamp(1.15 * thick / (far + 1e-6), 0, 1)), counts, Math.min(side.lean, cloth)];
      };
      const [now, counts, cloth] = angle(p), [still] = angle(was), push = (now - Math.max(cloth, still)) * counts * 1.3;
      if (push > want[k]) want[k] = push;
    }
  }
  // Cloth is one piece: a side takes its neighbours a good way with it.
  return want.map((v, k) => clamp(Math.max(v, .7 * want[(k + 1) % SIDES], .7 * want[(k + SIDES - 1) % SIDES], .35 * want[(k + 2) % SIDES], .35 * want[(k + SIDES - 2) % SIDES]), 0, Math.max(0, 1.5 - D.sides[k].lean)));
}
