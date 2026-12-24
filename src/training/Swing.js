// ============================================================
// SWING — how a stroke was made, not only which one it was (D-038)
// ============================================================
//
// The way the thumb goes is the way the element goes (D-036). This reads the
// rest of what a hand does, from the same stroke, and nothing new to learn:
//
//   w  how hard   a flick is quick and light; a slow, drawn stroke has weight behind it. A tap: how long it was pressed
//   s  how big    a short stroke is close and tight; a long one reaches. A circle: how wide
//   l  which way  up and down: how far it leaned aside · sideways: how far it rose or fell
//   way           1 or -1: the side it went to; round, 1 is clockwise
//
// Each is -1..1, and 0 all through the middle: an ordinary stroke makes exactly
// the move on the list. "Ordinary" is your own: `mine` follows how fast you
// usually are, between bounds. Whoever casts reads it once, and it goes with
// the move (Moves.cast, and to the other phone). Numbers: data/training.js SWING.
//
// Pure (no DOM, no three.js): qa/unit.mjs draws at it.
// ============================================================
import { SWING } from '../data/training.js';
import { bow } from './Motions.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** 0 up to `from`, 1 at `to` and past it (or the other way about, when `to` is the smaller). */
const over = (v, from, to) => clamp((v - from) / (to - from), 0, 1);
const both = (v, [low, a, b, high]) => over(v, b, high) - over(v, a, low);

export const NONE = Object.freeze({ w: 0, s: 0, l: 0 });
/** How fast somebody usually draws, px/ms: straight, and round. */
export const usual = was => ({ line: SWING.usual.line, round: SWING.usual.round, ...Object.fromEntries(['line', 'round'].filter(k => was?.[k] > 0 && was[k] < 99).map(k => [k, was[k]])) });

/**
 * @param {{x:number,y:number,t:number}[]} pts  the stroke: screen px (y down), ms
 * @param {string} motion                      what it was (Motions.readMotion)
 * @param {{line:number,round:number}} mine    usual(); it learns from this stroke when `learn`
 * @returns {{w:number,s:number,l:number,way:number}}
 */
export function readSwing(pts, motion, mine = usual(), learn = false) {
    const a = pts[0], z = pts[pts.length - 1], T = SWING;
    if (motion === 'tap') return { w: over(z.t - a.t, ...T.press), s: 0, l: 0, way: 0 };
    // From when it set out to when it got there: a thumb that waits before or after was not slow.
    let i = 0, j = pts.length - 1;
    while (i < j - 1 && far(pts[i + 1], a) < T.still) i++;
    while (j > i + 1 && far(pts[j - 1], z) < T.still) j--;
    const way = (m, n) => { let l = 0; for (let k = m + 1; k <= n; k++) l += far(pts[k], pts[k - 1]); return l; };
    const len = way(0, pts.length - 1), rest = j > i + 1 ? way(i + 1, j) / Math.max(1, pts[j].t - pts[i + 1].t) : 0;
    // A thumb at rest says nothing till it moves: it set out when the rest of the stroke says it must have.
    const t0 = rest > 0 ? Math.max(pts[i].t, pts[i + 1].t - Math.max(8, far(pts[i], pts[i + 1]) / rest)) : pts[i].t;
    const round = motion === 'circle', k = round ? 'round' : 'line', v = len / Math.max(8, pts[j].t - t0), out = { w: 0, s: 0, l: 0, way: z.x < a.x ? -1 : 1 };
    if (Number.isFinite(v)) {
        out.w = -both(Math.log2(v / mine[k]), T.pace);
        if (learn) mine[k] = clamp(mine[k] * (clamp(v / mine[k], 0.4, 2.5) ** T.learn), ...T.bounds[k]);
    }
    if (round) {
        const X = pts.map(p => p.x), Y = pts.map(p => p.y);
        out.s = both((Math.max(...X) - Math.min(...X) + Math.max(...Y) - Math.min(...Y)) / 2, T.across);
        out.way = bow(_even(pts)) < 0 ? -1 : 1;
        return out;
    }
    const dx = z.x - a.x, dy = a.y - z.y;
    out.s = both(Math.hypot(dx, dy), T.long);
    // Aside of straight up or down; or above or below level.
    const lean = motion === 'side' ? Math.atan2(dy, Math.abs(dx)) : Math.atan2(dx, Math.abs(dy));
    out.l = Math.sign(lean) * over(Math.abs(lean), ...T.lean);
    return out;
}
const _even = pts => { const p = [pts[0]]; for (const q of pts) if (far(q, p[p.length - 1]) >= 9) p.push(q); return p; };

