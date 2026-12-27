// ============================================================
// AUDIO — every sound in the game, made on the spot (Web Audio, no files)
// ============================================================
//
//   beds      a place's air: wind, surf, a cavern, embers, a low brass drone. Each is a LAYER that always runs
//             and only its loudness changes, so one place cross-fades into the next (bedFor(scene, mood))
//   hands     loops driven by what is in use: a stream's bubbling, a flame jet, wind, a glide, stone under foot,
//             and the hum of the acting element: a steady chord when it's trained, a wobbling one while it's wild
//   foley     one-shots answering EventBus: thump and gravel, splash and hiss, crackle and whoosh, chime, ice
//   music     the place's own piece, with as much of the orchestra as what is happening asks for (Score.js, D-053)
//   voice     a line of dialogue ticks at its speaker's own pitch
//
// The context starts on the first touch or key (browsers insist). Nothing here changes the game: it listens.
// One system for the page: Game.js attaches a scene to it and detaches on leaving; the title has a bed too.
//
// Tuning: data/sound.js. Decisions: D-018, D-021. `?mute` in the address silences it.
//
//   audio.attach({ id, mood, player, cam, … }) → detach()      audio.update(dt)      audio.duck(paused)
// ============================================================

import { EventBus, EV } from '../core/EventBus.js';
import { Settings } from '../core/Settings.js';
import { pieceFor } from '../data/music.js';
import { Score } from './Score.js';
import { SOUND as S, LAYERS, BEDS, BY_MOOD, BY_SCENE, CHORD, VOICE, impactVoice, falloff } from '../data/sound.js';

export function bedFor(id, mood) {
    if (mood === 'rotunda') return 'rotunda';
    if (['cistern', 'forge', 'skyreach', 'saltmere', 'title'].includes(id)) return BY_SCENE[id];
    return BY_MOOD[mood] || BY_SCENE[id] || 'fields';
}

const rnd = (a, b) => a + Math.random() * (b - a);

