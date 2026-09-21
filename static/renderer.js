// Geometry only: no prompt parsing, species illustrations, or semantic decisions.
import { buildScale, constructFamily, dimension, resolveAnatomy } from './anatomy.js';
import { migrateGenome } from './genome.js';
import {addressForField, addressForRegion, regionFor, propertyValue} from './scopes.js';
const NS = "http://www.w3.org/2000/svg";
export const PALETTE = {
  deep_red: "#851e30",
  pale_gold: "#ead8a1",
  dark_brown: "#51332b",
  crimson: "#d92d45",
  ember: "#ef633d",
  orange: "#ff922e",
  gold: "#e9bb4f",
  yellow: "#ffe066",
  lime: "#a9e34b",
  emerald: "#2b9565",
  mint: "#8de8c2",
  teal: "#20b7a8",
  cyan: "#43dcff",
  ice_blue: "#c6efff",
  cobalt: "#3978f6",
  navy: "#172b65",
  violet: "#855ddd",
  magenta: "#de4ec2",
  pink: "#ff89c2",
  rose: "#d57891",
  white: "#efeee6",
  silver: "#b8c2d2",
  gray: "#7e899d",
  charcoal: "#353b4a",
  black: "#20242c",
  brown: "#79513c",
  tan: "#d6af7f",
  transparent: "#c9f1ff",
};
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const n = (v, f = 2) =>
  Number.isFinite(Number(v)) ? Math.max(0, Math.min(4, Number(v))) : f;
const count = (v) =>
  ({ none: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, many: 7 })[v] ?? 0;
const localSource = (g, target, fallback = null, extra = {}) =>
  propertyValue(g, {target, ...extra}, 'source_family', fallback);
const localMagnitude = (g, target, property, fallback = 2, extra = {}) =>
  n(propertyValue(g, {target, ...extra}, property, fallback));
const eyeFactor = (g, extra = {}) => {
  const scale = localMagnitude(g, 'eye', 'size', g.eye_scale ?? 2, extra);
  const source = localSource(g, 'eye', null, extra);
  return (.45 + scale * .30) * (source === 'strigiform' ? 1.12 : 1);
};
const neckSourceFactor = g => localSource(g, 'neck') === 'giraffid' ? 2.35 : 1;
const yes = (v) => v === true;
const has = (g, key) => Object.hasOwn(g, key);
const addressMatches = (fact, address) =>
  fact?.status === 'supported' && fact.target === address.target &&
  ['side','axis','index'].every(key => fact[key] == null || fact[key] === address[key]);
function hasAddressOverride(g, address, properties = null) {
  const allowed = properties ? new Set(properties) : null;
  if ((g.scoped_properties || []).some(fact =>
      addressMatches(fact, address) && (!allowed || allowed.has(fact.property)) &&
      (fact.side != null || fact.axis != null || fact.index != null))) return true;
  const target = address.target;
  for (const prefix of [address.side, address.axis]) {
    if (!prefix) continue;
    const key = `${prefix}_${target}_color`;
    if ((!allowed || allowed.has('color')) && g[key] != null && g[key] !== 'inherit') return true;
  }
  return false;
}
function needsFrontalCustomizationView(g) {
  for (const target of ['eye','ear','horn']) {
    if (hasAddressOverride(g,{target,side:'left'},['color','material','size','shape','source_family']) ||
        hasAddressOverride(g,{target,side:'right'},['color','material','size','shape','source_family'])) return true;
  }
  return false;
}
const part = (name, gene, svg) =>
  `<g class="forge-part" data-part="${name}" data-gene="${gene}" data-rule="geometry:${gene}" role="button" tabindex="0" aria-label="Inspect ${name}">${svg}</g>`;
const path = (d, fill, extra = "") =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color = "#090f1c", width = 1.5, opacity = 0.3) =>
  path(
    d,
    "none",
    `stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round"`,
  );
const ellipse = (x, y, rx, ry, fill, extra = "") =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const depthLayer = (svg) =>
  `<g class="depth-layer depth-layer--far" opacity=".82" transform="translate(-3 -3)" filter="url(#far-depth)">${svg}</g>`;
