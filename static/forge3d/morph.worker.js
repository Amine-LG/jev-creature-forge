// Finds, away from the page, where every corner of one shape sits on the other.
import { matching } from './morph.js';
self.onmessage = ({ data: { id, job } }) => { try { const steps = matching(job); let s; do s = steps.next(); while (!s.done); self.postMessage({ id, found: s.value }, s.value.flatMap(m => [m.tri.buffer, m.u.buffer, m.v.buffer])); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); } };
