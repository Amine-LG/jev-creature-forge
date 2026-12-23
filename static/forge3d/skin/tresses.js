// Hair and beards on a human head, grown over the skull as it is measured (wear.js): a layer lifted off the scalp inside a hairline,
// with what each style adds to it. Everything is a mesh of its own, so clothes and hats go on as before. library/hair.json lists them.
import { measure } from './wear.js';
import { cut, lay } from './shell.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = k => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// The lowest the hair comes: [how far behind the eyes, how high above them], both in half widths of the head.
const LINE = [[-1, 1.22], [.25, 1.15], [.6, .95], [.95, .1], [1.1, .38], [1.55, .34], [1.85, -.35], [2.2, -.85], [3.5, -.95]];
const line = z => { let i = 1; while (i < LINE.length - 1 && LINE[i][0] < z) i++; const [a, ya] = LINE[i - 1], [b, yb] = LINE[i]; return ya + (yb - ya) * clamp((z - a) / (b - a)); };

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
  const pour = (m, shape, colour) => { const from = m.count, p = i => [shape.pos[i * 3], shape.pos[i * 3 + 1], shape.pos[i * 3 + 2]]; for (let i = 0; i < shape.pos.length / 3; i++) m.vert(p(i), shade(colour, p(i))); for (const k of shape.tri) m.i.push(from + k); };
  // A layer over the part of the skin where `field` is above zero, `thick(q, how far inside its edge)` half widths deep.
  const layer = (m, colour, field, thick, rounds = 3) => {
    const piece = cut(body, i => mine[dom[i]] ? field(of(at(i))) : -1); if (!piece.tri.length) return null;
    const off = (i, a, b, t) => { const p = add(at(a), add(at(b), at(a), -1), t), q = of(p); return (.012 + thick(q, field(q)) * (.9 + .2 * rand(a))) * W; };
    const shape = lay(body, piece, off, rounds); pour(m, shape, colour); return shape;
  };
  const ball = (m, p, r, colour, sq = 1, sides = 8) => m.solid(Array.from({ length: 6 }, (_, i) => { const t = i / 5 * Math.PI; return Array.from({ length: sides }, (_, j) => { const u = j / sides * Math.PI * 2; return add(p, [Math.cos(u) * Math.max(.02, Math.sin(t)) * r, -Math.cos(t) * r * sq, Math.sin(u) * Math.max(.02, Math.sin(t)) * r]); }); }), () => colour);
  const finish = (m, name, gloss = .22) => { if (m.count) out.push({ ...m.done(name, head, gloss, true), own: true, part: 'head', locks: true }); };

  if (hair) {
    const style = hair.style, c = hair.color, m = make(), ring = style === 'ring';
    const field = q => Math.min(q.y - line(q.z) + .03 * Math.sin(q.x * 11 + q.z * 7), ring ? Math.min(.95 - .12 * ramp(1.2, 2.4, q.z) - q.y, q.z - .75) : 9);
    const deep = { short: .085, side_parting: .13, long_hair: .14, bun: .09, curly: .13, ring: .09 }[style] ?? .09;
    const thick = (q, inside) => {
      let d = deep * ramp(0, .28, inside);
      if (style === 'side_parting') { const part = .42, sweep = ramp(part + .05, part - .5, q.x) * ramp(1.7, .2, q.z) * ramp(.9, 1.5, q.y); d = d * (1 - .7 * Math.exp(-(((q.x - part) / .07) ** 2)) * ramp(1, 1.4, q.y)) + .2 * sweep * ramp(0, .1, inside); }
      return hat && q.y > .45 ? Math.min(d, .03) : d;
    };
    const cap = layer(m, c, field, thick, style === 'side_parting' ? 2 : 3);
    if (style === 'curly' && cap) { const done = []; for (let i = 0; i < cap.pos.length / 3; i++) { const p = [cap.pos[i * 3], cap.pos[i * 3 + 1], cap.pos[i * 3 + 2]], q = of(p); if (field(q) < .08 || hat && q.y > .5 || done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < .23 * W)) continue; done.push(p); ball(m, add(p, [rand(i) - .5, rand(i + 1) - .3, rand(i + 2) - .5], .06 * W), W * (.15 + .07 * rand(i + 3)), shade(c, p).map(v => v * (.8 + .5 * rand(i + 4)))); } }
    if (style === 'bun') { const p = put(0, hat ? .15 : 1.38, hat ? 2.9 : 2.5); ball(m, p, .72 * W, shade(c, p), .88, 20);
      for (let k = 0; k < 3; k++) m.sweep(Array.from({ length: 25 }, (_, i) => { const u = i / 24 * Math.PI * 2, r = .7 * W, tip = k * 1.05 + .3; return add(p, [Math.cos(u) * r, Math.sin(u + tip) * r * .36 + (k - 1) * .06 * W, Math.sin(u) * r]); }), () => [.07 * W, .06 * W], () => shade(c, add(p, X, (k - 1) * .2 * W)), { sides: 7, up: UP }); }
    if (style === 'long_hair') {
      // A curtain from the sides and the back of the head down over the neck and shoulders, outside whatever it meets.
      const N = 44, R = 18, axis = { z: 1.15 }, pts = M.skull.map(i => of(at(i))), from = .44 * Math.PI, rows = [];
      const reach = (a, y, slab) => pts.reduce((best, q) => { const dz = q.z - axis.z, u = Math.atan2(q.x, -dz); return Math.abs(q.y - y) < slab && Math.abs(Math.atan2(Math.sin(u - a), Math.cos(u - a))) < .22 ? Math.max(best, Math.hypot(q.x, dz)) : best; }, .7);
      // Each lock follows the head down to where it is widest and then hangs from there.
      const columns = Array.from({ length: N + 1 }, (_, j) => { const a = from + (2 * Math.PI - 2 * from) * j / N, back = ramp(1.7, 2.7, a) * ramp(1.7, 2.7, 2 * Math.PI - a), high = hat ? .75 : 1.3, low = -2.3 - 1.25 * back - .35 * rand(j);
        let r = 0; return Array.from({ length: R + 1 }, (_, i) => { const t = i / R, y = high + (low - high) * t, skin = reach(a, y, .2) + deep * (.55 + .45 * ramp(0, .25, t)); r = Math.max(y > -1.2 ? skin : 0, r + (y < -1.4 ? .012 : 0));
          const wave = .05 * Math.sin(t * 7 + j * 1.3) * t, p = put(Math.sin(a) * (r + wave), y, axis.z - Math.cos(a) * (r + wave)); return y < -1 ? M.clear(p, .2 * W) : p; }); });
      for (let i = 0; i <= R; i++) rows.push(columns.map(col => col[i]));
      const s = m.count, n = N + 1; rows.forEach(row => row.forEach((p, j) => m.vert(p, shade(c, p).map(v => v * (.78 + .44 * rand(j * 3)))))); for (let i = 1; i <= R; i++) for (let j = 0; j < N; j++) { const a = s + (i - 1) * n + j, b = s + i * n + j; m.i.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    finish(m, 'hair');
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
