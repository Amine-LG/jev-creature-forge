// The face a creature makes (library/expressions.json): two brows over the eyes and, where the body brings no mouth of its own, a mouth.
// Both are laid on the finished skin, point by point, so they fit a teapot as well as a wolf.
import { outward } from '../assembly/flesh.js';
import { measure } from './wear.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), line = n => Array.from({ length: n + 1 }, (_, i) => i / n * 2 - 1);
const UP = [0, 1, 0], INK = [.014, .011, .012], PALE = [.80, .76, .68], HOLE = [.055, .008, .012], TOOTH = [.86, .83, .74], TONGUE = [.52, .07, .09];
const luma = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];

export function look(body, ph, make) {
  const L = ph.look || ph.mouth && { mouth: { curve: .2, wide: .7 } }; if (!L || !body.eyes?.length) return []; const M = measure(body), out = [], thing = !!body.thing, F = thing ? [0, 0, 1] : M.F, X = thing ? [1, 0, 0] : M.X;
  const lay = (p, N, deep, lift) => { const from = add(p, N, -deep), d = outward([body], from, N); return d > 0 && d < deep * 4 ? add(from, N, d + lift) : null; };
  // What a face looks with: the two eyes that look ahead the most, or the single one.
  const c = [M.c[0], 0, 0], side = e => Math.sign(dot(sub(e.at, c), X)) || 1, eyes = body.eyes.filter(e => thing || e.bone === M.head), best = s => eyes.filter(e => side(e) === s && Math.abs(dot(sub(e.at, c), X)) > .2 * e.r).sort((a, b) => b.r + b.dir[2] * .4 * b.r - a.r - a.dir[2] * .4 * a.r)[0], two = [best(1), best(-1)].filter(Boolean), top = Math.max(...eyes.map(e => e.at[1])), inner = eyes.filter(e => e.at[1] > top - e.r).sort((a, b) => Math.abs(dot(sub(a.at, c), X)) - Math.abs(dot(sub(b.at, c), X))), seen = thing && eyes.length > 3 ? inner.slice(0, 2) : two.length === 2 ? two : eyes.slice(0, 1); if (!seen.length) return [];
  // On an animal the brow is a ridge of its own fur, not a line of ink.
  const face = ph.coat?.[thing ? 'flank' : 'forehead'] || [.5, .5, .5], dark = luma(face) < .05, limb = thing && ph.coat?.leg_lower, furry = ph.fine && !thing && !ph.plan?.figure, ink = L.brow?.color || (dark ? (furry ? face.map(v => v * 2.6 + .05) : PALE) : furry ? face.map(v => v * .30 + .003) : limb ? INK.map((v, i) => v * .6 + Math.min(.12, limb[i] * .22)) : INK), bushy = ph.plan?.thing?.brow ?? (furry ? .8 : 1), r0 = seen.reduce((s, e) => s + e.r, 0) / seen.length, B = L.brow;
  if (B && (B.color || r0 > .012 * body.height)) {
    const sets = new Map(); for (const e of seen) {
      if (!sets.has(e.bone)) sets.set(e.bone, make()); const m = sets.get(e.bone);
      const great = !thing && (seen.length < 2 || e.r > .30 * M.W);
      if (great) {          // a great eye leaves no forehead: the brow lies round its own lid
        const S = unit(cross(UP, e.dir)), U = cross(e.dir, S), s = seen.length > 1 ? side(e) : 1, t = e.r * .11 * (B.thick ?? 1) * bushy, tilt = B.odd && s > 0 ? -.1 : B.tilt || 0;
        const pts = line(12).map(u => { const f = u * .62 * (B.wide ?? 1), up = clamp(.86 + .20 * (B.lift || 0) + .26 * tilt * u * s + .16 * (B.arch || 0) * (1 - u * u), .45, 1.35), d = unit(add(add([0, 0, 0], S, Math.sin(f)), add([0, 0, 0].map((_, i) => e.dir[i] * Math.cos(up)), U, Math.sin(up)), Math.cos(f))), hit = outward([body], e.at, d, e.r * 1.7); return add(e.at, d, Math.max(hit, e.r * 1.04) + t * .3); });
        m.sweep(pts, q => { const k = Math.sin(Math.PI * clamp(.10 + .82 * q, 0, 1)) ** .55; return [t * .6 * k, t * k]; }, () => ink, { up: e.dir, sides: 8 }); continue;
      }
      const N = unit(add(e.dir, F, .5)), S = unit(cross(UP, N)), U = cross(N, S), s = seen.length > 1 ? side(e) : 1, r = e.r, w = r * 1.12 * (B.wide ?? 1), high = r * (1.12 + .42 * (B.lift || 0) + (B.odd && s > 0 ? .55 * B.odd : 0));
      let tilt = B.odd && s > 0 ? -.1 : B.tilt || 0; let pts = line(10).map(u => { const o = u * s, y = high + r * (.42 * tilt * o + .30 * (B.arch || 0) * (1 - u * u)); return add(add(e.at, S, u * w), U, y); });
      // Over a great eye there is little forehead left: the brow comes down to it.
      let deep = [], known = []; for (let k = 0; k < 5; k++) { if (k) pts = pts.map(p => add(p, U, -r * .17)); deep = pts.map(p => { const q = lay(p, N, r * 1.6, 0); return q ? dot(sub(q, p), N) : null; }); known = deep.filter(v => v !== null && v > -r * .9); if (known.length > 9) break; } if (known.length < 8) continue; const least = r * .25; let d = deep.map(v => Math.max(least, v ?? known.reduce((a, b) => a + b) / known.length)); for (let k = 0; k < 3; k++) d = d.map((v, i) => Math.max(v, (d[Math.max(0, i - 1)] + d[Math.min(d.length - 1, i + 1)]) / 2)); const t = r * .20 * (B.thick ?? 1) * bushy;
      // Never inside the eye or its lid: a brow that comes down in a smile rests on them.
      const ball = r * 1.10 + t * .5; d = d.map((v, i) => { const q = sub(pts[i], e.at), n = dot(q, N), room = n * n - dot(q, q) + ball * ball; return room > 0 ? Math.max(v, Math.sqrt(room) - n) : v; });
      m.sweep(pts.map((p, i) => add(p, N, d[i] + t * .25 + (B.color ? r * .045 : 0))), q => { const k = Math.sin(Math.PI * clamp(.10 + .82 * (s * (q * 2 - 1) < 0 ? 1 - (1 - q) : q), 0, 1)) ** .55; return [t * .55 * k, t * k]; }, () => ink, { up: N, sides: 8 });
    } for (const [bone, m] of sets) if (m.count) out.push({ ...m.done('worn_brows', bone, 0), own: true, part: 'eyes' });
  }
  // Eyes that look out of a plain body have no lids of their own: a cap from above, and one from below, stand in for them.
  const E = ph.plan?.eyes || {}; if (thing && ((E.open ?? 1) < 1 || (E.low ?? 1) < .9)) {
    const sets = new Map(), tone = face.map(v => Math.min(1, v * .82 + .006)); for (const e of body.eyes) {          // the lids of each eye move with that eye: a body bends between them
      if (!sets.has(e.bone)) sets.set(e.bone, make()); const m = sets.get(e.bone);
      const S = unit(cross(UP, e.dir)), U = cross(e.dir, S), R = e.r * 1.07, out = side(e), cap = (up, share, slant) => { const from = m.i.length; m.loft(Array.from({ length: 8 }, (_, k) => line(12).map(u => { const f = u * 1.45, edge = Math.asin(clamp(.80 * share - .05 + slant * .5 * u * out * up, -.5, .97)), t = (edge + (1.75 - edge) * k / 7) * up; return add(add(add(e.at, S, Math.sin(f) * R), e.dir, Math.cos(f) * Math.cos(t) * R), U, Math.cos(f) * Math.sin(t) * R); })), () => tone, { closed: false }); if (up < 0) m.flip(from); };
      if ((E.open ?? 1) < 1) cap(1, E.open, E.slant || 0); if ((E.low ?? 1) < .9) cap(-1, E.low, 0);
    } for (const [bone, m] of sets) if (m.count) out.push({ ...m.done('worn_lids', bone, 0, true), own: true, part: 'eyes' });
  }
  const Q = L.mouth, K = ph.mouth || {}; if (Q && (thing || !ph.plan?.heads?.length)) {
    const H = seen[0].face, mid = H || [seen.reduce((s, e) => s + e.at[0], 0) / seen.length, seen.reduce((s, e) => s + e.at[1], 0) / seen.length, 0], apart = seen.length > 1 ? Math.abs(seen[0].at[0] - seen[1].at[0]) : r0 * 2.6, w0 = Math.max(apart * .62, r0 * 1.5) * (K.wide ? Math.max(1, Q.wide ?? 1) * K.wide : Q.wide ?? 1), y0 = (H ? H[1] : Math.min(...(thing ? eyes : seen).map(e => e.at[1]))) - r0 * (Q.curve > 0 ? 2.25 : 2.05), front = H ? H[2] : Math.max(...seen.map(e => e.at[2])), N = F, bone = seen[0].bone;
    // The mouth ends where the front of the body ends: it is drawn in until its corners and its lowest point lie on it.
    const lies = (x, y) => { const p = [mid[0] + x, y0 + y, front], q = lay(p, N, r0 * 3.2, 0); return q && Math.abs(q[2] - front) < r0 * 2.2; }; let w = w0; for (let k = 0; k < 14 && !(lies(w * 1.04, (Q.curve || 0) * w * .4) && lies(-w * 1.04, (Q.curve || 0) * w * .4) && lies(0, -(Q.curve || 0) * w * .22 - (Q.open || 0) * w * .62)); k++) w *= .92;
    const arc = u => (Q.curve || 0) * w * .62 * (u * u - .35) + (Q.wave ? Math.sin(u * Math.PI * 2.5) * Q.wave * w * .5 : 0) + (Q.skew || 0) * w * .28 * u, at = (u, y, lift) => { const p = [mid[0] + u * w, y0 + y, front]; return lay(p, N, r0 * 3.2, lift) || lay([mid[0] + u * w * .9, y0 + y * .9, front], N, r0 * 3.2, lift) || p; };
    const m = make(), gap = (Q.open || 0) * w * .55, lip = u => gap * Math.sqrt(Math.max(0, 1 - u * u)), top = u => arc(u) + lip(u) * (Q.curve > .3 ? .08 : .5), low = u => arc(u) - lip(u) * (Q.curve > .3 ? 1.1 : .5), t = r0 * .085;
    if (gap > r0 * .1) {
      const us = line(22).map(u => u * .985), rows = 9, sheet = (a, b, lift, colour, n = rows) => { const from = m.i.length; m.loft(Array.from({ length: n + 1 }, (_, k) => us.map(u => at(u, a(u) + (b(u) - a(u)) * k / n, lift))), colour, { closed: false }); const [i, j, k] = [m.i[from], m.i[from + 1], m.i[from + 2]].map(v => [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]); if (dot(cross(sub(j, i), sub(k, i)), N) < 0) m.flip(from); };
      sheet(top, low, r0 * .03, () => HOLE); const high = u => top(u) - low(u); if (Q.tongue) sheet(u => low(u) + high(u) * .42 * Math.max(0, 1 - (u / .72) ** 2), low, r0 * .045, () => TONGUE, 4);
      const gaps = v => K.gaps && Math.floor(v * 11 + .5) % 3 !== 1 ? HOLE : Math.abs(Math.sin(v * 11 * Math.PI)) < .18 ? INK : TOOTH; if (Q.teeth === 1 && !K.gaps) sheet(top, u => top(u) - high(u) * .30, r0 * .055, () => TOOTH, 3); if (Q.teeth === 2) { sheet(u => top(u) - high(u) * .06, u => top(u) - high(u) * .47, r0 * .055, (a, v) => gaps(v), 3); sheet(u => top(u) - high(u) * .54, u => low(u) + high(u) * .06, r0 * .055, (a, v) => gaps(v), 3); }
      const rim = [...line(20).map(u => at(u, top(u), t * .6)), ...line(20).toReversed().slice(1).map(u => at(u, low(u), t * .6))]; m.sweep(rim, () => [t, t], () => ink === PALE ? PALE : INK, { up: N, sides: 7 });
      if (K.lips) m.sweep(rim, () => [t * 3.2, t * 3.2], () => K.lips, { up: N, sides: 9 });
    } else if (K.lips) for (const [k, up] of [[1, 1], [.8, -1]]) m.sweep(line(24).map(u => at(u, arc(u) + up * r0 * .13 * (1 - u * u), r0 * .06)), q => { const b = Math.sin(Math.PI * clamp(q, .03, .97)) ** .6; return [r0 * .20 * k * b, r0 * .17 * k * b]; }, () => K.lips, { up: N, sides: 10 });
    else m.sweep(line(24).map(u => at(u, arc(u), t * .5)), q => { const k = .65 + .35 * Math.sin(Math.PI * q); return [t * 1.25 * k, t * 1.25 * k]; }, () => ink, { up: N, sides: 8 });
    // Teeth that show whatever the mouth does, and threads.
    const spike = (u, y, long, thick, blunt = .06) => { const a = at(u, y, r0 * .02), b = add(add(a, UP, long), N, r0 * .10); m.sweep([0, .25, .5, .75, 1].map(k => add(add(a, sub(b, a), k), N, r0 * .10 * Math.sin(Math.PI * k))), q => [thick * (1 - q * (1 - blunt)), thick * (1 - q * (1 - blunt))], () => TOOTH, { up: N, sides: 9 }); };
    if (K.fangs) for (const u of [-.46, .46]) spike(u, top(u), -r0 * 1.25, r0 * .23);
    if (K.tusks) for (const u of [-.62, .62]) spike(u, low(u), r0 * 1.2, r0 * .27, .35);
    if (K.front) for (const s of [-1, 1]) { const x = s * r0 * .34 / w; m.sweep(line(8).map(k => at(x, top(x) - r0 * .36 * (k + 1), r0 * .06)), q => { const k = .45 + .55 * Math.sqrt(1 - q ** 5); return [r0 * .32 * k, r0 * .15 * k]; }, () => TOOTH, { up: N, sides: 14 }); }
    if (K.gaps && !Q.teeth) for (const [u, k] of [[-.5, .8], [.08, 1], [.6, .7]]) m.sweep([0, .5, 1].map(q => at(u, top(u) - r0 * .42 * k * q, r0 * .07)), () => [r0 * .13, r0 * .05], () => TOOTH, { up: N, sides: 8 });
    if (K.sewn) for (let i = 0; i < 6; i++) { const u = -.82 + i * .33, y = arc(u), d = .09, h = r0 * .34; for (const s of [-1, 1]) m.sweep([-1, 0, 1].map(k => at(u + d * k, y + h * k * s, r0 * .10)), () => [t * .8, t * .8], () => PALE, { up: N, sides: 6 }); }
    out.push({ ...m.done('worn_mouth', bone, 0, true), own: true, part: 'muzzle' });
  }
  return out;
}
