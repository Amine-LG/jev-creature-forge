// Does every part of a creature sit where it belongs? Lays the parts out as the builder does, without growing the skin, and looks at them.
//   node tools/test/posture.mjs [--keep FILE.json] plans.jsonl      one {name, orders, phenotype} per line, from tests/posture_plans.py; prints the faults by kind
import { readFileSync, writeFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), at = p => pathToFileURL(join(ROOT, p)).href;
const { loadPart } = await import(at('static/forge3d/assembly/library.js')), { assemble } = await import(at('static/forge3d/assembly/assemble.js')), { extras } = await import(at('static/forge3d/skin/extras.js'));
const kept = new Map(), load = n => { if (!kept.has(n)) kept.set(n, loadPart(n, async n => readFileSync(join(ROOT, 'static/assets3d/lite', n + '.glb')))); return kept.get(n); };
const sub = (a, b) => a.map((v, k) => v - b[k]), len = v => Math.hypot(...v), mean = l => [0, 1, 2].map(k => l.reduce((s, q) => s + q[k], 0) / l.length), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], at3 = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
const part = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; }, points = m => Array.from({ length: m.pos.length / 3 }, (_, i) => at3(m.pos, i));

export async function layOut(ph) {
  let body; globalThis.FORGE_PARTS = (_, laid) => { body = laid; return true; }; try { await assemble(ph.plan, load, .46); } finally { delete globalThis.FORGE_PARTS; }
  const all = [...body.meshes, ...body.details], pos = new Float32Array(all.reduce((s, m) => s + m.pos.length, 0)), joints = new Uint16Array(pos.length / 3 * 4), weights = new Float32Array(joints.length); let v = 0;
  for (const m of all) { pos.set(m.pos, v * 3); joints.set(m.joints, v * 4); weights.set(m.weights, v * 4); v += m.pos.length / 3; }
  body.pos = pos; body.joints = joints; body.weights = weights; body.count = v; body.extras = extras(body, { ...ph, look: null, mouth: null, clothes: null, hair: null, beard: null, worn: (ph.worn || []).filter(w => !['helmet', 'bandana', 'judge_wig'].includes(w.shape)) });          // a face, clothes, hair and what lies close on a skull are laid on or cut from the finished skin, which is not made here
  return body;
}

// Pieces that touch nothing: the surfaces fill small cells, and whatever cannot be reached from the trunk hangs in the air.
export function adrift(b, U) {
  const cell = .022 * U, pieces = [...b.meshes.map(m => ['part', m]), ...b.details.map(m => ['detail', m]), ...b.extras.map(m => [m.name, m])], lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (const [, m] of pieces) for (let i = 0; i < m.pos.length; i++) { const k = i % 3; if (m.pos[i] < lo[k]) lo[k] = m.pos[i]; if (m.pos[i] > hi[k]) hi[k] = m.pos[i]; }
  const [nx, ny, nz] = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / cell) + 3), grid = new Int16Array(nx * ny * nz), used = [], put = (x, y, z, n) => { const c = ((x - lo[0]) / cell + 1 | 0) + nx * (((y - lo[1]) / cell + 1 | 0) + ny * ((z - lo[2]) / cell + 1 | 0)); if (c >= 0 && c < grid.length && !grid[c]) { grid[c] = n; used.push(c); } };
  for (const [n, [, m]] of pieces.entries()) for (let t = 0, P = m.pos; t < m.tri.length; t += 3) {
    const a = m.tri[t] * 3, q = m.tri[t + 1] * 3, r = m.tri[t + 2] * 3, ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[r] - P[a], vy = P[r + 1] - P[a + 1], vz = P[r + 2] - P[a + 2], k = Math.min(24, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)) / cell * 1.2)) || 1;
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) put(P[a] + (ux * i + vx * j) / k, P[a + 1] + (uy * i + vy * j) / k, P[a + 2] + (uz * i + vz * j) / k, n + 1);
  }
  for (const v of b.flesh) for (const q of v.path || []) put(q[0], q[1], q[2], -1);
  const near = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) near.push(x + nx * (y + ny * z)); const seen = new Uint8Array(grid.length), out = {};
  for (const start of used) {
    if (seen[start]) continue; const stack = [start], who = new Set(); let size = 0; seen[start] = 1;
    while (stack.length) { const c = stack.pop(); size++; who.add(grid[c]); for (const o of near) { const d = c + o; if (d >= 0 && d < grid.length && grid[d] && !seen[d]) { seen[d] = 1; stack.push(d); } } }
    if (!who.has(1) && size > 3) for (const n of who) if (n > 0) out[pieces[n - 1][0]] = Math.max(out[pieces[n - 1][0]] || 0, size);
  }
  return out;
}

