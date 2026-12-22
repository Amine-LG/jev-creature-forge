// Stand-in for forge3d/maker.js (?mock=1).
window.mockLog ??= [];
const wait = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('Stopped', 'AbortError')); }, { once: true }); });
export function warm() { window.mockLog.push('warm'); }
export async function make(ph, { signal, onStage } = {}) { window.mockLog.push(`make ${ph.id}`); onStage?.('body'); if (/\bbroken/.test(ph.id)) throw new Error('x is undefined'); await wait(300, signal); onStage?.('skin'); await wait(300, signal); return { key: ph.id || ph.label, ph, height: 1 }; }
