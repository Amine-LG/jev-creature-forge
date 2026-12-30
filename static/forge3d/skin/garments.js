// Clothes are a layer of their own over the skin, never paint on it. Each piece is cut from the surface of the body along straight
// lines (collar, cuffs, hem), stands a little off it and moves with the same bones, so cloth and skin never run into each other.
// What hangs free (the skirt of a coat, a robe or a dress, an apron) is made of rings round the body. library/garments.json names the
// outfits; `phenotype.clothes` says which one, in which colour and stuff. A person gets the whole outfit; any other body only what
// goes round a trunk, because sleeves and trousers are cut for a person.
import { cut, hems, lay } from './shell.js';
import { last, shoe } from './shoes.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, len = a => Math.hypot(a[0], a[1], a[2]), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)), shade = (c, k) => c.map(v => v * k), TAU = Math.PI * 2, GREY = [.1, .11, .13];
// sleeve: how far down the arm (1 = to the wrist, 0 = none). skirt: how far down the legs it hangs free (.5 = the knee). thick: how far it stands off.
export const CUTS = {
  vest: { sleeve: 0, legs: true, short: true, thick: 1 }, tee: { sleeve: .3, legs: true, thick: 1 }, long_shirt: { sleeve: 1, legs: true, thick: 1, buttons: 5 }, long_coat: { sleeve: 1, legs: true, thick: 1.8, skirt: .56, buttons: 4, collar: true },
  robe: { sleeve: 1, thick: 1.6, skirt: .93, flare: 1.5, belt: true, wide: true }, gown: { sleeve: .28, thick: 1, skirt: .52, flare: 1.9, belt: true },
  work_apron: { sleeve: .5, legs: true, thick: 1, apron: true }, plate_armour: { sleeve: .24, legs: true, thick: 2, plates: true },
  suit: { sleeve: 1, legs: true, thick: 1.5, skirt: .17, flare: .15, open: .44, tie: true, buttons: 1, whole: true }, lab_coat: { sleeve: 1, legs: true, thick: 1.6, skirt: .50, flare: .35, open: .92, split: true }, space_suit: { sleeve: 1, legs: true, thick: 3.2, space: true, whole: true },
  tunic: { sleeve: .42, legs: true, thick: 1.4, skirt: .27, flare: .5, belt: true, strap: true }, overalls: { sleeve: .34, legs: true, thick: 1, whole: true, bib: true }, scrubs: { sleeve: .36, legs: true, thick: 1.3, whole: true, vee: true },
  fire_coat: { sleeve: 1, legs: true, thick: 2.6, skirt: .20, flare: .3, whole: true, bands: true, buttons: 3 }, raincoat: { sleeve: 1, legs: true, thick: 2, skirt: .60, flare: .55, buttons: 5, gloss: .55 }, uniform: { sleeve: 1, legs: true, thick: 1.1, buttons: 5, belt: true, strap: true, badge: true },
};
// How the stuff answers to light.
const STUFF = { cloth: { gloss: .02 }, leather: { gloss: .34 }, silk: { gloss: .6 }, metal: { mat: 1 } };

