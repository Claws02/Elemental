// ============================================================
// SCORE — the music, played as you play (D-053)
// ============================================================
//
// data/music.js says what every kingdom's piece is and Compose.js writes it out bar by bar; this has it played, a
// little ahead of the clock, by the instruments (Instruments.js) as they come from the baker. How much of the
// orchestra is in it follows what is happening:
//
//   0  walking about      a tune, then quiet for a while, then it again with more of them
//   1  something means you harm    drums, low strings; the tune waits
//   2  you are fighting it         the horns take the tune up
//   3  the worst of it             a boss, or nearly done for: everyone
//
// Up at once, on the next half beat; down again only when it has been over for a while, with a few notes to say so.
// The fight is the same piece in the same key at the same pace, so nothing ever cuts.
// ============================================================
import { MUSIC as M, PIECES, STINGS } from '../data/music.js';
import { INSTRUMENTS, parts, bake } from './Instruments.js';
import { barsOf, beat, read, semis, tone, write } from './Compose.js';

const hzOf = midi => 440 * 2 ** ((midi - 69) / 12);
const START = { flute: 0.07, horn: 0.06, choir: 0.35, strings: 0.16, low: 0.05, glass: 0.12 }, END = { flute: 0.14, horn: 0.16, choir: 0.8, strings: 0.45, low: 0.14, glass: 0.7 };

export class Score {
    /** `out`: where it goes; `hall`: what it rings in. */
    constructor(ctx, out, hall) {
        this.ctx = ctx; this.bus = ctx.createGain(); this.bus.gain.value = M.vol; this.bus.connect(out);
        this.wet = ctx.createGain(); this.wet.gain.value = M.hall; this.wet.connect(hall); this.hall = hall;
        this.kit = new Map(); this.want = new Set(); this.queue = [];             // name → [{ hz, buffer }]
        this.level = 0; this.wantLevel = 0; this.since = 99; this.live = 0; this.notes = 0; this.lanes = {}; this.name = null; this.sung = [];
        try {
            this.baker = new Worker(new URL('./Baker.js', import.meta.url), { type: 'module' });
            this.baker.onmessage = e => { const j = this.job; this.job = null; if (j) this._have(j, e.data.data); };
            this.baker.onerror = () => { this.baker = null; if (this.job) { this.queue.unshift(this.job); this.job = null; } };          // no thread for it: one at a time here
        } catch (e) { this.baker = null; }
    }

