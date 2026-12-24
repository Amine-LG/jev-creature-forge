import { prepare } from './habitat.js';
import { LEVELS, drawn } from './quality.js';
// Phenotype in, finished model out. One worker does the work; giving up on a creature stops it at once.
const HERE = new URL('./maker.worker.js', import.meta.url), KEEP = 4, models = new Map();
const COMMON = ['trunk_canine', 'head_canine', 'fore_canine', 'hind_canine', 'tail_canine', 'trunk_feline', 'head_feline', 'fore_feline', 'hind_feline', 'tail_feline', 'barrel_equine', 'fore_equine', 'hind_equine', 'tail_equine', 'head_human', 'bust_human', 'trunk_owl', 'head_owl', 'arm_octopus', 'head_dinosaur', 'trunk_bear', 'head_bear', 'fore_bear', 'hind_bear'];
let worker = null, job = null, next = 1;

function fresh() {
  const w = new Worker(HERE, { type: 'module' });
  w.onmessage = ({ data }) => { if (!job || data.id !== job.id) return; if (data.stage) return job.onStage?.(data.stage); const j = job; job = null; data.error ? j.no(new Error(data.error)) : j.yes(data.model); };
  w.onerror = e => { const j = job; job = null; worker = null; w.terminate(); j?.no(new Error(e.message || 'The builder stopped')); }; return w;
}
// Is somebody waiting for a creature right now? A picture in another quality waits for it.
export const busy = () => !!job && !job.spare;
export function warm() { worker ||= fresh(); if (!job) worker.postMessage({ warm: COMMON }); }
// How it moves and where it stands are not part of the shape: the same build serves them all.
// Everything else is: a property nobody thought of costs one more build, never an old picture.
const shape = ({ manner, habitat, movement, expression, name, label, why, explain, ratings, height_m, version, fallback, approx, missed, note, ...rest }) => rest;
const dressed = (m, ph) => ({ ...m, manner: ph.manner, habitat: ph.habitat, phenotype: ph });
const stopped = () => new DOMException('Stopped', 'AbortError');
// Finished creatures are kept: a few light ones, so that undo and a lighter picture come at once, and only the last of the large ones.
const keep = (key, m) => { models.delete(key); models.set(key, m); for (const level of Object.keys(LEVELS)) { const of = [...models].filter(([, m]) => m.level === level); for (const [k] of of.slice(0, Math.max(0, of.length - (level === 'light' ? KEEP : 1)))) models.delete(k); } };

// spare: made ahead of time, for nobody yet. It gives way to every creature somebody waits for.
export function make(ph, { signal, onStage, level = drawn(), spare = false } = {}) {
  const { detail, texture: size, hairs } = LEVELS[level] || LEVELS.light;
  if (signal?.aborted) return Promise.reject(stopped()); if (ph.habitat) prepare(ph.habitat);          // its place is made ready meanwhile
  const key = JSON.stringify([shape(ph), level]), kept = models.get(key); onStage?.('body');
  if (kept) { keep(key, kept); onStage?.('skin'); return Promise.resolve(dressed(kept, ph)); }
  if (spare && job) return Promise.reject(stopped());
  // Work that nobody waits for any more is dropped, not finished: the worker is replaced. What is just being made ahead of time is taken over.
  const same = job?.spare && job.key === key; if (job && !same) { const j = job; job = null; worker?.terminate(); worker = null; j.no(stopped()); }
  return new Promise((yes, no) => {
    const done = m => { m.key = key; m.level = level; keep(key, m); yes(dressed(m, ph)); }; let id; if (same) { const { yes: first, no: lost } = job; id = job.id; Object.assign(job, { spare, onStage, yes: m => { first(m); done(m); }, no: e => { lost(e); no(e); } }); } else { worker ||= fresh(); id = next++; job = { id, key, spare, yes: done, no, onStage }; }
    signal?.addEventListener('abort', () => { if (job?.id !== id) return; job = null; worker?.terminate(); worker = null; no(stopped()); setTimeout(warm, 0); }, { once: true });
    if (!same) worker.postMessage({ id, ph, size, detail, hairs, deep: LEVELS[level]?.renderer === 'webgl' });
  });
}
