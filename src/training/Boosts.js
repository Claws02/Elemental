// ============================================================
// BOOSTS — what somebody's boosts do to them and to their moves (D-062). The list and every number: data/boosts.js
// ============================================================
//
// A fighter has `boost`: gather(['twin', …]), or null. Moves.js asks here as a move is made and as a blow lands; Fighters.js
// as time passes. Whoever has none is not touched. Pure: qa/unit.mjs tests it alone.
// ============================================================
import { BOOST, BOOSTS, FREE } from '../data/boosts.js';
import { heft } from './Tempo.js';

const ONE = { breath: 1, wind: 1, rest: 1, taken: 1, pace: 1, hop: 1, pair: 1 };
/** Keys, as one thing to ask. Unknown ones are left out; none at all is null. */
export function gather(keys) {
    const all = [...new Set(keys || [])].filter(k => Object.hasOwn(BOOSTS, k)); if (!all.length) return null;
    const out = { ...ONE, keys: all, mv: [] };
    for (const k of all) { const { me = {}, mv = [] } = BOOSTS[k]; out.mv.push(...mv); for (const [q, v] of Object.entries(me)) out[q] = q in ONE ? out[q] * v : v; }
    return out;
}

/** The move `mv`, made by somebody with these. */
export function boosted(b, mv) {
    if (!b?.mv.length && !(b?.sub && mv.sub)) return mv;
    const out = { ...mv };
    for (const { on, more, worth, mul, least } of b.mv) {
        if ((on.kind && !on.kind.includes(mv.kind)) || (on.heft && !on.heft.includes(heft(mv))) || (on.not && on.not === mv.el)) continue;
        // One more of it. Several that only ever count once (`ring`, `row`) are as many as they are.
        if (more && !mv.ring && !mv.returns) { const n = mv.n || 1; out.n = n + more; out.dmg = (out.dmg || 0) * n * worth / out.n; if (!out.spread && !out.bows) out.spread = 0.12; if (!out.every && n === 1) out.every = 0.07; }
        for (const [k, v] of Object.entries(mul || {})) if (out[k]) out[k] *= v;
        for (const [k, v] of Object.entries(least || {})) if (out.dmg || out.dps || k !== 'burn') out[k] = Math.max(out[k] || 0, v);
        // What comes of it afterwards, too.
        for (const k of ['then', 'under']) if (mv[k] && mul) { const t = { ...out[k] }; for (const [q, v] of Object.entries(mul)) if (t[q]) t[q] *= v; out[k] = t; }
    }
    if (b.sub && mv.sub) for (const k of ['dmg', 'dps']) if (out[k]) out[k] *= b.sub.dmg;
    return out;
}
/** What a move takes (Tempo.takes), for somebody with these. */
export const hastened = (b, T, mv) => b ? { ...T, wind: T.wind * b.wind, rest: T.rest * b.rest, breath: T.breath * (b.sub && mv.sub ? b.sub.breath : 1) } : T;

/** A blow of `dmg` from `by` at `to`: what it does. `hp`: what `by` has of their bar. Remembers a first blow (`by.struck`). */
export function harm(by, to, dmg) {
    const b = by.boost, t = to.boost;
    if (b?.first && !by.struck && dmg >= 2) { by.struck = true; dmg *= b.first; }
    if (b?.low && by.hp <= b.low.at) dmg *= b.low.dmg;
    return t ? dmg * t.taken : dmg;
}
/** Would have gone down: what they are left with instead (a share of the bar), once a fight; or 0. */
export function saved(f) { const k = f.boost?.save; if (!k || f.back) return 0; f.back = true; return k; }
/** A new fight: what counts once in each counts again. */
export function anew(f, keys) { f.boost = gather(keys); f.struck = f.back = false; f.echoes = 0; }

// ---- who gets which ------------------------------------------------------------------------------------------

/** Three to pick from: open ones, that they haven't got. `rand`: for the tests. */
export function offer(open, has = [], rand = Math.random, n = BOOST.picks) {
    const all = open.filter(k => Object.hasOwn(BOOSTS, k) && !has.includes(k)), out = [];
    while (out.length < n && all.length) out.push(all.splice(Math.floor(rand() * all.length), 1)[0]);
    return out;
}
/** One more for somebody of the computer's: any there is, that fits how they fight. */
export const draw = (has, rand = Math.random) => [...has, ...offer(Object.keys(BOOSTS), has, rand, 1)];
/** How many whoever is on floor `n` of the climb has. */
export const onFloor = n => n < BOOST.climb.from ? 0 : 1 + Math.floor((n - BOOST.climb.from) / BOOST.climb.every);
/** Those to be opened next, cheapest first. `had`: opened already. */
export const shut = had => Object.keys(BOOSTS).filter(k => BOOSTS[k].cost && !had.has(k)).sort((a, b) => BOOSTS[a].cost - BOOSTS[b].cost);
export const opened = had => [...FREE, ...Object.keys(BOOSTS).filter(k => BOOSTS[k].cost && had.has(k))];
