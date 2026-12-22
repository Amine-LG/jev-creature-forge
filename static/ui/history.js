// What you sent before, newest first, kept in this browser. The text you had not sent yet waits at the front and comes back.
const KEY = 'creature-forge-words', MOST = 50;
const same = (a, b) => !!a && !!b && a.text.trim() === b.text.trim() && a.mode === b.mode;

export class History {
  constructor(storage = () => localStorage) { this.storage = storage; this.items = this.read(); this.leave(); }
  read() { try { const v = JSON.parse(this.storage().getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(e => e && typeof e.text === 'string' && e.text.trim() && ['new', 'edit'].includes(e.mode)).slice(0, MOST) : []; } catch { return []; } }
  // Forbidden or full storage never gets in the way: the list then lasts until you leave.
  add(text, mode) { const e = { text: String(text).trim(), mode }; this.leave(); if (!e.text) return; this.items = [e, ...this.items.filter(i => !same(i, e))].slice(0, MOST); try { this.storage().setItem(KEY, JSON.stringify(this.items)); } catch { /* kept in memory */ } }
  // Anything you type ends the walk; the next arrow starts again from what you typed.
  leave() { this.at = -1; this.draft = null; }
  // now: { text, mode } in the input. fits: which entries can be used at this moment. Returns the entry to show, or null when there is none.
  older(now, fits = () => true) {
    if (this.at < 0) { this.draft = { ...now }; this.at = same(this.items[0], now) ? 0 : -1; }
    for (let i = this.at + 1; i < this.items.length; i++) if (fits(this.items[i])) { this.at = i; return this.items[i]; }
    if (this.at < 0) this.draft = null; return null;
  }
  newer(fits = () => true) {
    if (!this.draft) return null; for (let i = this.at - 1; i >= 0; i--) if (fits(this.items[i])) { this.at = i; return same(this.items[i], this.draft) ? this.back() : this.items[i]; }
    return this.back();
  }
  back() { const d = this.draft; this.leave(); return d; }
}
