// The Download button: a rigged, textured model for 3D programs, or a solid for a 3D printer.
//   exportGLB(view, phenotype, { title, onProgress }) -> Blob (.glb)
//   exportSTL(view, phenotype, { title, onProgress }) -> Blob (.stl)
//   openDownload(button, view, phenotype, title)      -> small menu; saves a .zip with the model and its credits
import { buildGLB, lidded } from './glb.js';
import { rest, standing } from './clips.js';
import { lengths, plant } from './hair.js';
import { creditsFor, creditsText, loadCredits } from './credits.js';

const nextFrame = () => new Promise(r => (document.hidden ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0))));
export const fileName = title => (title || 'creature').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_-]+/g, '-').split('-').slice(0, 7).join('-').slice(0, 60) || 'creature';

// One worker per download, so its memory goes back when the file is done.
async function withWorker(onNote, use) {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), wait = new Map(); let n = 0; const fail = e => { for (const { no } of wait.values()) no(new Error(e.message || 'The exporter stopped')); wait.clear(); };
  w.onmessage = ({ data }) => { if (data.note) return onNote(data.note); const job = wait.get(data.id); wait.delete(data.id); if (data.error) job.no(new Error(data.error)); else job.yes(data.result); }; w.onerror = fail;
  try { return await use((job, args) => new Promise((yes, no) => { const id = ++n; wait.set(id, { yes, no }); w.postMessage({ id, job, args }); })); } finally { w.terminate(); }
}
const creatureOf = v => { const c = v?.creature || v; if (!c?.family) throw new Error('There is no 3D creature to download yet'); return c; };
async function prepared(view, ph, o) { const creature = creatureOf(view); if (view.chain) await view.chain; const credits = o.credits || creditsFor(ph, await loadCredits()); if (credits.missing.length) console.error('No credit recorded for', credits.missing); return { creature: creatureOf(view) || creature, credits, title: o.title || ph.label || 'Creature', say: o.onProgress || (() => {}) }; }
let busy = Promise.resolve(); const oneAtATime = job => { const run = busy.then(job, job); busy = run.catch(() => {}); return run; };

export const exportGLB = (view, ph, options = {}) => oneAtATime(async () => {
  const { creature, credits, title, say } = await prepared(view, ph, options); let bytes, stats; const t = performance.now(); await withWorker(say, async work => { ({ bytes, stats } = await buildGLB(creature, ph, { credits, title, size: options.size || 2048, work, say, pause: nextFrame })); }); if (view.studio) view.dirty = true;
  stats.seconds = (performance.now() - t) / 1000; const blob = new Blob([bytes], { type: 'model/gltf-binary' }); blob.stats = stats; return blob;
});

export const exportSTL = (view, ph, options = {}) => oneAtATime(async () => {
  const { creature, credits, title, say } = await prepared(view, ph, options), t = performance.now(); say('Gathering the parts'); await nextFrame(); const args = printable(creature, ph, options); args.note = `Jev Creature Forge. ${credits.sources.length ? 'CC BY parts, keep CREDITS.txt: ' + credits.sources.map(s => s.author).join(', ') : 'No outside sculpture used'}`;
  const r = await withWorker(say, work => work('solid', args)), blob = new Blob([r.file], { type: 'model/stl' }); blob.stats = { triangles: r.tri.length / 3, shells: r.shells, dropped: r.dropped, linked: r.linked, volume_cm3: r.volume / 1000, contact_mm2: r.contact, voxel_mm: r.voxel, grid: r.grid, mm: r.mm, low: r.low, scale: r.mm * creature.family.height / (ph.height_m * 1000), seconds: (performance.now() - t) / 1000, locks: args.locks.length }; return blob;
});

