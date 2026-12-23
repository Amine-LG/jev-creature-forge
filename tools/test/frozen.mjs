// One plain picture of a finished creature, always from the same place, and how far two such pictures are apart.
// scripts/freeze-pictures.mjs keeps them in tests/fixtures/catalogue, tests/catalogue.test.mjs draws them again.
import { readFileSync } from 'fs'; import { fileURLToPath } from 'url'; import sharp from 'sharp'; import { modelOf, view } from './shot.mjs';
export const SIDE = 200, gallery = new URL('../../static/gallery/', import.meta.url), kept = new URL('../../tests/fixtures/catalogue/', import.meta.url), list = () => JSON.parse(readFileSync(new URL('index.json', gallery))), slug = c => c.file.replace(/\.json$/, '');
export const design = c => JSON.parse(readFileSync(new URL(c.file, gallery))).phenotype;
// From the front at an angle, and from behind.
export async function drawing(ph) { const m = await modelOf(ph, { size: 512, detail: .3 }), raw = { width: SIDE, height: SIDE, channels: 3 }; return sharp({ create: { width: SIDE * 2, height: SIDE, channels: 3, background: '#000' } }).composite([.5, 3.5].map((yaw, i) => ({ input: view(m, { yaw, res: SIDE }), raw, left: i * SIDE, top: 0 }))).removeAlpha().raw().toBuffer(); }          // laying pictures together adds a fourth channel
export const pack = (rgb, path) => sharp(rgb, { raw: { width: SIDE * 2, height: SIDE, channels: 3 } }).webp({ lossless: true }).toFile(fileURLToPath(path)), open = path => sharp(fileURLToPath(path)).removeAlpha().raw().toBuffer();
// Of 0 to 255: the mean difference of all places, and that of the worst square of 20 by 20.
export function apart(a, b) { const W = SIDE * 2, B = 20, sum = new Float64Array(W / B * SIDE / B); let all = 0; for (let y = 0, i = 0; y < SIDE; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++, i++) { const d = Math.abs(a[i] - b[i]); all += d; sum[Math.floor(y / B) * W / B + Math.floor(x / B)] += d; } return { mean: all / a.length, worst: Math.max(...sum) / (B * B * 3) }; }