const rgb = (hex) => hex.match(/[a-f0-9]{2}/gi).map((x) => parseInt(x, 16));
function mix(a, b, t) {
  const x = rgb(a),
    y = rgb(b);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function color(g, key = "primary_color", fallback = "primary_color") {
  if(g.scoped_properties?.length) {
    const address=addressForField(key) || (key.endsWith('_color')?addressForRegion(key.slice(0,-6)):null);
    if(address && address.target!=='secondary') {
      const value=propertyValue(g,address,'color',g[fallback]||'gray');
      return /^#[0-9a-f]{6}$/i.test(value||'')?value:PALETTE[value]||PALETTE.gray;
    }
  }
  const sided = key.match(/^(left|right)_(leg|arm|hand|foot|eye|ear|wing|horn)_color$/);
  if (sided && (g[key] === "inherit" || !g[key])) {
    const [, side, partName] = sided;
    if (partName === "hand" && g[`${side}_arm_color`] && g[`${side}_arm_color`] !== "inherit")
      return color(g, `${side}_arm_color`);
    if (partName === "foot" && g[`${side}_leg_color`] && g[`${side}_leg_color`] !== "inherit")
      return color(g, `${side}_leg_color`);
    return color(g, `${partName}_color`, fallback);
  }
  if (key === "hand_color") fallback = g.arm_color && g.arm_color !== "inherit" ? "arm_color" : "primary_color";
  if (key === "foot_color") fallback = g.leg_color && g.leg_color !== "inherit" ? "leg_color" : "primary_color";
  if (["eye_color"].includes(key)) fallback = "secondary_color";
  if (["ear_color", "nose_color", "mouth_color"].includes(key)) fallback = g.face_color && g.face_color !== "inherit" ? "face_color" : "primary_color";
  if (["left_leg_color", "right_leg_color", "front_leg_color", "rear_leg_color"].includes(key)) fallback = g.leg_color && g.leg_color !== "inherit" ? "leg_color" : "primary_color";
  const v = g[key] === "inherit" || !g[key] ? g[fallback] : g[key];
  return /^#[0-9a-f]{6}$/i.test(v || "") ? v : PALETTE[v] || "#829999";
}
function sideMaterial(g, base, side, fallback = base) {
  if(g.scoped_properties?.length) return `${side}_${base}`;
  const key = `${side}_${base}_color`;
  return g[key] && g[key] !== "inherit" ? `${side}_${base}` : fallback;
}
const regions = [
  "primary",
  "leg", "left_leg", "right_leg", "front_leg", "rear_leg",
  "arm", "left_arm", "right_arm",
  "hand", "left_hand", "right_hand",
  "foot", "left_foot", "right_foot",
  "back", "belly", "face", "head", "muzzle", "neck",
  "ear", "left_ear", "right_ear",
  "nose", "mouth",
  "eye", "left_eye", "right_eye",
  "horn", "left_horn", "right_horn",
  "tusk", "claw",
  "wing", "left_wing", "right_wing",
  "tail", "hair", "clothing", "marking",
];
function fibers(wool = false) {
  return Array.from({ length: wool ? 32 : 65 }, (_, i) => {
    const x = (i * 37.73) % 80,
      y = (i * 53.17) % 80,
      r = 2.5 + (i % 5) * 0.65;
    return wool
      ? line(
          `M${x - r} ${y}c0 ${-r * 1.4} ${r * 2.3} ${-r * 1.6} ${r * 2.1} 0s${-r * 1.8} ${r * 1.3} ${-r * 0.9} 0`,
          i % 2 ? "#ffffff" : "#15202a",
          0.8,
          i % 2 ? 0.11 : 0.08,
        )
      : line(
          `M${x} ${y}q${(i % 3) - 1} 3 ${2 + (i % 3)} ${5 + (i % 5)}`,
          i % 3 ? "#ffffff" : "#030b12",
          0.55,
          i % 3 ? 0.08 : 0.19,
        );
  }).join("");
}
function surfaceFor(g, region) {
  if(g.scoped_properties?.length) return propertyValue(g,addressForRegion(region),'material',g.surface);
  const baseRegion = addressForRegion(region).target;
  if(g[`${region}_surface`] && g[`${region}_surface`] !== "inherit") return g[`${region}_surface`];
  if(g[`${baseRegion}_surface`] && g[`${baseRegion}_surface`] !== "inherit") return g[`${baseRegion}_surface`];
  if(baseRegion === "wing") return ({bat:"skin",feathered:"feathers",insect:"glass",crystal:"crystal",fin:"skin"})[g.wing_style] || g.surface;
  if(baseRegion === "tail") return ({feathered:"feathers",fluffy:"fur",armored:"scales"})[g.tail_style] || g.surface;
  return g.surface;
}
function defs(g) {
  const
    shine = g.finish === "gloss" ? 0.6 : g.finish === "matte" ? 0.1 : 0.28;
  const scopedRegions=g.scoped_properties?.length ? ['leg','arm','foot','hand'].flatMap(target=>Array.from({length:12},(_,index)=>regionFor({target,index,side:index%2?'left':'right',axis:g.body_plan==='quadruped'&&['leg','foot'].includes(target)?(index<2?'rear':'front'):null}))) : [];
  let out = [...regions,...scopedRegions]
    .map((region) => {
      const c = color(g, `${region}_color`),
        a =
          (surfaceFor(g, region) === "glass" || propertyValue(g,addressForRegion(region),'transparency',yes(g.translucent))) &&
          !["eye", "horn", "claw", "hair", "clothing"].includes(region);
      const finish=propertyValue(g,addressForRegion(region),'finish',g.finish);
      const gloss = finish==='matte'?.04:finish==='gloss'?.6:shine;
      return `<linearGradient id="mat-${region}" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="${mix(c, "#ffffff", gloss)}" stop-opacity="${a ? 0.7 : 1}"/><stop offset=".4" stop-color="${mix(c, '#92abc0', .045)}" stop-opacity="${a ? 0.42 : 1}"/><stop offset="1" stop-color="${mix(c, "#050e20", 0.38)}" stop-opacity="${a ? 0.65 : 1}"/></linearGradient>`;
    })
    .join("");
  const mark = color(g, "marking_color", "secondary_color");
  out += `<filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="far-depth" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope=".72"/><feFuncG type="linear" slope=".72"/><feFuncB type="linear" slope=".72"/></feComponentTransfer></filter>
    <pattern id="scales" width="15" height="12" patternUnits="userSpaceOnUse">${line("M0 0Q7.5 14 15 0", "#091324", 0.8, 0.3)}${line("M0 1Q7.5 13 15 1", "#fff", 0.5, 0.13)}</pattern>
    <pattern id="wool" width="80" height="80" patternUnits="userSpaceOnUse">${fibers(true)}</pattern>
    <pattern id="fur" width="80" height="80" patternUnits="userSpaceOnUse">${fibers()}</pattern>
    <pattern id="feathers" width="20" height="28" patternUnits="userSpaceOnUse">${line("M0 0Q0 24 10 27Q20 20 20 0M10 4V25", "#fff", 0.8, 0.22)}</pattern>
    <pattern id="spots" width="39" height="32" patternUnits="userSpaceOnUse">${ellipse(10, 10, 5, 3, mark)}${ellipse(31, 26, 3, 5, mark)}</pattern>
    <pattern id="stripes" width="37" height="80" patternUnits="userSpaceOnUse">${path("M0 0Q32 30 3 80L12 80Q43 30 10 0Z", mark)}</pattern>
    <pattern id="veins" width="100" height="90" patternUnits="userSpaceOnUse">${line("M0 0L33 24L41 49L88 90M33 24L68 10L100 17M41 49L12 66L0 90M62 69L87 54L100 60", mark, 1.6, 0.9)}</pattern>
    <pattern id="facets" width="180" height="200" patternUnits="userSpaceOnUse">${path("M0 0L140 40L70 190Z", "#fff", 'opacity=".13"')}${path("M140 40L180 200L70 190Z", "#fff", 'opacity=".05"')}</pattern>`;
  return `<defs>${out}</defs>`;
}
const mat = (region) => `url(#mat-${region})`;
function skin(g, d, region = "primary", id = "body") {
  const base = color(g, `${region}_color`),
    [red, green, blue] = rgb(base),
    dark = red * 0.2126 + green * 0.7152 + blue * 0.0722 < 72,
    outline = yes(g.translucent)
      ? base
      : dark
        ? mix(base, "#d7e4e8", 0.48)
        : "#101a27";
  let out = path(
    d,
    mat(region),
    `stroke="${outline}" stroke-opacity="${dark ? ".82" : ".52"}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"`,
  );
  const tex = {
    fur: "fur",
    wool: "wool",
    scales: "scales",
    chitin: "scales",
    feathers: "feathers",
  }[surfaceFor(g, region)];
  if (tex) out += path(d, `url(#${tex})`, 'pointer-events="none"');
  const placement = g.pattern_placement || "all";
  const baseRegion = addressForRegion(region).target;
  const patterned =
    placement === "all" ||
    (placement === "limbs" && ["arm", "leg", "hand", "foot"].includes(baseRegion)) ||
    placement === region || placement === baseRegion ||
    (region === "primary" && ["back", "belly"].includes(placement));
  if (patterned && ["spots", "stripes", "veins"].includes(g.pattern)) {
    const mask = region === "primary" && ["back", "belly"].includes(placement);
    if (mask)
      out += `<mask id="mask-${id}" maskContentUnits="objectBoundingBox"><rect x="0" y="${placement === "back" ? 0 : 0.5}" width="1" height=".5" fill="white"/></mask>`;
    out += path(
      d,
      `url(#${g.pattern})`,
      `opacity=".72" ${mask ? `mask="url(#mask-${id})"` : ""} ${g.pattern === "veins" ? 'filter="url(#glow)"' : ""} pointer-events="none"`,
    );
  }
  if (["crystal", "glass"].includes(surfaceFor(g, region)))
    out += path(d, "url(#facets)", 'pointer-events="none"');
  return g.scoped_properties?.length?`<g class="forge-part" data-part="${esc(region)}" data-gene="${esc(region)}_color" data-material-region="${esc(region)}" tabindex="0" role="button" aria-label="Inspect ${esc(region)} properties">${out}</g>`:out;
}
// Tapered muscle around a skeletal axis; every body plan shares this primitive.
function segment(a, b, r1, r2, fill) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy) || 1,
    nx = -dy / len,
    ny = dx / len;
  const p = (t, r) => `${a[0] + dx * t + nx * r},${a[1] + dy * t + ny * r}`;
  return path(
    `M${p(0, r1)}C${p(0.28, r1 * 1.06)} ${p(0.72, r2 * 1.2)} ${p(1, r2)}Q${p(1 + (r2 / len) * 0.65, 0)} ${p(1, -r2)}C${p(0.72, -r2 * 1.2)} ${p(0.28, -r1 * 1.06)} ${p(0, -r1)}Q${p((-r1 / len) * 0.65, 0)} ${p(0, r1)}Z`,
    fill,
  );
}
// One continuous tapered outline avoids visible seams where articulated bones meet.
function jointedOutline(points, radii) {
  const normals = points.slice(0, -1).map((point, index) => {
    const next = points[index + 1],
      dx = next[0] - point[0],
      dy = next[1] - point[1],
      length = Math.hypot(dx, dy) || 1;
    return [-dy / length, dx / length];
  });
  const offset = (index, side) => {
    let normal = index === 0
      ? normals[0]
      : index === points.length - 1
        ? normals.at(-1)
        : [normals[index - 1][0] + normals[index][0], normals[index - 1][1] + normals[index][1]];
    const length = Math.hypot(normal[0], normal[1]) || 1;
    normal = [normal[0] / length, normal[1] / length];
    return [
      points[index][0] + normal[0] * radii[index] * side,
      points[index][1] + normal[1] * radii[index] * side,
    ];
  };
  const side = (direction) => points.map((_, index) => offset(index, direction)),
    outer = side(1),
    inner = side(-1),
    middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    trace = (edge) => edge.slice(1, -1).map((point, index) => {
      const next = edge[index + 2];
      return `Q${point[0]} ${point[1]} ${middle(point, next).join(" ")}`;
    }).join("");
  return `M${outer[0].join(" ")}L${middle(outer[0], outer[1]).join(" ")}${trace(outer)}L${outer.at(-1).join(" ")}Q${points.at(-1).join(" ")} ${inner.at(-1).join(" ")}L${middle(inner.at(-1), inner.at(-2)).join(" ")}${trace([...inner].reverse())}L${inner[0].join(" ")}Q${points[0].join(" ")} ${outer[0].join(" ")}Z`;
}
function tip(g, type, x, y, r, region, knuckle = false, materialRegion = null) {
  const fill = mat(materialRegion || (region === "arm" ? "hand" : region === "leg" ? "foot" : region)),
    claw = color(g, "claw_color");
  let out = "";
  if (type === "human" && region === "leg")
    return (
      path(
        `M${x - r * 0.48} ${y - r * 0.7}L${x + r * 0.47} ${y - r * 0.7}Q${x + r * 0.5} ${y + 1} ${x + r * 1.4} ${y + r * 0.4}Q${x + r * 1.5} ${y + r * 0.95} ${x - r * 0.64} ${y + r * 0.78}Z`,
        fill,
      ) + line(`M${x + r * 0.55} ${y + r * 0.5}l${r * 0.5} 1`)
    );
  if (type === "points")
    return path(
      `M${x - r},${y - 7}L${x + 5},${y + 17}L${x + r},${y - 8}Z`,
      fill,
    );
  if (type === "pads") {
    let pad = path(`M${x-r} ${y-r}L${x+r} ${y-r}Q${x+r*1.7} ${y+r*.7} ${x} ${y+r*.8}Q${x-r*1.7} ${y+r*.7} ${x-r} ${y-r}Z`, fill);
    for(let i=-1;i<=1;i++) pad += ellipse(x+i*r*.7,y+r*.55,r*.25,r*.16,color(g,"claw_color"));
    return pad;
  }
  if (type === "hooves")
    return (
      path(
        `M${x - r * 0.8},${y - 8}L${x + r * 0.7},${y - 8}L${x + r * 1.4},${y + 9}Q${x},${y + 15} ${x - r},${y + 9}Z`,
        mat("claw"),
      ) + line(`M${x + 3} ${y - 3}V${y + 11}`, "#05090e", 1.4, 0.7)
    );
  if (["human", "grasping"].includes(type)) {
    out = ellipse(x, y, r * 0.72, r, fill);
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * r * 0.4,
        l =
          r *
          (knuckle ? 0.45 : type === "grasping" ? 1.45 : 1.1) *
          (1 - Math.abs(i - 1.5) * 0.12);
      out += segment(
        [x + dx, y + 1],
        [x + dx + r * 0.09, y + l],
        r * 0.19,
        r * 0.13,
        fill,
      );
    }
    out += segment(
      [x - r * 0.45, y - r * 0.45],
      [x - r * 1.05, y + r * 0.5],
      r * 0.22,
      r * 0.14,
      fill,
    );
    return out;
  }
  out = ellipse(x + 3, y, r * 1.3, r * 0.65, fill);
  for (let i = 0; i < 3; i++)
    out +=
      type === "claws"
        ? path(
            `M${x + (i - 1) * r * 0.65},${y + 2}q0 13 7 12q-2 -10 1 -13Z`,
            claw,
          )
        : line(
            `M${x + (i - 1) * r * 0.6},${y + 1}v${r * 0.36}`,
            "#101525",
            0.8,
            0.35,
          );
  return out;
}
function limb(g, a, b, c, r, region, index, type, knuckle = false, materialRegion = region, side = null) {
  const address={target:region,index,side:side||(index%2?'left':'right'),axis:g.body_plan==='quadruped'&&region==='leg'?(index<2?'rear':'front'):null};
  if(g.scoped_properties?.length) {
    materialRegion=regionFor(address);
    const base=n(g[`${region}_length`]), scoped=n(propertyValue(g,address,'length',base));
    const ratio=(.55+scoped*.225)/(.55+base*.225);
    b=[a[0]+(b[0]-a[0])*ratio,a[1]+(b[1]-a[1])*ratio];
    c=[a[0]+(c[0]-a[0])*ratio,a[1]+(c[1]-a[1])*ratio];
  }
  if (g.limb_layout === "tentacles") {
    const dx=c[0]-a[0],dy=c[1]-a[1],length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
    const bend=length*.24*(index%2 ? -1 : 1);
    const point=(t,offset)=>`${a[0]+dx*t+nx*offset} ${a[1]+dy*t+ny*offset}`;
    const d = `M${point(0,-r)}C${point(.32,bend-r*.7)} ${point(.76,-bend*.45-r*.2)} ${point(1,0)}C${point(.76,-bend*.45+r*.2)} ${point(.32,bend+r*.7)} ${point(0,r)}Z`;
    return `<g data-joint-chain="${region}-${index}" data-material-region="${materialRegion}" data-root-x="${a[0]}" data-root-y="${a[1]}" data-attachment-gap="0">${skin(g, d, materialRegion, `${region}-${index}`)}</g>`;
  }
  if (g.limb_layout === "flippers") {
    const d = `M${a[0]-r} ${a[1]}Q${b[0]-r*3} ${b[1]} ${c[0]} ${c[1]}Q${b[0]+r*2} ${b[1]} ${a[0]+r} ${a[1]}Z`;
    return `<g data-joint-chain="${region}-${index}" data-material-region="${materialRegion}" data-root-x="${a[0]}" data-root-y="${a[1]}" data-attachment-gap="0">${skin(g, d, materialRegion, `${region}-${index}`)}</g>`;
  }
  const unguligrade = region === "leg" && g.stance === "unguligrade",
    hock = [c[0] - (c[0] - b[0]) * .46, c[1] - (c[1] - b[1]) * .36],
    fetlock = [c[0] + (c[0] - b[0]) * .12, c[1] - (c[1] - b[1]) * .09],
    points = unguligrade ? [a, b, hock, fetlock, c] : [a, b, c],
    radii = unguligrade ? [r, r * .68, r * .38, r * .22, r * .2] : [r, r * .68, r * .32],
    pants = region === "leg" && g.clothing === "tunic",
    flesh = skin(g, jointedOutline(points, radii), pants ? "clothing" : materialRegion, `${region}-${index}`),
    terminal = region === "arm" ? "hand" : "foot",
    terminalMaterial = g.scoped_properties?.length?regionFor({...address,target:terminal}):side ? `${side}_${terminal}` : terminal,
    terminalGene = side ? `${side}_${terminal}_color` : `${terminal}_color`;
  return `<g data-joint-chain="${region}-${index}"${unguligrade ? ' data-stance="unguligrade"' : ''} data-material-region="${materialRegion}" data-anatomical-side="${side || "unspecified"}" data-root-x="${a[0]}" data-root-y="${a[1]}" data-attachment-gap="0">${flesh}${line(`M${a[0] + r * 0.3} ${a[1] + 9}Q${b[0] + r * 0.5} ${b[1] - 15} ${b[0] + r * 0.4} ${b[1] - 5}`, "#ffffff", 0.9, 0.1)}${line(`M${b[0] - r * 0.36} ${b[1] + 2}q${r * 0.35} 4 ${r * 0.72} 0`, "#0a1120", 1, 0.22)}${part(terminal, terminalGene, tip(g, unguligrade ? "hooves" : type, c[0], c[1] + 3, region === "arm" ? 7 + n(g.hand_scale) * 2 : 9, region, knuckle, terminalMaterial))}</g>`;
}
function elbow(a, c, length, side) {
  // Two-bone inverse kinematics. Longer arms bend further at the same knuckle contact.
  const dx = c[0] - a[0],
    dy = c[1] - a[1],
    d = Math.hypot(dx, dy) || 1,
    half = Math.max(d * 0.51, length * 0.5);
  const bend = Math.sqrt(Math.max(0, half * half - d * d * 0.25));
  return [
    (a[0] + c[0]) / 2 + ((side * dy) / d) * bend,
    (a[1] + c[1]) / 2 - ((side * dx) / d) * bend,
  ];
}
function horns(g, x, y, s) {
  if (!yes(g.has_horns) || !has(g, "horn_style")) return "";
  let out = "";
  for (const k of [-1, 1]) {
    const anatomicalSide = k > 0 ? "left" : "right",
      hornAddress={target:'horn',side:anatomicalSide,index:k>0?1:0},
      style = propertyValue(g,hornAddress,'shape',g.horn_style),
      source = localSource(g,'horn',g.appendage_family || g.anatomy_family,{side:anatomicalSide,index:k>0?1:0}),
      z = 0.55 + n(propertyValue(g,hornAddress,'size',g.horn_scale)) * .28,
      hornRegion = sideMaterial(g, "horn", anatomicalSide, "horn"),
      X = x + k * s * 0.48,
      Y = y - s * 0.55;
    out += `<g data-anatomical-side="${anatomicalSide}" data-material-region="${hornRegion}" data-source-family="${esc(source)}" data-horn-style="${esc(style)}">`;
    if (style === "branching") {
      const end = [X + k * s * 1.35 * z, Y - s * 1.9 * z];
      out += segment([X, Y], end, 5 * z, 1, mat(hornRegion));
      for (let i = 1; i <= 3; i++) {
        const t = i / 4,
          b = [X + (end[0] - X) * t, Y + (end[1] - Y) * t];
        out += segment(
          b,
          [b[0] + k * s * 0.55 * z, b[1] - s * 0.5 * z],
          3 * z,
          0.4,
          mat(hornRegion),
        );
      }
    } else if (style === "spiral") {
      out += path(
        `M${X} ${Y}c${k * s * 1.25 * z} ${-s * 0.3 * z} ${k * s * 1.25 * z} ${s * 1.3 * z} ${k * s * 0.25 * z} ${s * 0.9 * z}q${-k * s * 0.4 * z} ${-s * 0.35 * z} ${k * s * 0.08 * z} ${-s * 0.4 * z}`,
        "none",
        `stroke="${color(g, `${anatomicalSide}_horn_color`, "horn_color")}" stroke-width="${10 * z}" stroke-linecap="round"`,
      );
    } else
      out += path(
        `M${X - k * 6 * z} ${Y + 6}Q${X + k * s * z} ${Y - s * 0.8 * z} ${X + k * s * (style === "straight" ? 0.45 : 0.95) * z} ${Y - s * 1.7 * z}Q${X + k * s * 0.48 * z} ${Y - s * 0.7 * z} ${X + k * 6 * z} ${Y + 6}Z`,
        mat(hornRegion),
      );
    out += `</g>`;
  }
  return part("horns", "horn_style", out);
}
function wings(g, x, y) {
  if (!yes(g.has_wings) || !has(g, "wing_style")) return "";
  const defaultWingSource=g.resolved_anatomy?.slots?.wings?.owner || g.appendage_family || g.anatomy_family;
  let out = "";
  for (let i = 0; i < (count(g.wing_count) || 2); i++) {
    const k = i % 2 ? 1 : -1,
      anatomicalSide = k > 0 ? "left" : "right",
      wingAddress={target:'wing',side:anatomicalSide,index:i},
      wingSource=localSource(g,'wing',defaultWingSource,{side:anatomicalSide,index:i}),
      requestedWingStyle=propertyValue(g,wingAddress,'shape',g.wing_style),
      wingStyle=wingSource==='avian'||wingSource==='strigiform'?'feathered':wingSource==='insect'?'insect':requestedWingStyle,
      z = .7 + n(propertyValue(g,wingAddress,'size',g.wing_scale))*.3,
      wingRegion = sideMaterial(g, "wing", anatomicalSide, "wing"),
      tier = Math.floor(i / 2),
      X = x + k * 22,
      Y = y + tier * 24,
      el = [X + k * 75 * z, Y - 90 * z],
      end = [X + k * 210 * z, Y - 145 * z];
    const d = wingStyle === "insect"
      ? `M${X} ${Y+25}C${X+k*240*z} ${Y-250*z} ${X+k*310*z} ${Y-90*z} ${X+k*150*z} ${Y+5}Q${X+k*80*z} ${Y+55} ${X} ${Y+25}Z`
      : wingStyle === "crystal"
      ? `M${X} ${Y+30}L${X+k*80*z} ${Y-180*z}L${X+k*110*z} ${Y-110*z}L${X+k*250*z} ${Y-200*z}L${X+k*170*z} ${Y+35*z}L${X+k*70*z} ${Y+10*z}Z`
      : wingStyle === "fin"
      ? `M${X} ${Y+30}Q${X+k*160*z} ${Y-160*z} ${X+k*230*z} ${Y-40*z}Q${X+k*150*z} ${Y+110*z} ${X} ${Y+30}Z`
      : `M${X} ${Y + 35}Q${el[0] - k * 10} ${el[1] - 20} ${end[0]} ${end[1]}Q${end[0] - k * 20} ${Y - 30} ${X + k * 125 * z} ${Y + 55}Q${X + k * 65 * z} ${Y + 7} ${X} ${Y + 35}Z`;
    let detail = skin(g, d, wingRegion, `wing-${i}`);
    if (wingStyle === "feathered")
      for (let j = 0; j < 13; j++) {
        const t = j / 12,
          root = [el[0] + (end[0] - el[0]) * t, el[1] + (end[1] - el[1]) * t];
        detail += segment(
          root,
          [root[0] + k * (30 + t * 35) * z, root[1] + (110 - t * 25) * z],
          8 * z,
          1.5,
          mat(wingRegion),
        );
      }
    else
      for (let j = 0; j < 5; j++)
        detail += line(
          `M${el}Q${X + k * (70 + j * 27) * z} ${Y - 20} ${X + k * (38 + j * 40) * z} ${Y + 35 - j * 24 * z}`,
          color(g, `${anatomicalSide}_wing_color`, "wing_color"),
          2.3,
          0.8,
        );
    detail +=
      segment([X, Y], el, 7, 4, mat(wingRegion)) +
      segment(el, end, 4, 1, mat(wingRegion));
    out += `<g data-wing-index="${i}" data-anatomical-side="${anatomicalSide}" data-material-region="${wingRegion}" data-source-family="${esc(wingSource)}" data-wing-style="${esc(wingStyle)}" opacity="${i % 2 ? 0.98 : 0.72}">${detail}</g>`;
  }
  return part("wings", "wing_style", out);
}
function tail(g, x, y) {
  if (!yes(g.has_tail) || !has(g, "tail_style")) return "";
  const tailSource = localSource(g, 'tail', g.resolved_anatomy?.slots?.tail?.owner || g.appendage_family || g.anatomy_family),
    tailStyle = tailSource === 'scorpion' ? 'scorpion' : tailSource === 'avian' || tailSource === 'strigiform' ? 'feathered' : tailSource === 'fish' ? 'fish' : g.tail_style;
  if(tailStyle === "scorpion") {
    const z=.72+n(g.tail_length)*.14,
      points=[[x,y],[x-34*z,y-28*z],[x-48*z,y-78*z],[x-25*z,y-126*z],[x+18*z,y-148*z],[x+52*z,y-125*z]];
    let chain="";
    for(let i=0;i<points.length-1;i++) chain+=segment(points[i],points[i+1],(12-i*1.4)*z,(10-i*1.35)*z,mat("tail"));
    const [sx,sy]=points.at(-1);
    chain+=path(`M${sx-8*z} ${sy+3*z}Q${sx+18*z} ${sy-10*z} ${sx+28*z} ${sy+8*z}Q${sx+10*z} ${sy+6*z} ${sx+2*z} ${sy+25*z}Z`,mat("claw"));
    return part("scorpion tail", "tail_style", `<g data-tail-style="scorpion" data-source-family="${esc(tailSource)}">${chain}</g>`);
  }
  if(tailSource==='avian' || tailSource==='strigiform' || (g.anatomy_family==='avian' && tailStyle==='feathered')) {
    const L=30+n(g.tail_length)*22;
    return part('tail feathers','tail_length',Array.from({length:7},(_,i)=>{
      const X=x-L-(i%3)*8,Y=y+12+(i-3)*6;
      return skin(g,`M${x+12} ${y-10+i*3}Q${x-L*.5} ${Y-16} ${X} ${Y}Q${X+5} ${Y+7} ${x+12} ${y+i*3}Z`,'tail',`tail-feather-${i}`);
    }).join(''));
  }
  const len =
      (tailStyle === "short" ? 25 : 95) +
      n(g.tail_length) * (tailStyle === "short" ? 7 : 34),
    thick = g.anatomy_family==='crocodilian' ? dimension(g,'depth','torso_width',32)*.8 : ["fluffy", "feathered"].includes(tailStyle) ? 37 : 12;
  const d = `M${x} ${y - thick}C${x - len * 0.35} ${y - 22} ${x - len * 0.62} ${y + 95} ${x - len} ${y - 32}C${x - len * 0.7} ${y + 128} ${x - len * 0.3} ${y + 45} ${x} ${y + thick}Z`;
  let out = skin(g, d, "tail", "tail");
  if (tailStyle === "feathered")
    for (let i=0;i<12;i++) {
      const t=(i+1)/13, X=x-len*t, Y=y+Math.sin(t*Math.PI)*28;
      out += segment([X,Y], [X-24,Y-35-(i%3)*9], 7, .6, mat("tail"));
    }
  if (g.tail_style === "armored")
    for (let i=0;i<11;i++) {
      const t=(i+1)/12, X=x-len*t, Y=y+Math.sin(t*Math.PI)*28;
      out += line(`M${X-6} ${Y-12}q9 12 0 24`, "#0e1825", 2, .65);
    }
  if (tailStyle === "fish")
    out += path(
      `M${x - len * 0.7} ${y + 20}L${x - len - 25} ${y - 55}Q${x - len} ${y + 10} ${x - len - 35} ${y + 85}Z`,
      mat("tail"),
    );
  return part("tail", "tail_length", out);
}
function neckAdornment(g, x, y, s, side = false) {
  const style = g.neck_adornment || (g.adaptation === "mane" ? "mane" : "none");
  if (style === "none") return "";
  const z = .68 + n(g.neck_adornment_scale) * .16,
    rear = side ? s * .38 : 0,
    w = s * z * (style === "frill" ? 1.48 : style === "mane" ? 1.18 : .96),
    h = s * z * (style === "frill" ? 1.28 : style === "mane" ? 1.35 : 1.05);
  let d;
  if (style === "mane") {
    d = `M${x-w+rear} ${y-h*.15}L${x-w*.78+rear} ${y-h*.72}L${x-w*.28+rear} ${y-h*.94}L${x+w*.2+rear} ${y-h*.82}L${x+w*.78+rear} ${y-h*.45}L${x+w+rear} ${y+h*.12}L${x+w*.7+rear} ${y+h*.76}L${x+w*.12+rear} ${y+h}L${x-w*.48+rear} ${y+h*.78}L${x-w*.88+rear} ${y+h*.35}Z`;
  } else if (style === "frill") {
    d = `M${x-s*.28+rear} ${y-h*.72}Q${x-w+rear} ${y-h*.92} ${x-w*.9+rear} ${y}Q${x-w+rear} ${y+h*.88} ${x-s*.2+rear} ${y+h*.72}Q${x+w*.72+rear} ${y+h*.5} ${x+w*.82+rear} ${y}Q${x+w*.7+rear} ${y-h*.48} ${x-s*.28+rear} ${y-h*.72}Z`;
  } else {
    d = `M${x-w+rear} ${y-h*.12}Q${x-w*.72+rear} ${y-h*.82} ${x+rear} ${y-h*.86}Q${x+w*.75+rear} ${y-h*.72} ${x+w+rear} ${y}Q${x+w*.65+rear} ${y+h*.78} ${x+rear} ${y+h*.86}Q${x-w*.72+rear} ${y+h*.7} ${x-w+rear} ${y-h*.12}Z`;
  }
  return part(`${style} neck adornment`, "neck_adornment", skin(g, d, style === "frill" ? "secondary" : "hair", `neck-adornment-${style}`));
}
function facialAdaptation(g, x, y, s) {
  if (g.adaptation !== "whiskers") return "";
  const ink = color(g, "hair_color") || "#3a3432";
  return part("sensory whiskers", "adaptation", line(
    `M${x+s*.18} ${y+s*.2}Q${x+s*.9} ${y+s*.08} ${x+s*1.38} ${y-s*.12}` +
    `M${x+s*.16} ${y+s*.28}Q${x+s*.92} ${y+s*.32} ${x+s*1.42} ${y+s*.22}` +
    `M${x+s*.12} ${y+s*.35}Q${x+s*.82} ${y+s*.58} ${x+s*1.3} ${y+s*.62}`,
    ink, 1.35, .78,
  ));
}
function head(g, x, y, s, side = false) {
  if (!has(g, "head_ratio")) return "";
  // A strict side profile can hide one of a bilateral pair. If the user has
  // customized a specific eye/ear/horn side, prefer a frontal presentation so
  // every requested supported slot is actually visible in the illustration.
  if (side && needsFrontalCustomizationView(g)) side = false;
  const headOwner = g.resolved_anatomy?.slots?.head?.owner || g.head_family || g.anatomy_family;
  const bodyOwner = g.resolved_anatomy?.slots?.torso?.owner || g.body_family || g.anatomy_family;
  const localNoseSource = localSource(g, 'nose', headOwner);
  if (["canine", "feline", "ungulate", "bear"].includes(headOwner)) {
    // Reusable mammalian head grammar.  The source family controls actual skull
    // and muzzle geometry; a hybrid head is shown frontally so bilateral user
    // overrides (eyes/ears) remain visible instead of being collapsed by a
    // side profile.
    const eyeSource = localSource(g, 'eye', headOwner),
      earSource = localSource(g, 'ear', headOwner),
      noseSource = localSource(g, 'nose', headOwner),
      frontal = !side || headOwner !== bodyOwner || eyeSource === 'strigiform';
    const cfg = {
      canine: {muzzle: .72, width: .58, skull: .9, ear: "pointed"},
      feline: {muzzle: .34, width: .72, skull: .94, ear: "pointed"},
      ungulate: {muzzle: .95, width: .48, skull: .82, ear: "pointed"},
      bear: {muzzle: .46, width: .78, skull: 1.03, ear: "round"},
    }[headOwner];
    const muzzleScale = Math.max(.2, cfg.muzzle + n(g.muzzle_length) * .06),
      muzzleWidth = s * cfg.width * (.82 + n(g.muzzle_width) * .08),
      earStyle = earSource === 'proboscidean' ? 'fan' : (g.ear_style && g.ear_style !== "none" ? g.ear_style : cfg.ear);
    let ears = "", eyes = "";
    if (yes(g.has_ears)) {
      for (const k of [-1, 1]) {
        const anatomicalSide = k > 0 ? "left" : "right",
          earAddress={target:'ear',side:anatomicalSide,index:k>0?1:0},
          localEarSource=localSource(g,'ear',earSource,{side:anatomicalSide,index:k>0?1:0}),
          localEarStyle=localEarSource==='proboscidean'?'fan':propertyValue(g,earAddress,'shape',earStyle),
          region = sideMaterial(g, "ear", anatomicalSide, "ear"),
          X = x + k * s * .58, Y = y - s * .48, z = .45 + n(propertyValue(g,earAddress,'size',g.ear_scale)) * .275;
        const ed = localEarStyle === "fan"
          ? `M${X} ${Y+s*.12*z}C${X+k*s*1.55*z} ${Y-s*.95*z} ${X+k*s*1.75*z} ${Y+s*1.25*z} ${X+k*s*.12*z} ${Y+s*.72*z}Q${X-k*s*.15*z} ${Y+s*.42*z} ${X} ${Y+s*.12*z}Z`
          : localEarStyle === "round"
          ? `M${X-k*s*.14*z} ${Y}C${X-k*s*.16*z} ${Y-s*.5*z} ${X+k*s*.48*z} ${Y-s*.5*z} ${X+k*s*.42*z} ${Y+s*.2*z}Q${X} ${Y+s*.3*z} ${X-k*s*.14*z} ${Y}Z`
          : `M${X-k*s*.12*z} ${Y+s*.12*z}L${X+k*s*.22*z} ${Y-s*.86*z}L${X+k*s*.48*z} ${Y+s*.18*z}Z`;
        ears += `<g data-anatomical-side="${anatomicalSide}" data-source-family="${esc(localEarSource)}">${skin(g, ed, region, `${headOwner}-ear-${anatomicalSide}`)}</g>`;
      }
    }
    let skull, muzzlePath, noseX, noseY, mouthPath;
    if (frontal) {
      skull = `M${x-s*.78} ${y-s*.12}C${x-s*.85} ${y-s*1.02*cfg.skull} ${x+s*.85} ${y-s*1.02*cfg.skull} ${x+s*.78} ${y-s*.12}Q${x+s*.65} ${y+s*.74} ${x} ${y+s*.82}Q${x-s*.65} ${y+s*.74} ${x-s*.78} ${y-s*.12}Z`;
      const mw = muzzleWidth, mh = s*(.32+muzzleScale*.18);
      muzzlePath = `M${x-mw} ${y+s*.12}Q${x} ${y-s*.02} ${x+mw} ${y+s*.12}L${x+mw*.75} ${y+mh}Q${x} ${y+mh+s*.18} ${x-mw*.75} ${y+mh}Z`;
      noseX=x; noseY=y+s*(.21+muzzleScale*.08);
      mouthPath=`M${x-mw*.48} ${y+s*(.43+muzzleScale*.08)}Q${x} ${y+s*(.5+muzzleScale*.08)} ${x+mw*.48} ${y+s*(.43+muzzleScale*.08)}`;
      if (yes(g.has_visible_eyes) && g.eye_count !== "none") {
        const amount = Math.max(2, Math.min(4, count(g.eye_count) || 2));
        for (let i=0;i<amount;i++) {
          const k = i%2 ? 1 : -1, anatomicalSide = k > 0 ? "left" : "right",
            X=x+k*s*.32, Y=y-s*.22+Math.floor(i/2)*s*.18, iris=color(g, `${anatomicalSide}_eye_color`, "eye_color"),
            ef=eyeFactor(g,{side:anatomicalSide,index:i}),
            localEyeSource=localSource(g,'eye',eyeSource,{side:anatomicalSide,index:i});
          eyes += `<g data-anatomical-side="${anatomicalSide}" data-source-family="${esc(localEyeSource)}">${ellipse(X,Y,s*.14*ef,s*.095*ef,mix(color(g,"face_color"),"#081018",.42))}${ellipse(X,Y,s*.072*ef,s*.072*ef,iris)}${ellipse(X+s*.012*ef,Y,s*.023*ef,s*.04*ef,"#091015")}</g>`;
        }
      }
    } else {
      const tipX=x+s*(1.0+muzzleScale);
      skull=`M${x-s*.72} ${y-s*.35}Q${x-s*.28} ${y-s*.92} ${x+s*.32} ${y-s*.5}L${tipX-s*.2} ${y-s*.08}Q${tipX} ${y+s*.15} ${tipX-s*.16} ${y+s*.33}L${x+s*.12} ${y+s*.5}Q${x-s*.55} ${y+s*.5} ${x-s*.72} ${y-s*.35}Z`;
      muzzlePath=""; noseX=tipX-s*.14; noseY=y+s*.02;
      mouthPath=`M${x+s*.06} ${y+s*.23}L${tipX-s*.12} ${y+s*.17}`;
      if (yes(g.has_visible_eyes) && g.eye_count !== "none") {
        const ef=eyeFactor(g,{side:'left',index:0});
        const localEyeSource=localSource(g,'eye',eyeSource,{side:'left',index:0});
        eyes = `<g data-anatomical-side="left" data-source-family="${esc(localEyeSource)}">${ellipse(x+s*.18,y-s*.31,s*.14*ef,s*.09*ef,mix(color(g,"face_color"),"#081018",.42))}${ellipse(x+s*.19,y-s*.31,s*.07*ef,s*.07*ef,color(g,"left_eye_color","eye_color"))}${ellipse(x+s*.21,y-s*.32,s*.022*ef,s*.038*ef,"#091015")}</g>`;
      }
    }
    const faceMarkup = skin(g, skull, "face", `${headOwner}-head`) +
      (muzzlePath ? part('muzzle','muzzle_length',skin(g, muzzlePath, "muzzle", `${headOwner}-muzzle`)) : "") +
      (noseSource === 'proboscidean'
        ? part("proboscis", "nose_source_family", `<g data-source-family="proboscidean">${skin(g, side
          ? `M${noseX-s*.11} ${noseY-s*.04}Q${noseX+s*.62} ${noseY+s*.18} ${noseX+s*.4} ${noseY+s*1.75}Q${noseX+s*.3} ${noseY+s*2.25} ${noseX+s*.82} ${noseY+s*1.9}Q${noseX+s*.24} ${noseY+s*2.72} ${noseX-s*.02} ${noseY+s*1.92}L${noseX-s*.11} ${noseY-s*.04}Z`
          : `M${noseX-s*.13} ${noseY-s*.03}Q${noseX-s*.12} ${noseY+s*1.9} ${noseX+s*.02} ${noseY+s*2.15}Q${noseX+s*.46} ${noseY+s*2.45} ${noseX+s*.68} ${noseY+s*1.95}Q${noseX+s*.28} ${noseY+s*2.85} ${noseX-s*.12} ${noseY+s*2.25}Q${noseX-s*.32} ${noseY+s*1.65} ${noseX+s*.13} ${noseY-s*.03}Z`, "nose", "proboscis")}</g>`)
        : part("nose", "nose_color", ellipse(noseX,noseY,s*.13,s*.085,mat("nose")))) +
      part("mouth", "mouth_color", line(mouthPath,color(g,"mouth_color"),1.8,.82)) +
      (eyes ? part("eyes", "eye_color", eyes) : "");
    return neckAdornment(g,x,y,s,side) + part("head", "head_family", `<g data-head-owner="${headOwner}">${part("ears", "ear_style", ears)}${faceMarkup}${facialAdaptation(g,x,y,s)}</g>`) + horns(g,x,y,s);
  }
  if (headOwner === "crocodilian") {
    const projection = dimension(g, "muzzle", "muzzle_length", s * (1.65 + n(g.muzzle_length) * 0.18));
    let skull, mouthLine, nostrils = "", eyeMarkup = "", earMarkup = "";
    if (yes(g.has_ears)) {
      for (const k of [-1, 1]) {
        const anatomicalSide = k > 0 ? 'left' : 'right',
          earAddress={target:'ear',side:anatomicalSide,index:k>0?1:0},
          ez = .55 + n(propertyValue(g,earAddress,'size',g.ear_scale)) * .225,
          earRegion = g.scoped_properties?.length ? regionFor(earAddress) : sideMaterial(g,'ear',anatomicalSide,'ear');
        const X=x+k*s*.72, Y=y-s*.24;
        const ed = `M${X} ${Y}Q${X+k*s*.3*ez} ${Y-s*.5*ez} ${X+k*s*.48*ez} ${Y-s*.38*ez}Q${X+k*s*.38*ez} ${Y+s*.28*ez} ${X} ${Y+s*.24*ez}Z`;
        earMarkup += `<g data-anatomical-side="${anatomicalSide}">${skin(g, ed, earRegion, `croc-ear-${k}`)}</g>`;
      }
      earMarkup = part("ears", "ear_color", earMarkup);
    }
    if (side) {
      const tipX = x + Math.max(s * 1.45, projection);
      skull = `M${x-s*.72} ${y-s*.42}Q${x-s*.28} ${y-s*.92} ${x+s*.36} ${y-s*.55}L${tipX} ${y-s*.18}Q${tipX+s*.18} ${y+s*.08} ${tipX-s*.04} ${y+s*.32}L${x+s*.12} ${y+s*.48}Q${x-s*.55} ${y+s*.5} ${x-s*.72} ${y-s*.42}Z`;
      mouthLine = `M${x+s*.05} ${y+s*.2}L${tipX-s*.04} ${y+s*.13}`;
      nostrils = part("nose", "nose_color", ellipse(tipX-s*.16, y-s*.02, s*.08, s*.045, mat("nose")));
      if (yes(g.has_visible_eyes) && g.eye_count !== "none") {
        const amount = count(g.eye_count) || 2;
        for (let i=0;i<amount;i++) {
          const X=x+s*(.08+.2*(i%2)), Y=y-s*.42+Math.floor(i/2)*s*.16;
          eyeMarkup += ellipse(X,Y,s*.16,s*.12,mix(color(g,"face_color"),"#081018",.42)) +
            ellipse(X+s*.02,Y-s*.01,s*.075,s*.075,color(g,"eye_color","secondary_color")) +
            ellipse(X+s*.04,Y-s*.02,s*.025,s*.04,"#091015");
        }
        eyeMarkup = part("eyes", "eye_color", eyeMarkup);
      }
    } else {
      const w = s * (1.5 + n(g.muzzle_width) * .16);
      const h = s * .82;
      skull = `M${x-w} ${y-h*.42}Q${x-w*.76} ${y-h} ${x} ${y-h*.88}Q${x+w*.76} ${y-h} ${x+w} ${y-h*.42}L${x+w*.88} ${y+h*.48}Q${x} ${y+h*.72} ${x-w*.88} ${y+h*.48}Z`;
      mouthLine = `M${x-w*.78} ${y+h*.28}Q${x} ${y+h*.43} ${x+w*.78} ${y+h*.28}`;
      nostrils = part("nose", "nose_color",
        ellipse(x-w*.42, y-h*.2, s*.075, s*.045, mat("nose")) +
        ellipse(x+w*.42, y-h*.2, s*.075, s*.045, mat("nose")));
      if (yes(g.has_visible_eyes) && g.eye_count !== "none") {
        const amount = count(g.eye_count) || 2;
        for (let i=0;i<amount;i++) {
          const k = amount === 1 ? 0 : (i%2 ? 1 : -1), X = x + k*w*.48, Y = y-h*.56+Math.floor(i/2)*s*.18,
            anatomicalSide = k > 0 ? "left" : k < 0 ? "right" : null,
            iris = anatomicalSide ? color(g, `${anatomicalSide}_eye_color`, "eye_color") : color(g,"eye_color","secondary_color");
          eyeMarkup += `<g data-anatomical-side="${anatomicalSide || "center"}">` + ellipse(X,Y,s*.17,s*.12,mix(color(g,"face_color"),"#081018",.42)) +
            ellipse(X,Y,s*.078,s*.078,iris) +
            ellipse(X+s*.012,Y,s*.024,s*.045,"#091015") + `</g>`;
        }
        eyeMarkup = part("eyes", "eye_color", eyeMarkup);
      }
    }
    const out = `<g data-head-owner="crocodilian">${earMarkup}${skin(g, skull, "face", "crocodilian-head")}${nostrils}${part("mouth", "mouth_color", line(mouthLine, color(g,"mouth_color"), 2.1, .82))}${eyeMarkup}</g>`;
    return neckAdornment(g,x,y,s,side) + part("head", "head_family", out + facialAdaptation(g,x,y,s)) + horns(g, x, y, s);
  }
  const face = g.face_structure || "simple",
    human = face === "human",
    ape = face === "ape",
    muzzle = dimension(g, 'muzzle', 'muzzle_length', n(g.muzzle_length) * 0.15);
  if (ape) s *= 1.12 + n(g.brow) * 0.04;
  const jaw = human ? 0.47 : ape ? 0.85 : 0.7,
    top = human ? 1.02 : 0.85;
  const d =
    g.head_shape === "angular"
      ? `M${x - s * 0.78} ${y - s * 0.1}L${x - s * 0.32} ${y - s * 0.79}L${x + s * 0.51} ${y - s * 0.48}L${x + s * 1.05} ${y + s * 0.32}L${x + s * 0.3} ${y + s * 0.72}L${x - s * 0.6} ${y + s * 0.42}Z`
      : `M${x - s * 0.7} ${y - s * 0.1}C${x - s * 0.8} ${y - s * top} ${x + s * 0.55} ${y - s * (top + 0.15)} ${x + s * 0.72} ${y - s * 0.15}Q${x + s * (side ? 1 + muzzle : jaw)} ${y + s * 0.55} ${x + s * (side ? 0.3 : 0)} ${y + s * 0.86}Q${x - s * jaw} ${y + s * 0.72} ${x - s * 0.7} ${y - s * 0.1}Z`;
  let ears = "";
  if (yes(g.has_ears) && has(g, "ear_style"))
    for (const k of [-1, 1]) {
      const anatomicalSide = k > 0 ? "left" : "right",
        earAddress={target:'ear',side:anatomicalSide,index:k>0?1:0},
        earSource=localSource(g,'ear',headOwner,{side:anatomicalSide,index:k>0?1:0}),
        localEarStyle=earSource==='proboscidean'?'fan':propertyValue(g,earAddress,'shape',g.ear_style),
        ez = .55 + n(propertyValue(g,earAddress,'size',g.ear_scale)) * .225;
      const X = x + k * s * 0.68,
        Y = y - s * 0.25;
      const ed =
        localEarStyle === "fan"
          ? `M${X} ${Y-s*.25*ez}C${X+k*s*1.8*ez} ${Y-s*1.2*ez} ${X+k*s*2*ez} ${Y+s*1.45*ez} ${X} ${Y+s*.9*ez}Z`
          : localEarStyle === "round"
          ? `M${X} ${Y - s * 0.16*ez}C${X + k * s * 0.48*ez} ${Y - s * 0.33*ez} ${X + k * s * 0.42*ez} ${Y + s * 0.5*ez} ${X} ${Y + s * 0.37*ez}Z`
          : `M${X - k * s * 0.13*ez} ${Y}Q${X + k * s * 0.3*ez} ${Y - s * (localEarStyle === "floppy" ? -0.9 : 0.95)*ez} ${X + k * s * 0.39*ez} ${Y - s * (localEarStyle === "floppy" ? -0.75 : 1.05)*ez}L${X + k * s * 0.3*ez} ${Y + s * 0.28*ez}Z`;
      const earRegion = sideMaterial(g, "ear", anatomicalSide, "ear");
      ears +=
        `<g data-anatomical-side="${anatomicalSide}" data-source-family="${esc(earSource)}">${skin(g, ed, earRegion, `ear-${k}`)}` +
        line(
          `M${X + k * s * 0.08} ${Y}l${k * s * 0.17} ${s * 0.2}`,
          "#111",
          2,
          0.25,
        ) + `</g>`;
    }
  let out = neckAdornment(g,x,y,s,side) + part("ears", "ear_style", ears) + skin(g, d, "face", "head");
  if (g.head_shape === "trunk" && localNoseSource !== 'proboscidean')
    out += skin(g, `M${x+s*.48} ${y}Q${x+s*1.55} ${y+s*.4} ${x+s*1.05} ${y+s*2.4}Q${x+s*.9} ${y+s*3} ${x+s*1.8} ${y+s*2.3}Q${x+s*1.1} ${y+s*3.5} ${x+s*.65} ${y+s*2.6}L${x+s*.35} ${y+s*.3}Z`, "face", "trunk");
  if (localNoseSource === 'proboscidean') {
    const bx=x+s*.18, by=y+s*.08;
    out += part("proboscis", "nose_source_family", `<g data-source-family="proboscidean">${skin(g, side
      ? `M${bx-s*.09} ${by-s*.06}Q${bx+s*.72} ${by+s*.2} ${bx+s*.5} ${by+s*1.7}Q${bx+s*.36} ${by+s*2.3} ${bx+s*.92} ${by+s*1.92}Q${bx+s*.25} ${by+s*2.82} ${bx-s*.04} ${by+s*1.9}L${bx-s*.09} ${by-s*.06}Z`
      : `M${bx-s*.16} ${by-s*.08}Q${bx-s*.18} ${by+s*1.8} ${bx} ${by+s*2.15}Q${bx+s*.48} ${by+s*2.5} ${bx+s*.72} ${by+s*1.98}Q${bx+s*.26} ${by+s*2.95} ${bx-s*.12} ${by+s*2.3}Q${bx-s*.36} ${by+s*1.58} ${bx+s*.14} ${by-s*.08}Z`, "nose", "proboscis")}</g>`);
  }
  out += facialAdaptation(g,x,y,s);
  if (yes(g.has_tusks)) {
    const length=s*(.45+n(g.tusk_scale)*.3);
    let teeth="";
    for(const k of [-1,1]) teeth += path(`M${x+k*s*.37} ${y+s*.4}Q${x+k*s*.8} ${y+s*.5+length} ${x+k*s*1.25} ${y+s*.3+length*.45}Q${x+k*s*.65} ${y+s*.8+length*.3} ${x+k*s*.2} ${y+s*.4}Z`,mat("tusk"));
    out += part("tusks", "tusk_scale", teeth);
  }
  if (ape) {
    const fc = color(g, "face_color"),
      light = mix(fc, "#8e979b", 0.2);
    out += path(
      `M${x - s * 0.55} ${y - s * 0.3}Q${x} ${y - s * 0.55} ${x + s * 0.55} ${y - s * 0.3}L${x + s * 0.43} ${y + s * 0.13}Q${x + s * 0.85} ${y + s * 0.65} ${x} ${y + s * 0.8}Q${x - s * 0.8} ${y + s * 0.65} ${x - s * 0.4} ${y + s * 0.13}Z`,
      light,
    );
    out +=
      ellipse(x, y + s * 0.31, s * 0.37, s * 0.24, mix(light, "#20272a", 0.3)) +
      part("nose", "nose_color", ellipse(x - s * 0.14, y + s * 0.3, s * 0.12, s * 0.06, mat("nose")) +
      ellipse(x + s * 0.14, y + s * 0.3, s * 0.12, s * 0.06, mat("nose")));
    out += part("mouth", "mouth_color", line(
      `M${x - s * 0.27} ${y + s * 0.55}q${s * 0.25} ${s * 0.06} ${s * 0.53} 0`,
      color(g, "mouth_color"),
      2,
      0.7,
    ));
  }
  if (localNoseSource !== 'proboscidean' && side && !human && !ape && !["beaked", "trunk"].includes(g.head_shape)) {
    const X = x + s * 0.4,
      L = s * (0.4 + muzzle), mw = .65 + n(g.muzzle_width)*.18;
    out += skin(
      g,
      `M${X} ${y - s * 0.03*mw}L${X + L} ${y + s * 0.12*mw}Q${X + L + s * 0.08} ${y + s * 0.42*mw} ${X} ${y + s * 0.5*mw}Z`,
      "face",
      "muzzle",
    );
    out += part("nose", "nose_color", ellipse(X + L, y + s * 0.16, s * 0.13, s * 0.09, mat("nose"))) +
      part("mouth", "mouth_color", line(
        `M${X + s * 0.12} ${y + s * 0.36}l${L * 0.82} -2`,
        color(g, "mouth_color"),
        1.2,
        0.75,
      ));
  } else if (localNoseSource !== 'proboscidean' && (human || face === "muzzle"))
    out += part(
      "nose",
      "nose_color",
      path(
        `M${x - s * 0.1} ${y - s * 0.1}L${x - s * 0.15} ${y + s * 0.24}Q${x + s * 0.03} ${y + s * 0.31} ${x + s * 0.18} ${y + s * 0.2}`,
        color(g, "nose_color", "face_color"),
      ),
    );
  if (g.head_shape === "beaked" || face === "beak")
    out +=
      path(
        `M${x + s * 0.47} ${y}L${x + s * 1.65} ${y + s * 0.32}L${x + s * 0.46} ${y + s * 0.48}Z`,
        mat("claw"),
      ) + line(`M${x + s * 0.6} ${y + s * 0.3}h${s * 0.8}`);
  if (yes(g.has_visible_eyes) && g.eye_count !== "none") {
    const amount = count(g.eye_count) || 2;
    let eye = "";
    for (let i = 0; i < amount; i++) {
      const X =
          x +
          (amount === 1
            ? 0
            : side
              ? (i % 2 ? 0.48 : 0.02) * s
              : (i % 2 ? 1 : -1) * s * 0.29),
        Y = y - s * 0.11 + Math.floor(i / 2) * s * 0.2,
        rx = s * (human ? 0.105 : 0.12) * (side && i % 2 === 0 ? 0.65 : 1),
        ry = s * 0.053;
      const anatomicalSide = side ? (i % 2 ? "left" : "right") : (amount === 1 ? null : (i % 2 ? "left" : "right")),
        iris = anatomicalSide ? color(g, `${anatomicalSide}_eye_color`, "eye_color") : color(g, "eye_color", "secondary_color"),
        ef = eyeFactor(g,{side:anatomicalSide,index:i}),
        eyeSource=localSource(g,'eye',headOwner,{side:anatomicalSide,index:i});
      eye += `<g data-anatomical-side="${anatomicalSide || "center"}" data-source-family="${esc(eyeSource)}">` + ellipse(
        X,
        Y,
        rx * 1.45 * ef,
        ry * 2.4 * ef,
        mix(color(g, "face_color"), "#0b1420", 0.48),
      );
      eye +=
        ellipse(X, Y, rx*ef, ry*ef, "#b9b5a6") +
        ellipse(
          X + s * 0.02,
          Y,
          ry * 0.87 * ef,
          ry * 0.96 * ef,
          iris,
        ) +
        ellipse(X + s * 0.02, Y, ry * 0.4 * ef, ry * 0.75 * ef, "#091015") +
        ellipse(X + s * 0.005, Y - ry * 0.35 * ef, ry * 0.23 * ef, ry * 0.23 * ef, "#fff");
      eye += line(
        `M${X - rx * 1.25} ${Y - ry * (2 + n(g.brow) * 0.22)}q${rx} ${-s * 0.06} ${rx * 2.4} ${s * 0.015}`,
        "#111923",
        1 + n(g.brow) * 0.4,
        0.8,
      ) + `</g>`;
    }
    out += part("eyes", "eye_color", eye);
  }
  if (!side && !ape)
    out += part(
      "mouth",
      "mouth_color",
      part(
        "expression",
        "expression",
        line(
          `M${x - s * 0.2} ${y + s * 0.54}q${s * 0.2} ${g.expression === "sweet" ? s * 0.12 : s * 0.035} ${s * 0.4} 0`,
          color(g, "mouth_color"),
          1.2,
          0.75,
        ),
      ),
    );
  if (has(g, "hair_style") && g.hair_style !== "none") {
    const long = g.hair_style === "long";
    out += part(
      "scalp hair",
      "hair_color",
      path(
        `M${x - s * 0.76} ${y + s * (long ? 1.5 : 0.1)}Q${x - s * 0.98} ${y - s * 1.15} ${x} ${y - s * 1.06}Q${x + s * 0.91} ${y - s * 1.1} ${x + s * 0.8} ${y + s * (long ? 1.4 : 0.02)}L${x + s * 0.57} ${y - s * 0.62}Q${x} ${y - s * 0.38} ${x - s * 0.53} ${y - s * 0.64}Z`,
        mat("hair"),
      ),
    );
  }
  return part("head", "head_family", `<g data-head-owner="${headOwner}">${out}</g>`) + horns(g, x, y, s);
}
function upright(g) {
  const x = 500,
    knuckle = g.stance === "knuckle",
    bulk = n(g.bulk),
    H = dimension(g, 'torso', 'torso_length', (knuckle ? 100 : 125) + n(g.torso_length) * 22),
    W =
      dimension(g, 'shoulder', 'shoulder_width', 37 + n(g.shoulder_width) * 10) *
      buildScale(g) * (0.82 + n(g.torso_width) * 0.09) *
      (knuckle ? 1.12 : 1),
    hip = dimension(g, 'hip', 'hip_width', 27 + n(g.hip_width) * 6),
    T = 245,
    B = T + H;
  const leg = dimension(g, 'leg', 'leg_length', (knuckle ? 55 : 95) + n(g.leg_length) * 37),
    arm = dimension(g, 'arm', 'arm_length', 80 + n(g.arm_length) * 42),
    s = dimension(g, 'head', 'head_ratio', 26 + n(g.head_ratio) * 5),
    neck = dimension(g, 'neck', 'neck_length', 4 + n(g.neck_length) * 8) * neckSourceFactor(g);
  const hy = T - neck - s * 0.78 + (knuckle ? 18 : 0),
    waist = W * (0.56 + bulk * 0.05);
  const d = `M${x - W} ${T + 18}Q${x - W * 0.55} ${T - 9} ${x} ${T}Q${x + W * 0.55} ${T - 9} ${x + W} ${T + 18}C${x + W * 1.1} ${T + H * 0.35} ${x + waist} ${T + H * 0.65} ${x + hip} ${B}Q${x} ${B + 21} ${x - hip} ${B}C${x - waist} ${T + H * 0.65} ${x - W * 1.1} ${T + H * 0.35} ${x - W} ${T + 18}Z`;
  let out = tail(g, x - hip, B - 15) + wings(g, x, T + 30),
    legs = "",
    arms = "";
  for (let i = 0; i < count(g.leg_count); i++) {
    const k = i % 2 ? 1 : -1,
      spread = 1 + Math.floor(i / 2) * 0.6,
      a = [x + k * hip * 0.6, B - 6],
      b = [x + k * (hip * 0.75 + 12) * spread, B + leg * 0.49],
      c = [x + k * (hip * 0.8 + 15) * spread, B + leg * (knuckle ? 0.88 : 1)];
    // Anatomical left/right are from the creature's point of view. In this
    // frontal construction, the creature's left appears on the viewer's right.
    const anatomicalSide = k > 0 ? "left" : "right",
      material = sideMaterial(g, "leg", anatomicalSide, "leg");
    legs += limb(g, a, b, c, 14 + bulk * 3, "leg", i, g.feet, knuckle, material, anatomicalSide);
  }
  for (let i = 0; i < count(g.arm_count); i++) {
    const k = i % 2 ? 1 : -1,
      a = [x + k * (W - 6), T + 23 + Math.floor(i / 2) * 36],
      endY = knuckle ? B + leg * 0.88 : T + arm + 34;
    const wrist = [x + k * (W + arm * 0.3), endY],
      joint = knuckle
        ? elbow(a, wrist, arm, k)
        : [x + k * (W + arm * 0.21), a[1] + arm * 0.49];
    const anatomicalSide = k > 0 ? "left" : "right",
      material = sideMaterial(g, "arm", anatomicalSide, "arm");
    arms += limb(
      g,
      a,
      joint,
      wrist,
      11 + bulk * 3.5,
      "arm",
      i,
      g.hands,
      knuckle,
      material,
      anatomicalSide,
    );
  }
  if (legs) out += part("legs", "leg_length", legs);
  out += part(
    "torso",
    "body_plan",
    skin(g, d, "primary", "torso") +
      line(
        `M${x - W * 0.65} ${T + H * 0.28}Q${x - W * 0.3} ${T + H * 0.35} ${x} ${T + H * 0.26}Q${x + W * 0.3} ${T + H * 0.35} ${x + W * 0.65} ${T + H * 0.28}`,
      ) +
      line(`M${x} ${T + H * 0.34}V${B - 30}`, "#111b27", 1, 0.16),
  );
  if (g.back_color && g.back_color !== "inherit")
    out += part(
      "back mantle",
      "back_color",
      skin(
        g,
        `M${x - W} ${T + 18}Q${x} ${T - 12} ${x + W} ${T + 18}L${x + W * 0.83} ${T + H * 0.31}Q${x} ${T + H * 0.16} ${x - W * 0.83} ${T + H * 0.31}Z`,
        "back",
        "back",
      ),
    );
  if (g.belly_color && g.belly_color !== "inherit")
    out += part("belly", "belly_color", skin(g,
      `M${x-W*.46} ${T+H*.4}Q${x} ${T+H*.3} ${x+W*.46} ${T+H*.4}L${x+hip*.65} ${B-8}Q${x} ${B+3} ${x-hip*.65} ${B-8}Z`, "belly", "upright-belly"));
  if (arms) out += part("arms", "arm_length", arms);
  // Trapezius and deltoid connections join the upper skeleton, not detached tubes.
  out += part(
    "shoulders",
    "shoulder_width",
    segment(
      [x - 18, T + 7],
      [x - W + 6, T + 31],
      16,
      17 + bulk * 2,
      mat(g.back_color && g.back_color !== "inherit" ? "back" : "primary"),
    ) +
      segment(
        [x + 18, T + 7],
        [x + W - 6, T + 31],
        16,
        17 + bulk * 2,
        mat(g.back_color && g.back_color !== "inherit" ? "back" : "primary"),
      ),
  );
  if (g.clothing && g.clothing !== "none")
    out += part(
      "clothing",
      "clothing_color",
      path(
        `M${x - W} ${T + 18}L${x - 18} ${T + 5}Q${x} ${T + 28} ${x + 18} ${T + 5}L${x + W} ${T + 18}L${x + W * 0.78} ${T + 65}L${x + hip + 8} ${B + (g.clothing === "robe" ? leg * 0.85 : 30)}L${x - hip - 8} ${B + (g.clothing === "robe" ? leg * 0.85 : 30)}L${x - W * 0.78} ${T + 65}Z`,
        mat("clothing"),
      ) + line(`M${x - hip} ${B - 14}h${hip * 2}`, "#060c17", 4, 0.3),
    );
  if (has(g, "head_ratio"))
    out +=
      part(
        "neck",
        "neck_length",
        `<g data-source-family="${esc(localSource(g,'neck',g.body_family||g.anatomy_family))}">` + segment(
          [x, T + 19],
          [x, hy + s * 0.58],
          19 + bulk * 2,
          14 + bulk,
          mat("primary"),
        ) + `</g>`,
      ) + head(g, x, hy, s);
  return out;
}
function horizontal(g) {
  const x = 490,
    y = 370,
    plan = g.body_plan || "quadruped",
    avian = plan === "avian",
    arthro = g.limb_layout ? g.limb_layout === "jointed" : ["hexapod", "octopod"].includes(plan),
    aquatic = plan === "aquatic";
  const w =
      dimension(g, 'length', 'torso_length', 120 + n(g.torso_length) * 31) *
      (avian
        ? 0.65
        : g.body_shape === "long"
          ? 1.16
          : g.body_shape === "round"
            ? 0.86
            : 1),
    h = dimension(g, 'depth', 'torso_width', 40 + n(g.torso_width) * 10) * buildScale(g) * (g.body_shape === "round" ? 1.32 : 1),
    left = x - w,
    right = x + w;
  const tuck=dimension(g,'tuck','bulk',.25);
  const d = `M${left} ${y}C${left - 2} ${y - h * 0.9} ${x - w * 0.5} ${y - h * 1.2} ${x + w * 0.42} ${y - h * 0.9}Q${right + h * 0.3} ${y - h} ${right} ${y + h * 0.18}C${x + w * 0.73} ${y + h * 0.82} ${x + w * 0.25} ${y + h * (0.6-tuck*.6)} ${x - w * 0.15} ${y + h * (0.65-tuck*.65)}Q${left + 5} ${y + h} ${left} ${y}Z`;
  let out = tail(g, left + 12, y) + wings(g, x + w * 0.35, y - h * 0.7),
    back = "",
    promotedBack = "",
    front = "";
  const amount = count(g.leg_count),
    length = dimension(g, 'leg', 'leg_length', 52 + n(g.leg_length) * 27);
  for (let i = 0; i < amount; i++) {
    const near = i % 2 === 1,
      pair = Math.floor(i / 2),
      pairs = Math.ceil(amount / 2),
      t = pairs === 1 ? 0.65 : 0.18 + (pair / (pairs - 1)) * 0.65,
      axis = t >= .5 ? 'front' : 'rear',
      anatomicalSide = near ? "left" : "right",
      address={target:'leg',side:anatomicalSide,axis,index:i},
      baseLength=n(g.leg_length),
      scopedLength=n(propertyValue(g,address,'length',baseLength)),
      localLength=length*((.55+scopedLength*.225)/(.55+baseLength*.225)),
      root = left + w * 2 * t + (near ? 8 : -14),
      a = [root, y + 8],
      r = arthro ? 6 : 14 + n(g.bulk) * 2.5;
    let b, c;
    if (arthro) {
      const fan = (t - 0.5) * 2;
      b = [root + fan * 90, y - 5];
      c = [root + fan * 165, y + h + localLength * 0.65 + (near ? 12 : -5)];
    } else {
      b = [root + (t > 0.5 ? -13 : 24), y + h + localLength * 0.43];
      c = [root + (t > 0.5 ? 8 : -2), y + h + localLength + (near ? 8 : -8)];
    }
    const axialMaterial = axis === 'front' && g.front_leg_color && g.front_leg_color !== "inherit" ? "front_leg"
      : t < .5 && g.rear_leg_color && g.rear_leg_color !== "inherit" ? "rear_leg" : "leg",
      material = g.scoped_properties?.length ? regionFor(address) : sideMaterial(g, "leg", anatomicalSide, axialMaterial),
      promoted = !near && hasAddressOverride(g,address,['color','material','transparency','finish','length','size','shape','source_family']);
    let L;
    if (!arthro && g.stance === "digitigrade") {
      const hock = [c[0] - 12, c[1] - localLength * 0.23],
        footRegion = g.scoped_properties?.length ? regionFor({...address,target:'foot'}) : `${anatomicalSide}_foot`;
      L = `<g data-joint-chain="leg-${i}" data-material-region="${material}" data-anatomical-side="${anatomicalSide}" data-anatomical-axis="${axis}" data-slot-index="${i}"${promoted?' data-custom-visibility="promoted"':''} data-root-x="${a[0]}" data-root-y="${a[1]}" data-attachment-gap="0">${skin(g, jointedOutline([a, b, hock, c], [r, r * 0.65, r * 0.3, r * 0.24]), material, `leg-${i}`)}${tip(g, g.feet, c[0], c[1] + 3, 9, "leg", false, footRegion)}</g>`;
    } else {
      L = limb(g, a, b, c, r, "leg", i, g.feet, false, material, anatomicalSide);
      if (promoted) L = L.replace('<g data-joint-chain=', '<g data-custom-visibility="promoted" data-joint-chain=');
    }
    if (near) front += L;
    else if (promoted) promotedBack += L;
    else back += L;
  }
  out += part("far legs", "leg_length", depthLayer(back));
  out += part("torso", "body_plan", skin(g, d, "primary", "torso"));
  if (promotedBack)
    out += part("customized far legs", "scoped_properties", `<g class="customization-visibility-layer">${promotedBack}</g>`);
  if (!arthro && !aquatic)
    out += part(
      "haunch and ribcage",
      "hip_width",
      line(
        `M${left + w * 0.26} ${y - h * 0.64}Q${left + w * 0.69} ${y - h * 0.67} ${left + w * 0.64} ${y + h * 0.38}`,
        "#0b1a26",
        1.8,
        0.16,
      ) +
        line(
          `M${right - w * 0.22} ${y - h * 0.69}Q${right - w * 0.44} ${y - h * 0.16} ${right - w * 0.26} ${y + h * 0.31}`,
          "#edf6e8",
          1.5,
          0.12,
        ),
    );
  if (g.back_color && g.back_color !== "inherit")
    out += part(
      "back",
      "back_color",
      skin(
        g,
        `M${left + 10} ${y - 10}Q${left} ${y - h * 1.1} ${x + w * 0.42} ${y - h * 0.9}Q${right} ${y - h} ${right - 10} ${y - 5}Q${x} ${y - h * 0.6} ${left + 10} ${y - 10}Z`,
        "back",
        "back",
      ),
    );
  if (g.belly_color && g.belly_color !== "inherit")
    out += part(
      "underside",
      "belly_color",
      skin(
        g,
        `M${left + 30} ${y + 15}Q${x} ${y + h * 0.15} ${right - 20} ${y + 10}Q${right} ${y + h * 0.55} ${x - w * 0.15} ${y + h * 0.51}Q${left + 20} ${y + h * 0.7} ${left + 30} ${y + 15}Z`,
        "belly",
        "belly",
      ),
    );
  if (["two_lobed", "three_segmented", "armored", "ringed"].includes(g.segmentation)) {
    const segments = {two_lobed:2,three_segmented:3,armored:7,ringed:12}[g.segmentation];
    for(let i=1;i<segments;i++) {
      const X=left+w*2*i/segments;
      out += line(`M${X} ${y-h*.83}Q${X-20} ${y} ${X} ${y+h*.5}`, "#071120", g.segmentation === "armored" ? 5 : 2, .45);
    }
  }
  if (arthro && g.segmentation === "two_lobed")
    out += line(
      `M${x + w * 0.22} ${y - h * 0.95}Q${x + w * 0.04} ${y} ${x + w * 0.22} ${y + h * 0.51}`,
      "#071120",
      3,
      0.65,
    );
  out += part("near legs", "leg_length", front);
  for (let i = 0; i < count(g.arm_count); i++) {
    const anatomicalSide = i % 2 ? "left" : "right",
      material = sideMaterial(g, "arm", anatomicalSide, "arm");
    out += part(
      `arm ${i + 1}`,
      "arm_length",
      limb(
        g,
        [right - 25 - Math.floor(i/2)*26, y - 15],
        [right + 35 - Math.floor(i/2)*35, y + 25 + (i%2 ? 20 : -20)],
        [right + 50 - Math.floor(i/2)*45, y + 95 + (i%2 ? 25 : -25)],
        12,
        "arm",
        i,
        g.hands,
        false,
        material,
        anatomicalSide,
      ),
    );
  }
  if (aquatic || yes(g.has_fins))
    out += part(
      "fins",
      "has_fins",
      path(
        `M${x - 20} ${y - h * 0.8}Q${x + 20} ${y - h - 80} ${x + 80} ${y - h * 0.75}Z`,
        mat("wing"),
      ),
    );
  if (has(g, "head_ratio")) {
    const s = dimension(g, 'head', 'head_ratio', (18 + n(g.head_ratio) * 12) * (arthro ? 0.8 : 1)),
      neck = dimension(g, 'neck', 'neck_length', n(g.neck_length)*13) * neckSourceFactor(g),
      hx = right + 12 + neck,
      hy = y - h * 0.37 - neck;
    out +=
      part(
        "neck",
        "neck_length",
        `<g data-source-family="${esc(localSource(g,'neck',g.body_family||g.anatomy_family))}">` + segment(
          [right - 24, y + 8],
          [hx - 8, hy + 8],
          h * 0.58,
          20,
          mat("primary"),
        ) + `</g>`,
      ) + head(g, hx, hy, s, true);
  }
  if (["spines", "ice"].includes(g.adaptation)) {
    let spikes = "";
    for (let i = 0; i < 8; i++) {
      const X = left + 30 + i * w * 0.21,
        Y = y - h * 0.9;
      spikes += path(
        `M${X - 9} ${Y + 7}L${X - 2} ${Y - 20 - (i % 3) * 9}L${X + 10} ${Y + 5}Z`,
        mat("horn"),
      );
    }
    out += part("dorsal ridge", "adaptation", spikes);
  }
  return out;
}
function serpentine(g) {
  const len = 280 + n(g.torso_length) * 55 + (yes(g.has_tail) ? n(g.tail_length)*20 : 0),
    r = 16 + n(g.torso_width) * 5,
    x = 500 - len / 2,
    y = 410;
  const d = `M${x - 70} ${y + 40}C${x + 40} ${y - 120} ${x + len * 0.42} ${y + 120} ${x + len * 0.66} ${y - 50}Q${x + len * 0.8} ${y - 130} ${x + len} ${y - 60 - r}L${x + len} ${y - 60 + r}Q${x + len * 0.81} ${y - 92} ${x + len * 0.7} ${y - 24}C${x + len * 0.42} ${y + 180} ${x + 45} ${y - 77} ${x - 70} ${y + 40}Z`;
  let appendages=wings(g,x+len*.65,y-50);
  for(let i=0;i<count(g.arm_count);i++) {
    const X=x+len*.76-Math.floor(i/2)*28,Y=y-62;
    const side=i%2 ? 1 : -1,reach=40+n(g.arm_length)*22;
    appendages+=part(`serpentine arm ${i+1}`,"arm_length",limb(g,[X,Y],[X+side*reach*.5,Y+reach*.4],[X+side*reach,Y+reach],8,"arm",i,g.hands));
  }
  return (
    appendages +
    part("serpentine body", "body_plan", skin(g, d, "primary", "serpent")) +
    head(g, x + len + 8, y - 60, 25 + n(g.head_ratio) * 5, true)
  );
}
function radial(g, mantle = false) {
  const x = 500, y = 350, radius = 42 + n(g.torso_width)*13;
  let limbs = "";
  const totals = count(g.arm_count) + count(g.leg_count);
  let ordinal = 0;
  for (const region of ["arm", "leg"]) {
    const amount = count(g[`${region}_count`]);
    for (let i = 0; i < amount; i++, ordinal++) {
      const angle = mantle ? Math.PI * (.1 + .8 * (ordinal+.5)/Math.max(1, totals)) : 2*Math.PI*ordinal/Math.max(1, totals);
      const length = 125 + n(g[`${region}_length`])*24;
      const a = [x + Math.cos(angle)*radius*.6, y + Math.sin(angle)*radius*.4];
      const b = [x + Math.cos(angle)*(radius+length*.55), y + Math.sin(angle)*(radius+length*.55)];
      const c = [x + Math.cos(angle)*(radius+length), y + Math.sin(angle)*(radius+length)];
      limbs += limb(g, a, b, c, 14 + n(g.bulk)*2, region, i, g[region === "arm" ? "hands" : "feet"]);
    }
  }
  const d = mantle
    ? `M${x-radius} ${y}C${x-radius*1.5} ${y-200} ${x+radius*1.5} ${y-200} ${x+radius} ${y}Q${x} ${y+radius} ${x-radius} ${y}Z`
    : `M${x-radius} ${y}C${x-radius} ${y-radius*1.3} ${x+radius} ${y-radius*1.3} ${x+radius} ${y}C${x+radius} ${y+radius*1.3} ${x-radius} ${y+radius*1.3} ${x-radius} ${y}Z`;
  return part("radial limbs", "limb_layout", limbs) + part("central body", "body_plan", skin(g, d)) + head(g, x, y-10, 20+n(g.head_ratio)*5);
}
function centauroid(g) {
  const lower = {...g, arm_count: "none", has_wings: false};
  delete lower.head_ratio;
  const upper = {...g, leg_count: "none", has_tail: false, clothing: "none"};
  const h = 125+n(g.torso_length)*22;
  const scale = .72, attachX = 490+(120+n(g.torso_length)*31)*.84;
  const tx = attachX-500*scale, ty = 350-(245+h)*scale;
  return horizontal(lower) + `<g data-composite="upper-torso" transform="translate(${tx} ${ty}) scale(${scale})">${upright(upper)}</g>`;
}
export function creatureSVG(g = {}, { label = "Generated creature", seed = 0, silhouette = false } = {}) {
  g = migrateGenome(g);
  if (!g.body_plan)
    return `<svg xmlns="${NS}" viewBox="0 0 1000 760" role="img" aria-label="Empty creature forge"></svg>`;
  g = {...g, resolved_anatomy: resolveAnatomy(g)};
  const body = g.body_plan === "centauroid" ? centauroid(g)
    : ["radial", "tentacular"].includes(g.body_plan) ? radial(g, g.body_plan === "tentacular" && g.symmetry !== "radial")
    : ["biped", "upright_multiarm"].includes(g.body_plan)
    ? upright(g)
    : g.body_plan === "serpentine"
      ? serpentine(g)
      : constructFamily(g, {skin,part,path,line,ellipse,mat,limb,segment,head,wings,horns,tail,depthLayer,count,n,color}) ?? horizontal(g);
  const silhouetteStyle = silhouette
    ? `<style>#ground-shadow{display:none}#specimen *{fill:#11161a!important;stroke:#11161a!important;filter:none!important}#specimen [fill="none"]{fill:none!important;stroke:#11161a!important}</style>`
    : "";
  return `<svg xmlns="${NS}" viewBox="0 0 1000 760" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label)}" data-family="${esc(g.archetype)}" data-plan="${esc(g.body_plan)}" data-rule="family:${esc(g.body_family || g.anatomy_family || 'generalized')}:v2" data-seed="${esc(seed)}" data-silhouette="${silhouette}">${silhouetteStyle}${defs(g)}<ellipse id="ground-shadow" cx="500" cy="690" rx="180" ry="13" fill="#03080c" opacity=".48"/><g id="specimen" class="creature creature--${esc(g.movement || "idle")}">${body}</g></svg>`;
}
export function fitCreature(svg, g = {}) {
  const specimen = svg?.querySelector("#specimen");
  if (!specimen) return;
  const b = specimen.getBBox();
  if (!b.width || !b.height) return;
  const finished = has(g, "movement"),
    pad = Math.max(45, Math.max(b.width, b.height) * 0.13);
  const x = finished ? b.x - pad : Math.min(160, b.x - 55),
    y = finished ? b.y - pad : Math.min(80, b.y - 55),
    right = finished ? b.x + b.width + pad : Math.max(840, b.x + b.width + 55),
    bottom = finished
      ? b.y + b.height + pad
      : Math.max(720, b.y + b.height + 55);
  svg.setAttribute("viewBox", `${x} ${y} ${right - x} ${bottom - y}`);
  svg.dataset.fitted = "true";
  const sh = svg.querySelector("#ground-shadow");
  sh?.setAttribute("cx", b.x + b.width / 2);
  sh?.setAttribute("cy", b.y + b.height + 17);
  sh?.setAttribute("rx", Math.min(240, b.width * 0.35));
}
const numbers = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
function interpolate(a, b) {
  if (/^#[0-9a-f]{6}$/i.test(a) && /^#[0-9a-f]{6}$/i.test(b))
    return (t) => mix(a, b, t);
  const A = a.match(numbers),
    B = b.match(numbers);
  if (
    !A ||
    !B ||
    A.length !== B.length ||
    a.replace(numbers, "#") !== b.replace(numbers, "#")
  )
    return null;
  return (t) => {
    let i = 0;
    return b.replace(numbers, () => {
      const k = i++;
      return (+A[k] + (+B[k] - +A[k]) * t).toFixed(3);
    });
  };
}
const TRACE_SHAPES = "path,ellipse,circle,rect,line,polyline,polygon";
function blueprintTrace(node, delay, duration) {
  const parent = node?.parentNode;
  if (!parent || !node.cloneNode) return;
  const trace = node.cloneNode(true);
  const all = [trace, ...trace.querySelectorAll("*")];
  for (const el of all) {
    el.removeAttribute?.("id");
    el.removeAttribute?.("data-part");
    el.removeAttribute?.("data-gene");
    el.removeAttribute?.("data-material-region");
    el.removeAttribute?.("tabindex");
    el.classList?.remove("forge-part", "selected-part", "decision-pulse");
  }
  trace.setAttribute("data-forge-transient", "true");
  trace.setAttribute("aria-hidden", "true");
  trace.style.pointerEvents = "none";
  trace.style.mixBlendMode = "screen";
  const shapes = [];
  if (trace.matches?.(TRACE_SHAPES)) shapes.push(trace);
  shapes.push(...trace.querySelectorAll(TRACE_SHAPES));
  for (const shape of shapes) {
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", "#78f7df");
    shape.setAttribute("stroke-opacity", ".82");
    shape.setAttribute("stroke-width", "1.25");
    shape.setAttribute("vector-effect", "non-scaling-stroke");
  }
  parent.insertBefore(trace, node.nextSibling);
  const life = trace.animate(
    [
      { opacity: 0, filter: "drop-shadow(0 0 0 rgba(120,247,223,0))" },
      { opacity: .82, offset: .22, filter: "drop-shadow(0 0 7px rgba(120,247,223,.95))" },
      { opacity: .48, offset: .7, filter: "drop-shadow(0 0 12px rgba(120,247,223,.48))" },
      { opacity: 0, filter: "drop-shadow(0 0 0 rgba(120,247,223,0))" },
    ],
    { duration, delay, easing: "cubic-bezier(.16,.82,.24,1)", fill: "both" },
  );
  for (const shape of shapes) {
    try {
      const length = shape.getTotalLength?.();
      if (!Number.isFinite(length) || length < 2) continue;
      shape.style.strokeDasharray = `${length}`;
      shape.style.strokeDashoffset = `${length}`;
      shape.animate(
        [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
        { duration: duration * .72, delay, easing: "cubic-bezier(.2,.72,.2,1)", fill: "both" },
      );
    } catch { /* Some SVG geometry does not expose a measurable path length. */ }
  }
  life.finished.catch(() => {}).finally(() => trace.remove());
}
function animateInsertedParts(root, animate, duration = 620) {
  if (!animate || !root?.querySelectorAll) return;
  const parts = [];
  if (root.matches?.(".forge-part")) parts.push(root);
  parts.push(...root.querySelectorAll(".forge-part"));
  const seen = new Set();
  parts.forEach((node, index) => {
    if (seen.has(node)) return;
    seen.add(node);
    const opacity = Number.parseFloat(getComputedStyle(node).opacity || "1"),
      finalOpacity = Number.isFinite(opacity) ? opacity : 1,
      delay = Math.min(index * 24, 190);
    node.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(.965)", filter: "brightness(1.8) saturate(.55) blur(.7px) drop-shadow(0 0 9px rgba(120,247,223,.58))" },
        { opacity: finalOpacity * .72, transform: "translateY(2px) scale(.988)", offset: .34, filter: "brightness(1.48) saturate(.76) blur(0) drop-shadow(0 0 14px rgba(120,247,223,.72))" },
        { opacity: finalOpacity, transform: "translateY(0) scale(1.008)", offset: .72, filter: "brightness(1.18) saturate(.95) drop-shadow(0 0 8px rgba(120,247,223,.34))" },
        { opacity: finalOpacity, transform: "translateY(0) scale(1)", filter: "brightness(1) saturate(1) drop-shadow(0 0 0 rgba(120,247,223,0))" },
      ],
      { duration, delay, easing: "cubic-bezier(.16,.82,.24,1)" },
    );
    blueprintTrace(node, delay, duration);
  });
}
function reconcile(old, next, tweens, animate, materializeDuration) {
  if (old.nodeType !== 1 || next.nodeType !== 1) return;
  for (const attr of [...old.attributes])
    if (!next.hasAttribute(attr.name)) old.removeAttribute(attr.name);
  for (const { name, value } of [...next.attributes]) {
    const previous = old.getAttribute(name);
    if (previous === value) continue;
    const tween =
      animate &&
      previous !== null &&
      [
        "d",
        "cx",
        "cy",
        "rx",
        "ry",
        "viewBox",
        "stop-color",
        "fill",
        "stroke",
        "stop-opacity",
      ].includes(name)
        ? interpolate(previous, value)
        : null;
    if (tween) tweens.push((t) => old.setAttribute(name, tween(t)));
    else old.setAttribute(name, value);
  }
  const oldChildren = [...old.children].filter(
      (child) => child.getAttribute?.("data-forge-transient") !== "true",
    ),
    claimed = new Set();
  for (const child of [...next.children]) {
    const key = child.getAttribute("data-part") || child.id;
    let match = oldChildren.find(
      (el) =>
        !claimed.has(el) &&
        el.tagName === child.tagName &&
        (key
          ? (el.getAttribute("data-part") || el.id) === key
          : !el.id && !el.hasAttribute("data-part")),
    );
    if (match) {
      claimed.add(match);
      reconcile(match, child, tweens, animate, materializeDuration);
      old.append(match);
    } else {
      match = child.cloneNode(true);
      old.append(match);
      // New anatomy often arrives as a containing group (#specimen, a limb
      // cluster, etc.). Animate the actual forge parts inside that subtree,
      // not only the top-level node, otherwise the first drawable snapshot
      // appears all at once.
      animateInsertedParts(match, animate, materializeDuration);
    }
  }
  for (const child of oldChildren) if (!claimed.has(child)) child.remove();
}
export function renderCreature(target, g, options = {}) {
  if (target._frame) cancelAnimationFrame(target._frame);
  const template = document.createElement("template");
  template.innerHTML = creatureSVG(g, options);
  const next = template.content.firstElementChild;
  let svg = target.querySelector("svg");
  const animate =
    options.animate !== false &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const autoFit = options.autoFit !== false;
  if (!svg || !g.body_plan) {
    target.replaceChildren(next);
    svg = next;
    // During live construction keep the canonical camera stable. Re-fitting
    // every partial genome makes the animal appear to zoom away as its bounds
    // grow. The completed creature is fitted once at the end instead.
    if (autoFit) fitCreature(svg, g);
    return svg;
  }
  next.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none";
  target.append(next);
  if (autoFit) fitCreature(next, g);
  next.remove();
  next.removeAttribute("style");
  const tweens = [],
    materializeDuration = options.materializeDuration || 620;
  reconcile(svg, next, tweens, animate, materializeDuration);
  const start = performance.now(),
    duration = options.duration || 360;
  if (!animate) {
    for (const tween of tweens) tween(1);
    return svg;
  }
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration),
      ease = 1 - (1 - t) ** 3;
    for (const tween of tweens) tween(ease);
    if (t < 1) target._frame = requestAnimationFrame(tick);
  };
  target._frame = requestAnimationFrame(tick);
  return svg;
}
export function genomeSignature(g) {
  return JSON.stringify(g, Object.keys(g).sort());
}
export function geometryLint(g, epsilon = 0.001) {
  const svg = creatureSVG(g, {silhouette:true});
  const amount = value => ({none:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12})[value] ?? 0;
  const matches = pattern => (svg.match(pattern)||[]).length;
  const gaps = [...svg.matchAll(/data-attachment-gap="([^"]+)"/g)].map(match=>Number(match[1]));
  const issues=[];
  if(/NaN|undefined|Infinity/.test(svg))issues.push('non-finite geometry');
  if(matches(/data-joint-chain="leg-/g)!==amount(g.leg_count))issues.push('leg count mismatch');
  if(matches(/data-joint-chain="arm-/g)!==amount(g.arm_count))issues.push('arm count mismatch');
  if(matches(/data-wing-index=/g)!==amount(g.wing_count))issues.push('wing count mismatch');
  if(gaps.length!==amount(g.leg_count)+amount(g.arm_count))issues.push('untracked attachment socket');
  if(gaps.some(gap=>!Number.isFinite(gap)||gap>epsilon))issues.push('attachment gap exceeds epsilon');
  if(!/data-rule="family:[^"]+:v2"/.test(svg))issues.push('missing family rule provenance');
  if([...svg.matchAll(/class="forge-part"[^>]+/g)].some(match=>!match[0].includes('data-rule=')))issues.push('missing part rule provenance');
  return issues;
}
