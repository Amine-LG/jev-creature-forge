// The camera: eight very different bodies, on a laptop, a large screen and a phone, standing, turned round, walking and dancing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Motion } from '../static/forge3d/motion.js'; import { STYLES } from '../static/forge3d/score.js'; import { Follow, HOME, SMALL, area, axes, corners, frame, need, posed, reach } from '../static/forge3d/frame.js';
const BODIES = JSON.parse(readFileSync(new URL('./fixtures/bodies.json', import.meta.url))), PAGES = [[1366, 768, { top: 56, bottom: 150 }], [1920, 1080, { top: 56, bottom: 170, right: 300 }], [390, 844, { top: 60, bottom: 230 }]], LOUD = process.env.FRAME_LOG, HOLD = 1e-3;
const modelOf = name => { const b = structuredClone(BODIES[name]), s = b.skin; b.skin = { pos: new Float32Array(s.pos), joints: new Uint16Array(s.joints), weights: new Float32Array(s.weights) }; return { ...b, extras: [] }; };
const at0 = (v, a, b) => Math.min(b, Math.max(a, v)), on = (e, at, k = 1, x = 0, y = 0) => ({ l: at[0] + x + e.l / k, r: at[0] + x + e.r / k, b: at[1] + y + e.b / k, t: at[1] + y + e.t / k }), share = (s, A) => Math.max((s.r - s.l) / (A.r - A.l), (s.t - s.b) / (A.t - A.b)), inside = (s, A, by = HOLD) => s.l > A.l - by && s.r < A.r + by && s.b > A.b - by && s.t < A.t + by;
for (const name of Object.keys(BODIES)) test(`${name}: whole and large in the free part of every page`, () => {
  const found = {};
  for (const [W, H, controls] of PAGES) {
    const A = area(W, H, controls), whole = area(W, H), model = modelOf(name), c = corners(model), mo = new Motion(model), rest = Float32Array.from(posed(c, (mo.update(0), mo.M))), f = frame(rest, HOME, A), first = on(reach(rest, f.centre, axes(HOME), f.dist), f.at);
    assert.ok(inside(first, A), `${name} ${W}: cut at first sight`); assert.ok(Math.abs(share(first, A) - .8) < .01, `${name} ${W}: fills ${share(first, A).toFixed(2)}`); assert.ok(first.b - A.b > .09 * (A.t - A.b), `${name} ${W}: its feet touch the controls`);
    for (let yaw = 0; yaw < 6.3; yaw += .3) for (const pitch of [-.1, .13, .6, 1.4]) { const ax = axes({ yaw, pitch }), d = Math.max(f.dist, need(rest, f.centre, ax, f.at, A)); assert.ok(inside(on(reach(rest, f.centre, ax, d), f.at), A), `${name} ${W}: cut when turned to ${yaw.toFixed(1)}`); }
    // Then it moves, and the camera with it.
    for (const [mode, style] of [['walk'], ...STYLES.filter((s, i) => LOUD || (i + W) % 3 === 0).map(s => ['dance', s])]) {
      const mo = new Motion(modelOf(name)), view = new Follow(), ax = axes(HOME); let now = 0; mo.play(mode, { style, now: () => now * 1000 }); let least = 9, out = 0, feet = 9, small = 9, gone = 0, n = 0;
      for (let i = 0; i < 24 * (LOUD ? 34 : 20); i++) { now += 1 / 24; mo.update(1 / 24); const P = posed(c, mo.M), go = view.step(1 / 24, P, f, ax, A, whole, mode === 'dance'); const s = on(reach(P, f.centre, ax, f.dist * go.k), [f.at[0] + go.x, f.at[1] + go.y]); n++; if (!inside(s, A)) out++; if (!inside(s, whole)) gone++; feet = Math.min(feet, (s.b - A.b) / (A.t - A.b)); small = Math.min(small, 1 / go.k); if (i > 60) least = Math.min(least, share({ l: at0(s.l, whole.l, whole.r), r: at0(s.r, whole.l, whole.r), b: s.b, t: s.t }, A)); }
      found[`${W} ${style || mode}`] = { behind: +(out / n).toFixed(3), cut: +(gone / n).toFixed(3), feet: +feet.toFixed(3), size: +small.toFixed(2), fill: +least.toFixed(2) };
    }
  }
  if (LOUD) console.log(name, JSON.stringify(found, null, 0).replaceAll('},', '},\n  '));
  // In a dance the head and a raised limb may go behind the controls above for a moment; the feet stay clear of the ones below. What leaves the picture does so only for the blink the camera needs to follow.
  for (const [k, q] of Object.entries(found)) { const walk = k.split(' ')[1] === 'walk'; assert.ok(walk || q.size > SMALL - .001, `${name} ${k}: only ${q.size} of its size`); assert.ok(q.feet > -.05 || walk && q.behind < .02, `${name} ${k}: feet behind the controls ${q.feet}`); assert.ok(q.cut < .045, `${name} ${k}: leaves the picture ${q.cut}`); if (walk) assert.ok(q.behind < .02, `${name} ${k}: behind the controls ${q.behind}`); }
});
