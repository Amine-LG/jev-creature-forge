// Hair and beards on a human head, grown over the skull as it is measured (wear.js): a layer lifted off the scalp inside a hairline,
// with what each style adds to it. Everything is a mesh of its own, so clothes and hats go on as before. library/hair.json lists them.
import { measure } from './wear.js';
import { cut, lay } from './shell.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = k => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// The lowest the hair comes: [how far behind the eyes, how high above them], both in half widths of the head.
const LINE = [[-1, 1.22], [.25, 1.15], [.6, .95], [.95, .1], [1.1, .38], [1.55, .34], [1.85, -.35], [2.2, -.85], [3.5, -.95]];
const NAPE = [...LINE.slice(0, 2), [.6, .95], [.80, .55], [.93, -.12], [1.07, -.20], [1.2, .36], [1.55, .34], [1.85, -.35], [2.2, -.66], [2.7, -.55], [3.1, -.1], [3.8, .5]];          // a person of today: short sideburns before the ears, and an end above the neck, however thick that is
const line = (z, LINE_ = LINE) => { let i = 1; while (i < LINE_.length - 1 && LINE_[i][0] < z) i++; const [a, ya] = LINE_[i - 1], [b, yb] = LINE_[i]; return ya + (yb - ya) * clamp((z - a) / (b - a)); };

