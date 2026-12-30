// The things that tell a job or a part in a story at a glance: a patch over one eye, a three-cornered hat, a sword at the belt, a
// magnifying glass. Made like the things in wear.js, which hands over its tools: fitted by what is measured on this body.
export function gear(T) {
  const { add, sub, mul, dot, cross, unit, len, mix, clamp, pct, each, line, curve, frame, ring, lathe, ball, tube, seat, neckline, hand, smoothed, pour, dark, pale, cut, lay, hems, UP, TAU, INK, STEEL } = T;
  const list = s => each(s.pos.length / 3, i => [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]]);
  // A thing held up in front of the body: where the fingers close on it, and the way its face looks. In a mouth it hangs below the jaw, and is larger there to be seen.
  const held = (M, drop = .19) => { const h = hand(M, -1); if (!h) return null; const S = h.size * (h.away ? 1.5 : 1), n = unit(add(add(M.F, UP, .10), h.out, h.away ? 0 : .22)), up = unit(add(UP, n, -dot(UP, n))); return { ...h, S, n, up, side: cross(up, n), grip: h.rest ? add(h.at, UP, .03 * S) : h.away ? add(add(h.at, UP, -drop * S), M.F, .012 * S) : h.fist ? h.at : add(add(h.at, h.out, h.wide * .45), M.F, .03 * S) }; };
  const hemmed = (m, shape, r, colour) => { const p = list(shape); for (const h of hems(shape)) { const l = smoothed(h.map(i => p[i]), 3); tube(m, [...l, l[0]], r, colour, { sides: 7 }); } };
  // Cloth or hair lying on the head, above a line that runs from the brow in front down to `low` at the back.
  const scalp = (M, off, brow, low) => {
    const { W, F, dom, at, c } = M, front = dot(c, F) + .7 * W, back = dot(c, F) - .8 * W;
    const field = i => { if (dom[i] !== M.head) return -1; const p = at(i), u = clamp((dot(p, F) - back) / (front - back), 0, 1); let v = p[1] - mix([low, 0, 0], [brow, 0, 0], u ** .8)[0]; for (const e of M.eyes) v = Math.min(v, len(sub(p, e.at)) - 1.7 * e.r); return v; };
    const shape = lay(M.body, cut(M.body, field), off, 6), mid = M.c, hair = [];
    // Over the hair that lies on the head, not under it: out along the line from the middle of the head, past the hair there.
    for (const e of M.others) if (e.locks && e.name !== 'beard') for (let i = 0; i < e.pos.length; i += 3) if (e.pos[i + 1] > M.eyeY - .2 * W) { const v = sub([e.pos[i], e.pos[i + 1], e.pos[i + 2]], mid), r = len(v); hair.push([mul(v, 1 / r), r]); }
    if (hair.length) {
      const n = shape.pos.length / 3, out = new Float32Array(n), near = Array.from({ length: n }, () => []); for (let t = 0; t < shape.tri.length; t += 3) for (let k = 0; k < 3; k++) near[shape.tri[t + k]].push(shape.tri[t + (k + 1) % 3]);
      for (let i = 0; i < n; i++) { const v = sub([shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]], mid), r = len(v), d = mul(v, 1 / r); let far = 0; for (const [u, q] of hair) if (q > far && dot(u, d) > .99) far = q; out[i] = Math.max(0, Math.min(far + .05 * W - r, .5 * W)); }
      for (let round = 0; round < 3; round++) { const was = out.slice(); for (let i = 0; i < n; i++) if (near[i].length) out[i] = Math.max(was[i], near[i].reduce((q, j) => q + was[j], 0) / near[i].length); }
      for (let i = 0; i < n; i++) { const v = sub([shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]], mid), d = unit(v); for (let c = 0; c < 3; c++) shape.pos[i * 3 + c] += d[c] * out[i]; }
    }
    return shape;
  };
  // How far the head reaches from its middle towards d at the height y.
  const reach = (M, y, d, band) => { let r = 0; for (const i of M.skull) { const p = M.at(i); if (Math.abs(p[1] - y) > band) continue; const v = sub(p, M.c); v[1] = 0; const q = dot(v, d); if (q > r && len(sub(v, mul(d, q))) < band * 1.6) r = q; } return r; };
  // The trunk at one height: its middle, and how far it reaches all round, with whatever is worn over it lying close.
  const girdle = (M, y, gap) => {
    const trunk = M.named(/^(pelvis|spine\d|chest|scapula\.[LR])$/), band = .025 * M.body.height, pts = [];
    for (let i = 0; i < M.body.count; i++) if (trunk[M.dom[i]] && Math.abs(M.at(i)[1] - y) < band) pts.push(M.at(i));
    if (pts.length < 8) return null;
    const x = pts.map(p => dot(p, M.X)), z = pts.map(p => dot(p, M.F)), cx = (Math.min(...x) + Math.max(...x)) / 2, cz = (Math.min(...z) + Math.max(...z)) / 2, mid = add(add([0, y, 0], M.X, cx), M.F, cz);
    const bins = new Array(40).fill(0), bin = p => { const v = sub(p, mid), a = Math.atan2(dot(v, M.F), dot(v, M.X)); return [Math.round((a / TAU + 1) * 40) % 40, Math.hypot(dot(v, M.X), dot(v, M.F))]; };
    for (const p of pts) { const [k, r] = bin(p); bins[k] = Math.max(bins[k], r); }
    for (let k = 0; k < 40; k++) for (let j = 1; !bins[k] && j < 40; j++) bins[k] = Math.max(bins[(k + j) % 40], bins[(k - j + 40) % 40]);
    for (const e of M.others) if (e.pos && /shirt|coat|robe|gown|tee|armour|apron|skirt|belt|garment|cloth|top|trousers/.test(e.name || '')) for (let i = 0; i < e.pos.length; i += 3) { if (Math.abs(e.pos[i + 1] - y) > band) continue; const [k, r] = bin([e.pos[i], e.pos[i + 1], e.pos[i + 2]]); if (r < bins[k] * 1.45) bins[k] = Math.max(bins[k], r); }
    let soft = bins; for (let n = 0; n < 2; n++) soft = soft.map((v, k) => Math.max(v, (soft[(k + 39) % 40] + soft[(k + 1) % 40]) / 2));
    const at = a => { const f = ((a / TAU) % 1 + 1) % 1 * 40, k = Math.floor(f) % 40, r = soft[k] + (soft[(k + 1) % 40] - soft[k]) * (f - Math.floor(f)) + gap; return add(add(mid, M.X, Math.cos(a) * r), M.F, Math.sin(a) * r); };
    return { mid, at, loop: each(49, i => at(i / 48 * TAU)) };
  };
  const bone = (M, name) => M.body.bones.find(b => b.name === name), index = (M, name) => Math.max(0, M.id(name));
  const waistline = M => { const a = bone(M, 'spine1') || bone(M, 'spine2'), b = bone(M, 'pelvis'); return a ? a.head[1] * .7 + (b ? b.head[1] * .3 : a.head[1] * .3) : M.body.height * .55; };
  // A backpack on a body that is carried level: it lies on the back behind the shoulders, held by two bands round the barrel.
  const packed = (M, c, make) => {
    const a = bone(M, 'pelvis') || bone(M, 'spine1'), b = bone(M, 'chest'); if (!a || !b) return null; const along = sub(b.head, a.head), L = len(along), A = mul(along, 1 / (L || 1)); if (!L || Math.abs(A[1]) > .96) return null;
    const side = unit(cross(UP, A)), top = cross(A, side), limb = M.named(/^(humerus|radius|manus|femur|tibia|pes|toe|thigh|shin|foot|hand|wing|tail|ear|head|jaw|neck2)/), T = 36, sets = [{ pos: M.body.pos, normal: M.body.normal, body: 1 }, ...M.others.filter(e => e.pos?.length && /shell|plate|clothes_/.test(e.name || ''))];
    const hoop = (C, gap) => { const far = new Float64Array(T); for (const s of sets) for (let i = 0; i < s.pos.length / 3; i++) { if (s.body && limb[M.dom[i]]) continue; const v = sub([s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]], C); if (Math.abs(dot(v, A)) > .055 * L) continue; const x = dot(v, side), y = dot(v, top), out = s.normal ? (dot([s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2]], side) * x + dot([s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2]], top) * y) / (Math.hypot(x, y) || 1) : 1; if (out < .6) continue; const k = Math.round(Math.atan2(y, x) / TAU * T + T) % T; far[k] = Math.max(far[k], Math.hypot(x, y)); }
      if (far.filter(v => v > 0).length < T * .4) return null; for (let k = 0; k < T; k++) if (!far[k]) { let l = 1, r = 1; while (!far[(k - l + T) % T]) l++; while (!far[(k + r) % T]) r++; far[k] = -((far[(k - l + T) % T] * r + far[(k + r) % T] * l) / (l + r)); } for (let k = 0; k < T; k++) far[k] = Math.abs(far[k]); const usual = 1.2 * pct([...far], .5); for (let k = T / 2; k < T; k++) far[k] = Math.min(far[k], usual);          // not down to the foot of a folded leg
      const even = Array.from(far, (v, k) => .5 * v + .25 * (far[(k + 1) % T] + far[(k + T - 1) % T])), at = k => add(add(C, side, Math.cos(k / T * TAU) * (even[k % T] + gap)), top, Math.sin(k / T * TAU) * (even[k % T] + gap)); return { at, wide: (even[0] + even[T / 2]) / 2, line: each(T, at) }; };
    const C = mix(a.head, b.head, .74), l = hoop(C, .012 * L); if (!l) return null; const wide = .86 * l.wide, high = Math.min(.3 * L, wide * 1.15), deep = .52 * wide, o = add(M.clear(l.at(T / 4), .01 * L), top, deep * .72), bag = make(), straps = make(), f = frame(o, A, side);
    lathe(bag, f, [[.55, -high], [.9, -high * .9], [1, -high * .5], [1, high * .4], [.86, high * .8], [.45, high]], c, { sides: 48, sx: wide, sz: deep, n: 4 });
    lathe(bag, frame(add(add(o, top, deep * .85), A, -high * .3), A, side), [[.6, -high * .42], [1, -high * .3], [1, high * .22], [.6, high * .34]], dark(c, .22), { sides: 36, sx: wide * .72, sz: deep * .42, n: 4 });
    tube(bag, curve([add(add(o, side, -wide * .35), A, high * .9), add(add(o, A, high * 1.25), top, deep * .2), add(add(o, side, wide * .35), A, high * .9)], 12), .055 * wide, dark(c, .4), { sides: 6 });
    for (const s of [.55, -.55]) { const h = hoop(add(C, A, s * high), .014 * L); if (h) tube(straps, [...h.line, h.line[0]], [.075 * wide, .03 * wide], dark(c, .35), { sides: 8, up: A }); }
    const joint = index(M, 'spine2') || index(M, 'chest'); return [{ mesh: bag, gloss: .18, part: 'body', joint }, { name: 'straps', mesh: straps, gloss: .2, part: 'body', joint, bind: 'each' }];
  };
  const chestline = M => { const a = bone(M, 'chest'), n = bone(M, 'neck1') || bone(M, 'head'); return a && n ? [a.head[1], n.head[1]] : [M.body.height * .66, M.body.height * .8]; };

  return {
    eye_patch(M, c, t, make) {
      const { W, F, X, eyes, eyeY } = M; if (!eyes.length) return [];
      const eye = eyes.filter(e => dot(sub(e.at, M.c), X) < 0)[0] || eyes[0], N = unit(add(eye.dir || F, F, .6)), r = Math.max(eye.r * 1.4, .24 * W), at = M.clear(add(eye.at, N, eye.r * 1.1), .05 * W), cloth = make(), strap = make(), S = unit(cross(UP, N)), U = cross(N, S);
      cloth.loft([.02, .5, .85, 1].map(k => each(32, j => { const a = j / 32 * TAU, y = Math.sin(a) * (Math.sin(a) < 0 ? 1.1 : .8); return add(add(add(at, S, Math.cos(a) * r * k), U, y * r * k), N, (1 - k * k) * .09 * W); })), () => c);
      // The band goes round the head, rising from the patch to above the other ear.
      const way = a => unit(add(mul(F, Math.cos(a)), X, Math.sin(a))), from = Math.atan2(dot(sub(at, M.c), X), dot(sub(at, M.c), F));
      // It clears the eyes that stay open: the closer such an eye is to the patch, the steeper it rises.
      let rise = .34 * W; for (const e of eyes) if (e !== eye) { const turn = (1 - Math.cos(Math.atan2(dot(sub(e.at, M.c), X), dot(sub(e.at, M.c), F)) - from)) / 2; if (turn > .02) rise = Math.max(rise, (e.at[1] + e.r * 1.25 - at[1]) / turn); } rise = Math.min(rise, Math.max(.34 * W, M.top - at[1] - .12 * W));
      const pts = each(41, i => { const a = from + i / 40 * TAU, y = at[1] + rise * (1 - Math.cos(a - from)) / 2, d = way(a); let h = y, far = 0; for (let k = 0; k < 12 && !(far = reach(M, h, d, .2 * W)); k++) h -= .15 * W; const p = add([M.c[0], h, M.c[2]], d, (far || W) + .03 * W); return M.clear(p, .035 * W); });
      tube(strap, smoothed(pts, 3, false), [.035 * W, .035 * W], c, { sides: 6 });
      return [{ mesh: cloth, gloss: .2, two: true }, { name: 'strap', mesh: strap, gloss: .2 }];
    },
    tricorn(M, c, t, make) {
      const { f, R, need, W, sz } = seat(M, 1.05, { sink: .5 }), H = clamp(need + .08 * W, .72 * R, 1.3 * R), felt = make(), edge = make(), badge = make();
      lathe(felt, f, each(9, i => { const u = i / 8 * Math.PI / 2; return [Math.max(.001, R * 1.04 * Math.cos(u) ** .45), H * Math.sin(u) ** .8]; }), c, { sz });
      // A wide brim turned up in three places, which leaves three corners: one in front, two behind.
      const corner = a => Math.abs(Math.cos(1.5 * (a - Math.PI / 2))) ** 3, out = a => R * (1.28 + .72 * corner(a)), up = a => R * (.62 - .54 * corner(a));
      lathe(felt, f, [[R * .98, 0], [a => (R + out(a)) / 2, a => up(a) * .3], [out, up], [a => out(a) - .06 * R, a => up(a) + .07 * R], [a => (R + out(a)) / 2, a => up(a) * .3 + .11 * R], [R * .98, .1 * R]], c, { closed: true, sz, sides: 72 });
      tube(edge, each(73, i => { const a = i / 72 * TAU; return ring(f, out(a), up(a) + .04 * R, a, 1, sz); }), R * .045, t, { sides: 7, up: UP });
      const a = Math.PI / 2 - .75, spot = ring(f, out(a) * 1.02, up(a) * .7, a, 1, sz); ball(badge, spot, R * .13, t, .6);
      return [{ mesh: felt, gloss: .14, two: true }, { name: 'edge', mesh: edge, mat: 2 }, { name: 'badge', mesh: badge, gloss: .7 }];
    },
    bandana(M, c, t, make) {
      const { W, F, X, eyeY, eyeR, top } = M, brow = Math.min(top - .42 * W, eyeY + Math.max(eyeR * 2, .34 * W)), low = eyeY - .12 * W, shape = scalp(M, .07 * W, brow, low), cloth = make(); if (!shape.tri.length) return [];
      pour(cloth, shape, i => ((Math.floor(shape.pos[i * 3] / (.3 * W)) + Math.floor(shape.pos[i * 3 + 1] / (.3 * W))) % 2 + 2) % 2 ? c : dark(c, .08)); hemmed(cloth, shape, .035 * W, dark(c, .22));
      const back = mul(F, -1), y = low + .12 * W, knot = M.clear(add([M.c[0], y, M.c[2]], back, (reach(M, y, back, .3 * W) || W) + .08 * W), .1 * W); ball(cloth, knot, .14 * W, c, .8);
      for (const s of [1, -1]) tube(cloth, curve([knot, add(add(add(knot, back, .2 * W), X, s * .14 * W), UP, -.18 * W), add(add(add(knot, back, .22 * W), X, s * .34 * W), UP, -.75 * W)], 14), u => [.12 * W * (1 - .7 * u ** 2) + .002, .025 * W], c, { sides: 8, up: back });
      return [{ mesh: cloth, gloss: .1, two: true }];
    },
    beret(M, c, t, make) {
      const s = seat(M, 1.05, { sink: .42 }), { R, W, sz } = s, f = frame(add(s.f.O, s.f.U, .02 * W), unit(add(s.f.U, M.X, .22)), M.X), felt = make(), H = Math.max(.5 * R, Math.min(s.need, .8 * R));
      lathe(felt, f, [[R * .96, -.04 * R], [R * 1.05, .06 * R], [R * 1.42, .22 * R], [R * 1.46, .36 * R], [R * 1.24, H * .92], [R * .7, H * 1.12], [R * .04, H * 1.16]], c, { sz, sides: 48 });
      lathe(felt, f, [[R * 1.02, -.05 * R], [R * 1.08, .09 * R], [R * .98, .09 * R]], dark(c, .35), { sz, closed: true });
      tube(felt, [f.at(0, H * 1.12, 0), f.at(.03 * R, H * 1.34, -.02 * R)], .05 * R, c, { sides: 7 });
      return [{ mesh: felt, gloss: .08 }];
    },
    headset(M, c, t, make) {
      const { W, F, X, eyeY, c: C, top } = M, y = Math.min(eyeY, top - .5 * W), band = make(), cup = make(), mic = make(), side = s => reach(M, y, mul(X, s), .28 * W) || W;
      const put = (x, h) => add(add([C[0], h, C[2]], X, x), F, -.15 * W), sides = [side(1), side(-1)];
      const square = M.body.thing ? .45 : 1, pts = each(17, i => { const a = i / 16 * Math.PI, s = Math.cos(a), k = s > 0 ? 0 : 1; return M.clear(put(Math.sign(s) * Math.abs(s) ** square * (sides[k] + .13 * W), y + .3 * W * Math.sin(a) ** .3 + (top + .08 * W - y - .3 * W) * Math.sin(a) ** (.8 * square)), .06 * W); });          // a box has corners where a head is round
      tube(band, curve(smoothed(pts, 1, false), 40), [.06 * W, .035 * W], c, { up: F });
      const f = frame(put(-(sides[1] + .05 * W), y), mul(X, -1), F); lathe(cup, f, [[.28 * W, -.02 * W], [.34 * W, .08 * W], [.3 * W, .2 * W], [.14 * W, .24 * W]], c, { sides: 24 }); lathe(cup, f, [[.15 * W, .23 * W], [.1 * W, .27 * W]], t, { sides: 18 });
      const mouth = M.clear(add(add([C[0], y - .72 * W, C[2]], F, (reach(M, y - .72 * W, F, .3 * W) || W) + .14 * W), X, -.28 * W), .1 * W), bend = M.clear(add(add(put(-(sides[1] + .2 * W), y - .5 * W), F, .55 * W), X, .02 * W), .08 * W);
      tube(mic, curve([put(-(sides[1] + .18 * W), y - .05 * W), bend, mouth], 24), .032 * W, c, { sides: 7 }); ball(mic, mouth, .12 * W, INK, .85);
      return [{ name: 'band', mesh: band, gloss: .55 }, { mesh: cup, gloss: .7 }, { name: 'mic', mesh: mic, gloss: .4 }];
    },
    space_helmet(M, c, t, make) {
      const { W, top, F, c: C, body } = M, own = M.named(/^head$/), mid = [C[0], C[1] + .06 * W, C[2]]; let R = 0;
      for (const i of M.skull) R = Math.max(R, len(sub(M.at(i), mid)));
      R = Math.max(R * 1.09, (top - mid[1]) * 1.12);
      const glass = make(), shell = make(), ringm = make(), f = frame(mid, UP, M.X), lo = -.72;
      glass.loft(each(17, i => { const e = lo + (Math.PI / 2 - .02 - lo) * i / 16; return each(48, j => ring(f, R * Math.cos(e), R * Math.sin(e), j / 48 * TAU)); }), () => [.72, .84, .9]);
      // A white back to the helmet, the ring round its opening, and the collar it sits on.
      const back = each(11, i => { const e = lo + (Math.PI / 2 - .05 - lo) * i / 10; return each(25, j => { const a = Math.PI * (1.04 + .92 * j / 24); return ring(f, R * 1.025 * Math.cos(e), R * 1.025 * Math.sin(e), a); }); });
      shell.loft(back, () => c, { closed: false });
      tube(ringm, each(25, i => { const e = lo + (Math.PI - 2 * lo) * i / 24; return add(add(mid, UP, R * 1.03 * Math.sin(e)), M.X, R * 1.03 * Math.cos(e)); }), R * .05, c, { sides: 8, up: F });
      const y = R * Math.sin(lo), r = R * Math.cos(lo);
      lathe(ringm, f, [[r * .96, y - .2 * R], [r * 1.16, y - .16 * R], [r * 1.2, y - .02 * R], [r * 1.06, y + .05 * R], [r * .94, y + .02 * R]], c, { sides: 48, closed: true });
      tube(ringm, each(49, i => ring(f, r * 1.2, y - .09 * R, i / 48 * TAU)), R * .03, t, { sides: 7, up: UP });
      return [{ mesh: glass, mat: 3, two: true }, { name: 'shell', mesh: shell, gloss: .7, two: true }, { name: 'ring', mesh: ringm, gloss: .75 }];
    },
    judge_wig(M, c, t, make) {
      const { W, F, X, eyeY, eyeR, top } = M, brow = Math.min(top - .26 * W, eyeY + Math.max(eyeR * 2.4, .55 * W)), low = eyeY - .5 * W, shape = scalp(M, .09 * W, brow, low), wig = make(); if (!shape.tri.length) return [];
      pour(wig, shape, () => c); hemmed(wig, shape, .07 * W, c);
      // Rows of rolled curls down both sides and across the back, and two tails that hang to the shoulders.
      for (let k = 0; k < 4; k++) { const y = eyeY + .24 * W - k * .29 * W; for (const s of [1, -1]) { const pts = each(5 + k, i => { const a = Math.PI * (.36 + .60 * i / (4 + k)), d = unit(add(mul(F, Math.cos(a)), X, s * Math.sin(a))), far = reach(M, Math.max(y, eyeY - .3 * W), d, .28 * W) || W * .9; return M.clear(add([M.c[0], y, M.c[2]], d, far + .14 * W), .12 * W); }); pts.forEach((p, i) => { if (M.eyes.some(e => dot(sub(p, e.at), F) > -.2 * W || len(sub(p, e.at)) < 1.5 * e.r + .2 * W)) return; ball(wig, p, .17 * W, pale(c, (i + k) % 2 ? .05 : .4), .85); ball(wig, add(p, sub(p, [M.c[0], p[1], M.c[2]]), .14), .08 * W, c); }); } }
      for (const s of [1, -1]) { const d = unit(add(mul(F, -.75), X, s * .65)), from = M.clear(add([M.c[0], low, M.c[2]], d, (reach(M, eyeY - .3 * W, d, .3 * W) || W * .8) + .12 * W), .1 * W); for (let k = 0; k < 4; k++) ball(wig, M.clear(add(add(from, UP, -.24 * W * k), d, .03 * W * k), .1 * W), W * (.15 - .016 * k), pale(c, k % 2 ? .05 : .4), 1.1); }
      return [{ mesh: wig, gloss: .06, two: true }];
    },
    stethoscope(M, c, t, make) {
      const N = neckline(M), s = N.size, hose = make(), metal = make(), r = s * .11;
      tube(hose, N.loop(.3, r * 2), r, c, { sides: 8, up: N.up });
      const down = (u, long) => { return N.hang(add(N.surface(.3, u), N.front, r * 3), long, r * 3).map(p => M.clear(add(p, N.front, r), r * 1.6)); };
      const left = down(.75, 3.0 * s), right = down(-.75, 2.1 * s);
      tube(hose, curve(left, 30), r, c, { sides: 8 }); tube(hose, curve(right, 24), r, c, { sides: 8 });
      lathe(metal, frame(add(left[left.length - 1], N.front, r), N.front, N.side), [[s * .1, -r], [s * .3, -r * .4], [s * .3, r], [s * .22, r * 1.6], [s * .04, r * 1.8]], t, { sides: 24 });
      const end = right[right.length - 1]; for (const e of [1, -1]) { const tip = add(add(end, N.side, e * s * .14), UP, -s * .28); tube(metal, [end, tip], r * .6, t, { sides: 6 }); ball(metal, tip, r * 1.2, INK); }
      return [{ name: 'hose', mesh: hose, gloss: .45, part: 'neck', bind: 'skin' }, { mesh: metal, mat: 2, part: 'neck', bind: 'skin' }];
    },
    sash(M, c, t, make) {
      const y = waistline(M), H = M.body.height, cloth = make(), loops = [-1, 0, 1].map(k => girdle(M, y + k * .03 * H, .009 * H)); if (loops.some(l => !l)) return [];
      cloth.loft(loops.map((l, k) => l.loop), (u, v) => c);
      for (const l of [loops[0], loops[2]]) tube(cloth, l.loop, .006 * H, t, { sides: 6, up: UP });
      const a = Math.PI * .28, knot = loops[1].at(a), out = unit(sub(knot, loops[1].mid)); ball(cloth, add(knot, out, .01 * H), .028 * H, c, .8);
      for (const [dx, long] of [[.0, .24], [.035, .18]]) { const pts = each(9, i => M.clear(add(add(add(knot, out, .022 * H + .02 * H * i / 8), UP, -long * H * i / 8), M.X, dx * H * i / 8), .012 * H)); tube(cloth, curve(pts, 20), u => [.028 * H * (.7 + .5 * u), .006 * H], u => u > .85 ? t : c, { sides: 8, up: out }); }
      return [{ mesh: cloth, gloss: .35, two: true, part: 'body', joint: index(M, 'spine1') }];
    },
    sword(M, c, t, make) {
      if (M.held) {          // no waist to hang it on: drawn, and carried across the mouth
        const h = hand(M, -1); if (!h) return []; const S = h.size * M.much * (M.near && h.away ? .72 : 1), dir = h.away ? M.X : M.F, flat = h.away || UP, blade = make(), metal = make(), grip = make(), at = k => add(add(h.at, dir, k * S), flat, .025 * S);
        tube(blade, each(15, i => at(.09 + .66 * i / 14)), u => [.036 * S * (u > .82 ? (1 - u) / .18 * .95 + .05 : 1), .007 * S], STEEL, { sides: 8, up: UP });
        tube(metal, [add(at(.085), UP, -.085 * S), add(at(.085), UP, .085 * S)], .014 * S, t, { sides: 8 }); ball(metal, at(-.125), .024 * S, t); tube(grip, [at(-.11), at(.08)], .017 * S, dark(c, .3), { sides: 8 });
        return [{ mesh: blade, mat: 1, part: 'muzzle', joint: h.bone }, { name: 'brass', mesh: metal, mat: 2, part: 'muzzle', joint: h.bone }, { name: 'grip', mesh: grip, gloss: .25, part: 'muzzle', joint: h.bone }];
      }
      const y = waistline(M), H = M.body.height, belt = make(), sheath = make(), metal = make(), grip = make(), l = girdle(M, y, .01 * H); if (!l) return [];
      tube(belt, l.loop, [.016 * H, .007 * H], dark(t, .75), { sides: 8, up: UP });
      lathe(metal, frame(l.at(Math.PI / 2), unit(sub(l.at(Math.PI / 2), l.mid)), M.X), [[.026 * H, .002 * H], [.022 * H, .012 * H], [.012 * H, .014 * H]], t, { sides: 4 });
      const at = l.at(Math.PI * .03), out = unit(sub(at, l.mid)), top = add(at, out, .035 * H), dir = unit(add(add(mul(UP, -1), M.F, -.55), out, .22)), long = .38 * H;
      const along = s => M.clear(add(top, dir, s * long), .016 * H);
      tube(sheath, each(21, i => along(i / 20)), u => [.022 * H * (1 - .45 * u ** 2), .009 * H], c, { sides: 10, up: out });
      for (const s of [.04, .5, .98]) { const p = along(s); tube(metal, each(13, i => add(add(p, M.X, Math.cos(i / 12 * TAU) * .024 * H * (1 - .4 * s * s)), cross(M.X, dir), Math.sin(i / 12 * TAU) * .012 * H)), .004 * H, t, { sides: 5 }); }
      const hilt = add(top, dir, -.01 * H), side = unit(cross(dir, out));
      tube(metal, [add(hilt, side, -.055 * H), add(hilt, side, .055 * H)], .008 * H, t, { sides: 8 }); for (const e of [1, -1]) ball(metal, add(hilt, side, e * .058 * H), .012 * H, t);
      tube(metal, curve([add(hilt, side, .05 * H), add(add(hilt, dir, -.045 * H), side, .055 * H), add(hilt, dir, -.09 * H)], 14), .005 * H, t, { sides: 6 });
      tube(grip, [hilt, add(hilt, dir, -.085 * H)], .01 * H, dark(c, .3), { sides: 8 }); ball(metal, add(hilt, dir, -.095 * H), .016 * H, t);
      return [{ name: 'belt', mesh: belt, gloss: .3, part: 'body', joint: index(M, 'spine1') }, { mesh: sheath, gloss: .5, part: 'body', joint: index(M, 'pelvis') }, { name: 'brass', mesh: metal, mat: 2, part: 'body', joint: index(M, 'pelvis') }, { name: 'grip', mesh: grip, gloss: .25, part: 'body', joint: index(M, 'pelvis') }];
    },
    cape(M, c, t, make) {
      const H = M.body.height, [chest, neck] = chestline(M), top = neck - .02 * H, foot = Math.max(.12 * H, waistline(M) - .34 * H), cloth = make(), trim = make(), N = 18, K = 20;
      const widest = girdle(M, chest + .3 * (neck - chest), .014 * H); if (!widest) return [];
      // How far back the body reaches at each height: the cloth lies on it, and below the fullest part it hangs straight.
      const rows = []; let far = 0, mid = widest.mid;
      const half = len(sub(widest.at(0), widest.mid));
      const cloths = M.others.filter(e => e.pos && /cloth/.test(e.name || ''));
      for (let i = 0; i <= N; i++) { const s = i / N, y = top + (foot - top) * s; let z = 0; for (const e of cloths) for (let j = 0; j < e.pos.length; j += 3) if (Math.abs(e.pos[j + 1] - y) < .03 * H) { const v = sub([e.pos[j], e.pos[j + 1], e.pos[j + 2]], mid); if (Math.abs(dot(v, M.X)) < half * 1.3) z = Math.max(z, -dot(v, M.F)); } for (let j = 0; j < M.body.count; j += 2) { const p = M.at(j); if (Math.abs(p[1] - y) < .02 * H && Math.abs(dot(sub(p, mid), M.X)) < half) z = Math.max(z, -dot(sub(p, mid), M.F)); } far = Math.max(z + .022 * H, far); rows.push({ y, z: far + .035 * H * s, w: half * (.72 + .42 * s ** .7 + .2 * Math.min(1, s * 6) * (1 - s * .3)) }); }
      const point = (r, u, i) => { const fold = Math.sin(u * Math.PI * 4) * .014 * H * (i / N), wrap = Math.abs(u) ** 2.2 * r.z * .55 * (1 - .5 * i / N); return add(add([mid[0], r.y, mid[2]], M.X, u * r.w), M.F, -(r.z - wrap + fold)); };
      const sheet = rows.map((r, i) => each(K + 1, j => point(r, j / K * 2 - 1, i)));
      cloth.loft(sheet, () => c, { closed: false });
      tube(trim, sheet[N], .006 * H, t, { sides: 6 });
      const front = girdle(M, top - .015 * H, .016 * H), collar = [sheet[0][0], ...(front ? [front.at(Math.PI * .72), front.at(Math.PI / 2), front.at(Math.PI * .28)] : []), sheet[0][K]];
      tube(trim, curve(collar, 24), .007 * H, t, { sides: 7 }); for (const p of [sheet[0][0], sheet[0][K]]) ball(trim, p, .016 * H, t);
      return [{ mesh: cloth, gloss: .25, two: true, part: 'body', joint: index(M, 'chest') }, { name: 'trim', mesh: trim, mat: 2, part: 'body', joint: index(M, 'chest') }];
    },
    backpack(M, c, t, make) {
      const lies = M.lies && packed(M, c, make); if (lies) return lies;
      const H = M.body.height, [chest, neck] = chestline(M), y = chest + .1 * (neck - chest) - .02 * H, l = girdle(M, y, .012 * H); if (!l) return [];
      const bag = make(), straps = make(), high = .13 * H, wide = clamp(.55 * len(sub(l.at(0), l.mid)), .095 * H, .17 * H), deep = .06 * H, back = l.at(Math.PI * 1.5), o = add(back, M.F, -deep * .9), f = frame(o, UP, M.X);
      lathe(bag, f, [[.55, -high], [.9, -high * .9], [1, -high * .5], [1, high * .4], [.86, high * .8], [.45, high]], c, { sides: 48, sx: wide, sz: deep, n: 4 });
      lathe(bag, frame(add(add(o, M.F, -deep * .85), UP, -high * .35), UP, M.X), [[.6, -high * .42], [1, -high * .3], [1, high * .22], [.6, high * .34]], dark(c, .22), { sides: 36, sx: wide * .75, sz: deep * .42, n: 4 });
      tube(bag, curve([add(add(o, M.X, -wide * .35), UP, high * .9), add(o, UP, high * 1.22), add(add(o, M.X, wide * .35), UP, high * .9)], 12), .008 * H, dark(c, .4), { sides: 6 });
      for (const s of [1, -1]) { const x = s * wide * .75, at = (yy, ahead) => { const g = girdle(M, yy, .012 * H) || l; const a = Math.acos(clamp(x / (len(sub(g.at(0), g.mid)) || 1), -.9, .9)), side = s > 0 ? 0 : Math.PI; return g.at(side + (a - side) * ahead); };     // 1 in front, 0 at the side, -1 behind
        const pts = [add(add(o, M.X, x), UP, high * .75), at(neck - .025 * H, -1), M.clear(add(add([l.mid[0], neck + .005 * H, l.mid[2]], M.X, x), M.F, 0), .012 * H), at(neck - .035 * H, 1), at(chest + .1 * (neck - chest), 1), at(chest - .045 * H, .7), at(chest - .065 * H, 0), at(chest - .075 * H, -.6), add(add(o, M.X, x), UP, -high * .7)];
        tube(straps, curve(pts, 48).map(p => M.clear(p, .007 * H)), [.014 * H, .005 * H], dark(c, .35), { sides: 8, up: M.X }); }
      return [{ mesh: bag, gloss: .18, part: 'body', joint: index(M, 'chest') }, { name: 'straps', mesh: straps, gloss: .2, part: 'body', joint: index(M, 'chest') }];
    },
    magnifying_glass(M, c, t, make) {
      const h = hand(M, -1); if (!h) return []; const S = h.size, wood = make(), rim = make(), glass = make(), grip = add(add(h.at, h.out, h.wide * .5), M.F, .02 * S), up = unit(add(add(UP, M.F, .45), h.out, .25)), R = .062 * S, O = add(grip, up, .05 * S + R);
      tube(wood, [add(grip, up, -.05 * S), add(grip, up, .045 * S)], .011 * S, c, { sides: 10 }); lathe(rim, frame(add(grip, up, .042 * S), up, M.X), [[.012 * S, 0], [.015 * S, .006 * S], [.01 * S, .016 * S]], t, { sides: 14 });
      const n = unit(add(M.F, up, -dot(M.F, up))), side = cross(up, n), at = (a, k) => add(add(O, side, Math.cos(a) * R * k), up, Math.sin(a) * R * k);
      tube(rim, each(41, i => at(i / 40 * TAU, 1)), .009 * S, t, { sides: 9, up: n });
      glass.loft([.02, .5, .8, 1].map(k => each(36, j => add(at(j / 36 * TAU, k), n, (1 - k * k) * .012 * S))), () => [.62, .8, .86]);
      return [{ mesh: wood, gloss: .55, part: 'arms', joint: h.bone }, { name: 'rim', mesh: rim, mat: 2, part: 'arms', joint: h.bone }, { name: 'glass', mesh: glass, mat: 3, two: true, part: 'arms', joint: h.bone }];
    },
    // Things that tell what is going on. Held up in front, their face to whoever looks at the creature.
    alarm_clock(M, c, t, make) {
      const h = held(M); if (!h) return []; const { S, n, up, side, bone } = h, R = .072 * S, O = add(h.grip, up, R * .95), f = frame(O, n, side), at = (x, y, z) => add(add(add(O, side, x * R), up, y * R), n, z * R), shell = make(), face = make(), metal = make(), ink = make();
      lathe(shell, f, [[R * .7, -.34 * R], [R * .96, -.30 * R], [R, -.1 * R], [R, .30 * R], [R * .90, .36 * R], [R * .88, .18 * R]], c, { sides: 44 }); lathe(face, f, [[.001, .27 * R], [R * .89, .27 * R]], [.86, .84, .76], { sides: 44 });
      for (let i = 0; i < 12; i++) { const u = i / 12 * TAU, k = i % 3 ? .72 : .64; tube(ink, [at(Math.sin(u) * k, Math.cos(u) * k, .29), at(Math.sin(u) * .80, Math.cos(u) * .80, .29)], R * (i % 3 ? .028 : .05), INK, { sides: 6 }); }
      tube(ink, [at(0, 0, .32), at(-.34, .26, .32)], R * .055, INK, { sides: 6 }); tube(ink, [at(0, 0, .33), at(.12, .60, .33)], R * .04, INK, { sides: 6 }); ball(ink, at(0, 0, .33), R * .075, INK);
      for (const e of [-1, 1]) { const b = unit(add(mul(side, e * .62), up)), q = add(O, b, R * 1.02); lathe(metal, frame(q, b, n), [[R * .40, .06 * R], [R * .36, .22 * R], [R * .2, .34 * R], [.001, .38 * R]], t, { sides: 22 }); tube(metal, [add(O, b, R * .95), add(O, b, R * 1.12)], R * .05, t, { sides: 7 }); tube(metal, [at(e * .55, -.78, 0), at(e * .78, -1.18, 0)], R * .08, t, { sides: 8 }); ball(metal, at(e * .78, -1.18, 0), R * .11, t); }
      tube(metal, curve([at(-.42, 1.25, 0), at(-.3, 1.62, 0), at(.3, 1.62, 0), at(.42, 1.25, 0)], 18), R * .05, t, { sides: 7 });
      return [{ mesh: shell, gloss: .7, part: 'arms', joint: bone }, { name: 'face', mesh: face, gloss: .3, part: 'arms', joint: bone }, { name: 'hands', mesh: ink, part: 'arms', joint: bone }, { name: 'bells', mesh: metal, mat: 2, part: 'arms', joint: bone }];
    },
    phone(M, c, t, make) {
      const h = held(M, .145); if (!h) return []; const { S, n, up, side, bone } = h, w = .046 * S, H = .086 * S, d = .008 * S, O = add(h.grip, up, H * .75), f = frame(O, n, side), box = make(), screen = make(), marks = make(), put = (x, y, z) => add(add(add(O, side, x * w), up, y * H), n, z);
      lathe(box, f, [[.9, -d], [1, -d * .5], [1, d * .5], [.95, d]], c, { sides: 56, sx: w, sz: H, n: 9 }); lathe(screen, f, [[.001, d * 1.04], [.88, d * 1.04]], M.dim ? [.10, .26, .44] : [.55, .78, 1], { sides: 56, sx: w, sz: H * 1.0, n: 9 });
      for (const [x, y, k] of [[-.3, .45, .5], [.22, .12, .6], [-.3, -.22, .5]]) tube(marks, [put(x - k * .55, y, d * 1.5), put(x + k * .55, y, d * 1.5)], [H * .085, d * .3], y === .12 ? t : [.9, .93, .96], { sides: 10, up: n });
      return [{ mesh: box, gloss: .7, part: 'arms', joint: bone }, { name: 'screen', mesh: screen, ...(M.dim ? { gloss: .6 } : { mat: 7 }), part: 'arms', joint: bone }, { name: 'lines', mesh: marks, gloss: .1, part: 'arms', joint: bone }];
    },
    cup(M, c, t, make) {
      const h = held(M, .085); if (!h) return []; const { S, bone } = h, R = .046 * S, H = .092 * S, side = h.fist ? mul(M.F, -1) : h.side, O = h.fist ? add(add(h.grip, M.F, R * 1.62), UP, -.5 * H) : add(h.grip, h.n, R * .6), f = frame(O), mug = make(), drink = make(), steam = make();
      lathe(mug, f, [[.001, 0], [R * .86, 0], [R * .94, .06 * H], [R, .5 * H], [R, H], [R * .9, H], [R * .88, .84 * H]], (v, a) => c, { sides: 40 }); lathe(drink, f, [[.001, .85 * H], [R * .9, .85 * H]], [.045, .018, .008], { sides: 36 });
      tube(mug, curve([[.9, .82], [1.5, .80], [1.72, .5], [1.45, .22], [.92, .2]].map(([x, y]) => add(add(O, side, x * R), UP, y * H)), 22), R * .15, c, { sides: 9 });
      for (const [x, z, k] of [[-.35, .1, 1], [.2, -.2, 1.35], [.35, .3, .85]]) tube(steam, curve([0, .33, .66, 1].map(v => add(add(add(O, M.X, (x + .28 * Math.sin(v * 7 + x * 9)) * R), M.F, z * R), UP, H * (1.02 + v * k))), 22), u => { const r = R * .13 * Math.sin(Math.PI * Math.min(1, .12 + u * .88)); return [r, r]; }, [.80, .82, .84], { sides: 8 });
      return [{ mesh: mug, gloss: .65, part: 'arms', joint: bone }, { name: 'drink', mesh: drink, gloss: .8, part: 'arms', joint: bone }, { name: 'steam', mesh: steam, mat: 3, part: 'arms', joint: bone }];
    },
    letter(M, c, t, make) {
      const h = held(M, .10); if (!h) return []; const { S, n, up, side, bone } = h, w = .088 * S, H = .058 * S, d = .005 * S, O = add(h.grip, up, H * .8), f = frame(O, n, side), paper = make(), fold = make(), seal = make(), put = (x, y, z = 1.5) => add(add(add(O, side, x * w), up, y * H), n, z * d);
      lathe(paper, f, [[.96, -d], [1, -d * .4], [1, d * .4], [.96, d]], c, { sides: 64, sx: w, sz: H, n: 14 });
      tube(fold, [put(-.95, .92), put(0, -.12), put(.95, .92)], .0036 * S, dark(c, .45), { sides: 6 }); for (const e of [-1, 1]) tube(fold, [put(e * .95, -.92), put(e * .24, .10)], .0024 * S, dark(c, .3), { sides: 6 });
      lathe(seal, frame(put(0, -.05, 1), n, side), [[.017 * S, 0], [.018 * S, d * .7], [.012 * S, d * 1.2], [.001, d * 1.1]], t, { sides: 22 });
      return [{ mesh: paper, gloss: .1, part: 'arms', joint: bone }, { name: 'folds', mesh: fold, part: 'arms', joint: bone }, { name: 'seal', mesh: seal, gloss: .5, part: 'arms', joint: bone }];
    },
    balloon(M, c, t, make) {
      const h = held(M, .012); if (!h) return []; const { S, bone } = h, R = .115 * S, O = h.away && !h.rest ? add(add(add(h.grip, UP, .52 * S), M.X, -.26 * S), M.F, .06 * S) : add(add(add(h.grip, UP, .46 * S), h.out, .10 * S), M.F, .05 * S), f = frame(O), skin = make(), cord = make();
      lathe(skin, f, [[.001, -1.22 * R], [.10 * R, -1.16 * R], [.05 * R, -1.08 * R], ...each(13, i => { const a = -1.38 + i / 12 * 2.95; return [Math.max(.001, R * Math.cos(a) * (a < 0 ? 1 - .10 * Math.sin(-a) ** 2 : 1)), R * Math.sin(a) * (a < 0 ? 1.08 : 1)]; })], c, { sides: 40 });
      tube(cord, curve([add(O, UP, -1.2 * R), add(add(mix(O, h.grip, .55), M.X, .02 * S), UP, -.02 * S), h.grip, add(add(h.grip, UP, -.05 * S), M.F, .015 * S)], 30), .0032 * S, t, { sides: 6 });
      return [{ mesh: skin, gloss: .85, part: 'arms', joint: bone }, { name: 'cord', mesh: cord, part: 'arms', joint: bone }];
    },
    flowers(M, c, t, make) {
      const h = held(M, .15); if (!h) return []; const { S, n, up, side, bone } = h, stems = make(), heads = make(), hearts = make(), wrap = make(), rays = [[0, 1, .1], [-.52, .86, .2], [.52, .86, .2], [-.28, .72, .65], [.28, .72, .65], [0, .60, .9]];
      lathe(wrap, frame(add(h.grip, up, -.035 * S), up, side), [[h.fist ? .006 * S : .012 * S, 0], h.fist ? [.008 * S, .052 * S] : [.017 * S, .03 * S], [.05 * S, .105 * S], [.046 * S, .10 * S]], t, { sides: 26 });
      for (const [i, [x, y, z]] of rays.entries()) { const q = add(add(add(h.grip, side, x * .078 * S), up, y * .135 * S), n, z * .048 * S), look = unit(add(add(mul(up, .5), n), side, x * .8)), a = unit(cross(up, look)), b = cross(look, a), r = .021 * S; tube(stems, curve([h.grip, mix(h.grip, q, .55), q], 10), .0032 * S, [.05, .19, .04], { sides: 6 });
        for (let k = 0; k < 6; k++) { const u = k / 6 * TAU + i, d = unit(add(mul(a, Math.cos(u)), b, Math.sin(u))); lathe(heads, frame(add(add(q, d, r * .82), look, r * .12), unit(add(look, d, -.35)), d), each(6, j => { const v = j / 5 * Math.PI; return [Math.max(.0001, r * .62 * Math.sin(v)), -r * .16 * Math.cos(v)]; }), i % 2 ? c : pale(c, .4), { sides: 12, sx: 1.0, sz: .8 }); } ball(hearts, add(q, look, r * .16), r * .42, [.85, .55, .06], .7); }
      return [{ name: 'stems', mesh: stems, part: 'arms', joint: bone }, { mesh: heads, gloss: .15, part: 'arms', joint: bone }, { name: 'hearts', mesh: hearts, part: 'arms', joint: bone }, { name: 'wrap', mesh: wrap, gloss: .2, part: 'arms', joint: bone }];
    },
    bucket(M, c, t, make) {
      const h = hand(M, -1); if (!h) return []; const S = h.size, pail = make(), iron = make(), R = .075 * S, H = .12 * S;
      if (h.rest) h.at = add(h.at, UP, H + .07 * S); let O = add(h.at, h.out, h.rest ? 0 : h.wide * .3 + R * .7); O = [O[0], Math.max(.01 * S, h.at[1] - .07 * S - H), O[2]];
      for (let k = 0; k < 14; k++) { if (![[-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const p = add(add(add(O, h.out, a * R), M.F, b * R), UP, H * .7); return len(sub(M.clear(p, .004 * S), p)) > 1e-5; })) break; O = add(O, h.out, .012 * S); }
      const f = frame(O);
      lathe(pail, f, [[R * .1, .006 * S], [R * .7, 0], [R * .74, .004 * S], [R, H], [R * .93, H], [R * .7, .02 * S], [R * .1, .022 * S]], c, { sides: 40, closed: true });
      for (const [r, y] of [[R * 1.01, H], [R * .9, H * .66], [R * .78, H * .2]]) tube(iron, each(41, i => ring(f, r, y, i / 40 * TAU)), R * .07, t, { sides: 7, up: UP });
      tube(iron, curve([ring(f, R, H * .96, 0), add([O[0], h.at[1] - .025 * S, O[2]], h.out, -R * .55), [h.at[0], h.at[1] - .012 * S, h.at[2]], add([O[0], h.at[1] - .025 * S, O[2]], h.out, R * .3), ring(f, R, H * .96, Math.PI)], 28), .006 * S, t, { sides: 7 });
      return [{ mesh: pail, mat: 1, two: true, part: 'arms', joint: h.bone }, { name: 'hoops', mesh: iron, mat: 1, part: 'arms', joint: h.bone }];
    },
    book(M, c, t, make) {
      const h = hand(M, -1); if (!h) return []; const S = h.size, cover = make(), pages = make(), gold = make(), wide = .062 * S, high = .082 * S, thin = .022 * S;
      let O = h.fist ? add(add(h.at, M.F, wide * .8), UP, high * .35) : add(add(add(h.at, h.out, thin), M.F, .025 * S), UP, high * .5);
      for (let k = 0; k < 4 && !h.fist; k++) { if (![-1, 0, 1].some(a => [-1, 0, 1].some(b => { const p = add(add(add(O, M.F, a * wide), UP, b * high), h.out, -thin); return len(sub(M.clear(p, .002 * S), p)) > 1e-5; }))) break; O = add(O, h.out, .012 * S); }
      const f = frame(O, h.out, M.F), board = (y) => lathe(cover, frame(add(O, h.out, y), h.out, M.F), [[.9, -thin * .16], [1, -thin * .08], [1, thin * .08], [.9, thin * .16]], c, { sides: 56, sx: wide, sz: high, n: 12 });
      board(thin * .86); board(-thin * .86);
      lathe(pages, f, [[.93, -thin * .75], [.93, thin * .75]], [.82, .76, .6], { sides: 56, sx: wide * .97, sz: high * .96, n: 12 });
      tube(cover, [add(add(O, M.F, -wide * .94), UP, -high * .96), add(add(O, M.F, -wide * .94), UP, high * .96)], [thin * 1.0, .008 * S], c, { sides: 8, up: h.out });
      tube(gold, each(33, i => ring(frame(add(O, h.out, thin * 1.04), h.out, M.F), 1, 0, i / 32 * TAU, wide * .68, high * .72, 9)), .0028 * S, t, { sides: 5, up: h.out }); ball(gold, add(O, h.out, thin * 1.02), .014 * S, t, .4);
      return [{ mesh: cover, gloss: .3, part: 'arms', joint: h.bone }, { name: 'pages', mesh: pages, gloss: .05, part: 'arms', joint: h.bone }, { name: 'gilt', mesh: gold, mat: 2, part: 'arms', joint: h.bone }];
    },
  };
}
