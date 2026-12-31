// The letters of a name on a machine: a few straight strokes each, on a field four wide and six high, with cut corners as on the side of a lorry. They are cut out of plate like
// everything else on it (robot.js), so they are as sharp from near as from far and go into the download. A stroke that ends where it began is closed.
const ROWS = {
  A: '0 0 0 5 1 6 3 6 4 5 4 0/0 2.5 4 2.5', B: '0 0 3 0 4 1 4 2.2 3.1 3.1 4 4 4 5 3 6 0 6 0 0/0 3.1 3.1 3.1', C: '4 4.3 4 5 3 6 1 6 0 5 0 1 1 0 3 0 4 1 4 1.7', D: '0 0 2.8 0 4 1.2 4 4.8 2.8 6 0 6 0 0', E: '4 6 0 6 0 0 4 0/0 3.1 3.3 3.1', F: '4 6 0 6 0 0/0 3 3.3 3',
  G: '4 4.4 4 5 3 6 1 6 0 5 0 1 1 0 3 0 4 1 4 2.8 2.2 2.8', H: '0 0 0 6/4 0 4 6/0 3 4 3', I: '0 0 0 6', J: '3.6 6 3.6 1 2.6 0 1 0 0 1 0 1.8', K: '0 0 0 6/4 6 .2 2.5/1.5 3.6 4 0', L: '0 6 0 0 3.7 0', M: '0 0 0 6/5 0 5 6/0 6 2.5 2.2 5 6', N: '0 0 0 6/4.2 0 4.2 6/0 6 4.2 0',
  O: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0', P: '0 0 0 6 3 6 4 5 4 3.7 3 2.7 0 2.7', Q: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0/2.3 1.9 4.2 -.2', R: '0 0 0 6 3 6 4 5 4 3.8 3 2.8 0 2.8/2 2.8 4 0', S: '4 4.6 4 5 3 6 1 6 0 5 0 4.1 1 3.2 3 2.8 4 1.9 4 1 3 0 1 0 0 1 0 1.4', T: '0 6 4 6/2 6 2 0',
  U: '0 6 0 1 1 0 3 0 4 1 4 6', V: '0 6 2 0 4 6', W: '0 6 1.3 0 2.7 4.4 4.1 0 5.4 6', X: '0 6 4 0/0 0 4 6', Y: '0 6 2 2.9 4 6/2 3.2 2 0', Z: '0 6 4 6 0 0 4 0',
  0: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0', 1: '0 4.7 1.5 6 1.5 0', 2: '0 4.5 0 5 1 6 3 6 4 5 4 4 0 0 4 0', 3: '0 5 1 6 3 6 4 5 4 4 3 3.1 1.4 3.1/3 3.1 4 2.2 4 1 3 0 1 0 0 1', 4: '3 0 3 6 0 1.8 4 1.8', 5: '4 6 0 6 0 3.5 3 3.5 4 2.6 4 1 3 0 1 0 0 1', 6: '4 5 3 6 1 6 0 5 0 1 1 0 3 0 4 1 4 2.5 3 3.4 0 3.4',
  7: '0 6 4 6 1.4 0', 8: '1 3.1 0 2.2 0 1 1 0 3 0 4 1 4 2.2 3 3.1 4 4 4 5 3 6 1 6 0 5 0 4 1 3.1/1 3.1 3 3.1', 9: '0 1 1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 3.5 1 2.6 4 2.6', '-': '0 3 2.6 3', '.': '0 0 0 .8',
};
const read = s => s.split('/').map(r => { const v = r.trim().split(/\s+/).map(Number); return Array.from({ length: v.length / 2 }, (_, i) => [v[i * 2], v[i * 2 + 1]]); });
export const LETTERS = Object.fromEntries(Object.entries(ROWS).map(([k, s]) => { const lines = read(s); return [k, { lines, wide: Math.max(...lines.flat().map(p => p[0])) }]; }));
export const MOST = 10, spelled = name => typeof name === 'string' ? [...name.toUpperCase()].filter(c => LETTERS[c]).slice(0, MOST).join('') : '';

// Where every stroke of a name lies when it has a field `wide` by `high` for itself, round the middle: { strokes: [[x, y], ...], thick, wide }. Short names stand in broad letters and long ones in narrow ones.
export function written(name, wide, high) {
  const list = [...spelled(name)].map(c => LETTERS[c]); if (!list.length) return null; const gap = 2.05, units = list.reduce((a, l) => a + l.wide, 0) + gap * (list.length - 1) + 1.2, u = Math.min(wide / units, high * .235), thick = Math.min(high * .215, u * 1.32), v = (high - thick) / 6, whole = u * units; let x = -whole / 2 + u * .6;
  const strokes = []; for (const l of list) { for (const line of l.lines) strokes.push(line.map(([a, b]) => [x + a * u, b * v - (high - thick) / 2])); x += (l.wide + gap) * u; } return { strokes, thick, wide: whole, high };
}