    // ---- the instruments ------------------------------------------------------------------------------------------
    _need(names) { for (const n of names) if (!this.want.has(n)) { this.want.add(n); this.queue.push(...parts([n])); } }
    _bake() {
        if (this.job || !this.queue.length) return;
        const j = this.queue.shift(), rate = this.ctx.sampleRate;
        if (this.baker) { this.job = j; this.baker.postMessage({ id: 0, ...j, rate }); } else this._have(j, bake(j.name, j.hz, rate));
    }
    _have({ name, hz }, data) { const b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate); b.copyToChannel(data, 0); if (!this.kit.has(name)) this.kit.set(name, []); this.kit.get(name).push({ hz, buffer: b }); }
    get ready() { return !this.queue.length && !this.job; }

    // ---- what is on -------------------------------------------------------------------------------------------------
    /** Play the piece `name` (null: nothing). The same one goes on where it was. */
    play(name) {
        if (name === this.name) return;
        const old = this.lanes, t = this.ctx.currentTime;
        for (const l of Object.values(old)) { l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, 0.7); setTimeout(() => { l.g.disconnect(); l.send.disconnect(); }, 5000); }
        this.lanes = {}; this.name = name; this.p = name ? PIECES[name] : null; this.bars = this.p ? barsOf(this.p) : []; this.bar = 0; this.pending = []; this.sleep = 0;
        this.next = 0; this.first = true;
        if (!this.p) return;
        this._need([...new Set(Object.values(this.p.parts).flatMap(q => q.of === 'drums' ? Object.keys(q.drums) : [q.by]).concat(['horn', 'drum', 'swell', 'low', 'bell', 'tom']))]);
        for (let [k, q] of Object.entries(this.p.parts)) {
            const g = this.ctx.createGain(), pan = this.ctx.createStereoPanner?.(), send = this.ctx.createGain();
            q = q.of === 'tune' ? { ...q, vol: q.vol * 1.35 } : q;          // the tune over everything
            g.gain.value = 0; send.gain.value = q.of === 'drums' ? 0.35 : q.by === 'low' ? 0.2 : 1; let n = g; if (pan) { pan.pan.value = q.pan || 0; g.connect(pan); n = pan; } n.connect(this.bus); n.connect(send); send.connect(this.wet);
            this.lanes[k] = { g, send, q, on: false };
        }
    }
    /** How bad it is now, 0..3. */
    set danger(v) { this.wantLevel = v; }

    _levels(dt) {
        const least = this.p?.least || 0, want = Math.max(least, this.wantLevel), was = this.level;
        if (this.wantLevel > 0) this.since = 0; else this.since += dt;
        if (want > was) { this.level = want; if (was < 1 && want >= 1) { this.sleep = 0; if (this.quiet) { this.next = 0; this.pending = []; this.bar = 0; } this.sting('danger'); } }
        else if (want < was && (want > 0 || this.since > M.calm)) this.level = want;
    }
    _in(q, b) { return this.level >= (q.from || 0) && this.level <= (q.to ?? 3) && (!q.pass || this.level > 0 || q.pass.includes(b.pass)); }

    // ---- playing ------------------------------------------------------------------------------------------------------
    /** Every frame. */
    update(dt) {
        this._bake();
        if (!this.p || (this.ctx.state !== 'running' && !this.offline)) return;
        this._levels(dt);
        const t = this.ctx.currentTime, beat1 = 60 / this.p.bpm;
        for (const l of Object.values(this.lanes)) { const on = this._in(l.q, this.bars[this.now ?? 0] || this.bars[0]); if (on !== l.on) { l.on = on; l.g.gain.setTargetAtTime(on ? l.q.vol : 0, t, on ? 0.12 : 0.9); } }
        if (this.sleep > 0) { this.quiet = true; if ((this.sleep -= dt) > 0) return; this.next = 0; }
        if (this.first && !this.ready) return;                    // the first time, all of them come in together
        this.quiet = false; this.first = false;
        if (!this.next || this.next < t - 0.6) { this.next = t + 0.12; this.pending = []; }          // (the phone was asleep: from here, not all at once)
        // The bar that comes next, written out; and what of it falls due.
        while (this.next < t + M.ahead) {
            const b = this.bars[this.bar], at = this.next; this.now = this.bar;
            for (const [k, q] of Object.entries(this.p.parts)) {
                if (q.of === 'drums') { for (const lv of [this.level]) this.pending.push({ at, k, drums: true, b, lv }); }
                else for (const n of write(this.p, q, b)) this.pending.push({ at: at + n.at * beat1, secs: n.beats * beat1, n, k, b });
            }
            this.next = at + this.p.beats * beat1; this.bar++;
            if (this.bar >= this.bars.length) { this.bar = 0; if (this.level === 0 && this.p.rest) { this.sleepAfter = this.next; } }
        }
        const left = [];
        for (const e of this.pending) {
            if (e.drums) {          // by the beat, as loud as it is by then
                for (let i = 0; i < this.p.beats; i++) left.push({ at: e.at + i * beat1, k: e.k, b: e.b, i, drum1: true }); continue;
            }
            if (e.at > t + 0.2) { left.push(e); continue; }
            const l = this.lanes[e.k]; if (!l || !this._in(l.q, e.b)) continue;
            if (e.drum1) { for (const n of beat(this.p, l.q, e.b, this.level)) if (n.at >= e.i - 1e-6 && n.at < e.i + 1 - 1e-6) this.note(n.inst, 0, e.at + (n.at - e.i) * beat1, 1, n.v * (0.9 + 0.2 * Math.random()), l.g); }
            else this.note(e.n.inst, this.p.key + e.n.semi, e.at, e.secs, e.n.v * (0.92 + 0.16 * Math.random()), l.g, e.k);
        }
        this.pending = left;
        if (this.sleepAfter && t > this.sleepAfter - 0.3) { this.sleepAfter = 0; if (this.level === 0) { this.sleep = this.p.rest * (0.7 + 0.6 * Math.random()); this.pending = []; } }
        if (this.level > 0) this.sleepAfter = 0;
    }
    /** One note of `name` at `midi`, from `at` for `secs`, `v` loud. */
    note(name, midi, at, secs, v, out, lane = '') {
        const kit = this.kit.get(name), I = INSTRUMENTS[name]; if (!kit?.length || this.live >= M.voices) return;
        const c = this.ctx, hz = midi ? hzOf(midi) : 0, near = hz ? kit.reduce((a, b) => Math.abs(Math.log(b.hz / hz)) < Math.abs(Math.log(a.hz / hz)) ? b : a) : kit[0];
        const t = Math.max(c.currentTime + 0.005, at + (midi ? Math.random() * 0.012 : 0)), g = c.createGain(), go = (offset = 0, k = 1, det = 0) => {
            const s = c.createBufferSource(); s.buffer = near.buffer; s.playbackRate.value = (hz ? hz / near.hz : 1) * 2 ** (det / 1200); s.loop = !!I.loop; s.connect(g); s.start(t, offset * near.buffer.duration); return s;
        };
        const s = go(I.loop ? Math.random() : 0), G = g.gain; g.connect(out); this.live++; this.notes++; if (this.sung.length < 4000) this.sung.push([+t.toFixed(3), name, midi, +secs.toFixed(2), lane]);
        let end;
        if (I.loop) {
            const quick = secs < 0.45, a = quick ? 0.018 : Math.min(START[name] || 0.05, secs * 0.4), r = quick ? 0.09 : END[name] || 0.2;
            G.setValueAtTime(0, t); G.linearRampToValueAtTime(v, t + a);
            if (!quick) G.setTargetAtTime(v * 0.82, t + a, secs * 0.5); G.setTargetAtTime(0, t + secs * 0.94, r / 3); end = t + secs + r * 1.6;
            // A player leans into a long note.
            if ((name === 'flute' || name === 'horn') && secs > 0.7) { const o = c.createOscillator(), d = c.createGain(); o.frequency.value = 4.9 + Math.random() * 0.6; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(name === 'flute' ? 13 : 6, t + Math.min(0.9, secs * 0.6)); o.connect(d); d.connect(s.detune || s.playbackRate); if (s.detune) { o.start(t); o.stop(end); } }
        } else { G.setValueAtTime(v, t); end = t + near.buffer.duration / s.playbackRate.value; if (secs < 60 && name !== 'bell' && midi) { G.setTargetAtTime(0, t + Math.max(secs, 0.5), 0.35); end = Math.min(end, t + Math.max(secs, 0.5) + 1.6); } }
        s.stop(end); s.onended = () => { this.live--; g.disconnect(); };
    }
    /** A few notes for a moment (data/music.js STINGS), in the key of what is on. */
    sting(id) {
        const S = STINGS[id], t = this.ctx.currentTime + 0.05, q = 0.5, p = this.p || PIECES.title; if (!S || this.stung > t - 1.2) return; this.stung = t;
        this._need([S.by, 'drum', 'swell']);
        if (!this.stingBus) { this.stingBus = this.ctx.createGain(); this.stingBus.connect(this.bus); this.stingBus.connect(this.wet); }
        for (const n of read(S.notes)) this.note(S.by, p.key + semis(p.scale, n.step, n.oct + (S.oct || 0), n.alt), t + n.at * q, n.beats * q, S.vol, this.stingBus, 'sting');
        if (S.chord) for (const i of [0, 1, 2, 3]) this.note('strings', p.key + tone(p.scale, 1, i), t + 0.75, 2.4, S.vol * 0.4, this.stingBus, 'sting');
        for (const d of S.drums || []) this.note('drum', 0, t + d * q, 1, S.vol, this.stingBus);
    }
    /** `k` 0..1 of its loudness. */
    set volume(k) { this.vol = k; this._loud(); }
    /** For words, it steps back. */
    set hush(on) { if (on === this.hushed) return; this.hushed = on; this._loud(on ? 0.25 : 1.1); }
    _loud(tau = 0.2) { this.bus.gain.setTargetAtTime(M.vol * (this.vol ?? 1) * (this.hushed ? M.talk : 1), this.ctx.currentTime, tau); }
}