// Returns the pieces (meshes like every other part) and, for each corner of the skin, how deep under cloth it lies (no fur grows there).
export function garments(body, ph, make) {
  const worn = ph.clothes, plan = ph.plan || {}; if (!worn) return { list: [], under: null };
  const cloth = CUTS[worn.kind] || CUTS.tee, who = [plan.rise, plan.trunk].find(t => /_(human|woman)$/.test(t?.part || '')), up = who && who === plan.rise ? '.up' : '';
  const names = body.bones.map(b => b.name), B = n => body.bones[names.indexOf(n + up)] || body.bones[names.indexOf(n)], hips = B('pelvis'), neck = B('neck1') || B('neck2'); if (!hips || !neck) return { list: [], under: null };
  const n = body.count, P = body.pos, H = body.height, at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], k = body.unit * (who?.size || 1);
  const of = re => { const s = new Set(); names.forEach((x, i) => { if (re.test(x)) s.add(i); }); return s; };
  const share = set => { const out = new Float32Array(n); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if (set.has(body.joints[i * 4 + j])) out[i] += body.weights[i * 4 + j]; return out; };
  // The arms and legs of the person in this body, as lines of joints.
  const chain = q => [...q.bones.map(b => body.bones[b].head), body.bones[q.bones[q.bones.length - 1]].tail];
  const arms = who ? (body.arms || []).filter(a => !a.soft).map(a => ({ on: share(new Set(a.bones)), pts: chain(a), a })) : [], legs = who && who === plan.trunk ? (body.legs || []).filter(l => !l.front || (body.legs || []).length < 3).slice(0, 2) : [];
  // Where along an arm a corner lies, from the shoulder.
  const along = (pts, p) => { let best = 1e9, at_ = 0, run = 0; for (let j = 0; j + 1 < pts.length; j++) { const d = sub(pts[j + 1], pts[j]), l = len(d), t = clamp(dot(sub(p, pts[j]), d) / (l * l || 1), j ? 0 : -1, 1), far = len(sub(p, add(pts[j], d, t))); if (far < best) { best = far; at_ = run + t * l; } run += l; } return at_; };
  const spine = unit(sub(neck.head, hips.head)), rise = unit(sub(neck.tail, neck.head)), throat = unit(add(rise, spine, 1.4)), neckLong = len(sub(neck.tail, neck.head)), upright = spine[1] > .7;
  const head = share(of(/^(head\d?|ear|nose\d|neck2\d?)(\.[LR])?(\.up)?$/)), tail = share(of(/^tail|^bell|^feeler|^tentacle|^fin/)), hand = share(new Set(arms.flatMap(q => q.a.bones.slice(2)))), legged = share(new Set((body.legs || []).flatMap(l => l.bones)));
  // A torso that rises from another body is what gets dressed: the body below it is not the person's.
  const above = who && who === plan.rise && names.some(x => x.endsWith('.up')) ? share(of(/\.up$/)) : null;          // a mermaid is one body with a tail: all of it above the hips is the person's
  // On a body of its own measures the shoulders may rise beside the neck higher than its root: the collar is the neck's own ring there, found
  // where the neck is thinnest, and the line climbs away from it, so that broad shoulders are covered up to the neck.
  const ring = (() => { if (!who || !plan.figure) return null; const skull = share(of(/^(head|ear|nose|jaw)/)), bands = each(6, () => []); for (let i = 0; i < n; i++) { if (skull[i] > .6) continue; const p = at(i), a = dot(throat, sub(p, neck.head)) / neckLong, b = Math.floor((a - .1) / .15); if (b >= 0 && b < 6 && len(sub(p, add(neck.head, throat, a * neckLong))) < 1.2 * neckLong + .1 * k) bands[b].push(p); }
    let best = null; for (const [b, q] of bands.entries()) { if (q.length < 12) continue; const c = mul(q.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / q.length), far = q.map(p => { const v = sub(p, c); return len(add(v, throat, -dot(v, throat))); }).sort((x, y) => x - y), r = far[Math.floor(far.length * .6)]; if (!best || r < best.r) best = { c, r }; } return best; })();
  const climb = p => { if (!ring) return 0; const v = sub(p, ring.c); return 1.7 * Math.max(0, len(add(v, throat, -dot(v, throat))) - 1.18 * ring.r); };
  const collar = p => who ? .30 * neckLong + climb(p) - dot(throat, sub(p, neck.head)) : dot(spine, sub(neck.head, p)) + .1 * neckLong;
  const hipline = p => dot(spine, sub(p, hips.head));
  // --- the upper piece -------------------------------------------------------------------------------------------------
  const out = !(plan.back || []).some(b => b.kind === 'shell');          // a snail's house, plates and needles come out through the cloth; it lies over a flat shell
  // The cloth lies over the root of a tail and has a hole where the tail leaves the body. A stump stays under it.
  const stem = names.findIndex(x => /^tail/.test(x)), stalk = stem < 0 ? null : { at: body.bones[stem].head, way: unit(sub(body.bones[stem].tail, body.bones[stem].head)), whole: names.reduce((s, x, b) => /^tail/.test(x) ? s + len(sub(body.bones[b].tail, body.bones[b].head)) : s, 0) };
  const tailed = i => tail[i] > .4 && (!stalk || ph.fine && who && dot(stalk.way, sub(at(i), stalk.at)) > .02 * k || stalk.whole > .3 * k && dot(stalk.way, sub(at(i), stalk.at)) > .10 * k);
  const top = i => {
    const p = at(i); if (tailed(i) || out && body.grown?.[i] === 3) return -1;
    for (const q of arms) if (q.on[i] > .5) { if (!cloth.sleeve) return (.5 - q.on[i]) * .2 * k; const s = along(q.pts, p), up_ = len(sub(q.pts[1], q.pts[0])), wrist = up_ + len(sub(q.pts[2], q.pts[1])); return Math.min(collar(p), (cloth.sleeve < .5 ? up_ * cloth.sleeve * 2 : up_ + (wrist - up_) * (cloth.sleeve * 2 - 1) * .93) - s); }
    if (head[i] > .5) return Math.min(-.001, collar(p));
    let v = Math.min(collar(p), hipline(p) + (who ? (cloth.plates ? -.05 : .012) : -.01) * k);
    if (!who) v = Math.min(v, .72 - legged[i]); else v = Math.min(v, (.5 - hand[i]) * .2 * k);          // a paw that rests on the chest leaves it in one line
    if (!cloth.sleeve) for (const q of arms) v = Math.min(v, (.5 - q.on[i]) * .2 * k);          // a sleeveless piece ends in one line round the shoulder
    if (above) v = Math.min(v, (above[i] - .5) * .2 * k);
    return v;
  };
  // --- trousers --------------------------------------------------------------------------------------------------------
  const ankle = legs.length ? Math.max(...legs.map(l => body.bones[l.bones[Math.min(2, l.bones.length - 1)]].head[1])) : 0;
  const knee = cloth.short && legs.length ? ankle + .55 * (hips.head[1] - ankle) : 0;
  const low = i => { const p = at(i); if (tailed(i) || head[i] > .4 || hand[i] > .2 || arms.some(q => q.on[i] > .4)) return -1; return Math.min(.075 * k - hipline(p), p[1] - (cloth.short ? knee : ankle) - .004 * H); };
  // The clothes of a statue are carved from its own stuff, unless somebody asked for clothes; a part given a material of its own stays bare.
  const carved = !worn.asked && (!!ph.material || ['stone', 'metal', 'bark', 'glass', 'crystal', 'ice', 'slime', 'energy', 'smoke'].includes(ph.cover)), bare = (...ps) => !worn.asked && ps.some(p => ph.looks?.[p]?.material);
  const list = [], under = new Float32Array(n), main = shade(worn.parts?.flank || worn.color, cloth.plates || worn.material === 'metal' ? .62 : 1), trim = worn.trim || worn.hem || shade(main, .55), stuff = STUFF[worn.material] && !(worn.hem && worn.material === 'cloth') ? STUFF[worn.material] : cloth.plates ? STUFF.metal : worn.hem ? { gloss: .3 } : STUFF.cloth, metal = cloth.plates || worn.material === 'metal';
  const piece = (name, mesh, part, extra = {}) => { if (!mesh.count) return null; const e = mesh.done(`clothes_${name}`, 0, extra.gloss ?? stuff.gloss ?? 0, true); list.push({ ...e, part, own: !carved, ...(extra.mat ?? stuff.mat ? { mat: extra.mat ?? stuff.mat } : {}) }); return list[list.length - 1]; };
  // A colour with the slight unevenness of woven stuff.
  const weave = (c, p) => metal ? c : shade(c, .93 + .07 * Math.sin(p[0] * 71 + p[1] * 43) * Math.sin(p[2] * 67 - p[1] * 29) + .03 * Math.sin(p[1] * 190));
  const sew = (field, off, colour, name, part, { rounds = 3, hem = true, gloss, mat } = {}) => {
    const shape = lay(body, cut(body, field), off, rounds); if (!shape.tri.length) return; const m = make(), P2 = shape.pos, lines = hem ? hems(shape).filter(l => l.length >= 8) : [];
    // An edge cut through the small triangles of a neck is ragged: on a body of today it is drawn out into one line, and the cloth ends on that line.
    if (plan.figure) for (const l of lines) for (let r = 0; r < 44; r++) { const q = l.map(i => [P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]]), w = r % 2 ? -.52 : .5; l.forEach((i, j) => { const a = q[(j + 1) % q.length], b = q[(j + q.length - 1) % q.length]; for (let c = 0; c < 3; c++) P2[i * 3 + c] = q[j][c] + ((a[c] + b[c]) / 2 - q[j][c]) * w; }); }
    for (let i = 0; i < P2.length / 3; i++) { const p = [P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]]; m.vert(p, weave(colour, p)); } for (const v of shape.tri) m.i.push(v);
    const e = piece(name, m, part, { gloss, mat }); if (e) { e.joints = shape.joints; e.weights = shape.weights; e.normal = smoothed(e, shape); }
    if (hem) for (const line of lines) { if (plan.figure && name === 'trousers' && P2[line[0] * 3 + 1] > hips.head[1] - .02 * k) continue; const pts = line.map(i => [P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]]), soft = pts.map((p, i) => mul(add(add(mul(p, 2), pts[(i + 1) % pts.length]), pts[(i + pts.length - 1) % pts.length]), .25));
      const t = make(); t.sweep([...soft, soft[0]], () => [.0036 * H, .0036 * H], () => worn.hem && name !== 'trousers' ? worn.hem : shade(colour, .6), { sides: 6 }); const h = piece(`${name}_hem`, t, part, { gloss, mat }); if (h) for (let i = 0; i < h.pos.length / 3; i++) { const v = line[Math.min(line.length - 1, Math.floor(i / 6)) % line.length]; for (let j = 0; j < 4; j++) { h.joints[i * 4 + j] = shape.joints[v * 4 + j]; h.weights[i * 4 + j] = shape.weights[v * 4 + j]; } } }
    for (let i = 0; i < n; i++) { const f = field(i); if (f > 0) under[i] = Math.max(under[i], f); }
  };
  const t = cloth.thick * .0062 * H;
  // A jacket or a lab coat is open in front down to `open` of the way from the throat to the hips: the shirt shows there, between two lapels.
  const throatY = neck.head[1] + .02 * k, openY = cloth.open || cloth.vee ? throatY - (throatY - hips.head[1]) * (cloth.open || .16) * 1.3 : 0, ahead = i => { const N = body.normal; return N[i * 3 + 2]; };
  const gap = i => { const p = at(i); if (ahead(i) < -.1 || p[1] < openY) return -1; return .010 * k + (cloth.split ? .045 : cloth.vee ? .050 : .058) * k * clamp((p[1] - openY) / (throatY - openY), 0, 1.15) - Math.abs(p[0] - hips.head[0]); };
  if (cloth.plates) {
    sew(top, i => t, main, 'breastplate', 'body', { rounds: 12 });
  } else if (!bare('all', 'body', 'back', 'belly'))  if (cloth.open && who) {
    const shirt = cloth.split ? [.42, .55, .68] : [.80, .80, .77]; sew(i => Math.min(top(i), gap(i) + .03 * k, hipline(at(i)) - .055 * k), t * .35, shirt, 'shirt', 'body', { rounds: 8, gloss: .04, mat: 0, hem: false });
    sew(i => Math.min(top(i), -gap(i)), t, main, 'top', 'body', { rounds: 10 });
    sew(i => Math.min(top(i) - .004 * k, -gap(i), gap(i) + .034 * k * smooth(openY, throatY - .05 * k, P[i * 3 + 1]) + .010 * k, P[i * 3 + 1] - openY), t * 1.75, shade(main, .82), 'lapels', 'body', { rounds: 8 });
  } else if (cloth.vee && who) sew(i => Math.min(top(i), -gap(i)), t, main, 'top', 'body', { rounds: 10 });
  else sew(top, t, cloth.bib ? worn.trim || (main[0] + main[1] + main[2] > 1.5 ? [.10, .14, .22] : [.62, .58, .50]) : main, 'top', 'body', { rounds: cloth.bib && ph.fine ? 2 : 10, gloss: cloth.gloss });          // cloth bridges the small hollows and points of the body
  if (who && cloth.legs && legs.length && !bare('all', 'legs')) sew(low, cloth.space ? t : (cloth.bands ? .0085 : .0048) * H, worn.parts?.leg_upper || (cloth.plates || ['long_coat', 'lab_coat', 'raincoat', 'uniform'].includes(worn.kind) ? GREY : cloth.whole ? main : worn.kind === 'tee' || worn.kind === 'work_apron' ? shade(main, .42) : shade(main, .3)), 'trousers', 'legs', { gloss: .03, mat: 0 });
  if (cloth.plates && who && legs.length) sew(i => { const p = at(i); return Math.min(low(i), body.bones[legs[0].bones[0]].tail[1] - .03 * H - p[1], p[1] - ankle - .015 * H); }, .012 * H, main, 'greaves', 'legs', { rounds: 8 });

  // The skin of the body seen from its own middle, for everything that hangs: how far out it is at a height, all round.
  const middle = hips.head, solid = i => (!above || above[i] > .5) && tail[i] < .3 && hand[i] < .2 && !arms.some(q => q.on[i] > .4) && head[i] < .5;
  const round = (y, sides, band) => { const r = new Array(sides).fill(0); for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3 + 1] - y) > band || !solid(i)) continue; const x = P[i * 3] - middle[0], z = P[i * 3 + 2] - middle[2], a = Math.round((Math.atan2(z, x) / TAU + 1) * sides) % sides; r[a] = Math.max(r[a], Math.hypot(x, z)); }
    for (let a = 0; a < sides; a++) if (!r[a]) r[a] = Math.max(r[(a + 1) % sides], r[(a + sides - 1) % sides], r[(a + 2) % sides], r[(a + sides - 2) % sides]); return r.map((v, a) => Math.max(v, (r[(a + 1) % sides] + r[(a + sides - 1) % sides]) / 2)); };
  // The same exactly at one height, from the triangles that cross it: a belt lies on the body there, not on the widest place a hand above or below it. A creature saved before keeps the belt it had.
  const girdle = (y, sides) => {
    if (!plan.figure) return round(y, sides, .02 * H); const r = new Array(sides).fill(0), T = body.tri, put = (x, z) => { const a = Math.round((Math.atan2(z - middle[2], x - middle[0]) / TAU + 1) * sides) % sides, d = Math.hypot(x - middle[0], z - middle[2]); if (d > r[a]) r[a] = d; };
    for (let q = 0; q < T.length; q += 3) { const a = T[q], b = T[q + 1], c = T[q + 2], A = P[a * 3 + 1] > y, B_ = P[b * 3 + 1] > y, C = P[c * 3 + 1] > y; if (A === B_ && B_ === C || !solid(a) || !solid(b) || !solid(c)) continue;
      const o = A === B_ ? c : A === C ? b : a, u = o === a ? b : a, v = o === c ? b : c, f = (y - P[o * 3 + 1]) / (P[u * 3 + 1] - P[o * 3 + 1]), g = (y - P[o * 3 + 1]) / (P[v * 3 + 1] - P[o * 3 + 1]), x0 = P[o * 3] + (P[u * 3] - P[o * 3]) * f, z0 = P[o * 3 + 2] + (P[u * 3 + 2] - P[o * 3 + 2]) * f, x1 = P[o * 3] + (P[v * 3] - P[o * 3]) * g, z1 = P[o * 3 + 2] + (P[v * 3 + 2] - P[o * 3 + 2]) * g;
      for (let j = 0; j <= 4; j++) put(x0 + (x1 - x0) * j / 4, z0 + (z1 - z0) * j / 4); }          // the one corner on the other side, and where its two edges cross
    if (r.filter(Boolean).length < sides * .7) return round(y, sides, .02 * H); for (let g = 0; g < 9; g++) for (let a = 0; a < sides; a++) if (!r[a]) r[a] = Math.max(r[(a + 1) % sides], r[(a + sides - 1) % sides]); return r.map((v, a) => Math.max(v, (r[(a + 1) % sides] + r[(a + sides - 1) % sides]) / 2)); };
  const nearest = (p, ok) => { let best = 0, far = 1e9; if (Array.isArray(ok)) { for (const i of ok) { const d = (P[i * 3] - p[0]) ** 2 + (P[i * 3 + 1] - p[1]) ** 2 + (P[i * 3 + 2] - p[2]) ** 2; if (d < far) { far = d; best = i; } } return best; } for (let i = 0; i < n; i += 2) { const d = (P[i * 3] - p[0]) ** 2 + (P[i * 3 + 1] - p[1]) ** 2 + (P[i * 3 + 2] - p[2]) ** 2; if (d < far && ok(i)) { far = d; best = i; } } return best; };
  const bindTo = (e, ok, loose = () => 1) => { const pel = names.indexOf('pelvis' + up) >= 0 ? names.indexOf('pelvis' + up) : 0; for (let i = 0; i < e.pos.length / 3; i++) { const p = [e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]], j = nearest(p, ok), m = loose(p); const list_ = new Map([[pel, 1 - m]]); for (let q = 0; q < 4; q++) list_.set(body.joints[j * 4 + q], (list_.get(body.joints[j * 4 + q]) || 0) + body.weights[j * 4 + q] * m); [...list_].sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([b, w], q) => { e.joints[i * 4 + q] = b; e.weights[i * 4 + q] = w; }); } };

  const usual = hips.head[1] + .05 * k, big = ph.fine && cloth.skirt > .3 && cloth.belt && !cloth.open && (plan.figure?.axes?.belly || 0) > .9, waist = big ? usual + .40 * (body.bones.find(b => b.name.startsWith('neck1')).head[1] - usual) : usual, foot = legs.length ? ankle : 0;          // over a big belly a dress is tied above it
  // What hangs free is told how thick each leg under it is; motion.js hangs it on the hips and lets the legs push it (drape.js).
  const drape = legs.length ? { id: 'skirt', root: Math.max(0, names.indexOf('pelvis' + up)), waist, centre: [middle[0], middle[2]], legs: legs.map(l => { const bones = l.bones.slice(0, 3), on = share(new Set(l.bones)), thick = bones.map((b, j) => {
    const from = body.bones[b].head, along_ = unit(sub(body.bones[l.bones[Math.min(j + 1, l.bones.length - 1)]].head, body.bones[l.bones[Math.max(0, j - 1)]].head)), far = [];
    for (let i = 0; i < n; i++) { if (on[i] < .5) continue; const v = sub(at(i), from), a = dot(v, along_); if (Math.abs(a) < .03 * H) far.push(len(add(v, along_, -a))); }
    far.sort((a, b) => a - b); return far.length ? far[Math.floor(far.length * .97)] : .04 * H; }); return { bones, thick }; }) } : null;
  const hangs = e => { if (e && drape) { e.drape = drape; for (let i = 0; i < e.pos.length / 3; i++) { e.joints.set([drape.root, 0, 0, 0], i * 4); e.weights.set([1, 0, 0, 0], i * 4); } } };
  if (who && upright && cloth.skirt && legs.length) {
    const end = usual - (usual - foot) * cloth.skirt, levels = 12, sides = 48, rows = []; let was = null;
    for (let l = 0; l <= levels; l++) { const u = l / levels, y = waist + (end - waist) * u, r = round(y, sides, Math.max(.02 * H, (waist - end) / levels)); const out = r.map((v, a) => Math.max(v + t * 1.25, was ? was[a] : 0) + (cloth.flare || .5) * (big ? .45 : 1) * (ph.fine && who && cloth.sleeve === 1 && !cloth.belt ? .2 : 1) * .0065 * H * (u ? 1 : 0) * (1 + .5 * Math.sin(a / sides * TAU * 9) * u)); was = out;
      rows.push(out.map((v, a) => [middle[0] + Math.cos(a / sides * TAU) * v, y, middle[2] + Math.sin(a / sides * TAU) * v])); }
    if (cloth.split) rows.forEach((r, l) => { const half = 1 + Math.round(1.5 * l / levels), from = sides / 4 + half; rows[l] = each(sides - 2 * half + 1, i => r[(from + i) % sides]); const long = rows[0].length; if (rows[l].length < long) rows[l] = each(long, i => { const x = i / (long - 1) * (rows[l].length - 1), j = Math.min(rows[l].length - 2, Math.floor(x)); return add(mul(rows[l][j], 1 - x + j), rows[l][j + 1], x - j); }); });          // open in front
    const m = make(), wide = rows[0].length; m.loft(rows, (v, w) => weave(main, rows[Math.round(v * levels)][Math.round(w * wide) % wide]), { closed: !cloth.split });
    hangs(piece('skirt', m, 'legs', { gloss: cloth.gloss }));
    const edge = make(); edge.sweep(cloth.split ? rows[levels] : [...rows[levels], rows[levels][0]], () => [.005 * H, .005 * H], () => trim, { sides: 6 }); hangs(piece('skirt_hem', edge, 'legs'));
  }
  if (who && upright) {
    const front = (y, x) => { let z = null; for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - y) < .018 * H && Math.abs(P[i * 3] - x) < .018 * H && solid(i)) z = Math.max(z ?? -9, P[i * 3 + 2]); return z; };
    const belt = (y, colour, name, wide) => { const r = girdle(y, 48), pts = r.map((v, a) => [middle[0] + Math.cos(a / 48 * TAU) * (v + t * 1.5), y, middle[2] + Math.sin(a / 48 * TAU) * (v + t * 1.5)]); const m = make(); m.sweep([...pts, pts[0]], () => [wide, .006 * H], () => colour, { sides: 10, up: [0, 1, 0] }); const e = piece(name, m, 'body', { gloss: .35, mat: 0 }); if (e) bindTo(e, solid); };
    if (cloth.space || cloth.open && cloth.skirt) { if (cloth.space) belt(waist + .012 * H, shade(GREY, 1.4), 'belt', .012 * H); } else if (cloth.belt) belt(waist + .012 * H, cloth.strap ? [.075, .038, .018] : trim, 'belt', .013 * H); else if (plan.figure && !cloth.plates) {} else if (cloth.legs && !cloth.plates) belt(hips.head[1] + .034 * k, shade(main, .25), 'belt', .008 * H); else if (cloth.plates) belt(hips.head[1] + .06 * k, shade(GREY, .7), 'belt', .014 * H);
    const chest = neck.head[1], buttons = make();
    if (cloth.bib && legs.length) {
      const X = i => P[i * 3] - middle[0], Y = i => P[i * 3 + 1], faces = i => body.normal[i * 3 + 2], bibY = chest - .115 * k, arm = i => arms.some(q => q.on[i] > .45), blue = main;
      sew(i => solid(i) && !arm(i) ? Math.max(Math.min(waist + .035 * k - Y(i), hipline(at(i)) + .06 * k), faces(i) > .05 ? Math.min(.085 * k - Math.abs(X(i)), bibY - Y(i), hipline(at(i))) : -1) : -1, t * (ph.fine ? 3.6 : 1.9), blue, 'bib', 'body', { rounds: ph.fine ? 10 : 8 });
      sew(i => head[i] > .4 || (ph.fine ? arms.some(q => q.on[i] > .8) : arm(i)) ? -1 : Math.min((ph.fine ? .012 : .017) * k - Math.abs(Math.abs(X(i)) - (ph.fine ? .056 : .068) * k), Y(i) - (faces(i) > 0 ? bibY - .02 * k : waist + .02 * k)), t * (ph.fine ? 3.6 : 2.1), blue, 'braces', 'body', { rounds: ph.fine ? 2 : 6, hem: false });
      for (const s of [-1, 1]) { const y = bibY - .012 * k, z = front(y, middle[0] + s * (ph.fine ? .056 : .068) * k); if (z !== null) knob(buttons, [middle[0] + s * (ph.fine ? .056 : .068) * k, y, z + t * 2.6], .011 * k, [.62, .60, .55]); }
    }
    if (cloth.bands) {
      const shine = [.78, .80, .36], strip = (f, at_, name, part, off) => sew(i => Math.min(.020 * k - Math.abs(f(i) - at_), .02 * k), off, shine, name, part, { rounds: 4, hem: false, gloss: .5, mat: 0 }), none = -9;
      strip(i => solid(i) && !arms.some(q => q.on[i] > .5) ? P[i * 3 + 1] : none, waist + (chest - waist) * .42, 'band_body', 'body', t * 1.35);
      for (const [nth, q] of arms.entries()) { const long = len(sub(q.pts[1], q.pts[0])) + len(sub(q.pts[2], q.pts[1])); strip(i => q.on[i] > .6 ? along(q.pts, at(i)) : none, long * .74, `band_arm${nth}`, 'arms', t * 1.35); }
      for (const [nth, l] of legs.entries()) { const on = share(new Set(l.bones)); strip(i => on[i] > .5 ? P[i * 3 + 1] : none, ankle + .36 * (hips.head[1] - ankle), `band_leg${nth}`, 'legs', .0048 * H + t * .4); }
    }
    if (cloth.badge) {
      const y = chest - (chest - waist) * .36, x = middle[0] + .055 * k, z = front(y, x); if (z !== null) { const m = make(); m.solid([[.0001, .008], [.013, .007], [.015, .003], [.014, 0]].map(([r, d]) => each(14, i => { const a = i / 14 * TAU, rr = r * k; return [x + Math.cos(a) * rr * .8, y + Math.sin(a) * rr, z + t * 1.4 + d * k]; })), () => [.85, .62, .18]); const e = piece('badge', m, 'body', { gloss: .7, mat: 2 }); if (e) bindTo(e, solid); }
    }
    // A tie from the knot at the throat to the button of the jacket, lying on the shirt.
    if (cloth.tie && !worn.no_tie && !(ph.worn || []).some(w => /tie|scarf|medal/.test(w.id))) {
      const red = worn.trim || [.23, .03, .04], rows = []; let z0 = null; for (let l = 0; l <= 12; l++) { const u = l / 12, y = throatY - .045 * k - (throatY - .045 * k - openY + .02 * k) * u, z = front(y, middle[0]) ?? z0; if (z === null) continue; z0 = z; const w = (l < 2 ? .015 : .010 + .012 * u) * k, off = z + t * (l < 2 ? 1.5 : .75); rows.push([[middle[0] - w, y, off], [middle[0], y, off + .006 * k], [middle[0] + w, y, off]]); }
      if (rows.length > 3) { const m = make(); m.loft(rows, () => red, { closed: false }); const e = piece('tie', m, 'body', { gloss: .3, mat: 0 }); if (e) bindTo(e, solid); }
    }
    // The space suit: rings where it bends, gloves, a box of dials on the chest and the air it breathes on the back.
    if (cloth.space) {
      const steel = [.42, .44, .47], accent = worn.trim || [.55, .10, .04], rings = make(), ring = (on, a, b, u) => { const c = add(a, sub(b, a), u), d = unit(sub(b, a)); const q = []; for (let i = 0; i < n; i++) if (on[i] > .8) { const v = sub(at(i), c), s = dot(v, d); if (Math.abs(s) < .015 * H) q.push(len(add(v, d, -s))); } if (!q.length) return; q.sort((a, b) => a - b); const r = q[Math.floor(q.length * .8)]; const x = unit(add([d[1], -d[0], .01], d, -.01 * d[2])), y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], R = r + t * .95; const pts = each(25, i => { const w = i / 24 * TAU; return add(add(c, x, Math.cos(w) * R), y, Math.sin(w) * R); }); const m = make(); m.sweep(pts, () => [.0075 * H, .0075 * H], () => steel, { sides: 8 }); const e = piece('ring', m, on === legOn ? 'legs' : 'arms', { gloss: .6, mat: 0 }); if (e) bindTo(e, i => on[i] > .5); }; let legOn = null;
      for (const q of arms) { ring(q.on, q.pts[0], q.pts[1], .96); ring(q.on, q.pts[1], q.pts[2], .92); const up_ = len(sub(q.pts[1], q.pts[0])), wrist = up_ + len(sub(q.pts[2], q.pts[1])); sew(i => q.on[i] > .5 ? along(q.pts, at(i)) - wrist * .95 : -1, .0065 * H, shade(GREY, 2.2), 'glove', 'arms', { rounds: 6, gloss: .08, mat: 0 }); }
      for (const l of legs) { legOn = share(new Set(l.bones)); ring(legOn, body.bones[l.bones[0]].head, body.bones[l.bones[1]].head, .98); } legOn = null;
      const box = (cy, half, deep, zAt, colour, name) => { const m = make(), slab = (s, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b], j, all) => { const [c, d] = all[(j + 1) % 4]; return each(4, i => [middle[0] + (a + (c - a) * i / 4) * half[0] * s, cy + (b + (d - b) * i / 4) * half[1] * s, z]); }); m.solid([slab(.9, zAt), slab(1, zAt + deep * .2), slab(1, zAt + deep * .8), slab(.88, zAt + deep)], () => colour); const e = piece(name, m, 'body', { gloss: .2, mat: 0 }); if (e) bindTo(e, solid); };
      const cy = waist + (chest - waist) * .55, z = front(cy, middle[0]); let rear = 0; for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - cy) < .06 * H && Math.abs(P[i * 3] - middle[0]) < .06 * H && solid(i)) rear = Math.min(rear, P[i * 3 + 2]);
      if (z !== null) { box(cy, [.055 * k, .038 * k], .035 * k, z + t * .5, shade(main, .75), 'dials'); for (const [j, c] of [accent, [.08, .22, .10], [.10, .16, .36]].entries()) knob(rings, [middle[0] + (j - 1) * .032 * k, cy, z + t * .5 + .037 * k], .009 * k, c); const e = piece('knobs', rings, 'body', { gloss: .6, mat: 0 }); if (e) bindTo(e, solid); }
      if (!(ph.worn || []).some(w => w.at === 'back')) box((chest + waist) / 2, [.12 * k, Math.min(.17 * k, (chest - waist) * .5)], .10 * k, rear - t - .095 * k, shade(main, .88), 'air');
    }
    for (let j = 0; j < (cloth.buttons || 0); j++) { const y = chest - .035 * H - (chest - .035 * H - waist) * j / cloth.buttons, z = front(y, middle[0]); if (z !== null) knob(buttons, [middle[0], y, z + t + .002 * H], .0065 * H, cloth.collar ? [.85, .6, .2] : shade(main, .35)); }
    const b = piece('buttons', buttons, 'body', { gloss: .7, mat: cloth.collar ? 2 : 0 }); if (b) bindTo(b, solid);
    if (cloth.apron) {
      const from = chest - .075 * H, to = Math.max(foot + .1 * H, waist - (waist - foot) * .5), wide = Math.abs((round(waist, 48, .02 * H)[0] || .08 * H)) * .9, rows = [], col = worn.trim || [.55, .5, .4]; const at = each(17, l => { const y = from + (to - from) * l / 16, half = y > waist ? wide * .55 : wide * (1 + .15 * smooth(0, 1, (waist - y) / (waist - to))); return { y, half, zs: each(13, i => front(y, middle[0] + (i / 6 - 1) * half)) }; }), first = at.map(q => q.zs.filter(z => z !== null)).find(q => q.length);
      let held = first ? Math.max(...first) : middle[2] + wide;          // where nothing lies behind the first row it starts as far out as the next one that touches the body
      for (const { y, half, zs } of at) { const most = Math.max(...zs.filter(z => z !== null), held - .004 * H); held = most;
        rows.push(zs.map((z, i) => [middle[0] + (i / 6 - 1) * half, y, (z === null ? most : Math.max(z, most - .035 * H * Math.abs(i / 6 - 1))) + t * 1.8])); }
      const m = make(); m.loft(rows, (v, w) => weave(col, rows[Math.round(v * 16)][Math.round(w * 13) % 13]), { closed: false }); const e = piece('apron', m, 'body', { gloss: .05, mat: 0 }); if (e) { bindTo(e, solid); if (drape) e.drape = { ...drape, id: 'apron' }; }          // above the hips on the body, below them hanging
      const straps = make(); for (const s of [0, 12]) straps.sweep([rows[0][s], [rows[0][s][0] * .7, chest, rows[0][s][2] - .02 * H], [middle[0] + (s ? 1 : -1) * .025 * H, chest + .012 * H, neck.head[2]]], () => [.006 * H, .003 * H], () => shade(col, .7), { sides: 8 }); for (const l of [rows.findIndex(r => r[0][1] < waist)]) { const r = girdle(waist, 48), pts = r.map((v, a) => [middle[0] + Math.cos(a / 48 * TAU) * (v + t * 1.6), waist, middle[2] + Math.sin(a / 48 * TAU) * (v + t * 1.6)]); if (l >= 0) straps.sweep([...pts, pts[0]], () => [.008 * H, .003 * H], () => shade(col, .7), { sides: 8, up: [0, 1, 0] }); }
      const s = piece('straps', straps, 'body', { gloss: .05, mat: 0 }); if (s) bindTo(s, solid);
    }
    if (cloth.plates) for (const [nth, q] of arms.entries()) { const s = q.pts[0], d = unit(sub(q.pts[1], s)), side = Math.sign(s[0] - middle[0]) || 1; let r = 0; for (let i = 0; i < n; i += 2) if (q.on[i] > .6) { const v = sub(at(i), s), a = dot(v, d); if (a > .02 * H && a < .08 * H) r = Math.max(r, len(add(v, d, -a))); }
      if (r * 1.55 > .075 * H) {          // a shoulder too heavy for a round cap: three plates laid over one another, cut from the shoulder itself
        const up_ = len(sub(q.pts[1], q.pts[0])); for (const [j, far] of [.62, .44, .26].entries()) sew(i => Math.min((P[i * 3] - middle[0]) * side - .72 * Math.abs(s[0] - middle[0]), tail[i] > .4 ? -1 : hipline(at(i)) - .1 * k, collar(at(i)), far * up_ - along(q.pts, at(i))), t * (1.7 + .8 * j), main, `pauldron${nth}${j}`, 'arms', { rounds: 10 });
        continue; }
      const R = clamp(r * 1.55, .03 * H, .075 * H), axis = unit([side * .75, 1, 0]), S = unit(add([0, 0, 1], axis, -axis[2])), T = [axis[1] * S[2] - axis[2] * S[1], axis[2] * S[0] - axis[0] * S[2], axis[0] * S[1] - axis[1] * S[0]], c = add(s, d, .025 * H), m = make();
      for (const [drop, big] of [[0, 1], [-.5, 1.06]]) { const o = add(c, d, -drop * R), rows = each(7, j => { const u = j / 6 * Math.PI * .52; return each(24, i => { const a = i / 24 * TAU, rr = Math.sin(Math.max(.02, u)) * R * big; return add(add(add(o, S, Math.cos(a) * rr), T, Math.sin(a) * rr), axis, Math.cos(u) * R * big * .8 - R * .15); }); }); if (drop) m.loft(rows.slice(4), () => main); else m.solid(rows, () => main); }
      const e = piece('pauldron', m, 'arms'); if (e) { const b = q.a.bones[0]; for (let i = 0; i < e.pos.length / 3; i++) { e.joints.set([b, 0, 0, 0], i * 4); e.weights.set([1, 0, 0, 0], i * 4); } } }
  }
  // Shoes, for a person's own feet. A creature that was saved before there were shoes stays barefoot: its clothes do not name any.
  if (who && worn.shoes && legs.length && !bare('all', 'legs')) for (const [nth, l] of legs.entries()) {
    const on = share(new Set(l.bones.slice(2))), end = body.bones[l.bones[l.bones.length - 1]], heel = body.bones[l.bones[Math.min(2, l.bones.length - 1)]].head, mine = []; for (let i = 0; i < n; i++) if (on[i] > .5 && P[i * 3 + 1] < heel[1] * 1.12) mine.push(i);
    const L = last(P, mine, heel, end.tail, H); if (!L) continue; const soleOf = cloth.space ? shade(main, .7) : worn.shoes.color, m = shoe(make, L, H, worn.shoes.kind, soleOf), e = piece(`shoe${nth}`, m, 'legs', { gloss: worn.shoes.kind === 'trainers' ? .12 : .4, mat: 0 }); if (e) bindTo(e, mine.filter((_, i) => i % 3 === 0));
    if (worn.shoes.kind === 'boots') { const leg = share(new Set(l.bones)), kneeY = body.bones[l.bones[1]].head[1], up_ = heel[1] + .55 * (kneeY - heel[1]); sew(i => leg[i] < .5 ? -1 : Math.min(up_ - P[i * 3 + 1], P[i * 3 + 1] - heel[1] * .55), (cloth.space ? 1.35 * t : .0095 * H), soleOf, `boot${nth}`, 'legs', { rounds: 8, gloss: .4, mat: 0 }); }
  }
  return { list, under };
}
const knob = (m, p, r, c) => m.solid(each(7, i => { const a = i / 6 * Math.PI; return each(10, j => { const q = j / 10 * TAU, w = Math.max(.0001, r * Math.sin(a)); return [p[0] + Math.cos(q) * w, p[1] + Math.sin(q) * w, p[2] - r * .6 * Math.cos(a)]; }); }), () => c);
// The light falls on cloth by the way the skin under it faces, rounded off: a fold of the body is not a crease in the shirt.
function smoothed(e, shape) { const out = new Float32Array(e.normal.length); for (let i = 0; i < e.normal.length; i += 3) { const x = e.normal[i] + shape.normal[i], y = e.normal[i + 1] + shape.normal[i + 1], z = e.normal[i + 2] + shape.normal[i + 2], l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; } return out; }
