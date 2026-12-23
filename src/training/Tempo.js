// TEMPO — what a move takes (Training Arena): wind-up, rest, breath. Numbers: data/training.js TEMPO.
// Everyone in the ring keeps the same time: the hero's motions, the game's own controls there, and the bots.
// Pure: qa/unit.mjs tests it alone.
import { TEMPO } from '../data/training.js';

export const heft = mv => mv.heft || (mv.big ? 'heavy' : TEMPO.kind[mv.kind] || 'mid');

/** What `mv` takes from somebody with `t` = { breath, winded, last: { id, at } } at time `now`. → { wind, rest, breath } */
export function takes(mv, t = {}, now = 0) {
    const w = TEMPO[heft(mv)], k = t.winded ? TEMPO.winded.slow : 1, again = t.last && mv.id && t.last.id === mv.id && now - t.last.at < TEMPO.again.secs;
    return { wind: (mv.dive ? TEMPO.dive : mv.kind === 'guard' ? TEMPO.guard : w.wind) * k, rest: w.rest * k, breath: w.breath * (again ? TEMPO.again.cost : 1) };
}
/** Breath used, or (below 0) regained. */
export function breathe(t, used) {
    t.breath = Math.max(0, Math.min(1, t.breath - used));
    if (t.breath <= 0) t.winded = true; else if (t.breath >= TEMPO.winded.until) t.winded = false;
}
