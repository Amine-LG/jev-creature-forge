// More pieces for a machine: what it can have in its face, on and beside its head, on its chest, on its back and behind it. Many are borrowed from animals.
// Like trim.js: every function gets the workshop of robot.js and puts its pieces there; sizes come from the library, no option is known by name.
import { TAU, add, arch, ball, cross, cutout, hose, mix, rounded, smooth, soft, swept, turned, unit } from './solids.js';
const HEAD = 0, EARS = 3, BODY = 5, HORNS = 11, BACK = 14, Y = [0, 1, 0], Z = [0, 0, 1], X = [1, 0, 0];
// What there is in each place, so that others can make room for it (plate.js, trim.js).
export const PLACES = {
  head: ['antenna', 'beacon', 'dish', 'nose', 'burst', 'star', 'tall_ears', 'spout', 'chimney', 'antlers', 'spire', 'rotor', 'halo', 'bulb', 'comb', 'domes', 'horn'],
  back: ['key', 'jets', 'rocket', 'cape', 'wings', 'panels', 'shell', 'bat', 'gauze', 'quills', 'tanks'], chest: ['dial', 'lamps', 'grille', 'heart', 'clock', 'porthole', 'vents', 'wave', 'buttons'],
  tail: ['fluke', 'plug', 'brush', 'sting', 'strands', 'curl', 'ridge', 'fan', 'fin', 'screw', 'club', 'tuft', 'plume'],
};
const leaf = (long, wide, thick, { tip = .30, low = .55 } = {}) => cutout(soft([[0, 0], [wide * low, long * .04], [wide, long * .45], [wide * (tip + .35), long * .82], [0, long], [-wide * (tip + .35), long * .82], [-wide, long * .45], [-wide * low, long * .04], [0, 0]], 4), { low: -thick / 2, high: thick / 2, cut: thick * .35, both: true });

