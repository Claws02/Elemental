// ============================================================
// SUBTYPES — what each element can become (Training Arena, D-050)
// ============================================================
//
//   air → lightning    at once, and on to whoever is near; water carries it
//   water → ice        slower and slower, then held
//   fire → lava        the ground they stand on
//   earth → crystal    sticks in them; the next hit of anything else breaks it
//
// One of each for every stroke, the same however you stand, so there are four things to learn and not twenty:
// the stroke still says how it goes (D-036), the subtype says what it does. They take more breath (`breath`),
// and are made by holding the thumb still until it sparks, and then making the stroke (Training.js, _charge).
//
// Each is an ordinary row of MOVES[element][stroke], under its subtype's name: `air.tap.lightning`. It keeps its
// element (`el`), so whatever knows only four goes on working; `sub` is what Subtypes.js reads.
// ============================================================

/** `rune`: its colour on the screen, `glow`: its light in the world. `says`: all there is to know about it, in one line. */
export const SUBS = {
    lightning: { of: 'air', name: 'Lightning', rune: 0xffe83d, glow: 0xb9a6ff, says: 'It strikes at once, and jumps to whoever is near. Water makes it worse.' },
    ice: { of: 'water', name: 'Ice', rune: 0xb4dcff, glow: 0xbfeaff, says: 'It slows them down, and then it freezes them.' },
    lava: { of: 'fire', name: 'Lava', rune: 0xff3a3a, glow: 0xff5a1e, says: 'It leaves the ground burning.' },
    crystal: { of: 'earth', name: 'Crystal', rune: 0xe28cff, glow: 0xdc8aff, says: 'It sticks in them. Hit them with anything else, and it breaks.' },
};
export const SUB_OF = Object.fromEntries(Object.entries(SUBS).map(([k, s]) => [s.of, k]));
/** `breath`: times what a move of its weight takes · `least`: the breath there has to be to begin one. */
export const SPECIAL = { breath: 1.6, least: 0.3, holdMs: 320, waitMs: 800, waits: 12 };          // (`waits`: frames, for a slow phone)

/**
 * New here: `tell`: its wind-up, times the usual · kind 'strike': a line, there at once; `lag` s from when it is aimed to when it is there; `jumps` on to `n` more
 * within `r` m, each `share` of the harm; `sky`: down on a mark that follows them, and stays put for the last `lag` · `field`: strikes the nearest inside, every so often,
 * and what flies in · `skates`: aside, not at them, and `shards` as you go · `chills`: a second of it · `spill`: the lava it leaves · `vent`: throws `bolt` at them, every so often ·
 * `moat`: `n` pools of lava round you · `gems` stuck in whoever it hits · `mirror`: sends everything back, whatever it weighs · `cage`: it closes on them.
 */
const S = {
    air: {
        tap: { name: 'Lightning Bolt', kind: 'strike', reach: 24, dmg: 17, lag: 0.1, jumps: { n: 2, r: 6.5, share: 0.6 }, tell: 1.6, heft: 'mid', says: 'There at once, and on to whoever is near them' },
        up: { name: 'Rising Bolt', kind: 'pillar', delay: 0.36, r: 1.7, dmg: 16, up: 11, lifts: 1, says: 'Lightning leaps up out of the ground under them' },
        side: { name: 'Sweeping Arc', kind: 'sweep', reach: 10, arc: 2.7, secs: 0.36, dmg: 17, push: 6, tall: 5, says: 'Lightning swung across everybody in front of you' },
        circle: { name: 'Storm Ring', kind: 'zone', at: 'self', follow: true, r: 4.6, secs: 3.2, dps: 0, field: { every: 0.5, dmg: 5.5 }, heft: 'mid', says: 'It goes round you, and strikes whoever comes close' },
        down: { name: 'Thunderbolt', kind: 'strike', sky: true, delay: 0.62, lag: 0.2, r: 2.3, dmg: 27, fells: 1, heft: 'heavy', says: 'Out of the sky. Get off the mark' },
    },
    water: {
        tap: { name: 'Ice Lance', kind: 'bolt', ice: true, speed: 31, r: 0.36, dmg: 16, push: 4, chill: 0.6, pierce: true, heft: 'mid', says: 'One great spear of ice, straight through' },
        up: { name: 'Glacier', kind: 'pillar', ice: true, row: 5, delay: 0.18, r: 1.25, dmg: 18, up: 5, chill: 0.7, says: 'Ice breaks up through the ground, from you to them' },
        side: { name: 'Ice Skate', kind: 'rush', skates: true, ice: true, speed: 17, secs: 0.5, hit: 1.3, dmg: 9, chill: 0.3, shards: { kind: 'bolt', ice: true, n: 3, every: 0.07, spread: 0.07, speed: 30, r: 0.18, dmg: 4.5, chill: 0.22 }, says: 'You slide to that side, and throw ice as you go' },
        circle: { name: 'Blizzard', kind: 'zone', at: 'target', r: 3.3, secs: 3, dps: 7, chills: 0.75, says: 'Snow goes round them. Whoever stays in it freezes' },
        down: { name: 'Great Icicle', kind: 'rain', ice: true, n: 1, over: 0.1, r: 2.8, dmg: 20, big: 1, freeze: 1.2, says: 'Falls on them, and freezes who it hits' },
    },
    fire: {
        tap: { name: 'Lava Ball', kind: 'bolt', speed: 20, r: 0.42, dmg: 15, blast: 1.7, burn: 2, spill: { r: 1.5, secs: 2.6, dps: 5 }, heft: 'mid', says: 'It bursts, and what it hits stays on the ground' },
        up: { name: 'Little Volcano', kind: 'zone', at: 'ahead', r: 1.1, secs: 4.4, dps: 8, vent: { every: 0.75, bolt: { kind: 'bolt', arc: true, speed: 15, r: 0.26, dmg: 6, blast: 1, burn: 1 } }, says: 'It comes up in front of you, and throws lava at them' },
        side: { name: 'Lava River', kind: 'zone', at: 'target', across: 2.5, r: 1.6, secs: 4, dps: 11, lava: true, drags: true, says: 'It runs across their way, from side to side' },
        circle: { name: 'Lava Moat', kind: 'burst', r: 4.2, dmg: 17, push: 9, burn: 2, moat: { n: 8, out: 3, r: 1, secs: 3.4, dps: 9 }, says: 'A ring of lava round you. Let them try' },
        down: { name: 'Lavafall', kind: 'rain', n: 1, over: 0.1, r: 3, dmg: 21, big: 1, burn: 3, fells: 1, spill: { r: 2.3, secs: 3.4, dps: 7 }, says: 'Falls on them, and lies there burning' },
    },
    earth: {
        tap: { name: 'Crystal Darts', kind: 'bolt', n: 3, every: 0.1, spread: 0.04, speed: 31, r: 0.2, dmg: 5.5, gems: 1, heft: 'mid', says: 'Three, and each one sticks in them' },
        up: { name: 'Crystal Bloom', kind: 'pillar', delay: 0.34, r: 1.9, dmg: 15, up: 8, gems: 2, says: 'Crystals grow up under them, and into them' },
        side: { name: 'Mirror Wall', kind: 'wall', secs: 4.5, wide: 4.4, mirror: true, says: 'Whatever they throw at it goes back to them' },
        circle: { name: 'Crystal Cage', kind: 'zone', at: 'target', r: 2, secs: 0.95, dps: 12, slow: true, roots: 1.6, gems: 2, cage: true, says: 'It closes round them, and holds their feet' },
        down: { name: 'Crystal Rain', kind: 'rain', n: 8, over: 0.8, r: 1.3, dmg: 6, gems: 1, heft: 'heavy', says: 'Crystals fall on them, and stick' },
    },
};
/** The rows, ready to go in with the others: SUBMOVES[element][stroke] = { [subtype]: row }. */
export const SUBMOVES = Object.fromEntries(Object.entries(S).map(([el, by]) => [el, Object.fromEntries(Object.entries(by).map(([m, mv]) => [m, { [SUB_OF[el]]: { as: 'still', ...mv, sub: SUB_OF[el], el, id: `${el}.${m}.${SUB_OF[el]}` } }]))]));

