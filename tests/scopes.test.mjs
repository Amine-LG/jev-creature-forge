import test from 'node:test';
import assert from 'node:assert/strict';
import {propertyValue,resolveProperty,applyManual,validateProperties} from '../static/scopes.js';
import {creatureSVG,color} from '../static/renderer.js';
import {buildScale} from '../static/anatomy.js';
const fact=(target,property,value,rest={})=>({target,property,value,origin:'explicit',status:'supported',evidence:`authored ${target} fixture`,...rest});
const base={anatomy_family:'canine',body_family:'canine',head_family:'canine',limb_family:'canine',appendage_family:'canine',
  body_plan:'quadruped',arm_count:'none',leg_count:'four',leg_length:2,torso_length:2,torso_width:2,bulk:2,
  head_ratio:2,neck_length:2,muzzle_width:2,muzzle_length:2,ear_scale:2,has_ears:true,ear_style:'pointed',
  has_visible_eyes:true,eye_count:'two',feet:'paws',surface:'fur',primary_color:'gray',has_tail:true,tail_style:'long',tail_length:2};

test('downward inheritance preserves bilateral, indexed and forelimb ownership',()=>{
  const g={...base,scoped_properties:[fact('body','color','white'),fact('leg','color','emerald',{side:'left'}),
    fact('leg','color','brown',{side:'right'}),fact('arm','color','black',{side:'left'}),fact('arm','color','pink',{side:'right'}),
    fact('leg','material','glass',{side:'left'}),fact('leg','color','gold',{index:0})]};
  assert.equal(propertyValue(g,{target:'body'},'color'),'white');
  for(const [index,side,axis,expected] of [[0,'right','rear','gold'],[1,'left','rear','emerald'],[2,'right','front','pink'],[3,'left','front','black']]) {
    assert.equal(propertyValue(g,{target:'leg',side,axis,index},'color'),expected);
    assert.equal(propertyValue(g,{target:'foot',side,axis,index},'color'),expected);
  }
  assert.equal(propertyValue(g,{target:'body'},'material'),'fur');
  assert.equal(propertyValue(g,{target:'foot',side:'left'},'material'),'glass');
  const svg=creatureSVG(g);
  for(const region of ['slot-leg-left-front-3','slot-leg-right-front-2','slot-leg-left-rear-1'])
    assert.ok(svg.includes(`url(#mat-${region})`),`${region} is used on actual geometry, not just a definition`);
  assert.equal(color(g,'primary_color'),'#efeee6');
});

test('local edits override the addressed property without changing siblings or calling a service',()=>{
  const g={...base,scoped_properties:[fact('ear','color','cobalt'),fact('leg','length',4)]};
  const edited=applyManual(g,{left_ear_color:'crimson',leg_length:1});
  assert.equal(propertyValue(edited,{target:'ear',side:'left'},'color'),'crimson');
  assert.equal(propertyValue(edited,{target:'ear',side:'right'},'color'),'cobalt');
  assert.equal(propertyValue(edited,{target:'leg'},'length'),1);
  assert.equal(propertyValue(g,{target:'leg'},'length'),4);
  assert.equal(resolveProperty(edited,{target:'ear',side:'left'},'color').source.origin,'manual');
});

test('regional length and ear size visibly change geometry and ordered bulk is monotonic',()=>{
  assert.ok(buildScale({bulk:0})<buildScale({bulk:2})&&buildScale({bulk:2})<buildScale({bulk:4}));
  const geometries=[0,2,4].map(value=>creatureSVG({...base,scoped_properties:[fact('leg','length',value,{side:'left'}),fact('ear','size',value,{side:'left'})]}));
  // Compare the rendered paths, excluding definitions (a changed unused gradient proves nothing).
  const paths=svg=>[...svg.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
  assert.notDeepEqual(paths(geometries[0]),paths(geometries[1]));
  assert.notDeepEqual(paths(geometries[1]),paths(geometries[2]));
  for(const value of [0,2,4]) assert.equal(propertyValue({...base,scoped_properties:[fact('ear','size',value,{side:'left'})]},{target:'ear',side:'left'},'size'),value);
});

test('replacement face suppresses native exclusive facial features across torso families',()=>{
  for(const family of ['arachnid','insect','cetacean','fish','crocodilian']) {
    const g={...base,anatomy_family:family,body_family:family,head_family:'canine',scoped_properties:[fact('face','color','white')]};
    const svg=creatureSVG(g);
    assert.equal((svg.match(/data-head-owner="canine"/g)||[]).length,1,family);
    assert.equal((svg.match(/data-part="mouth"/g)||[]).length,1);
    assert.ok(!svg.includes('data-part="mouthparts"')&&!svg.includes('data-part="blowhole"'));
  }
});

test('scoped data validation rejects executable strings and out-of-range magnitudes',()=>{
  assert.throws(()=>validateProperties([fact('ear','color','<script>')]));
  assert.throws(()=>validateProperties([fact('ear','size',NaN)]));
  assert.throws(()=>validateProperties([fact('leg','length',8)]));
  assert.throws(()=>validateProperties([fact('leg','color','red',{index:-1})]));
});