export function tresses(body, ph, others, make) {
  const hair = ph.hair, beard = ph.beard; if (!hair && !beard) return [];
  const M = measure(body, others), { W, F, X, at, dom, head, eyeY } = M, UP = [0, 1, 0]; if (!M.eyes.length) return [];
  const eye = M.eyes.reduce((s, e) => add(s, e.at, 1 / M.eyes.length), [0, 0, 0]), mid = M.c[0] * X[0] + M.c[2] * X[2];
  // A point of the head as the hairline reads it: x to the side, y above the eyes, z behind them.
  const of = p => ({ x: (p[0] * X[0] + p[2] * X[2] - mid) / W, y: (p[1] - eyeY) / W, z: ((eye[0] - p[0]) * F[0] + (eye[2] - p[2]) * F[2]) / W });
  const put = (x, y, z) => { const s = mid + x * W, f = eye[0] * F[0] + eye[2] * F[2] - z * W; return [X[0] * s + F[0] * f, eyeY + y * W, X[2] * s + F[2] * f]; };
  const hat = (ph.worn || []).some(w => w.at === 'head' && w.shape !== 'headphones');
  const mine = M.named(/^(head|neck2)$/), out = [];
  const shade = (colour, p) => { const q = of(p), a = Math.atan2(q.x, q.z - 1.1), s = .55 * Math.sin(a * 41 + 2.5 * Math.sin(q.y * 4)) + .45 * Math.sin(a * 17 - q.y * 7 + q.x * 9); return colour.map(v => v * (.86 + .3 * s) + .004 * Math.max(0, s)); };
  // On a person of its own measures short hair thins out into the skin at its edge; a figure saved before keeps the edge it had.
  const own = !!ph.plan?.figure, skin = ph.coat?.forehead?.slice(0, 3) || [.4, .25, .17], fade = (c, inside) => { const k = own ? .85 * (1 - ramp(-.01, .15, inside)) : 0; return c.map((v, i) => v + (skin[i] * .92 - v) * k); };
  const pour = (m, shape, colour, field) => { const from = m.count, p = i => [shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]]; for (let i = 0; i < shape.pos.length / 3; i++) m.vert(p(i), fade(shade(colour, p(i)), field ? field(of(p(i))) : 1)); for (const k of shape.tri) m.i.push(from + k); };
  // A layer over the part of the skin where `field` is above zero, `thick(q, how far inside its edge)` half widths deep.
  const layer = (m, colour, field, thick, rounds = 3) => {
    const piece = cut(body, i => mine[dom[i]] ? field(of(at(i))) : -1); if (!piece.tri.length) return null;
    const off = (i, a, b, t) => { const p = add(at(a), add(at(b), at(a), -1), t), q = of(p); return ((own ? .003 : .012) + thick(q, field(q)) * (.9 + .2 * rand(a))) * W; };
    const shape = lay(body, piece, off, rounds); pour(m, shape, colour, field); return shape;
  };
  const ball = (m, p, r, colour, sq = 1, sides = 8) => m.solid(Array.from({ length: 6 }, (_, i) => { const t = i / 5 * Math.PI; return Array.from({ length: sides }, (_, j) => { const u = j / sides * Math.PI * 2; return add(p, [Math.cos(u) * Math.max(.02, Math.sin(t)) * r, -Math.cos(t) * r * sq, Math.sin(u) * Math.max(.02, Math.sin(t)) * r]); }); }), () => colour);
  const finish = (m, name, gloss = .22) => { if (m.count) out.push({ ...m.done(name, head, gloss, true), own: true, part: 'head', locks: true }); };

  // Short strands grow over the border of the hair, thinner and fewer towards the skin, so that it ends like hair and not like a cap.
  const strands = (m, colour, field, { count = body.count > 17000 ? 460 : 240, long = .20, wide = body.count > 17000 ? .0085 : .011, lean }) => {
    const T = body.tri, rows = []; let all = 0; for (let t = 0; t < T.length; t += 3) { const v = [T[t], T[t + 1], T[t + 2]]; if (!mine[dom[v[0]]] || !mine[dom[v[1]]] || !mine[dom[v[2]]]) continue; const f = v.map(i => field(of(at(i)))), mid = (f[0] + f[1] + f[2]) / 3; if (mid < -.10 || mid > .22) continue;
      const [a, b, c] = v.map(at), u = add(b, a, -1), w = add(c, a, -1), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], area = Math.hypot(...N); if (!(area > 0)) continue; all += area; rows.push({ v, a, u, w, f, N: N.map(x => x / area), area, t }); }
    const step = all / count; let sum = step / 2; for (const q of rows) for (sum += q.area; sum > step; sum -= step) { const s = rand(q.t + sum / step * 7.1), r = rand(q.t * 3 + sum / step * 13.7), x = Math.sqrt(s) * (1 - r), y = Math.sqrt(s) * r, p = add(add(q.a, q.u, x), q.w, y), inside = field(of(p)); if (inside < -.05 * rand(s * 91) || inside > .2) continue;
      // Along the skin, out of the hair: down at the sides and the nape, forward at the forehead, each a little its own way.
      const o = of(p), way = lean(o), d3 = add(put(way[0] + .5 * (rand(r * 77) - .5), way[1], way[2] + .5 * (rand(s * 55) - .5)), put(0, 0, 0), -1), flat = add(d3, q.N, -(d3[0] * q.N[0] + d3[1] * q.N[1] + d3[2] * q.N[2])), l = Math.hypot(...flat) || 1, D = flat.map(v => v / l), L = long * W * (.6 + .7 * rand(s * 31 + r)) * (inside < .02 ? .7 : 1), S = [q.N[1] * D[2] - q.N[2] * D[1], q.N[2] * D[0] - q.N[0] * D[2], q.N[0] * D[1] - q.N[1] * D[0]], c = shade(colour, p).map(v => v * (.75 + .4 * rand(r * 19))), from = m.count, h = wide * W * (.7 + .6 * rand(s * 13));
      for (const [k, w2, up] of [[0, .8, .010], [.5, 1, .055], [1, 0, .012]]) { const at_ = add(add(p, D, L * k), q.N, up * W); const tip = c.map((v, i) => v + (skin[i] * .85 - v) * .55 * k); m.vert(add(at_, S, -h * w2), tip); m.vert(add(at_, q.N, h * .8 * w2), tip.map(v => v * 1.15)); m.vert(add(at_, S, h * w2), tip); }
      for (const k of [0, 3]) for (const j of [0, 1, 2]) { const a = from + k + j, b = from + k + (j + 1) % 3; m.i.push(a, a + 3, b, b, a + 3, b + 3); } }
  };

  if (hair) {
    const style = hair.style, c = hair.color, m = make(), ring = style === 'ring';
    const field = q => Math.min(q.y - line(q.z, own ? NAPE : LINE) + (own ? .05 * Math.sin(q.x * 5.3 + 2 * Math.sin(q.z * 6)) + .035 * Math.sin(q.x * 13 - q.z * 11) + .02 * Math.sin(q.x * 29 + q.z * 23) : .03 * Math.sin(q.x * 11 + q.z * 7)), ring ? Math.min(.95 - .12 * ramp(1.2, 2.4, q.z) - q.y, q.z - .75) : 9);
    const deep = { short: .085, side_parting: .13, long_hair: .14, bun: .09, curly: .13, ring: .09, bob: .15, afro: .16, spiky: .07, mohawk: .018, ponytail: .07, braids: .08, snakes: .05 }[style] * (own && /^(long_hair|bob|short|side_parting)$/.test(style) ? 1.4 : 1) || .09;
    let thick = (q, inside) => {
      let d = deep * ramp(0, .28, inside);
      if (style === 'side_parting') { const part = .42, sweep = ramp(part + .05, part - .5, q.x) * ramp(1.7, .2, q.z) * ramp(.9, 1.5, q.y); d = d * (1 - .7 * Math.exp(-(((q.x - part) / .07) ** 2)) * ramp(1, 1.4, q.y)) + .2 * sweep * ramp(0, .1, inside); }
      return hat && q.y > .45 ? Math.min(d, .03) : d;
    };
    if (ph.fine && style === 'braids') { const flat = thick; thick = (q, inside) => flat(q, inside) * (hat && q.y > .45 ? 1 : 1.9 - 1.5 * Math.exp(-((q.x / .06) ** 2)) * ramp(.6, 1.2, q.y)); }          // full hair, parted in the middle
    const cap = layer(m, style === 'snakes' ? c.map(v => v * .4) : c, field, thick, style === 'side_parting' ? 2 : 3);
    if (own && cap && !ring && style !== 'mohawk' && style !== 'snakes') strands(m, c, hat ? q => q.y > .45 ? -1 : field(q) : field, { lean: q => q.z < .75 && q.y > .7 ? [.15 * Math.sign(q.x), .15, -1] : [0, -1, q.z > 1.4 ? .1 : -.25] });
    if (style === 'curly' && cap) { const done = []; for (let i = 0; i < cap.pos.length / 3; i++) { const p = [cap.pos[i * 3], cap.pos[i * 3 + 1], cap.pos[i * 3 + 2]], q = of(p); if (field(q) < .08 || hat && q.y > .5 || done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .23 * W)) continue; done.push(p); ball(m, add(p, [rand(i) - .5, rand(i + 1) - .3, rand(i + 2) - .5], .06 * W), W * (.15 + .07 * rand(i + 3)), shade(c, p).map(v => v * (.8 + .5 * rand(i + 4)))); } }
    if (style === 'afro' && cap) { const done = []; for (let i = 0; i < cap.pos.length / 3; i++) { const p = [cap.pos[i * 3], cap.pos[i * 3 + 1], cap.pos[i * 3 + 2]], q = of(p), f = field(q), room = Math.min(1, f / .5); if (f < .1 || hat && q.y > .5 || done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .17 * W)) continue; done.push(p); const o = [q.x, q.y + .1, q.z - 1.15], l = Math.hypot(...o) || 1, far = .34 * room; ball(m, put(q.x + o[0] / l * far, q.y + o[1] / l * far, q.z + o[2] / l * far), W * (.17 + .14 * room + .03 * rand(i)), shade(c, p).map(v => v * (.85 + .35 * rand(i + 4)))); } }          // a round cloud of small curls
    if (style === 'bun') { const p = put(0, hat ? .15 : 1.38, hat ? 2.9 : 2.5); ball(m, p, .72 * W, shade(c, p), .88, 20);
      for (let k = 0; k < 3; k++) m.sweep(Array.from({ length: 25 }, (_, i) => { const u = i / 24 * Math.PI * 2, r = .7 * W, tip = k * 1.05 + .3; return add(p, [Math.cos(u) * r, Math.sin(u + tip) * r * .36 + (k - 1) * .06 * W, Math.sin(u) * r]); }), () => [.07 * W, .06 * W], () => shade(c, add(p, X, (k - 1) * .2 * W)), { sides: 7, up: UP }); }
    // Locks that stand up from the scalp, and tails that hang from it.
    const scalp = !hat && (style === 'spiky' || style === 'mohawk') ? M.skull.map(i => ({ p: at(i), q: of(at(i)) })).filter(o => field(o.q) > .12) : [];
    const spike = (p, q, long, wide, lean) => { const out = [q.x, q.y + .35, q.z - 1.15], l = Math.hypot(...out) || 1, dir = put(out[0] / l + lean[0], out[1] / l + lean[1], out[2] / l + lean[2]), o = put(0, 0, 0), d = add(dir, o, -1); m.sweep([0, .35, .7, 1].map(t => add(add(p, d, (long * t - .06)), UP, -long * W * .10 * t * t)), t => [wide * W * (1 - t) ** .8 + .004 * W, wide * W * (1 - t) ** .8 + .004 * W], t => shade(c, p).map(v => v * (.75 + .5 * t)), { sides: 6, up: X }); };
    if (style === 'spiky') { const done = []; for (const { p, q } of scalp) { if (done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .19 * W)) continue; done.push(p); const k = done.length; spike(p, q, .34 + .22 * rand(k) + .14 * ramp(.6, 1.6, q.y), .13, [.3 * (rand(k + 9) - .5), .15, -.35 * ramp(1.2, .2, q.z)]); } }
    if (style === 'mohawk') { const done = [], mid = scalp.filter(o => Math.abs(o.q.x) < .22).sort((a, b) => Math.abs(a.q.x) - Math.abs(b.q.x)); for (const { p, q } of mid) { if (done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .13 * W)) continue; done.push(p); const k = done.length; spike(put(0, q.y, q.z), { ...q, x: 0 }, .62 + .16 * rand(k), .17, [0, .2, .15]); } }
    const tail = (path, wide, plait) => { const n = path.length - 1; m.sweep(path, t => { const r = wide * W * (plait ? 1 - .35 * t + .16 * Math.sin(t * n * 1.9) : Math.sin(Math.PI * Math.min(1, .18 + t * .86)) ** .7 + .02); return [r, r * .85]; }, (t, a) => shade(c, add(path[Math.round(t * n)], X, .1 * W * Math.cos(a))).map(v => v * (.85 + .3 * rand(Math.round(a * 9)))), { sides: 14, up: X, relief: (t, a) => 1 + (plait ? .10 * Math.sin(a * 2 + t * n * 1.9) : .07 * Math.sin(a * 7 + t * 5)) }); };
    if (style === 'ponytail') { const from = hat ? [0, .1, 2.35] : [0, 1.15, 2.35]; tail(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return M.clear(put(.10 * Math.sin(t * 5), from[1] + .22 * Math.sin(t * 3.1) - 3.1 * t ** 1.35, from[2] + .55 * Math.sin(Math.min(1, t * 2.2) * 1.57)), .3 * W); }), .36, false); const p = put(...from); ball(m, p, .22 * W, c.map(v => v * .4), .8, 12); }
    if (style === 'braids') for (const s of [-1, 1]) tail(Array.from({ length: 40 }, (_, i) => { const t = i / 39; return M.clear(put(s * (1.02 + .14 * Math.sin(t * 2.6)), -.35 - 3.0 * t, 1.62 - 1.0 * ramp(.15, .7, t)), .22 * W); }), ph.fine ? .29 : .19, true);
    // Living snakes all over the scalp. Each leaves it straight out, bends away in an S and lifts its head, which is flat, wider than its neck and has two eyes.
    if (style === 'snakes') {
      const roots = [], all = M.skull.map(i => ({ p: at(i), q: of(at(i)) })).filter(o => field(o.q) > .10 && (!hat || o.q.y < .45)), O = put(0, .25, 1.15);
      // The roots stand as far from each other as they can, the first one above the forehead: no side of the head is bare.
      const gap = o => roots.reduce((n, r) => Math.min(n, Math.hypot(o.p[0] - r.p[0], o.p[1] - r.p[1], o.p[2] - r.p[2])), 9e9); if (all.length) roots.push(all.reduce((a, o) => Math.abs(o.q.x) + Math.abs(o.q.z - .5) < Math.abs(a.q.x) + Math.abs(a.q.z - .5) ? o : a)); while (all.length && roots.length < 18) roots.push(all.reduce((a, o) => gap(o) > gap(a) ? o : a));
      const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      roots.forEach(({ p, q }, k) => {
        const r = n => rand(k * 7 + n), out = unit(add(add(p, O, -1), UP, .25 * W)), side = unit(cross(out, Math.abs(out[1]) > .85 ? F : UP)), over = unit(cross(side, out)).map((v, i, a) => a[1] * (out[1] > .6 ? -1 : 1) < 0 ? -v : v), s = r(1) < .5 ? -1 : 1, low = ramp(.85, .1, q.y), long = (1.95 + .75 * r(2)) * (1 - .22 * low) * W, bend = (.30 + .12 * r(3)) * W, N = 40;
        const path = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), wave = Math.sin(t * Math.PI * 2.1 + .3) * ramp(0, .25, t), c = add(add(p, out, long * t * (1 - .12 * t) - .10 * W), side, s * bend * wave); return M.clear(add(add(c, over, bend * .55 * Math.sin(t * 4.2 + r(4) * 6) * ramp(.05, .4, t)), UP, (.34 * ramp(.55, 1, t) - low * (1.5 * t * t - .55 * ramp(.6, 1, t))) * W), .24 * W); });          // those low on the head hang beside the neck
        const tone = [[1, 1, 1], [1.7, 1.15, .55], [.75, .8, .8], [1.35, 1.35, .9]][k % 4], thick = (.205 + .04 * r(5)) * W, neck = .80, green = c.map((v, i) => v * tone[i]);
        // Scales light and dark by turns, dark bands across the back, a pale belly. The back is the side that is seen: outwards on the upright ones, upwards on the others.
        const paint = (t, a, n, j) => { const w = a * Math.PI * 2, row = (n + j) % 2 ? 1 : -1, back = Math.max(0, Math.cos(w)), under = .8 * ramp(-.72, -.98, Math.cos(w)), band = ramp(.1, .6, Math.sin(t * 38 + k)) * back; return green.map((v, i) => (v * (1.1 + .34 * row) * (1 - .6 * band)) * (1 - under) + [.40, .42, .16][i] * under); };
        const body_ = t => { const head = Math.exp(-(((t - .915) / .052) ** 2)), slim = 1 - .42 * ramp(0, neck, t), end = Math.sqrt(Math.max(0, 1 - ramp(.95, 1, t) * .96)); return [thick * (slim * (.92 + .42 * head)) * end, thick * (slim * (.92 + 1.25 * head)) * end]; };
        m.sweep(path, body_, paint, { sides: 12, up: over });
        // The eyes sit on the head as the body has turned by then; a red forked tongue comes out in front.
        let a = over; const along = i => unit(add(path[Math.min(N - 1, i + 1)], path[Math.max(0, i - 1)], -1)); for (let i = 0; i < N; i++) { const T = along(i); a = unit(add(a, T, -(a[0] * T[0] + a[1] * T[1] + a[2] * T[2]))); }
        const e = Math.round(.93 * (N - 1)), T = along(N - 1), b = cross(T, a), R = body_(e / (N - 1)), tip = path[N - 1];
        for (const u of [-1, 1]) { ball(m, add(add(path[e], b, u * R[1] * .72), a, R[0] * .62), thick * .25, [.85, .62, .04], 1, 7); m.sweep([0, .5, 1].map(t => add(add(tip, T, (.30 * t - .03) * W), b, u * .07 * W * t * t)), t => [.018 * W * (1 - .6 * t), .018 * W * (1 - .6 * t)], () => [.45, .01, .02], { sides: 5, up: a }); }
      });
    }
    if (style === 'long_hair' || style === 'bob') {
      // A curtain from the sides and the back of the head down over the neck and shoulders, outside whatever it meets.
      const N = 44, R = 18, axis = { z: 1.15 }, heads = M.skull.map(i => of(at(i))), high = heads.reduce((t, q) => Math.max(t, q.y), 0), pts = [...heads, ...(own ? M.ears.map(i => of(at(i))).filter(q => q.y < high) : [])], crown = pts.reduce((t, q) => Math.max(t, q.y), 0), from = .44 * Math.PI, rows = [];          // hair that hangs covers the ears
      const reach = (a, y, slab) => pts.reduce((best, q) => { const dz = q.z - axis.z, u = Math.atan2(q.x, -dz); return Math.abs(q.y - y) < slab && Math.abs(Math.atan2(Math.sin(u - a), Math.cos(u - a))) < .22 ? Math.max(best, Math.hypot(q.x, dz)) : best; }, .7);
      // Each lock follows the head down to where it is widest and then hangs from there.
      const columns = Array.from({ length: N + 1 }, (_, j) => { const a = from + (2 * Math.PI - 2 * from) * j / N, edge = Math.min(j, N - j), back = ramp(1.7, 2.7, a) * ramp(1.7, 2.7, 2 * Math.PI - a), high = hat ? .75 : own ? Math.min(1.3, crown - .28) : 1.3, low = (style === 'bob' ? (own ? -1.12 : -1.35) - .12 * rand(j) : -2.3 - 1.25 * back - .35 * rand(j)) + (own ? .5 * (1 - ramp(0, 5, edge)) - (style === 'bob' ? .1 : .25) * rand(j * 7 + 3) : 0);
        let r = 0; return Array.from({ length: R + 1 }, (_, i) => { const t = i / R, y = high + (low - high) * t, skin = reach(a, y, .2) + deep * (own ? (.5 + .9 * ramp(0, .28, t)) * (.2 + .8 * ramp(0, 7, Math.min(j, N - j))) : .55 + .45 * ramp(0, .25, t)); r = Math.max(y > -1.2 ? skin : 0, r + (y < -1.4 ? .012 : 0));
          const wave = .05 * Math.sin(t * 7 + j * 1.3) * t, b = own && edge < 4 ? a + (j < N / 2 ? 1 : -1) * (1 - edge / 4) * (.10 * Math.sin(t * 9 + j) + .16 * t * t) : a, p = put(Math.sin(b) * (r + wave), y, axis.z - Math.cos(b) * (r + wave)); return y < -1 ? M.clear(p, .2 * W) : p; }); });
      for (let i = 0; i <= R; i++) rows.push(columns.map(col => col[i]));
      const s = m.count, n = N + 1; rows.forEach(row => row.forEach((p, j) => m.vert(p, shade(c, p).map(v => v * (.78 + .44 * rand(j * 3)))))); for (let i = 1; i <= R; i++) for (let j = 0; j < N; j++) { const a = s + (i - 1) * n + j, b = s + i * n + j; if (own) m.i.push(a, b, a + 1, a + 1, b, b + 1); else m.i.push(a, a + 1, b, a + 1, b + 1, b); }          // turned outwards, so that the light falls on it
    }
    finish(m, 'hair', style === 'snakes' ? .36 : .22);          // scales shine a little
  }
  if (beard) {
    const c = beard.color, m = make(), long = beard.style === 'long_beard';
    // Under the nose, over the jaw and up into the sideburns; the mouth stays free.
    const field = q => { const side = Math.abs(q.x), top = -.98 + .95 * ramp(.3, 1.15, q.z) * ramp(.4, .9, side), mouth = Math.hypot(side / .44, (q.y + 1.19) / .14) - 1; return Math.min(top - q.y + .03 * Math.sin(q.x * 13 + q.z * 9), q.y + 2.35, 1.2 - q.z - .25 * ramp(-.5, -1.6, q.y), q.z < .5 ? mouth : 9); };
    layer(m, c, field, (q, inside) => (.07 + (long ? .2 : .11) * ramp(-1.25, -1.8, q.y)) * ramp(0, .22, inside), 2);
    if (long) { const chin = M.skull.map(i => of(at(i))).filter(q => Math.abs(q.x) < .2 && q.y < -1.3 && q.y > -2.35 && q.z < .6).reduce((a, q) => Math.min(a, q.z), 9);
      // One broad, ragged fall from the jaw to a point on the chest.
      if (chin < 9) { const fall = Array.from({ length: 12 }, (_, i) => { const t = i / 11, p = put(0, -1.6 - 2.1 * t, chin + .22 - .3 * Math.sin(t * Math.PI)); return { t, o: of(i > 2 ? M.clear(p, .2 * W) : p) }; });
        m.solid(fall.map(({ t, o }) => Array.from({ length: 30 }, (_, j) => { const u = j / 30 * Math.PI * 2, lock = 1 + .13 * Math.sin(u * 9 + t * 5) + .08 * Math.sin(u * 15 - t * 11), wide = Math.max(.03, .78 * (1 - t ** 1.7)) * lock, deep = Math.max(.02, .24 * (1 - t ** 2)) * lock;
          return put(Math.cos(u) * wide, o.y - .22 * t * Math.max(0, Math.sin(u * 9)), o.z + .12 - Math.sin(u) * deep + .35 * Math.cos(u) ** 2 * (1 - t)); })), (s, f, r, j) => shade(c, put(Math.cos(f * Math.PI * 2), -2 - 2 * s, .2)).map(v => v * (.8 + .4 * rand(j * 7)))); } }
    finish(m, 'beard');
  }
  return out;
}
