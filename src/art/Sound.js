// ============================================================
// SOUND — the game's voice, synthesised (no audio files)
// ============================================================
//
// Like Juice, Sound listens to the game's events and answers them with feel,
// never with rules. It adds nothing to the game state and nothing to the
// frame budget beyond a few parameter writes: the browser mixes on its own
// audio thread.
//
//   one-shots  impacts (thud + crunch by mass and speed), cracks, blasts,
//              splashes, gusts, ice, hurt, landings, doors, a chime when a
//              lesson ends or a checkpoint is reached (the music hook)
//   loops      fire crackle (by how much is burning), the water stream,
//              wind, the glide, and the hold ring's tone that rises as it fills
//   ambience   a quiet bed per kingdom (data/sound.js amb)
//   ducking    loops and ambience drop under dialogue
//   space      every one-shot is panned by where it is against the camera,
//              and fades with distance from the hero
//
// iOS rule: audio starts only inside a touch. The first pointerdown, touchend
// or key unlocks the shared AudioContext; leaving the page suspends it and
// coming back resumes it. `?mute` in the address silences everything.
// Tuning: data/sound.js. Decision: D-018.
// ============================================================

import { EventBus, EV } from '../core/EventBus.js';
import { SOUND as S, impactVoice, falloff } from '../data/sound.js';

// ---- the shared context: one per page, unlocked once ----------------------------------------

let ctx = null, out = null, noiseBuf = null, unlocked = false;
const bus = {};

function _context() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
    out = ctx.createGain();
    out.gain.value = /[?&]mute(=|&|$)/.test(location.search) ? 0 : S.master;
    out.connect(comp); comp.connect(ctx.destination);
    for (const k of Object.keys(S.bus)) { bus[k] = ctx.createGain(); bus[k].gain.value = S.bus[k]; bus[k].connect(out); }
    const n = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
}

function _unlock() {
    const c = _context();
    if (!c) return;
    if (c.state !== 'running') c.resume().catch(() => {});
    if (!unlocked) {
        // A one-sample silent buffer played inside the touch is what iOS needs to let audio out.
        const src = c.createBufferSource();
        src.buffer = c.createBuffer(1, 1, c.sampleRate);
        src.connect(c.destination); src.start(0);
        unlocked = true;
    }
}

if (typeof window !== 'undefined') {
    for (const type of ['pointerdown', 'touchend', 'keydown']) addEventListener(type, _unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) ctx.suspend().catch(() => {});
        else if (unlocked) ctx.resume().catch(() => {});
    });
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- the game's sound ------------------------------------------------------------------------