class AudioSystem {
    constructor() {
        this.ctx = null; this.on = false;
        this.voices = 0;
        this.game = null; this.off = [];
        this.bed = 'title'; this.sparse = {};
        this.loops = {}; this.ticks = null; this.beatT = 0;
        this.t = 0;
        this.last = {}; this.played = {};        // when each last sounded (S.gap); how often it was really heard
        this.muted = typeof location !== 'undefined' && /[?&]mute(=|&|$)/.test(location.search);
        this.count = {};                         // how often each sound played (tests)
        if (typeof window === 'undefined') return;
        const go = () => this.unlock();
        for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, go, { capture: true, passive: true });
        document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
        Settings.on((k, v) => { if (k === 'volume') this._volume(v); if (k === 'music' && this.score) this.score.volume = v; });
    }

    // ---- the desk -------------------------------------------------------------------------------

    /** Start (the first touch). Safe to call again. */
    unlock() {
        if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        let c;
        try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
        c.resume?.();
        this.master = c.createGain(); this.master.gain.value = 0;
        const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.release.value = 0.2;
        this.meter = c.createAnalyser(); this.meter.fftSize = 8192;
        this.master.connect(comp); comp.connect(this.meter); this.meter.connect(c.destination);
        const bus = g => { const n = c.createGain(); n.gain.value = g; n.connect(this.master); return n; };
        this.beds = bus(S.bus.beds); this.hands = bus(S.bus.hands); this.sfx = bus(S.bus.sfx); this.ui = bus(S.bus.ui); this.hush = 1;
        // A short hall for things to ring in.
        const len = c.sampleRate * 1.8 | 0, ir = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
        this.hall = c.createConvolver(); this.hall.buffer = ir;
        const wet = c.createGain(); wet.gain.value = 0.35; this.hall.connect(wet); wet.connect(this.master);
        // Two seconds of noise, white and brown: everything airy, wet or burning is cut from it.
        const n = c.sampleRate * 2; this.white = c.createBuffer(1, n, c.sampleRate); this.brown = c.createBuffer(1, n, c.sampleRate);
        const w = this.white.getChannelData(0), b = this.brown.getChannelData(0); let last = 0;
        for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5; }
        for (let i = 0; i < 2000; i++) { const k = i / 2000; w[n - 2000 + i] = w[n - 2000 + i] * (1 - k) + w[i] * k; b[n - 2000 + i] = b[n - 2000 + i] * (1 - k) + b[i] * k; }      // no click at the seam
        this._layers();
        this.on = true;
        this._volume(Settings.get('volume'));
        this.setBed(this.bed, 0.6);
        this.score = new Score(c, this.master, this.hall); this.score.volume = Settings.get('music');
        this.score.play(this.tune ?? null);
    }

    _volume(v) { if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : v * (this.ducked ? 0.3 : 1), this.ctx.currentTime, 0.15); }
    /** The menu is open: everything steps back. */
    duck(v) { this.ducked = v; this._volume(Settings.get('volume')); }
    /** The loudest moment of the last sixth of a second, 0..1 (tests: a slow frame rate mustn't miss a short sound). */
    level() {
        if (!this.ctx) return 0;
        const a = new Float32Array(this.meter.fftSize), n = 1024; this.meter.getFloatTimeDomainData(a);
        let top = 0;
        for (let i = 0; i < a.length; i += n) { let e = 0; for (let k = i; k < i + n; k++) e += a[k] * a[k]; top = Math.max(top, Math.sqrt(e / n)); }
        return top;
    }

    // ---- loops ----------------------------------------------------------------------------------

    _loop(name, build, out = this.hands) {
        const g = this.ctx.createGain(); g.gain.value = 0; g.connect(out);
        this.loops[name] = { g, v: 0, ...build(g) };
    }
    _src(buf, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 1.5); return s; }
    _filter(type, f, q = 0.7) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
    _lfo(param, hz, depth, type = 'sine') { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return { o, g }; }
    _osc(type, f, g = 1, to = null) { const o = this.ctx.createOscillator(), a = this.ctx.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a); if (to) a.connect(to); o.start(); return o; }
    /** Bring a loop to loudness `v`. */
    _set(name, v, tau = 0.12) { const l = this.loops[name]; if (!l || Math.abs(l.v - v) < 0.004) return; l.v = v; l.g.gain.setTargetAtTime(v, this.ctx.currentTime, tau); }

    _layers() {
        const noise = (buf, type, f, q, rate = 1) => g => { const s = this._src(buf, rate), fl = this._filter(type, f, q); s.connect(fl); fl.connect(g); return { fl }; };
        const B = this.beds;
        // Beds.
        this._loop('wind', g => { const s = this._src(this.white), f = this._filter('bandpass', 420, 0.6), a = this.ctx.createGain(); a.gain.value = 0.16; s.connect(f); f.connect(a); a.connect(g); this._lfo(f.frequency, 0.09, 180); this._lfo(a.gain, 0.13, 0.07); return {}; }, B);
        this._loop('howl', g => { const s = this._src(this.white); for (const [q, hz, sw, at] of [[14, 520, 160, 0.07], [18, 830, 240, 0.11]]) { const f = this._filter('bandpass', hz, q), a = this.ctx.createGain(); a.gain.value = 0.5; s.connect(f); f.connect(a); a.connect(g); this._lfo(f.frequency, at, sw); this._lfo(a.gain, at * 1.7, 0.35); } return {}; }, B);
        this._loop('surf', g => { const s = this._src(this.white), f = this._filter('lowpass', 900, 0.4), a = this.ctx.createGain(); a.gain.value = 0.16; s.connect(f); f.connect(a); a.connect(g); this._lfo(a.gain, 0.11, 0.13); this._lfo(f.frequency, 0.11, 500); const r = this._src(this.brown), rg = this.ctx.createGain(); rg.gain.value = 0.35; r.connect(rg); rg.connect(g); return {}; }, B);
        this._loop('cave', g => { const s = this._src(this.brown, 0.6), f = this._filter('lowpass', 240, 1); s.connect(f); f.connect(g); this._osc('sine', 55, 0.12, g); this._osc('sine', 82.6, 0.05, g); return {}; }, B);
        this._loop('embers', g => { const s = this._src(this.brown), f = this._filter('lowpass', 520, 0.5), a = this.ctx.createGain(); a.gain.value = 0.6; s.connect(f); f.connect(a); a.connect(g); this._lfo(a.gain, 3.1, 0.16); this._lfo(a.gain, 7.3, 0.1); return {}; }, B);
        this._loop('brass', g => { const f = this._filter('lowpass', 260, 2); f.connect(g); for (const [hz, v] of [[55, 0.2], [55.4, 0.2], [82.5, 0.12], [110.3, 0.07]]) this._osc('sawtooth', hz, v, f); this._lfo(f.frequency, 0.07, 120); return {}; }, B);
        this._loop('pad', g => { const f = this._filter('lowpass', 900, 0.5); f.connect(g); f.connect(this.hall); const os = [146.8, 220, 293.7, 370].map((hz, i) => this._osc(i % 2 ? 'triangle' : 'sine', hz, 0.055, f)); os.forEach((o, i) => this._lfo(o.detune, 0.1 + i * 0.04, 7)); return { os }; }, B);
        this._loop('forge', g => { const s = this._src(this.brown, 0.8), f = this._filter('lowpass', 340, 1.4), a = this.ctx.createGain(); a.gain.value = 0.7; s.connect(f); f.connect(a); a.connect(g); this._lfo(a.gain, 0.35, 0.3); return {}; }, B);
        this._loop('crickets', g => { const a = this.ctx.createGain(); a.gain.value = 0.0; a.connect(g); this._osc('sine', 4300, 0.03, a); this._osc('sine', 4620, 0.018, a); this._lfo(a.gain, 13, 0.5, 'square'); this._lfo(a.gain, 0.7, 0.4, 'square'); return {}; }, B);
        // Hands.
        this._loop('stream', g => { const s = this._src(this.white), a = this.ctx.createGain(); a.gain.value = 0.5; for (const [hz, sw, at] of [[700, 260, 5.3], [1250, 420, 8.1]]) { const f = this._filter('bandpass', hz, 6); s.connect(f); f.connect(a); this._lfo(f.frequency, at, sw); } a.connect(g); return {}; });
        this._loop('jet', g => { const s = this._src(this.white), f = this._filter('bandpass', 480, 0.6), a = this.ctx.createGain(); a.gain.value = 0.5; s.connect(f); f.connect(a); a.connect(g); this._lfo(a.gain, 17, 0.15); const b = this._src(this.brown); b.connect(g); return {}; });
        this._loop('gale', noise(this.white, 'bandpass', 900, 1.6));
        this._loop('glide', noise(this.white, 'bandpass', 620, 0.9));
        this._loop('rumble', noise(this.brown, 'lowpass', 190, 1, 0.7));
        this._loop('fire', g => { const s = this._src(this.brown, 1.3), f = this._filter('bandpass', 420, 0.5), a = this.ctx.createGain(); a.gain.value = 0.9; s.connect(f); f.connect(a); a.connect(g); this._lfo(a.gain, 6.1, 0.3); this._lfo(a.gain, 9.7, 0.2); return {}; });
        this._loop('hold', g => ({ osc: this._osc('triangle', 220, 1, g) }));
        this._loop('hum', g => { const f = this._filter('lowpass', 1400, 0.5); f.connect(g); const os = CHORD.earth.map((hz, i) => this._osc(i ? 'sine' : 'triangle', hz, 0.09, f)); const wob = os.map((o, i) => this._lfo(o.detune, 5.1 + i * 1.7, 0)); return { os, wob }; });
    }

    /** Cross-fade to a place's air (BEDS). */
    setBed(name, tau = 1.6) {
        const b = BEDS[name] || BEDS.fields;
        this.bed = name;
        this.sparse = Object.fromEntries(Object.entries(b.sparse || {}).map(([k, s]) => [k, { every: s, t: rnd(0.3, s) }]));
        if (this.on) for (const l of LAYERS) this._set(l, b[l] || 0, tau);
    }

    /** The piece for here (data/music.js PIECES), or null for none. */
    setTune(name) { this.tune = name; this.score?.play(name); }
    /** How bad it is, 0..3 (Score.js): what is after you, whether you are at it, and how it goes. */
    _danger() {
        const G = this.game, L = G?.lab; if (!L || G.vitals?.dead) return 0;
        const last = f => f && f.hp < 0.35, me = L.hero;
        if (L.field) { if (!L.threat || L.hush) return 0; const at = L.on || this.t - (this.struckAt ?? -9) < 6; return !at ? 1 : L.fighters.some(f => f.boss) || last(me) ? 3 : 2; }
        return L.over || L.against?.passive || L.versus?.waiting ? 1 : last(me) || last(L.target) ? 3 : 2;
    }
    // A fight that has been one, and is over: a few notes to say how it went.
    _outcome(dt) {
        const L = this.game?.lab, d = this.score.wantLevel; if (!L) return;
        if (d >= 2) { this.fought = (this.fought || 0) + dt; this.overT = 0; return; }
        if (!(this.fought > 0)) return;
        if (L.field ? L.threat && !this.game.vitals.dead : !L.over) { if (!L.field) this.fought = 0; return; }
        if ((this.overT = (this.overT || 0) + dt) < 0.25) return;
        const won = L.field ? !this.game.vitals.dead : L.over.won; if (this.fought > 3 || !L.field) this.score.sting(won ? 'won' : 'lost');
        this.fought = 0;
    }

    // ---- one-shots --------------------------------------------------------------------------------

    _play(node, gain, dur, { pan = 0, wet = 0, bus = this.sfx, attack = 0.004, at = 0 } = {}) {
        const c = this.ctx, t = c.currentTime + at, g = c.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(attack + 0.02, dur));
        let out = g;
        if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p); out = p; }
        out.connect(bus);
        if (wet) { const w = c.createGain(); w.gain.value = wet; out.connect(w); w.connect(this.hall); }
        this.voices++;
        node.onended = () => { this.voices--; g.disconnect(); if (out !== g) out.disconnect(); };
        node.stop(t + dur + 0.05);
        return g;
    }
    /** A burst of noise swept from f0 to f1. */
    noise(gain, dur, f0, f1 = f0, o = {}) {
        if (!this.on || this.voices >= S.voices || gain < 0.004) return;
        const c = this.ctx, t = c.currentTime + (o.at || 0), s = c.createBufferSource(), f = this._filter(o.type || 'bandpass', f0, o.q ?? 0.8);
        s.buffer = o.brown ? this.brown : this.white; s.loop = true;
        f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        s.connect(f); s.start(t, Math.random() * 1.8);
        f.connect(this._play(s, gain, dur, o));
    }
    /** A note gliding from f0 to f1; `fm` makes it glassy. */
    tone(gain, dur, f0, f1 = f0, o = {}) {
        if (!this.on || this.voices >= S.voices || gain < 0.004) return;
        const c = this.ctx, t = c.currentTime + (o.at || 0), s = c.createOscillator();
        s.type = o.type || 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * (o.bend || 1));
        if (o.fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f0 * o.fm; mg.gain.setValueAtTime(f0 * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.7); m.connect(mg); mg.connect(s.frequency); m.start(t); m.stop(t + dur); }
        s.start(t);
        let n = s; if (o.lp) { const f = this._filter('lowpass', o.lp, 1); s.connect(f); n = f; }
        n.connect(this._play(s, gain, dur, o));
    }

    /** How loud and which side a sound at (x, z) is, from where the hero stands and the camera looks. */
    _place(x, z) {
        const p = this.game?.player?.position;
        if (!p || x === undefined) return { k: 1, pan: 0 };
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), y = this.game.cam?.yaw || 0;
        return { k: falloff(d), pan: d < 1 ? 0 : (dx * Math.cos(y) - dz * Math.sin(y)) / Math.max(6, d) * 0.8 };
    }

    /** A named sound, at a place, `s` how strong 0..1. */
    hit(name, s = 1, x, z, voice = S.impact.thud) {
        this.count[name] = (this.count[name] || 0) + 1;
        if (!this.on) return;
        const { k, pan } = this._place(x, z), v = s * k, o = { pan }, r = rnd(0.92, 1.08);
        if (v < 0.01 || this.ctx.currentTime - (this.last[name] ?? -9) < S.gap) return;
        this.last[name] = this.ctx.currentTime; this.played[name] = (this.played[name] || 0) + 1;
        switch (name) {
        // Earth: a filtered thump, then gravel.
        case 'thump': this.tone(0.7 * v, voice.decay, voice.hi * r, voice.lo, o); this.noise(0.5 * v, 0.22, 420, 90, { ...o, type: 'lowpass', brown: true }); this._gravel(v, o); break;
        case 'rise': this.noise(0.5 * v, 0.7, 90, 260, { ...o, type: 'lowpass', brown: true, attack: 0.12 }); this.tone(0.35 * v, 0.6, 46, 74, { ...o, attack: 0.1 }); this._gravel(v * 0.8, o); break;
        case 'crack': this.noise(0.55 * v, 0.09, 2600, 700, o); this.tone(0.4 * v, 0.2, 190 * r, 60, o); this._gravel(v, o); break;
        case 'grab': this.tone(0.22 * v, 0.18, 150 * r, 210, o); this.noise(0.12 * v, 0.12, 500, 900, o); break;
        case 'throw': this.noise(0.3 * v, 0.26, 420, 1500, { ...o, q: 1.4, attack: 0.03 }); break;
        case 'catch': this.tone(0.5 * v, 0.7, 392, 392, { ...o, wet: 0.5, fm: 1.41 }); this.tone(0.6 * v, 0.2, 130, 50, o); break;
        case 'slam': this.tone(0.95 * v, 0.6, 92, 26, o); this.noise(0.8 * v, 0.5, 700, 60, { ...o, type: 'lowpass', brown: true, wet: 0.35 }); this._gravel(1, o); break;
        // Water.
        case 'splash': this.noise(0.5 * v, 0.45, 1500 * r, 380, { ...o, q: 0.6 }); for (let i = 0; i < 4; i++) this.tone(0.1 * v, 0.09, rnd(500, 1100), rnd(1200, 1900), { ...o, at: rnd(0.04, 0.3) }); break;
        case 'draw': for (let i = 0; i < 5; i++) this.tone(0.12 * v, 0.1, rnd(380, 700), rnd(800, 1400), { ...o, at: i * 0.05 }); break;
        case 'wave': this.noise(0.8 * v, 1.9, 260, 1300, { ...o, type: 'lowpass', attack: 0.5, wet: 0.3 }); this.tone(0.4 * v, 1.2, 52, 36, { ...o, attack: 0.3 }); break;
        case 'hiss': this.noise(0.3 * v, 0.9, 5200, 2600, { ...o, type: 'highpass', attack: 0.02 }); break;
        // Fire.
        case 'ignite': this.noise(0.4 * v, 0.5, 240, 1200, { ...o, brown: true, attack: 0.05, type: 'lowpass' }); this.noise(0.18 * v, 0.3, 900, 2200, { ...o, attack: 0.06 }); break;
        case 'whoosh': this.noise(0.5 * v, 0.5, 300, 1400 * r, { ...o, attack: 0.05, q: 0.7 }); break;
        case 'boom': this.tone(0.9 * v, 0.7, 82, 28, o); this.noise(0.8 * v, 0.7, 1600, 90, { ...o, type: 'lowpass', wet: 0.4 }); break;
        // Air.
        case 'gust': this.noise(0.55 * v, 0.55, 500, 2300 * r, { ...o, q: 2.2, attack: 0.06 }); this.tone(0.1 * v, 0.7, 880, 1320, { ...o, wet: 0.6, attack: 0.08 }); break;
        case 'vault': this.noise(0.45 * v, 0.35, 700, 2600, { ...o, q: 2 }); this.tone(0.16 * v, 0.6, 587, 880, { ...o, wet: 0.6 }); break;
        case 'cyclone': this.noise(0.6 * v, 1.2, 240, 1600, { ...o, q: 3, attack: 0.4, wet: 0.2 }); break;
        // Ice, glass, bells.
        case 'freeze': for (let i = 0; i < 4; i++) this.tone(0.14 * v, 0.7, rnd(1500, 3200), undefined, { ...o, fm: 2.76, at: i * 0.05, wet: 0.5 }); break;
        // Lightning: the crack of it, then the sky; and one spark. Crystal: struck glass.
        case 'thunder': this.noise(0.75 * v, 0.07, 7000, 1800, { ...o, type: 'highpass' }); this.noise(0.8 * v, 1.3, 900, 70, { ...o, type: 'lowpass', brown: true, attack: 0.01 }); this.tone(0.5 * v, 0.5, 120 * r, 34, o); break;
        case 'spark': for (let i = 0; i < 3; i++) this.noise(rnd(0.12, 0.3) * v, 0.035, rnd(3500, 7000), 2200, { ...o, at: i * 0.028, type: 'highpass' }); this.tone(0.07 * v, 0.08, 1900 * r, 700, { ...o, type: 'sawtooth' }); break;
        case 'crystal': for (const [i, f] of [1568, 2093, 2637, 3136].entries()) this.tone(0.1 * v, 0.6, f * r, undefined, { ...o, fm: 3.4, at: i * 0.03, wet: 0.5 }); break;
        case 'shatter': this.noise(0.35 * v, 0.2, 6000, 2600, { ...o, type: 'highpass' }); for (let i = 0; i < 6; i++) this.tone(0.12 * v, rnd(0.25, 0.7), rnd(1800, 4800), undefined, { ...o, fm: 1.7, at: rnd(0, 0.16), wet: 0.4 }); break;
        case 'chime': { const n = [587, 660, 880, 988, 1175][Math.random() * 5 | 0]; this.tone(0.07 * v, 2.2, n, n, { ...o, pan: rnd(-0.6, 0.6), wet: 0.8, fm: 2.01, bus: this.beds }); break; }
        case 'ping': this.tone(0.06 * v, 1.6, rnd(1800, 3600), undefined, { pan: rnd(-0.7, 0.7), wet: 0.8, fm: 2.76, bus: this.beds }); break;
        case 'bell': for (const [m, g] of [[1, 0.16], [2.01, 0.08], [2.76, 0.05], [5.4, 0.02]]) this.tone(g * v, 4.5 / Math.sqrt(m), 174 * m, undefined, { pan: 0.3, wet: 0.7, bus: this.beds }); break;
        // Small lives.
        case 'bird': { const f = rnd(2200, 3600), p = rnd(-0.7, 0.7); for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) this.tone(0.035 * v, 0.09, f * rnd(0.9, 1.1), f * rnd(0.8, 1.4), { pan: p, at: i * 0.13, wet: 0.3, bus: this.beds }); break; }
        case 'gull': { const p = rnd(-0.7, 0.7); for (let i = 0; i < 3; i++) this.tone(0.05 * v, 0.28, 1500, 900, { pan: p, at: i * 0.34, type: 'triangle', wet: 0.4, bus: this.beds }); break; }
        case 'drip': this.tone(0.14 * v, 0.12, rnd(700, 1500), rnd(1500, 2400), { pan: rnd(-0.7, 0.7), wet: 1, bus: this.beds }); break;
        case 'crackle': this.noise(rnd(0.08, 0.3) * v, 0.03, rnd(1500, 4500), 900, { pan: rnd(-0.6, 0.6), bus: this.beds }); break;
        case 'creature': this.tone(0.2 * v, 0.3, 210 * r, 120, { ...o, type: 'sawtooth', lp: 900 }); break;
        case 'dying': this.tone(0.25 * v, 0.6, 260 * r, 70, { ...o, type: 'sawtooth', lp: 700, wet: 0.2 }); break;
        case 'shriek': this.tone(0.3 * v, 1.1, 1400, 620, { ...o, type: 'sawtooth', lp: 2600, wet: 0.7, attack: 0.05 }); this.tone(0.2 * v, 1.0, 2110, 900, { ...o, type: 'square', lp: 2200, wet: 0.5, attack: 0.08 }); break;
        // The body.
        case 'step': this.noise(0.1 * v, 0.07, 300 * r, 140, { type: 'lowpass', brown: true, ...o }); break;
        case 'hurt': this.tone(0.4, 0.25, 160, 70, { type: 'triangle' }); this.noise(0.25, 0.15, 900, 300); break;
        case 'heart': this.tone(0.7 * v, 0.16, 62, 40, { attack: 0.01 }); this.tone(0.5 * v, 0.18, 56, 36, { at: 0.2, attack: 0.01 }); break;
        // Story and menus.
        case 'resonance': for (const [i, f] of [110, 165, 220, 277, 330, 440].entries()) this.tone(0.11, 4.6, f, undefined, { at: i * 0.35, attack: 0.9, wet: 0.8, bus: this.ui, type: i % 2 ? 'triangle' : 'sine' }); break;
        case 'level': for (const [i, f] of [196, 247, 294, 392].entries()) this.tone(0.14, 1.5, f, undefined, { at: i * 0.1, attack: 0.07, type: 'sawtooth', lp: 1100, wet: 0.5, bus: this.ui }); break;
        case 'checkpoint': this.tone(0.08, 0.9, 587, undefined, { bus: this.ui, wet: 0.6 }); this.tone(0.08, 1.1, 880, undefined, { bus: this.ui, wet: 0.6, at: 0.12 }); break;
        case 'charm': this.tone(0.14, 2.4, 1319, undefined, { bus: this.ui, fm: 2.01, wet: 0.8 }); break;
        case 'menu': this.tone(0.07, 0.09, 520, 640, { bus: this.ui }); break;
        case 'died': this.tone(0.4, 2.2, 110, 41, { bus: this.ui, type: 'triangle', wet: 0.6 }); break;
        case 'alarm': for (let i = 0; i < 3; i++) this.tone(0.18 * v, 0.3, 740, 560, { ...o, type: 'square', lp: 1500, at: i * 0.36 }); break;
        }
    }
    _gravel(v, o) { for (let i = 0; i < 5; i++) this.noise(0.13 * v, 0.04, rnd(1400, 3800), 900, { ...o, at: rnd(0.05, 0.38) }); }

    // ---- what the game says ------------------------------------------------------------------------

    _listen() {
        const on = (type, f) => this.off.push(EventBus.on(type, f)), h = (n, s, e) => this.hit(n, s, e?.x, e?.z);
        const E = id => { const o = this.game?.world?.objects?.get(id); return o ? { x: o.item.x, z: o.item.z } : null; };
        on(EV.IMPACT, e => { const iv = impactVoice(e.mass || 1, e.speed); if (iv.loud < S.impact.quiet) return; this.hit(e.element === 'fire' ? 'whoosh' : e.element === 'water' ? 'splash' : 'thump', iv.loud, e.x, e.z, iv); });      // heavier lands lower
        on(EV.EXPLOSION, e => h('boom', 1, e.pos)); on(EV.FIRESTORM, e => { h('boom', 0.9, e); h('cyclone', 1, e); });
        on(EV.SPLASH, e => h('splash', Math.min(1, 0.4 + e.strength * 0.4), e)); on(EV.WATER_DRAWN, e => h('draw', 1, E(e.id)));
        on(EV.EARTH_RAISED, e => h('rise', 1, e)); on(EV.EARTH_PULLED, e => { h('crack', 0.7, e); });
        on(EV.STONE_CAUGHT, () => h('catch')); on(EV.OBJECT_GRABBED, e => h('grab', e.element === 'earth' ? 1 : 0.5));
        on(EV.OBJECT_THROWN, e => h(e.element === 'fire' ? 'whoosh' : 'throw', 0.9));
        on(EV.PIECE_BROKEN, e => h('crack', 0.6, e.pos)); on(EV.FIRE_STARTED, e => h('ignite', 0.8, E(e.id)));
        on(EV.FIRE_OUT, e => { if (e.doused) h('hiss', 0.7, E(e.id)); }); on(EV.LAVA_COOLED, () => h('hiss')); on(EV.LAVA, e => { h('boom', 0.5, e); h('hiss', 0.5, e); });
        on(EV.WIND, e => h('gust', e.kind === 'gust' ? 1 : 0.3)); on(EV.ICE, e => h('freeze', 1, e)); on(EV.FROZEN, () => h('freeze', 0.8)); on(EV.ICE_BROKEN, e => h('shatter', 1, e));
        on(EV.MUD, e => h('splash', 0.5, e)); on(EV.LANDED, e => h('thump', 0.25 + e.k * 0.6)); on(EV.GLIDE, e => { if (e.on) h('gust', 0.4); });
        on(EV.MOBILITY, e => {
            if (e.kind === 'slam') { if (e.phase === 'land') h('slam', 0.6 + (e.k || 0) * 0.4); else h('throw'); return; }
            if (e.on) h({ vault: 'vault', surf: 'rise', slide: 'draw', dash: 'boom', launch: 'rise' }[e.kind], e.kind === 'dash' ? 0.45 : 0.9);
        });
        on(EV.COMBO, e => { const n = { wave: 'wave', cyclone: e.on ? 'cyclone' : 'gust', spear: 'freeze', steam: 'hiss', brick: 'crack', meteor: e.phase === 'crash' ? 'boom' : 'whoosh', obsidian: 'hiss' }[e.kind]; if (n) h(n, 1, e); });
        on(EV.CREATURE, e => { if (e.to === 'dead') h('dying', 1, E(e.id)); else if (['threw', 'split', 'shift'].includes(e.to)) h('creature', 0.7); else if (e.to === 'shieldbroken') h('crack'); });
        on(EV.CREATURE_HIT, e => { if (e.dmg > 4) h('creature', Math.min(1, 0.3 + e.dmg / 40)); });
        on(EV.HURT, () => h('hurt')); on(EV.DIED, () => h('died')); on(EV.ALARM, e => h('alarm', 1, e)); on(EV.LANDMARK, () => h('slam'));
        on(EV.STRUCTURE_STATE, e => { if (e.to === 'Collapsed') { h('slam', 0.7, E(e.id)); } });
        on(EV.DOOR, () => h('grab', 0.7)); on(EV.PLATE, () => h('thump', 0.5)); on(EV.FORGE, e => h(e.to === 'lit' ? 'ignite' : 'crack'));
        on(EV.STONE_TOUCHED, () => h('resonance')); on(EV.GROWTH, () => h('level')); on(EV.CHARM, () => h('charm'));
        on(EV.CHECKPOINT, () => { if (this.t > 2) h('checkpoint'); });
        on(EV.SURGE_COMING, e => { this.surge = e.secs; this.beatT = 0; }); on(EV.SURGE, e => h({ fire: 'boom', earth: 'slam', water: 'wave', air: 'gust' }[e.el]));
        on(EV.SOUND, e => h(e.name, e.k ?? 1, e)); on(EV.MOOD, e => { this.setBed(bedFor(this.game.id, e.name)); this.setTune(pieceFor(this.game.id, e.name)); });
        on(EV.CREATURE_HIT, () => { this.struckAt = this.t; }); on(EV.LEARNED, () => this.score?.sting('learned'));
        on(EV.SAY, e => this._speak(e));
    }

    // A line of dialogue: soft ticks at the speaker's pitch while the words appear (Hud types them at `cps`).
    _speak({ who, line, cps = 42 }) {
        if (!who) { this.ticks = null; return; }
        const key = who.toLowerCase(); let base = VOICE[key] || Object.entries(VOICE).find(([k]) => key.includes(k))?.[1];
        if (!base) { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0; base = 120 + Math.abs(h) % 140; }
        this.ticks = { base, line, i: 0, t: 0, cps };
    }

    /** A scene begins: listen to it. `game`: { id, mood, player, cam, world, … } (Game.js's systems). */
    attach(game) {
        this.detach();
        this.game = game; this.t = 0; this.surge = 0; this.ducked = false;
        this._listen();
        this.setBed(bedFor(game.id, game.mood)); this.setTune(pieceFor(game.id, game.mood)); this.struckAt = -9; this.fought = 0;
        if (this.on) this._volume(Settings.get('volume'));
        return () => { if (this.game === game) this.detach(); };
    }
    detach() {
        this.off.forEach(f => f()); this.off = []; this.game = null; if (this.score) this.score.danger = 0; this.ticks = null;
        if (this.on) for (const l of ['stream', 'jet', 'gale', 'glide', 'rumble', 'fire', 'hum', 'hold']) this._set(l, 0, 0.2);
        if (this.on && this.hush < 1) { this.hush = 1; for (const b of ['beds', 'hands']) this[b].gain.setTargetAtTime(S.bus[b], this.ctx.currentTime, S.duck.release); }
    }

    update(dt) {
        this.t += dt;
        for (const [k, s] of Object.entries(this.sparse)) if ((s.t -= dt) <= 0) { s.t = s.every * rnd(0.5, 1.6); this.hit(k); }
        const T = this.ticks;
        if (T) {
            T.t += dt;
            const to = Math.min(T.line.length, T.t * T.cps | 0);
            for (; T.i < to; T.i++) if (T.i % 3 === 0 && /\w/.test(T.line[T.i])) { this.count.tick = (this.count.tick || 0) + 1; this.tone(0.055, 0.05, T.base * rnd(0.94, 1.1), undefined, { type: 'triangle', bus: this.ui, lp: 1400 }); }
            if (T.i >= T.line.length) this.ticks = null;
        }
        const G = this.game;
        if (this.score) { this.score.danger = this._danger(); this._outcome(dt); this.score.hush = !!(G?.story?.talking || G?.talk?.busy); this.score.update(dt); }
        if (!this.on || !G?.player) return;
        const P = G.player, m = G.moves, it = G.intent, busy = it && !['idle', 'done'].includes(it.state), wild = busy && G.prog.wild(it.element);
        this._set('stream', G.water?.stream ? 0.5 : 0); this._set('jet', G.jet?.on ? 0.42 : 0); this._set('gale', it?.state === 'wind' || G.combos?.cyclone ? 0.3 : 0);
        this._set('glide', P.gliding ? 0.28 : 0, 0.3); this._set('rumble', m?.surfing ? 0.7 : m?.sliding ? 0.3 : 0);
        if ((this._ft = (this._ft || 0) - dt) <= 0) { this._ft = 0.3; this._set('fire', this._fires(), 0.4); }
        if (this.loops.embers.v > 0.05 || this.loops.fire.v > 0.05) { if (Math.random() < dt * 9 * Math.max(this.loops.embers.v, this.loops.fire.v)) this.hit('crackle'); }
        // The hum of what is in use: steady when it's yours, wobbling while it's wild.
        const hum = this.loops.hum;
        if (busy && this._el !== it.element) { this._el = it.element; hum.os.forEach((o, i) => o.frequency.setTargetAtTime((CHORD[it.element] || CHORD.earth)[i], this.ctx.currentTime, 0.05)); }
        if (busy && this._wild !== wild) { this._wild = wild; hum.wob.forEach((w, i) => w.g.gain.setTargetAtTime(wild ? 60 + i * 35 : 4, this.ctx.currentTime, 0.1)); }
        this._set('hum', busy ? 0.4 : 0, 0.15);
        // The hold ring: a tone that rises as it fills.
        const ring = it?.ring?.();
        if (ring) { const [a, b] = S.hold[ring.element] || S.hold.earth; this.loops.hold.osc.frequency.setTargetAtTime(a + (b - a) * ring.progress, this.ctx.currentTime, 0.03); }
        this._set('hold', ring ? S.hold.gain * (0.5 + 0.5 * ring.progress) : 0, 0.03);
        // Dialogue: the place and the hands step back, so the words are clear.
        const hush = G.story?.talking || G.talk?.busy ? S.duck.to : 1;
        if (hush !== this.hush) {
            this.hush = hush;
            for (const b of ['beds', 'hands']) this[b].gain.setTargetAtTime(S.bus[b] * hush, this.ctx.currentTime, hush < 1 ? S.duck.attack : S.duck.release);
        }
        // Steps, and the heart: before a surge, and near death.
        if (P.grounded && !m?.surfing && !m?.sliding && P.speed > 1 && (this.stepD = (this.stepD || 0) + P.speed * dt) > 2.1) { this.stepD = 0; this.hit(P.water ? 'draw' : 'step', P.water ? 0.25 : 1); }
        const low = G.vitals && G.vitals.health < 30 && !G.vitals.dead;
        if (this.surge > 0) this.surge -= dt;
        if ((this.surge > 0 || low) && (this.beatT -= dt) <= 0) { this.beatT = this.surge > 0 ? 0.42 : 1; this.hit('heart', this.surge > 0 ? 1 : 0.6); }
    }

    get ready() { return this.on && this.ctx.state === 'running'; }
    /** What the probes read. */
    stats() { return { state: this.ctx?.state || 'none', played: { ...this.played }, voices: this.voices, loops: Object.fromEntries(Object.entries(this.loops).map(([k, l]) => [k, +l.v.toFixed(3)])), duck: this.hush ?? 1 }; }

    // How much is burning near by: 0..0.6.
    _fires() {
        const p = this.game.player.position; let v = 0;
        for (const f of this.game.fire?.flammables?.values() || []) if (f.burning) { const q = f.thing.pos?.(); if (q) v += 1 / (1 + ((q.x - p.x) ** 2 + (q.z - p.z) ** 2) / 60); }
        return Math.min(0.6, v * 0.09);
    }
}

export const audio = new AudioSystem();
