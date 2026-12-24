// ============================================================
// MOTIONS — what a thumb drew: a tap, a stroke up, down or across, a circle
// ============================================================
//
// Pure (no DOM, no three.js), so qa/unit.mjs can draw at it. Always answers:
// a scrappy stroke is whatever it is nearest to, never nothing.
// ============================================================
import { ELEMENTS, HOME, MOTION, MOTIONS, STRING, STANCE } from '../data/training.js';

const OWN = MOTIONS.filter(m => HOME[m]);

/** 'all' or 'fire+air' → its elements, always in the same order. */
export const elementsOf = mix => mix === 'all' ? ELEMENTS.slice() : ELEMENTS.filter(e => mix.split('+').includes(e));
export const mixOf = els => els.length === ELEMENTS.length ? 'all' : ELEMENTS.filter(e => els.includes(e)).join('+');
/**
 * Which element each motion casts, with these: { tap, up, side, circle } (down is nobody's: elementFor). Each keeps its own motion; a motion whose element
 * you left out goes to whichever of yours has the fewest. So one element has all four, two have two each.
 */
export function homes(mix) {
    const els = elementsOf(mix), out = {}, n = e => OWN.filter(m => out[m] === e).length;
    for (const m of OWN) if (els.includes(HOME[m])) out[m] = HOME[m];
    for (const m of OWN) out[m] ||= els.reduce((a, b) => n(b) < n(a) ? b : a);
    return out;
}

/** The element `motion` casts, with `home` (homes()): its own, or for a swipe down whichever was `used` last. */
export const elementFor = (home, motion, used) => home[motion] || (Object.values(home).includes(used) ? used : home.tap);

/** @param {{x:number,y:number}[]} pts  screen px, y down. → 'tap' | 'up' | 'down' | 'side' | 'circle' */
export function readMotion(pts) {
    const p = [pts[0]];
    let reach = 0;
    for (const q of pts) {
        reach = Math.max(reach, Math.hypot(q.x - pts[0].x, q.y - pts[0].y));
        const l = p[p.length - 1];
        if (Math.hypot(q.x - l.x, q.y - l.y) >= MOTION.step) p.push(q);
    }
    if (reach < MOTION.tapPx) return 'tap';
    // How far round it went, and how long the way was.
    let turn = 0, len = 0, was = null;
    for (let i = 1; i < p.length; i++) {
        const dx = p[i].x - p[i - 1].x, dy = p[i].y - p[i - 1].y, a = Math.atan2(dy, dx);
        len += Math.hypot(dx, dy);
        if (was !== null) turn += Math.atan2(Math.sin(a - was), Math.cos(a - was));
        was = a;
    }
    const end = pts[pts.length - 1], nx = end.x - pts[0].x, ny = end.y - pts[0].y;
    if (Math.abs(turn) > MOTION.turn && Math.hypot(nx, ny) < MOTION.closed * len) return 'circle';
    if (Math.abs(ny) > Math.abs(nx) * MOTION.upLean) return ny < 0 ? 'up' : 'down';
    return 'side';
}

/** How someone is moving against their target. `stick`: +y is toward it (the camera is behind them, looking at it). */
export function readStance(stick, height) {
    if (height > STANCE.height) return 'air';
    if (Math.abs(stick.y) > STANCE.push && Math.abs(stick.y) > Math.abs(stick.x) * STANCE.lean) return stick.y > 0 ? 'toward' : 'back';
    return 'still';
}

/** Thumb only: the same motion again, soon enough, is the next move of its string. `last`: { motion, i, t } or null. */
export function nextInString(last, motion, t) {
    const i = last && last.motion === motion && t - last.t < STRING.gap ? (last.i + 1) % STRING.order.length : 0;
    return { motion, i, t, stance: STRING.order[i] };
}

/**
 * Has the stroke in `pts` ended, though the thumb is still down? It has when it turned a corner, or went all the way round.
 * → how many of the points were the stroke (the rest leads what it cast: Steer.js), or 0. A circle never looks like a corner:
 * it turns too gently, and an oval's tight end goes on turning the way it was. `from`: looked at already, up to there
 * (a fast thumb leaves many points in one frame, and the corner may be behind the last of them).
 */
export function strokeEnd(pts, from = 0) {
    for (let n = Math.max(4, from + 1); n <= pts.length; n++) { const e = _end(pts.slice(0, n)); if (e) return e; }
    return 0;
}
function _end(pts) {
    // Evenly spaced along the way it went, whatever a fast thumb left out. `at`: which point each came after.
    const C = MOTION.corner, d = MOTION.step, q = [pts[0]], at = [0];
    for (let i = 1, left = d; i < pts.length; i++) {
        let a = pts[i - 1], l = _far(a, pts[i]);
        while (l >= left) { const k = left / l; a = { x: a.x + (pts[i].x - a.x) * k, y: a.y + (pts[i].y - a.y) * k }; q.push(a); at.push(i); l -= left; left = d; }
        left -= l;
    }
    const n = Math.max(2, Math.round(C.past / d)), last = q.length - 1;
    if (last < n * 2) return 0;
    // All the way round, and then straight on.
    if (Math.abs(bow(q)) > 5) {
        const k = last - Math.ceil(C.from / d), m = at[Math.max(0, k)];
        return k > 0 && Math.abs(bow(q.slice(k))) < 0.2 && Math.abs(bow(q.slice(0, k + 1))) > 5 && readMotion(pts.slice(0, m + 1)) === 'circle' ? m + 1 : 0;
    }
    // Sharp: the way it went for `past` px, against the way it goes since, with a little between them (a fast thumb cuts its corners off).
    // And not just the tight end of an oval, bent the way it was bending.
    const g = 2;
    for (let k = n; k + g + n <= last; k++) {
        const a = q[k - n], b = q[k], c = q[k + g], e = q[k + g + n], ax = b.x - a.x, ay = b.y - a.y, cx = e.x - c.x, cy = e.y - c.y, sharp = Math.atan2(ax * cy - ay * cx, ax * cx + ay * cy);
        if (_far(b, pts[0]) < C.from - d * g || Math.abs(sharp) < C.angle || Math.max(Math.abs(bow(q.slice(k + g, k + g + n + 1))), Math.abs(bow(q.slice(k - n, k + 1)))) > 0.35) continue;       // (an oval is turning before and after)
        const bent = bow(q.slice(0, k + 1)), m = at[Math.min(last, k + 1)];
        if (Math.abs(bent) < C.bow || Math.abs(sharp) > 2.2 || bent > 0 !== sharp > 0) return m + 1;
    }
    return 0;
}
/** How far round `p` has gone, radians. */
export function bow(p) {
    let turn = 0, was = null;
    for (let i = 1; i < p.length; i++) { const a = Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x); if (was !== null) turn += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; }
    return turn;
}
/** A stroke that has stopped a moment: is it one, and not a circle half drawn? */
export const beat = pts => { const m = readMotion(pts); if (m === 'tap') return false; const p = [pts[0]]; for (const q of pts) if (_far(q, p[p.length - 1]) >= MOTION.step) p.push(q); return m === 'circle' ? Math.abs(bow(p)) > 5 : Math.abs(bow(p)) < MOTION.corner.bow; };
const _far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
