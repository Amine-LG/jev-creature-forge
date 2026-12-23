// Save and reopen a creature: its genome and Jev's answers in a small file. The server checks every value when it is opened.
import { about } from '../about.js';
import { CURRENT_GENOME_VERSION, EXPORT_FORMAT, EXPORT_SCHEMA_VERSION } from '../genome.js';
const SECRET = /^(api[_-]?key|authorization|secret)$/i, secret = v => !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => SECRET.test(k) && typeof x === 'string' && x.length > 15 || secret(x));

export function save(name, blob) { const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
export const fileName = title => (title || 'creature').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '') || 'creature';
// Its name, a small picture and what it cost come first, so a list can show them before the creature is built again.
export const pack = ({ prompt, genome, decisions, name = '', picture = '', facts = null, change = null }) => new Blob([JSON.stringify({ format: EXPORT_FORMAT, made_with: `${about.name} ${about.version}`, source: about.repo, export_schema_version: EXPORT_SCHEMA_VERSION, genome_schema_version: CURRENT_GENOME_VERSION, name, prompt, ...(facts ? { facts } : {}), ...(change ? { change } : {}), genome, decisions, ...(picture ? { picture } : {}) }, null, 1)], { type: 'application/json' });

export async function unpack(file) {
  if (file.size > 1e7) throw new Error('That file is too large to be a saved creature.');
  let d; try { d = JSON.parse(await file.text()); } catch { throw new Error('That file is not a saved creature.'); }
  if (d?.format !== EXPORT_FORMAT || d.export_schema_version !== EXPORT_SCHEMA_VERSION || !d.genome || typeof d.genome !== 'object' || Array.isArray(d.genome) || typeof d.prompt !== 'string' || d.decisions !== undefined && !Array.isArray(d.decisions)) throw new Error('That file is not a saved creature.');
  if (d.genome_schema_version > CURRENT_GENOME_VERSION) throw new Error('That creature was saved by a newer version of this app.');
  if (secret(d)) throw new Error('That file seems to contain a key, so it was not opened.');
  return { prompt: d.prompt.slice(0, 1000), genome: d.genome, decisions: d.decisions || [] };
}