// --- in its face -----------------------------------------------------------------------------------------------------------------
// Everything sits under the lights of its eyes, on the lower part of the window.
export function faces(w) {
  const { o, b, at, q0, head, hs, S, fine, M } = w, y = .600 - (q0.low - .032) * .72, z = .116, on = { bone: head, part: HEAD }, foot = (r, q = 1) => b.put(turned(rounded([[r * .8, -.012], [r * 1.10, -.012, .003], [r * 1.10, .010, .004], [r * .9, .014]], fine), { sides: S(48), last: false }), { ...on, at: at(0, y, z), z: Z, size: hs * q, mat: M.JOINT });
  const line = (pts, r, mat, more = {}) => b.put(hose(soft(pts.map(p => at(p[0], y + p[1], z + p[2])), 7), t => r(t) * hs, { sides: S(30) }), { ...on, mat, ...more });
  if (o.beak) { const q = o.beak; foot(.034 * q); line([[0, .004, 0], [0, .010 * q, .034 * q], [0, .002, .066 * q], [0, -.026 * q, .086 * q], [0, -.040 * q, .084 * q]], t => .0345 * q * (1 - t ** 1.5) ** .8 + .0010, M.ACCENT); line([[0, -.010 * q, 0], [0, -.014 * q, .030 * q], [0, -.022 * q, .056 * q]], t => .0250 * q * (1 - t ** 1.8) ** .8 + .0010, M.STEEL); }
  // The bill flares at the lip. The muzzle grows narrower towards its nose.
  if (o.bill || o.snout) {
    const q = o.bill || o.snout, h = Math.min(q, (q0.low - .032) * 11.6), D = { ...on, at: at(0, y, z), size: [hs * q, hs * h, hs * q] };
    const lip = (wide, top, low, lift, length, mat) => {
      const warp = ([x, v, d]) => { const t = d / length; return o.bill ? [x * (.74 + .26 * smooth(.15, .88, t)), lift + v * (1.34 - .54 * t) + .008 * (2 * t - 1) ** 2, d] : [x * (1 - .26 * t), lift + v * (1.12 - .34 * t) - .014 * t, d]; };
      b.put(swept(arch({ wide, top, low, n: 2.4, m: 3.4 }), rounded([[-.015, 0], [length * .75, 0, .018], [length * .95, .005, .014], [length, .016, .006], [length, .034]], fine), { sides: S(56), warp }), { ...D, mat });
    };
    if (o.bill) {
      lip(.078, .024, .008, .009, .126, M.ACCENT); lip(.067, .005, .006, -.005, .114, M.RUBBER); lip(.071, .006, .014, -.016, .115, M.ACCENT);
      for (const s of [1, -1]) b.put(ball(.007, S(20), [1, .65, 1.5]), { ...D, at: at(s * .023 * q, y + .042 * h, z + .029 * q), mat: M.JOINT });
    } else {
      lip(.070, .036, .024, .009, .132, M.SHELL); lip(.060, .006, .006, -.019, .114, M.RUBBER); lip(.061, .008, .020, -.030, .103, M.ACCENT);
      b.put(ball(.026, S(36), [1.29, .87, .86]), { ...D, at: at(0, y + .017 * h, z + .130 * q), mat: M.RUBBER });
      for (const s of [1, -1]) b.put(ball(.0055, S(20), [1, .9, .8]), { ...D, at: at(s * .014 * q, y + .019 * h, z + .149 * q), mat: M.JOINT });
    }
  }
  if (o.trunk) {          // a hose of rings, with two short tusks
    const q = o.trunk, reach = Math.max(0, (Math.max(w.K.top, w.K.low) + .040) / hs - z - .047 * q), path = soft([[0, .004, -.010], [0, .006, .040], [0, -.034, .076], [0, -.092, .084], [0, -.142, .074], [0, -.172, .092], [0, -.166, .124]].map(([a, c, d]) => at(a, y + c * q, z + d * q + reach * smooth(0, .072, d))), 12);
    const chain = w.gear.trunk = [], n = path.length - 1;
    for (let i = 0; i < 4; i++) {
      const a = i * n / 4, end = a + n / 4, id = w.bone('trunk.' + i, chain.at(-1) ?? head, path[a], path[end]); chain.push(id);
      const start = Math.max(0, a - 1), radius = t => (.0335 - .0185 * t) * q * hs * (1 + .055 * Math.sin(t * 19 * TAU));
      b.put(hose(path.slice(start, end + 1), t => radius((start + t * (end - start)) / n), { sides: S(30) }), { ...on, bone: id, mat: M.SHELL });
    }
    b.put(ball(.0125 * q * hs, S(20), [1, 1, .5]), { ...on, bone: chain.at(-1), at: path.at(-1), mat: M.RUBBER });
    for (const s of [1, -1]) b.put(hose(soft([[.040, -.012, -.004], [.062, -.030, .044], [.074, -.022, .086], [.078, .009, .112]].map(([a, c, d]) => at(a * s * q, y + c * q, z + d * q)), 6), t => .013 * q * hs * (1 - t ** 1.6) + .0008, { sides: S(18) }), { ...on, mat: M.DIAL });
  }
  if (o.disc) { const q = o.disc; b.put(swept(arch({ wide: .040 * q, top: .031 * q, n: 2.2 }), rounded([[-.010, .006], [.030 * q, .001, .01], [.036 * q, 0, .006], [.042 * q, .005, .004], [.0425 * q, .012]], fine), { sides: S(52) }), { ...on, at: at(0, y, z), z: Z, size: hs, mat: M.ACCENT }); for (const s of [1, -1]) b.put(ball(.0078 * q, S(18), [.85, 1.35, .4]), { ...on, at: at(s * .0145 * q, y, z + .0425 * q), size: hs, mat: M.INK }); }
  if (o.bristles) {
    const q = o.bristles; foot(.024, q);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const t = i / 6, p = (x, h, d) => [s * x * q, h * q, d * q];
      line([p(.002, .009 - .019 * t, .014), p(.036, .020 - .050 * t, .029), p(.084, .001 - .032 * t, .025), p(.122 - .013 * t, .030 - .050 * t, .032)], u => .009 * q * (1 - .92 * u ** 3), i % 3 ? M.JOINT : M.INK);
    }
    b.put(ball(.019 * hs * q, S(24)), { ...on, at: at(0, y + .014 * q, z + .028 * q), mat: M.ACCENT });
  }
  if (o.whiskers) {
    const q = o.whiskers, p = (x, v, d) => at(x * q, y + v * q, z + d * q);
    b.put(ball(.021 * q, S(26), [1.2, .82, .9]), { ...on, at: p(0, .014, .047), size: hs, mat: M.ACCENT });
    for (const s of [1, -1]) {
      b.put(ball(.033 * q, S(30), [1.08, .85, 1]), { ...on, at: p(s * .027, -.009, .021), size: hs, mat: M.SHELL });
      for (const up of [-1, 0, 1]) {
        const path = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return p(s * (.037 + (.184 - .011 * up * up) * t), -.009 + up * (.010 + .036 * t) + .018 * t * (1 - t), .044 + .017 * t - .036 * t * t); });
        b.put(hose(path, t => (.0052 - .0025 * t) * hs * q, { sides: 10 }), { ...on, mat: M.DIAL }); b.put(ball(.0052 * hs * q, S(14)), { ...on, at: path.at(-1), mat: M.ACCENT });
      }
    }
  }
  if (o.jaw) {          // a big lower jaw of steel with a row of teeth
    const q = o.jaw, wide = Math.min(.092, q0.wide * .60) * q, D = { ...on, at: at(0, y - .026, z), z: Z, size: hs }; b.put(swept(arch({ wide, top: .015 * q, low: .024 * q, n: 3.2, m: 2.4 }), rounded([[-.014, 0], [.026, 0, .006], [.038, .010, .006], [.039, .020]], fine), { sides: S(60) }), { ...D, mat: M.ACCENT });
    const n = 6; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * wide * .78; b.put(turned(rounded([[wide * .135, 0], [wide * .115, .014, .003], [.0015, .029, .001], [0, .029]], fine), { sides: S(16) }), { ...on, at: at(x, y - .013, z + .021 - .010 * (x / wide) ** 2), z: Y, size: hs * q, mat: M.STEEL }); } for (const s of [1, -1]) b.put(turned(rounded([[0, -.004], [.0095, -.004], [.0095, .005, .003], [0, .006]], fine), { sides: S(24) }), { ...on, at: at(s * wide * .97, y - .028, z + .008), z: [s, 0, 0], size: hs, mat: M.STEEL });
  }
  if (o.round_nose) { foot(.020 * o.round_nose); b.put(ball(.0235 * o.round_nose, S(36)), { ...on, at: at(0, y, z + .026 * o.round_nose), size: hs, mat: M.RED }); }
}

