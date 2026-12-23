// A face of its own (library/forms.json): the sculpted head is pushed into another shape, and what no sculpt has (a leaf on the
// nose, feelers round the mouth, jaws from the side, a row of horns) is grown onto it. All lengths are shares of the head.
import { add, mul, normals, sub, unit } from './pose.js';
import { REGION, Sheet } from './grown.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (v, from, to) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// F: the way the face looks, X: its side, h1: where the head begins. Eyes move with the skin they sit in.
export function reshape(m, p, S, { h1, F, X }, eyes) {
  const own = [], lo = [9, 9, 9], hi = [-9, -9, -9], at = i => { const q = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], h1); return [dot(q, X), q[1], dot(q, F)]; };
  for (let i = 0; i < m.pos.length / 3; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] >= 1 && p.joints[i * 4 + j] < 4) w += p.weights[i * 4 + j]; own.push(w); if (w > .6) at(i).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); }
  const wide = Math.max(hi[0], -lo[0]) || 1, high = hi[1] - lo[1] || 1, deep = hi[2] - lo[2] || 1, mid = lo[2] + deep / 2;
  // A deep blunt muzzle: every slice from the brow forward grows about its own middle, so the head is deeper without drooping.
  const N = 10, top = new Array(N).fill(-9), low = new Array(N).fill(9), slice = w => clamp(w, 0, .999) * N; if (S.deep) for (let i = 0; i < m.pos.length / 3; i++) if (own[i] > .6) { const q = at(i), n = slice((q[2] - lo[2]) / deep) | 0; top[n] = Math.max(top[n], q[1]); low[n] = Math.min(low[n], q[1]); }
  const middle = w => { const s = clamp(slice(w) - .5, 0, N - 1), a = s | 0, b = Math.min(N - 1, a + 1), of = n => top[n] < low[n] ? lo[1] + high / 2 : (top[n] + low[n]) / 2; return of(a) + (of(b) - of(a)) * (s - a); };
  const move = ([x, y, z]) => {
    const u = x / wide, v = (y - lo[1]) / high, w = (z - lo[2]) / deep, dome = (S.dome || 0) * soft(v, .42, 1), chin = (S.chin || 0) * soft(-v, -.62, -.05), front = soft(w, .45, .85);
    x *= (1 + dome * .9) * (1 - chin) * (1 - (S.pinch || 0) * soft(w, .4, 1)) * (1 + (S.bulb || 0) * front);
    y += dome * high * .5 + (S.crest || 0) * high * soft(v, .7, 1) * clamp(1 - (u / .4) ** 2, 0, 1) - (S.droop || 0) * deep * soft(w, .65, 1) ** 2;
    y = lo[1] + high * .36 + (y - lo[1] - high * .36) * (1 + (S.bulb || 0) * .7 * front);
    z = mid + (z - mid) * (1 + dome * .55) + (S.long || 0) * deep * soft(w, .4, 1) - (S.flat || 0) * soft(w, .55, 1) * Math.max(0, z - lo[2] - deep * .6);
    if (S.deep) y += (y - middle(w)) * S.deep * soft(w, .2, .7);
    const lip = (S.lip || 0) * soft(w, .72, .95) * soft(-v, -.75, -.3); x *= 1 + lip; z = Math.min(z, mid + deep * (.53 + (S.long || 0) - .16 * (S.lip || 0)) + (z - mid - deep * (.53 + (S.long || 0))) * (lip ? .25 : 1));
    return [x, y, z];
  }, world = q => add(add(add(h1, mul(X, q[0])), [0, q[1], 0]), mul(F, q[2]));
  for (let i = 0; i < own.length; i++) { if (own[i] <= 0) continue; const q = at(i), to = move(q), t = Math.min(1, own[i] * 1.15); m.pos.set(world(q.map((v, k) => v + (to[k] - v) * t)), i * 3); }
  m.normal = normals(m.pos, m.tri);
  for (const e of eyes) { const q = sub(e.at, h1); e.at = world(move([dot(q, X), q[1], dot(q, F)])); }
}

