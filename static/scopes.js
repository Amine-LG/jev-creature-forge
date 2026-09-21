// Anatomical addresses and one-way inheritance. No language interpretation here.
import contract from './scope-contract.json' with {type:'json'};
export const slots = contract.slots;
export function addressForField(field) {
  for (const [target, spec] of Object.entries(slots))
    for (const [property, name] of Object.entries(spec.fields))
      if (name === field) return {target,property};
  const m = /^(left|right|front|rear)_(\w+)_color$/.exec(field);
  if (m && slots[m[2]]) return {target:m[2],property:'color', ...(['left','right'].includes(m[1])?{side:m[1]}:{axis:m[1]})};
  return null;
}
export function addressForRegion(region) {
  if (region === 'primary') return {target:'body'};
  const indexed = /^slot-(\w+)-(left|right)-(front|rear|none)-(\d+)$/.exec(region);
  if(indexed) return {target:indexed[1],side:indexed[2],axis:indexed[3]==='none'?null:indexed[3],index:Number(indexed[4])};
  return addressForField(`${region}_color`) || {target:region};
}
export function regionFor(address) {
  if (address.index != null) return `slot-${address.target}-${address.side||'left'}-${address.axis||'none'}-${address.index}`;
  return `${address.side || address.axis ? `${address.side||address.axis}_` : ''}${address.target==='body'?'primary':address.target}`;
}
export function resolveAddress(g, fact) {
  if (['arm','hand'].includes(fact.target) && g.body_plan==='quadruped' && (!g.arm_count || g.arm_count==='none'))
    return {...fact,target:fact.target==='arm'?'leg':'foot',axis:'front',alias:fact.target};
  return fact;
}
export function resolveProperty(g, address, property, fallback=null) {
  let current={...address}, chain=[];
  while (current && slots[current.target]) {
    chain.push({...current});
    const matches=(g.scoped_properties||[]).map(f=>resolveAddress(g,f)).filter(f=>
      f.status==='supported' && f.property===property && f.target===current.target &&
      ['side','axis','index'].every(k=>f[k]==null || f[k]===current[k]));
    matches.reverse().sort((a,b)=>['side','axis','index'].reduce((n,k)=>n+(b[k]!=null)-(a[k]!=null),0));
    const fact=matches[0];
    if(fact) return {value:fact.value,source:fact,chain,parameter:`${regionFor(address)}.${property}`};
    const field=slots[current.target].fields[property];
    const keys=[current.side && `${current.side}_${current.target}_${property}`,current.axis && `${current.axis}_${current.target}_${property}`,field].filter(Boolean);
    for(const key of keys) if(g[key]!=null && g[key]!=='inherit')
      return {value:g[key],source:{field:key,origin:'genome'},chain,parameter:`${regionFor(address)}.${property}`};
    if(!contract.inherit.includes(property)) break;
    const parent=slots[current.target].parent;
    current=parent?{...current,target:parent}:null;
  }
  return {value:fallback,source:{origin:'default'},chain,parameter:`${regionFor(address)}.${property}`};
}
export const propertyValue=(g,address,property,fallback)=>resolveProperty(g,address,property,fallback).value;
export function validateProperties(facts) {
  if(!Array.isArray(facts)||facts.length>256) throw Error('Invalid scoped property list');
  for(const f of facts) {
    if(!f||!['unresolved',...Object.keys(slots)].includes(f.target)||!['explicit','inferred','creative','derived','manual'].includes(f.origin)) throw Error('Invalid scoped property');
    if(![null,undefined,'left','right'].includes(f.side)||![null,undefined,'front','rear'].includes(f.axis)||f.index!=null&&(!Number.isInteger(f.index)||f.index<0||f.index>11)) throw Error('Invalid anatomical address');
    const properties=new Set(Object.values(slots).flatMap(s=>Object.keys(s.fields)).concat(contract.inherit));
    if(!properties.has(f.property)) throw Error('Invalid anatomical property');
    if(['size','length','width','bulk'].includes(f.property)) {if(typeof f.value!=='number'||!Number.isFinite(f.value)||f.value<0||f.value>4)throw Error('Invalid anatomical magnitude');}
    else if(f.property==='transparency') {if(typeof f.value!=='boolean')throw Error('Invalid transparency');}
    else if(typeof f.value!=='string'||!/^\w{1,48}$/.test(f.value))throw Error('Invalid anatomical value');
  }
  return facts;
}
export function applyManual(g, manual) {
  const edited=new Set(Object.keys(manual).map(key=>JSON.stringify(addressForField(key))));
  const facts=(g.scoped_properties||[]).filter(f=>{
    const a={target:f.target,property:f.property};
    for(const k of ['side','axis','index']) if(f[k]!=null)a[k]=f[k];
    return !edited.has(JSON.stringify(a));
  });
  for(const [field,value] of Object.entries(manual)) {
    const address=addressForField(field);
    if(address) facts.push({...address,value,origin:'manual',status:'supported',evidence:`Local editor: ${field}`});
  }
  return {...g,...manual,scoped_properties:facts};
}
