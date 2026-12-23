// Stand-in for forge3d/viewer.js (?mock=1): a flat drawing with the same methods.
import { score, seedOf } from '../../forge3d/score.js';
const note = text => (window.mockLog ??= []).push(text);
export class Viewer {
  constructor(canvas, { onPart }) { this.canvas = canvas; this.onPart = onPart; this.stats = { fps: 30, frame: 12 }; this.playing = 'rest'; canvas.addEventListener('click', e => onPart(e.offsetX > canvas.clientWidth * .5 ? 'head' : e.offsetX > canvas.clientWidth * .3 ? 'body' : null, { x: e.clientX, y: e.clientY })); new ResizeObserver(() => this.model && this.draw()).observe(canvas); }
  show(model) { note(`show ${model.key}`); this.model = model; this.draw(); }
  update(model, { parts } = {}) { note(`update ${model.key} ${(parts || []).length > 5 ? 'all' : parts || ''}`.trim()); this.model = model; this.draw(); }
  glow(parts) { this.lit = parts; note(`glow ${!parts ? 'off' : parts.length > 5 ? 'all' : parts}`); }
  play(what, { style = 'groovy' } = {}) { this.playing = what; note(`play ${what}`); this.tell('move', what === 'dance' ? { playing: what, score: score(style, {}, seedOf('mock')), start: performance.now() + 120 } : { playing: what }); } place(where) { note(`place ${where}`); }
  leave() { note('leave'); this.model = null; const c = this.canvas; c.getContext('2d').clearRect(0, 0, c.width, c.height); }
  tell(event, detail) { for (const f of this.ears?.[event] || []) f(detail); } on(event, f) { ((this.ears ??= {})[event] ??= []).push(f); return () => {}; } background(mode) { note(`background ${mode}`); } quality(level) { note(`quality ${level}`); return Promise.resolve(); } horizon() { return .83; } free(edges) { this.covered = edges; } clear() { note('clear'); this.model = null; } frame() {} reset() {} dispose() {} hold() { return () => {}; } picture({ raw } = {}) { return raw ? Promise.resolve(this.canvas) : new Promise(ok => this.canvas.toBlob(ok)); }
  draw() {
    const c = this.canvas, w = c.width = c.clientWidth, h = c.height = c.clientHeight, g = c.getContext('2d'), s = Math.min(w, h * 1.3) / 420; g.fillStyle = '#8fa39a'; g.fillRect(0, 0, w, h); g.translate(w / 2 - 200 * s, h * .47 - 150 * s); g.scale(s, s); g.fillStyle = this.model.ph.color || '#8c8468';
    for (const x of [120, 150, 215, 245]) g.fillRect(x, 170, 22, 88); g.beginPath(); g.ellipse(180, 160, 95, 42, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(300, 96, 46, 28, 0, 0, 7); g.fill(); g.lineWidth = 40; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(245, 150); g.lineTo(288, 104); g.stroke();
  }
}
