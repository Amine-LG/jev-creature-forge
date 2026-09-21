import assert from "node:assert/strict";
import { creatureSVG, genomeSignature, color, geometryLint } from "../static/renderer.js";
import contracts from '../static/anatomy-contract.json' with {type:'json'};
import {buildScale, dimension, resolveAnatomy} from '../static/anatomy.js';

const base = {
  temperament: "curious",
  size: 2,
  bulk: 2,
  body_shape: "compact",
  posture: "horizontal",
  body_plan: "quadruped",
  stance: "digitigrade",
  segmentation: "organic",
  symmetry: "bilateral",
  torso_length: 2,
  torso_width: 2,
  shoulder_width: 2,
  hip_width: 2,
  arm_length: 2,
  leg_length: 2,
  head_ratio: 2,
  leg_count: "four",
  arm_count: "none",
  neck_length: 2,
  has_wings: false,
  has_tail: true,
  has_horns: false,
  has_ears: true,
  has_fins: false,
  has_visible_eyes: true,
  head_shape: "round",
  wing_count: "two",
  wing_style: "bat",
  wing_scale: 2,
  tail_style: "short",
  tail_length: 2,
  horn_style: "curved",
  ear_style: "pointed",
  eye_count: "two",
  hands: "paws",
  feet: "paws",
  surface: "skin",
  primary_color: "gray",
  secondary_color: "white",
  pattern: "solid",
  translucent: false,
  movement: "prowl",
  expression: "alert",
  adaptation: "none",
  strangeness: 2,
};

const fixtures = [
  {
    ...base,
    archetype: "dragon",
    primary_color: "crimson",
    surface: "scales",
    head_shape: "angular",
    has_wings: true,
    wing_style: "bat",
    tail_style: "armored",
    feet: "claws",
  },
  {
    ...base,
    archetype: "ungulate",
    primary_color: "cobalt",
    surface: "wool",
    body_shape: "round",
    feet: "hooves",
  },
  {
    ...base,
    archetype: "bird",
    body_plan: "avian",
    size: 0,
    primary_color: "pink",
    surface: "feathers",
    leg_count: "two",
    has_wings: true,
    wing_count: "four",
    wing_style: "feathered",
    head_shape: "beaked",
  },
  {
    ...base,
    archetype: "beetle",
    body_plan: "hexapod",
    size: 4,
    bulk: 4,
    primary_color: "black",
    secondary_color: "gold",
    leg_count: "six",
    surface: "chitin",
    has_horns: true,
    horn_style: "pincers",
    has_ears: false,
  },
  {
    ...base,
    archetype: "elemental",
    body_shape: "long",
    primary_color: "transparent",
    secondary_color: "ice_blue",
    leg_count: "six",
    surface: "glass",
    translucent: true,
    adaptation: "ice",
  },
  {
    ...base,
    archetype: "monster",
    body_shape: "round",
    primary_color: "orange",
    eye_count: "one",
    size: 1,
    expression: "sweet",
  },
  {
    ...base,
    archetype: "canine",
    primary_color: "white",
    surface: "fur",
    has_horns: true,
    horn_style: "branching",
    tail_style: "feathered",
    tail_length: 4,
  },
  {
    ...base,
    archetype: "fish",
    body_plan: "aquatic",
    body_shape: "teardrop",
    leg_count: "none",
    has_fins: true,
    has_visible_eyes: false,
    eye_count: "none",
    tail_style: "fish",
    movement: "swim",
  },
];

