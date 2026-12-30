// What Jev cost. The server counts the tokens of its answers and prices them by their date (backend/price.json); a choice by hand asks
// nobody and is free. Here it is only said: under the creature for what was just done, and in Settings for this session.
const KEPT = 'creature-forge-spent', ears = new Set();
export const money = c => c > 0 ? `$${c < .1 ? c.toPrecision(2) : c.toFixed(2)}` : 'Free';

function read() { try { const s = JSON.parse(sessionStorage.getItem(KEPT)); if (s && s.calls >= 0 && s.cost >= 0) return { calls: s.calls, cost: s.cost }; } catch { /* a new session */ } return { calls: 0, cost: 0 }; }
let total = read();
export const session = {
  get now() { return { ...total }; },
  add({ calls, cost_usd }) { total = { calls: total.calls + calls, cost: total.cost + cost_usd }; try { sessionStorage.setItem(KEPT, JSON.stringify(total)); } catch { /* kept until the page closes */ } for (const fn of ears) fn(total); },
  on(fn) { ears.add(fn); fn(total); return () => ears.delete(fn); },
};
export const sessionLine = ({ calls, cost }) => calls ? `Jev this session: ${money(cost)} for ${calls} ${calls === 1 ? 'call' : 'calls'}` : 'Jev this session: nothing yet';

// What one action was: { how: 'new' | 'edit' | 'try' (nothing changed) | 'hand' | 'open', cost }. `all` is what the creature cost so far.
export function paid(how, totals) {
  if (totals) return { how: how === 'new' || how === 'try' ? how : 'edit', cost: totals.reported_cost_usd ?? totals.estimated_cost_usd };          // Jev answered
  return { how: how === 'open' ? 'open' : 'hand', cost: 0 };
}
// The line under its name, after every action: what this one cost, and with changes what the creature cost in all. Four places, so the numbers add up to the eye.
export const brief = c => !(c > 0) ? 'Free' : c >= .1 ? `$${c.toFixed(2)}` : c >= .00005 ? `$${c.toFixed(4)}` : `$${c.toPrecision(1)}`;
export function costLine(paid, all) {
  if (!paid || paid.how === 'open' || paid.how === 'hand') return paid ? 'Free' : '';
  return paid.how === 'new' ? `New creature: ${brief(paid.cost)}` : `This change: ${brief(paid.cost)}${all > paid.cost ? ` · total ${brief(all)}` : ''}`;
}
export function paidLine({ how, cost }, all) {
  if (how === 'new') return `Made for ${money(cost).toLowerCase()}`;
  if (how === 'open') return `Opened: Free${all > 0 ? ` · made for ${money(all)}` : ''}`;
  return `${how === 'try' ? 'Last try' : 'This change'}: ${money(cost)}${all > cost ? ` · in all ${money(all)}` : ''}`;
}