// face: what nose.js measured on the finished head.
export function grown(S, face, bone, m) {
  const { at, F, X, top } = face, W = face.wide, sheet = new Sheet(), bones = [[bone, 1]], Y = [0, 1, 0];
  const tube = (path, radius, region, claw = 0, ao = 1, side = X) => sheet.tube(path, radius, (s, a, T) => ({ region, claw, ao: ao * (.8 + .2 * s), dir: T || F, bones }), 14, side);
  const bend = (pts, n = 14) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); let p = pts; while (p.length > 1) p = p.slice(1).map((q, k) => add(mul(p[k], 1 - t), mul(q, t))); return p[0]; });
  const low = Math.min(face.low, at[1]);
  if (S.leaf) {                                  // a small soft leaf of the face's own skin, standing just above the nostrils
    const h = W * .25 * S.leaf; let out = -W; for (let i = 0; i < m.pos.length / 3; i++) { const q = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], at); if (Math.abs(dot(q, X)) < W * .14 && Math.abs(q[1] - .09 * W) < W * .09) out = Math.max(out, dot(q, F)); }
    const base = add(add(at, Y, .06 * W), F, clamp(out, -W * .3, W * .3) - .012 * W);        // on the skin, wherever the snub muzzle ends
    tube(bend([base, add(add(base, Y, h * .55), F, h * .22), add(add(base, Y, h), F, h * .08)]), s => [W * .022 * (1 - s) + W * .005, W * .11 * S.leaf * Math.sin(Math.PI * (.22 + .78 * s) ** .9) + W * .006], REGION.lip, 0, 1);
    tube(bend([add(add(base, X, -W * .10), Y, h * .12), add(add(base, Y, -h * .18), F, W * .03), add(add(base, X, W * .10), Y, h * .12)], 12), () => [W * .018, W * .018], REGION.lip, 0, .9, F);
  }
  if (S.feelers) for (let i = 0; i < S.feelers; i++) {       // a beard of soft arms, the middle ones the longest
    const u = S.feelers > 1 ? i / (S.feelers - 1) * 2 - 1 : 0, long = W * (2.1 - 1.0 * Math.abs(u)) * (i & 1 ? .82 : 1), root = add(add(add(at, X, u * W * .52), F, -W * (.16 + .34 * u * u)), Y, -W * .12);
    tube(bend([root, add(add(root, F, long * .42), Y, -long * .10), add(add(add(root, F, long * .14), Y, -long * .68), X, u * long * .20), add(add(add(root, F, long * .34), Y, -long * .96), X, u * long * .34)], 20), s => { const r = W * .14 * (1 - s) ** .75 + W * .018; return [r, r]; }, i & 1 ? REGION.lip : REGION.chin);
  }
  if (S.jaws) for (const e of [1, -1]) {            // two hooked jaws that close from the sides
    const k = W * S.jaws, root = add(add(add(at, X, e * W * .42), F, -W * .25), Y, low - at[1] + W * .08);
    tube(bend([root, add(add(add(root, X, e * k * .62), F, k * .55), Y, -k * .22), add(add(add(root, X, e * k * .18), F, k * 1.02), Y, -k * .34), add(add(add(root, X, -e * k * .28), F, k * .86), Y, -k * .30)]), s => { const r = k * .15 * (1 - s) + k * .012; return [r, r * .7]; }, REGION.nose, 1, .9);
  }
  if (S.horns) {                                // a row of blades along the middle of the skull, from the brow back
    const ridge = []; for (let i = 0; i < m.pos.length / 3; i++) { const q = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], at); if (Math.abs(dot(q, X)) < W * .14) ridge.push([dot(q, F), m.pos[i * 3 + 1]]); }
    for (let n = 0; n < S.horns; n++) { const z = -W * (.25 + 1.25 * n / S.horns), near = ridge.filter(([d]) => Math.abs(d - z) < W * .14); if (!near.length) continue; const y = Math.max(...near.map(p => p[1])), root = add(add(at, F, z), Y, y - at[1] - W * .08), h = W * (.95 - .45 * Math.abs(n / S.horns - .35));
      tube(bend([root, add(add(root, Y, h * .65), F, -h * .06), add(add(root, Y, h), F, -h * .55)]), s => [W * .05 * (1 - s) + W * .004, W * .17 * (1 - s) + W * .008], REGION.saddle, 1, .85); }
  }
  return sheet.v.length ? [sheet.build()] : [];
}
