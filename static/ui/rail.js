// A strip that goes on sideways says so, and moves in every way a person tries: the wheel, a drag with the mouse, a finger, the keys.
// `data-more` names the side where something is still out of sight (left, right, both); the page fades that edge.
export function rail(el) {
  const tell = () => { const left = el.scrollLeft > 1, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1, more = left && right ? 'both' : left ? 'left' : right ? 'right' : ''; if (!more) delete el.dataset.more; else if (el.dataset.more !== more) el.dataset.more = more; };
  let from = null, dragged = false;
  el.addEventListener('scroll', tell, { passive: true });
  el.addEventListener('wheel', e => { if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1); }, { passive: false });
  el.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, at: el.scrollLeft }; });
  addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from.x; dragged ||= Math.abs(d) > 5; if (dragged) el.scrollLeft = from.at - d; });
  addEventListener('pointerup', () => { from = null; });
  el.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('click', e => { if (!dragged) return; dragged = false; e.preventDefault(); e.stopPropagation(); }, true);   // the end of a drag is no choice
  new ResizeObserver(tell).observe(el); new MutationObserver(tell).observe(el, { childList: true, subtree: true });
  return tell;
}