export class Sound {
    /**
     * @param o.hero    the player (position)
     * @param o.camera  the three.js camera (for left and right)
     * @param o.region  the scene's kingdom (data/sound.js amb)
     * @param o.fire, o.water, o.air, o.intent, o.story, o.talk   read each frame for the loops
     */
    constructor(o) {
        Object.assign(this, { hero: o.hero, camera: o.camera, fire: o.fire, water: o.water, air: o.air, intent: o.intent, story: o.story, talk: o.talk });
        this.region = o.region || 'default';
        this.voices = [];
        this.last = new Map();       // kind → when it last played (S.gap)
        this.played = {};            // kind → count (stats, the probe)
        this.loops = null;           // made on the first frame the context runs
        this.want = { fire: 0, stream: 0, wind: 0, glide: 0, hold: 0, duck: 1 };
        this.gliding = false;
        this.popT = 0;
        const I = (type, fn) => EventBus.on(type, e => { try { fn(e); } catch (err) { console.error('[Sound]', type, err); } });
        this.off = [
            I(EV.IMPACT, e => e.element === 'water' ? this.splash(this._at(e), Math.min(1, (e.speed || 8) / 14)) : this.impact(this._at(e), e.mass, e.speed)),
            I(EV.SPLASH, e => this.splash(this._at(e), e.strength ?? 1)),
            I(EV.WATER_DRAWN, () => this.splash(null, 0.35)),
            I(EV.PIECE_BROKEN, e => e.cause !== 'environment' && this.crack(e.pos || null, e.burned ? 0.5 : 1)),
            I(EV.TARGET_DOWN, () => this.crack(null, 1)),
            I(EV.EXPLOSION, e => this.blast(e.pos || null, 1)),
            I(EV.FIRESTORM, e => this.blast(this._at(e), 1.2)),
            I(EV.LANDMARK, () => this.blast(null, 1.4)),
            I(EV.EARTH_RAISED, e => this.rumble(this._at(e), 1)),
            I(EV.EARTH_PULLED, e => this.rumble(this._at(e), 0.6)),
            I(EV.STONE_CAUGHT, () => this.caught()),
            I(EV.OBJECT_GRABBED, e => this.grab(e.element)),
            I(EV.OBJECT_THROWN, e => this.whoosh(e.speed)),
            I(EV.FIRE_STARTED, e => (e.cause === 'player' || e.cause === 'wild' || e.cause === 'surge') && this.ignite(1)),
            I(EV.OBJECT_HEATED, () => this.ignite(0.45)),
            I(EV.FIRE_OUT, e => !e.burnedOut && this.hiss(null, 1)),
            I(EV.LAVA_COOLED, () => this.hiss(null, 0.8)),
            I(EV.MOLTEN, () => this.rumble(null, 0.4)),
            I(EV.LAVA, e => this.squelch(this._at(e), 1)),
            I(EV.MUD, e => this.squelch(this._at(e), 0.8)),
            I(EV.WIND, e => e.kind === 'gust' && this.gust(1)),
            I(EV.ICE, e => this.ice(this._at(e), 1)),
            I(EV.FROZEN, () => this.ice(null, 0.5)),
            I(EV.ICE_BROKEN, () => this.shatter()),
            I(EV.SURGE, e => this.surge(e.el, this._at(e))),
            I(EV.CREATURE_HIT, e => this.impact(null, 0.6, 6 + Math.min(10, e.dmg || 0))),
            I(EV.HURT, e => this.hurt(Math.min(1, (e.amount || 10) / 30))),
            I(EV.LANDED, e => this.land(e.k)),
            I(EV.DOOR, () => this.door()),
            I(EV.TOO_HEAVY, () => this.strain()),
            I(EV.FORGE, e => e.to === 'lit' ? this.chime(0.75) : this.crack(null, 1.2)),
            I(EV.LESSON, e => e.step === 'done' && this.chime(1)),
            I(EV.CHECKPOINT, () => this.chime(0.8)),
            I(EV.DIED, () => this.strain(2.2)),
            I(EV.GLIDE, e => { this.gliding = !!e.on; }),
        ];
    }

    get ready() { return !!ctx && ctx.state === 'running'; }

    // ---- building blocks -------------------------------------------------------------------

    _at(e) { return e && e.x != null ? { x: e.x, y: e.y ?? this.hero.position.y, z: e.z } : null; }

    /** Start a voice at a place (or at the hero): a gain → panner → sfx bus, or null if it wouldn't be heard. */
    _voice(kind, at, gain = 1, gap = S.gap) {
        if (!this.ready) return null;
        const now = ctx.currentTime;
        if (now - (this.last.get(kind) ?? -99) < gap) return null;
        let level = gain, pan = 0;
        if (at) {
            const h = this.hero.position;
            const dx = at.x - h.x, dz = at.z - h.z, d = Math.hypot(dx, dz);
            level *= falloff(d);
            if (d > 0.5) {
                const m = this.camera.matrixWorld.elements;       // column 0: the camera's right
                pan = clamp((dx * m[0] + dz * m[2]) / d, -1, 1) * S.pan;
            }
        }
        if (level < 0.01) return null;
        this.last.set(kind, now);
        this.played[kind] = (this.played[kind] || 0) + 1;
        const g = ctx.createGain(); g.gain.value = level;
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (p) { p.pan.value = pan; g.connect(p); p.connect(bus.sfx); } else g.connect(bus.sfx);
        const v = { g, p, t: now, end: now, srcs: [] };
        this.voices.push(v);
        while (this.voices.length > S.voices) this._drop(this.voices.shift());
        return v;
    }

    _drop(v) {
        for (const s of v.srcs) { try { s.stop(); } catch (e) { /* already stopped */ } }
        try { v.g.disconnect(); v.p?.disconnect(); } catch (e) { /* gone */ }
    }

    _env(v, node, t0, dur, gain, attack = 0.004) {
        const e = ctx.createGain();
        e.gain.setValueAtTime(0.0001, t0);
        e.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
        e.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
        node.connect(e); e.connect(v.g);
        v.end = Math.max(v.end, t0 + attack + dur + 0.02);
    }

