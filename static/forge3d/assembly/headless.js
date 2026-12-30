// A body without a head. The neck is drawn in to a low round stump, and the eyes, when it has any, look out of the chest.

import { half, place, tips } from './things.js';
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const NECK = { length: .22, girth: 1.12, pitch: 0 };
export const headless = plan => !plan.heads?.length;
export const stumped = plan => !headless(plan) || !plan.trunk ? plan : { ...plan, trunk: { ...plan.trunk, neck: NECK }, ...(plan.rise ? { rise: { ...plan.rise, neck: NECK } } : {}) };

// Eyes on the front of the chest: found on the finished skin, so that they sit on any body, clothed or bare.
export function chestEyes(plan, skin, top, U, eyes) {
  const count = Math.min(12, plan.eyes?.count ?? 0); if (!headless(plan) || !count) return;
  const Q = plan.thing, seat = Q && place(Q, top, U), mine = new Set(top.ids), yc = seat ? seat.at[1] + Q.eyes * seat.s : top.joints[3][1], of = i => { let best = 0, w = -1; for (let j = 0; j < 4; j++) if (skin.weights[i * 4 + j] > w) { w = skin.weights[i * 4 + j]; best = skin.joints[i * 4 + j]; } return best; };
  const chest = []; let wide = 0; for (let i = 0; i < skin.count; i++) if (mine.has(of(i))) { chest.push(i); if (Math.abs(skin.pos[i * 3 + 1] - yc) < .05 * U) wide = Math.max(wide, Math.abs(skin.pos[i * 3])); }
  if (!chest.length) return; wide ||= .12 * U; if (Q?.way || Q?.more) wide = Math.min(wide, half(Q) * seat.s);
  const r = Math.max(.022 * U, Math.min((Q ? count === 1 ? .10 : .062 : .075) * U, wide * (count === 1 ? .34 : count < 5 ? .22 : .14))) * (plan.eyes.size ?? 1) ** .5 * (Q?.gaze?.[0] ?? 1), apart = Q?.gaze?.[1] ?? 1;
  const front = (x, y) => { let best = -1; if (Q) { const d = i => (skin.pos[i * 3] - x) ** 2 + (skin.pos[i * 3 + 1] - y) ** 2; for (const i of chest) if (skin.normal[i * 3 + 2] > .25 && skin.pos[i * 3 + 2] > seat.at[2] && (best < 0 || d(i) < d(best))) best = i; return best; } for (const i of chest) if (Math.abs(skin.pos[i * 3] - x) < r && Math.abs(skin.pos[i * 3 + 1] - y) < r && (best < 0 || skin.pos[i * 3 + 2] > skin.pos[best * 3 + 2])) best = i; return best; };
  if (Q && plan.eyes.stalk) { const n0 = front(0, yc), face = [0, yc + .06 * U, n0 < 0 ? 0 : skin.pos[n0 * 3 + 2]]; for (const [n, path] of tips(Q, top, U).entries()) { const side = n ? -1 : 1, R = .058 * U * (plan.eyes.size ?? 1) ** .5, d = [side * .22, .05, .97]; eyes.push({ bone: top.ids[3], at: add3(path[2], [0, R * .5, 0]), r: R, dir: d.map(v => v / Math.hypot(...d)), side, face }); } return; }          // the mouth stays on the front of the body
  const wild = n => Math.abs(Math.sin(n * 78.233 + count * 12.9) * 43758.5453) % 1, strewn = Q && count > 4;          // many eyes are strewn over the face: no two alike, never in rows
  const across = count < 5 ? count : Math.ceil(Math.sqrt(count * 1.6)), rows = Math.ceil(count / across);
  for (let n = 0; n < count; n++) {
    const row = Math.floor(n / across), inRow = Math.min(across, count - row * across), x = inRow === 1 ? 0 : ((n % across) / (inRow - 1) - .5) * Math.min(wide * 1.1, inRow * r * 2.6 * apart), own = strewn ? r * (.62 + .75 * wild(n)) : r, i = front(x + (strewn ? (wild(n + 20) - .5) * r * 1.5 : 0), yc + ((rows - 1) / 2 - row) * r * 2.4 + (strewn ? (wild(n + 40) - .35) * r * 1.6 : 0)); if (i < 0) continue;
    const nx = skin.normal[i * 3], ny = skin.normal[i * 3 + 1], nz = Math.abs(skin.normal[i * 3 + 2]) + .8, l = Math.hypot(nx, ny, nz), dir = [nx / l * .6, ny / l * .4, nz / l], d = Math.hypot(...dir);
    const at = [strewn ? skin.pos[i * 3] : x, skin.pos[i * 3 + 1], skin.pos[i * 3 + 2] - own * .35];
    let back = 9; for (const j of chest) if (Math.hypot(skin.pos[j * 3] - at[0], skin.pos[j * 3 + 1] - at[1]) < own * .8) back = Math.min(back, skin.pos[j * 3 + 2]); if (back < 9) at[2] = Math.max(at[2], Math.min(back + own * 1.14, skin.pos[i * 3 + 2] + own * .1));          // a flat body is thinner than an eye is deep: it must not come out behind
    eyes.push({ bone: of(i), at, r: own, dir: dir.map(v => v / d), side: x < -1e-6 ? -1 : 1 });
  }
}
