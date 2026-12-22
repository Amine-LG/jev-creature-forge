// Cheaper triangles for layers where nobody can see the difference: fur shells and shadows.
// Every kept triangle uses original vertices, so all layers still read the same skin cache.
import * as THREE from 'three';

// Merge vertices that share a small cell and face the same way (so thin ears keep both sides).
// `fine` marks vertices that keep cells half that size: eyelids, lips, toes.
export function coarse(family, cell, fine = null) {
  const p = family.base, n = family.normal0, I = family.index, N = family.count, rep = new Uint32Array(N), seen = new Map();
  for (let i = 0; i < N; i++) {
    const a = i * 3, small = fine && fine(i), S = (small ? 2 : 1) / cell, x = Math.abs(n[a]), y = Math.abs(n[a + 1]), z = Math.abs(n[a + 2]), k = x > y && x > z ? 0 : y > z ? 1 : 2, face = k * 2 + (n[a + k] > 0 ? 1 : 0);
    const key = ((Math.floor(p[a] * S) + 512) * 1024 + Math.floor(p[a + 1] * S) + 512) * 1024 * 6 + (Math.floor(p[a + 2] * S) + 512) * 6 + face + (small ? 2 ** 40 : 0), was = seen.get(key); if (was === undefined) { seen.set(key, i); rep[i] = i; } else rep[i] = was;
  }
  const out = new Uint32Array(I.length); let k = 0; for (let t = 0; t < I.length; t += 3) { const a = rep[I[t]], b = rep[I[t + 1]], c = rep[I[t + 2]]; if (a !== b && b !== c && a !== c) { out[k++] = a; out[k++] = b; out[k++] = c; } }
  return out.slice(0, k);
}
// Triangles whose corners satisfy a test.
export function only(index, test) { const out = new Uint32Array(index.length); let k = 0; for (let t = 0; t < index.length; t += 3) if (test(index[t], index[t + 1], index[t + 2])) { out[k++] = index[t]; out[k++] = index[t + 1]; out[k++] = index[t + 2]; } return out.slice(0, k); }
export const attribute = index => new THREE.BufferAttribute(index, 1);
const DETAILED = ['lid', 'eyering', 'lip', 'nose', 'browspot', 'paw', 'pad', 'ear_in'];
export function detailed(family) { const at = DETAILED.map(n => family.regionNames.indexOf(n)).filter(i => i >= 0); return i => { let s = 0; for (const k of at) s += family.regions[k >> 2][i * 4 + (k & 3)]; return s > .3; }; }
