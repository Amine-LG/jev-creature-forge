// The same family ranges guide Jev in Python and geometry here. No species assets.
import contract from './anatomy-contract.json' with { type: 'json' };
import {propertyValue,regionFor} from './scopes.js';
export function resolveAnatomy(g = {}) {
  const base = g.anatomy_family || 'generalized';
  const owner = field => g[field] || base;
  const slot=(field,target,extra={})=>{
    const entry={owner:owner(field),source_field:field,exclusive:true,...extra};
    const source=propertyValue(g,{target},'source_family',null);
    if(source)entry.source_override=source;
    return entry;
  };
  return {version:1, slots:{
    head:slot('head_family','head'),
    face:slot('head_family','face'),
    muzzle:slot('head_family','muzzle'),
    nose:slot('head_family','nose'),
    mouth:slot('head_family','mouth'),
    ears:slot('head_family','ear',{active:g.has_ears===true}),
    eyes:slot('head_family','eye',{active:g.has_visible_eyes===true}),
    neck:slot('body_family','neck'),
    torso:slot('body_family','body'),
    limbs:slot('limb_family','leg'),
    tail:slot('appendage_family','tail',{active:g.has_tail===true}),
    wings:slot('appendage_family','wing',{active:g.has_wings===true}),
    horns:slot('appendage_family','horn',{active:g.has_horns===true}),
  }};
}
export const family = g => contract.families[g.resolved_anatomy?.slots?.torso?.owner || g.body_family || g.anatomy_family] || contract.families.generalized;
export function dimension(g, name, gene, fallback) {
  const bounds = family(g).ranges[name];
  if (!bounds) return fallback;
  const value = Number.isFinite(Number(g[gene])) ? Math.max(0, Math.min(4, Number(g[gene]))) / 4 : .5;
  return bounds[0] + (bounds[1] - bounds[0]) * value;
}
export const buildScale = g => .72 + Math.max(0, Math.min(4, Number(g.bulk) || 0)) * .14;
const sourceFor=(g,target,fallback=null,extra={})=>propertyValue(g,{target,...extra},'source_family',fallback);
const neckFactor=g=>sourceFor(g,'neck')==='giraffid'?2.35:1;
const eyeFactor=(g,side=null)=>{
  const raw=propertyValue(g,{target:'eye',side},'size',g.eye_scale ?? 2);
  const value=Number.isFinite(Number(raw))?Math.max(0,Math.min(4,Number(raw))):2;
  return (.45+value*.30)*(sourceFor(g,'eye',null,{side})==='strigiform'?1.12:1);
};
const addressMatches=(fact,address)=>fact?.status==='supported'&&fact.target===address.target&&
  ['side','axis','index'].every(key=>fact[key]==null||fact[key]===address[key]);
const hasAddressOverride=(g,address,properties=null)=>{
  const allowed=properties?new Set(properties):null;
  if((g.scoped_properties||[]).some(f=>addressMatches(f,address)&&(!allowed||allowed.has(f.property))&&
      (f.side!=null||f.axis!=null||f.index!=null)))return true;
  for(const prefix of [address.side,address.axis]){
    if(!prefix)continue;
    const key=`${prefix}_${address.target}_color`;
    if((!allowed||allowed.has('color'))&&g[key]!=null&&g[key]!=='inherit')return true;
  }
  return false;
};
const headNeedsBilateralView=g=>['eye','ear','horn'].some(target=>
  hasAddressOverride(g,{target,side:'left'},['color','material','size','shape','source_family'])||
  hasAddressOverride(g,{target,side:'right'},['color','material','size','shape','source_family']));

