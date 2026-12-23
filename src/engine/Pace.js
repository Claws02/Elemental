// ============================================================
// PACE — which picture this device can hold at 60 frames a second
// ============================================================
//
// Told how long each frame took, it says how sharp to draw (`ratio`) and which
// rung of the quality ladder to stand on (`level`, Renderer.LEVELS). Down, in
// the order you would miss it least: sharpness you can hardly see, how often
// the shadows are redrawn, then sharpness you can see, then the glow. Up again
// the other way, a step at a time.
//
// A screen that waits for its own beat hides how much room there is, so going
// up is always a try. One that turns out too much is taken back at once and
// remembered, and waits twice as long each time: it settles, and doesn't hunt.
//
// A phone in Low Power Mode shows 30 a second whatever is drawn. When the
// plainest picture is no quicker than that, the better one is given back.
//
// Pure: no three.js, no clock of its own. qa/unit.mjs plays it on made-up phones.
// ============================================================
export const PACE = {
    goal: 1 / 60, half: 1 / 30,
    slow: 1.045, fast: 1.03,         // frames this many times the goal are too long · this many or fewer are on time
    smooth: 0.25, hitch: 0.25,      // s the frame time is averaged over · one frame longer than this is loading, not drawing; two in a row are drawing
    down: 0.5, up: 3, most: 120,    // s too long before a step down · s on time before a step up, and the longest wait before one that failed is tried again
    sure: 6,                        // s a step up must hold to count
    step: 0.1, big: 0.35,           // the least and most sharpness given up at once
    nice: 1.2,                      // sharpness worth more than fresh shadows, below this
    again: 60,                      // s before a phone held at 30 is tried at 60 again; doubles
};

export class Pace {
    constructor(o) { this.set(o); }
    /** The device's or the player's limits: { ratio, min, max, level, floor, last: the lowest rung }. */
    set({ ratio, min, max, level = 0, floor = 0, last = 3 }) {
        Object.assign(this, { ratio, min, max, level, floor, last, goal: PACE.goal, ema: PACE.goal, over: 0, under: 0, wait: PACE.up * 2, bad: null, badT: 0, tried: null, since: 1e9, held: 0, again: PACE.again, was: null });
    }
    /** A frame took `t` s. → true when the picture should change. */
    frame(t) {
        if (!(t > 0)) return false;
        const long = t > PACE.hitch, alone = long && !this.long;
        this.long = long; if (alone) return false;
        t = Math.min(t, PACE.hitch * 2);
        this.ema += (t - this.ema) * (1 - Math.exp(-t / PACE.smooth));
        this.since += t; this.badT += t;
        if (this.goal === PACE.half) {
            this.held += t;
            if (this.held > this.again || this.ema < 0.025) { this.goal = PACE.goal; this.over = 0; if (this.held > this.again) this.again *= 2; }
        }
        this.over = this.ema > this.goal * PACE.slow ? this.over + t : 0;
        this.under = this.ema < this.goal * PACE.fast ? this.under + t : 0;
        if (this.over > PACE.down) { this.over = 0; return this._down(); }
        if (this.tried && this.since > PACE.sure) { if (this._over(this.bad)) { this.bad = null; this.wait = PACE.up * 2; } this.tried = null; }
        if (this.under > PACE.up && this.goal === PACE.goal) { this.under = 0; return this._up(); }
        return false;
    }
    _down() {
        // The step just taken was too much: back to what held.
        if (this.tried) { const q = this.tried; this.bad = q; this.tried = null; this.badT = 0; this.wait = Math.min(PACE.most, this.wait * 2); this.ratio = q.from[0]; this.level = q.from[1]; return true; }
        const nice = Math.min(PACE.nice, this.max), soft = Math.min(this.last, 2);
        if (!this.was && this.goal === PACE.goal) this.was = { ratio: this.ratio, level: this.level };
        const less = to => { const want = this.ratio * Math.sqrt(this.goal / this.ema); this.ratio = +Math.max(to, Math.min(this.ratio - PACE.step, Math.max(this.ratio - PACE.big, want))).toFixed(2); };
        if (this.ratio > nice) less(nice);
        else if (this.level < soft) this.level++;
        else if (this.ratio > this.min) less(this.min);
        else if (this.level < this.last) this.level++;
        else {
            // Nothing left to give up. Thirty on the dot, still: the phone is holding it there, not the picture.
            if (this.goal !== PACE.goal || this.ema < 0.031 || this.ema > 0.0362 || !this.was) return false;
            Object.assign(this, this.was, { goal: PACE.half, held: 0, was: null });
        }
        return true;
    }
    /** As much to draw as `q`, or more. */
    _over(q) { return !!q && this.ratio >= q.ratio && this.level <= q.level; }
    _up() {
        const from = [this.ratio, this.level], nice = Math.min(PACE.nice, this.max), more = to => { this.ratio = +Math.min(to, this.ratio + PACE.step).toFixed(2); };
        if (this.level > Math.max(2, this.floor)) this.level--;
        else if (this.ratio < nice) more(nice);
        else if (this.level > this.floor) this.level--;
        else if (this.ratio < this.max) more(this.max);
        else return false;
        if (this._over(this.bad) && this.badT < this.wait) { [this.ratio, this.level] = from; return false; }
        this.was = null; this.tried = { ratio: this.ratio, level: this.level, from }; this.since = 0;
        return true;
    }
}