// --- on its head: each gives back how high it stands --------------------------------------------------------------------------------
export function tops(w) {
  const { o, b, at, q0, head, hs, S, fine, M, bone, gear } = w, top = .600 + q0.top, on = { bone: head, part: HORNS }; let high = 0; const roof = x => .600 + q0.top * (1 - Math.min(.98, Math.abs(x)) ** q0.n) ** (1 / q0.n);
  if (o.antlers) for (const s of [1, -1]) {
    const q = o.antlers, x = q0.wide * .42, foot = [x, roof(.42) - .008, -.030], p = (a, c, d) => at(s * (foot[0] + a * q), foot[1] + c * q, foot[2] + d * q), rod = (pts, r) => b.put(hose(soft(pts, 6), t => r * q * hs * (1 - .72 * t ** 1.4), { sides: S(18) }), { ...on, mat: M.ACCENT }); high = Math.max(high, .200 * q);
    rod([p(-.004, -.012, 0), p(.026, .040, -.012), p(.062, .092, -.018), p(.072, .148, -.004), p(.050, .196, .014)], .0125); rod([p(.022, .034, -.010), p(.030, .060, .026), p(.022, .092, .044)], .0082); rod([p(.060, .090, -.018), p(.096, .112, -.012), p(.114, .146, 0)], .0082); rod([p(.072, .140, -.006), p(.092, .166, -.016), p(.098, .194, -.014)], .0068);
    b.put(turned(rounded([[.014, -.012], [.021, -.008, .003], [.020, .006, .004], [.013, .009]], fine), { sides: S(28), first: false, last: false }), { ...on, at: p(0, 0, 0), z: unit([s * .4, 1, 0]), size: hs * q, mat: M.JOINT });
  }
  if (o.spire) {          // one long horn with a groove that winds round it
    const q = o.spire, foot = at(0, .600 + q0.top * .90, .062), D = unit([0, 1, .52]), L = .175 * q * hs, V = unit([0, -D[2], D[1]]); high = Math.max(high, .130 * q); b.put(turned(rounded([[.026, -.022], [.028, 0, .006], [.022, .010, .006], [.0190, .012]], fine), { sides: S(36), last: false }), { ...on, at: foot, z: D, size: hs * q, mat: M.JOINT }); b.put(turned([[.0195, -.01], [.0195, .012], [.0012, .175], [0, .176]], { sides: S(32) }), { ...on, at: foot, z: D, size: hs * q, mat: M.STEEL });
    const n = S(90); b.put(hose(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = .0195 * (1 - t * .92) * hs * q, a = t * 5 * TAU; return add(add(add(foot, D, (.05 + .93 * t) * L), X, Math.cos(a) * r), V, Math.sin(a) * r); }), t => .0040 * hs * q * (1 - .75 * t), { sides: 10 }), { ...on, mat: M.ACCENT });
  }
  if (o.rotor) {          // three blades that turn (gears.js)
    const q = o.rotor, foot = at(0, top, -.012), mast = .058 * q * hs, hub = add(foot, Y, mast), id = gear.rotor = bone('rotor', head, hub, add(hub, Y, .02)); high = Math.max(high, .085 * q); b.put(turned(rounded([[.032, -.014], [.032, .004, .004], [.012, .012, .006], [.0075, .058], [0, .058]], fine), { sides: S(36) }), { ...on, at: foot, z: Y, size: hs * q, mat: M.JOINT });
    b.put(turned(rounded([[.015, -.006], [.017, .004, .003], [.010, .014, .005], [0, .017]], fine), { sides: S(32) }), { bone: id, part: HORNS, at: hub, z: Y, size: hs * q, mat: M.STEEL }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, d = [Math.sin(a), 0, Math.cos(a)]; b.put(leaf(.150, .021, .0052, { tip: .55, low: .4 }), { bone: id, part: HORNS, at: add(hub, d, .008 * hs * q), y: d, z: unit([Math.cos(a) * .30, 1, -Math.sin(a) * .30]), size: hs * q, mat: M.ACCENT }); }
  }
  if (o.halo) { const q = o.halo, c = at(0, top + .064 * q, -.010), n = S(72), R = .088 * q * hs; high = Math.max(high, .121 * q); b.put(hose(Array.from({ length: n + 1 }, (_, i) => add(c, [Math.sin(i / n * TAU) * R, -.55 * Math.cos(i / n * TAU) * R, .835 * Math.cos(i / n * TAU) * R])), .0085 * q * hs, { sides: S(16), lids: false }), { ...on, mat: M.LAMP }); }
  if (o.bulb) {
    const q = o.bulb, D = { ...on, at: at(0, top, -.012), z: Y, size: hs * q }; high = Math.max(high, .125 * q); b.put(turned(rounded([[.036, -.016], [.036, .004, .004], [.024, .008, .004], ...[0, 1, 2].flatMap(i => [[.0235, .010 + i * .009], [.0262, .0145 + i * .009, .003]]), [.021, .040], [0, .040]], fine), { sides: S(40) }), { ...D, mat: M.STEEL }); b.put(turned(rounded([[.0200, .038], [.0230, .050, .010], [.0410, .082, .020], [.0360, .108, .020], [.0180, .122, .012], [0, .125]], fine), { sides: S(44), first: false }), { ...D, mat: M.LAMP });
  }
  if (o.domes) for (const s of [-1, 1]) {
    const q = o.domes, x = Math.max(.072 * q, q0.wide * .53), c = at(s * x, roof(x / q0.wide) + .012 * q, .023), D = { ...on, at: c, z: unit([s * .18, .08, 1]), size: hs * q };
    high = Math.max(high, .08 * q);
    b.put(ball(.067, S(44)), { ...D, mat: M.SHELL });
    b.put(turned(rounded([[.052, .024], [.052, .052, .012], [.034, .069, .010], [0, .072]], fine), { sides: S(44) }), { ...D, mat: M.ACCENT });
    b.put(ball(.031, S(36), [1, 1.07, .6]), { ...D, at: add(c, D.z, .068 * D.size), mat: M.INK });
    b.put(ball(.009, S(16)), { ...D, at: add(add(c, D.z, .084 * D.size), [-.009, .012, 0], D.size), mat: M.LAMP });
  }
  if (o.horn) {
    const q = o.horn, D = { ...on, at: at(0, top, -.025), size: hs * q }; high = Math.max(high, .174 * q);
    b.put(hose(soft([[0, -.018, 0], [0, .046, 0], [0, .080, .016], [0, .092, .056]], 7), .021, { sides: S(28) }), { ...D, mat: M.STEEL });
    b.put(turned(rounded([[.036, -.012], [.036, .012, .004], [.020, .020]], fine), { sides: S(36) }), { ...D, z: Y, mat: M.JOINT });
    const bell = { ...D, at: add(D.at, [0, .09, .047], D.size), z: unit([0, .18, 1]) };
    b.put(turned(rounded([[.023, 0], [.026, .054, .024], [.044, .090, .020], [.074, .107, .006], [.074, .120, .004], [.060, .120, .004], [.034, .096], [.016, .053]], fine), { sides: S(56) }), { ...bell, mat: M.ACCENT });
    b.put(turned([[.017, .050], [.041, .101], [.035, .100], [0, .066]], { sides: S(44) }), { ...bell, mat: M.JOINT });
  }
  if (o.comb) {          // upright plates from its forehead over the back of its head
    const q = o.comb, n = 7; high = Math.max(high, .125 * q); for (let i = 0; i < n; i++) { const t = i / (n - 1), z = .072 - .148 * t, u = Math.max(0, (-z - .006) / .126), sn = Math.min(1, u ** (1 / .86)), drop = .176 * (1 - Math.sqrt(1 - sn * sn) ** .86), tall = (.064 + .055 * Math.sin(Math.PI * (.15 + .75 * t))) * q, d = unit([0, 1, -.30 - 1.5 * u ** 3]); b.put(leaf(tall + .02, .024 * q, .019, { tip: .2 }), { ...on, at: at(0, top - Math.min(drop, q0.top * .9) - .014, z), y: d, z: X, size: hs, mat: i % 2 ? M.SHELL : M.ACCENT }); }
  } return high;
}

