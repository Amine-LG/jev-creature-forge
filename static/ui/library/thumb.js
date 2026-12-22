// A small picture of a creature, from whatever the page has: a function, a promise, a file from viewer.picture(), a canvas or a data address.
// The shrinking and packing happen outside the page's own thread where the browser can do that.
const SIDE = 240;
export async function thumb(from) {
  let p = typeof from === 'function' ? await from() : await from; if (!p) return ''; if (typeof p === 'string') { if (!/^(?:data:image\/|\/static\/)/.test(p)) return ''; p = await (await fetch(p)).blob(); }
  const whole = await createImageBitmap(p), s = Math.min(whole.width, whole.height), at = [(whole.width - s) / 2, (whole.height - s) / 2]; let c; if (globalThis.OffscreenCanvas) c = new OffscreenCanvas(SIDE, SIDE); else { c = document.createElement('canvas'); c.width = c.height = SIDE; }
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(whole, ...at, s, s, 0, 0, SIDE, SIDE); whole.close();
  const pack = (type, quality) => c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise(yes => c.toBlob(yes, type, quality)); const small = await pack('image/webp', .82);      // a browser that cannot write WebP gives PNG, which is right too
  return new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = no; r.readAsDataURL(small); });
}
export const quiet = () => new Promise(yes => (globalThis.requestIdleCallback ? requestIdleCallback(yes, { timeout: 1500 }) : setTimeout(yes, 200)));
