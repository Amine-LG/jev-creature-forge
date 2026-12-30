// Light copies of the sculpted parts for the page: fewer triangles, same bones, regions and shape targets.
// node tools/assets/lite.mjs [name ...]     reads assets-src/glb/parts (or static/assets3d/parts), writes static/assets3d/lite
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { meshopt, weld, simplify, dequantize } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { readdir, mkdir } from 'fs/promises'; import { fileURLToPath } from 'url'; const root = fileURLToPath(new URL('../../', import.meta.url)), src = root + 'static/assets3d/parts/', out = root + 'static/assets3d/lite/'; await mkdir(out, { recursive: true });
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const GOAL = n => /_marshfrog/.test(n) ? /^head/.test(n) ? 3400 : /^trunk/.test(n) ? 2300 : 1300 : /^fore_arth/.test(n) ? 1000 : /^arm_pin/.test(n) ? 1700 : /^arm_(trunk|snout|ear)/.test(n) ? 1700 : /^trunk_shell/.test(n) ? 3200 : /_arachnid/.test(n) ? 4000 : /^trunk_(serpent|penguin|fish|goldfish|eel|puffer|angler|shark|dolphin|whale|squid|lobster)/.test(n) ? 2400 : /^trunk_(ray|crab|seahorse|jelly)/.test(n) ? 3400 : /^tail_lobster/.test(n) ? 1500 : /^head_(fish|eel|puffer|shark|ray|manta|dolphin|orca|whale|squid|jelly|seahorse|crab|lobster)/.test(n) ? 3600 : /^head_elephant/.test(n) ? 6500 : /^head_(folk_human|human|woman)/.test(n) ? 6500 : /^head/.test(n) ? 5200 : /^bust/.test(n) ? 6500 : /^(trunk|barrel)/.test(n) ? 4200 : /^arm/.test(n) ? 1900 : /^tail/.test(n) ? 900 : /^antler/.test(n) ? 2500 : 2400;
const names = process.argv.slice(2).length ? process.argv.slice(2) : (await readdir(src)).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4));
for (const n of names) {
  const doc = await io.read(src + n + '.glb'), prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], before = prim.getAttribute('POSITION').getCount(), goal = GOAL(n);
  await doc.transform(dequantize({ pattern: /^(POSITION|NORMAL)$/ })); if (before > goal * 1.15) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: goal / before, error: .02, lockBorder: false }));
  const after = doc.getRoot().listMeshes()[0].listPrimitives()[0]; console.log(n, before, '->', after.getAttribute('POSITION').getCount(), 'verts', after.getIndices().getCount() / 3, 'tris');
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' })); await io.write(out + n + '.glb', doc);
}