// --- at the sides of its head -------------------------------------------------------------------------------------------------------
export function besides(w) {
  const { o, b, at, q0, head, hs, S, fine, M } = w, on = { bone: head, part: EARS }, edge = u => q0.top * (1 - u ** q0.n) ** (1 / q0.n);
  if (o.round_ears) for (const s of [1, -1]) { const q = o.round_ears, u = .80, p = at(s * (q0.wide * u + .016 * q), .600 + edge(u) + .020 * q, -.020), D = { ...on, at: p, z: unit([s * .16, .05, 1]), size: hs * q }; b.put(turned(rounded([[0, -.012], [.046, -.012, .010], [.056, 0, .008], [.052, .009, .004], [.041, .0085, .003], [.038, .002], [0, .002]], fine), { sides: S(52) }), { ...D, mat: M.SHELL }); b.put(turned(rounded([[.0385, -.002], [.034, .0045, .003], [0, .0060]], fine), { sides: S(44), first: false }), { ...D, mat: M.ACCENT }); }
  const earBone = (s, p) => {
    const root = [p[0] * s, p[1], p[2]], id = w.bone(s > 0 ? 'flap.L' : 'flap.R', head, root, add(root, o.sails ? X : Y, o.sails ? s * .09 * hs : -.1 * hs));
    (w.gear.ears ||= []).push({ bone: id, side: s, sail: !!o.sails }); return id;
  };
  if (o.sails) for (const s of [1, -1]) {          // broad thin ears like sails
    const q = o.sails, rim = soft([[-.016, .042], [.055, .099], [.126, .086], [.154, .024], [.134, -.052], [.082, -.103], [.034, -.074], [-.016, -.034], [-.016, .042]], 5), curve = (x, y) => 2.8 * x * x + 1.8 * y * y - .67 * x;
    const p = at(q0.wide * .96, .606, .022), D = { ...on, bone: earBone(s, p), at: p, size: hs * q, mirror: s < 0 }, n = rim.length - 1, rings = [0, .25, .5, .75, 1], pane = turned([...rings.map(r => [r, -.003]), ...rings.reverse().map(r => [r, .003])], { sides: n, first: false, last: false });
    pane.P = pane.P.map(([u, v, z], i) => { const [x, y] = mix([.062, 0], rim[n - i % n], Math.hypot(u, v)); return [x, y, z + curve(x, y)]; }); b.put(pane, { ...D, mat: M.ACCENT });
    const rod = (line, r) => b.put(hose(line.map(([x, y]) => [x, y, curve(x, y)]), r, { sides: S(16) }), { ...D, mat: M.SHELL });
    rod(rim, .011); for (const i of [10, 15, 20, 25]) rod(soft([[0, 0], [rim[i][0] * .55, rim[i][1] * .4], rim[i]], 6), .0066);
  }
  if (o.floppy) for (const s of [1, -1]) {          // long ears that hang down beside its face
    const q = o.floppy, p = at(q0.wide, .600 + edge(.86), .016), D = { ...on, at: p, size: hs * q, mirror: s < 0 };
    b.put(hose([at(q0.wide * .77, .600 + edge(.86), .016), p], .013 * hs * q, { sides: S(18) }), { ...on, mirror: s < 0, mat: M.STEEL });
    b.put(ball(.023, S(24)), { ...D, mat: M.JOINT });
    const ear = leaf(.193, .054, .026, { tip: .51, low: .20 });
    ear.P = ear.P.map(([x, y, z]) => [x, y, z + .042 * Math.sin(y * 12)]);
    b.put(ear, { ...D, bone: earBone(s, p), y: [.16, -1, .13], z: unit([.78, .21, .62]), mat: M.ACCENT });
  }
  if (o.mane && o.cords) {
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const q = o.mane, u = i / 5, z = .040 - .022 * i, x = q0.wide, y = .600 + edge(.80) - .016 * u;
      const path = [[x * .69, y, z], [x + .012, y - .012, z], [x + .032, .628, z - .022], [x + .018, .580, z - .064], [x + .060 * q, .535 - .038 * u, z - .082], [x + .079 * q, .563 - .047 * u, z - .114]];
      b.put(hose(soft(path.map(([a, h, d]) => at(s * a, h, d)), 6), t => hs * (.012 + .004 * q) * (1 - .94 * t ** 4), { sides: S(18) }), { ...on, mat: [M.SHELL, M.ACCENT, M.WATER][i % 3] });
    }
  } else if (o.mane) {          // two rings of plates round its face, like the hair of a lion
    const loaf = arch(q0), crowned = PLACES.head.some(k => o[k]), floor = .600 - q0.low + .026, ceiling = .600 + q0.top * .63;
    for (const [z, n, long, wide, mat, turn] of [[-.018, 22, .064, .0225, M.ACCENT, 0], [-.052, 22, .082, .0245, M.SHELL, .5]]) for (let i = 0; i < n; i++) {
      const t = (i + turn) / n, [x, y] = loaf(t), e = loaf(t + .004), f = loaf(t - .004), d = unit([e[1] - f[1], f[0] - e[0], 0]), base = .600 + y - d[1] * .018;
      const width = Math.min(wide * o.mane, Math.hypot(e[0] - f[0], e[1] - f[1]) / (.016 * n)), room = d[1] < 0 ? base - floor : crowned ? ceiling - base : Infinity;
      const l = Math.min(long * o.mane + .018, (room - width - .004) / Math.max(.01, Math.abs(d[1])));
      if (l > .042) b.put(leaf(l, width, .0075), { ...on, at: at(x - d[0] * .018, base, z), y: unit([d[0], d[1], -.30]), z: unit([d[0] * .30, d[1] * .30, 1]), size: hs, mat });
    }
  }
  if (o.bolts) for (const s of [1, -1]) { const q = o.bolts, D = { ...on, at: at(s * (q0.wide - .012), .580, -.020), z: [s, 0, 0], size: hs * q }; b.put(turned(rounded([[0, 0], [.034, 0], [.034, .018, .003], [.012, .020], [.012, .052], [.028, .053, .002], [.028, .070, .004], [0, .071]], fine), { sides: S(36) }), { ...D, mat: M.STEEL }); b.put(swept(arch({ wide: .023, top: .023, n: 5 }), rounded([[.028, .001], [.0285, 0, .002], [.041, 0, .002], [.042, .004]], fine), { sides: S(32) }), { ...D, mat: M.ACCENT }); }
}

