import { going, moodOf, pushed, quiver } from './temper.js';
// Bodies that hang in the water. A fish passes a wave down its body that grows towards the tail, whales and seals pass it up and down, a ray along its wings,
// a jellyfish closes its bell, a squid its mantle. Where the nose is, the body hardly moves. Rest is hovering, with small work of the fins.
import { about, clamp, mixed, smooth, sub, TAU, unit } from './motion.js';
const NAMES = new Set(['side', 'updown', 'pulse', 'ripple', 'jet']);
// How far each part of the body leaves the straight line, from the nose (0) to the end of the tail (1), in body lengths; and how many waves lie on it.
const SHAPE = { fish: { a: [.020, -.034, .158], waves: .95 }, long: { a: [.018, .022, .085], waves: 1.40 }, updown: { a: [.014, -.026, .175], waves: .50 }, still: { a: [0, 0, .02], waves: .6 } };
export function swimOf(mo, model, way) {
  const plan = model.phenotype?.plan || {}, says = plan.swim || plan.float || plan.tail?.swim, name = NAMES.has(says) ? says : plan.tail?.fin === 'flukes' ? 'updown' : 'side', tail = way.long - way.nose, tall = Math.abs(mo.span[1]) > .6, finned = mo.bones.map((b, i) => { const q = /^fin#(\d+)\.([LR])$/.exec(b.name); return q && { bones: [i], pair: +q[1], side: q[2] === 'L' ? 1 : -1, z: b.head[2] }; }).filter(Boolean), front = Math.max(-9, ...finned.map(f => f.z));
  way.crest = mo.bones.map((b, i) => { const q = /^crest#(\d+)\.(\d+)$/.exec(b.name); return q && { bone: i, late: +q[1] * .8 - +q[2] * .9 }; }).filter(Boolean);
  finned.forEach(f => { f.first = f.z > front - .05 * mo.U; }); const own = way.cycle, mood = way.mood ||= moodOf(mo.m), cycle = clamp(own * { side: tall ? 1.3 : .85, updown: 1.15, ripple: 1.25, pulse: 1.7, jet: 1.7 }[name], .36, 5.5);
  // Where each bone lies between the tip of the nose and the end of the tail fin, measured along the straight body.
  if (!tall) { const z = mo.span, on = v => v[0] * z[0] + v[1] * z[1] + v[2] * z[2], head = mo.heads[0], nose = on(head !== undefined ? mo.bones[head].tail : mo.bones[way.front.at(-1) ?? 0].tail), H = mo.H, box = model.box, mid = (b, next) => nose - (on(H[b]) + on(next)) / 2; way.at = way.front.map((b, i) => mid(b, i + 1 < way.front.length ? H[way.front[i + 1]] : head !== undefined ? H[head] : mo.bones[b].tail)); way.back = way.tail.map(b => mid(b, mo.bones[b].tail)); way.hips = nose - on(H[0]); way.steps = [way.front.length ? H[way.front[0]] : H[0], ...way.front.slice(1).map(b => H[b]), ...(head !== undefined ? [H[head], mo.bones[head].tail] : [])].map((v, i, all) => on(v) - (i ? on(all[i - 1]) : on(H[0]))); way.long = Math.max(nose - on([0, 0, box?.min?.[2] ?? 0]), (way.back.at(-1) || 0) * 1.02, .2 * mo.U); }
  else { way.at = way.at.map(v => way.nose - v); way.back = way.back.map(v => way.nose + v); way.hips = way.nose; way.steps = null; }
  return Object.assign(way, { swim: name, tall, cycle, fins: finned, shape: name === 'updown' ? SHAPE.updown : name !== 'side' || tall ? SHAPE.still : tail / way.long > .34 ? SHAPE.long : SHAPE.fish, go: way.long * { side: tall ? .16 : .62, updown: .70, ripple: .55, pulse: .30, jet: -.75 }[name] * mood.wide ** .7, gills: name === 'side' || name === 'ripple' });
}
// The clock of the strokes, how hard it works, and where it turns: free on the page, closed in a loop.
export function swim(mo, root, dt, calm, walk) {
  const w = mo.way, m = mo.m, U = mo.U, T = mo.cycle = w.cycle, live = !mo.steady, c = w.mood, wide = Math.min(c.wide, .55 + .9 * T), go = walk > 0 ? going(mo, dt, walk) : 1, t = mo.t, slow = live ? smooth(.5 + 1.15 * Math.sin(t * TAU / (T * 5.5) + .6 * Math.sin(t * .29))) : 1, effort = (live ? mixed(.52, 1.12, slow) * mixed(.35, 1, go) : 1) * wide, dp = walk > 0 ? dt / T * Math.max(.35, walk) * go : 0; mo.phase += dp;
  mo.push = (mo.push ?? .7) + (effort - (mo.push ?? .7)) * (1 - Math.exp(-dt * 1.6)); mo.travel += dp * w.go * walk * (live ? .45 + .6 * mo.push / wide : 1);
  const P = !live ? mo.mode === 'walk' ? mo.phase * TAU : t * mo.whole(TAU / T * .5) : (mo.wavelet = (mo.wavelet ?? 0) + dt * TAU / T * mixed(.42, .72 + .32 * clamp(effort, 0, 1.1), walk) * mixed(1, .3 + .7 * go, walk)), p = pushed(P, c.jerk), turn = live ? (1 - .8 * c.sly) * (.55 + .9 * mo.m.play) * (.6 * Math.sin(t * .37 + 1) + .4 * Math.sin(t * .61)) * walk : 0, hang = Math.max(calm, walk), q = live ? t : p / TAU * T;
  root.y += (.016 * Math.sin(live ? t * .83 : p) + .010 * Math.sin(live ? t * 1.31 + 1 : p + 1)) * U * hang; if (!w.tall) root.rx += .030 * Math.cos(live ? t * .83 : p) * hang;
  if (w.tall) { root.rx += .13 * walk; root.rz += .035 * Math.sin(live ? t * .7 : p) * hang; w.tail.forEach((b, j) => mo.bend(b, (.045 * Math.sin((live ? t * .9 : p) - j * .35) - .02 * walk) * hang)); }      // upright it leans into its way, and the tail curls and loosens
  // Proud: high in the water, nose up. Afraid or hunting: low over the ground, nose down. A heavy one rises and sinks with every stroke.
  root.y += ((c.high > 0 ? .17 : .075) * c.high + .035 * c.heave * Math.sin(p) * walk) * U * hang; root.rx -= (w.tall ? .05 : c.high > 0 ? .13 : .07) * c.high * hang; quiver(mo, root, hang);
  body(mo, w, root, p, turn, .20 * calm * (1 - walk) * c.wide + walk * effort); STROKE[w.swim]?.(mo, w, root, p, { calm, walk, effort, turn, q, hang }); fins(mo, w, p, { calm, walk, effort, turn, live }); if (mo.paddles.length) paddle(mo, p, { calm, walk, effort, live });
  if (w.gills) { const g = Math.sin(live ? t * TAU / clamp(T * 1.5, .7, 2.4) : p); for (const i of mo.necks) mo.swell[i] = .045 * Math.max(0, g) * hang; }
}
function body(mo, w, root, p, turn, amp) {
  const { a, waves } = w.shape, L = w.long, K = TAU * waves, up = w.swim === 'updown', A = u => a[0] + a[1] * u + a[2] * u * u * u, y = u => A(u) * Math.sin(p - K * u) * amp, slope = u => ((a[1] + 3 * a[2] * u * u) * Math.sin(p - K * u) - K * A(u) * Math.cos(p - K * u)) * amp, bow = (up ? .30 : .55) * turn, at = s => clamp(s / L), here = slope(at(w.hips));
  // Up and down it nods, side to side it winds; in a bend the whole body lies along the curve and leans into it.
  if (up) root.rx += here; else root.ry -= here; root.ry += turn * .30; root.rz -= turn * (w.tall ? .06 : up ? .30 : .22);
  let was = here, bent = 0, nose = w.steps ? Math.sin(here) * w.steps[0] : 0; const go = (b, u, side) => { const v = slope(u), c = side * bow * Math.abs(u - at(w.hips)), d = v - was; was = v; const e = c - bent; bent = c; mo.bend(b, up ? d : 0, (up ? 0 : -d) + e, 0); };
  w.front.forEach((b, i) => { go(b, at(w.at[i]), 1); if (w.steps) nose += Math.sin(was) * w.steps[i + 1]; }); const v = slope(0) * .5; mo.heads.forEach(h => mo.bend(h, up ? v - was : 0, up ? 0 : was - v, 0)); if (w.steps) { nose += Math.sin(v) * (w.steps[w.front.length + 1] || 0); const o = y(0) * L + nose; if (up) root.y += o; else root.x += o; }      // the hips give way so that the nose keeps its line
  was = here; bent = 0; w.tail.forEach((b, j) => go(b, at(w.back[j]), -1));
}
// Legs of a swimmer trail behind and paddle in turn, left against right.
function paddle(mo, p, { calm, walk, effort, live }) {
  const rows = [...new Set(mo.paddles.map(l => l.pair))]; for (const l of mo.paddles) { const q = (live ? mo.wavelet * .6 : p) - rows.indexOf(l.pair) * 1.4 + (l.side > 0 ? 0 : Math.PI), back = (l.front ? .55 : .85) * walk, k = .10 * calm * (1 - walk) + (l.front ? .38 : .30) * walk * effort; mo.bend(l.bones[0], back + k * Math.sin(q), 0, l.side * .10 * walk); if (l.bones[1] !== undefined) mo.bend(l.bones[1], (l.front ? -.25 : .30) * walk + k * .6 * Math.sin(q - .9)); if (l.bones[2] !== undefined) mo.bend(l.bones[2], .35 * walk + k * .5 * Math.sin(q - 1.6)); }
}
// Fins that come in pairs. Hovering they scull, one a little after the other; on the way they lie back, trim the course and spread to brake or to turn.
function fins(mo, w, p, { calm, walk, effort, turn, live }) {
  const m = mo.m, beat = live ? mo.t * (2.6 + 1.6 * m.energy) * (w.tall ? 6 : 1) / Math.sqrt(clamp(w.cycle, .5, 3)) : p * (w.tall ? 4 : 1), rest = calm * (1 - walk * (w.tall ? .1 : 1));
  for (const f of w.fins) { const k = f.first ? 1 : .35, s = f.side, b = f.bones[0], q = beat - (f.first ? 0 : 1.1) + (s > 0 ? 0 : .7), d = unit(sub(mo.bones[b].tail, mo.H[b])); mo.turn(b, about([0, 1, 0], s * ((.10 + .26 * Math.sin(q)) * rest + (.30 * effort - .10) * walk * (w.tall ? 0 : 1)) * k)); mo.turn(b, about([0, 0, 1], s * (.24 * Math.cos(q) * rest + (.10 * Math.sin(p + .8) + .30 * turn * s) * walk) * k)); mo.turn(b, about(d, -s * .40 * Math.sin(q + .8) * rest * k)); }
  const spine = mo.span, hum = w.tall ? .42 : .10, clock = live ? mo.t * (w.tall ? 17 : 3.2) : p * (w.tall ? 5 : 1); for (const c of w.crest) mo.turn(c.bone, about(spine, hum * Math.sin(clock + c.late) * Math.max(calm, walk)));      // fins on the back and belly ripple; upright, they are the engine
  for (const f of mo.fins) f.bones.forEach((b, j) => { const q = p * (live ? .5 : 1) - j * .45 + (s0(f) ? 0 : .5), k = j ? .5 : 1; mo.turn(b, about([0, 0, 1], f.side * ((.10 * Math.sin(q) * rest + .06 * Math.sin(p - 1 - j * .4) * walk + .16 * turn * f.side * walk) * k))); if (!j) mo.turn(b, about([0, 1, 0], f.side * (.06 * Math.sin(q - 1) * rest + .12 * effort * walk)));  });
}
const s0 = f => f.side > 0;
// A quick squeeze and a slow release, 0 to 1.
const squeeze = (p, quick = .26) => { const f = p / TAU - Math.floor(p / TAU); return f < quick ? smooth(f / quick) : 1 - smooth((f - quick) / (.96 - quick)); };
// Arms and threads that hang from the head: spread, drawn together, and a wave that runs out to their ends, later the further out.
function trail(mo, w, p, { calm, walk }, of, spread, wave, late) {
  const live = !mo.steady, k = Math.max(calm, walk); (w.trails ||= mo.chains.filter(c => c.kind === 'feeler')).forEach((c, n) => { if (!of.test(c.of || '')) return; const d = c.along ||= unit(sub(mo.bones[c.bones.at(-1)].tail, mo.H[c.bones[0]])), up = mo.H[mo.bones[c.bones[0]].parent], r = c.out ||= (o => { const q = dotted(o, d); return unit([o[0] - d[0] * q, o[1] - d[1] * q, o[2] - d[2] * q]); })(sub(mo.H[c.bones[0]], up)), side = c.side ||= unit([d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]]), own = n * 2.399;
    c.bones.forEach((b, j) => { const f = (j + 1) / c.bones.length; mo.turn(b, about(side, ((j ? .12 : 1) * spread + wave * f * Math.sin(p - late - j * .55 + .3 * Math.sin(own))) * k)); mo.turn(b, about(r, wave * .55 * f * Math.sin((live ? mo.t * .9 : p) - j * .5 + own) * k)); }); });
}
const dotted = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const STROKE = {
  // A bell: squeezed, it shoots ahead; released, it sinks back a little, and everything that hangs from it comes after.
  pulse(mo, w, root, p, o) {
    const hang = o.hang, s = squeeze(p) * (.55 + .45 * o.walk) * hang, kick = squeeze(p - 1.1, .30) - .5, U = mo.U; if (mo.bell) (mo.girth ||= [])[mo.bell] = [1 - mo.give * s, 1 + mo.give * .35 * s, 1 - mo.give * s]; root.y += .055 * U * kick * (.4 + .6 * o.walk) * hang; root.rx += (.38 + .05 * Math.sin(p - 1)) * o.walk; root.z += .05 * U * kick * o.walk; root.rz += .05 * Math.sin(mo.steady ? p : mo.t * .5) * hang;
    trail(mo, w, p, o, /threads/, .10 - .22 * s, .11, 1.5); trail(mo, w, p, o, /ribbons/, .03, .10, 2.0);
  },
  // A mantle squeezed shut drives the squid off with its tail end first, arms together behind it; then it fills again and the arms loosen.
  jet(mo, w, root, p, o) {
    const s = squeeze(p, .22) * (.35 + .65 * o.walk) * o.hang, kick = squeeze(p - .8, .26) - .5; [0, ...mo.spine].forEach((b, i, all) => { mo.swell[b] = (i === all.length - 1 ? .5 : 1) * (.05 * o.hang - .20 * s); }); root.z -= .10 * mo.U * kick * o.walk; root.rx += .10 * Math.sin(p - .6) * o.walk * .5;
    trail(mo, w, p, o, /arms/, .16 - .24 * s - .05 * o.walk, .07, 1.2); const wave = mo.steady ? p : mo.t * 5; for (const f of w.fins) mo.turn(f.bones[0], about([0, 0, 1], f.side * .42 * Math.sin(wave) * o.hang));
  },
  // Each wing of a ray is a row of hinged ribs: the wave runs along the edge from front to back, higher towards the tip.
  ripple(mo, w, root, p, { calm, walk, effort, turn }) {
    const amp = (.26 * calm * (1 - walk) + walk * effort) * (.85 + .3 * mo.m.energy); for (const v of mo.veils) v.ribs.forEach(([inner, outer], c) => { const f = c / (v.ribs.length - 1), q = p - f * TAU * .62, s = v.side, k = amp * (.70 + .30 * f) * (1 + .25 * turn * s); mo.turn(inner, about([0, 0, 1], s * (.46 * Math.sin(q) + .06) * k)); mo.turn(outer, about([0, 0, 1], s * .62 * Math.sin(q - .75) * k)); });
    root.y -= .055 * mo.U * Math.sin(p - 1.2) * amp; root.rx += .05 * Math.cos(p - 1.2) * amp; w.tail.forEach((b, j) => mo.bend(b, .035 * Math.sin(p - 1.6 - j * .55) * amp, .05 * Math.sin(p * .5 - j * .5) * (mo.steady ? 0 : 1) * Math.max(calm, walk), 0));
  },
};

// A bell with a fringe of threads narrows at its rim while its top stays: the rim gets a bone of its own, and the threads hang on it.
function dome(model, bones, rig) {
  const S = model.skin, fringe = (rig.chains || []).filter(c => c.kind === 'feeler' && c.of === 'threads'); if (!S?.joints || rig.legs?.length || rig.bell !== undefined || fringe.length < 8) return; const top = bones[fringe[0].bones[0]].parent, { pos: P, joints: J, weights: W } = S, on = []; let lo = 9e9, hi = -9e9, x = 0, z = 0;
  for (let i = 0; i < P.length / 3; i++) if (J[i * 4] === top && W[i * 4] > .98) { on.push(i); lo = Math.min(lo, P[i * 3 + 1]); hi = Math.max(hi, P[i * 3 + 1]); x += P[i * 3]; z += P[i * 3 + 2]; } if (on.length < 50) return; const rim = rig.bell = bones.length; bones.push({ name: 'rim', parent: top, head: [x / on.length, hi, z / on.length], tail: [x / on.length, lo, z / on.length] });
  for (const i of on) { const w = smooth((hi - P[i * 3 + 1]) / (hi - lo) * 1.15), o = i * 4; if (w <= 0) continue; J[o] = w > .5 ? rim : top; W[o] = Math.max(w, 1 - w); J[o + 1] = w > .5 ? top : rim; W[o + 1] = Math.min(w, 1 - w); J[o + 2] = J[o + 3] = 0; W[o + 2] = W[o + 3] = 0; } for (const c of fringe) bones[c.bones[0]].parent = rim;
}
// A hollow body that floats closes in the same way. Its wall is thick and carries a head, so it gives less, and everything above the rim stays.
function hood(model, bones, rig) {
  if (rig.float !== 'pulse' || rig.bell !== undefined || rig.legs?.length) return; const wall = new Set(bones.flatMap((b, i) => /^(pelvis|spine\d)$/.test(b.name) ? [i] : [])), chest = bones.find(b => b.name === 'chest'), base = bones.findIndex(b => b.name === 'pelvis'); if (!chest || base < 0) return;
  const hi = chest.head[1], P = model.skin.pos; let lo = 9e9; for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]); const rim = rig.bell = bones.length; rig.give = .15; bones.push({ name: 'rim', parent: base, head: [0, hi, bones[base].head[2]], tail: [0, lo, bones[base].head[2]] });
  for (const { pos, joints: J, weights: W } of [model.skin, model.hair, ...(model.extras || []).filter(e => e.part === 'coat')].filter(Boolean)) if (J && W) for (let i = 0; i < pos.length / 3; i++) {          // moss and hair on the wall go with it
    const o = i * 4, w = smooth((hi - pos[i * 3 + 1]) / (hi - lo) * 1.4); if (w <= 0) continue; const all = [0, 1, 2, 3].map(k => [J[o + k], W[o + k] * (wall.has(J[o + k]) ? 1 - w : 1)]), free = 1 - all.reduce((s, e) => s + e[1], 0); if (free < .004) continue; all.sort((a, b) => b[1] - a[1]); all[3] = [rim, all[3][1] + free]; all.sort((a, b) => b[1] - a[1]); all.forEach(([j, v], k) => { J[o + k] = v > 0 ? j : 0; W[o + k] = v; }); }
}
// --- joints for a body that is one broad sheet --------------------------------------------------------------------------
// A ray arrives as one flat body on a straight spine. Its wings get ribs: five on each side, each with two hinges, and the skin between two ribs follows both.
export function ribs(model, bones, rig) {
  dome(model, bones, rig); hood(model, bones, rig);
  const S = model.skin; if (!S?.joints || !S.weights || rig.legs?.length || rig.arms?.length || rig.veils) return; const trunk = new Set(), spine = []; bones.forEach((b, i) => { if (/^(pelvis|spine\d|chest|neck\d|scapula)/.test(b.name)) trunk.add(i); if (/^(pelvis|spine\d|chest|neck1)/.test(b.name)) spine.push(i); });
  const { pos: P, joints: J, weights: W } = S, n = P.length / 3, on = []; let wide = 0, lo = 9e9, hi = -9e9; for (let i = 0; i < n; i++) { let b = i * 4; for (let k = b + 1; k < i * 4 + 4; k++) if (W[k] > W[b]) b = k; if (!trunk.has(J[b])) continue; on.push([i, b]); wide = Math.max(wide, Math.abs(P[i * 3])); lo = Math.min(lo, P[i * 3 + 1]); hi = Math.max(hi, P[i * 3 + 1]); } if (!on.length || wide * 2 < 2.4 * (hi - lo)) return;
  const x0 = .30 * wide, xm = x0 + .42 * (wide - x0), N = 5; let front = -9e9, back = 9e9, y = 0, m = 0; for (const [i] of on) if (Math.abs(P[i * 3]) > x0) { front = Math.max(front, P[i * 3 + 2]); back = Math.min(back, P[i * 3 + 2]); y += P[i * 3 + 1]; m++; } if (m < 20) return; y /= m;
  const at = {}; rig.veils = [1, -1].map(side => ({ side, ribs: at[side] = Array.from({ length: N }, (_, c) => { const z = mixed(front, back, c / (N - 1)), own = spine.reduce((a, b) => Math.abs(bones[b].head[2] - z) < Math.abs(bones[a].head[2] - z) ? b : a, spine[0]), tag = `veil#${c}.${side > 0 ? 'L' : 'R'}`; bones.push({ name: `${tag}.0`, parent: own, head: [side * x0, y, z], tail: [side * xm, y, z] }); bones.push({ name: `${tag}.1`, parent: bones.length - 1, head: [side * xm, y, z], tail: [side * wide, y, z] }); return [bones.length - 2, bones.length - 1]; }) }));
  for (const [i, top] of on) { const x = P[i * 3], u = (Math.abs(x) - x0) / (wide - x0); if (u <= 0) continue; const R = at[x > 0 ? 1 : -1], f = clamp((front - P[i * 3 + 2]) / (front - back)) * (N - 1), c = Math.min(N - 2, Math.floor(f)), r = f - c, o = i * 4, own = J[top], b = 1 - smooth(u / .22), e = smooth((u - .30) / .30), four = u < .30 ? [[own, b], [R[c][0], (1 - b) * (1 - r)], [R[c + 1][0], (1 - b) * r], [0, 0]] : [[R[c][0], (1 - e) * (1 - r)], [R[c + 1][0], (1 - e) * r], [R[c][1], e * (1 - r)], [R[c + 1][1], e * r]]; four.sort((a, b) => b[1] - a[1]).forEach(([j, v], k) => { J[o + k] = v > 0 ? j : 0; W[o + k] = v; }); }
}