    _finish(src, v) {
        v.srcs.push(src);
        src.onended = () => {
            if (ctx.currentTime < v.end - 0.01) return;
            const i = this.voices.indexOf(v);
            if (i >= 0) this.voices.splice(i, 1);
            try { v.g.disconnect(); v.p?.disconnect(); } catch (e) { /* gone */ }
        };
    }

    /** A tone gliding from f0 to f1 over dur. */
    _tone(v, type, f0, f1, dur, gain, delay = 0, attack) {
        const t0 = ctx.currentTime + delay;
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f0, t0);
        if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
        this._env(v, o, t0, dur, gain, attack);
        o.start(t0); o.stop(t0 + dur + 0.05);
        this._finish(o, v);
    }

    /** Noise through a filter whose frequency sweeps from f0 to f1 over dur. */
    _noise(v, filter, f0, f1, q, dur, gain, delay = 0, attack) {
        const t0 = ctx.currentTime + delay;
        const src = ctx.createBufferSource(); src.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = filter; f.Q.value = q;
        f.frequency.setValueAtTime(f0, t0);
        if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
        src.connect(f);
        this._env(v, f, t0, dur, gain, attack);
        src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
        this._finish(src, v);
    }

    // ---- the one-shots (each is public so the probe and the editor can play it) ------------

    impact(at, mass = 1, speed = S.impact.speedRef) {
        const iv = impactVoice(mass, speed);
        const v = this._voice('impact', at, iv.loud);
        if (!v) return;
        const I = S.impact;
        this._tone(v, 'sine', iv.hi, iv.lo, iv.decay, I.thud.gain);
        this._noise(v, 'lowpass', I.crunch.cutoff, I.crunch.cutoff * 0.4, 0.7, I.crunch.decay, I.crunch.gain * (0.5 + 0.5 * Math.min(1, mass)));
    }
    land(k = 0.5) {
        const v = this._voice('land', null, 0.35 + 0.65 * clamp(k, 0, 1));
        if (!v) return;
        this._tone(v, 'sine', S.land.hi, S.land.lo, S.land.decay, S.land.gain);
        this._noise(v, 'lowpass', 600, 200, 0.6, 0.12, 0.25);
    }
    grab(element = 'earth') {
        const v = this._voice('grab', null, 1);
        if (!v) return;
        const f = S.grab[element] || S.grab.earth;
        this._tone(v, element === 'earth' ? 'triangle' : 'sine', f, f * 0.85, S.grab.decay, S.grab.gain);
    }
    whoosh(speed = 10) {
        const v = this._voice('throw', null, clamp(speed / 16, 0.3, 1));
        if (!v) return;
        this._noise(v, 'bandpass', S.throw.from, S.throw.to, 1.4, S.throw.time, S.throw.gain, 0, 0.05);
    }
    caught() {
        const v = this._voice('caught', null, 1);
        if (!v) return;
        this._tone(v, 'sine', S.caught.hi, S.caught.lo, S.caught.decay, S.caught.gain);
        this._noise(v, 'lowpass', 700, 300, 0.7, 0.1, 0.3);
    }
    crack(at, k = 1) {
        const v = this._voice('crack', at, k);
        if (!v) return;
        this._noise(v, 'bandpass', S.crack.band, S.crack.band * 0.6, 2.5, S.crack.decay, S.crack.gain);
        this._tone(v, 'square', 240, 160, 0.03, 0.12);
    }
    blast(at, k = 1) {
        const v = this._voice('blast', at, Math.min(1, k));
        if (!v) return;
        this._noise(v, 'lowpass', S.blast.cutoff * k, 80, 0.5, S.blast.decay * k, S.blast.gain);
        this._tone(v, 'sine', S.blast.sub * 1.4, S.blast.sub * 0.6, S.blast.decay * 0.7 * k, 0.8);
    }
    rumble(at, k = 1) {
        const v = this._voice('rumble', at, k);
        if (!v) return;
        const R = S.rumble;
        this._noise(v, 'lowpass', R.cutoff, R.cutoff * 0.6, 0.8, R.time * k, R.gain, 0, 0.06);
        this._tone(v, 'triangle', R.sub, R.sub * 0.8, R.time * k, R.gain * 0.6, 0, 0.05);
    }
    ignite(k = 1) {
        const v = this._voice('ignite', null, k);
        if (!v) return;
        this._noise(v, 'lowpass', S.ignite.from, S.ignite.to, 0.8, S.ignite.time, S.ignite.gain, 0, 0.06);
    }
    hiss(at, k = 1) {
        const v = this._voice('hiss', at, k);
        if (!v) return;
        this._noise(v, 'highpass', S.hiss.band, S.hiss.band * 1.4, 0.7, S.hiss.decay, S.hiss.gain, 0, 0.02);
    }
    splash(at, k = 1) {
        const v = this._voice('splash', at, clamp(k, 0.2, 1));
        if (!v) return;
        const W = S.splash;
        this._noise(v, 'bandpass', W.from, W.to, 1.1, W.time, W.gain);
        for (let i = 0; i < W.blips; i++) {
            const f = 500 + Math.random() * 700;
            this._tone(v, 'sine', f, f * 1.6, 0.06, W.gain * 0.25, 0.04 + i * 0.05 + Math.random() * 0.03);
        }
    }
    gust(k = 1) {
        const v = this._voice('gust', null, k);
        if (!v) return;
        this._noise(v, 'bandpass', S.gust.from, S.gust.to, 0.9, S.gust.time, S.gust.gain, 0, 0.07);
    }
    ice(at, k = 1) {
        const v = this._voice('ice', at, k);
        if (!v) return;
        S.ice.notes.forEach((f, i) => this._tone(v, 'sine', f, f, S.ice.decay, S.ice.gain, i * 0.045));
    }
    shatter() {
        const v = this._voice('shatter', null, 1);
        if (!v) return;
        this._noise(v, 'highpass', S.shatter.band, S.shatter.band, 0.8, S.shatter.decay, S.shatter.gain);
        S.ice.notes.forEach((f, i) => this._tone(v, 'sine', f * 1.12, f, 0.12, S.ice.gain * 0.6, i * 0.02));
    }
    squelch(at, k = 1) {
        const v = this._voice('squelch', at, k);
        if (!v) return;
        this._noise(v, 'lowpass', S.squelch.from * 3, S.squelch.to * 3, 2, S.squelch.time, S.squelch.gain);
        this._tone(v, 'sine', S.squelch.from, S.squelch.to, S.squelch.time, S.squelch.gain * 0.5);
    }
    surge(el, at) {
        if (el === 'earth') this.rumble(at, 0.8);
        else if (el === 'fire') this.ignite(1);
        else if (el === 'water') this.splash(at, 1);
        else this.gust(1);
    }
    hurt(k = 0.5) {
        const v = this._voice('hurt', null, 0.5 + 0.5 * k);
        if (!v) return;
        this._tone(v, 'sine', S.hurt.hi, S.hurt.lo, S.hurt.decay, S.hurt.gain);
    }
    door() {
        const v = this._voice('door', null, 1);
        if (!v) return;
        for (let i = 0; i < S.door.knocks; i++) this._noise(v, 'bandpass', S.door.band, S.door.band * 0.8, 3, 0.07, S.door.gain, i * S.door.gap);
    }
    strain(len = 1) {
        const v = this._voice('strain', null, 0.8);
        if (!v) return;
        this._tone(v, 'triangle', 72, 58, 0.5 * len, 0.35, 0, 0.08);
    }
    /** The music hook: a lesson ends, a forge is lit, a checkpoint. A soft rising fifth. */
    chime(k = 1) {
        const v = this._voice('chime', null, k, 1.5);   // a lesson's end and its checkpoint come together: one chime
        if (!v) return;
        S.chime.notes.forEach((f, i) => this._tone(v, 'sine', f, f, S.chime.decay, S.chime.gain, i * 0.14, 0.02));
    }

    // ---- loops and ambience (made once the context runs) --------------------------------------

    _loop(type, f, q, wobble) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(flt); flt.connect(g);
        const parts = [src];
        if (wobble) {
            // A slow LFO on the filter, so the loop breathes instead of hissing flat.
            const lfo = ctx.createOscillator(); lfo.frequency.value = wobble;
            const depth = ctx.createGain(); depth.gain.value = f * 0.35;
            lfo.connect(depth); depth.connect(flt.frequency); lfo.start();
            parts.push(lfo);
        }
        src.start(0, Math.random() * 1.5);
        return { g, flt, parts, cur: 0 };
    }

    _makeLoops() {
        const L = S.loops;
        this.loops = {
            fire: this._loop('bandpass', L.fire.band, L.fire.q, 0),
            stream: this._loop('bandpass', L.stream.band, L.stream.q, L.stream.wobble),
            wind: this._loop('bandpass', L.wind.band, L.wind.q, L.wind.wobble),
            glide: this._loop('bandpass', L.glide.band, L.glide.q, L.glide.wobble),
        };
        for (const l of Object.values(this.loops)) l.g.connect(bus.loops);
        // The hold ring's tone.
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 220;
        const g = ctx.createGain(); g.gain.value = 0;
        o.connect(g); g.connect(bus.loops); o.start();
        this.loops.hold = { g, osc: o, parts: [o], cur: 0 };
        // The kingdom's bed.
        const A = S.amb[this.region] || S.amb.default;
        const bed = this._loop('lowpass', A.cutoff, 0.5, 0.07);
        bed.g.connect(bus.amb);
        bed.g.gain.setTargetAtTime(A.gain, ctx.currentTime, 1.5);
        this.loops.bed = bed;
        if (A.hum) {
            const h = ctx.createOscillator(); h.frequency.value = A.hum;
            const hg = ctx.createGain(); hg.gain.value = 0;
            h.connect(hg); hg.connect(bus.amb); h.start();
            hg.gain.setTargetAtTime(A.gain * 0.25, ctx.currentTime, 2);
            this.loops.hum = { g: hg, parts: [h], cur: 0 };
        }
    }

    _set(l, v, tc = 0.06) {
        if (Math.abs(v - l.cur) < 0.005) return;
        l.cur = v;
        l.g.gain.setTargetAtTime(v, ctx.currentTime, tc);
    }

    update(dt) {
        if (!this.ready) return;
        if (!this.loops) this._makeLoops();
        const L = S.loops;
        const burning = this.fire?.burningCount?.() ?? 0;
        const fireLevel = Math.min(L.fire.max, burning * L.fire.per);
        this._set(this.loops.fire, fireLevel, 0.4);
        // Crackle pops on top of the bed, more of them the more is burning.
        if (fireLevel > 0) {
            this.popT -= dt;
            if (this.popT <= 0) {
                this.popT = Math.random() * 2 / (L.fire.pops * fireLevel / L.fire.max + 0.5);
                const v = this._voice('pop', null, 0.4 + Math.random() * 0.4);
                if (v) this._noise(v, 'highpass', 2500 + Math.random() * 2500, 3000, 1, 0.025, 0.35);
            }
        }
        this._set(this.loops.stream, this.water?.stream ? L.stream.gain : 0);
        this._set(this.loops.wind, this.air?.wind ? L.wind.gain : 0);
        this._set(this.loops.glide, this.gliding ? L.glide.gain : 0, 0.2);
        const r = this.intent?.ring?.();
        const H = this.loops.hold;
        if (r) {
            const [a, b] = L.hold[r.element] || L.hold.earth;
            H.osc.frequency.setTargetAtTime(a + (b - a) * r.progress, ctx.currentTime, 0.03);
        }
        this._set(H, r ? L.hold.gain * (0.5 + 0.5 * r.progress) : 0, 0.03);
        // Dialogue: everything but the one-shots steps back.
        const talking = !!(this.story?.talking || this.talk?.busy);
        const duck = talking ? S.duck.to : 1;
        if (duck !== this.want.duck) {
            this.want.duck = duck;
            const tc = talking ? S.duck.attack : S.duck.release;
            bus.loops.gain.setTargetAtTime(S.bus.loops * duck, ctx.currentTime, tc);
            bus.amb.gain.setTargetAtTime(S.bus.amb * duck, ctx.currentTime, tc);
        }
    }

    /** What the probe reads. */
    stats() {
        const lv = {};
        if (this.loops) for (const [k, l] of Object.entries(this.loops)) lv[k] = +l.cur.toFixed(3);
        return { state: ctx?.state || 'none', played: { ...this.played }, voices: this.voices.length, loops: lv, duck: this.want.duck };
    }

    dispose() {
        this.off.forEach(f => f());
        for (const v of this.voices) this._drop(v);
        this.voices.length = 0;
        if (this.loops) for (const l of Object.values(this.loops)) {
            for (const p of l.parts) { try { p.stop(); } catch (e) { /* stopped */ } }
            try { l.g.disconnect(); } catch (e) { /* gone */ }
        }
        this.loops = null;
        if (ctx && bus.loops) { bus.loops.gain.value = S.bus.loops; bus.amb.gain.value = S.bus.amb; }
    }
}