// --- on its chest ------------------------------------------------------------------------------------------------------------------
export function fronts(w) {
  const { o, b, up, front, chest, S, fine, M } = w, q = o.clock || o.porthole || o.vents || o.wave || o.buttons || 1, n = unit([0, o.heart ? .10 : .06, 1]), D = { at: [0, up(.388), (o.heart ? .0785 : .082) + front], z: n, bone: chest, part: BODY, size: q }, yy = unit(add(Y, n, -n[1])), at_ = (x, y, h = 0) => add(add(add(D.at, X, x * q), yy, y * q), n, h * q), put = (g, mat, more = {}) => b.put(g, { ...D, mat, ...more });
  const rim = (r, mat = M.STEEL) => put(turned(rounded([[r * .68, -.004], [r, -.004, .002], [r, .009, .005], [r * .83, .0105, .002], [r * .81, .004]], fine), { sides: S(60), last: false }), mat), frame = (wide, top, mat = M.JOINT) => put(swept(arch({ wide, top, n: 5 }), rounded([[-.008, 0], [.0060, 0, .003], [.0060, .0055, .002], [.0018, .0075], [.0018, .012]], fine), { sides: S(60), first: false }), mat);
  if (o.heart) { const shape = k => soft([[0, -.032], [.018, -.016], [.034, .004], [.032, .022], [.017, .029], [.0, .017], [-.017, .029], [-.032, .022], [-.034, .004], [-.018, -.016], [0, -.032]].map(p => p.map(v => v * k)), 5); put(cutout(shape(1.28 * o.heart), { low: -.006, high: .0060, cut: .003 }), M.STEEL); put(cutout(shape(o.heart), { low: 0, high: .0120, cut: .005 }), M.LAMP); }
  if (o.clock) {
    rim(.044, M.ACCENT); put(turned([[.036, .0035], [0, .0042]], { sides: S(52), first: false }), M.DIAL); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, big = i % 3 === 0, l = big ? .0080 : .0045; put(swept(arch({ wide: big ? .0016 : .0010, top: l / 2, n: 8 }), [[-.0008, 0], [.0008, 0]], { sides: 12 }), M.INK, { at: at_(Math.sin(a) * (.0325 - l / 2), Math.cos(a) * (.0325 - l / 2), .0048), y: unit(add(yy.map(v => v * Math.cos(a)), X, Math.sin(a))) }); }
    for (const [a, l, r] of [[-.98, .0170, .0025], [1.05, .0250, .0018]]) { const d = unit(add(yy.map(v => v * Math.cos(a)), X, Math.sin(a))); put(swept(arch({ wide: r, top: l / 2, n: 3 }), [[-.0008, 0], [.0010, 0]], { sides: 16 }), M.INK, { at: add(add(D.at, d, l * .42 * q), n, .0062 * q), y: d }); } put(turned(rounded([[.0042, .004], [.0042, .0085, .002], [0, .009]], fine), { sides: S(18) }), M.RED);
  }
  if (o.porthole) {
    put(turned(rounded([[.030, -.008], [.048, -.008, .003], [.048, .015, .004], [.035, .016, .002], [.034, .006]], fine), { sides: S(60), last: false }), M.STEEL);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; put(ball(.0033, 12), M.JOINT, { at: at_(Math.sin(a) * .041, Math.cos(a) * .041, .0156) }); }
    put(turned([[.036, .006], [0, .006]], { sides: S(52), first: false }), M.INK);
    const wave = soft([[-.034, .009], [-.017, .013], [0, .008], [.017, .012], [.034, .009]], 4);
    put(cutout([...wave, ...Array.from({ length: 25 }, (_, i) => [.035 * Math.cos(i / 24 * Math.PI), -.035 * Math.sin(i / 24 * Math.PI)])], { low: .006, high: .008 }), M.WATER);
    put(hose(wave.map(([x, y]) => [x, y, .009]), .0014, { sides: 8 }), M.DIAL);
    put(ball(.011, S(24), [1.22, .76, .35]), M.ACCENT, { at: at_(.002, -.009, .009) }); put(cutout([[-.009, -.009], [-.021, .000], [-.021, -.018]], { low: .008, high: .011 }), M.ACCENT);
    put(ball(.0022, 12), M.INK, { at: at_(.009, -.008, .012) }); for (const [x, y, r] of [[.019, -.003, .0024], [.023, .004, .0034]]) put(ball(r, 12), M.DIAL, { at: at_(x, y, .009) });
  }
  if (o.vents) { frame(.050, .034, M.ACCENT); put(swept(arch({ wide: .042, top: .026, n: 5 }), [[.0016, 0], [.0018, 0]], { sides: S(44) }), M.INK); for (let i = 0; i < 7; i++) put(swept(arch({ wide: .0026, top: .0262, n: 4 }), rounded([[-.002, 0], [.0085, 0, .0015], [.0085, .001]], fine), { sides: S(24) }), M.STEEL, { at: at_((i - 3) * .0118, 0) }); }
  if (o.wave) { frame(.052, .031); put(swept(arch({ wide: .045, top: .024, n: 5 }), [[.0016, 0], [.0018, 0]], { sides: S(44) }), M.INK); put(hose([[-.040, 0], [-.026, 0], [-.020, .006], [-.014, -.004], [-.008, .018], [0, -.017], [.006, .009], [.012, 0], [.040, 0]].map(([x, y]) => [x, y, .0040]), .0018, { sides: 8 }), M.LAMP); }
  if (o.buttons) { frame(.044, .036, M.STEEL); put(swept(arch({ wide: .037, top: .029, n: 5 }), [[.0016, 0], [.0018, 0]], { sides: S(44) }), M.JOINT); [M.RED, M.LAMP, M.ACCENT, M.DIAL, M.ACCENT, M.RED, M.LAMP, M.DIAL, M.ACCENT].forEach((mat, i) => put(turned(rounded([[.0074, 0], [.0074, .0080, .003], [0, .0092]], fine), { sides: S(22) }), mat, { at: at_((i % 3 - 1) * .0205, (1 - Math.floor(i / 3)) * .0178, .0010) })); }
}

