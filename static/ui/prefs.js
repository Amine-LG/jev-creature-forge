// What a visitor chose once and should not have to choose again: picture quality, background, sound, dance. Kept in this browser only.
//   prefs.get() -> { quality, background, sound, volume, dance }     prefs.set({ volume: .4 })     const off = prefs.on(now => ...)
const KEY = 'creature-forge-choices', DEFAULT = { quality: 'auto', background: 'full', sound: true, volume: .6, dance: 'auto' };
export const QUALITIES = ['auto', 'light', 'medium', 'high'], BACKGROUNDS = ['full', 'simple', 'off'], DANCES = ['auto', 'groovy', 'robot', 'stomp', 'elegant', 'chaotic', 'moonwalk', 'breakdance'];

// Anything unknown, broken or from another version falls back to the default, one choice at a time.
export function clean(v) {
  const o = v && typeof v === 'object' ? v : {}, one = (key, list) => list.includes(o[key]) ? o[key] : DEFAULT[key], n = Number(o.volume);
  return { quality: one('quality', QUALITIES), background: one('background', BACKGROUNDS), sound: typeof o.sound === 'boolean' ? o.sound : DEFAULT.sound, volume: o.volume !== null && o.volume !== '' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : DEFAULT.volume, dance: one('dance', DANCES) };
}
function read() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return { ...DEFAULT }; } }

let now = read(); const heard = new Set();
const tell = () => { for (const fn of [...heard]) try { fn({ ...now }); } catch (e) { console.error(e); } };
export const prefs = {
  get: () => ({ ...now }),
  set(change) { const next = clean({ ...now, ...change }); if (Object.keys(next).every(k => next[k] === now[k])) return; now = next; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* full or forbidden: it lasts until the page closes */ } tell(); },
  on(fn) { heard.add(fn); return () => heard.delete(fn); },
};
// A second window of the same app follows.
globalThis.addEventListener?.('storage', e => { if (e.key === KEY) { now = read(); tell(); } });
