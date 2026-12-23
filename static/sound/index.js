// Every sound of the app, made in the browser with Web Audio: no files to load. Nothing sounds before the visitor's first click, and never more than a few things at once.
import { clamp, dice, hiss, note, osc, room, rustle, shape, strike, thump } from './tones.js';
import { PLAIN, call, step, voiceOf } from './voice.js';
import { sixteenth } from './music.js';
import { seedOf } from '../forge3d/score.js';
const AHEAD = 600;       // how far ahead the music is written, in ms: a page that is busy for half a second does not leave a hole in it
const REST = { submit: .25, landed: .06, tap: .05, edit: .08, menu: .06, poke: .28, error: .3, step: .035 }, AIR = { forest: [[420, .5, .012]], swamp: [[230, .8, .014], [900, 3, .003]], desert: [[520, 1.1, .014]], snow: [[760, 1.6, .012]], water: [[190, .6, .03]], cave: [[150, 1.5, .016]], ruins: [[340, 1.2, .011]], volcano: [[58, 1.1, .05], [130, 1.4, .02], [2600, .7, .0012]], studio: [] };

export class Sound {
  constructor() { this.on = true; this.volume = .7; this.voice = PLAIN; this.last = {}; this.landing = 0; this.habitat = null; this.dance = null; this.away = false; }
  get live() { return !!this.ctx && this.on && !this.away; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.away) this.ctx.resume(); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try { this.wire(new AC({ latencyHint: 'interactive' })); this.ctx.resume?.(); } catch { this.ctx = null; return; } this.set({}); this.air(); if (this.dance) this.follow(this.dance);
  }
  // The same wiring for the page and for a test that records into memory.
  wire(ctx) {
    this.ctx = ctx; const soft = ctx.createBiquadFilter(), calm = ctx.createDynamicsCompressor(), wetness = ctx.createGain(); this.master = ctx.createGain(); soft.type = 'highshelf'; soft.frequency.value = 4200; soft.gain.value = -7; calm.threshold.value = -20; calm.ratio.value = 4; calm.attack.value = .004; calm.release.value = .18;
    const hall = room(ctx); wetness.gain.value = .5; hall.connect(wetness); wetness.connect(soft); soft.connect(calm); calm.connect(this.master); this.master.connect(ctx.destination); this.master.gain.value = .8;
    const bus = gain => { const g = ctx.createGain(), w = ctx.createGain(); g.gain.value = gain; w.gain.value = gain; g.connect(soft); w.connect(hall); return { ctx, out: g, wet: w }; }; this.ui = bus(1.25); this.body = bus(1.05); this.feet = bus(1.05); this.place_ = bus(.8); this.bus = bus; this.band = bus(.8);
  }
  set({ on = this.on, volume = this.volume } = {}) { this.on = !!on; this.volume = clamp(volume); if (this.master) this.master.gain.setTargetAtTime(this.on ? this.volume ** 1.5 * 1.1 : 0, this.ctx.currentTime, .03); }
  audio(ms) { return this.ctx.currentTime + (ms - performance.now()) / 1000; }                  // the page's clock on the audio clock
  free(name) { const t = this.ctx.currentTime; if (t - (this.last[name] ?? -9) < (REST[name] ?? .04)) return false; this.last[name] = t; return true; }
  creature(ph) { this.voice = voiceOf(ph, seedOf(ph?.name || ph?.label || '')); }

  play(name, detail = {}) {
    if (name === 'submit') this.landing = 0; if (!this.live || !this.free(name)) return; const S = this.ui, t = this.ctx.currentTime + .005, root = this.voice.root, r = root * 2;
    switch (name) {
      case 'submit': strike(S, t, note(r, 0), .15, { length: .35 }); strike(S, t + .07, note(r, 3), .15, { length: .5 }); rustle(S, t, .3, .04, { from: 500, to: 2200, attack: .12, wet: .3 }); break;
      case 'landed': strike(S, t, note(r, this.landing++ % 9), .19, { length: .6, wet: .35, ring: this.landing % 3 ? 'soft' : 'wood' }); break;                              // each decision is one step up
      case 'forming': this.forming(t, detail.seconds || 9); break;
      case 'reveal': this.hush(t); [0, 2, 4, 5, 7].forEach((s, i) => strike(S, t + i * .045, note(root, s), .13, { length: 1.3, wet: .5, ring: this.voice.ring === 'glass' ? 'glass' : 'soft', pan: (i - 2) * .15 })); thump(S, t, clamp(.3 + this.voice.size * .15), .4, { wet: .3 }); call(this.body, t + .34, this.voice, 'hello', .8); break;
      case 'tap': strike(S, t, note(r, 2), .2, { ring: 'wood', length: .14 }); break;
      case 'edit': this.hush(t); this.change(S, t, detail.kind, r); break;
      case 'undo': strike(S, t, note(r, 4), .12, { length: .2, attack: .03 }); strike(S, t + .09, note(r, 1), .12, { length: .4, attack: .03 }); break;
      case 'menu': strike(S, t, note(r, detail.open === false ? 0 : 3), .17, { ring: 'wood', length: .08 }); break;
      case 'save': rustle(S, t, .03, .12, { from: 2400, to: 1500, attack: .002 }); rustle(S, t + .09, .04, .1, { from: 1500, to: 900, attack: .002 }); strike(S, t + .16, note(r, 2), .12, { length: .5 }); strike(S, t + .25, note(r, 5), .12, { length: .7 }); break;
      case 'error': this.hush(t); thump(S, t, .4, .34); strike(S, t, note(root, 1), .12, { ring: 'wood', length: .2 }); strike(S, t + .14, note(root, 0), .12, { ring: 'wood', length: .3 }); thump(S, t + .14, .5, .34); break;
      case 'poke': call(this.body, t, this.voice, 'poke', clamp(.6 + .5 * (detail.strength ?? .5))); break;
    }
  }
  change(S, t, kind, r) {
    if (kind === 'colour') { for (let i = 0; i < 4; i++) strike(S, t + i * .05, note(r, i + 1), .08, { length: .5, wet: .45 }); return; }
    if (kind === 'material') { rustle(S, t, .5, .035, { from: 1200, to: 3000, q: 2, attack: .2, wet: .5 }); [0, 4, 7].forEach((s, i) => strike(S, t + .1 + i * .07, note(r, s), .09, { ring: 'glass', length: .8, wet: .5 })); return; }
    const pop = (at, from, to, g = .2) => osc(S, at, 'sine', from, to, .16, shape(S, at, g, .006, .03, .09, { wet: .2 }), .1);
    if (kind === 'add') { pop(t, 210, 620); pop(t + .11, 280, 840, .16); strike(S, t + .2, note(r, 4), .12, { length: .6 }); return; } if (kind === 'remove') { pop(t, 620, 170); rustle(S, t + .06, .12, .05, { from: 900, to: 300 }); strike(S, t + .16, note(r, 0), .09, { length: .4 }); return; }
    const o = osc(S, t, 'triangle', 150, 330, .5, shape(S, t, .14, .05, .2, .2, { wet: .25 }), .34); o.frequency.setValueCurveAtTime?.(new Float32Array([330, 352, 318, 340, 330]), t + .345, .15); strike(S, t + .4, note(r, 2), .1, { length: .5 });     // shape: something stretches and settles
  }
  forming(t, seconds) { this.hush(t); const S = this.ui, root = this.voice.root / 2, g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(1500, t + seconds); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .8); f.connect(g); g.connect(S.out); const w = this.ctx.createGain(); w.gain.value = .5; g.connect(w); w.connect(S.wet); const parts = [0, 2, 5].map((s, i) => osc(S, t, 'triangle', note(root, s), note(root, s) * (1 + .002 * i), seconds + 14, f)); hiss(S, t, seconds + 14, f, { from: 500, q: .5 }); this.pad = { g, parts }; }
  hush(t) { const p = this.pad; if (!p) return; this.pad = null; p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, .12); for (const o of p.parts) try { o.stop(t + 1); } catch { /* already over */ } }

  // The place: a breath of wind or water, and now and then one small event.
  place(habitat) { this.habitat = habitat; if (this.ctx) this.air(); }
  air() {
    const t = this.ctx.currentTime; if (this.breeze) { const old = this.breeze; old.g.gain.setTargetAtTime(0, t, .4); setTimeout(() => old.nodes.forEach(n => { try { n.stop(); } catch { /* gone */ } }), 2500); this.breeze = null; } clearTimeout(this.chance); const beds = AIR[this.habitat]; if (!beds?.length) return;
    const g = this.ctx.createGain(), nodes = []; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.5); g.connect(this.place_.out);
    for (const [f, q, level] of beds) { const l = this.ctx.createGain(), slow = this.ctx.createOscillator(), deep = this.ctx.createGain(), n = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(); l.gain.value = level * 3; n.buffer = noiseOf(this.ctx); n.loop = true; n.playbackRate.value = .8; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; slow.frequency.value = .09 + f / 9000; deep.gain.value = f * .35; slow.connect(deep); deep.connect(b.frequency); n.connect(b); b.connect(l); l.connect(g); n.start(); slow.start(); nodes.push(n, slow); }
    this.breeze = { g, nodes }; const again = () => { this.chance = setTimeout(() => { if (this.live && !document.hidden && this.ctx.state === 'running') this.event(this.ctx.currentTime + .02); again(); }, 5000 + 9000 * Math.random()); this.chance?.unref?.(); }; again();
  }
  event(t) {
    const S = this.place_, r = Math.random; switch (this.habitat) {
      case 'cave': strike(S, t, 900 + 500 * r(), .06, { length: .2, wet: 1 }); break; case 'water': for (let i = 0; i < 4; i++) osc(S, t + i * .09, 'sine', 320 + 90 * i, 520 + 130 * i, .1, shape(S, t + i * .09, .035, .01, .02, .05, { wet: .3 })); break;
      case 'forest': for (let i = 0; i < 3; i++) osc(S, t + i * .16, 'sine', 1750 + 300 * r(), 2150, .12, shape(S, t + i * .16, .02, .015, .03, .06, { wet: .7, pan: .5 })); break; case 'swamp': for (let i = 0; i < 2; i++) osc(S, t + i * .22, 'triangle', 105, 140, .16, shape(S, t + i * .22, .05, .01, .06, .07, { wet: .4, pan: -.4 })); break;
      // Lava: fat slow bubbles, and now and then a crackle as something cools.
      case 'volcano': for (let i = 0, d = 0; i < 2 + 2 * r(); i++, d += .3 + .4 * r()) { const f = 62 + 40 * r(); osc(S, t + d, 'sine', f, f * 2.1, .3, shape(S, t + d, .075, .03, .09, .12, { wet: .25, pan: r() - .5 }), .22); rustle(S, t + d + .18, .05, .012, { type: 'lowpass', from: 700, to: 300, wet: .2 }); } for (let i = 0; i < 4 + 5 * r(); i++) rustle(S, t + .3 + 3 * r(), .012 + .02 * r(), .02 + .02 * r(), { from: 1500 + 1800 * r(), q: 1.4, attack: .001, wet: .25, pan: r() - .5 }); break;
      case 'ruins': strike(S, t, 330, .03, { ring: 'metal', length: 1.2, wet: .9 }); break; }
  }

  // The movement: feet, pokes and the band.
  connect(viewer) {
    viewer.on?.('step', e => { if (this.live && this.free('step')) step(this.feet, Math.max(this.ctx.currentTime, this.audio(e.at ?? performance.now())), this.voice, { ...e, ground: e.ground || this.habitat || 'studio' }); }); viewer.on?.('poke', e => this.play('poke', e));
    viewer.on?.('move', e => { if (e.playing === 'dance' && e.score) this.follow(e); else this.stop(); });
  }
  follow({ score, start }) {
    const from = this.dance?.score && this.beats ? start : -1; if (from > performance.now() + 30) { clearTimeout(this.later); this.until = start; this.coming = { score, start }; this.later = setTimeout(() => this.follow({ score, start: start }), Math.max(0, start - performance.now() - 40)); return; }      // another style: the old one plays to its bar line
    this.stop(); this.coming = null; this.dance = { score, start }; if (!this.ctx || this.away) return; const gap = 15000 / score.bpm; let k = Math.max(0, Math.ceil((performance.now() - start) / gap));
    const tick = () => { if (!this.dance || this.dance.start !== start) return; const now = performance.now(); if (!this.live) { k = Math.max(k, Math.ceil((now - start) / gap)); return; } if ((now - start) / gap - k > 2) k = Math.ceil((now - start) / gap); for (let n = 0; n < 24 && start + k * gap < now + AHEAD && !(this.until > start && start + k * gap >= this.until - 5); n++, k++) sixteenth(this.band, score, k, start, this.voice, ms => this.audio(ms)); };
    tick(); this.beats = setInterval(tick, 40); this.beats.unref?.();
  }
  // The music ends with the dance, at once: also the notes that are already on their way. The next dance gets a clean channel.
  stop() { if (this.dance) this.silence(); this.dance = this.coming = null; }
  silence() {
    clearInterval(this.beats); clearTimeout(this.later); this.beats = this.until = null; const old = this.band, t = this.ctx?.currentTime; if (!old) return;
    for (const g of [old.out, old.wet]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .02); } setTimeout(() => { old.out.disconnect(); old.wet.disconnect(); }, 200).unref?.(); this.band = this.bus(.8);
  }
  // Another tab is in front, or the page is being left: nothing sounds. The dance goes on by the clock, so its music comes back in step.
  hide(away) { if (this.away === away) return; this.away = away; if (away) { this.silence(); this.ctx?.suspend?.(); } else { this.ctx?.resume?.(); if (this.dance) this.follow(this.coming || this.dance); } }
}
import { noise as noiseOf } from './tones.js';
export const sound = new Sound();