// Construction grammars share skin, joint chains, appendages and material systems.
// They differ in topology, attachment sites, silhouette and articulation.
export function constructFamily(g, p) {
  const {skin, part, path, line, ellipse, mat, limb, segment, head, wings, horns, tail, depthLayer, count, n, color} = p;
  const dim = (name, gene, fallback) => dimension(g, name, gene, fallback);
  const kind = family(g).renderer;
  const x=490, y=370, w=dim('length','torso_length',160), h=dim('depth','torso_width',60)*buildScale(g);
  const materialFor=(target,{side=null,axis=null,index=null}={},fallback=target)=>{
    if(g.scoped_properties?.length)return regionFor({target,side,axis,index});
    if(side&&g[`${side}_${target}_color`]&&g[`${side}_${target}_color`]!=='inherit')return `${side}_${target}`;
    if(axis&&g[`${axis}_${target}_color`]&&g[`${axis}_${target}_color`]!=='inherit')return `${axis}_${target}`;
    return fallback;
  };
  const promoteFar=(address)=>hasAddressOverride(g,address,['color','material','transparency','finish','length','size','shape','source_family']);
  const eye=(X,Y,r=5,side=null)=>{
    const iris=side?color(g,`${side}_eye_color`,'eye_color'):color(g,'eye_color'), ef=eyeFactor(g,side);
    return part('eyes',side?`${side}_eye_color`:'eye_color',`<g data-anatomical-side="${side||'unspecified'}" data-source-family="${sourceFor(g,'eye',g.head_family||g.anatomy_family,{side})||''}">${ellipse(X,Y,r*1.5*ef,r*ef,'#131c22')}${ellipse(X+1,Y,r*.7*ef,r*.75*ef,iris)}${ellipse(X+2,Y-1,Math.max(1,ef),Math.max(1,ef),'white')}</g>`);
  };
  const coat=(d,id)=>{
    let svg=skin(g,d,'primary',id);
    if(['bird-torso','reptile-body','abdomen'].includes(id))for(const [region,Y] of [['back',0],['belly',.55]]) {
      if(!g[`${region}_color`] || g[`${region}_color`]==='inherit')continue;
      const mask=`region-${id}-${region}`;
      svg+=`<mask id="${mask}" maskContentUnits="objectBoundingBox"><rect x="0" y="${Y}" width="1" height=".45" fill="white"/></mask>`;
      svg+=part(region,`${region}_color`,`<g mask="url(#${mask})">${skin(g,d,region,`${id}-${region}`)}</g>`);
    }
    return svg;
  };
  const wrap = svg => {
    // Mutations add attachment chains without replacing the family's base anatomy.
    if(kind!=='arachnid') for(let i=0;i<count(g.arm_count);i++) {
      const side=i%2?'left':'right', material=materialFor('arm',{side,index:i},'arm'),
        a=[x+w*.55-Math.floor(i/2)*20,y], b=[a[0]+35,y+35+i%2*12], c=[a[0]+60,y+75+n(g.arm_length)*15];
      svg+=part(`additional arm ${i+1}`,'arm_count',limb(g,a,b,c,10,'arm',i,g.hands,false,material,side));
    }
    if(kind==='fish')for(let i=0;i<count(g.leg_count);i++) {
      const a=[x-w*.5+Math.floor(i/2)*w*.7,y+h*.3],b=[a[0]-15,y+h+35],c=[a[0]+i%2*20,y+h+60+n(g.leg_length)*20];
      const side=i%2?'left':'right',material=materialFor('leg',{side,index:i},'leg');
      svg+=part(`additional leg ${i+1}`,'leg_count',limb(g,a,b,c,10,'leg',i,g.feet,false,material,side));
    }
    return `<g data-construction="${kind}" data-rule="family:${kind}:v2">${svg}</g>`;
  };
  if(['canine','feline','ungulate','bear'].includes(kind)) {
    const left=x-w,right=x+w,L=dim('leg','leg_length',105), amount=count(g.leg_count);
    const profiles={
      canine:`M${left} ${y}C${left+10} ${y-h*.85} ${x-w*.35} ${y-h*1.15} ${right-h*.2} ${y-h*.92}Q${right+h*.35} ${y-h*.68} ${right} ${y+h*.28}Q${x+w*.35} ${y+h*.58} ${x} ${y+h*.15}Q${left+20} ${y+h*.78} ${left} ${y}Z`,
      feline:`M${left} ${y}Q${x-w*.48} ${y-h*1.05} ${x+w*.18} ${y-h*.78}Q${right+h*.2} ${y-h*.9} ${right} ${y+h*.18}Q${x+w*.2} ${y+h*.48} ${x-w*.05} ${y+h*.12}Q${left-5} ${y+h*.72} ${left} ${y}Z`,
      ungulate:`M${left} ${y}Q${left+30} ${y-h*1.05} ${x+w*.4} ${y-h*.9}Q${right+h*.2} ${y-h*.6} ${right} ${y+h*.32}Q${x} ${y+h*.82} ${left} ${y+h*.42}Z`,
      bear:`M${left} ${y}Q${left+20} ${y-h*1.05} ${x+w*.35} ${y-h*1.18}Q${right+h*.35} ${y-h*1.02} ${right} ${y+h*.28}Q${x+w*.25} ${y+h*.86} ${left+15} ${y+h*.72}Q${left-12} ${y+h*.35} ${left} ${y}Z`,
    };
    let far='',promotedFar='',near='';
    for(let i=0;i<amount;i++) {
      const visible=i%2===1 || (amount%2===1 && i===amount-1),pair=Math.floor(i/2),pairs=Math.ceil(amount/2),t=pairs===1?.65:.16+pair/(pairs-1)*.68;
      const side=visible?'left':'right',axis=t<.5?'rear':'front',address={target:'leg',side,axis,index:i},
        rawLength=propertyValue(g,address,'length',g.leg_length),base=Math.max(0,Math.min(4,Number(g.leg_length) || 0)),local=Math.max(0,Math.min(4,Number(rawLength) || 0)),
        localL=L*((.55+local*.225)/(.55+base*.225)), root=left+w*2*t+(visible?8:-10), a=[root,y+h*.25];
      const hind=t<.5, b=[root+(hind?-18:18),y+h+localL*.38], c=[root+(hind?10:-4),y+h+localL];
      const radius=kind==='bear'?18+n(g.bulk)*2:kind==='ungulate'?11:12+n(g.bulk)*1.6;
      const axialMaterial = t >= .5 && g.front_leg_color && g.front_leg_color !== 'inherit' ? 'front_leg'
        : t < .5 && g.rear_leg_color && g.rear_leg_color !== 'inherit' ? 'rear_leg' : 'leg',
        material=materialFor('leg',address,axialMaterial),promoted=!visible&&promoteFar(address);
      let chain=limb(g,a,b,c,radius,'leg',i,g.feet,kind==='bear',material,side);
      if(promoted)chain=chain.replace('<g data-joint-chain=', '<g data-custom-visibility="promoted" data-joint-chain=');
      if(visible)near+=chain;else if(promoted)promotedFar+=chain;else far+=chain;
    }
    let out=(kind==='bear'
      ? (g.has_tail?part('tail nub','has_tail',ellipse(left+4,y-h*.12,9,12,mat('tail'))):'')
      : tail(g,left+12,y-h*.05))+wings(g,x+w*.2,y-h*.7)+part('far legs','leg_count',depthLayer(far));
    out+=part(kind==='bear'?'humped barrel':'spine and ribcage','body_family',coat(profiles[kind],`${kind}-body`));
    if(promotedFar)out+=part('customized far legs','scoped_properties',`<g class="customization-visibility-layer">${promotedFar}</g>`);
    if(kind==='feline')out+=part('rear haunch','hip_width',ellipse(left+w*.38,y-h*.1,h*.65,h*.82,mat('primary')));
    if(kind==='canine')out+=part('chest keel','shoulder_width',ellipse(right-w*.28,y+h*.02,h*.52,h*.7,mat('primary')));
    out+=part('near legs','leg_count',near);
    if(g.head_ratio!==undefined) {
      const s=dim('head','head_ratio',40), neck=dim('neck','neck_length',kind==='bear'?8:35)*neckFactor(g);
      const hx=right+neck+(kind==='bear'?s*.25:0), hy=y-h*.48-neck*(kind==='ungulate'?.65:.35);
      out+=part('neck','neck_length',`<g data-source-family="${sourceFor(g,'neck',g.body_family||g.anatomy_family)||''}">`+segment([right-20,y-h*.2],[hx-s*.45,hy+s*.2],h*(kind==='bear'?.72:.5),s*.55,mat('neck'))+`</g>`)+head(g,hx,hy,s,true);
    }
    return wrap(out);
  }
  if(kind==='cetacean') {
    const left=x-w,right=x+w;
    let out=part('horizontal flukes','tail_style',skin(g,`M${left+15} ${y-4}Q${left-42} ${y-18} ${left-78} ${y-h*.72}Q${left-62} ${y-6} ${left-18} ${y+2}Q${left-62} ${y+10} ${left-78} ${y+h*.72}Q${left-42} ${y+18} ${left+15} ${y+4}Z`,'tail','flukes'));
    out+=part('streamlined body','body_family',coat(`M${left} ${y}Q${x-w*.2} ${y-h*1.25} ${right} ${y-h*.35}Q${right+30} ${y} ${right} ${y+h*.32}Q${x-w*.1} ${y+h*1.12} ${left} ${y}Z`,'cetacean-body'));
    if(g.has_fins)out+=part('pectoral flippers','has_fins',skin(g,`M${x+w*.2} ${y+5}Q${x+w*.05} ${y+h*.85} ${x-w*.35} ${y+h*1.05}Q${x-w*.1} ${y+h*.2} ${x+w*.2} ${y+5}Z M${x+w*.05} ${y-h*.2}Q${x-w*.25} ${y-h*.62} ${x-w*.5} ${y-h*.45}Q${x-w*.12} ${y-h*.05} ${x+w*.05} ${y-h*.2}Z`,'wing','flippers'));
    const headOwner=g.resolved_anatomy?.slots?.head?.owner||g.head_family||g.anatomy_family;
    if(headOwner===(g.body_family||g.anatomy_family))out+=part('blowhole','body_family',line(`M${right-w*.39} ${y-h*.55}q7 -3 14 0`,'#17252b',2,.75));
    if((headOwner!==(g.body_family||g.anatomy_family)||headNeedsBilateralView(g)) && g.head_ratio!==undefined) out+=head(g,right+25,y-h*.12,dim('head','head_ratio',38),false);
    else if(g.has_visible_eyes)out+=eye(right-w*.12,y-h*.22,5,'left');
    return wrap(out);
  }
  if(kind==='crustacean') {
    const shellW=w*.86,shellH=h*.72; let far='',promotedFar='',near='';
    for(let i=0;i<count(g.leg_count);i++) {
      const side=i%2?1:-1,pair=Math.floor(i/2),t=(pair+1)/(Math.ceil(count(g.leg_count)/2)+1);
      const a=[x-shellW*.65+shellW*1.3*t,y+side*shellH*.45], b=[a[0]+(t-.5)*70,y+side*(shellH+35)], c=[b[0]+(t-.5)*75,y+side*(shellH+95)];
      const anatomicalSide=side>0?'left':'right',axis=t>=.5?'front':'rear',address={target:'leg',side:anatomicalSide,axis,index:i},
        material=materialFor('leg',address,'leg'),promoted=side<0&&promoteFar(address);
      let chain=limb(g,a,b,c,7,'leg',i,g.feet,false,material,anatomicalSide);
      if(promoted)chain=chain.replace('<g data-joint-chain=', '<g data-custom-visibility="promoted" data-joint-chain=');
      if(side<0){if(promoted)promotedFar+=chain;else far+=chain;}else near+=chain;
    }
    let out=part('far walking legs','leg_count',depthLayer(far))+part('carapace','body_family',coat(`M${x-shellW} ${y}Q${x-shellW*.65} ${y-shellH} ${x} ${y-shellH*1.05}Q${x+shellW*.8} ${y-shellH*.8} ${x+shellW} ${y}Q${x+shellW*.7} ${y+shellH} ${x} ${y+shellH}Q${x-shellW*.7} ${y+shellH} ${x-shellW} ${y}Z`,'carapace'));
    if(promotedFar)out+=part('customized far walking legs','scoped_properties',`<g class="customization-visibility-layer">${promotedFar}</g>`);
    out+=part('near walking legs','leg_count',near);
    for(let i=0;i<count(g.arm_count);i++) {
      const side=i%2?1:-1,a=[x+shellW*.7,y+side*shellH*.35],b=[x+shellW+45,y+side*(shellH+20)],c=[x+shellW+95,y+side*(shellH+35)];
      const anatomicalSide=side>0?'left':'right',material=materialFor('arm',{side:anatomicalSide,index:i},'arm');
      out+=part(`pincer ${i+1}`,'arm_count',limb(g,a,b,c,11,'arm',i,'claws',false,material,anatomicalSide));
    }
    const headOwner=g.resolved_anatomy?.slots?.head?.owner||g.head_family||g.anatomy_family;
    if(headOwner!==(g.body_family||g.anatomy_family) && g.head_ratio!==undefined) out+=head(g,x+shellW+25,y,dim('head','head_ratio',30),false);
    else if(g.has_visible_eyes)out+=part('eye stalks','has_visible_eyes',line(`M${x+shellW*.48} ${y-15}l30 -22M${x+shellW*.48} ${y+15}l30 22`,'#151d20',5,.9)+eye(x+shellW*.48+30,y-37,4,'right')+eye(x+shellW*.48+30,y+37,4,'left'));
    return `<g data-construction="${kind}" data-rule="family:${kind}:v2">${out}</g>`;
  }
  if(kind==='dinosaur') {
    const left=x-w,right=x+w,L=dim('leg','leg_length',115),s=dim('head','head_ratio',35),neck=dim('neck','neck_length',45)*neckFactor(g);
    let out=part('counterbalancing tail','tail_length',skin(g,`M${left+25} ${y-h*.3}Q${left-90} ${y-h*.15} ${left-190} ${y+h*.3}Q${left-80} ${y+h*.18} ${left+30} ${y+h*.28}Z`,'tail','dinosaur-tail'));
    for(let i=0;i<count(g.leg_count);i++) {const k=i%2?1:-1,side=k>0?'left':'right',material=materialFor('leg',{side,index:i},'leg'),a=[x+k*22,y+h*.35],b=[x+k*45,y+h+L*.38],c=[x+k*18,y+h+L];out+=part(`leg ${i+1}`,'leg_count',limb(g,a,b,c,13,'leg',i,g.feet,false,material,side));}
    out+=part('horizontal trunk','body_family',coat(`M${left} ${y}Q${x-w*.45} ${y-h} ${right} ${y-h*.45}Q${right+10} ${y+h*.35} ${x} ${y+h*.72}Q${left} ${y+h*.55} ${left} ${y}Z`,'dinosaur-body'));
    const hx=right+neck,hy=y-h*.65-neck*.45;
    out+=part('s-curved neck','neck_length',segment([right-18,y-h*.15],[hx-s*.4,hy+s*.2],h*.48,s*.45,mat('neck')))+head(g,hx,hy,s,true);
    if(g.has_wings)for(let i=0;i<count(g.wing_count);i++) {
      const offset=i%2?10:-10,reach=70+n(g.wing_scale)*16;
      out+=part(`feathered forelimb ${i+1}`,'wing_scale',`<g data-wing-index="${i}" opacity="${i%2?1:.68}">${skin(g,`M${x+w*.22} ${y-h*.35+offset}Q${x+w*.05} ${y-h*.72+offset} ${x+w*.2-reach} ${y-h*.48+offset}Q${x+w*.02} ${y-h*.18+offset} ${x+w*.22} ${y-h*.35+offset}Z`,'wing',`dinosaur-wing-${i}`)}</g>`);
    }
    return wrap(out);
  }
  if(kind==='insect' || kind==='arachnid') {
    const spider=kind==='arachnid', thorax=x+35, radius=spider?h*.64:h*.5;
    let far='',promotedFar='',near='';
    for(let i=0;i<count(g.leg_count);i++) {
      const side=i%2?1:-1, pair=Math.floor(i/2), pairs=Math.ceil(count(g.leg_count)/2);
      const t=pairs>1?pair/(pairs-1):.5, fan=(t-.48)*2;
      const a=[thorax+(t-.5)*radius*1.3,y+side*radius*.38];
      const L=dim('leg','leg_length',120);
      const grasp=!spider && g.foreleg_style==='raptorial' && pair===pairs-1;
      const b=grasp?[a[0]+L*.62,y-L*.55]:spider?[a[0]+fan*L*.75,y+side*(radius+L*.45)]:[a[0]+fan*L*.55,y+radius+L*.42+(side<0?-12:8)];
      const c=grasp?[a[0]+L*.95,y-L*.05]:spider?[b[0]+fan*L*.48,y+side*(radius+L*.9)]:[b[0]+fan*L*.35,y+radius+L*.9+(side<0?-10:10)];
      const anatomicalSide=side>0?'left':'right',axis=t>=.5?'front':'rear',address={target:'leg',side:anatomicalSide,axis,index:i},material=materialFor('leg',address,'leg'),promoted=side<0&&promoteFar(address);
      let chain=limb(g,a,b,c,spider?7:grasp?9:5,'leg',i,g.feet,false,material,anatomicalSide);
      if(grasp)chain+=part('raptorial spines','foreleg_style',Array.from({length:5},(_,j)=>{
        const t=(j+1)/6,X=b[0]+(c[0]-b[0])*t,Y=b[1]+(c[1]-b[1])*t;
        return path(`M${X-3} ${Y}l-6 ${-side*9} 10 ${side*7}Z`,mat('claw'));
      }).join(''));
      if(promoted)chain=chain.replace('<g data-joint-chain=', '<g data-custom-visibility="promoted" data-joint-chain=');
      if(side<0){if(promoted)promotedFar+=chain;else far+=chain;}else near+=chain;
    }
    const abdomen=`M${x-w} ${y}C${x-w} ${y-h*1.25} ${x+15} ${y-h*1.15} ${thorax-radius*.65} ${y}C${x+15} ${y+h*1.15} ${x-w} ${y+h*1.25} ${x-w} ${y}Z`;
    const shell=(cx,cy,rx,ry,id)=>coat(`M${cx-rx} ${cy}a${rx} ${ry} 0 1 0 ${rx*2} 0a${rx} ${ry} 0 1 0 ${-rx*2} 0`,id);
    const folded=g.has_wings && g.wing_pose==='folded';
    let out=part('far legs','leg_count',depthLayer(far))+(folded?'':wings(g,x,y-radius))+part('abdomen','segmentation',coat(abdomen,'abdomen'));
    if(folded)for(let i=0;i<count(g.wing_count);i++)out+=part(`folded wing ${i+1}`,'wing_pose',`<g data-wing-index="${i}" opacity=".72">${skin(g,`M${thorax} ${y+(i%2?1:-1)*8}Q${x-w*.5} ${y+(i%2?1:-1)*h*.9} ${x-w*.95} ${y+(i%2?1:-1)*h*.2}Q${x-w*.2} ${y} ${thorax} ${y+(i%2?1:-1)*8}Z`,'wing',`insect-fold-${i}`)}</g>`);
    if(!spider)for(let j=1;j<5;j++)out+=line(`M${x-w+j*w*.19} ${y-h*.72}q-14 ${h*.7} 0 ${h*1.44}`,'#101820',1.5,.4);
    out+=part(spider?'cephalothorax':'thorax','anatomy_family',shell(thorax,y,radius,radius*.86,'thorax'));
    if(promotedFar)out+=part('customized far legs','scoped_properties',`<g class="customization-visibility-layer">${promotedFar}</g>`);
    out+=part('near legs','leg_count',near);
    // Separate grasping arms on an arachnid become pedipalps/pincers rather
    // than detached humanoid tubes.  Explicit left/right arm colors therefore
    // have a meaningful regional target on a scorpion-like body.
    if(spider) for(let i=0;i<count(g.arm_count);i++) {
      const side=i%2?1:-1, anatomicalSide=side>0?'left':'right', material=materialFor('arm',{side:anatomicalSide,index:i},'arm'),
        a=[thorax+radius*.55,y+side*radius*.24], b=[thorax+radius*1.15,y+side*(radius*.55+28)], c=[thorax+radius*1.65,y+side*(radius*.7+55)];
      out+=part(`pedipalp ${i+1}`,'arm_count',limb(g,a,b,c,9,'arm',i,g.hands&&g.hands!=='none'?g.hands:'claws',false,material,anatomicalSide));
    }
    if(g.head_ratio!==undefined) {
      const hx=thorax+radius+(spider?8:18), s=dim('head','head_ratio',25),
        headOwner=g.resolved_anatomy?.slots?.head?.owner||g.head_family||g.anatomy_family,
        hybridHead=headOwner!==(g.body_family||g.anatomy_family);
      if(hybridHead) out+=head(g,hx+s*.75,y,s*1.25,false);
      else {
        if(!spider)out+=part('head','head_ratio',shell(hx,y,s,s*.85,'insect-head'));
        if(g.has_visible_eyes)for(let i=0;i<count(g.eye_count);i++){const anatomicalSide=i%2?'left':'right';out+=eye(hx+s*.45-(Math.floor(i/2))*6,y+(i%2?1:-1)*s*.36,spider?3:6,anatomicalSide);}
        if(!spider)out+=part('antennae','anatomy_family',line(`M${hx+10} ${y-12}q40 -45 72 -30M${hx+10} ${y+12}q40 45 72 30`,'#9faeaf',2,.85));
        out+=part('mouthparts','head_shape',line(`M${hx+s*.7} ${y-6}q24 -10 20 7M${hx+s*.7} ${y+6}q24 10 20 -7`,'#8c999e',3,.8));
      }
    }
    return wrap(out+horns(g,thorax+radius,y,radius*.6)+tail(g,x-w,y));
  }
  if(kind==='fish') {
    const left=x-w,right=x+w;
    let out='';
    if(g.has_tail)out+=part('caudal fin','tail_length',skin(g,`M${left+18} ${y-12}Q${left-35} ${y-20} ${left-65-n(g.tail_length)*12} ${y-h*.9}Q${left-45} ${y} ${left-65-n(g.tail_length)*12} ${y+h*.9}Q${left-35} ${y+20} ${left+18} ${y+12}Z`,'tail','caudal'));
    if(g.has_fins)out+=part('median fins','has_fins',skin(g,`M${x-w*.5} ${y-h*.75}L${x+10} ${y-h*1.6}L${x+w*.45} ${y-h*.8}Z M${x-w*.5} ${y+h*.65}L${x-15} ${y+h*1.3}L${x+45} ${y+h*.8}Z`,'wing','median-fins'));
    out+=part('fusiform body','anatomy_family',coat(`M${left} ${y}Q${x-w*.2} ${y-h*1.7} ${right} ${y-h*.12}L${right-3} ${y+h*.1}Q${x-w*.1} ${y+h*1.55} ${left} ${y}Z`,'fish-body'));
    if(g.back_color && g.back_color!=='inherit')out+=part('back','back_color',skin(g,`M${left+10} ${y-4}Q${x-w*.2} ${y-h*1.6} ${right-10} ${y-h*.15}Q${x} ${y-h*.7} ${left+10} ${y-4}Z`,'back','fish-back'));
    out+=part('gill cover','anatomy_family',line(`M${x+w*.46} ${y-h*.63}Q${x+w*.15} ${y} ${x+w*.47} ${y+h*.6}`,'#10232b',3,.7));
    if(g.has_fins)out+=part('pectoral fin','has_fins',skin(g,`M${x+w*.4} ${y+4}Q${x+w*.2} ${y+h*.9} ${x-w*.2} ${y+h*.6}L${x+w*.27} ${y-2}Z`,'wing','pectoral'));
    const headOwner=g.resolved_anatomy?.slots?.head?.owner||g.head_family||g.anatomy_family;
    if((headOwner!==(g.body_family||g.anatomy_family)||headNeedsBilateralView(g)) && g.head_ratio!==undefined) out+=head(g,right+22,y-h*.05,dim('head','head_ratio',34),false);
    else {
      if(g.has_visible_eyes)out+=eye(right-w*.24,y-h*.22,6,'left');
      out+=line(`M${right-24} ${y+5}l23 -5`,'#18252c',2,.9);
    }
    return wrap(out+wings(g,x,y-h*.6)+horns(g,right-w*.2,y-h*.3,30));
  }
  if(kind==='avian') {
    const hx=x+w*.7, hy=y-h*.7-dim('neck','neck_length',30)*neckFactor(g), s=dim('head','head_ratio',35);
    let out=tail(g,x-w*.65,y+h*.35);
    for(let i=0;i<count(g.leg_count);i++) {
      const a=[x+(i%2?20:-12),y+h*.45], L=dim('leg','leg_length',75), b=[a[0]-18,y+h*.75+L*.35],c=[a[0]+5,y+h+L];
      const side=i%2?'left':'right',material=materialFor('leg',{side,index:i},'leg');
      out+=part(`leg ${i+1}`,'leg_length',limb(g,a,b,c,7,'leg',i,g.feet,false,material,side));
    }
    out+=part('keel and breast','anatomy_family',coat(`M${x-w*.85} ${y+h*.4}Q${x-w*1.1} ${y-h*.8} ${x+w*.25} ${y-h}Q${x+w*1.15} ${y-h*.45} ${x+w*.65} ${y+h*.4}Q${x} ${y+h*1.2} ${x-w*.85} ${y+h*.4}Z`,'bird-torso'));
    if(g.head_ratio!==undefined) {
      out+=part('neck','neck_length',coat(`M${x+w*.1} ${y-h*.7}Q${hx-s} ${hy+s*.2} ${hx-s*.2} ${hy+s*.3}L${hx+s*.38} ${hy+s*.3}Q${x+w*.9} ${y-h*.3} ${x+w*.65} ${y+h*.15}Z`,'bird-neck'));
      if(g.cranial_detail==='facial_disc') {
        out+=part('facial feather disc','cranial_detail',skin(g,`M${hx-s} ${hy}a${s} ${s*1.04} 0 1 0 ${s*2} 0a${s} ${s*1.04} 0 1 0 ${-s*2} 0`,'face','facial-disc'));
        if(g.has_visible_eyes)for(let i=0;i<count(g.eye_count);i++){const side=i%2?'left':'right';out+=eye(hx+(i%2?1:-1)*s*.4,hy+Math.floor(i/2)*8,s*.13,side);}
        out+=part('beak','head_shape',path(`M${hx-s*.12} ${hy+s*.18}L${hx} ${hy+s*.55}L${hx+s*.12} ${hy+s*.18}Z`,mat('claw')))+horns(g,hx,hy,s);
      } else {
        out+=head(g,hx,hy,s,true);
        if(g.cranial_detail==='casque')out+=part('cranial casque','cranial_detail',path(`M${hx-s*.35} ${hy-s*.7}Q${hx-s*.15} ${hy-s*1.75} ${hx+s*.35} ${hy-s*.85}Z`,mat('face')));
      }
    }
    if(g.has_wings && g.wing_style==='feathered' && g.wing_pose!=='spread') {
      // Folded remiges follow the ribcage, not mammalian bat shoulders.
      for(let i=0;i<count(g.wing_count);i++) {
        const shift=Math.floor(i/2)*16;
        out+=part(`folded wing ${i+1}`,'wing_scale',`<g data-wing-index="${i}" transform="translate(${shift} ${i%2?10:-10})" opacity="${i%2?1:.72}">${skin(g,`M${x+w*.4} ${y-h*.5}Q${x-w*.5} ${y-h*.75} ${x-w*(1.05+n(g.wing_scale)*.07)} ${y+h*.58}Q${x+w*.3} ${y+h*.5} ${x+w*.4} ${y-h*.5}Z`,'wing',`folded-wing-${i}`)}${Array.from({length:7},(_,j)=>line(`M${x+w*.18-j*7} ${y-h*.34+j*4}Q${x-25} ${y+8+j*5} ${x-w*.9+j*12} ${y+h*.5-j*2}`,'#172835',1,.35)).join('')}</g>`);
      }
    } else out+=wings(g,x,y-h*.6);
    return wrap(out);
  }
  if(kind==='crocodilian' || kind==='reptile') {
    const left=x-w,right=x+w, low=kind==='crocodilian', L=dim('leg','leg_length',50);
    const mammalianLimbs=['canine','feline','ungulate','bear'].includes(g.limb_family);
    let back='',promotedBack='',front='';
    for(let i=0;i<count(g.leg_count);i++) {
      const t=Math.floor(i/2)/Math.max(1,Math.ceil(count(g.leg_count)/2)-1), near=i%2===1;
      const a=[left+w*.35+t*w*1.3,y+5],
        b=mammalianLimbs?[a[0]+(t>.5?-12:18),y+h+L*.42]:[a[0]+(t>.5?35:-35),y+h+L*.25],
        c=mammalianLimbs?[a[0]+(t>.5?8:-2),y+h+L]:[b[0]+(t>.5?-25:25),y+h+L];
      const axis=t>=.5?'front':'rear',side=near?'left':'right',address={target:'leg',side,axis,index:i},
        axialMaterial = t >= .5 && g.front_leg_color && g.front_leg_color !== 'inherit' ? 'front_leg'
        : t < .5 && g.rear_leg_color && g.rear_leg_color !== 'inherit' ? 'rear_leg' : 'leg',
        material=materialFor('leg',address,axialMaterial),promoted=!near&&promoteFar(address);
      let svg=limb(g,a,b,c,11+n(g.bulk)*2,'leg',i,g.feet,false,material,side);
      if(promoted)svg=svg.replace('<g data-joint-chain=', '<g data-custom-visibility="promoted" data-joint-chain=');
      if(near)front+=svg;else if(promoted)promotedBack+=svg;else back+=svg;
    }
    let out=tail(g,left+20,y)+wings(g,x+w*.4,y-h)+part('far legs','leg_count',depthLayer(back));
    out+=part('axial trunk','anatomy_family',coat(`M${left} ${y}Q${x-w*.45} ${y-h*1.4} ${right} ${y-h*.4}Q${right+20} ${y+h*.5} ${x} ${y+h*.65}Q${left} ${y+h*.8} ${left} ${y}Z`,'reptile-body'));
    if(promotedBack)out+=part('customized far legs','scoped_properties',`<g class="customization-visibility-layer">${promotedBack}</g>`);
    if(low)for(let i=0;i<13;i++){const X=left+35+i*w*.13;out+=part(`scute ${i+1}`,'anatomy_family',path(`M${X-8} ${y-h*.35}l8 -16 10 16Z`,mat('back')));}
    out+=part('near legs','leg_length',front);
    if(g.head_ratio!==undefined) {
      const s=dim('head','head_ratio',35), neck=dim('neck','neck_length',15)*neckFactor(g), hx=right+neck, hy=y-h*.25-neck*.45;
      out+=part('neck','neck_length',segment([right-30,y],[hx,hy],h*.65,s*.6,mat('neck')));
      if(low && !headNeedsBilateralView(g) && (g.resolved_anatomy?.slots?.head?.owner||g.head_family||g.anatomy_family)===(g.body_family||g.anatomy_family)) {
        const jaw=s*dim('muzzle','muzzle_length',2);
        out+=part('flattened skull and jaw','muzzle_length',skin(g,`M${hx-s} ${hy-s*.45}Q${hx+s*.4} ${hy-s*.85} ${hx+jaw} ${hy-s*.08}Q${hx+jaw+12} ${hy+s*.35} ${hx+jaw-4} ${hy+s*.42}L${hx-s} ${hy+s*.65}Z`,'face','flat-skull')+line(`M${hx-s*.2} ${hy+s*.29}L${hx+jaw} ${hy+s*.22}`,'#07141e',2,.8));
        if(g.has_visible_eyes)out+=eye(hx+s*.08,hy-s*.35,4);
        out+=horns(g,hx,hy,s);
      }else out+=head(g,hx,hy,s,true);
    }
    return wrap(out);
  }
  return null;
}
