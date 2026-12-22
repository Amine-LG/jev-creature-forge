// A coat is one row per region: main colour + hair length, tip colour + tip share, undercoat colour + wet gloss.
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
export function coatTable(names, coat) {
  const out = new Float32Array(24 * 12);
  names.forEach((n, i) => { const [main, len, tip, share, root, gloss = 0] = coat[n] || coat.flank; out.set([...lin(main), len, ...lin(tip), share, ...lin(root), gloss], i * 12); });
  return out;
}
export const WOLF_WINTER = {
  ear_in: ['#d6ccbd', .016, '#a99b89', .15, '#a1958a'], ear_out: ['#7c6450', .010, '#1c1714', .5, '#4d4037'], nose: ['#1b1817', 0, '#1b1817', 0, '#0f0d0c', 1], lid: ['#1b1614', 0, '#1b1614', 0, '#100d0b', .8], lip: ['#1b1614', 0, '#1b1614', 0, '#130f0e', .7],
  bridge: ['#7e6650', .005, '#2d2520', .5, '#50443a'], muzzle: ['#dfd6c8', .008, '#b9ac9a', .12, '#a3978a'], chin: ['#eee8de', .011, '#d8cebf', .08, '#b1a69a'], browspot: ['#ded2bf', .011, '#a08f7a', .12, '#8f8172'], cheek: ['#e2d9ca', .052, '#8a7b6b', .14, '#a1958a'],
  eyering: ['#5c4c40', .007, '#1f1916', .55, '#433830'], forehead: ['#75675a', .015, '#16110f', .62, '#4f463e'], tail: ['#82735f', .064, '#161211', .55, '#5f564d'], tail_tip: ['#2c2521', .060, '#0b0908', .8, '#332d29'],
  pad: ['#231f1d', 0, '#231f1d', 0, '#211c1a', .25], paw: ['#cfc2ae', .009, '#9b8a74', .12, '#8b7f70'], leg_lower: ['#bfa98b', .014, '#8b7760', .2, '#7f7263'], leg_upper: ['#a18d74', .028, '#3f352d', .38, '#6d6357'],
  throat: ['#ddd4c5', .080, '#7d7062', .2, '#978d81'], ruff: ['#9c8e7c', .094, '#17120f', .52, '#6f675d'], nape: ['#6e6255', .084, '#0c0908', .7, '#575048'], belly: ['#cfc4b3', .054, '#897c6c', .15, '#8d8478'], saddle: ['#71665a', .068, '#0a0807', .74, '#575049'], flank: ['#978a78', .052, '#211b18', .46, '#6b635a'],
};
