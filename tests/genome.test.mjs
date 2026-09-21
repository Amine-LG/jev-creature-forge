import assert from 'node:assert/strict';
import test from 'node:test';
import {EXPORT_FORMAT, EXPORT_SCHEMA_VERSION, validateImport} from '../static/genome.js';

const schema={waves:[{genes:[
  {id:'body_plan',primitive:'choice',options:{quadruped:'',biped:''}},
  {id:'bulk',primitive:'score',scale:['thin','balanced','heavy']},
  {id:'has_tail',primitive:'noul'},
  {id:'anatomy_family',primitive:'choice',options:{generalized:'',canine:''}},
  {id:'head_family',primitive:'choice',options:{generalized:'',canine:''}},
  {id:'body_family',primitive:'choice',options:{generalized:'',canine:''}},
  {id:'limb_family',primitive:'choice',options:{generalized:'',canine:''}},
  {id:'appendage_family',primitive:'choice',options:{generalized:'',canine:''}},
  {id:'needs_appearance',primitive:'noul'},
  {id:'neck_adornment',primitive:'choice',options:{none:'',mane:'',ruff:'',frill:''}},
  {id:'neck_adornment_scale',primitive:'score',scale:['tiny','small','medium','large','huge']},
]}]};
const exported={format:EXPORT_FORMAT,export_schema_version:EXPORT_SCHEMA_VERSION,genome_schema_version:3,
  prompt:'a thin animal',genome:{body_plan:'quadruped',bulk:.4,has_tail:true,anatomy_family:'canine',head_family:'canine',body_family:'canine',limb_family:'canine',appendage_family:'canine',needs_appearance:false,neck_adornment:'none',neck_adornment_scale:0},
  decisions:[{gene:'bulk',primitive:'score',value:.4,origin:'inferred',probabilities:{0:.7}}],constraints:{},calls:[],snapshots:[],branches:[],warnings:[],manual_history:[]};

test('export import round trip preserves resolved state without a network operation',()=>{
  const restored=validateImport(JSON.parse(JSON.stringify(exported)),schema);
  assert.deepEqual(restored.genome,exported.genome);
  assert.deepEqual(restored.decisions,exported.decisions);
});
test('schema-v2 mane migrates without losing its legacy value',()=>{
  const v2={...exported,genome_schema_version:2,genome:{...exported.genome,adaptation:'mane'}};
  delete v2.genome.needs_appearance; delete v2.genome.neck_adornment; delete v2.genome.neck_adornment_scale;
  schema.waves[0].genes.push({id:'adaptation',primitive:'choice',options:{none:'',mane:''}});
  const restored=validateImport(v2,schema);
  assert.equal(restored.genome.adaptation,'mane');
  assert.equal(restored.genome.neck_adornment,'mane');
  assert.equal(restored.genome.neck_adornment_scale,2);
});
test('import rejects unknown or incorrectly typed genome fields',()=>{
  assert.throws(()=>validateImport({...exported,genome:{...exported.genome,unknown:'x'}},schema),/Unknown genome field/);
  assert.throws(()=>validateImport({...exported,genome:{...exported.genome,bulk:'heavy'}},schema),/Invalid score/);
  assert.throws(()=>validateImport({...exported,snapshots:[{bulk:'heavy'}]},schema),/Invalid score/);
  assert.throws(()=>validateImport({...exported,decisions:[{...exported.decisions[0],origin:'fabricated'}]},schema),/metadata/);
});
