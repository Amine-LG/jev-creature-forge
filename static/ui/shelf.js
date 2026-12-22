// The shelf: your recent creatures, kept in this browser, then the ready-made ones. Small pictures, one tap to open.
const KEY = 'creature-forge-shelf', MOST = 12, $ = id => document.getElementById(id);

export class Shelf {
  constructor(open) { this.open = open; this.mine = this.read(); this.ready = []; this.now = null; }
  read() { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(c => c && c.id && c.genome && typeof c.genome === 'object').slice(0, MOST) : []; } catch { return []; } }
  // A full or forbidden storage never gets in the way: the oldest go first, and at worst the shelf lasts until you leave.
  write() { let keep = this.mine; for (;;) { try { localStorage.setItem(KEY, JSON.stringify(keep)); return; } catch { if (!keep.length) return; keep = keep.slice(0, -1); } } }
  async gallery() { try { this.ready = (await (await fetch('/static/gallery/index.json')).json()).map(c => ({ ...c, ready: true })); } catch { this.ready = []; } this.draw(); return this.ready; }
  put(c) { this.mine = [c, ...this.mine.filter(m => m.id !== c.id)].slice(0, MOST); this.write(); this.draw(); }
  mark(id) { this.now = id; for (const b of $('shelf').children) b.setAttribute('aria-current', String(b.dataset.id === id)); }
  // On a phone the shelf is a sheet that comes when asked for.
  show(open) { $('slot').classList.toggle('open', open); $('creatures').setAttribute('aria-expanded', String(open)); if (open) $('shelf').querySelector('button')?.focus({ preventScroll: true }); }
  draw() {
    const all = [...this.mine, ...this.ready], title = $('shelf-title'); title.textContent = this.mine.length ? 'Recent creatures' : 'Ready-made creatures'; title.parentElement.hidden = !all.length;
    $('shelf').replaceChildren(...all.map(c => { const b = document.createElement('button'), i = new Image(); b.type = 'button'; b.dataset.id = c.id; b.title = c.name || c.prompt || 'Creature'; b.setAttribute('aria-label', `Open ${b.title}`); i.alt = ''; i.src = c.picture || ''; b.append(i); b.addEventListener('click', () => { this.show(false); this.open(c); }); return b; })); this.mark(this.now);
  }
}
// A small picture of what is on the plate right now, without drawing it again.
export function snapshot(canvas, size = 112) {
  const w = canvas.width, h = canvas.height, s = Math.min(w, h); if (!s) return ''; const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--middle') || '#ccc'; g.fillRect(0, 0, size, size); g.drawImage(canvas, (w - s) / 2, (h - s) * .42, s, s, 0, 0, size, size); return c.toDataURL('image/jpeg', .8);
}
