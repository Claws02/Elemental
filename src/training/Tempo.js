// TEMPO — what a move takes (Training Arena): wind-up, rest, breath. Numbers: data/training.js TEMPO.
// Everyone in the ring keeps the same time: the hero's motions, the game's own controls there, and the bots.
// Pure: qa/unit.mjs tests it alone.
import { TEMPO } from '../data/training.js';
import { SPECIAL } from '../data/subtypes.js';

export const heft = mv => mv.heft || (mv.big ? 'heavy' : TEMPO.kind[mv.kind] || 'mid');

const AS_IS = { wind: 1, rest: 1, breath: 1 };                  // `takes` on a move: made harder or quicker than usual (Swing.js)
/** What `mv` takes from somebody with `t` = { breath, winded, last: made() } at time `now`. → { wind, rest, breath, dear: how many times its usual breath } */
export function takes(mv, t = {}, now = 0) {
    const w = TEMPO[heft(mv)], k = t.winded ? TEMPO.winded.slow : 1, L = t.last, soon = L && now - L.at < TEMPO.again.secs, A = TEMPO.again;
    const K = mv.takes || AS_IS, dear = !soon ? 1 : mv.id && L.id === mv.id ? Math.min(A.most, A.cost + A.step * (L.n || 0)) : L.el && mv.el && L.el !== mv.el ? TEMPO.mix : 1;
    return { wind: (mv.dive ? TEMPO.dive : mv.kind === 'guard' ? TEMPO.guard : w.wind) * k * K.wind * (mv.tell || 1), rest: w.rest * k * K.rest, breath: w.breath * dear * K.breath * (mv.sub ? SPECIAL.breath : 1), dear };
}
/** What to remember of it, for the next: `n` times the same in a row before this. */
export const made = (mv, t, now) => ({ id: mv.id, el: mv.el, at: now, n: t.last && t.last.id === mv.id && now - t.last.at < TEMPO.again.secs ? (t.last.n || 0) + 1 : 0 });
/** Breath used, or (below 0) regained. */
export function breathe(t, used) {
    t.breath = Math.max(0, Math.min(1, t.breath - used));
    if (t.breath <= 0) t.winded = true; else if (t.breath >= TEMPO.winded.until) t.winded = false;
}
