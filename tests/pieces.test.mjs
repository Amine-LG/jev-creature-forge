// Check the face against the window and the lights of every skull.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as M from '../static/forge3d/machine/robot.js';
import { gears } from '../static/forge3d/machine/gears.js';
import { Bench } from '../static/forge3d/machine/solids.js';
import { besides, faces, fronts } from '../static/forge3d/machine/more.js';
import { lights, paint } from '../static/forge3d/machine/lights.js';
const slots = Object.fromEntries(JSON.parse(readFileSync(new URL('../library/machines.json', import.meta.url))).map(s => [s.id, s.options]));

test('each face reaches the glass and leaves the lights visible on every skull', () => {
  for (const [shape, e] of Object.entries(slots.skull)) {
    const q0 = e.set.skull, win = { at: [0, .600, 0], size: 1, W: q0.wide - .035, T: q0.top - .034, L: q0.low - .032, n: q0.n, m: q0.m };
    for (const [name, option] of Object.entries(slots.face)) {
      if (option.bare) continue;
      const b = new Bench(), label = shape + ' ' + name;
      faces({ o: option.set, b, q0, K: { top: .080, low: .083 }, at: (x, y, z) => [x, y, z], hs: 1, head: 0, gear: {}, bone: () => 1, S: n => Math.max(8, Math.round(n * .45) & ~1), fine: .15, M });
      assert.ok(b.pos.length && b.pos.every(Number.isFinite), label);
      let high = -Infinity, gap = Infinity, front = 0;
      for (let i = 0; i < b.pos.length; i += 3) {
        const x = b.pos[i], y = b.pos[i + 1], z = b.pos[i + 2], r = (Math.abs(x / win.W) ** win.m + Math.abs((y - .600) / win.L) ** win.m) ** (1 / win.m);
        if (r <= 1) gap = Math.min(gap, z - (.1055 + .0135 * (1 - .9 * r ** 2 - .1 * r ** 8)));
        high = Math.max(high, y); front = Math.max(front, z);
      }
      assert.ok(gap <= .010 && front > .119, label);
      for (const { set } of Object.values(slots.lights)) {
        const { pos } = paint(lights(win, 1, 0, set.eyes), 'neutral');
        for (let i = 0; i < set.eyes.n; i++) assert.ok(pos.slice(i * pos.length / 2, (i + 1) * pos.length / 2).some((v, j) => j % 3 === 1 && v > high), label);
      }
    }
  }
});

test('the chest instruments scale their fittings with the frame', () => {
  for (const key of ['clock', 'porthole', 'vents', 'wave', 'buttons']) {
    const draw = q => {
      const b = new Bench();
      fronts({ o: { [key]: q }, b, up: y => y, front: 0, chest: 0, S: n => n, fine: .4, M });
      assert.ok(b.pos.length && b.pos.every(Number.isFinite), key);
      return b.pos;
    };
    const small = draw(.7), big = draw(1.25);
    assert.equal(small.length, big.length);
    small.forEach((v, i) => assert.ok(Math.abs((v - small[i % 3]) * 1.25 - (big[i] - big[i % 3]) * .7) < 1e-6, key));
  }
});

test('the mane leaves the roof and shoulders free', () => {
  for (const { set: { skull: q0 } } of Object.values(slots.skull)) {
    const b = new Bench();
    besides({ o: { mane: 1.4, rotor: 1 }, b, q0, at: (x, y, z) => [x, y, z], hs: 1, head: 0, M });
    const y = b.pos.filter((_, i) => i % 3 === 1);
    assert.ok(y.length && Math.min(...y) > .600 - q0.low + .020 && Math.max(...y) < .600 + q0.top * .65);
  }
});

test('the trunk, ears and fan move and close their walk and dance loops', () => {
  const { gear, bones } = M.robot({ unit: .75, machine: { antenna: 0, flag: 0, trunk: 1, sails: 1, fan: 1 } }, .1);
  const ids = [...gear.trunk, ...gear.ears.map(e => e.bone), ...gear.fan.map(e => e.bone)];
  assert.equal(ids.length, 19);
  gear.trunk.forEach((id, i) => assert.equal(bones[id].parent, i ? gear.trunk[i - 1] : gear.head));
  for (const mode of ['walk', 'dance']) {
    const frame = t => {
      const angles = {}, bend = (id, ...a) => { angles[id] = a; };
      gears({ gear, steady: true, mode, t, phase: t, beat: 4 * t, bend, turn: (id, a) => bend(id, ...a) }, 1 / 60, +(mode === 'walk'), +(mode === 'dance'));
      return ids.flatMap(id => angles[id]);
    };
    const start = frame(0), end = frame(1);
    assert.notDeepEqual(frame(.25), start);
    start.forEach((v, i) => assert.ok(Math.abs(v - end[i]) < 1e-9));
  }
});