// --- on its back --------------------------------------------------------------------------------------------------------------------
export function backs(w) {
  const { o, b, up, K, behind, chest, S, fine, M, bone, gear } = w, on = { bone: chest, part: BACK }, z0 = -.078 - behind, mount = () => b.put(swept(arch({ wide: .050, top: .024, n: 4 }), rounded([[-.010, .003], [.012, .003, .005], [.016, .010]], fine), { sides: S(48) }), { ...on, at: [0, up(.402), z0], z: [0, 0, -1], mat: M.JOINT });
  if (o.panels) {          // two dark sails that drink the sun
    const q = o.panels; mount(); for (const s of [1, -1]) { const m = { ...on, mirror: s < 0 }, root = [.030, up(.390), z0 - .016], a = unit([1, .33, -.65]), n = unit([.10, .22, -1]), v = unit(add(Y, n, -n[1])); b.put(hose([root, add(root, a, .05 * q), add(root, a, .180 * q)], .0085, { sides: S(18) }), { ...m, mat: M.STEEL });
      const c = add(root, a, .180 * q), x = unit(cross(n, add(v, X, .30))), P = { ...m, at: c, z: n, y: cross(x, n), size: q }; b.put(swept(arch({ wide: .090, top: .066, n: 9 }), rounded([[-.005, .002], [-.004, 0, .002], [.004, 0, .002], [.005, .002]], fine), { sides: S(60) }), { ...P, mat: M.JOINT }); for (const f of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.put(swept(arch({ wide: .0262, top: .0280, n: 9 }), rounded([[.0048, 0], [.008, 0, .001], [.0082, .002]], fine), { sides: S(28), first: false }), { ...P, at: add(add(c, x, (i - 1) * .0570 * q), P.y, (j - .5) * .0610 * q), z: n.map(k => k * f), y: P.y, mat: M.WATER }); }
  }
  if (o.shell && o.spiral) {
    const q = o.shell, c = [0, up(.348), z0 - .052 * q], D = { ...on, at: c, size: q }; mount();
    b.put(ball(.104, S(64), [1.06, 1, .68]), { ...D, mat: M.SHELL });
    const coil = Array.from({ length: S(144) + 1 }, (_, i) => {
      const t = i / S(144), r = .005 + .095 * t, a = t * TAU * 1.85 + .55;
      return [1.06 * r * Math.cos(a), r * Math.sin(a), -.070 * Math.sqrt(1 - (r / .104) ** 2)];
    });
    b.put(hose(coil, t => .007 + .013 * t, { sides: S(24) }), { ...D, mat: M.ACCENT });
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10; b.put(ball(.007, S(16)), { ...D, at: add(c, [.110 * Math.sin(a), .103 * Math.cos(a), 0], q), mat: M.STEEL }); }
  } else if (o.shell) {          // a high dome of plates
    const q = o.shell, W = K.wide * 1.12 * q, H = .112 * o.body * q, deep = (.072 + K.low * .25) * q, c = [0, up(.366), -K.low * .55], p = (a, r) => { const x = Math.sin(r) * Math.cos(a), y = Math.sin(r) * Math.sin(a), z = Math.cos(r); return { at: [c[0] + x * W, c[1] + y * H, c[2] - z * deep * 1.05], z: unit([x / W, y / H, -z / deep]) }; };
    b.put(swept(arch({ wide: W, top: H, n: 2.1 }), rounded([[-.016, .006], [-.014, -.006, .004], [.006, -.006, .006], ...Array.from({ length: S(18) + 1 }, (_, i) => { const a = i / S(18) * Math.PI / 2; return [.006 + deep * Math.sin(a), Math.min(W, H) * (1 - Math.cos(a)) * .999]; })], fine), { sides: S(88) }), { ...on, at: c, z: [0, 0, -1], mat: M.SHELL });
    const tile = (e, r) => b.put(turned(rounded([[r * .98, -.012], [r, .004, .003], [r * .80, .0095, .004], [0, .0125]], fine), { sides: 6 }), { ...on, at: e.at, z: e.z, mat: M.ACCENT }); tile(p(0, 0), .034 * q); for (let i = 0; i < 6; i++) tile(p(i / 6 * TAU + TAU / 12, .74), .0275 * q); for (let i = 0; i < 12; i++) tile(p(i / 12 * TAU, 1.22), .0165 * q);
  }
  if (o.quills) {          // stiff needles, longer towards the middle
    const q = o.quills, rows = 7; for (let j = 0; j < rows; j++) { const v = j / (rows - 1), n = 8 + j % 2, y = up(.300 + .128 * v); for (let i = 0; i < n; i++) { const u = (i / (n - 1) * 2 - 1) * .92, x = u * K.wide * (v > .85 ? .86 : 1), z = -(K.low * .98) * (1 - Math.abs(u) ** K.n) ** (1 / K.n) * (v < .2 ? .80 : v > .85 ? .88 : 1), L = (.082 - .026 * Math.abs(u)) * (.8 + .4 * v) * q, d = unit([u * .85, -.10 + .75 * v, -1]); b.put(turned([[.0050, -.012], [.0052, .010], [.0010, L], [0, L + .001]], { sides: 10 }), { ...on, at: [x, y, z], z: d, mat: (i + j) % 3 ? M.STEEL : M.ACCENT }); } }
  }
  if (o.tanks) {          // two bottles of gas with a hose over the shoulder
    const q = o.tanks, x = .040 * Math.max(1, K.wide / .098) * q, R = .0335 * q, y = up(.300), H = Math.min(.134 * o.body * q, w.neckAt.y - y - .059); for (const s of [1, -1]) { const D = { ...on, at: [s * x, y, z0 - .028 * q], z: Y }; b.put(turned(rounded([[0, -.012], [R * .7, -.010, .008], [R, .010, .012], [R, H * .82, .018], [R * .72, H * .97, .012], [R * .30, H], [0, H]], fine), { sides: S(44) }), { ...D, mat: M.ACCENT }); b.put(turned(rounded([[R * .30, H - .002], [R * .30, H + .010], [R * .55, H + .011, .002], [R * .55, H + .022, .003], [0, H + .023]], fine), { sides: S(28) }), { ...D, mat: M.STEEL }); for (const t of [.22, .68]) b.put(turned(rounded([[R * .98, H * t - .006], [R * 1.05, H * t - .006, .001], [R * 1.05, H * t + .006, .001], [R * .98, H * t + .006]], fine), { sides: S(44), first: false, last: false }), { ...D, mat: M.JOINT }); }
    b.put(hose(soft([[-x, y + H + .014, z0 - .028 * q], [-x * .3, y + H + .036, z0 - .052 * q], [x * .6, y + H + .034, z0 - .052 * q], [x, y + H + .014, z0 - .028 * q]], 6), .0055 * q, { sides: S(14) }), { ...on, mat: M.RUBBER }); mount();
  }
  // Wings of skin between long fingers, or four clear ones. They beat like those of plates (gears.js).
  if (o.bat || o.gauze) { gear.vanes = []; mount();
    const hinge = Math.min(z0 - .036, -.147 * w.hs);
    b.put(swept(arch({ wide: .040, top: .013, n: 4 }), [[hinge, 0], [z0, 0]], { sides: S(32) }), { ...on, at: [0, up(.396), 0], mat: M.JOINT });
    for (const s of [1, -1]) {
    const q = o.bat || o.gauze, root = [.034, up(.396), hinge], end = add(root, [.21 * q, .10 * q, -.05 * q]), id = bone(`vane${s > 0 ? '.L' : '.R'}`, chest, [root[0] * s, root[1], root[2]], [end[0] * s, end[1], end[2]]), m = { bone: id, part: BACK, mirror: s < 0 }, F = { ...m, at: root, z: unit([-.34, 0, -1]), y: Y, size: q }; gear.vanes.push({ bone: id, side: s }); b.put(ball(.0165 * q, S(24)), { ...m, at: root, mat: M.STEEL });
    const flat = (pts, r, mat, h = 0) => { const V = unit([1, 0, -.34]); b.put(hose(soft(pts.map(([x, y]) => add(add(add(root, V, x * q), Y, y * q), F.z, h)), 5), t => r * q * (1 - .55 * t), { sides: S(14) }), { ...m, mat }); };          // y of the piece is up, x runs outwards
    if (o.bat) {
      const J = [.085, .112], tips = [[.245, .062], [.205, -.052], [.128, -.104], [.052, -.100]], edge = []; tips.forEach((t, i) => { edge.push(t); const e = tips[i + 1]; if (e) edge.push([(t[0] + e[0]) / 2 - .020, (t[1] + e[1]) / 2 + .026]); }); const line = [[0, .006], J, ...edge, [.004, -.040], [0, .006]].map(([x, y]) => [-x, y]);
      b.put(cutout(line, { low: -.0022, high: .0022, cut: .0010, both: true }), { ...F, mat: M.ACCENT }); flat([[0, .004], [.045, .070], J], .0125, M.STEEL); tips.forEach(t => flat([J, [(J[0] + t[0]) / 2 + .012, (J[1] + t[1]) / 2 + .010], t], .0066, M.SHELL)); b.put(ball(.0125 * q, S(22)), { ...m, at: add(add(root, unit([1, 0, -.34]), J[0] * q), Y, J[1] * q), mat: M.JOINT }); flat([J, [J[0] - .002, J[1] + .020], [J[0] + .012, J[1] + .034]], .0055, M.STEEL);
    } else if (o.painted) {
      for (const [upper, outline, spots] of [
        [true, [[0, 0], [.085, .102], [.247, .185], [.286, .150], [.268, .067], [.20, .014], [.068, -.012]], [[.212, .107, .037], [.154, .087, .015], [.235, .052, .012]]],
        [false, [[0, 0], [.175, .002], [.224, -.047], [.192, -.119], [.123, -.155], [.075, -.133]], [[.145, -.077, .036], [.098, -.060, .014]]]
      ]) {
        const shape = soft([...outline, outline[0]], 5), D = { ...F, at: add(root, F.z, upper ? .009 * q : -.009 * q) };
        const layer = (k, h, mat) => b.put(cutout(shape.map(([x, y]) => [-k * x - (1 - k) * .145, k * y + (1 - k) * (upper ? .075 : -.065)]), { low: -h, high: h, cut: .001, both: true }), { ...D, mat });
        layer(1, .004, M.INK); layer(.82, .005, upper ? M.SHELL : M.ACCENT);
        for (const [x, y, r] of spots) {
          const at = add(add(D.at, unit([1, 0, -.34]), x * q), Y, y * q);
          for (const [k, h, mat] of [[1, .006, M.INK], [.69, .007, M.WATER], [.36, .008, M.LAMP]]) b.put(turned([[r * k, -h], [r * k, h]], { sides: S(28) }), { ...D, at, mat });
        }
      }
    } else for (const [a, long, wide] of [[.39, .295, .045], [-.32, .220, .039]]) {
      const y = add([0, Math.sin(a), 0], unit([1, 0, -.34]), Math.cos(a)), D = { ...F, y }, pane = leaf(long, wide, .004, { tip: .50, low: .22 });
      b.put(pane, { ...D, mat: M.WATER });
      const vein = (pts, r, mat) => b.put(hose(soft(pts.map(([x, t]) => [x * wide, long * t, 0]), 4), t => r * (1 - .35 * t), { sides: 10 }), { ...D, mat });
      vein([[0, 0], [.13, .4], [0, .99]], .005, M.JOINT);
      for (const k of [-1, 1]) {
        vein([[0, 0], [.22 * k, .04], [k, .45], [.85 * k, .82], [0, 1]], .005, M.STEEL);
        for (const t of [.19, .41, .63]) vein([[.10, t], [.64 * k, t + .10], [.87 * k, t + .19]], .0034, M.STEEL);
      }
    }
  } }
}

