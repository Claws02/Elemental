// POWER — how a move grows (Training Arena). Numbers: data/training.js POWER.
// The more an element lands this round, the higher its rank; a real source at hand (a flame, water, loose
// stone, height) adds to it. Everyone in the ring grows by the same rule. Pure: qa/unit.mjs tests it alone.
import { POWER } from '../data/training.js';

/** Damage landed with an element → its rank, 0..2. */
export const rankOf = landed => POWER.at.reduce((r, at, i) => landed >= at ? i : r, 0);
/** A move at power `p` (1: as written). Harm goes with it; size and number with its root; a guard lets less through. */
export function scale(mv, p) {
    if (p === 1) return { ...mv };
    const q = p ** POWER.size, out = { ...mv, power: p };
    for (const k of ['dmg', 'dps', 'thorns', 'hp']) if (mv[k]) out[k] = mv[k] * p;
    for (const k of ['r', 'wide', 'len', 'blast', 'secs']) if (mv[k] && !(k === 'secs' && mv.kind === 'rush')) out[k] = mv[k] * q;
    if (mv.n > 1) out.n = Math.round(mv.n * q);
    if (mv.cut) out.cut = mv.cut / p;
    for (const k of ['then', 'bolt', 'mine']) if (mv[k]) out[k] = scale(mv[k], p);
    return out;
}
