// A creature Jev judged earlier, forged once more in the browser: the same rounds, one after the other, as a real run sends them. No Jev call.
//   await replay(page, 'grimspike', { gap: 900, last: 1500 })      before page.goto(). Everything else still goes to the real server.
// The ready-made creatures bring the answers. An edit is answered with a real change of size (the head, or the legs of a thing that has no head) and the first round of another creature.
import { existsSync, readFileSync } from 'node:fs';
// The ones of earlier versions are in fixtures/older/ready.
const read = name => JSON.parse(readFileSync([`../static/gallery/${name}.json`, `./fixtures/older/ready/${name}.json`].map(p => new URL(p, import.meta.url)).find(existsSync)));
// The sentence a ready-made creature was made from: what a test has to type, so that no picture ever shows one creature under the words of another.
export const words = name => read(name).prompt;
export async function replay(page, name, { gap = 900, last = 1200, other = 'captain-marble' } = {}) {
  await page.addInitScript(({ kept, second, gap, last }) => {
    const native = window.fetch.bind(window), wait = ms => new Promise(ok => setTimeout(ok, ms)), line = e => new TextEncoder().encode(JSON.stringify(e) + '\n'); window.asked = [];
    window.fetch = async (path, init = {}) => {
      if (path !== '/api/generate' && path !== '/api/edit') return native(path, init); const body = JSON.parse(init.body), edit = path === '/api/edit'; if (!edit && body.prompt !== kept.prompt) throw new Error(`These answers belong to "${kept.prompt}", not to "${body.prompt}"`); window.asked.push(body.instruction || body.prompt);
      const part = kept.phenotype.plan.thing ? 'legs' : 'head', change = { do: 'scale', part, by: 1.4 }, genome = edit ? { ...body.genome, edits: [...(body.genome.edits || []), change] } : kept.genome, history = edit ? body.history : kept.decisions;
      const r = await native('/api/phenotype', { method: 'POST', headers: init.headers, body: JSON.stringify({ genome, history }) }), built = await r.json(), tree = edit ? [{ ...second.tree[0], items: second.tree.flatMap(l => l.items).slice(0, 9) }] : kept.tree;
      const done = { type: 'done', ...built, decisions: history, tree, totals: { requests: edit ? 1 : 6, reported_cost_usd: edit ? .0004 : .00058 }, ...(edit ? { changes: [{ part, text: part === 'legs' ? 'Bigger legs' : 'A bigger head', order: change }] } : {}) };
      return new Response(new ReadableStream({ async start(c) { let over = false; init.signal?.addEventListener('abort', () => { over = true; try { c.error(new DOMException('Stopped', 'AbortError')); } catch { /* ended already */ } }); c.enqueue(line({ type: 'start' })); for (const l of tree) { await wait(gap); if (over) return; c.enqueue(line({ type: 'decisions', ...l })); } await wait(last); if (over) return; c.enqueue(line(done)); c.close(); } }));
    };
  }, { kept: read(name), second: read(other), gap, last });
}
