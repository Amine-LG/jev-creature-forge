// Builds one creature off the main thread: parts -> one skin -> hair, colour and light. Bodies are kept, so a new colour never rebuilds a shape.
import { loadPart, noting } from './assembly/library.js';
import { assemble } from './assembly/assemble.js';
import { extras } from './skin/extras.js';
import { bake } from './skin/bake.js';
import { joint } from './motion.js';
import { inked } from './soft.js';
import { corners } from './frame.js';

const DETAIL = .46, bodies = new Map(); let waiting = 0;
async function bodyOf(plan, detail = DETAIL) {
  const key = detail + JSON.stringify(plan); let b = bodies.get(key); if (b) return { body: b, kept: true };
  const parts = noting(loadPart); b = await assemble(plan, parts.load, detail); b.used = parts.used; bodies.set(key, b); for (const [k] of [...bodies].filter(([k]) => (parseFloat(k) > .5) === (detail > .5)).slice(0, detail > .5 ? -1 : -5)) bodies.delete(k);          // the fine ones are large: only the last
  return { body: b, kept: false };
}
const buffers = (v, out = new Set(), seen = new Set()) => { if (!v || typeof v !== 'object' || seen.has(v)) return out; seen.add(v); if (ArrayBuffer.isView(v)) out.add(v.buffer); else if (v instanceof ArrayBuffer) out.add(v); else for (const x of Object.values(v)) buffers(x, out, seen); return out; };
// What the model shares with a kept body is copied, so handing the model over does not empty the body.
const own = (v, mine) => { if (!v || typeof v !== 'object') return v; if (ArrayBuffer.isView(v)) return mine.has(v.buffer) ? v.slice() : v; if (Array.isArray(v)) return v.map(x => own(x, mine)); return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x, mine)])); };

self.onmessage = async ({ data: { id, ph, size, detail, hairs, deep, warm } }) => {
  // A first body built for nobody: afterwards the code runs at full speed, about twice as fast as the first time.
  if (warm) { try { await Promise.all(warm.map(n => loadPart(n).catch(() => null))); if (!bodies.size) { const ph = await (await fetch(new URL('./warmup.json', import.meta.url))).json(); await new Promise(r => setTimeout(r, 0)); if (!waiting) { const { body } = await bodyOf(ph.plan); await new Promise(r => setTimeout(r, 0)); if (!waiting) bake(body, ph, extras(body, ph), { size: 512 }); } } } catch (e) { console.warn(e); } return self.postMessage({ warm: true }); }
  waiting++;
  try {
    const t0 = performance.now(), { body, kept } = await bodyOf(ph.plan, detail), t1 = performance.now(); self.postMessage({ id, stage: 'skin' });
    const more = extras(body, ph), baked = bake(body, ph, more, { size, hairs, deep }), t2 = performance.now(); if (baked.hairMap) baked.hairMap = { ...baked.hairMap, data: baked.hairMap.data.slice() };      // the picture of a hair is shared by all creatures
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of [baked.skin.pos, ...(baked.extras || []).map(e => e.pos)]) for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
    const model = own({ height: body.height, unit: body.unit, box: { min: lo, max: hi }, extras: [], bones: body.bones, eyes: body.eyes, eye: ph.eye, used: body.used, scene: ph.scene, sockets: body.sockets, rig: { ...body.rig, legs: body.legs, arms: body.arms, chains: body.chains, upper: body.upper, float: ph.plan?.float }, ...baked }, buffers(body)); joint(model, { pairs: ph.parts?.wings?.pairs }); if (!deep) { model.ink = inked(model); model.corners = corners(model); }          // High is drawn by the graphics card, over its light twin
    model.stats = { ...(baked.stats || {}), ms: { ...(baked.stats?.ms || {}), body: Math.round(t1 - t0), skin: Math.round(t2 - t1) }, kept, verts: baked.skin.pos.length / 3 };
    self.postMessage({ id, model }, [...buffers(model)]);
  } catch (error) { console.error(error); self.postMessage({ id, error: String(error?.message || error) }); } finally { waiting--; }
};
