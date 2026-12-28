// ============================================================
// THE CLIMB — one life, floor after floor, each a little harder than the last (D-058)
// ============================================================
//
// How hard a floor is runs smoothly through SKILL (data/training.js): Easy's numbers, then Normal's, then Hard's, and
// past those there is no end to it. What a floor asks of you changes as well, in fives: the third has a cup's one rule,
// and the fifth is more than one of them at once, and fills your bar when you win it.
// ============================================================
import { SETS, SKILL } from './training.js';
import { CUPS } from './purse.js';

export const CLIMB = {
    skill: [1, 9, 21],          // the floors at which they fight as well as Easy, as Normal, as Hard
    past: { hp: 0.045, dmg: 0.035, every: 0.985, least: 0.6 },          // each floor after that: so much more of a bar, so much harder a blow, so much sooner the next one, and never sooner than `least` of Hard's
    cast: [3, 12],              // up to here only the gentlest (CUP.cast 0) · up to here not the four best
    fresh: 7,                   // nobody comes back within so many
    mend: 30,                   // of your bar of 100, what a win gives back
    five: 5,                    // every so many floors: more than one at once, and a full bar for winning
    rules: ['narrow', 'great', 'glass', 'single'],          // the third floor of each five, in turn (CUPS)
    pair: { hp: 0.62, dmg: 0.7 },          // two at once, both after you: what each is of one alone
    coins: { first: 10, more: 2, most: 50, five: 2, best: 10 },          // a floor pays `first`, `more` for each before it, `most` at most; the fifth so many times that; and each floor further than you have ever been
};

const mix = (a, b, k) => a + (b - a) * k;
/** SKILL's numbers on floor `n`, and `sets`: the share of their moves that are something new (SETS.bots). */
export function skillAt(n) {
    const [a, b, c] = CLIMB.skill, low = n < b, k = low ? Math.max(0, (n - a) / (b - a)) : Math.min(1, (n - b) / (c - b)), [P, Q] = low ? ['easy', 'normal'] : ['normal', 'hard'], p = SKILL[P], q = SKILL[Q], out = {};
    for (const key of Object.keys(p)) out[key] = Array.isArray(p[key]) && Array.isArray(q[key]) && key !== 'opens' ? p[key].map((v, i) => mix(v, q[key][i], k)) : typeof p[key] === 'number' && typeof q[key] === 'number' ? mix(p[key], q[key], k) : k < 0.5 ? p[key] : q[key];
    const past = Math.max(0, n - c), X = CLIMB.past;
    out.hp *= 1 + past * X.hp; out.dmg *= 1 + past * X.dmg; out.every *= Math.max(X.least, X.every ** past);
    return { ...out, name: `Floor ${n}`, sets: mix(SETS.bots[P], SETS.bots[Q], k) };
}

/** What floor `n` is: { kind: 'duel' | 'rule' | 'pair' | 'four', rule: of CUPS, foes: how many, name, says } */
export function floorAt(n) {
    const of = (n - 1) % CLIMB.five + 1, five = Math.floor((n - 1) / CLIMB.five);
    if (of === CLIMB.five) return five % 2 ? { kind: 'pair', rule: 'open', foes: 2, name: 'Two at once', says: 'Both of them are after you.' } : { kind: 'four', rule: 'open', foes: 3, name: 'Four in the ring', says: 'Everyone for themselves. The last one standing wins.' };
    if (of === 3) { const rule = CLIMB.rules[five % CLIMB.rules.length]; return { kind: 'rule', rule, foes: 1, name: CUPS[rule].name.replace(' Cup', ' floor'), says: CUPS[rule].says }; }
    return { kind: 'duel', rule: 'open', foes: 1, name: 'A duel', says: '' };
}
/** What winning floor `n` pays. `best`: the furthest you had been. */
export function coinsAt(n, best = Infinity) { const C = CLIMB.coins; return Math.min(C.most, C.first + C.more * (n - 1)) * (n % CLIMB.five ? 1 : C.five) + (n >= best ? C.best : 0); }
