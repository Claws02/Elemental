// ============================================================
// MOTIONS — what a thumb drew: a tap, a stroke up, down or across, a circle
// ============================================================
//
// Pure (no DOM, no three.js), so qa/unit.mjs can draw at it. Always answers:
// a scrappy stroke is whatever it is nearest to, never nothing.
// ============================================================
import { MOTION, STRING, STANCE } from '../data/training.js';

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
