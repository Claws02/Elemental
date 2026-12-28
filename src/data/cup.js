// ============================================================
// THE TOURNAMENT — who enters, how the ring closes, and what the final gives (D-056)
// ============================================================
//
// The rules everybody plays by (who meets whom, who is out) are in net/Cup.js, which the server has too.
// ============================================================

/** Tournaments with friends, through the server (server/). false: nothing offers them. A server that doesn't know them yet says so (net/Link.js status). */
export const FRIENDS = true;

/**
 * The computer's fighters. Seven of them, or fewer, fill the empty places. Their order is CUP.cast's (net/Cup.js), which says how good each is.
 * `look` data/looks.js FIGHTER, in its order. `mix`: their elements. `says`: one line, true of how they fight, because of these:
 * `like` m, how far off they stay · `every`, `guard`, `dodge`, `special`, `ride`: against what somebody as good usually does.
 */
export const CAST = [
    { name: 'Marlo', mix: 'water', look: [1, 3, 3, 0, 3, 1, 7, 2, 1], like: [8, 12], says: 'Keeps well back, and waits.', every: 1.15 },
    { name: 'Petra', mix: 'earth', look: [3, 4, 0, 0, 0, 0, 3, 3, 2], like: [6, 9], says: 'Hides behind stone. Go round it.', guard: 2 },
    { name: 'Fenn', mix: 'air', look: [0, 1, 4, 0, 0, 1, 1, 1, 0], like: [7, 11], says: 'Never stands still.', dodge: 1.5 },
    { name: 'Ilka', mix: 'fire', look: [2, 5, 2, 0, 0, 0, 2, 0, 0], like: [4, 7], says: 'All attack, and no guard at all.', guard: 0, every: 0.9 },
    { name: 'Rook', mix: 'fire+earth', look: [4, 7, 6, 1, 0, 2, 5, 6, 3], like: [3, 6], says: 'Comes right at you.', every: 0.95 },
    { name: 'Linnet', mix: 'water+air', look: [2, 2, 5, 0, 2, 3, 6, 7, 4], like: [7, 11], says: 'Freezes whoever stands still.', special: 1.6 },
    { name: 'Garrick', mix: 'earth', look: [1, 1, 2, 1, 4, 2, 3, 5, 1], like: [5, 8], says: 'Slow, and hits like a wall.', every: 1.2, harm: 1.2 },
    { name: 'Juno', mix: 'fire+air', look: [5, 6, 0, 2, 0, 1, 2, 4, 0], like: [5, 9], says: 'Fights from up in the air.', ride: 3 },
    { name: 'Corvin', mix: 'air', look: [6, 0, 6, 3, 1, 0, 5, 6, 3], like: [8, 12], says: 'Lightning, from far away.', special: 2.4 },
    { name: 'Tamsin', mix: 'water', look: [3, 5, 0, 4, 0, 1, 0, 2, 2], like: [6, 10], says: 'Sends your own shots back.', guard: 1.6 },
    { name: 'Sable', mix: 'fire+water', look: [6, 3, 0, 2, 2, 3, 4, 6, 4], like: [5, 9], says: 'Fire, then water, without a rest.', every: 0.9 },
    { name: 'Orrin', mix: 'all', look: [2, 7, 5, 1, 0, 3, 6, 5, 2], like: [6, 10], says: 'Has all four, and knows them.' },
    { name: 'Odessa', mix: 'earth+air', look: [4, 4, 5, 0, 2, 2, 7, 4, 0], like: [4, 8], says: 'Up close, then gone.', dodge: 1.3, ride: 1.6 },
    { name: 'Anselm', mix: 'all', look: [0, 2, 5, 3, 1, 2, 5, 2, 1], like: [6, 10], says: 'Has won this before.', every: 0.92 },
];
/** What each step of `cast` does to SKILL (data/training.js): how often they strike, how well they defend, how hard they hit, and what they can take. */
export const GRADE = [{ every: 1.18, wits: 0.75, harm: 0.92, hp: 0.92 }, { every: 1, wits: 1, harm: 1, hp: 1 }, { every: 0.9, wits: 1.15, harm: 1.05, hp: 1.08 }];

/**
 * The ring closes, so no fight goes on for ever and nobody wins by staying away: a wall of light comes in from the stones. `from` s after "Fight!" (a duel's · the final's),
 * over `secs`, from `r` m to `to`. Outside it you lose `harm` of your bar a second, and `more` a second more for each second since it set out. After `last` s at its smallest it goes
 * on to nothing, over `end` s.
 */
export const RING = { from: [55, 45], secs: 45, r: 25, to: 5, harm: 3, more: 0.12, last: 8, end: 8, inside: 3 };
/** How far out it stands at `t`. `R`: another one than usual (data/purse.js CUPS). */
export function ringAt(t, many, R = RING) { const s = t - R.from[many ? 1 : 0]; if (s <= 0) return Infinity; const k = Math.min(1, s / R.secs), r = R.r + (R.to - R.r) * k; return s < R.secs + R.last ? r : r * Math.max(0, 1 - (s - R.secs - R.last) / R.end); }

/** The final: four at once. `apart` m from the middle; `prize`: of a full bar, for whoever brings one down; `head`: what whoever won both their duels has of a great move already. `far`: how much further off the camera stands. */
export const FINAL = { apart: 8.5, prize: 0.25, head: 1 / 3, far: 1.16 };
/** s: the count before a fight · what is said after one · after the final · between looks round for whoever is quiet · the least between two words to the server */
export const PACE = { count: 3, after: 2.8, won: 5.5, claim: 4, flush: 0.045, ping: 3 };
export const PLACES = ['', 'Champion', 'Second', 'Third', 'Fourth', 'Fifth', 'Fifth', 'Seventh', 'Seventh'];
