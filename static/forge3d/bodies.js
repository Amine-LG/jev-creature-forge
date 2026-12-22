// Asks workers for assembled bodies and keeps the latest few. A body depends only on its plan, never on a name.
// Work runs in lanes. In a lane that belongs to the screen, a newer wish replaces an older one, so nobody waits for a body that is no longer wanted.
import { Body } from './body.js';
const made = new Map(), lanes = new Map(), KEEP = 8; let next = 0;
export const planKey = plan => JSON.stringify(plan);
export class Outdated extends Error { constructor() { super('A newer body was asked for'); this.name = 'Outdated'; } }

function lane(name) {
  if (lanes.has(name)) return lanes.get(name); const L = { jobs: new Map() }; lanes.set(name, L);
  const drop = error => { for (const j of L.jobs.values()) j.no(error); L.jobs.clear(); L.worker?.terminate(); L.worker = null; };
  L.open = () => { L.worker = new Worker(new URL('./assembly/worker.js', import.meta.url), { type: 'module' }); L.worker.onmessage = ({ data }) => { const j = L.jobs.get(data.id); L.jobs.delete(data.id); if (!j) return; if (data.error) j.no(new Error(data.error)); else j.yes(data.body); }; L.worker.onerror = e => drop(new Error(e.message || 'The assembler stopped')); };
  L.replace = () => { if (L.jobs.size) drop(new Outdated()); }; return L;
}
export function loadBody(plan, detail = 1, { on = 'shared', replace = false } = {}) {
  const key = `${detail}|${planKey(plan)}`; if (made.has(key)) { const job = made.get(key); made.delete(key); made.set(key, job); return job; }
  const L = lane(on); if (replace) L.replace(); if (!L.worker) L.open();
  const job = new Promise((yes, no) => { const id = ++next; L.jobs.set(id, { yes, no }); L.worker.postMessage({ id, plan, detail }); }).then(b => new Body(b, planKey(plan)));
  made.set(key, job); job.catch(() => { if (made.get(key) === job) made.delete(key); }); if (made.size > KEEP) made.delete(made.keys().next().value); return job;
}
