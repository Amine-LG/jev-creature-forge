// A creature card to keep or send: the creature in its window, its name, what it was asked to be, and Jev's ratings, in the creature's own room.
const W = 1080, H = 1350, FACE = 'Forge, "Trebuchet MS", sans-serif', EDGE = 56;

function lines(g, text, width, most) {
  const out = ['']; for (const word of String(text).split(/\s+/)) { const next = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (g.measureText(next).width <= width || !out.at(-1)) out[out.length - 1] = next; else out.push(word); }
  if (out.length > most) { out.length = most; while (g.measureText(out[most - 1] + '…').width > width && out[most - 1].includes(' ')) out[most - 1] = out[most - 1].replace(/ \S*$/, ''); out[most - 1] += '…'; } return out;
}
const upper = t => t ? t[0].toUpperCase() + t.slice(1) : '', sentence = t => /[.!?]$/.test(t) ? t : t + '.';

export async function card({ picture, name, prompt, manner, ratings, said }) {
  await Promise.all([document.fonts.load('800 60px Forge'), document.fonts.load('500 30px Forge')]).catch(() => {});
  const image = await createImageBitmap(picture), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), rate = (Array.isArray(ratings) ? ratings : []).filter(r => r?.label && Number.isFinite(r.value)).slice(0, 5), css = getComputedStyle(document.documentElement), tone = k => css.getPropertyValue('--' + k).trim() || '#888';
  const type = (weight, size, narrow) => { g.font = `${weight} ${size}px ${FACE}`; if ('fontStretch' in g) g.fontStretch = narrow ? 'condensed' : 'normal'; if ('letterSpacing' in g) g.letterSpacing = narrow ? `${-.03 * size}px` : '0px'; };
  // The room, and the window with the creature
  const tall = rate.length ? 710 : 940, x = 40, y0 = 40, w = W - 80, wall = g.createRadialGradient(W / 2, 420, 100, W / 2, 420, 1050); wall.addColorStop(0, tone('wall')); wall.addColorStop(1, tone('shade')); g.fillStyle = wall; g.fillRect(0, 0, W, H); const floor = g.createLinearGradient(0, y0 + tall, 0, H); floor.addColorStop(0, tone('shade')); floor.addColorStop(1, tone('deep')); g.fillStyle = floor; g.fillRect(0, y0 + tall - 60, W, H);
  g.fillStyle = 'rgb(255 255 255 / .13)'; g.beginPath(); g.roundRect(x - 16, y0 - 16, w + 32, tall + 32, 76); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y0, w, tall, 60); g.clip(); const light = g.createLinearGradient(0, y0, 0, y0 + tall); light.addColorStop(0, tone('high')); light.addColorStop(.45, tone('middle')); light.addColorStop(1, tone('low')); g.fillStyle = light; g.fillRect(x, y0, w, tall);
  const k = Math.max(w / image.width, tall / image.height), iw = w / k, ih = tall / k; g.drawImage(image, (image.width - iw) / 2, (image.height - ih) / 2, iw, ih, x, y0, w, tall); g.restore();
  // Its name, as large as the card allows
  let size = 132; do type(800, size -= 4, true); while (g.measureText(name).width > W - EDGE * 2 && size > 52); let y = y0 + tall + 40 + size * .78; g.fillStyle = tone('text'); g.fillText(name, EDGE - 4, y); y += 62;
  type(600, 36); for (const l of lines(g, sentence(upper(prompt)), W - EDGE * 2, 2)) { g.fillText(l, EDGE, y); y += 44; } const word = [manner && sentence(manner), said && `Jev says: “${sentence(said)}”`].filter(Boolean).join(' '); if (word) { g.fillStyle = tone('soft'); type(500, 32); for (const l of lines(g, word, W - EDGE * 2, 2)) { g.fillText(l, EDGE, y); y += 41; } }
  // Jev's ratings
  const step = rate.length ? Math.min(58, (H - 84 - y) / rate.length) : 0; y += step * .42; for (const r of rate) {
    const v = Math.max(0, Math.min(100, r.value)), x0 = 470, x1 = W - 142; g.fillStyle = tone('text'); g.textAlign = 'left'; type(650, 31); g.fillText(lines(g, r.label, 400, 1)[0], EDGE, y + 11); g.fillStyle = 'rgb(255 255 255 / .15)'; g.beginPath(); g.roundRect(x0, y - 9, x1 - x0, 18, 9); g.fill(); g.fillStyle = tone('spark'); g.beginPath(); g.roundRect(x0, y - 9, Math.max(18, (x1 - x0) * v / 100), 18, 9); g.fill(); g.fillStyle = tone('text'); g.textAlign = 'right'; g.fillText(Math.round(v), W - EDGE, y + 11); y += step;
  }
  g.textAlign = 'left'; g.fillStyle = tone('soft'); type(600, 27); g.fillText('Made with Creature Forge', EDGE, H - 36); if (rate.length) { g.textAlign = 'right'; g.fillText('Rated by Jev, 0 to 100', W - EDGE, H - 36); }
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('The card could not be made.')), 'image/png'));
}
