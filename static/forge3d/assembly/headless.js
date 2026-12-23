// A body without a head. The neck is drawn in to a low round stump, and the eyes, when it has any, look out of the chest.

const NECK = { length: .22, girth: 1.12, pitch: 0 };
export const headless = plan => !plan.heads?.length;
export const stumped = plan => !headless(plan) || !plan.trunk ? plan : { ...plan, trunk: { ...plan.trunk, neck: NECK }, ...(plan.rise ? { rise: { ...plan.rise, neck: NECK } } : {}) };

// Eyes on the front of the chest: found on the finished skin, so that they sit on any body, clothed or bare.
export function chestEyes(plan, skin, top, U, eyes) {
  const count = Math.min(12, plan.eyes?.count ?? 0); if (!headless(plan) || !count) return;
  const mine = new Set(top.ids), yc = top.joints[3][1], of = i => { let best = 0, w = -1; for (let j = 0; j < 4; j++) if (skin.weights[i * 4 + j] > w) { w = skin.weights[i * 4 + j]; best = skin.joints[i * 4 + j]; } return best; };
  const chest = []; let wide = 0; for (let i = 0; i < skin.count; i++) if (mine.has(of(i))) { chest.push(i); if (Math.abs(skin.pos[i * 3 + 1] - yc) < .05 * U) wide = Math.max(wide, Math.abs(skin.pos[i * 3])); }
  if (!chest.length) return; wide ||= .12 * U;
  const r = Math.max(.022 * U, Math.min(.075 * U, wide * (count === 1 ? .34 : count < 5 ? .22 : .14))) * (plan.eyes.size ?? 1) ** .5;
  const front = (x, y) => { let best = -1; for (const i of chest) if (Math.abs(skin.pos[i * 3] - x) < r && Math.abs(skin.pos[i * 3 + 1] - y) < r && (best < 0 || skin.pos[i * 3 + 2] > skin.pos[best * 3 + 2])) best = i; return best; };
  const across = count < 5 ? count : Math.ceil(Math.sqrt(count * 1.6)), rows = Math.ceil(count / across);
  for (let n = 0; n < count; n++) {
    const row = Math.floor(n / across), inRow = Math.min(across, count - row * across), x = inRow === 1 ? 0 : ((n % across) / (inRow - 1) - .5) * Math.min(wide * 1.1, inRow * r * 2.6), i = front(x, yc + ((rows - 1) / 2 - row) * r * 2.4); if (i < 0) continue;
    const nx = skin.normal[i * 3], ny = skin.normal[i * 3 + 1], nz = Math.abs(skin.normal[i * 3 + 2]) + .8, l = Math.hypot(nx, ny, nz), dir = [nx / l * .6, ny / l * .4, nz / l], d = Math.hypot(...dir);
    const at = [x, skin.pos[i * 3 + 1], skin.pos[i * 3 + 2] - r * .35];
    eyes.push({ bone: of(i), at, r, dir: dir.map(v => v / d), side: x < -1e-6 ? -1 : 1 });
  }
}