// The smallest and largest each thing gets against the body's height when it is asked for: stilts, sail ears, a great head.
// Wider than all 1,100 creatures of posture_plans.py reach (measured 23 Dec), so only an accident falls outside.
export const LIMITS = { head: [.07, 1.65], ears: [.03, 2.2], belly: [.09, 1.2], arms: [.2, 1.45], legs: [.14, 3.9], neck: [.02, 1.05], tail: [.015, 2.4] };
const spine = B => { const s = sub(B.joints[3], B.joints[0]), l = Math.hypot(s[1], s[2]) || 1; return [s[1] / l, s[2] / l]; };

export function faults(b, ph) {
  const U = b.height, B = b.bones, P = ph.plan, T = b.base, up = b.upper || T, S = up.joints, ring = !!P.ring, swims = !!(P.swims || P.swim || P.float || !b.legs.length && !P.ring && P.tail?.fin), out = [], bad = (kind, value) => out.push({ kind, value: Math.round(value * 1000) / 1000 });
  const heads = B.map((q, i) => ({ ...q, i })).filter(q => /^head\d*$/.test(q.name)), straight = n => !P.heads[n]?.neck?.yaw;
  // The trunk stands with its belly forward or lies with its belly down. Never tipped over backwards.
  for (const [n, t] of [['trunk', T], ...(b.upper ? [['upper trunk', b.upper]] : [])]) { const [y, z] = spine(t); if (z < -.35 || y < -.75) bad(`${n} tipped over`, z); }
  // Faces look forward, or to the side their neck is turned to.
  for (const [n, H] of heads.entries()) {
    if (!straight(n)) continue; const skull = [], eyes = b.eyes.filter(e => e.bone === H.i).map(e => e.at); for (let i = 0; i < b.count; i++) if (b.joints[i * 4] === H.i && b.weights[i * 4] > .6) skull.push(at3(b.pos, i));
    if (eyes.length && !swims) { const d = (mean(eyes)[2] - H.head[2]) / U; if (d < -.03) bad('eyes behind the head', d); }
    if (skull.length) { const side = Math.abs(mean(skull)[0]) / U; if (side > .03) bad('head not in the middle', side); }
  }
  // Toes forward (outward, with many legs), feet on the ground.
  const lone = b.legs.filter(l => l.bones.length >= 3 && !l.soft && !ring), many = lone.length > 4;
  for (const l of lone) { const f = B[l.bones.at(-1)], d = sub(f.tail, f.head), k = d[2] / (len(d) || 1), spread = Math.abs(f.tail[0]) - Math.abs(B[l.bones[0]].head[0]); if (!many && Math.abs(B[l.bones[0]].head[0]) > .02 * U && k < -.25 && spread < .1 * U) bad('toes point backwards', k); }
  if (!swims) {                                                             // the ground is where the soles are, as for the page
    const soles = b.legs.map(l => { const mine = new Set(l.bones.slice(-2)); let y = 9; for (let i = 0; i < b.count; i++) if (mine.has(b.joints[i * 4])) y = Math.min(y, b.pos[i * 3 + 1]); return y; }).filter(y => y < 9); let low = 9, who = 'body'; const see = (y, n) => { if (y < low) { low = y; who = n; } };
    for (let i = 0; i < b.count; i++) see(b.pos[i * 3 + 1], B[b.joints[i * 4]].name.replace(/[\d#.].*/, '')); for (const e of b.extras) for (let i = 1; i < e.pos.length; i += 3) see(e.pos[i], e.name);
    const floor = soles.length ? Math.min(...soles) : 0; for (const y of soles) if (!ring && y - floor > .05 * U) bad('a foot hangs in the air', (y - floor) / U); if (low < floor - .06 * U) bad(`${who} under the ground`, (low - floor) / U); if (low > .06 * U) bad('hangs in the air', low / U);
  }
  // Tails start at the hips and stay behind the legs.
  const snake = ph.plan.trunk?.part === 'trunk_serpent', [sy, sz] = spine(T), hind = lone.filter(l => !l.front && !many), curled = P.tail?.coil || P.tail?.curl;
  for (const c of b.chains.filter(c => c.kind === 'tail')) {
    const pts = [...c.bones.map(i => B[i].head), B[c.bones.at(-1)].tail], r = pts[0], o = sub(r, T.joints[0]), along = (o[1] * sy + o[2] * sz) / U; if (along > .12 && !snake) bad('tail starts above the hips', along); /* a snake is a tail from the neck on */
    if (!curled) { const ahead = Math.max(...pts.filter(q => q[1] < T.joints[3][1]).map(q => (q[2] - r[2]) / U)); if (ahead > .10) bad('tail comes forward', ahead); }
    let worst = 0; for (const l of hind) { const L = [...l.bones.map(i => B[i].head), B[l.bones.at(-1)].tail]; for (const q of pts.slice(1)) for (let n = 1; n < L.length; n++) { const a = L[n - 1], d = L[n]; if (q[1] > Math.max(a[1], d[1]) || q[1] < Math.min(a[1], d[1]) || Math.abs(q[0]) > Math.abs(a[0]) + .02 * U) continue; worst = Math.max(worst, (q[2] - Math.max(L[0][2], a[2] + (d[2] - a[2]) * (a[1] - q[1]) / ((a[1] - d[1]) || 1))) / U); } }
    if (worst > .02) bad('tail between the legs', worst);
  }
  // Arms start at the shoulders; hands do not end behind the back.
  const [uy, uz] = spine(up), tall = len(sub(S[4], S[0])); if (uy > .7) for (const a of b.arms.filter(a => !a.soft && a.at !== undefined)) {
    const o = sub(B[a.bones[0]].head, S[0]), t = (o[1] * uy + o[2] * uz) / tall, back = (B[a.bones.at(-1)].tail[2] - S[3][2]) / U; if (a.at > .5 && t < .45) bad('arms below the shoulders', t); if (back < -.16) bad('hands behind the back', back);
  }
  // What stands on a head or a back is even on both sides.
  for (const [n, H] of heads.entries()) { const [l, r] = B.filter(q => q.parent === H.i && /^ear/.test(q.name)); if (!straight(n) || !r) continue; const d = Math.hypot(l.head[0] + r.head[0], l.head[1] - r.head[1], l.head[2] - r.head[2]) / U; if (d > .02) bad('ears not level', d); }
  for (const e of b.extras) { const x = points(e).map(q => q[0]).sort((p, q) => p - q), d = x.length ? Math.abs(x[0] + x.at(-1)) / U : 0; if (d > .03) bad(`${e.name} uneven`, d); }
  // Wings sit on the back: the side away from the belly.
  for (const e of b.extras.filter(e => /wing/.test(e.name))) { const c = mean(points(e)), d = Math.max(...S.slice(0, 4).map(q => dot(sub(c, q), [0, uz, -uy]))) / U; if (d < -.05) bad('wings not on the back', d); /* a mantis folds them flat and low */ }
  for (const [name, n] of Object.entries(adrift(b, U))) bad(`${name} touches nothing`, n);
  // Sizes, against the length of the trunk.
  const ext = ids => { const l = [[], [], []]; for (let i = 0; i < b.count; i++) if (ids.has(b.joints[i * 4])) for (let k = 0; k < 3; k++) l[k].push(b.pos[i * 3 + k]); return l.map(v => v.length ? part(v, .99) - part(v, .01) : 0); }, chain = l => Math.max(0, ...l.map(c => c.reduce((s, i) => s + len(sub(B[i].tail, B[i].head)), 0)));
  const t3 = ext(new Set([...T.ids.slice(0, 4), ...(b.upper ? b.upper.ids.slice(0, 4) : [])])), h3 = ext(new Set(heads.slice(0, 1).map(h => h.i))), long = Math.max(...t3) || 1, big = v => Math.cbrt(v[0] * v[1] * v[2]);
  // How large each thing is against the body's height (the larger of how tall and how long it stands).
  const reach = set => Math.max(0, ...ext(new Set(B.map((q, i) => set.test(q.name) ? i : -1).filter(i => i >= 0)))) / U, long_ = l => chain(l) / U;
  const of = { head: Math.max(...h3) / U, ears: reach(/^ear/), belly: Math.min(...ext(new Set(T.ids.slice(0, 4))).slice(0, 2)) / U, arms: long_(b.arms.map(a => a.bones)), legs: long_(b.legs.map(l => l.bones)), neck: chain([B.map((q, i) => /^neck\d*$/.test(q.name) ? i : -1).filter(i => i >= 0)]) / U, tail: long_(b.chains.filter(c => c.kind === 'tail').map(c => c.bones)) };
  for (const [k, [least, high]] of Object.entries(LIMITS)) { const low = k === 'arms' && ph.plan.thing ? .12 : least; if (!((k === 'neck' || k === 'belly') && ph.plan.thing) && !(k === 'tail' && snake) && of[k] && (of[k] < low || of[k] > high)) bad(`${k} out of proportion`, of[k]); }          // no belly, tail or neck means nothing to measure. A thing has no neck and no belly, a snake is nearly all tail, and a tall thing may have the tiny arms it was given
  return { faults: out, of, size: { trunk: long / U, wide: t3[0] / long, head: big(h3) / (big(t3) || 1), legs: chain(b.legs.map(l => l.bones)) / long, arms: chain(b.arms.map(l => l.bones)) / long, tail: chain(b.chains.filter(c => c.kind === 'tail').map(c => c.bones)) / long } };
}

export async function examine(line) {
  const c = JSON.parse(line); if (c.error) return { name: c.name, faults: [{ kind: 'no plan', value: c.error }], size: {} };
  try { return { name: c.name, orders: c.orders, ...faults(await layOut(c.phenotype), c.phenotype) }; } catch (e) { return { name: c.name, faults: [{ kind: 'does not build', value: e.stack.slice(0, 260) }], size: {} }; }
}

export function summary(rows) {
  const kinds = new Map(); for (const r of rows) for (const f of r.faults) { if (!kinds.has(f.kind)) kinds.set(f.kind, []); kinds.get(f.kind).push([r.name, f.value]); }
  return [...[...kinds].sort((a, b) => b[1].length - a[1].length).map(([n, l]) => `${l.length}  ${n}: ${l.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5).map(([n, v]) => `${n} (${v})`).join('; ')}`), `${rows.filter(r => r.faults.length).length} of ${rows.length} creatures have a fault`].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), k = args.indexOf('--keep'), keep = k >= 0 ? args.splice(k, 2)[1] : null, rows = []; for (const line of readFileSync(args[0], 'utf8').trim().split('\n')) rows.push(await examine(line));
  if (keep) writeFileSync(keep, JSON.stringify(rows)); console.log(summary(rows));
}
