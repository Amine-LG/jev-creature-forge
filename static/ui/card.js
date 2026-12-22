// A creature card to keep or send: the picture, its name, what it was asked to be, and Jev's ratings. Drawn on a plain canvas.
const W = 1080, H = 1350, INK = '#1c2a25', PENCIL = '#54645b', PAPER = '#e6ead8', LEAF = '#f3f5ea', RULE = '#c3d0c2', COVER = '#ee6a2c', FAT = 'Caprasimo, Georgia, serif', PLAIN = '"Alegreya Sans", "Trebuchet MS", sans-serif';

function lines(g, text, width, most) {
  const out = ['']; for (const word of String(text).split(/\s+/)) { const next = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (g.measureText(next).width <= width || !out.at(-1)) out[out.length - 1] = next; else out.push(word); }
  if (out.length > most) { out.length = most; while (g.measureText(out[most - 1] + '…').width > width && out[most - 1].includes(' ')) out[most - 1] = out[most - 1].replace(/ \S*$/, ''); out[most - 1] += '…'; } return out;
}
const upper = t => t ? t[0].toUpperCase() + t.slice(1) : '';

export async function card({ picture, name, prompt, manner, ratings }) {
  await Promise.all([document.fonts.load(`60px Caprasimo`), document.fonts.load(`30px "Alegreya Sans"`), document.fonts.load(`700 30px "Alegreya Sans"`)]).catch(() => {});
  const image = await createImageBitmap(picture), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), rate = (Array.isArray(ratings) ? ratings : []).filter(r => r?.label && Number.isFinite(r.value)).slice(0, 5);
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.fillStyle = RULE; for (let y = 38; y < H; y += 38) g.fillRect(0, y, W, 1.5);
  // The plate
  const px = 44, py = 44, pw = W - 88, ph = rate.length ? 730 : 960, k = Math.max(pw / image.width, ph / image.height), iw = pw / k, ih = ph / k; g.fillStyle = LEAF; g.fillRect(px, py, pw, ph); g.drawImage(image, (image.width - iw) / 2, (image.height - ih) / 2, iw, ih, px, py, pw, ph); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(px, py, pw, ph); g.lineWidth = 1.5; g.strokeRect(px - 9, py - 9, pw + 18, ph + 18);
  // The name, on the label tied to the plate
  g.font = `400 76px ${FAT}`; let size = 76; while (g.measureText(name).width > 800 && size > 40) g.font = `400 ${size -= 4}px ${FAT}`; const tw = g.measureText(name).width + 130, ty = py + ph - 62; g.save(); g.translate(px + 20, ty); g.rotate(-.02);
  g.beginPath(); g.moveTo(34, 0); g.lineTo(tw, 0); g.lineTo(tw, 118); g.lineTo(34, 118); g.lineTo(0, 84); g.lineTo(0, 34); g.closePath(); g.fillStyle = LEAF; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(40, 59, 13, 0, 7); g.fillStyle = PAPER; g.fill(); g.lineWidth = 6; g.strokeStyle = COVER; g.stroke(); g.fillStyle = INK; g.textBaseline = 'middle'; g.fillText(name, 78, 62); g.restore();
  // What it is
  let y = ty + 164; g.textBaseline = 'alphabetic'; g.fillStyle = INK; g.font = `400 38px ${PLAIN}`; for (const l of lines(g, sentence(upper(prompt)), W - 110, 2)) { g.fillText(l, 56, y); y += 44; } if (manner) { g.fillStyle = PENCIL; g.font = `400 34px ${PLAIN}`; g.fillText(lines(g, sentence(manner), W - 110, 1)[0], 56, y); y += 44; }
  // Jev's ratings, as marks on a ruler
  const step = rate.length ? Math.min(62, (H - 86 - y) / rate.length) : 0; y += step * .45; for (const r of rate) {
    const v = Math.max(0, Math.min(100, r.value)), x0 = 560, x1 = W - 130; g.fillStyle = INK; g.textAlign = 'left'; g.font = `700 32px ${PLAIN}`; g.fillText(lines(g, r.label, 490, 1)[0], 56, y + 11); g.fillStyle = '#fff'; g.fillRect(x0, y - 13, x1 - x0, 26); g.fillStyle = COVER; g.fillRect(x0, y - 13, (x1 - x0) * v / 100, 26); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x0, y - 13, x1 - x0, 26); g.lineWidth = 2; g.beginPath(); for (let i = 1; i < 10; i++) { const x = x0 + (x1 - x0) * i / 10; g.moveTo(x, y + 13); g.lineTo(x, y + (i === 5 ? -1 : 5)); } g.stroke(); g.fillStyle = INK; g.textAlign = 'right'; g.fillText(Math.round(v), W - 56, y + 11); y += step;
  }
  g.textAlign = 'left'; g.fillStyle = PENCIL; g.font = `400 28px ${PLAIN}`; g.fillText('Made with Creature Forge', 56, H - 34); if (rate.length) { g.textAlign = 'right'; g.fillText('Rated by Jev, 0 to 100', W - 56, H - 34); }
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('The card could not be made.')), 'image/png'));
}
const sentence = t => /[.!?]$/.test(t) ? t : t + '.';
