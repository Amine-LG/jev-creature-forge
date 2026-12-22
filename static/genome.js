import {validateProperties} from './scopes.js';
export const CURRENT_GENOME_VERSION = 4;
const slots = ['head_family','body_family','limb_family','appendage_family'];
export function migrateGenome(genome = {}, version = null) {
  const migrated = {...genome};
  const source = version ?? (Object.hasOwn(migrated,'species_like') ? 4 : Object.hasOwn(migrated,'needs_appearance') && Object.hasOwn(migrated,'neck_adornment') ? 3 : slots.every(key=>Object.hasOwn(migrated,key)) ? 2 : 1);
  if(source > CURRENT_GENOME_VERSION) throw new Error('Genome version is newer than this renderer');
  if(source < 2) for(const key of slots) migrated[key] ??= migrated.anatomy_family || 'generalized';
  if(source < 3) {
    const legacyMane=migrated.adaptation==='mane';
    migrated.needs_appearance ??= legacyMane;
    migrated.neck_adornment ??= legacyMane?'mane':'none';
    migrated.neck_adornment_scale ??= legacyMane?2:0;
  }
  return migrated;
}

export const EXPORT_FORMAT = 'jev-creature-forge';
export const EXPORT_SCHEMA_VERSION = 1;

export function validateImport(payload, schema) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Import must be a JSON object');
  if (payload.format !== EXPORT_FORMAT || payload.export_schema_version !== EXPORT_SCHEMA_VERSION)
    throw new Error('Unsupported Creature Forge export format or version');
  const allowed = new Set(['format','export_schema_version','genome_schema_version','prompt','genome',
    'manual_overrides','manual_history','constraints','constraint_support','decisions','branches','warnings',
    'calls','snapshots','resolved_anatomy','provenance']);
  for (const key of Object.keys(payload)) if (!allowed.has(key)) throw new Error(`Unknown export field: ${key}`);
  const secretKey = value => {
    if (!value || typeof value !== 'object') return false;
    return Object.entries(value).some(([key,item]) => /^(api[_-]?key|authorization|secret)$/i.test(key) || secretKey(item));
  };
  if (secretKey(payload)) throw new Error('Export contains a credential-like field');
  if (payload.genome_schema_version > CURRENT_GENOME_VERSION) throw new Error('This export requires a newer genome schema');
  if (typeof payload.prompt !== 'string' || payload.prompt.length > 1000) throw new Error('Invalid exported prompt');
  const definitions = new Map((schema?.waves || []).flatMap(w => w.genes).map(g => [g.id, g]));
  if (!payload.genome || typeof payload.genome !== 'object' || Array.isArray(payload.genome)) throw new Error('Export has no genome object');
  const genome = migrateGenome(payload.genome, payload.genome_schema_version);
  const validateValue = (key, value) => {
    if(key === 'scoped_properties') {validateProperties(value);return;}
    if(key === 'likeness') {
      const animals=definitions.get('species_like')?.options || {};
      if(!value || typeof value!=='object' || Object.values(value).some(p=>!p || typeof p!=='object' || Object.entries(p).some(([k,x])=>!Object.hasOwn(animals,k) || typeof x!=='number' || !(x>=0 && x<=1)))) throw new Error('Invalid likeness');
      return;
    }
    if(key === 'sources') {
      const known=definitions.get('owner_head')?.options || {};
      if(!Array.isArray(value) || value.length>3 || value.some(id=>!Object.hasOwn(known,id) || id==='mix' || id==='none')) throw new Error('Invalid sources');
      return;
    }
    const def = definitions.get(key);
    if (!def) throw new Error(`Unknown genome field: ${key}`);
    if (def.primitive === 'choice' && (typeof value !== 'string' || !Object.hasOwn(def.options || {}, value)))
      throw new Error(`Invalid choice for ${key}`);
    if (def.primitive === 'noul' && typeof value !== 'boolean') throw new Error(`Invalid boolean for ${key}`);
    if (def.primitive === 'score' && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > def.scale.length - 1))
      throw new Error(`Invalid score for ${key}`);
  };
  for (const [key, value] of Object.entries(genome)) validateValue(key,value);
  for (const key of ['decisions','calls','snapshots','branches','warnings','manual_history','constraint_support'])
    if (payload[key] !== undefined && (!Array.isArray(payload[key]) || payload[key].length > 5000)) throw new Error(`Invalid ${key}`);
  for (const key of ['constraints','manual_overrides','resolved_anatomy','provenance'])
    if (payload[key] !== undefined && (!payload[key] || typeof payload[key] !== 'object' || Array.isArray(payload[key]))) throw new Error(`Invalid ${key}`);
  const manual = payload.manual_overrides || {};
  for (const [key,value] of Object.entries(manual)) validateValue(key,value);
  for (const [key,entry] of Object.entries(payload.constraints || {})) {
    if (!entry || typeof entry !== 'object' || entry.origin !== 'explicit') throw new Error(`Invalid explicit constraint: ${key}`);
    validateValue(key,entry.value);
  }
  for (const decision of payload.decisions || []) {
    if (!decision || typeof decision !== 'object' || !definitions.has(decision.gene)) throw new Error('Invalid semantic decision');
    const def = definitions.get(decision.gene);
    if (decision.primitive !== def.primitive || !['explicit','inferred','creative','derived','manual','edit','switched'].includes(decision.origin))
      throw new Error(`Invalid semantic decision metadata: ${decision.gene}`);
    if (!decision.probabilities || typeof decision.probabilities !== 'object' || Array.isArray(decision.probabilities) ||
        Object.values(decision.probabilities).some(p => typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1))
      throw new Error(`Invalid probability distribution: ${decision.gene}`);
    validateValue(decision.gene,decision.value);
  }
  const snapshots = (payload.snapshots || []).map((snapshot,index) => {
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error(`Invalid snapshot ${index}`);
    const migrated = migrateGenome(snapshot, payload.genome_schema_version);
    for (const [key,value] of Object.entries(migrated)) validateValue(key,value);
    return migrated;
  });
  for (const entry of payload.manual_history || []) {
    if (!entry || typeof entry !== 'object' || !definitions.has(entry.gene) || entry.origin !== 'manual')
      throw new Error('Invalid manual edit history');
    validateValue(entry.gene,entry.value);
  }
  for (const warning of payload.warnings || []) if (typeof warning !== 'string') throw new Error('Invalid warning');
  for (const record of payload.constraint_support || []) {
    if (!record || typeof record !== 'object' || !['supported','partially_supported','unsupported'].includes(record.status))
      throw new Error('Invalid constraint support record');
  }
  return {...payload, genome, snapshots, manual_overrides: manual};
}
