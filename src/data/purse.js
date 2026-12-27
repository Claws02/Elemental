// ============================================================
// THE PURSE — what a tournament gives you, and what it buys (D-057)
// ============================================================
//
// Coins come from how you fight, never from waiting, the day it is, or money. They buy looks, never strength, and you
// see what you buy, on you, before you do. Nothing is dealt by chance, and nothing ever goes away.
// ============================================================

/** Coins, before SKILLS: a duel won · reaching the final · each one you bring down in it · where you came · the first time you ever beat somebody. */
export const COINS = { duel: 20, final: 30, down: 15, place: [0, 120, 60, 40, 25], first: 25 };
/** How much harder pays. */
export const PAYS = { easy: 0.6, normal: 1, hard: 1.8 };

/** Something done well in a fight, once a tournament each. (Tourney.js says when.) `share`: of your bar; `secs`: of a duel. */
export const FEATS = {
    whole:  { name: 'Hardly a scratch', coins: 20, share: 0.85 },
    hair:   { name: 'By a hair', coins: 20, share: 0.15 },
    quick:  { name: 'Quick work', coins: 15, secs: 25 },
    turned: { name: 'Sent one back', coins: 10 },
    joined: { name: 'Two moves joined', coins: 10 },
    great:  { name: 'A great move', coins: 10 },
    upset:  { name: 'Beat one of the four best', coins: 20 },
};

/** What has to be bought: `key.n` of FIGHTER (data/looks.js) → coins. */
export const WARES = {
    'head.5': 80, 'head.6': 120, 'head.7': 200, 'head.8': 320, 'head.9': 450,
    'face.5': 180, 'face.6': 380, 'cut.4': 260,
    'tunic.8': 60, 'tunic.9': 60, 'tunic.10': 140, 'cloak.8': 60, 'cloak.9': 60, 'cloak.10': 100, 'cloak.11': 140, 'trim.5': 160, 'trim.6': 160, 'trim.7': 160,
};
/** What can't be bought: the cup that gives it. */
export const PRIZES = { 'head.10': 'masters' };

/**
 * The cups: the same tournament, with one rule changed. A medal for each at each difficulty. `after`: how many cups you have to have won first.
 * `ring`: another closing ring (data/cup.js RING) · `one`: one element each · `glass`: every blow does so many times as much · `great`: how full everybody's great move is as a fight begins.
 */
export const CUPS = {
    open:    { name: 'Open Cup', says: 'Win two duels and you are in the final. Lose two and you are out. The final is four at once, and the last one standing wins.' },
    single:  { name: 'Single Cup', says: 'One element each. Which one is up to you.', one: true },
    narrow:  { name: 'Narrow Cup', says: 'The ring closes from the first second.', ring: { from: [0, 0], secs: 30, r: 22, to: 6.5, last: 50 } },
    glass:   { name: 'Glass Cup', says: 'Every blow does twice as much, yours and theirs.', glass: 2 },
    great:   { name: 'Great Cup', says: 'Everybody begins with a great move ready.', great: 1 },
    masters: { name: 'Masters\u2019 Cup', says: 'The best four are always in it. Winning it gives you the crown.', after: 3 },
};
export const MEDALS = { easy: 1, normal: 2, hard: 3 };
export const MEDAL = ['', 'bronze', 'silver', 'gold'];
