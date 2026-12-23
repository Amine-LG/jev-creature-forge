// What lies over the creature, in the order it was opened: a panel, a view, a sheet. Escape and the phone's back gesture close the one
// on top, and only that one. Nobody has to tell this file anything: it reads what is open from the page itself, so a panel that is opened
// or closed in any other way is known too, and the browser's history is kept in step.
//
//   const layers = mountLayers([{ open: () => bool, close: () => {} }, ...])   layers.back() → true when something was closed.
export function mountLayers(kinds, { history = window.history, root = document.body } = {}) {
  let stack = [], depth = 0, going = 0, queued = false;
  // Every open dialog is a layer too.
  const open = () => [...kinds.filter(k => k.open()), ...[...document.querySelectorAll('dialog[open]')].map(d => d.layer ||= { close: () => d.close() })];
  function sync() {
    queued = false; const now = open(); stack = stack.filter(l => now.includes(l)); for (const l of now) if (!stack.includes(l)) stack.push(l);
    if (going) return;                                                   // the history is still on its way; its arrival brings us back here
    while (depth < stack.length) history.pushState({ layers: ++depth }, '');
    if (depth > stack.length) { const n = depth - stack.length; depth = stack.length; going++; history.go(-n); }
  }
  const soon = () => { if (!queued) { queued = true; queueMicrotask(sync); } };
  function close(layer) { stack = stack.filter(l => l !== layer); layer.close(); }
  addEventListener('popstate', e => {
    const to = e.state?.layers || 0; if (going) { going--; depth = to; return sync(); }
    depth = to; while (stack.length > depth) close(stack.at(-1)); sync();           // back: what is on top goes. Forward opens nothing again.
  });
  history.replaceState({ layers: 0 }, '');
  new MutationObserver(soon).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'data-open', 'data-tree', 'data-view'] });
  return { back() { sync(); const top = stack.at(-1); if (!top) return false; close(top); soon(); return true; }, get size() { sync(); return stack.length; } };
}
