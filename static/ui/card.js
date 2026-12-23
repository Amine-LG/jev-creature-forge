// A creature card to keep or send: the creature in its window, its name, the whole sentence it was asked to be, its last change, Jev's
// ratings, and who made all this. The words take the room they need and the window gets the rest, so nothing is ever cut short.
import { address, by } from '../about.js';
const W = 1080, H = 1350, FACE = 'Forge, "Trebuchet MS", sans-serif', EDGE = 56, SMALLEST = 21;

// Broken into lines; a word longer than a line is broken too.
export function lines(g, text, width) {
  const out = [''], fits = t => g.measureText(t).width <= width; for (let word of String(text).trim().split(/\s+/)) {
    const next = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (fits(next)) { out[out.length - 1] = next; continue; } if (out.at(-1)) out.push('');
    while (!fits(word) && word.length > 1) { let n = word.length - 1; while (n > 1 && !fits(word.slice(0, n))) n--; out[out.length - 1] = word.slice(0, n); word = word.slice(n); out.push(''); } out[out.length - 1] = word;
  } return out;
}
const upper = t => t ? t[0].toUpperCase() + t.slice(1) : '', sentence = t => /[.!?…]$/.test(t) ? t : t + '.', ink = k => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim() || '#888';
const pen = g => (weight, size, narrow) => { g.font = `${weight} ${size}px ${FACE}`; if ('fontStretch' in g) g.fontStretch = narrow ? 'condensed' : 'normal'; if ('letterSpacing' in g) g.letterSpacing = narrow ? `${-.03 * size}px` : '0px'; };
const loaded = () => Promise.all([document.fonts.load('800 60px Forge'), document.fonts.load('500 30px Forge')]).catch(() => {});
const file = c => new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('The picture could not be made.')), 'image/png'));
// The people whose 3D models are in this creature, in one sentence. Empty when there are none.
export const models = names => names?.length ? `Body models, changed: ${names.join(', ')} (CC BY 4.0)` : '';

