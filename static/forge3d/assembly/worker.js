// Assembles bodies off the main thread, so the page stays smooth while a creature takes shape.
import { loadPart } from './library.js';
import { assemble } from './assemble.js';
self.onmessage = async ({ data: { id, plan, detail } }) => {
  try { const body = await assemble(plan, loadPart, detail); const share = new Set(); for (const v of Object.values(body)) if (ArrayBuffer.isView(v)) share.add(v.buffer); self.postMessage({ id, body }, [...share]); }
  catch (error) { self.postMessage({ id, error: String(error?.message || error) }); }
};