// --- behind it: the lines these tails run along, and their pieces (trim.js puts the bones there) --------------------------------------
export const RUNS = { plume: [[0, 0], [-.018, -.060], [-.038, -.131], [-.023, -.205], [.020, -.269], [.092, -.307]], fan: [[0, 0], [.004, -.036], [.024, -.060]], fin: [[0, 0], [-.004, -.060], [-.002, -.118], [.006, -.172], [.014, -.216]], screw: [[0, 0], [-.004, -.050], [.004, -.098]], club: [[0, 0], [-.014, -.060], [-.012, -.120], [.012, -.176], [.046, -.224]], tuft: [[0, 0], [.004, -.018], [.010, -.036]] };
export function behinds(w, { line, ids, way, q }) {
  const { o, b, S, fine, M, bone, gear } = w, tip = line.at(-1), last = ids.at(-1), T = { part: 8 }, up = unit([0, -way[2], way[1]]), flip = up[1] < 0 ? up.map(v => -v) : up, rings = (R, n = ids.length) => ids.slice(0, n).forEach((id, i) => { const d = add(line[i + 1], line[i], -1), L = Math.hypot(...d), r = R(i) * q, e = R(i + 1) * q; b.put(ball(r * .86, S(28)), { ...T, at: line[i], bone: id, mat: M.JOINT }); b.put(turned(rounded([[r * .55, L * .10], [r, L * .13, .004], [e * 1.10, L * .97, .004], [e * .5, L]], fine), { sides: S(44) }), { ...T, at: line[i], z: d, bone: id, mat: M.SHELL }); });
  if (o.fan) {          // a great wheel of long plates, each with an eye
    rings(() => .0165); const back = unit([0, .20, 1]), fan = gear.fan = [], n = 13; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.75, d = unit([Math.sin(a), Math.cos(a) + .10, -.22 * Math.cos(a)]), L = (.285 - .045 * Math.abs(a / 1.4) ** 2) * q, F = { ...T, at: add(tip, back, -.008 * (i % 2) * q), y: d, z: back }; F.bone = bone(`feather.${i}`, last, F.at, add(F.at, d, L)); fan.push({ bone: F.bone, a, back }); b.put(leaf(L, .0300 * q, .0060 * q, { tip: .62, low: .14 }), { ...F, mat: i % 2 ? M.SHELL : M.ACCENT });
      for (const [r, h, mat] of [[.0165, .0030, M.STEEL], [.0100, .0052, M.LAMP]]) for (const s of [1, -1]) b.put(turned(rounded([[r * q, 0], [r * q, (h + .002) * q, .001], [0, (h + .0025) * q]], fine), { sides: S(22), first: false }), { ...T, bone: F.bone, at: add(F.at, d, L * .80), z: back.map(v => v * s), mat }); } b.put(ball(.0270 * q, S(28), [1.3, 1, .8]), { ...T, bone: last, at: tip, mat: M.JOINT });
  } else if (o.fin) {          // a fish's: rings, and two lobes that stand upright
    rings(i => .036 - .0066 * i); const lobe = soft([[0, -.012], [.024, .010], [.066, .052], [.104, .100], [.062, .086], [.022, .070], [0, .056], [-.018, .066], [-.050, .076], [-.084, .084], [-.054, .044], [-.020, .008], [0, -.012]], 4); b.put(cutout(lobe, { low: -.0075, high: .0075, cut: .0035, both: true }), { ...T, at: tip, z: X, y: way, bone: last, size: q, mat: M.ACCENT });
    b.put(cutout(soft([[-.046, 0], [.030, 0], [-.030, .062], [-.052, .066], [-.046, 0]], 4), { low: -.006, high: .006, cut: .0025, both: true }), { ...T, at: add(mix(line[1], line[2], .5), Y, .022 * q), z: [1, 0, 0], y: Y, bone: ids[1], size: [q, q, q], mat: M.ACCENT });
  } else if (o.screw) {          // the screw of a ship, on a short shaft (gears.js turns it)
    ids.forEach((id, i) => b.put(hose([line[i], mix(line[i], line[i + 1], .5), line[i + 1]], .0135 * q, { sides: S(24) }), { ...T, bone: id, mat: i ? M.STEEL : M.JOINT })); const id = gear.screw = bone('screw', last, tip, add(tip, way, .02)); gear.screwAxis = way; b.put(turned(rounded([[.012, -.014], [.021, -.010, .004], [.021, .008, .006], [0, .034]], fine), { sides: S(32) }), { ...T, bone: id, at: tip, z: way, size: q, mat: M.ACCENT });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, d = unit(add(X.map(v => v * Math.cos(a)), flip, Math.sin(a))), e = unit(add(X.map(v => -v * Math.sin(a)), flip, Math.cos(a))); b.put(leaf(.092, .034, .0062, { tip: .70, low: .30 }), { ...T, bone: id, at: add(tip, d, .010 * q), y: d, z: unit(add(way, e, .62)), size: q, mat: M.STEEL }); }
  } else if (o.plume) {
    const r = [.021, .035, .054, .061, .046, .002];
    ids.forEach((id, i) => {
      const end = i === ids.length - 1, D = { ...T, bone: id, mat: end ? M.DIAL : M.SHELL };
      b.put(hose([line[i], mix(line[i], line[i + 1], .5), line[i + 1]], t => q * (r[i] + (r[i + 1] - r[i]) * (end ? t ** 1.8 : t)), { sides: S(32) }), D);
      b.put(ball(r[i] * q, S(32)), { ...D, at: line[i] });
    });
  } else if (o.club) {          // a stiff tail with a heavy ball full of spikes
    rings(i => .032 - .0050 * i); const c = add(tip, way, .030 * q); b.put(ball(.040 * q, S(44)), { ...T, bone: last, at: c, mat: M.ACCENT }); for (let i = 0; i < 18; i++) { const y = 1 - (i + .5) / 18 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r]; if (d[0] * way[0] + d[1] * way[1] + d[2] * way[2] < -.75) continue; b.put(turned(rounded([[.0098, .034], [.0092, .042, .002], [.0008, .064], [0, .064]], fine), { sides: S(16) }), { ...T, bone: last, at: c, z: d, size: q, mat: M.STEEL }); }
  } else {          // a soft ball like that of a rabbit
    b.put(ball(.0300 * q, S(32)), { ...T, bone: last, at: tip, mat: M.WOOL }); for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 26 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; b.put(ball(.0125 * q, S(16)), { ...T, bone: last, at: add(tip, [Math.cos(a) * r, y, Math.sin(a) * r], .0265 * q), mat: M.WOOL }); }
  }
}
