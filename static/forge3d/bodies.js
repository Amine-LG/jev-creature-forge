// Asks the worker for assembled bodies and keeps the latest few. A body depends only on its plan, never on a name.
import { Body } from './body.js';
let worker, next = 0; const waiting = new Map(), made = new Map();
export const planKey = plan => JSON.stringify(plan);
export function loadBody(plan, detail = 1) {
  const key = `${detail}|${planKey(plan)}`; if (made.has(key)) return made.get(key);
  if (!worker) { worker = new Worker(new URL('./assembly/worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w.no(new Error(data.error)); else w.yes(data.body); }; worker.onerror = e => { for (const w of waiting.values()) w.no(new Error(e.message || 'The assembler stopped')); waiting.clear(); worker = null; }; }
  const job = new Promise((yes, no) => { const id = ++next; waiting.set(id, { yes, no }); worker.postMessage({ id, plan, detail }); }).then(b => new Body(b, planKey(plan)));
  made.set(key, job); job.catch(() => made.delete(key)); if (made.size > 5) made.delete(made.keys().next().value); return job;
}
