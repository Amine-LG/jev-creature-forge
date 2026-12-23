// "Why Jev?": one sentence, the same code, twice. Left from what code alone finds in the words (backend/words_only.py), right from Jev's
// saved answers. No call to Jev. The two are built by a builder of their own, so the creature on the page is never held up or thrown away.
import { versus } from './server.js';
import { LEVELS } from '../forge3d/quality.js';
import { IDEAS } from './words.js';

const WIDTH = 720, HEIGHT = 640;
const FINDS = 'finds names, colours and numbers in your words', NOTHING = 'found no word it knows';
const PAGE = `<header><h2 id="versus-title">Why Jev?</h2><button class="bare back" type="button" aria-label="Back"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg><span>Back</span></button></header>
<p class="vs-line" role="status"></p>
<div class="vs-pair">${[['alone', 'Code alone', FINDS], ['with', 'Code with Jev', 'Jev also judges what your words mean']].map(([side, title, says]) =>
    `<figure data-side="${side}"><div><img alt="" hidden><span>Building…</span></div><figcaption><b>${title}</b> <em>${says}</em></figcaption></figure>`).join('')}</div>
<p class="vs-alike" hidden>Here code alone gets it right too. Jev matters when a sentence has to be understood. <button type="button"></button></p>`;

// Builds a body off the page's thread and photographs it from the front left, both in the same way.
async function studio(signal) {
  const { Viewer } = await import('../forge3d/viewer.js'), worker = new Worker(new URL('../forge3d/maker.worker.js', import.meta.url), { type: 'module' }), { detail, texture: size, hairs } = LEVELS.light;
  signal.addEventListener('abort', () => worker.terminate(), { once: true }); let next = 0;
  const build = ph => new Promise((yes, no) => {
    const id = ++next, stopped = () => no(new DOMException('Stopped', 'AbortError')); if (signal.aborted) return stopped(); signal.addEventListener('abort', stopped, { once: true });
    worker.onmessage = ({ data }) => { if (data.id !== id || data.stage) return; data.error ? no(new Error(data.error)) : yes({ ...data.model, level: 'light', manner: ph.manner, habitat: ph.habitat, phenotype: ph }); };
    worker.onerror = e => no(new Error(e.message || 'The builder stopped')); worker.postMessage({ id, ph, size, detail, hairs, deep: false });
  });
  return {
    end: () => worker.terminate(),
    async picture(ph) { const model = await build(ph), eye = new Viewer(document.createElement('canvas')); try { eye.refine = () => {}; eye.background('off'); eye.play('rest'); eye.show(model); return await eye.picture({ width: WIDTH, height: HEIGHT }); } finally { eye.dispose(); } },
  };
}

export function mountVersus({ onTry }) {
  const dialog = document.createElement('dialog'); dialog.id = 'versus-dialog'; dialog.setAttribute('aria-labelledby', 'versus-title'); dialog.innerHTML = PAGE; document.body.append(dialog);
  const line = dialog.querySelector('.vs-line'), frames = [...dialog.querySelectorAll('figure')], alike = dialog.querySelector('.vs-alike'), idea = alike.querySelector('button'); let stop = null, seen = { key: '', prompt: '', pictures: [] }, next = '';
  idea.addEventListener('click', () => { dialog.close(); onTry(next); });
  dialog.querySelector('button').addEventListener('click', () => dialog.close()); dialog.addEventListener('close', () => stop?.abort());
  dialog.addEventListener('keydown', e => e.stopPropagation());          // Escape closes this, and nothing behind it
  const draw = () => {
    const quote = document.createElement('q'); quote.textContent = seen.prompt; line.replaceChildren(quote, ' Both are built by the same code.');
    frames[0].querySelector('em').textContent = seen.found === false ? NOTHING : FINDS; alike.hidden = !seen.alike;
    frames.forEach((f, i) => { const url = seen.pictures[i], img = f.querySelector('img'); img.hidden = !url; f.querySelector('span').hidden = !!url; if (url) { img.src = url; img.alt = `${f.querySelector('b').textContent}: ${seen.prompt}`; } else img.removeAttribute('src'); });
  };

  async function open(genome) {
    if (!genome?.judged) return; const key = JSON.stringify(genome.judged); stop?.abort(); const { signal } = stop = new AbortController();
    if (seen.key !== key) { seen.pictures.forEach(URL.revokeObjectURL); seen = { key, prompt: genome.judged.description || '', pictures: [] }; }
    const mine = seen, others = IDEAS.filter(t => t !== mine.prompt); next = others[Math.floor(Math.random() * others.length)]; idea.textContent = `Try “${next}”`; draw(); if (!dialog.open) dialog.showModal(); if (mine.pictures.filter(Boolean).length === 2) return; let camera;
    try {
      const got = await versus({ genome }, signal); Object.assign(mine, { prompt: got.prompt, found: got.found, alike: got.alike }); draw(); camera = await studio(signal);
      for (const [i, ph] of [got.alone, got.with].entries()) { if (mine.pictures[i]) continue; const blob = await camera.picture(ph); if (signal.aborted) return; mine.pictures[i] = URL.createObjectURL(blob); draw(); }
    } catch (e) {
      if (signal.aborted) return; console.warn(e); line.textContent = 'The two pictures could not be made.'; for (const f of frames) f.querySelector('span').hidden = true;
    } finally { camera?.end(); }
  }
  return { open };
}
