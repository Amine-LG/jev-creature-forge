// "Auto": measures this browser once, for a fraction of a second, and picks Light, Medium or High. Later it watches the real frames:
// in Auto it steps down when they stay slow; a level somebody chose by hand is never changed, a lighter one is only suggested.
import { LEVELS, ORDER } from './quality.js';
const KEEP = 'forge-measured-1', WEEK = 6048e5;

// How fast this processor does the kind of work that draws a creature: millions of small steps a second, best of three short runs.
export function processor(ms = 12, now = () => performance.now()) {
  const n = 4096, a = new Float32Array(n), z = new Float32Array(n), c = new Uint32Array(n); let best = 0;
  for (let run = 0; run < 3; run++) { const from = now(); let steps = 0, d = 0; do { for (let i = 0; i < n; i++) { const v = a[i] * .98 + i * .001; a[i] = v; if (v > z[i]) z[i] = v - .5; c[i] = (v * 255 & 255) << 8 | c[i] >>> 24; } steps += n; d = now() - from; } while (d < ms); best = Math.max(best, steps / d / 1000); } return Math.max(1, Math.round(best));
}
// How long the graphics card needs for a heavy picture. A computer without one answers slowly or not at all.
export function graphics(make = () => document.createElement('canvas')) {
  let gl; try { const c = make(); c.width = c.height = 768; gl = c.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!gl) return { works: false, ms: null };
    // A graphics card that is only imitated by the processor is no card, and measuring it makes Chrome drop the page's own picture for a second.
    const card = gl.getExtension('WEBGL_debug_renderer_info'); if (card && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL))) return { works: false, ms: null };
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }, p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}')); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;out vec4 o;void main(){vec2 p=gl_FragCoord.xy*.01;float s=0.;for(int i=0;i<90;i++){p=vec2(sin(p.y*1.7+s),cos(p.x*1.3-s));s+=dot(p,p)*.01;}o=vec4(s,p,1.);}'));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return { works: false, ms: null }; gl.useProgram(p); const px = new Uint8Array(4), draw = n => { const from = performance.now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - from; };
    if (draw(1) > 120) return { works: true, ms: 999 }; const ms = Math.min(draw(4), draw(4)) / 4, floats = !!gl.getExtension('EXT_color_buffer_float'); return { works: floats, ms: Math.round(ms * 100) / 100 };
  } catch { return { works: false, ms: null }; } finally { gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}
// The choice, from the numbers alone (so it can be tested).
export function choose({ steps, gpu, cores = 4, memory = 8, phone = false, saver = false }) {
  if (saver) return { level: 'light', why: 'This browser asks to save data, so the picture stays light.' };
  if (!phone && gpu?.works && gpu.ms < 2.2 && cores >= 6 && memory >= 8) return { level: 'high', why: 'This computer has a strong graphics card.' };
  if (steps >= 430 && cores >= 6 && memory >= 4 && !phone) return { level: 'medium', why: 'This processor is fast enough for a finer picture.' };
  return { level: 'light', why: gpu?.works && gpu.ms < 6 ? 'Light keeps everything quick here.' : 'No fast graphics card found, so the picture stays light and quick.' };
}
export async function measure({ again = false } = {}) {
  if (!again) try { const k = JSON.parse(localStorage.getItem(KEEP)); if (k && Date.now() - k.at < WEEK && LEVELS[k.level]) return k; } catch { /* measure anew */ }
  await new Promise(r => (globalThis.requestIdleCallback || setTimeout)(r, { timeout: 800 })); const n = navigator, seen = { steps: processor(), gpu: graphics(), cores: n.hardwareConcurrency || 4, memory: n.deviceMemory || 8, phone: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700, saver: !!n.connection?.saveData }, out = { ...choose(seen), ...seen, at: Date.now() };
  try { localStorage.setItem(KEEP, JSON.stringify(out)); } catch { /* private window */ } return out;
}
// Feed it every frame that was really drawn while something moved: watch.frame(milliseconds since the one before).
export class Watch {
  constructor({ level, chosen = false, change, suggest }) { Object.assign(this, { level, chosen, change, suggest }); this.reset(); }
  reset(level = this.level) { this.level = level; this.slow = 0; this.seen = 0; this.told = false; }
  frame(ms) {
    if (!(ms > 0) || ms > 1000) return; const under = LEVELS[this.level]?.slow ?? 14, lower = ORDER[ORDER.indexOf(this.level) - 1]; this.seen += ms; if (this.seen < 1500 || !lower) return;      // the first moments never count
    this.slow = Math.max(0, this.slow + (1000 / ms < under ? ms : -ms * 1.5)); if (this.slow < 3500) return; this.slow = 0;
    if (!this.chosen) { this.reset(lower); this.change?.(lower); } else if (!this.told) { this.told = true; this.suggest?.(lower); }
  }
}