// draw(width, height) gives the picture for the window; edit is the last change in words, cost is "Made for $0.0004", authors are those of the body models.
export async function card({ draw, name, prompt, edit, manner, ratings, said, cost, authors }) {
  await loaded(); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), type = pen(g), wide = W - EDGE * 2, rate = (Array.isArray(ratings) ? ratings : []).filter(r => r?.label && Number.isFinite(r.value)).slice(0, 5);
  // First the words: how large they can be, and how much room they need.
  let big = 124; do type(800, big -= 4, true); while (g.measureText(name).width > wide && big > 48); const called = lines(g, name, wide).slice(0, 2), step = 46, thanks = models(authors); type(500, 21); const credit = thanks ? lines(g, thanks, wide) : [], foot = 104 + credit.length * 27;
  const about = [manner && sentence(manner), said && `Jev says: “${sentence(said)}”`].filter(Boolean).join(' '), set = size => {
    const rows = [], add = (text, weight, tone, px) => { if (!text) return; type(weight, px); const all = lines(g, text, wide); all.forEach((t, i) => rows.push({ t, weight, tone, px, high: px * 1.24 + (i === all.length - 1 ? px * .3 : 0) })); };
    add(prompt && sentence(upper(prompt)), 600, 'text', size); add(edit && `Last change: ${sentence(upper(edit))}`, 600, 'spark', Math.max(SMALLEST, size - 5)); add(about, 500, 'soft', Math.max(SMALLEST, size - 6)); return { rows, high: rows.reduce((n, r) => n + r.high, 0) };
  };
  const other = 56 + called.length * big * .92 + 26 + rate.length * step + 22 + foot; let size = 36, text = set(size); while (H - other - text.high < 600 && size > SMALLEST) text = set(--size);
  const x = 40, y0 = 40, w = W - 80, tall = Math.max(300, Math.floor(H - other - text.high - 24)), image = await draw(Math.round(w * 1.2), Math.round(tall * 1.2));
  // The room, and the window with the creature
  const wall = g.createRadialGradient(W / 2, 420, 100, W / 2, 420, 1050); wall.addColorStop(0, ink('wall')); wall.addColorStop(1, ink('shade')); g.fillStyle = wall; g.fillRect(0, 0, W, H); const floor = g.createLinearGradient(0, y0 + tall, 0, H); floor.addColorStop(0, ink('shade')); floor.addColorStop(1, ink('deep')); g.fillStyle = floor; g.fillRect(0, y0 + tall - 60, W, H);
  g.fillStyle = 'rgb(255 255 255 / .13)'; g.beginPath(); g.roundRect(x - 16, y0 - 16, w + 32, tall + 32, 76); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y0, w, tall, 60); g.clip(); const light = g.createLinearGradient(0, y0, 0, y0 + tall); light.addColorStop(0, ink('high')); light.addColorStop(.45, ink('middle')); light.addColorStop(1, ink('low')); g.fillStyle = light; g.fillRect(x, y0, w, tall);
  const k = Math.max(w / image.width, tall / image.height), iw = w / k, ih = tall / k; g.drawImage(image, (image.width - iw) / 2, (image.height - ih) / 2, iw, ih, x, y0, w, tall); g.restore();
  // Its name, as large as the card allows, and the words
  let y = y0 + tall + 34; type(800, big, true); g.fillStyle = ink('text'); for (const t of called) { g.fillText(t, EDGE - 4, y + big * .76); y += big * .92; } y += 26; for (const r of text.rows) { type(r.weight, r.px); g.fillStyle = ink(r.tone); g.fillText(r.t, EDGE, y + r.px * .8); y += r.high; }
  // Jev's ratings, every label in full
  type(650, 29); const x0 = EDGE + Math.max(0, ...rate.map(r => g.measureText(r.label).width)) + 30, x1 = W - 142; y = H - foot - rate.length * step + step / 2 - 4; for (const r of rate) {
    const v = Math.max(0, Math.min(100, r.value)); g.fillStyle = ink('text'); g.textAlign = 'left'; g.fillText(r.label, EDGE, y + 10); g.fillStyle = 'rgb(255 255 255 / .15)'; g.beginPath(); g.roundRect(x0, y - 8, x1 - x0, 16, 8); g.fill(); g.fillStyle = ink('spark'); g.beginPath(); g.roundRect(x0, y - 8, Math.max(16, (x1 - x0) * v / 100), 16, 8); g.fill(); g.fillStyle = ink('text'); g.textAlign = 'right'; g.fillText(Math.round(v), W - EDGE, y + 10); y += step;
  }
  // Who made it, where to find it, and whose models are in it
  y = H - foot + 8; g.fillStyle = 'rgb(255 255 255 / .16)'; g.fillRect(EDGE, y, wide, 2); y += 36; const pair = (left, right, weight, px, tone) => { g.fillStyle = ink(tone); type(weight, px); g.textAlign = 'left'; g.fillText(left, EDGE, y); type(600, 24); g.fillStyle = ink('soft'); g.textAlign = 'right'; if (right) g.fillText(right, W - EDGE, y); };
  pair(by, rate.length ? 'Rated by Jev (TypeSafe), 0 to 100' : 'Decided by Jev (TypeSafe)', 700, 28, 'text'); y += 32; pair(address(), cost, 600, 24, 'soft'); g.textAlign = 'left'; type(500, 21); for (const t of credit) { y += 27; g.fillText(t, EDGE, y); } return file(c);
}

// A saved picture with the same names under it, on a strip of its own: the picture itself is not touched.
export async function signed(picture, { authors } = {}) {
  await loaded(); const w = picture.width, px = Math.max(12, Math.min(30, Math.round(w / 48))), edge = Math.round(px * 1.1), c = document.createElement('canvas'), g = c.getContext('2d'), type = pen(g), text = () => { type(500, px * .84); return [`${address()} · Decided by Jev (TypeSafe)`, models(authors)].filter(Boolean).flatMap(t => lines(g, t, w - edge * 2)); };
  const rows = text(), strip = Math.round(px * 2.5 + rows.length * px * 1.15); c.width = w; c.height = picture.height + strip; g.drawImage(picture, 0, 0); g.fillStyle = ink('deep'); g.fillRect(0, picture.height, w, strip); let y = picture.height + px * 1.55; g.fillStyle = ink('text'); type(700, px); g.fillText(by, edge, y); type(500, px * .84); g.fillStyle = ink('soft'); for (const t of rows) { y += px * 1.15; g.fillText(t, edge, y); } return file(c);
}
