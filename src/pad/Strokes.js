// ============================================================
// STROKES — a thumb on a phone that is only a controller: what it drew, and what it does after (D-065)
// ============================================================
//
// The arena's own thumb (training/Training.js), without the arena: the same strokes read the same way (training/Motions.js,
// Swing.js), so whoever has played on a phone knows them. Pure but for the clock; out it says:
//
//   do(motion, { sub, way, swing })     a stroke was made; `sub`: held till it sparked first
//   spark()                             it has just sparked
//   hold(motion) · off()                kept up · let go
//   lead(x, y)                          the thumb stayed down and leads, −1..1; (0, 0) when it is let go
//   grab(on)                            it rests while something of theirs is close by (`near`, which the screen says: 1 close by, 2 in hand): take it · let it go (D-067)
//   trail(points, sparked)              what to draw under it
// ============================================================
import { MOTION, STEER } from '../data/training.js';
import { SPECIAL } from '../data/subtypes.js';
import { PHONE } from '../data/couch.js';
import { beat, readMotion, strokeEnd } from '../training/Motions.js';
import { readSwing, usual } from '../training/Swing.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Strokes {
    constructor(out) { this.out = out; this.t = null; this.mine = usual(); this.near = 0; }
    down(x, y, now) { this.up(null, null, now, true); this.t = { pts: [{ x, y, t: now }], t0: now, moved: now, far: 0, rest: { x, y }, sub: false }; this.out.trail(this.t.pts, false); }
    move(x, y, now) {
        const t = this.t; if (!t) return;
        if (t.lead) return this._lead(x, y);
        const had = t.pts.length; t.pts.push({ x, y, t: now }); t.far = Math.max(t.far, far(t.pts[0], { x, y }));
        if (far(t.rest, { x, y }) > MOTION.restPx) { t.moved = now; if (t.beat && t.far >= MOTION.tapPx) { const n = t.beat; t.beat = 0; return this._took(t.pts.slice(0, n), { x, y }); } t.rest = { x, y }; }
        if (t.sub && had === 1) t.pts[0].t = now - 16;
        const n = t.far < MOTION.corner.from ? 0 : strokeEnd(t.pts, had); if (n) return this._took(t.pts.slice(0, n), { x, y });
        this.out.trail(t.pts, t.sub);
    }
    /** Every frame: a thumb that rests. */
    tick(now) {
        const t = this.t; if (!t || t.held || t.done) return;
        // Something of theirs is close by in the air: a thumb that rests takes it (no button), leads it, and sends it back by letting go. If it was gone by then, the thumb is only resting.
        if (t.grab) { if (this.near === 2) t.had = true; else if (!t.had && now - t.took > PHONE.doubt) { this.out.grab(false); this.out.lead(0, 0); Object.assign(t, { grab: false, tried: true, lead: null, led: false, t0: 0, pts: [{ ...t.pts.at(-1), t: now }], far: 0 }); } return; }
        if (this.near === 1 && !t.lead && !t.sub && !t.tried && t.far < MOTION.tapPx && now - t.t0 >= PHONE.still) { Object.assign(t, { grab: true, lead: { ...t.pts.at(-1) }, took: now, led: true }); this.out.grab(true); this.out.spark(); this.out.trail([t.lead], true); return; }
        if (t.lead) { if (!t.led && now - t.took > MOTION.holdMs) this._hold(t.motion); return; }
        if (t.far < MOTION.tapPx) {
            if (!t.sub && now - t.t0 >= SPECIAL.holdMs) { const p = t.pts.at(-1); t.sub = true; t.lit = now; t.pts = [{ ...p, t: now }]; t.far = 0; t.rest = { ...p }; this.out.spark(); this.out.trail(t.pts, true); }
            else if (t.sub && now - t.lit > SPECIAL.waitMs) { t.sub = false; t.motion = 'tap'; this._hold('tap'); }
        } else if (now - t.moved > MOTION.pauseMs && beat(t.pts)) { t.beat = t.beat || t.pts.length; if (now - t.moved > MOTION.restMs) this._took(t.pts, t.pts.at(-1)); }
    }
    up(x, y, now, quiet = false) {
        const t = this.t; if (!t) return; this.t = null; this.out.trail(null);
        if (t.grab) this.out.grab(false); if (t.held) this.out.off(); if (t.lead) { this.out.lead(0, 0); return; } if (quiet || t.held) return;
        if (x !== null) t.pts.push({ x, y, t: now }); this._say(t.pts, readMotion(t.pts), t.sub);
    }
    _say(pts, m, sub) { const tap = m === 'tap', g = tap ? { way: 0 } : readSwing(pts, m, this.mine, true); this.out.do(m, { sub, way: g.way || 0, swing: tap ? null : { w: g.w, s: g.s, l: g.l } }); }
    // The stroke is done and the thumb still down: from here on it leads.
    _took(pts, at) { const t = this.t, m = readMotion(pts); this._say(pts, m, t.sub); t.lead = { x: at.x, y: at.y }; t.motion = m; t.took = performance.now(); t.led = false; this.out.trail([at], t.sub); }
    _lead(x, y) {
        const a = this.t.lead, T = STEER.px; let dx = x - a.x, dy = y - a.y; const l = Math.hypot(dx, dy); if (l > T) { a.x = x - dx / l * T; a.y = y - dy / l * T; dx = x - a.x; dy = y - a.y; }
        if (l > MOTION.restPx * 1.5) this.t.led = true; this.out.lead(dx / T, -dy / T); this.out.trail([{ x: a.x, y: a.y }, { x, y }], this.t.sub);
    }
    _hold(m) { this.t.held = true; this.t.lead ||= { ...this.t.pts.at(-1) }; if (m === 'down') { this.t.held = false; this.t.led = true; return; } this.out.hold(m); }
}
