// Connects the forge's state to the living view: parts, reasons, runner-ups, edits and Jev's optional look.
const KIND = { jev: 'Jev judged', words: 'Your words', code: 'Code rule' };
const NAMES = { body: 'Body', coat: 'Coat', eyes: 'Eyes', head: 'Head', muzzle: 'Muzzle', ears: 'Ears', neck: 'Neck', legs: 'Legs', feet: 'Feet', tail: 'Tail', horns: 'Horns', wings: 'Wings' };
const ORDER = ['body', 'coat', 'head', 'eyes', 'ears', 'muzzle', 'neck', 'legs', 'feet', 'tail', 'horns', 'wings'];
const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-creature-forge': '1' }, body: JSON.stringify(body) }); const data = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(typeof data.detail === 'string' ? data.detail : `Request failed (${r.status}).`); e.status = r.status; throw e; } return data; };

export class Stage3D {
  static async create(app) {
    const s = new Stage3D(app); s.wire();
    try { const m = await import('/static/forge3d/view.js'); s.reason = m.gpuReason(); if (!s.reason) { s.view = new m.View(app.$('#wild'), { onPick: p => s.picked(p), onQuality: (t, fps) => s.quality(t, fps), onBusy: on => app.$('#wave-chip').parentElement.classList.toggle('assembling', on) }); const example = await (await fetch('/static/examples/six-legs-dark.json')).json(); if (!app.state.genome.body_plan && !app.state.busy) { s.example = true; app.els.empty.classList.add('hidden'); document.body.dataset.mode = '3d'; await s.view.show(example); app.$('#specimen-name').textContent = 'A six-legged predator that evolved in total darkness'; app.$('#specimen-kind').textContent = 'An example. Describe your own below.'; } } }
    catch (error) { console.error(error); s.view = null; s.reason = 'The 3D view could not start.'; document.body.dataset.mode = 'empty'; app.els.empty.classList.remove('hidden'); }
    if (s.reason) app.$('#specimen-name').textContent = 'Empty forge'; return s;
  }
  constructor(app) { this.app = app; this.view = null; this.example = false; }
  owns(state) { return !!(this.view && (state.phenotype?.plan && !this.view.failed || state.busy && this.holding)); }
  mode() { const { state } = this.app, on = this.owns(state) || this.example; document.body.dataset.mode = on ? '3d' : state.genome.body_plan ? '2d' : 'empty'; if (!on) this.view?.hide(); }
  reading() { this.example = false; if (this.view) this.view.seen = false; this.holding = !!this.view?.ph && document.body.dataset.mode === '3d'; this.app.$('#unsure').replaceChildren(); this.app.$('#flat-note').textContent = ''; this.app.$('#specimen-kind').textContent = ''; this.app.$('#body-pane').replaceChildren(); this.close(); this.mode(); }
  update(state, { settled = false } = {}) {
    const { $ } = this.app, ph = state.phenotype; if (!ph) { if (settled) { this.holding = false; this.mode(); } return; } this.holding = false; this.example = false;
    this.plain(false); if (ph.plan && this.view) { this.view.show(ph).catch(() => { this.app.toast('The 3D view stopped, so this is the 2D drawing.'); this.mode(); window.CreatureForge.draw(); }); $('#flat-note').textContent = ''; }
    else $('#flat-note').textContent = `2D drawing. ${ph.plan ? this.reason : ph.fallback}`;
    $('#specimen-kind').textContent = ph.label ? `${ph.label}${ph.height_m ? ` · ${ph.height_m < 1 ? `${Math.round(ph.height_m * 100)} cm` : `${ph.height_m.toFixed(1)} m`} at the shoulder` : ''}` : ''; this.mode(); this.body(ph); if (settled) this.unsure(state);
  }
  async sculpt(state) {                             // hand edits: same code path as words, no model call
    clearTimeout(this.wait); this.wait = setTimeout(async () => { if (!state.phenotype) return; try { const history = [...state.decisions, ...Object.keys(state.manual).map(gene => ({ gene, origin: 'edit', primitive: 'manual', probabilities: {} }))]; const r = await post('/api/phenotype', { genome: { ...state.genome, ...state.manual }, history }); state.phenotype = r.phenotype; this.update(state); window.CreatureForge.draw(); } catch (e) { this.app.toast(e.message); } }, 160);
  }
  async reopen(state) { const r = await post('/api/phenotype', { genome: { ...state.genome, ...state.manual }, history: state.decisions }); state.genome = { ...r.genome, ...Object.fromEntries(Object.entries(state.genome)) }; state.phenotype = r.phenotype; state.alternatives = r.alternatives; this.update(state, { settled: true }); }
  replay(state) { this.view.rebuild = true; this.view.show({ ...state.phenotype }); }
  whole() { this.view?.frameWhole(); this.close(); }
  close() { this.app.els.inspector.classList.add('hidden'); this.app.$('#body-pane').querySelectorAll('[aria-current]').forEach(b => b.removeAttribute('aria-current')); }
  reasons(part, ph = this.view?.ph) { const w = ph?.why || {}, own = w[part] || []; return part === 'body' ? [...own, ...(w.coat || [])] : own.length ? own : (w.body || []).slice(0, 1); }
  picked(part) {
    const { $, els, state } = this.app; if (!part) { this.close(); return; } const ph = state.phenotype || this.view.ph; $('#part-name').textContent = part === 'horns' && ph.parts?.horns?.kind === 'antlers' ? 'Antlers' : NAMES[part] || part; const list = $('#part-why'); list.replaceChildren(...this.reasons(part, ph).map(r => this.line(r))); this.gene = this.reasons(part, ph).find(r => r.gene)?.gene; els.inspector.classList.remove('hidden'); els.inspector.classList.add('is-3d'); $('#part-trail').classList.toggle('hidden', !state.decisions.length || !this.gene); $('#body-pane').querySelectorAll('[data-body-part]').forEach(b => b.dataset.bodyPart === part ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  // The same request with every answer Jev gave replaced by the neutral default. Your own words stay. No call.
  plain(on) { const b = this.app.$('#plain'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'With Jev' : 'Without Jev'; document.body.classList.toggle('without-jev', on); }
  async compare() {
    const { state, toast } = this.app, on = this.app.$('#plain').getAttribute('aria-pressed') !== 'true'; if (!state.phenotype || state.busy) { toast('Forge a creature first.'); return; } this.close();
    if (!on) { this.plain(false); await this.view.show(state.phenotype); this.body(state.phenotype); return; }
    const r = await post('/api/phenotype', { genome: { ...state.genome, ...state.manual }, history: state.decisions, without_jev: true }); this.plain(true); await this.view.show(r.phenotype); this.body(r.phenotype);
  }
  tally(ph) { const n = { jev: 0, words: 0, code: 0 }; for (const rows of Object.values(ph.why || {})) for (const r of rows) if (r.kind in n) n[r.kind]++; const p = document.createElement('p'); p.className = 'tally'; for (const k of ['jev', 'words', 'code']) { const s = document.createElement('span'), b = document.createElement('b'); s.className = `kind-${k}`; b.textContent = n[k]; s.append(b, document.createTextNode({ jev: ' from Jev', words: ' from your words', code: ' from code' }[k])); p.append(s); } return p; }
  line(r) { const li = document.createElement('li'), k = document.createElement('small'); k.textContent = KIND[r.kind] || r.kind; k.className = `kind-${r.kind}`; li.append(k, document.createTextNode(r.text)); return li; }
  body(ph) {
    const pane = this.app.$('#body-pane'); pane.replaceChildren(this.tally(ph), ...ORDER.filter(p => ph.why?.[p]?.length).map(part => { const b = document.createElement('button'), h = document.createElement('strong'), ul = document.createElement('ul'); b.type = 'button'; b.dataset.bodyPart = part; b.className = 'body-part'; h.textContent = part === 'horns' && ph.parts?.horns?.kind === 'antlers' ? 'Antlers' : NAMES[part]; ul.append(...ph.why[part].map(r => this.line(r))); b.append(h, ul); b.addEventListener('click', () => { const p = part === 'coat' ? 'body' : part; if (this.view?.creature && this.owns(this.app.state)) { this.view.lookAt(p); this.picked(p); } }); return b; }));
  }
  unsure(state) {
    const { $, title, useRunnerUp } = this.app, box = $('#unsure'), top = state.alternatives.filter(a => !['temperament', 'expression', 'concept_type'].includes(a.gene)).sort((a, b) => ['role', 'medium', 'main_sense', 'defence', 'surface', 'display'].includes(b.gene) - ['role', 'medium', 'main_sense', 'defence', 'surface', 'display'].includes(a.gene)).slice(0, 3); box.replaceChildren(); if (!top.length) return;
    const say = document.createElement('span'); say.textContent = 'Jev was unsure:'; box.append(say);
    for (const a of top) { const g = document.createElement('span'); g.className = 'pair'; g.title = `${a.label}. Switching uses the stored probabilities, not a new call.`; const n = document.createElement('em'); n.textContent = a.label; g.append(n); for (const o of a.options) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${title(o.value === 'unspecified' ? 'not said' : o.value)} ${Math.round(o.p * 100)}%`; b.setAttribute('aria-pressed', String(o.value === a.current)); b.addEventListener('click', () => { if (o.value !== a.current && !state.busy) useRunnerUp(a.gene, o.value); }); g.append(b); } box.append(g); }
  }
  quality(tier, fps) { const { $ } = this.app; $('#fps').textContent = fps ? `${Math.round(fps)} fps, ${{ lite: 'lightest', low: 'low', medium: 'medium', high: 'high', ultra: 'ultra' }[tier]}` : ''; }
  ask(mode) { const { $ } = this.app; document.querySelectorAll('[data-ask]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ask === mode))); const e = mode === 'edit'; $('#prompt').classList.toggle('hidden', e); $('#generate').classList.toggle('hidden', e); $('#change').classList.toggle('hidden', !e); $('#apply-change').classList.toggle('hidden', !e); $(e ? '#change' : '#prompt').focus(); }
  wire() {
    const { $, state, toast, change, addCall, openTab } = this.app, drawer = on => { document.body.classList.toggle('drawer', on); $('#open-details').setAttribute('aria-expanded', String(on)); };
    $('#open-details').addEventListener('click', () => drawer(!document.body.classList.contains('drawer'))); $('#close-details').addEventListener('click', () => drawer(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#settings-dialog').open) { if (!$('#part-inspector').classList.contains('hidden')) this.whole(); else drawer(false); } });
    document.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => { if (b.dataset.ask === 'edit' && !state.genome.body_plan) { toast('Forge a creature first, then change it.'); return; } this.ask(b.dataset.ask); }));
    const send = () => { const t = $('#change').value.trim(); if (t.length < 2) { $('#change').focus(); return; } change(t); }; $('#apply-change').addEventListener('click', send);
    $('#change').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }); $('#prompt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); $('#generate').click(); } });
    $('#walk').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.textContent = on ? 'Stand' : 'Walk'; this.view?.walk(on); });
    $('#plain').addEventListener('click', () => this.compare().catch(e => toast(e.message)));
    $('#quality').addEventListener('change', e => this.view?.setTier(e.target.value, true));
    $('#picture').addEventListener('click', async () => { const a = document.createElement('a'); a.href = await this.view.picture({ width: 1920, height: 1200, type: 'image/png', whole: false }); a.download = 'creature.png'; a.click(); });
    $('#part-trail').addEventListener('click', () => { drawer(true); openTab('timeline'); const n = [...$('#timeline-pane').querySelectorAll('.timeline-item')].reverse().find(x => x.dataset.gene === this.gene); if (n) { n.open = true; n.scrollIntoView({ block: 'center' }); } });
    $('#look').addEventListener('click', async e => {
      const b = e.currentTarget; if (!state.genome.body_plan) { toast('Forge a creature first.'); return; } b.disabled = true; const label = b.textContent; b.textContent = 'Jev is looking…';
      try { const image = await this.view.picture(), r = await post('/api/look', { genome: state.genome, image, history: [] }), v = r.verdict; addCall(r.receipt); const seen = v.reads_as === 'none_of_these' ? 'no single known animal' : v.reads_as.replaceAll('_', ' '); $('#part-name').textContent = 'What Jev sees'; const rows = [{ kind: 'look', text: `Reads as ${seen} (${Math.round(v.reads_as_p * 100)}%).` }, { kind: 'look', text: `Legs attached: ${Math.round(v.limbs_attached * 100)}%. Loose parts: ${Math.round(v.floating_parts * 100)}%.` }, { kind: 'look', text: `Looks real: ${v.realism.toFixed(1)} of 4.` }, { kind: 'look', text: 'Nothing was changed.' }]; $('#part-why').replaceChildren(...rows.map(x => { const li = document.createElement('li'); li.textContent = x.text; return li; })); $('#part-trail').classList.add('hidden'); $('#part-inspector').classList.remove('hidden'); $('#part-inspector').classList.add('is-3d'); }
      catch (error) { toast(error.message); } finally { b.disabled = false; b.textContent = label; }
    });
  }
}
