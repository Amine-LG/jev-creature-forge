import { prepare } from './habitat.js';
import { LEVELS, current } from './quality.js';
// Phenotype in, finished model out. One worker does the work; giving up on a creature stops it at once.
const HERE = new URL('./maker.worker.js', import.meta.url), KEEP = 5, models = new Map();
const COMMON = ['trunk_canine', 'head_canine', 'fore_canine', 'hind_canine', 'tail_canine', 'trunk_feline', 'head_feline', 'fore_feline', 'hind_feline', 'tail_feline', 'barrel_equine', 'fore_equine', 'hind_equine', 'tail_equine', 'head_human', 'bust_human', 'trunk_owl', 'head_owl', 'arm_octopus', 'head_dinosaur', 'trunk_bear', 'head_bear', 'fore_bear', 'hind_bear'];
let worker = null, job = null, next = 1;

function fresh() {
  const w = new Worker(HERE, { type: 'module' });
  w.onmessage = ({ data }) => { if (!job || data.id !== job.id) return; if (data.stage) return job.onStage?.(data.stage); const j = job; job = null; data.error ? j.no(new Error(data.error)) : j.yes(data.model); };
  w.onerror = e => { const j = job; job = null; worker = null; w.terminate(); j?.no(new Error(e.message || 'The builder stopped')); }; return w;
}
// Is a creature being built right now? A picture in another quality waits for it.
export const busy = () => !!job;
export function warm() { worker ||= fresh(); if (!job) worker.postMessage({ warm: COMMON }); }
// How it moves and where it stands are not part of the shape: the same build serves them all.
const dressed = (m, ph) => ({ ...m, manner: ph.manner, habitat: ph.habitat, phenotype: ph });
const stopped = () => new DOMException('Stopped', 'AbortError');

export function make(ph, { signal, onStage, level = current() } = {}) {
  const { detail, texture: size, hairs } = LEVELS[level] || LEVELS.light;
  if (signal?.aborted) return Promise.reject(stopped()); if (ph.habitat) prepare(ph.habitat);          // its place is made ready meanwhile
  const key = JSON.stringify([ph.plan, ph.coat, ph.second, ph.cover, ph.material, ph.pattern, ph.ink, ph.eye, ph.parts, ph.state, ph.scene, ph.looks, ph.head_cover, ph.glass, level]), kept = models.get(key); onStage?.('body');
  if (kept) { models.delete(key); models.set(key, kept); onStage?.('skin'); return Promise.resolve(dressed(kept, ph)); }
  // Work that nobody waits for any more is dropped, not finished: the worker is replaced.
  if (job) { const j = job; job = null; worker?.terminate(); worker = null; j.no(stopped()); }
  return new Promise((yes, no) => {
    worker ||= fresh(); const id = next++; job = { id, yes: m => { m.key = key; m.level = level; models.set(key, m); if (models.size > KEEP) models.delete(models.keys().next().value); yes(dressed(m, ph)); }, no, onStage };
    signal?.addEventListener('abort', () => { if (job?.id !== id) return; job = null; worker?.terminate(); worker = null; no(stopped()); setTimeout(warm, 0); }, { once: true });
    worker.postMessage({ id, ph, size, detail, hairs, deep: LEVELS[level]?.renderer === 'webgl' });
  });
}
