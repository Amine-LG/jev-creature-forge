// Clothes are a layer of their own over the skin, never paint on it. Each piece is cut from the surface of the body along straight
// lines (collar, cuffs, hem), stands a little off it and moves with the same bones, so cloth and skin never run into each other.
// What hangs free (the skirt of a coat, a robe or a dress, an apron) is made of rings round the body. library/garments.json names the
// outfits; `phenotype.clothes` says which one, in which colour and stuff. A person gets the whole outfit; any other body only what
// goes round a trunk, because sleeves and trousers are cut for a person.
import { cut, hems, lay } from './shell.js';
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, len = a => Math.hypot(a[0], a[1], a[2]), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)), shade = (c, k) => c.map(v => v * k), TAU = Math.PI * 2, GREY = [.1, .11, .13];
// sleeve: how far down the arm (1 = to the wrist, 0 = none). skirt: how far down the legs it hangs free (.5 = the knee). thick: how far it stands off.
export const CUTS = {
  vest: { sleeve: 0, legs: true, short: true, thick: 1 }, tee: { sleeve: .3, legs: true, thick: 1 }, long_shirt: { sleeve: 1, legs: true, thick: 1, buttons: 5 }, long_coat: { sleeve: 1, legs: true, thick: 1.8, skirt: .56, buttons: 4, collar: true },
  robe: { sleeve: 1, thick: 1.6, skirt: .93, flare: 1.5, belt: true, wide: true }, gown: { sleeve: .28, thick: 1, skirt: .52, flare: 1.9, belt: true },
  work_apron: { sleeve: .5, legs: true, thick: 1, apron: true }, plate_armour: { sleeve: .24, legs: true, thick: 2, plates: true },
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
  const collar = p => who ? .30 * neckLong - dot(throat, sub(p, neck.head)) : dot(spine, sub(neck.head, p)) + .1 * neckLong;
  const hipline = p => dot(spine, sub(p, hips.head));
  // --- the upper piece -------------------------------------------------------------------------------------------------
  const out = !(plan.back || []).some(b => b.kind === 'shell');          // a snail's house, plates and needles come out through the cloth; it lies over a flat shell
  // The cloth lies over the root of a tail and has a hole where the tail leaves the body. A stump stays under it.
  const stem = names.findIndex(x => /^tail/.test(x)), stalk = stem < 0 ? null : { at: body.bones[stem].head, way: unit(sub(body.bones[stem].tail, body.bones[stem].head)), whole: names.reduce((s, x, b) => /^tail/.test(x) ? s + len(sub(body.bones[b].tail, body.bones[b].head)) : s, 0) };
  const tailed = i => tail[i] > .4 && (!stalk || stalk.whole > .3 * k && dot(stalk.way, sub(at(i), stalk.at)) > .10 * k);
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
    const shape = lay(body, cut(body, field), off, rounds); if (!shape.tri.length) return; const m = make(), edge = hem ? make() : null, P2 = shape.pos;
    for (let i = 0; i < P2.length / 3; i++) { const p = [P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]]; m.vert(p, weave(colour, p)); } for (const v of shape.tri) m.i.push(v);
    const e = piece(name, m, part, { gloss, mat }); if (e) { e.joints = shape.joints; e.weights = shape.weights; e.normal = smoothed(e, shape); }
    if (hem) for (const line of hems(shape)) { if (line.length < 8) continue; const pts = line.map(i => [P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]]), soft = pts.map((p, i) => mul(add(add(mul(p, 2), pts[(i + 1) % pts.length]), pts[(i + pts.length - 1) % pts.length]), .25));
      const t = make(); t.sweep([...soft, soft[0]], () => [.0036 * H, .0036 * H], () => worn.hem && name !== 'trousers' ? worn.hem : shade(colour, .6), { sides: 6 }); const h = piece(`${name}_hem`, t, part, { gloss, mat }); if (h) for (let i = 0; i < h.pos.length / 3; i++) { const v = line[Math.min(line.length - 1, Math.floor(i / 6)) % line.length]; for (let j = 0; j < 4; j++) { h.joints[i * 4 + j] = shape.joints[v * 4 + j]; h.weights[i * 4 + j] = shape.weights[v * 4 + j]; } } }
    for (let i = 0; i < n; i++) { const f = field(i); if (f > 0) under[i] = Math.max(under[i], f); }
  };
  const t = cloth.thick * .0062 * H;
  if (cloth.plates) {
    sew(top, i => t, main, 'breastplate', 'body', { rounds: 12 });
  } else if (!bare('all', 'body', 'back', 'belly')) sew(top, t, main, 'top', 'body', { rounds: 10 });          // cloth bridges the small hollows and points of the body
  if (who && cloth.legs && legs.length && !bare('all', 'legs')) sew(low, .0048 * H, worn.parts?.leg_upper || (cloth.plates || worn.kind === 'long_coat' ? GREY : worn.kind === 'tee' || worn.kind === 'work_apron' ? shade(main, .42) : shade(main, .3)), 'trousers', 'legs', { gloss: .03, mat: 0 });
  if (cloth.plates && who && legs.length) sew(i => { const p = at(i); return Math.min(low(i), body.bones[legs[0].bones[0]].tail[1] - .03 * H - p[1], p[1] - ankle - .015 * H); }, .012 * H, main, 'greaves', 'legs', { rounds: 8 });

  // The skin of the body seen from its own middle, for everything that hangs: how far out it is at a height, all round.
  const middle = hips.head, solid = i => (!above || above[i] > .5) && tail[i] < .3 && hand[i] < .2 && !arms.some(q => q.on[i] > .4) && head[i] < .5;
  const round = (y, sides, band) => { const r = new Array(sides).fill(0); for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3 + 1] - y) > band || !solid(i)) continue; const x = P[i * 3] - middle[0], z = P[i * 3 + 2] - middle[2], a = Math.round((Math.atan2(z, x) / TAU + 1) * sides) % sides; r[a] = Math.max(r[a], Math.hypot(x, z)); }
    for (let a = 0; a < sides; a++) if (!r[a]) r[a] = Math.max(r[(a + 1) % sides], r[(a + sides - 1) % sides], r[(a + 2) % sides], r[(a + sides - 2) % sides]); return r.map((v, a) => Math.max(v, (r[(a + 1) % sides] + r[(a + sides - 1) % sides]) / 2)); };
  const nearest = (p, ok) => { let best = 0, far = 1e9; for (let i = 0; i < n; i += 2) { const d = (P[i * 3] - p[0]) ** 2 + (P[i * 3 + 1] - p[1]) ** 2 + (P[i * 3 + 2] - p[2]) ** 2; if (d < far && ok(i)) { far = d; best = i; } } return best; };
  const bindTo = (e, ok, loose = () => 1) => { const pel = names.indexOf('pelvis' + up) >= 0 ? names.indexOf('pelvis' + up) : 0; for (let i = 0; i < e.pos.length / 3; i++) { const p = [e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]], j = nearest(p, ok), m = loose(p); const list_ = new Map([[pel, 1 - m]]); for (let q = 0; q < 4; q++) list_.set(body.joints[j * 4 + q], (list_.get(body.joints[j * 4 + q]) || 0) + body.weights[j * 4 + q] * m); [...list_].sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([b, w], q) => { e.joints[i * 4 + q] = b; e.weights[i * 4 + q] = w; }); } };

  const waist = hips.head[1] + .05 * k, foot = legs.length ? ankle : 0;
  // What hangs free is told how thick each leg under it is; motion.js hangs it on the hips and lets the legs push it (drape.js).
  const drape = legs.length ? { id: 'skirt', root: Math.max(0, names.indexOf('pelvis' + up)), waist, centre: [middle[0], middle[2]], legs: legs.map(l => { const bones = l.bones.slice(0, 3), on = share(new Set(l.bones)), thick = bones.map((b, j) => {
    const from = body.bones[b].head, along_ = unit(sub(body.bones[l.bones[Math.min(j + 1, l.bones.length - 1)]].head, body.bones[l.bones[Math.max(0, j - 1)]].head)), far = [];
    for (let i = 0; i < n; i++) { if (on[i] < .5) continue; const v = sub(at(i), from), a = dot(v, along_); if (Math.abs(a) < .03 * H) far.push(len(add(v, along_, -a))); }
    far.sort((a, b) => a - b); return far.length ? far[Math.floor(far.length * .97)] : .04 * H; }); return { bones, thick }; }) } : null;
  const hangs = e => { if (e && drape) { e.drape = drape; for (let i = 0; i < e.pos.length / 3; i++) { e.joints.set([drape.root, 0, 0, 0], i * 4); e.weights.set([1, 0, 0, 0], i * 4); } } };
  if (who && upright && cloth.skirt && legs.length) {
    const end = waist - (waist - foot) * cloth.skirt, levels = 12, sides = 48, rows = []; let was = null;
    for (let l = 0; l <= levels; l++) { const u = l / levels, y = waist + (end - waist) * u, r = round(y, sides, Math.max(.02 * H, (waist - end) / levels)); const out = r.map((v, a) => Math.max(v + t * 1.25, was ? was[a] : 0) + (cloth.flare || .5) * .0065 * H * (u ? 1 : 0) * (1 + .5 * Math.sin(a / sides * TAU * 9) * u)); was = out;
      rows.push(out.map((v, a) => [middle[0] + Math.cos(a / sides * TAU) * v, y, middle[2] + Math.sin(a / sides * TAU) * v])); }
    const m = make(); m.loft(rows, (v, w) => weave(main, rows[Math.round(v * levels)][Math.round(w * sides) % sides]));
    hangs(piece('skirt', m, 'legs'));
    const edge = make(); edge.sweep([...rows[levels], rows[levels][0]], () => [.005 * H, .005 * H], () => trim, { sides: 6 }); hangs(piece('skirt_hem', edge, 'legs'));
  }
  if (who && upright) {
    const front = (y, x) => { let z = null; for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - y) < .018 * H && Math.abs(P[i * 3] - x) < .018 * H && solid(i)) z = Math.max(z ?? -9, P[i * 3 + 2]); return z; };
    const belt = (y, colour, name, wide) => { const r = round(y, 48, .02 * H), pts = r.map((v, a) => [middle[0] + Math.cos(a / 48 * TAU) * (v + t * 1.5), y, middle[2] + Math.sin(a / 48 * TAU) * (v + t * 1.5)]); const m = make(); m.sweep([...pts, pts[0]], () => [wide, .006 * H], () => colour, { sides: 10, up: [0, 1, 0] }); const e = piece(name, m, 'body', { gloss: .35, mat: 0 }); if (e) bindTo(e, solid); };
    if (cloth.belt) belt(waist + .012 * H, trim, 'belt', .013 * H); else if (cloth.legs && !cloth.plates) belt(hips.head[1] + .034 * k, shade(main, .25), 'belt', .008 * H); else if (cloth.plates) belt(hips.head[1] + .06 * k, shade(GREY, .7), 'belt', .014 * H);
    const chest = neck.head[1], buttons = make();
    for (let j = 0; j < (cloth.buttons || 0); j++) { const y = chest - .035 * H - (chest - .035 * H - waist) * j / cloth.buttons, z = front(y, middle[0]); if (z !== null) knob(buttons, [middle[0], y, z + t + .002 * H], .0065 * H, cloth.collar ? [.85, .6, .2] : shade(main, .35)); }
    const b = piece('buttons', buttons, 'body', { gloss: .7, mat: cloth.collar ? 2 : 0 }); if (b) bindTo(b, solid);
    if (cloth.apron) {
      const from = chest - .075 * H, to = Math.max(foot + .1 * H, waist - (waist - foot) * .5), wide = Math.abs((round(waist, 48, .02 * H)[0] || .08 * H)) * .9, rows = [], col = worn.trim || [.55, .5, .4]; const at = each(17, l => { const y = from + (to - from) * l / 16, half = y > waist ? wide * .55 : wide * (1 + .15 * smooth(0, 1, (waist - y) / (waist - to))); return { y, half, zs: each(13, i => front(y, middle[0] + (i / 6 - 1) * half)) }; }), first = at.map(q => q.zs.filter(z => z !== null)).find(q => q.length);
      let held = first ? Math.max(...first) : middle[2] + wide;          // where nothing lies behind the first row it starts as far out as the next one that touches the body
      for (const { y, half, zs } of at) { const most = Math.max(...zs.filter(z => z !== null), held - .004 * H); held = most;
        rows.push(zs.map((z, i) => [middle[0] + (i / 6 - 1) * half, y, (z === null ? most : Math.max(z, most - .035 * H * Math.abs(i / 6 - 1))) + t * 1.8])); }
      const m = make(); m.loft(rows, (v, w) => weave(col, rows[Math.round(v * 16)][Math.round(w * 13) % 13]), { closed: false }); const e = piece('apron', m, 'body', { gloss: .05, mat: 0 }); if (e) { bindTo(e, solid); if (drape) e.drape = { ...drape, id: 'apron' }; }          // above the hips on the body, below them hanging
      const straps = make(); for (const s of [0, 12]) straps.sweep([rows[0][s], [rows[0][s][0] * .7, chest, rows[0][s][2] - .02 * H], [middle[0] + (s ? 1 : -1) * .025 * H, chest + .012 * H, neck.head[2]]], () => [.006 * H, .003 * H], () => shade(col, .7), { sides: 8 }); for (const l of [rows.findIndex(r => r[0][1] < waist)]) { const r = round(waist, 48, .02 * H), pts = r.map((v, a) => [middle[0] + Math.cos(a / 48 * TAU) * (v + t * 1.6), waist, middle[2] + Math.sin(a / 48 * TAU) * (v + t * 1.6)]); if (l >= 0) straps.sweep([...pts, pts[0]], () => [.008 * H, .003 * H], () => shade(col, .7), { sides: 8, up: [0, 1, 0] }); }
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
  return { list, under };
}
const knob = (m, p, r, c) => m.solid(each(7, i => { const a = i / 6 * Math.PI; return each(10, j => { const q = j / 10 * TAU, w = Math.max(.0001, r * Math.sin(a)); return [p[0] + Math.cos(q) * w, p[1] + Math.sin(q) * w, p[2] - r * .6 * Math.cos(a)]; }); }), () => c);
// The light falls on cloth by the way the skin under it faces, rounded off: a fold of the body is not a crease in the shirt.
function smoothed(e, shape) { const out = new Float32Array(e.normal.length); for (let i = 0; i < e.normal.length; i += 3) { const x = e.normal[i] + shape.normal[i], y = e.normal[i + 1] + shape.normal[i + 1], z = e.normal[i + 2] + shape.normal[i + 2], l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; } return out; }
