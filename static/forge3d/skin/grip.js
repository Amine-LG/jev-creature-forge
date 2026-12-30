// A hand that holds something closes round it. The hands are sculpted open: here the four fingers are bent into the palm, evenly
// from the knuckles to the tips, and the place in the middle of them is where the thing is held (wear.js, gear.js).
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TURN = 2.7, LEFT = new Set(['lantern']);          // how far round the tips come; what the other hand holds

// The body with its holding hands closed. Bodies are shared between creatures, so the one that came in is left as it is.
export function gripped(body, ph) {
  const items = (ph?.worn || []).filter(w => w.at === 'hand'), arms = body.arms || []; if (!ph?.fine || !items.length || !arms.length) return body;
  const made = { ...body, pos: body.pos.slice(), normal: body.normal.slice(), grips: {} };
  for (const side of new Set(items.map(w => LEFT.has(w.shape) ? 1 : -1))) {
    const arm = arms.find(q => !q.soft && q.side === side); if (!arm || !/^humerus/.test(body.bones[arm.bones[0]].name)) continue;
    const bone = arm.bones[arm.bones.length - 1], { head, tail } = body.bones[bone], a = unit(tail.map((v, k) => v - head[k])), mine = [];
    for (let i = 0; i < body.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (body.joints[i * 4 + j] === bone) w += body.weights[i * 4 + j]; if (w > .3) mine.push([i, [0, 1, 2].map(k => body.pos[i * 3 + k] - head[k])]); }
    const long = Math.max(...mine.map(([, p]) => dot(p, a))), from = .28 * long, fingers = mine.filter(([, p]) => dot(p, a) > from), rest = mine.filter(([, p]) => dot(p, a) <= from); if (fingers.length < 60 || rest.length < 30) continue;
    // The fingers lie side by side: the way across them, and from that the way the palm looks, which is where the thumb is.
    const b = unit(cross(a, [1, 0, 0])), c = cross(a, b), mean = rows => rows.reduce((s, [, p]) => s.map((v, k) => v + p[k] / rows.length), [0, 0, 0]), mid = mean(fingers); let bb = 0, bc = 0, cc = 0;
    for (const [, p] of fingers) { const q = p.map((v, k) => v - mid[k]), x = dot(q, b), y = dot(q, c); bb += x * x; bc += x * y; cc += y * y; }
    const t = .5 * Math.atan2(2 * bc, bb - cc), across = b.map((v, k) => v * Math.cos(t) + c[k] * Math.sin(t)); let palm = unit(cross(a, across)); const thumb = mean(rest); if (dot(thumb.map((v, k) => v - mid[k]), palm) < 0) palm = palm.map(v => -v);
    const r = (long - from) / TURN, level = dot(mid, palm);
    for (const [i, p] of fingers) {
      const u = (dot(p, a) - from) / r, h = dot(p, palm) - level, s = Math.sin(u), k = Math.cos(u), N = [0, 1, 2].map(q => body.normal[i * 3 + q]), na = dot(N, a), np = dot(N, palm), w = dot(p, across);
      for (let q = 0; q < 3; q++) { made.pos[i * 3 + q] = head[q] + across[q] * w + a[q] * (from + (r - h) * s) + palm[q] * (level + r - (r - h) * k); made.normal[i * 3 + q] = N[q] + a[q] * (na * k - np * s - na) + palm[q] * (na * s + np * k - np); }
    }
    made.grips[bone] = { at: [0, 1, 2].map(q => head[q] + a[q] * from + palm[q] * (level + r) + across[q] * dot(mid, across)), across: across[1] < 0 ? across.map(v => -v) : across, palm };
  }
  return Object.keys(made.grips).length ? made : body;
}