// In a print the coat is mostly solid: raised skin with low tufts on it, so there are no caves to trap supports or snap.
const plump = (l, U) => Math.min(.034 * U, .36 * l);
// Everything visible, standing as it does on the page, in body units. Whiskers are left out: at this size they would be a tenth of a millimetre thick.
function printable(creature, ph, { longest = 160 } = {}) {
  const F = creature.family, U = F.unit, len = lengths(creature), M = standing(creature), skin = lidded(F, F.base, F.squint), normal0 = new Float32Array(F.normal0.length), dir = new Float32Array(F.dir.length), base = new Float32Array(skin.length);
  for (let i = 0; i < F.count; i++) { const h = plump(len[i], U), m = new Float64Array(16); for (let k = 0; k < 4; k++) { const w = F.weights[i * 4 + k]; if (w) { const e = M[F.joints[i * 4 + k]].elements; for (let j = 0; j < 16; j++) m[j] += e[j] * w; } }
    const o = i * 3, put = (from, to, one) => { for (let k = 0; k < 3; k++) to[o + k] = m[k] * from[o] + m[4 + k] * from[o + 1] + m[8 + k] * from[o + 2] + (one ? m[12 + k] : 0); }; put(skin, base, true); put(F.normal0, normal0); put(F.dir, dir); const l = Math.hypot(normal0[o], normal0[o + 1], normal0[o + 2]) || 1; for (let k = 0; k < 3; k++) { normal0[o + k] /= l; skin[o + k] = base[o + k] + normal0[o + k] * h; } }
  const surfaces = [{ pos: skin, tri: F.index }], hang = rest(creature, creature.uniforms.uTime.value); for (const e of hang.eyes) surfaces.push(ball(e.at.clone().applyMatrix4(M[e.bone]), e.r * 1.03)); for (const p of hang.items) if (p.item.name !== 'whiskers') surfaces.push(...pieces(p.item.mesh.geometry, p.item.bone >= 0 ? p.matrix.clone().premultiply(M[p.item.bone]) : p.matrix));
  let far = 0; for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (const s of surfaces) for (let i = k; i < s.pos.length; i += 3) { a = Math.min(a, s.pos[i]); b = Math.max(b, s.pos[i]); } far = Math.max(far, b - a); } const mm = longest / far, vane = creature.uniforms.vane.value > 0;
  const { roots } = plant({ family: Object.assign(Object.create(F), { base, normal0, dir }), uniforms: creature.uniforms }, { len, most: 9000, cover: vane ? 1.8 : 2.6, wide: l => l * mm < (vane ? 1.6 : 2.6) ? 0 : Math.min(vane ? 2.4 : 1.6, Math.max(.75, l * mm * (vane ? .30 : .18))) / mm });
  return { surfaces, locks: roots.map(({ p, n, d, len: l, width, rnd }) => ({ p: p.map((v, k) => v + n[k] * plump(l, U)), n, d, len: l, width, rnd })), longest, grounded: F.legs.length > 0 };
}
function ball(at, r) { const pos = [], tri = [], W = 20, H = 12; for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) { const a = y / H * Math.PI, b = x / W * Math.PI * 2; pos.push(at.x + r * Math.sin(a) * Math.cos(b), at.y + r * Math.cos(a), at.z + r * Math.sin(a) * Math.sin(b)); if (y) { const i = y * W + x, j = y * W + (x + 1) % W; tri.push(i - W, j - W, i, j - W, j, i); } } return { pos: Float32Array.from(pos), tri: Uint32Array.from(tri) }; }
// Splits a part into closed tubes (ends capped) and open sheets such as feathers and wing skin.
function pieces(g, matrix) {
  const P = g.attributes.position.array, n = P.length / 3, src = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), e = matrix.elements, seen = new Map(), id = new Uint32Array(n), pos = [], flip = matrix.determinant() < 0; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`; if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } id[i] = seen.get(k); }
  const up = Int32Array.from({ length: pos.length / 3 }, (_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, tri = []; for (let t = 0; t < src.length; t += 3) { let [a, b, c] = [id[src[t]], id[src[t + 1]], id[src[t + 2]]]; if (a === b || b === c || a === c) continue; if (flip) [b, c] = [c, b]; tri.push(a, b, c); up[find(b)] = find(a); up[find(c)] = find(a); }
  const groups = new Map(); for (let t = 0; t < tri.length; t += 3) { const r = find(tri[t]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(tri[t], tri[t + 1], tri[t + 2]); }
  const closed = [], sheets = []; for (const T of groups.values()) { const next = new Map(), has = new Set(); for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) has.add(T[t + k] * 1e6 + T[t + (k + 1) % 3]); for (const h of has) { const a = Math.floor(h / 1e6), b = h % 1e6; if (!has.has(b * 1e6 + a)) next.set(b, a); } const loops = []; while (next.size) { const s = next.keys().next().value, loop = [s]; let v = next.get(s); next.delete(s); while (v !== undefined && v !== s) { loop.push(v); const w = next.get(v); next.delete(v); v = w; } loops.push(loop); }
    if (loops.length === 1 && !tubular(T, loops[0], pos)) { sheets.push(...T); continue; } for (const l of loops) { const m = pos.length / 3; pos.push(...[0, 1, 2].map(k => l.reduce((s, v) => s + pos[v * 3 + k], 0) / l.length)); l.forEach((v, i) => T.push(v, l[(i + 1) % l.length], m)); } closed.push(...T); }
  const all = Float32Array.from(pos); return [closed.length && { pos: all, tri: Uint32Array.from(closed) }, sheets.length && { pos: all, tri: Uint32Array.from(sheets), sheet: true }].filter(Boolean);
}
const areaOf = (T, p) => { let s = 0; for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]); s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };
function tubular(T, loop, p) { const m = p.length / 3, q = [...p, ...[0, 1, 2].map(k => loop.reduce((s, v) => s + p[v * 3 + k], 0) / loop.length)], cap = []; loop.forEach((v, i) => cap.push(v, loop[(i + 1) % loop.length], m)); return areaOf(T, p) > 3 * areaOf(cap, q); }

const ABOUT = {
  glb: ph => [`ABOUT THE .GLB`, `Metres, Y up, facing +Z. True size: ${ph.height_m} m at the shoulder.`, 'Clips: Idle, Walk (when it has walking legs), Look. All loop. Walk stays on the spot; its extras hold the matching ground speed.', 'Fur and feathers are a separate object. Hide it for a lighter model: the coat is also painted on the skin.'],
  stl: (ph, s) => ['ABOUT THE .STL', 'Millimetres, Z up, one closed solid. STL has no colour.', `Printed as it is, the longest side is 16 cm (1:${(1 / s.scale).toFixed(1)}). Scale it freely; below 10 cm thin parts may break.`, s.contact_mm2 > 20 ? 'The soles are cut flat so it stands. Use supports under the belly and head.' : 'It has no feet to stand on: print it with supports or add a base.', 'Whiskers are left out; they would be too thin to print.'],
};
const CHOICES = [['glb', '3D model', 'GLB for Blender, Unity, Unreal, Godot. Moves, with textures.'], ['stl', '3D print', 'STL, one closed solid, 16 cm long.']];
let open = null;
// Shows the two choices beside the button. The model and its credits are saved together in one .zip.
export function openDownload(anchor, view, phenotype, title) {
  if (open) { const same = open.anchor === anchor; if (open.working) return open.box; open.close(); if (same) return null; } style(); const box = document.createElement('div'); box.className = 'download-menu'; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', 'Download'); const note = document.createElement('p'); note.setAttribute('role', 'status');
  const close = () => { box.remove(); removeEventListener('pointerdown', outside, true); removeEventListener('keydown', key, true); removeEventListener('resize', put); anchor.setAttribute('aria-expanded', 'false'); if (open?.box === box) open = null; }, outside = e => { if (!open?.working && !box.contains(e.target) && !anchor.contains(e.target)) close(); }, key = e => { if (e.key === 'Escape' && !open?.working) { e.stopPropagation(); close(); anchor.focus(); } };
  const put = () => { const a = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight; box.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, a.right - w))}px`; box.style.top = `${a.bottom + 8 + h < innerHeight ? a.bottom + 8 : Math.max(8, a.top - h - 8)}px`; };
  const buttons = CHOICES.map(([kind, name, what]) => { const b = document.createElement('button'), s = document.createElement('strong'), i = document.createElement('span'); b.type = 'button'; b.dataset.download = kind; b.setAttribute('role', 'menuitem'); s.textContent = name; i.textContent = what; b.append(s, i); b.addEventListener('click', async () => {
    buttons.forEach(x => { x.disabled = true; }); open.working = true; box.classList.add('working'); const say = t => { note.textContent = `${t}…`; }; say('Starting');
    try { const { blob, name: file } = await pack(kind, view, phenotype, title, say); const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); note.textContent = `Saved ${file}. The credits are inside.`; }
    catch (error) { console.error(error); note.textContent = `That did not work: ${error.message.split('\n')[0]}`; } finally { if (open) open.working = false; box.classList.remove('working'); buttons.forEach(x => { x.disabled = false; }); put(); }
  }); return b; }); box.append(...buttons, note); document.body.append(box); anchor.setAttribute('aria-haspopup', 'menu'); anchor.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', outside, true); addEventListener('keydown', key, true); addEventListener('resize', put); open = { anchor, box, close }; put(); buttons[0].focus(); return box;
}
// The archive the menu saves: creature.glb or creature.stl, and CREDITS.txt beside it.
export async function pack(kind, view, ph, title, onProgress = () => {}) {
  const credits = creditsFor(ph, await loadCredits()), blob = await (kind === 'stl' ? exportSTL : exportGLB)(view, ph, { credits, title, onProgress }), base = fileName(title), text = creditsText(credits, { title: title || 'Creature', about: ABOUT[kind](ph, blob.stats) }); onProgress('Adding the credits');
  const data = new Uint8Array(await blob.arrayBuffer()), out = await withWorker(() => {}, work => work('zip', { files: [{ name: `${base}.${kind}`, data }, { name: 'CREDITS.txt', data: text }] })); return { blob: new Blob([out], { type: 'application/zip' }), name: `${base}-${kind}.zip`, stats: blob.stats };
}

