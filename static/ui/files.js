// Where the page's own files are. On a public site every version of them has an address of its own, /static/v-…/ (backend/assets.py): whatever is asked for
// from here belongs to the same version as this file. At home there is no version in the address.
export const version = /\/static\/(v-[0-9a-f]+)\//.exec(import.meta.url)?.[1] || '';
export const file = path => new URL(`../${path}`, import.meta.url).pathname;
// The hosted site has its own key: nobody can add one, so nothing may offer it.
export const hosted = !!globalThis.document?.documentElement?.hasAttribute('data-hosted');
// Loads the page anew when its files belong to a version that is gone. Three times at most (index.html counts the same way), so that nothing can go round forever.
export function anew() { try { const n = +sessionStorage.getItem('again') || 0; if (n >= 3) return false; sessionStorage.setItem('again', n + 1); } catch { return false; } location.reload(); return true; }