assert.equal(
  creatureSVG({}).includes('data-part="body"'),
  false,
  "empty scene must contain no animal",
);
const svgs = fixtures.map((g) => creatureSVG(g));
assert.equal(
  new Set(svgs).size,
  fixtures.length,
  "all required concepts must render differently",
);
assert.equal(new Set(fixtures.map(genomeSignature)).size, fixtures.length);
assert.match(svgs[0], /data-part="wings"/);
assert.match(svgs[1], /url\(#wool\)/);
assert.equal((svgs[2].match(/data-wing-index=/g) || []).length, 4);
assert.match(svgs[3], /#e9bb4f/);
assert.match(svgs[4], /stop-opacity="0\.42"/);
assert.equal((svgs[5].match(/data-part="eyes"/g) || []).length, 1);
assert.match(svgs[6], /data-part="tail"/);
assert.doesNotMatch(svgs[7], /data-part="eyes"/);
const maneSmall=creatureSVG({...fixtures[0],head_family:'feline',body_family:'feline',anatomy_family:'feline',neck_adornment:'mane',neck_adornment_scale:1});
const maneLarge=creatureSVG({...fixtures[0],head_family:'feline',body_family:'feline',anatomy_family:'feline',neck_adornment:'mane',neck_adornment_scale:4});
assert.match(maneSmall,/data-part="mane neck adornment"/);
assert.notEqual(maneSmall,maneLarge,'neck adornment score changes reusable geometry');
assert.match(creatureSVG({...fixtures[0],adaptation:'whiskers'}),/data-part="sensory whiskers"/);
const hoofed = {...fixtures[0],anatomy_family:'ungulate',body_family:'ungulate',limb_family:'ungulate',stance:'unguligrade',feet:'hooves'};
assert.match(creatureSVG(hoofed),/data-stance="unguligrade"/);
assert.deepEqual(geometryLint(hoofed),[]);
assert.match(svgs[0], /data-gene="body_plan"/);
assert.doesNotMatch(
  creatureSVG({ archetype: "human" }),
  /id="specimen"/,
  "identity does not summon a default creature",
);
assert.doesNotMatch(
  creatureSVG({ archetype: "human", body_plan: "biped" }),
  /data-part="head"/,
  "head waits for its structural decision",
);
const regional = creatureSVG({
  ...fixtures[0],
  horn_color: "black",
  eye_color: "pale_gold",
  leg_color: "white",
});
assert.match(regional, /id="mat-leg"/);
assert.match(regional, /#ead8a1/);
assert.match(regional, /data-joint-chain="leg-3"/);
const zero = creatureSVG({
  ...fixtures[0],
  body_plan: "biped",
  leg_count: "none",
  arm_count: "none",
});
assert.doesNotMatch(
  zero,
  /data-joint-chain=/,
  "zero limbs must never fall back to two",
);
assert.equal(
  creatureSVG({ ...fixtures[0], archetype: "primate" }).replace(
    'data-family="primate"',
    'data-family="dragon"',
  ),
  svgs[0],
  "archetype name does not select a hardcoded illustration",
);
for (const svg of svgs)
  assert.doesNotMatch(svg, /NaN|undefined/, "all fixture geometry finite");
console.log(`renderer: ${fixtures.length} distinct required concepts passed`);
for (const [plan, legs, arms] of [["quadruped", "three", "five"], ["radial", "none", "five"], ["tentacular", "none", "eight"], ["centauroid", "four", "two"]]) {
  const svg = creatureSVG({...base, body_plan:plan, leg_count:legs, arm_count:arms, limb_layout: plan === "radial" || plan === "tentacular" ? "tentacles" : "muscular"});
  const counts={none:0,two:2,three:3,four:4,five:5,eight:8};
  assert.equal((svg.match(/data-joint-chain="leg-/g)||[]).length,counts[legs],`${plan} exact legs`);
  assert.equal((svg.match(/data-joint-chain="arm-/g)||[]).length,counts[arms],`${plan} exact arms`);
  assert.doesNotMatch(svg,/NaN|undefined/);
}
const scoped = creatureSVG({...base, has_wings:true, wing_style:"insect", wing_count:"four", wing_surface:"glass", surface:"fur", translucent:false});
const wingGradient=scoped.match(/<linearGradient id="mat-wing".*?<\/linearGradient>/)[0];
const bodyGradient=scoped.match(/<linearGradient id="mat-primary".*?<\/linearGradient>/)[0];
assert.match(wingGradient,/stop-opacity="0.42"/);
assert.doesNotMatch(bodyGradient,/stop-opacity="0.42"/);
assert.equal(color({primary_color:"brown",arm_color:"cobalt",hand_color:"inherit"},"hand_color"),"#3978f6");
assert.notEqual(color({primary_color:"brown",arm_color:"inherit",hand_color:"emerald"},"hand_color"),color({primary_color:"brown",arm_color:"inherit",hand_color:"emerald"},"arm_color"));
console.log('renderer: exact odd/composite/radial limb counts and regional material isolation passed');
const familyImages=[];
for(const [key,contract] of Object.entries(contracts.families)) {
  const g={...base,...contract.natural,anatomy_family:key,anatomy_mode:'natural'};
  if(!g.has_wings)g.wing_count='none';
  const svg=creatureSVG(g);
  assert.doesNotMatch(svg,/NaN|undefined/);
  familyImages.push(svg);
  const counts={none:0,two:2,four:4,six:6,eight:8};
  assert.equal((svg.match(/data-joint-chain="leg-/g)||[]).length,counts[g.leg_count],key);
  assert.equal((svg.match(/data-joint-chain="arm-/g)||[]).length,counts[g.arm_count],key);
  const eyeMarkup=[...svg.matchAll(/<g class="forge-part" data-part="eyes".*?<\/g>/gs)].map(match=>match[0]).join('');
  const visibleEyes=[...eyeMarkup.matchAll(/<ellipse[^>]+rx="([\d.]+)"[^>]+ry="([\d.]+)"[^>]+fill="([^"]+)"/g)];
  assert.ok(visibleEyes.length >= 2 && visibleEyes.every(match=>Number(match[1])>0 && Number(match[2])>0),`${key} visible eyes`);
  assert.ok(new Set(visibleEyes.map(match=>match[3])).size >= 2,`${key} contrasting eyes`);
  assert.deepEqual(geometryLint(g),[],key);
}
assert.equal(new Set(familyImages).size,familyImages.length);
assert.ok(dimension({anatomy_family:'ape',arm_length:2},'arm','arm_length',0)>dimension({anatomy_family:'humanoid',arm_length:2},'arm','arm_length',0));
const disc=creatureSVG({...base,anatomy_family:'avian',body_plan:'avian',cranial_detail:'facial_disc'});
assert.match(disc,/data-gene="cranial_detail"/);
const silhouette=creatureSVG(base,{seed:17,silhouette:true});
assert.match(silhouette,/data-seed="17" data-silhouette="true"/);
assert.match(silhouette,/#specimen \*\{fill:#11161a!important/);
console.log('renderer: shared family ranges, distinct grammars and exact family limb counts passed');

assert.ok(buildScale({...base,bulk:0}) < buildScale({...base,bulk:4}), 'thin and heavy builds map to distinct geometry scales');
assert.ok(
  dimension({...base,anatomy_family:'ungulate',neck_length:0},'neck','neck_length',0) <
  dimension({...base,anatomy_family:'ungulate',neck_length:4},'neck','neck_length',0),
  'short and long neck scores map monotonically to geometry',
);
const apeFace=creatureSVG({...base,body_plan:'biped',anatomy_family:'ape',body_family:'ape',head_family:'ape',limb_family:'ape',appendage_family:'ape',face_structure:'ape',arm_count:'two',leg_count:'two'});
assert.equal((apeFace.match(/data-part="nose"/g)||[]).length,1,'exclusive head contract renders one nose');
assert.equal((apeFace.match(/data-part="mouth"/g)||[]).length,1,'exclusive head contract renders one mouth');
assert.equal((apeFace.match(/data-part="mouth"/g)||[]).length,1,'exclusive head contract renders one mouth');
const owned=resolveAnatomy({...base,head_family:'ape',body_family:'ungulate'});
assert.equal(owned.slots.nose.owner,'ape');
assert.equal(owned.slots.torso.owner,'ungulate');
const routed=creatureSVG({...base,front_leg_color:'cobalt',rear_leg_color:'crimson'});
assert.equal((routed.match(/data-material-region="front_leg"/g)||[]).length,2);
assert.equal((routed.match(/data-material-region="rear_leg"/g)||[]).length,2);
const hybridGenome={...base,anatomy_family:'feline',head_family:'crocodilian',body_family:'feline',limb_family:'feline',appendage_family:'feline',anatomy_mode:'modified',leg_count:'five',has_ears:true,ear_color:'crimson',leg_color:'cobalt'};
const hybrid=creatureSVG(hybridGenome);
const hybridOwners=resolveAnatomy(hybridGenome).slots;
assert.equal(hybridOwners.head.owner,'crocodilian');
assert.equal(hybridOwners.torso.owner,'feline');
assert.equal(hybridOwners.limbs.owner,'feline');
assert.equal((hybrid.match(/data-joint-chain="leg-/g)||[]).length,5);
assert.ok(hybrid.indexOf('data-joint-chain="leg-4"') > hybrid.indexOf('data-part="spine and ribcage"'),'odd leg is in the visible near layer');
assert.match(hybrid,/data-part="ears"[\s\S]*?fill="url\(#mat-ear\)"/);
assert.equal(color(hybridGenome,'ear_color'),'#d92d45');
assert.equal(color(hybridGenome,'leg_color'),'#3978f6');
assert.notEqual(color(hybridGenome,'primary_color'),color(hybridGenome,'ear_color'));
assert.notEqual(color(hybridGenome,'primary_color'),color(hybridGenome,'leg_color'));
console.log('renderer: continuous morphology, exclusive face ownership and regional routing passed');

const humanCroc = creatureSVG({...base,
  archetype:'human', anatomy_family:'humanoid', anatomy_mode:'modified',
  head_family:'crocodilian', body_family:'humanoid', limb_family:'humanoid', appendage_family:'humanoid',
  body_plan:'biped', leg_count:'two', arm_count:'two', has_visible_eyes:true, eye_count:'two',
  has_ears:false, eye_color:'crimson', left_leg_color:'cobalt', right_leg_color:'yellow'
});
assert.match(humanCroc,/data-head-owner="crocodilian"/,'hybrid head source must visibly control head geometry');
assert.equal((humanCroc.match(/data-part="nose"/g)||[]).length,1,'crocodilian hybrid renders one exclusive nose group');
assert.equal((humanCroc.match(/data-part="mouth"/g)||[]).length,1,'crocodilian hybrid renders one exclusive mouth group');
assert.equal((humanCroc.match(/data-material-region="left_leg"/g)||[]).length,1,'anatomical left leg gets its own material region');
assert.equal((humanCroc.match(/data-material-region="right_leg"/g)||[]).length,1,'anatomical right leg gets its own material region');
assert.match(humanCroc,/id="mat-left_leg"/);
assert.match(humanCroc,/id="mat-right_leg"/);
assert.match(humanCroc,/#d92d45/,'explicit red eye color reaches rendered eye geometry');
console.log('renderer: crocodilian hybrid head and bilateral upright leg colors passed');

const scorpionWolf = creatureSVG({...base,
  archetype:'spider', anatomy_family:'arachnid', anatomy_mode:'modified',
  head_family:'canine', body_family:'arachnid', limb_family:'arachnid', appendage_family:'arachnid',
  body_plan:'octopod', limb_layout:'jointed', segmentation:'two_lobed', symmetry:'bilateral',
  leg_count:'eight', arm_count:'two', has_tail:true, tail_style:'scorpion', has_ears:true,
  has_visible_eyes:true, eye_count:'two', head_ratio:2, hands:'claws', feet:'points',
  face_color:'white', left_arm_color:'black', right_arm_color:'white',
  left_leg_color:'crimson', right_leg_color:'cobalt',
  left_eye_color:'emerald', right_eye_color:'yellow'
});
assert.match(scorpionWolf,/data-head-owner="canine"/,'regional canine source must render a canine-family head on arachnid body');
assert.equal((scorpionWolf.match(/data-material-region="left_leg"/g)||[]).length,4,'all four anatomical-left arachnid legs share left override');
assert.equal((scorpionWolf.match(/data-material-region="right_leg"/g)||[]).length,4,'all four anatomical-right arachnid legs share right override');
assert.equal((scorpionWolf.match(/data-material-region="left_arm"/g)||[]).length,1,'left pedipalp/arm is independently routed');
assert.equal((scorpionWolf.match(/data-material-region="right_arm"/g)||[]).length,1,'right pedipalp/arm is independently routed');
assert.match(scorpionWolf,/data-anatomical-side="left"[\s\S]*?#2b9565/,'left eye receives green/emerald iris');
assert.match(scorpionWolf,/data-anatomical-side="right"[\s\S]*?#ffe066/,'right eye receives yellow iris');
assert.equal((scorpionWolf.match(/data-part="nose"/g)||[]).length,1,'hybrid head owns one nose');
assert.equal((scorpionWolf.match(/data-part="mouth"/g)||[]).length,1,'hybrid head owns one mouth');
assert.match(scorpionWolf,/data-tail-style="scorpion"/,'scorpion tail style has dedicated arched stinger geometry');
assert.doesNotMatch(scorpionWolf,/NaN|undefined/);
console.log('renderer: arachnid hybrid head plus bilateral arms, legs and eyes passed');

const sourceFact=(target,value)=>({target,property:'source_family',value,side:null,axis:null,index:null,origin:'explicit',status:'supported',evidence:`${value} ${target}`});
const sourceComposite={...base,
  archetype:'canine', anatomy_family:'canine', body_family:'canine', head_family:'canine', limb_family:'canine', appendage_family:'canine',
  surface:'fur', eye_scale:3, ear_scale:4, eye_color:'crimson', has_tail:true, tail_style:'short', has_wings:true, wing_style:'bat', wing_count:'two', wing_scale:1,
  scoped_properties:[sourceFact('ear','proboscidean'),sourceFact('eye','strigiform'),sourceFact('neck','giraffid'),sourceFact('tail','scorpion')]
};
const sourced=creatureSVG(sourceComposite);
assert.match(sourced,/data-source-family="proboscidean"/,'elephant-like ear source stays on ears');
assert.match(sourced,/data-source-family="strigiform"/,'owl-like eye source stays on eyes');
assert.match(sourced,/data-source-family="giraffid"/,'giraffe-like neck source stays on neck');
assert.match(sourced,/data-tail-style="scorpion" data-source-family="scorpion"/,'scorpion tail source selects the dedicated tail primitive');
assert.match(sourced,/data-wing-index=/,'unrelated wings remain independently renderable');

const noseOnly=creatureSVG({...base,
  archetype:'canine',anatomy_family:'canine',body_family:'canine',head_family:'canine',limb_family:'canine',appendage_family:'canine',surface:'fur',
  scoped_properties:[sourceFact('nose','proboscidean')]
});
assert.equal((noseOnly.match(/data-part="proboscis"/g)||[]).length,1,'elephant nose creates exactly one local proboscis');
assert.equal((noseOnly.match(/data-source-family="proboscidean"/g)||[]).length,1,'nose source must not leak into ears or the whole head');
console.log('renderer: independent per-slot anatomy sources and eye scale passed');

const scopedFact=(target,property,value,extra={})=>({target,property,value,origin:'explicit',status:'supported',evidence:`fixture ${target}`,side:null,axis:null,index:null,...extra});
const visibleBilateral={...base,
  archetype:'canine',anatomy_family:'canine',body_family:'canine',head_family:'canine',limb_family:'canine',appendage_family:'canine',
  surface:'fur',primary_color:'white',secondary_color:'gray',stance:'digitigrade',body_plan:'quadruped',leg_count:'four',
  scoped_properties:[
    scopedFact('body','color','white'),
    scopedFact('leg','color','cobalt',{side:'right'}),
    scopedFact('eye','color','emerald',{side:'right'}),
    scopedFact('ear','color','yellow',{side:'right'}),
  ],
};
const visibleBilateralSvg=creatureSVG(visibleBilateral);
assert.match(visibleBilateralSvg,/data-custom-visibility="promoted"[^>]*data-joint-chain="leg-0"/,'a customized far/right rear leg is promoted to a visible layer');
assert.match(visibleBilateralSvg,/data-custom-visibility="promoted"[^>]*data-joint-chain="leg-2"/,'a customized far/right front leg is promoted to a visible layer');
assert.match(visibleBilateralSvg,/data-material-region="slot-leg-right-rear-0"/,'digitigrade rear-right leg uses its full anatomical address');
assert.match(visibleBilateralSvg,/data-material-region="slot-leg-right-front-2"/,'digitigrade front-right leg uses its full anatomical address');
assert.match(visibleBilateralSvg,/data-anatomical-side="right"[^>]*data-source-family="canine"/,'right-side head slots remain explicitly represented');
assert.match(visibleBilateralSvg,/#2b9565/,'right eye scoped color is present in visible eye geometry');
assert.match(visibleBilateralSvg,/data-anatomical-side="right"[\s\S]*?fill="url\(#mat-right_ear\)"/,'right ear scoped material is used by visible ear geometry');
const torsoPos=visibleBilateralSvg.indexOf('data-part="torso"');
const promotedPos=visibleBilateralSvg.indexOf('data-part="customized far legs"');
assert.ok(promotedPos>torsoPos,'customized far-side legs are rendered after the torso instead of being hidden behind it');

const oneLegOnly={...visibleBilateral,scoped_properties:[
  scopedFact('body','color','white'),
  scopedFact('leg','color','magenta',{side:'right',axis:'front'}),
]};
const oneLegSvg=creatureSVG(oneLegOnly);
assert.match(oneLegSvg,/data-material-region="slot-leg-right-front-2"/);
assert.doesNotMatch(oneLegSvg,/data-material-region="slot-leg-right-rear-0"[^>]*data-custom-visibility="promoted"/);
assert.equal((oneLegSvg.match(/data-custom-visibility="promoted"/g)||[]).length,1,'front-right customization promotes only one addressed leg');

const asymmetricSources={...visibleBilateral,scoped_properties:[
  scopedFact('ear','source_family','proboscidean',{side:'right'}),
  scopedFact('eye','source_family','strigiform',{side:'right'}),
  scopedFact('ear','size',4,{side:'right'}),
  scopedFact('eye','size',4,{side:'right'}),
]};
const asymmetricSourcesSvg=creatureSVG(asymmetricSources);
assert.match(asymmetricSourcesSvg,/data-anatomical-side="right" data-source-family="proboscidean"/,'one ear can borrow a source without changing its sibling');
assert.match(asymmetricSourcesSvg,/data-anatomical-side="right" data-source-family="strigiform"/,'one eye can borrow a source without changing its sibling');
assert.match(asymmetricSourcesSvg,/data-anatomical-side="left" data-source-family="canine"/,'unmodified sibling source remains canine');
console.log('renderer: explicit far-side visibility, fully addressed quadruped slots, and asymmetric local sources passed');