/** Crystals in somebody: at most `most`, for `secs`; the next blow of anything else breaks them all, `dmg` for each. */
export const GEMS = { most: 4, secs: 6, dmg: 4.5, name: 'Crystal Break' };
/** Lightning in somebody: every muscle at once. `secs` when they are soaked (or a pair says so); `wet`: its harm then, times the usual. */
export const SHOCK = { secs: 0.6, wet: 1.25 };

/**
 * Two that meet, as COMBOS: with their own element, with each other, and lightning with water and with earth. Any other pair with a subtype in it is what its
 * element makes (lava and water: Steam). `shock` s · `gems` · `glass`: spikes of it · `storm`: a cloud that strikes.
 */
export const SUBCOMBOS = {
    'air+lightning': { name: 'Thunderclap', dmg: 10, r: 4.6, push: 15 },
    'ice+water': { name: 'Deep Freeze', dmg: 6, freeze: 2.6 },
    'fire+lava': { name: 'Magma Burst', dmg: 13, r: 3, up: 7, burns: 3 },
    'crystal+earth': { name: 'Geode', dmg: 8, up: 8, gems: 3 },
    'lightning+water': { name: 'Live Water', dmg: 9, r: 6, shock: 1 },
    'earth+lightning': { name: 'Glass Spikes', dmg: 13, r: 2.6, up: 8, glass: 1 },
    'ice+lightning': { name: 'Thundercrack', dmg: 14, r: 4, push: 10 },
    'crystal+lightning': { name: 'Prism', dmg: 13, r: 8, beams: 6 },
    'lava+lightning': { name: 'Ash Storm', dmg: 5, daze: 0.8, storm: { r: 2.7, secs: 2.6, dps: 0, field: { every: 0.45, dmg: 5 } } },
    'ice+lava': { name: 'Black Glass', dmg: 11, r: 3, up: 5, daze: 0.8, glass: 2 },
    'crystal+ice': { name: 'Diamond Dust', dmg: 5, daze: 1.5, gems: 3 },
    'crystal+lava': { name: 'Crystal Bomb', dmg: 15, r: 3.4, push: 10 },
};
/** …and how each ends, with a swipe down: as one of the first six, or one of two of their own. */
export const SUBFINISH = {
    thunder: { name: 'Thunderfall', dmg: 5, n: 3, every: 0.16, r: 2.2, fells: 1 },
    gem: { name: 'Crystal Crush', dmg: 16, r: 2.8, fells: 1 },
    of: { Thunderclap: 'thunder', 'Live Water': 'thunder', 'Glass Spikes': 'thunder', Thundercrack: 'thunder', Prism: 'thunder', 'Ash Storm': 'thunder', Geode: 'gem', 'Diamond Dust': 'gem', 'Crystal Bomb': 'gem', 'Deep Freeze': 'Freeze', 'Black Glass': 'Freeze', 'Magma Burst': 'Lava' },
};
/** What two make, each an element or a subtype: a pair of their own, or their elements'. → a row, or null */
export const pairOf = (table, a, b) => {
    if (!a || !b || a === b) return null;
    const own = table[[a, b].sort().join('+')]; if (own) return own;
    const x = SUBS[a]?.of || a, y = SUBS[b]?.of || b;
    return x === y ? null : table[[x, y].sort().join('+')] || null;
};