/** From the other phone, or anywhere else: numbers, and inside their bounds. */
export const clean = g => g ? { w: _n(g.w), s: _n(g.s), l: _n(g.l) } : NONE;
const _n = v => Number.isFinite(+v) ? clamp(+v, -1, 1) : 0;

/**
 * A move, made that way. Hard: slower to make, and it hurts, shoves and lasts more; quick: the other way about, so neither is the better.
 * Big: it reaches and spreads, and is the thinner for it. `lean` is for whoever moves it (Moves.js).
 */
export function swung(mv, g) {
    const { w, s, l } = clean(g);
    if (!w && !s && !l) return mv;
    const out = { ...mv, w, s, lean: l }, T = SWING, by = (k, f) => { if (out[k]) out[k] *= f; }, hard = w > 0 ? T.hard : T.quick, u = Math.abs(w);
    if (w) {
        for (const k of ['dmg', 'dps', 'hp', 'thorns']) by(k, 1 + hard.harm * u);
        for (const k of ['push', 'kick']) by(k, 1 + hard.push * u);
        if (mv.kind === 'bolt') by('r', 1 + hard.size * u);
        if (mv.kind === 'bolt' || mv.kind === 'wave' || mv.kind === 'rush') by('speed', 1 + hard.speed * u);
        if (mv.kind === 'rush') by('secs', 1 / (1 + hard.speed * u));                    // as far, only slower or faster
        if (['guard', 'wall', 'zone'].includes(mv.kind)) by('secs', 1 + hard.lasts * u);
        out.takes = { wind: 1 + hard.wind * u, rest: 1 + hard.rest * u, breath: 1 + hard.breath * u };
    }
    if (s) {
        const B = T.big[mv.kind] || {}, thin = 1 + (mv.n > 1 && mv.kind === 'bolt' ? 0 : T.thin[mv.kind] ?? 0) * s;               // (several, spread wider, already miss more)
        for (const k in B) by(k, 1 + B[k] * s);
        for (const k of ['dmg', 'dps', 'pull']) by(k, thin);
        if (mv.kind === 'wall') { out.high = 1 + T.tall * s; out.tough = thin; }
    }
    // What comes of it afterwards is made the same way.
    for (const k of ['then', 'under', 'mine']) if (mv[k]) { const { takes, ...r } = swung(k === 'mine' ? { ...mv[k], kind: 'burst' } : mv[k], { w, s: k === 'then' ? 0 : s, l: 0 }); out[k] = r; }
    return out;
}

/** In a word or two, what was read (the line under the move's name): '' for an ordinary stroke. */
export function told(mv, g, motion) {
    const { w, s, l } = clean(g), W = SWING.words, say = [], big = motion === 'circle' ? W.round : W.line;
    if (Math.abs(w) > W.least) say.push(w > 0 ? W.hard : W.quick);
    if (Math.abs(s) > W.least && SWING.big[mv.kind]) say.push(s > 0 ? big[1] : big[0]);
    if (Math.abs(l) > W.least && leans(mv, motion)) say.push(motion === 'side' ? (l > 0 ? W.rise : W.fall) : l > 0 ? W.right : W.left);
    return say.join(', ');
}
/** Does leaning the stroke do anything to this move? */
export const leans = (mv, motion) => motion !== 'tap' && motion !== 'circle' && (motion === 'side' ? ['bolt', 'lash', 'sweep'].includes(mv.kind) : ['bolt', 'wave', 'pillar', 'rush', 'leap', 'rain'].includes(mv.kind));

/** A curve thrown into something straight: how far aside it is `u` of the way there (0 at both ends, 1 at its widest, late), and how fast that changes. */
export const curve = u => u <= 0 || u >= 1 ? 0 : 6.75 * u * u * (1 - u);
export const curving = u => u <= 0 || u >= 1 ? 0 : 6.75 * (2 * u - 3 * u * u);