function style() { if (document.getElementById('download-style')) return; const s = document.createElement('style'); s.id = 'download-style'; s.textContent = `.download-menu { position: fixed; z-index: 30; width: min(310px, calc(100vw - 16px)); box-sizing: border-box; padding: 6px; display: grid; gap: 2px; border-radius: 16px; background: rgba(22,23,17,.94); border: 1px solid rgba(243,240,230,.16); color: #f3f0e6; font: 400 14px/1.4 "Avenir Next", "Segoe UI", system-ui, sans-serif; box-shadow: 0 12px 40px rgba(0,0,0,.4); }
.download-menu button { display: grid; gap: 1px; text-align: left; font: inherit; color: inherit; background: none; border: 0; border-radius: 11px; padding: 10px 12px; cursor: pointer; } .download-menu button:hover:enabled { background: rgba(243,240,230,.09); } .download-menu button:disabled { opacity: .5; cursor: progress; } .download-menu button:focus-visible { outline: 2px solid #e9b872; outline-offset: -2px; }
.download-menu strong { font-weight: 600; font-size: 15px; } .download-menu span, .download-menu p { color: rgba(243,240,230,.72); } .download-menu p { margin: 0; padding: 6px 12px 8px; } .download-menu p:empty { display: none; }`; document.head.append(s); }
