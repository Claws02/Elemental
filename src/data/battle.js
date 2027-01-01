// ============================================================
// THE BATTLE — eight at once: its ground, its twists, and every number that isn't the referee's (D-068)
// ============================================================
//
// The rules everybody plays by (what a fall is worth, how long a round is) are in net/Fray.js, which the server has too.
// ============================================================

/** Battles with friends, through the server (server/). A server that doesn't know them yet says so, and the game says that they open soon (net/Link.js status). */
export const FRIENDS = true;

/**
 * What is different in a round: one thing, in a few words. The names are the referee's (net/Fray.js TWISTS). The rest is read where a cup's rule is (Tourney.js own_):
 * `harm`: of every blow · `great`: how full everybody's great move is at first, and after a fall · `one`: one element each · `ring`: another ring than the usual one.
 */
export const TWIST = {
    open:   { name: 'As it is', says: 'Nothing changed.' },
    glass:  { name: 'Glass', says: 'Every blow does twice as much.', harm: 2 },
    great:  { name: 'Great moves', says: 'Everybody has a great move ready, and again after every fall.', great: 1 },
    single: { name: 'One element', says: 'One each: the first of yours.', one: true },
    narrow: { name: 'Close quarters', says: 'The ring is half as wide from the start.', ring: { r: 22, to: 11 } },
    hunted: { name: 'The hunt', says: 'Whoever won the last round has three more on their head.' },
};

/**
 * The ground (scenes/battle.json, made by scripts/scenes/battle.mjs): a laid floor in a bowl of stone, half as wide again as the tournament's and more than twice as big.
 * m: `floor` how far it is laid · `gates` round the edge, in the same order as `broken` · `stones` that stand alone inside, to fight round and to bring down · `bowls` of fire ·
 * `rise`: where the ground starts to go up, and how high the terrace at the back is. The rest is how far out things may go: whoever the computer plays, a ride, a great move; and `most`, which nobody is thrown past.
 */
export const GROUND = {
    floor: 40, gates: { n: 12, r: 47, h: 8.4, gap: 2.3, broken: [0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0] }, stones: { n: 6, r: 16, h: 5.4 }, bowls: { n: 12, r: 38 },
    rise: { from: 27, to: 34, h: 1.5 }, leash: 35, ride: 38, great: 39, dig: 36, park: 100, most: 43.5,
};

/** The ring: `r` m all the while, and at the end of a round in to `to`, over `secs`. Outside it you lose `harm` of your bar a second. */
export const EDGE = { r: 41, to: 13, secs: 18, harm: 9 };
/** s it is safe to be back, or till you strike · the share of a bar for bringing somebody down · m from everybody else they try to come back at, and from the edge · how many places they choose between · of a great move, for getting even */
export const BACK = { safe: 2, prize: 0.25, edge: 6, places: 12, even: 1 / 3 };
/**
 * A spring: light comes up out of the floor at one of `n` places, `r` m out, and whoever stands within `wide` m of its middle mends, `heals` % of a bar a second, friend and foe alike.
 * The first `from` s into a round, then one every `every` s, for `secs` s, never while the ring closes. Which one is worked out from the round and the time, so every phone has the same and nothing is said about it.
 * `seek`: the share of their bar below which the computer's fighters make for one, from `far` m.
 */
export const SPRING = { n: 4, r: 24, wide: 3.4, heals: 11, from: 22, every: 32, secs: 13, seek: 0.55, far: 34 };
/** At `t` s into round `n`: { i, x, z, k: 0..1 how long it has been there } or null. `end`: s: the round, without its last part. */
export function springAt(n, t, end) {
    const q = t - SPRING.from; if (q < 0) return null; const k = Math.floor(q / SPRING.every), s = q - k * SPRING.every; if (s > SPRING.secs || t - s + SPRING.secs > end) return null;
    // Never the same place twice running: a step of 1 to n - 1 each time.
    let i = (n * 7) % SPRING.n; for (let j = 1; j <= k; j++) i = (i + 1 + ((n * 31 + j * 17) % (SPRING.n - 1))) % SPRING.n;
    const a = (i + 0.5) / SPRING.n * Math.PI * 2; return { i: k, at: i, x: Math.sin(a) * SPRING.r, z: Math.cos(a) * SPRING.r, k: s / SPRING.secs };
}
/** How far out the ring stands, `left` s before the end. `R`: another one than usual (TWIST). */
export function edgeAt(left, last, R = null) { const q = { ...EDGE, ...R }, k = Math.max(0, Math.min(1, (last - left) / q.secs)); return q.r + (q.to - q.r) * k * k * (3 - 2 * k); }

/** What crosses between phones: s between two words to the server when it is only where everybody stands · when somebody does something · how long ago the others are shown, so their steps can be smoothed (data/net.js NET.behind is a duel's) */
export const TALK = { still: 0.1, act: 0.045, behind: 0.15 };
/** m nearer: how much each of the numbers over somebody's head draws the computer's fighters to them · of every blow here, against a duel's: with somebody always coming back, a fall every few seconds and not every ten */
export const MIND = { price: 4, harm: 1.7 };
/** s: how the end is shown, a fall, and a line of news · m: how near somebody has to be for their name as well as their number */
export const SHOW = { won: 4.2, fell: 1.1, tell: 1.6, near: 26 };
