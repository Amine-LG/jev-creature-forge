// A coat is one row per region: main colour + hair length, tip colour + tip share, undercoat colour + wet gloss.
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
export function coatTable(names, coat) {
  const out = new Float32Array(24 * 12);
  names.forEach((n, i) => { const [main, len, tip, share, root, gloss = 0] = coat[n] || coat.flank; out.set([...lin(main), len, ...lin(tip), share, ...lin(root), gloss], i * 12); });
  return out;
}
export const WOLF_WINTER = {
  ear_in: ['#cfc0a6', .020, '#8d7a62', .15, '#6b5648'], ear_out: ['#a5876a', .010, '#3a2e27', .35, '#6e5a49'], nose: ['#1b1817', 0, '#1b1817', 0, '#171413', 1], lid: ['#1b1614', 0, '#1b1614', 0, '#15110f', .8], lip: ['#1b1614', 0, '#1b1614', 0, '#17120f', .7],
  bridge: ['#a68c70', .005, '#4d4036', .35, '#6d5b4c'], muzzle: ['#e6ddcd', .007, '#cbbfae', .1, '#a89a88'], chin: ['#ece5d8', .010, '#d8cebf', .1, '#b1a493'], browspot: ['#e4d8c4', .012, '#b7a68f', .1, '#9b8b78'], cheek: ['#ded3bf', .034, '#8a7a68', .15, '#a39582'],
  eyering: ['#7d6956', .007, '#3a3029', .35, '#5c4c40'], forehead: ['#a8947b', .015, '#362d28', .42, '#75675a'], tail: ['#a89a86', .062, '#2c2725', .35, '#7f766b'], tail_tip: ['#4b423b', .060, '#171413', .6, '#4d4640'],
  pad: ['#231f1d', 0, '#231f1d', 0, '#211c1a', .25], paw: ['#d3c4ab', .009, '#a8967d', .1, '#94836d'], leg_lower: ['#d2bd9d', .013, '#9d8566', .15, '#96836a'], leg_upper: ['#c6b496', .024, '#6b5a49', .2, '#958572'],
  throat: ['#e2d9c9', .058, '#a59786', .15, '#a89d8f'], ruff: ['#bdb09c', .066, '#2f2927', .34, '#8d857b'], nape: ['#9d8f7e', .066, '#1f1b1a', .5, '#7d756d'], belly: ['#dcd2c1', .038, '#ab9e8c', .1, '#a1968a'], saddle: ['#9f9484', .058, '#1c1918', .5, '#7f776f'], flank: ['#c0b29b', .046, '#463d37', .28, '#90867a'],
};
