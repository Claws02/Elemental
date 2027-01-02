// ============================================================
// TRAINING — the Training Arena's numbers and move lists (src/training/)
// ============================================================
//
// A place to try controls before the game takes them (docs/TRAINING.md).
// Nothing here is read outside scene "training".
//
// MOVES[element][motion][stance]: 80. With one element, five motions of four:
// 20. With all four, tap, up, side and circle pick the element (HOME) and down
// is the element used last: 32.
//
// A move is data, a `kind` (src/training/Moves.js casts it) and its numbers:
//   bolt   flies at the target: n, spread, speed, r, dmg, arc, pierce, blast, every (s between)
//   lash   a line to the target, at once: reach, dmg
//   rush   the caster goes there: speed, secs, hit, dmg, past (ends behind them)
//   sweep  swung round in front of the caster: reach, arc (radians, all told), secs, dmg · tip: only its end strikes, that thick
//   burst  round the caster: r, dmg, up · dive: from the air, on landing · flat: shots that near are pressed into the ground
//   cone   ahead: len, angle, dmg
//   wave   travels along the ground: speed, len, wide, dmg
//   pillar out of the ground under the target: delay, r, dmg, up
//   rain   out of the sky on the target: n, over (s), r, dmg
//   zone   stays: at ('target'|'self'), r, secs, dps, pull, slow, hide
//   wall   in front of the caster: secs, wide, turns (sends bolts back), dps
//   guard  on the caster: secs, cut (share let through), turns, thorns
//   leap   the caster jumps: up, go (toward +, back −), `under` (another move as they leave), then `then` (another)
//   seek   (bolt, wave) turns toward the target as it goes, that fast · round: a wave that starts that far to the side
//   heal   health back: hp
// ============================================================

import { SUBCOMBOS, SUBFINISH, SUBMOVES } from './subtypes.js';

export const ELEMENTS = ['fire', 'earth', 'water', 'air'];
export const MOTIONS = ['tap', 'up', 'side', 'circle', 'down'];
export const STANCES = ['still', 'toward', 'back', 'air'];
/** With all four elements, the motion that is each one's. Down is nobody's: it is the element you used last. */
export const HOME = { tap: 'fire', up: 'earth', side: 'water', circle: 'air' };
/** What can be chosen: all four, or any of them: 'fire', 'earth+air', 'fire+earth+water' … (Motions.js reads them) */
export const MIXES = ['all', ...Array.from({ length: 14 }, (_, i) => ELEMENTS.filter((e, k) => i + 1 & 1 << k).join('+'))];

export const MOTION = {
    tapPx: 20,            // moved less than this: a tap
    holdMs: 380,          // a finger down and still this long: a hold (with the breath for a special move it sparks first: SPECIAL in subtypes.js)
    waits: 5,             // and at least this many frames after it rested: time to begin to lead, on a slow phone too
    beatMs: 150,          // …and still this long, then moved: the tap's move, steered (STEER)
    pauseMs: 80,          // a stroke that stops this long and goes on: its move, steered
    corner: { from: 55, past: 22, angle: 1.2, bow: 0.6 },   // …or that turns: px it had gone, px since, radians it turned by, and how bowed it may have been that way already
    restMs: 200,          // …or resting this long at the end of a stroke
    restPx: 7,            // how still is still
    step: 9,              // px between the points the turning is measured at
    turn: 3.5,            // radians turned, all told, to be a circle (a full one is 6.28)
    closed: 0.62,         // …with the ends no further apart than this share of the path
    upLean: 1.0,          // a stroke is up (or down) when it goes this many times more up than across
};
/**
 * Steering (Steer.js): the thumb stays down after the stroke and leads. `px` of it for all of it, `slack` of that does nothing. Across: that way.
 * Up: it lifts, or goes on faster. Down: it slows, stops, comes back. Let go, or back in the middle: it turns in at them for `home` s.
 */
export const STEER = {
    px: 62, slack: 0.18, most: 3.6, home: 0.9, turn: 6, slow: 0.6,        // most: s a steered shot can live · turn: 1/s, how fast it takes the way home · slow: of its speed, led
    shot: { light: 7.5, mid: 5.5, heavy: 4 }, fall: 5,         // 1/s · m/s a falling thing drifts
    wave: 2.6, zone: 4.5, rush: 4.5, body: 6,                   // rad/s · m/s · rad/s · m/s in the air
    lash: { secs: 0.9, arc: 1.35, share: 0.55, again: 0.45 },  // a whip kept going: s, radians to each side, its harm against the first, s before it can strike the same one again
    beam: [0.95, 0.7], cone: { wait: 0.2, turn: 0.75, share: 0.5 },      // radians across and up · a breath turned: s after, radians, its share
};
/**
 * How a stroke was made (Swing.js, D-038). `usual`: px/ms, what is ordinary before it knows your thumb; it learns `learn` of the way each stroke, within
 * `bounds`. `pace`: powers of 2 off that, slower to faster: hard is full, begins; quick begins, is full. `long` px of a stroke and `across` px of a circle: the same for
 * short and long. `lean` radians: begins, full. `press` ms of a tap: begins to be hard, full (a hold is MOTION.holdMs).
 */
export const SWING = {
    usual: { line: 1.1, round: 0.9 }, bounds: { line: [0.6, 1.7], round: [0.45, 1.4] }, learn: 0.07,
    pace: [-1.5, -0.6, 0.5, 1.2], long: [45, 80, 170, 280], across: [38, 60, 125, 200], lean: [0.2, 0.7], press: [170, 330], still: 6,
    hard: { harm: 0.3, size: 0.2, push: 0.4, speed: -0.1, lasts: 0.25, wind: 0.45, rest: 0.16, breath: 0.22 },
    quick: { harm: -0.24, size: -0.15, push: -0.3, speed: 0.15, lasts: -0.2, wind: -0.35, rest: -0.16, breath: -0.22 },
    // The share more of each, at the longest and widest (and that much less at the shortest).
    big: {
        bolt: { r: 0.25, spread: 0.25 }, sweep: { reach: 0.18, arc: 0.3, secs: 0.2 }, lash: { reach: 0.2 }, burst: { r: 0.3 }, wave: { len: 0.3, wide: 0.25 }, pillar: { r: 0.35 },
        rain: { r: 0.25 }, zone: { r: 0.35, across: 0.35 }, wall: {}, guard: { secs: 0.2 }, leap: { up: 0.22, go: 0.25, stone: 0.2 }, rush: { secs: 0.2 },
    },
    thin: { bolt: -0.12, sweep: -0.14, lash: -0.12, burst: -0.24, wave: -0.14, pillar: -0.18, rain: -0.14, zone: -0.3, wall: -0.2 },
    tall: 0.28,                                                  // a wall: its height
    // Leaned: m aside at its widest, for each m it has to go, and at most · s more it takes · m a wave starts out aside, rad/s it comes round · radians a rush
    // sets out at, the share of it spent coming round · m/s a leap goes that way · m what falls lands that way · m/s a pillar throws · a low one: s it slows, how high it still catches you
    curve: { by: 0.34, most: 3.4, slow: 0.35 }, over: { by: 0.34, most: 2.9 }, wave: { out: 3.4, seek: 2.6 }, rush: { side: 0.75, lean: 0.85, k: 0.5 }, leap: 6, rain: 1.9, pillar: 7,
    rise: { up: 4.5 }, low: { slow: 0.9, tall: 0.9 },
    words: { least: 0.3, hard: 'hard', quick: 'quick', line: ['close', 'far'], round: ['tight', 'wide'], rise: 'high', fall: 'low', left: 'from the left', right: 'from the right' },
};
export const STANCE = { push: 0.45, lean: 1.15, height: 0.45 };      // stick pushed this far, and more to/from the target than across it; feet this high is "in the air"
export const STRING = { gap: 1.3, order: ['still', 'toward', 'air'] };      // thumb-only: the same motion again within gap s goes on to the next
/**
 * What of theirs you may take (Take.js, D-045). `pickPx`: how near the finger must be on the glass, and `grace` ms a finger already down waits for it to come by. `reach` m from you.
 * `costs` of a breath to take it, `breath` a second to keep it, `most` s. `pull`: 1/s it closes on the thumb, `rate`: 1/s it answers, by its weight; `speed`: of its own, the most it moves at, and `least`.
 * `with` m: thrown together and this near, they are taken together, and go round `apart` m from each other. `high` m off the ground, at most.
 * `back` m/s it leaves at, at least; `home` s it turns in at them. `lift`: px above the finger it hangs, so that you see it; `onto` px from somebody, it goes for them. `near`, `far` m from the eye the thumb can lead it, `deep` m a px up or down the glass.
 */
export const TAKE = {
    pickPx: 58, grace: 260, reach: 26, costs: 0.14, breath: 0.42, most: 3.2, pull: 12, rate: { light: 18, mid: 13, heavy: 7.5 }, speed: 1.1, least: 20, back: 21, home: 1.1, lift: 38, onto: 44, near: 5, far: 26, deep: 0.075, high: 4.5, with: 3.5, apart: 0.7,
    wave: { from: 2.2, turn: 4.4, seek: 2.6, back: 10 },
};
/**
 * A wall or ice that goes on where the thumb draws (Drawn.js). `px` of thumb to a metre, begun after `from` px. `long` m in all, a piece every `step` m, laid at `speed` m/s; `breath` a metre.
 * `tough`: a piece against the wall it goes on from. `stone`: its harm to whoever it comes up under. `within` m of the middle. `most` s a pen can be down.
 */
export const DRAW = {
    px: 15, from: 14, long: 13, step: 1.1, speed: 19, breath: 0.026, tough: 0.34, stone: 7, within: 22.5, most: 5,
    ice: { r: 0.95, dmg: 7, freeze: 1.4, secs: 6, stands: 3.2 },
};
/**
 * A standing stone brought down (Topple.js). `holdMs` the thumb rests on it; `aim` px of drag before it points. `pad` px round a thin one. `breath` it takes; `most` in a round.
 * `fall`: 1/s², `flat`: radians when it is down, `wide` m to each side of it that is struck, `dmg`. The two blocks that go on: `speed`, how far (`rolls`), harm (`roll`), radians apart (`fan`).
 */
export const TOPPLE = { holdMs: 300, aim: 18, pad: 15, breath: 0.4, most: 5, fall: 9.5, flat: 1.5, wide: 1.5, dmg: 40, speed: 16, eases: 0.16, rolls: [34, 27], roll: 15, fan: 0.13 };
export const CAST = { buffer: 0.9, pickPx: 58, switchPx: 40, lockRange: 45, flash: 1.1 };
/** A blow you see land (Training.onBlow): from this much harm, to that much, it shakes the runes, the camera and whoever it hits, 0..1. `near`: how much closer the camera comes. */
export const BLOW = { from: 6, full: 20, hard: 0.6, near: 0.2 };
/** Nobody stays up: `most` s off the ground, whatever holds them there (air under a cloak, one blow after another), and they come down, at `down` m/s or more, until they stand on something. A ride and a great move have limits of their own. `off`, `hop`: m/s out and up, stepping off somebody they came down on. */
export const ALOFT = { most: 3.2, down: 9, off: 3.5, hop: 2.6 };
/**
 * Where the camera stands behind you, m and radians. `reach`: m toward the other one it looks. A phone held upright shows a narrow strip of the ring, so there it is
 * `upright`: further off, higher and wider; `at` is width over height, where that begins and where it is all of it. `great`: how much further off for a great move.
 */
export const CAM = { rate: 5, side: 0.2, pitch: 0.15, reach: 6, dist: 6.6, upright: { at: [1.15, 0.6], side: 0.2, pitch: 0.27, dist: 9.6, fov: 57, great: 1.3 } };
export const MARK = 5;                // s an element stays in your hands after a move, for the next hit to combine with
/** `toll`: the share of a blow's harm that comes off a full bar of 100, yours or theirs: it is what makes a round last 30 s to a minute. Only the bar goes slower: what a blow breaks, throws or shakes goes by all of it. */
export const ROUND = { again: 3, heroHp: 100, from: 5, toll: 0.52 };

/**
 * The arena's moves in the story (Field.js, D-052). `near` m: how close something that means you harm must be to be locked on, and `lose` m, let go of again.
 * `ranks`: the Power in an element (0..1) at which its moves go up a rank (POWER.worth). `special`: the level of Control that makes a special move of it. `great`: how strong you must be altogether (Progression.might) for a great one. `boss`: the share of a move's harm that one who stands like a wall takes: they are meant to last.
 */
export const FIELD = { near: 26, lose: 36, ranks: [0, 0.35, 0.7], special: 3, great: 1.4, boss: 0.6 };

/**
 * What a move takes (Tempo.js), the same for everyone in the ring. `wind`: s from the thumb to the move, element gathering in the
 * hand; struck hard then, it is lost. `rest`: s after it before the next. `breath`: the share of a full breath it uses.
 * A move weighs what its `heft` says, or its kind.
 */
export const TEMPO = {
    light: { wind: 0.12, rest: 0.5, breath: 0.17 }, mid: { wind: 0.22, rest: 0.68, breath: 0.23 }, heavy: { wind: 0.4, rest: 0.95, breath: 0.32 },
    kind: { bolt: 'light', lash: 'light', leap: 'light', rush: 'mid', cone: 'mid', sweep: 'mid', pillar: 'mid', zone: 'mid', wall: 'mid', guard: 'mid', rain: 'mid', strike: 'mid', burst: 'heavy', wave: 'heavy', heal: 'heavy' },
    dive: 0.14, guard: 0.06,                                    // s: a dive's wind-up is the fall itself; a guard goes up at once, and is paid for after
    back: 0.2,                                                  // breath regained a second
    again: { secs: 3, cost: 1.5, step: 0.5, most: 3 },          // the same move again this soon costs that much more, and `step` more each time after
    mix: 0.85,                                                  // a move of another element than the last, this soon, costs this share
    read: { back: 0.3, gap: 0.5 },                              // breath that comes back for answering a blow (blocked, met, returned, or knocked out of their hands); at most once in `gap` s
    winded: { slow: 1.7, until: 0.35, feeble: 0.45 },           // breath gone: wind-up and rest take this much longer until it is back to `until`; a throw or gust by hand has this share of its force
    hold: { cost: 0.3, rest: 0.5 },                             // held down, per s; rest after letting go
    hand: { throw: 0.16, gust: 0.2, steady: 0.26 },             // the game's own controls
    breaks: 9,                                                  // a blow this hard loses whoever takes it the move they were winding up
};

/**
 * The way the thumb goes is the way the element goes (D-036): tap, straight at them · up, it rises · side, it sweeps across ·
 * circle, it goes round · down, it comes down. In each row: standing · toward them (you go with it) · back (it defends) · in the air.
 */
const M = {
    fire: {
        tap: [
            { name: 'Fireball', kind: 'bolt', speed: 24, r: 0.3, dmg: 7, burn: 1 },
            { name: 'Flame Dash', kind: 'rush', speed: 17, secs: 0.42, hit: 1.5, dmg: 10, burn: 2 },
            { name: 'Backdraft', kind: 'leap', up: 4, go: -9, then: { kind: 'cone', len: 6, angle: 0.55, dmg: 10, push: 7, burn: 1 } },
            { name: 'Dragon Breath', kind: 'cone', len: 8, angle: 0.4, dmg: 12, push: 4, burn: 2 },
        ],
        up: [
            { name: 'Flame Pillar', kind: 'pillar', delay: 0.4, r: 1.5, dmg: 9, up: 8, burn: 2 },
            { name: 'Rising Fist', kind: 'rush', speed: 14, secs: 0.35, hit: 1.6, dmg: 15, up: 7, rise: 5 },
            { name: 'Fire Wall', kind: 'wall', secs: 5, wide: 4.4, dps: 12 },
            { name: 'Rocket Jump', kind: 'leap', up: 13, go: 1, heft: 'mid', under: { kind: 'burst', r: 3.9, tall: 6, dmg: 10, push: 7, burn: 2 } },
        ],
        side: [
            { name: 'Flame Whip', kind: 'lash', reach: 17, dmg: 7, burn: 1 },
            { name: 'Wheel of Fire', kind: 'wave', round: 2.4, seek: 2.6, speed: 14, len: 15, wide: 0.9, dmg: 9, burn: 2, heft: 'mid' },
            { name: 'Fire Fan', kind: 'sweep', reach: 5, arc: 2.4, secs: 0.38, dmg: 10, push: 9, burn: 2 },
            { name: 'Twin Crescents', kind: 'bolt', n: 2, bows: 1, speed: 22, r: 0.55, dmg: 5, burn: 1 },
        ],
        circle: [
            { name: 'Ring of Fire', kind: 'zone', at: 'target', r: 2.2, secs: 3, dps: 9 },
            { name: 'Ember Burst', kind: 'burst', r: 3.6, dmg: 18, push: 8, burn: 2 },
            { name: 'Flame Cloak', kind: 'guard', secs: 3, cut: 0.45, thorns: 9 },
            { name: 'Fire Swarm', kind: 'bolt', n: 6, every: 0.05, spread: 0.55, seek: 7, speed: 15, r: 0.22, dmg: 2, burn: 1, heft: 'mid' },
        ],
        down: [
            { name: 'Meteor', kind: 'rain', n: 1, over: 0.1, r: 3, dmg: 22, big: 1, burn: 3, fells: 1 },
            { name: 'Axe Kick', kind: 'leap', up: 7, go: 10, heft: 'mid', then: { kind: 'burst', r: 2.8, dmg: 15, burn: 2, push: 5, fells: 1, dive: true } },
            { name: 'Fire Rain', kind: 'rain', n: 9, over: 0.9, r: 1.5, dmg: 7, burn: 2, curtain: 5.4 },
            { name: 'Inferno', kind: 'burst', r: 5, dmg: 20, push: 9, dive: true, burn: 3 },
        ],
    },
    earth: {
        tap: [
            { name: 'Stone Shot', kind: 'bolt', n: 3, every: 0.1, spread: 0.03, speed: 30, r: 0.17, dmg: 3.5 },
            { name: 'Stone Ram', kind: 'rush', speed: 14, secs: 0.6, hit: 1.7, dmg: 14, push: 11, up: 3, fells: 1 },
            { name: 'Gravel Spray', kind: 'cone', len: 6, angle: 0.55, dmg: 14, push: 7 },
            { name: 'Stone Javelin', kind: 'bolt', speed: 36, r: 0.28, dmg: 15, push: 6, pierce: true, long: 1.9, heft: 'mid' },
        ],
        up: [
            { name: 'Boulder', kind: 'bolt', speed: 19, r: 0.55, dmg: 15, push: 8, arc: true, heft: 'mid' },
            { name: 'Fissure', kind: 'wave', speed: 20, len: 18, wide: 1.4, dmg: 22, up: 10 },
            { name: 'Stone Wall', kind: 'wall', secs: 6, wide: 4 },
            { name: 'Stepping Stone', kind: 'leap', up: 9.5, go: 0, stone: 3.2 },
        ],
        side: [
            { name: 'Swinging Stone', kind: 'sweep', tip: 1.3, reach: 11, arc: 2.6, secs: 0.46, dmg: 15, push: 9, r: 0.5 },
            { name: 'Rolling Boulder', kind: 'wave', speed: 14, len: 19, wide: 1.25, dmg: 23, push: 11, up: 3, fells: 1, round: 3.4, seek: 2.6 },
            { name: 'Mud Pit', kind: 'zone', at: 'target', r: 2, across: 2.6, secs: 4, dps: 2.5, slow: true },
            { name: 'Shard Fan', kind: 'bolt', n: 5, every: 0.03, spread: 0.15, speed: 26, r: 0.18, dmg: 3.5 },
        ],
        circle: [
            { name: 'Sinkhole', kind: 'zone', at: 'target', r: 3.4, secs: 2.2, dps: 8, pull: 13, slow: true, roots: 1.8, heft: 'heavy' },
            { name: 'Quake', kind: 'burst', r: 5.5, dmg: 20, push: 5, up: 4 },
            { name: 'Stone Armour', kind: 'guard', secs: 4, cut: 0.25 },
            { name: 'Orbiting Stones', kind: 'guard', secs: 5, cut: 0.4, orbit: { n: 6, r: 1.7, dmg: 7, every: 0.4, push: 6, loose: 3 } },
        ],
        down: [
            { name: 'Falling Stones', kind: 'rain', n: 5, over: 0.9, r: 1.4, dmg: 9 },
            { name: 'Rock Fist', kind: 'rush', speed: 12, secs: 0.45, hit: 1.6, dmg: 14, push: 7, hop: 4.5, fells: 1 },
            { name: 'Stone Slide', kind: 'rush', speed: 16, secs: 0.45, hit: 1.5, dmg: 12, away: true, leaves: { r: 1.8, dmg: 13, big: 1, fells: 1, fall: 1.5 } },
            { name: 'Earth Slam', kind: 'burst', r: 5, dmg: 26, push: 8, up: 5, dive: true, fells: 1 },
        ],
    },
    water: {
        tap: [
            { name: 'Water Bolt', kind: 'bolt', speed: 27, r: 0.26, dmg: 10 },
            { name: 'Water Drill', kind: 'rush', speed: 19, secs: 0.45, hit: 1.4, dmg: 15, past: true },
            { name: 'Water Cannon', kind: 'cone', len: 9, angle: 0.3, dmg: 13, push: 14, kick: 7 },
            { name: 'Ice Spears', kind: 'bolt', n: 3, spread: 0.1, speed: 30, r: 0.2, dmg: 4, chill: 0.36, ice: true },
        ],
        up: [
            { name: 'Geyser', kind: 'pillar', delay: 0.4, r: 1.6, dmg: 10, up: 8, lifts: 1 },
            { name: 'Tidal Wave', kind: 'wave', speed: 13, len: 18, wide: 3.2, dmg: 20, push: 9, fells: 1 },
            { name: 'Healing Spring', kind: 'heal', hp: 18 },
            { name: 'Waterspout', kind: 'leap', up: 11, go: 0, spout: 1, heft: 'mid', under: { kind: 'burst', r: 3.9, tall: 6, dmg: 14, up: 6 } },
        ],
        side: [
            { name: 'Water Whip', kind: 'lash', reach: 19, dmg: 10 },
            { name: 'Wave Ride', kind: 'rush', speed: 16, secs: 0.6, hit: 1.8, dmg: 14, push: 9 },
            { name: 'Mist Veil', kind: 'zone', at: 'self', r: 3.2, secs: 3.5, dps: 0, hide: true },
            { name: 'Water Sickle', kind: 'sweep', reach: 10, arc: 2.8, secs: 0.32, dmg: 14, push: 4, tall: 5 },
        ],
        circle: [
            { name: 'Whirlpool', kind: 'zone', at: 'target', r: 3.4, secs: 2.8, dps: 5, pull: 12 },
            { name: 'Ice Ring', kind: 'burst', r: 3.8, dmg: 10, freeze: 2 },
            { name: 'Water Shield', kind: 'guard', secs: 2.6, cut: 0.15 },
            { name: 'Bursting Orb', kind: 'bolt', bows: 1.1, speed: 19, r: 0.5, dmg: 14, blast: 3, heft: 'mid' },
        ],
        down: [
            { name: 'Waterfall', kind: 'rain', n: 1, over: 0.1, r: 3, dmg: 22, big: 1, fells: 1 },
            { name: 'Splash Kick', kind: 'rush', speed: 15, secs: 0.36, hit: 1.6, dmg: 14, push: 7, hop: 3.5 },
            { name: 'Undertow', kind: 'wave', speed: 15, len: 13, wide: 2.2, dmg: 11, push: -7, fells: 1, low: 0.45, mires: 1.6, heft: 'mid' },
            { name: 'Downpour', kind: 'rain', n: 9, over: 1.2, r: 1.5, dmg: 4.5 },
        ],
    },
    air: {
        tap: [
            { name: 'Air Bullet', kind: 'bolt', speed: 34, r: 0.3, dmg: 9, push: 5 },
            { name: 'Palm Strike', kind: 'rush', speed: 16, secs: 0.3, hit: 1.5, dmg: 13, push: 13 },
            { name: 'Backstep Shot', kind: 'leap', up: 4, go: -11, then: { kind: 'bolt', speed: 30, r: 0.35, dmg: 9, push: 6 } },
            { name: 'Gust', kind: 'cone', len: 11, angle: 0.4, dmg: 13, push: 13 },
        ],
        up: [
            { name: 'Lift', kind: 'pillar', delay: 0.25, r: 1.7, dmg: 9, up: 10, lifts: 1 },
            { name: 'Rising Gale', kind: 'rush', speed: 15, secs: 0.38, hit: 1.7, dmg: 10, up: 10, lifts: 1, rise: 8 },
            { name: 'Wind Leap', kind: 'leap', up: 11, go: -3 },
            { name: 'Updraft', kind: 'pillar', delay: 0.2, r: 2.4, dmg: 9, up: 12, lifts: 1 },
        ],
        side: [
            { name: 'Wind Blade', kind: 'bolt', bows: 0.7, speed: 26, r: 0.7, dmg: 9, pierce: true },
            { name: 'Slipstream', kind: 'rush', speed: 21, secs: 0.38, hit: 1.3, dmg: 13 },
            { name: 'Crosswind', kind: 'wall', secs: 4, wide: 4.4, turns: true },
            { name: 'Blade Storm', kind: 'bolt', n: 5, every: 0.09, spread: 0.13, speed: 26, r: 0.45, dmg: 3 },
        ],
        circle: [
            { name: 'Whirlwind', kind: 'zone', at: 'target', r: 2.8, secs: 2.6, dps: 7.5, pull: 10 },
            { name: 'Rush Past', kind: 'rush', speed: 20, secs: 0.6, hit: 1.4, dmg: 13, past: true },
            { name: 'Deflect', kind: 'guard', secs: 1.4, cut: 0.1, turns: true },
            { name: 'Eye of the Storm', kind: 'zone', at: 'self', follow: true, eye: 1.2, r: 4.8, secs: 3, dps: 18, pull: -8, hang: 2.6, aside: 1.2, heft: 'heavy' },
        ],
        down: [
            { name: 'Downburst', kind: 'rain', n: 1, over: 0.1, r: 3.6, dmg: 20, big: 1, down: true, fells: 1 },
            { name: 'Leap Strike', kind: 'leap', up: 7, go: 11, then: { kind: 'burst', r: 3.6, dmg: 12, push: 8, dive: true } },
            { name: 'Pressure', kind: 'burst', r: 4.6, dmg: 14, push: 13, flat: 2.5, heft: 'mid' },
            { name: 'Falling Gale', kind: 'burst', r: 4.5, dmg: 21, push: 13, dive: true },
        ],
    },
};
/**
 * More of them, on nobody's thumb until they are put there (Sets.js, D-042). Each goes the way of its stroke too, and does something none of the eighty does:
 * `bows`: out to the side the thumb went, and in again (two of it: one from each side) · `leaves`: what comes down where you stood.
 * `splits` into n on the way, each `share` of its harm · `returns` to the hand, through them again · `skips` along the ground (jump it) · `hangs` s over the
 * shoulders before it goes · `row`: one after another, from you to them and past · `ring`: every way at once (it and a row hit nobody twice) · `both`: from both sides at once · `mine`: lies there until somebody
 * walks on it · `drain`: the share of its harm that mends you · `hides` s, leaving a veil · a `push` below 0 drags them to you.
 * `as`: how the body makes it. `says`: what it does, in a few words.
 */
const N = {
    fire: {
        tap: {
            split: { name: 'Split Flame', kind: 'bolt', speed: 22, r: 0.34, dmg: 9, burn: 1, splits: { n: 3, share: 0.45 }, heft: 'mid', says: 'One that becomes three on the way' },
            fuse: { name: 'Slow Fuse', kind: 'bolt', speed: 24, r: 0.26, dmg: 3, sticks: { secs: 1.1, r: 2.6, dmg: 13, up: 5, push: 6 }, heft: 'mid', says: 'Sticks to them, and goes off a moment later' },
            embers: { name: 'Waiting Embers', kind: 'bolt', n: 4, hangs: 0.55, every: 0.16, seek: 6, speed: 20, r: 0.24, dmg: 3, burn: 1, heft: 'mid', says: 'Four wait at your shoulders, then go one by one' },
        },
        up: {
            walk: { name: 'Fire Walk', kind: 'pillar', row: 4, delay: 0.18, r: 1.2, dmg: 9, up: 5, burn: 2, as: 'toward', says: 'Pillars walk from you to them' },
            lob: { name: 'Fire Lob', kind: 'bolt', arc: true, speed: 17, r: 0.45, dmg: 9, blast: 2.6, burn: 2, heft: 'mid', says: 'Goes up and over, and bursts' },
        },
        side: {
            crescent: { name: 'Returning Crescent', kind: 'bolt', returns: true, pierce: true, speed: 20, r: 0.6, dmg: 9, burn: 1, heft: 'mid', says: 'Cuts through, and again on its way back' },
            wheels: { name: 'Twin Wheels', kind: 'wave', both: true, round: 2.8, seek: 2.6, speed: 13, len: 15, wide: 0.8, dmg: 11, burn: 1, says: 'One wheel from each side' },
        },
        circle: {
            trap: { name: 'Ember Trap', kind: 'zone', at: 'ahead', r: 1.5, secs: 9, mine: { r: 2.6, dmg: 18, up: 7, burn: 2 }, says: 'Lies there until somebody steps on it' },
            double: { name: 'Burning Double', kind: 'zone', at: 'self', r: 1.7, secs: 4, hides: 1.4, double: true, slips: 9, mine: { r: 2.8, dmg: 16, up: 5, burn: 1 }, as: 'back', says: 'You slip away. A burning you stands there, and bursts' },
            pinwheel: { name: 'Pinwheel', kind: 'bolt', n: 9, ring: true, spread: 0.698, every: 0.02, speed: 18, r: 0.34, dmg: 12, burn: 1, heft: 'mid', says: 'Flame thrown out every way at once' },
        },
        down: {
            creep: { name: 'Creeping Rain', kind: 'rain', row: 5, n: 5, over: 0.7, r: 1.6, dmg: 11, burn: 2, says: 'Fire falls in a line, from you to them' },
            stomp: { name: 'Ember Stomp', kind: 'burst', r: 3.4, dmg: 14, up: 5, flat: 1.5, burn: 1, heft: 'mid', as: 'toward', says: 'Stamps out what flies at you, and scorches all round' },
        },
    },
    earth: {
        tap: {
            skip: { name: 'Skipping Stone', kind: 'bolt', skips: 3, speed: 21, r: 0.3, dmg: 10, push: 3, trip: 0.8, says: 'Skips along the ground at their legs. They can jump it' },
            recall: { name: 'Called Stone', kind: 'bolt', behind: 6, speed: 21, r: 0.55, dmg: 15, push: 6, heft: 'mid', says: 'Comes up behind them, and flies to you' },
            split: { name: 'Splitting Rock', kind: 'bolt', speed: 20, r: 0.45, dmg: 11, push: 5, splits: { n: 4, share: 0.36 }, heft: 'mid', says: 'One that becomes four on the way' },
        },
        up: {
            teeth: { name: 'Stone Teeth', kind: 'pillar', row: 5, delay: 0.16, r: 1.15, dmg: 15, up: 6, as: 'toward', says: 'Stone breaks out in a line, from you to them' },
            catapult: { name: 'Catapult', kind: 'bolt', arc: true, n: 3, every: 0.12, spread: 0.1, speed: 17, r: 0.4, dmg: 5, push: 4, heft: 'mid', says: 'Three stones, up and over' },
        },
        side: {
            disc: { name: 'Returning Disc', kind: 'bolt', returns: true, pierce: true, speed: 19, r: 0.5, dmg: 8, push: 4, heft: 'mid', says: 'Goes through, and comes back through' },
            mill: { name: 'Grinding Stones', kind: 'wave', both: true, round: 3, seek: 2.6, speed: 12, len: 15, wide: 1, dmg: 13, push: 5, says: 'One boulder from each side' },
        },
        circle: {
            grip: { name: 'Stone Grip', kind: 'zone', at: 'target', r: 1.8, secs: 0.7, dps: 11, slow: true, roots: 1.5, says: 'The ground takes hold of their feet' },
            trap: { name: 'Buried Trap', kind: 'zone', at: 'ahead', r: 1.5, secs: 9, mine: { r: 2.8, dmg: 16, up: 9, fells: 1 }, says: 'Throws up whoever steps on it' },
        },
        down: {
            burrow: { name: 'Burrow', kind: 'rush', burrows: true, speed: 14, secs: 0.9, hit: 0, r: 2, dmg: 14, up: 9, as: 'toward', says: 'Down into the ground, and up again under them' },
            drop: { name: 'Boulder Drop', kind: 'rain', n: 1, over: 0.1, r: 2.6, dmg: 24, big: 1, fells: 1, says: 'One great stone, straight down' },
            stomp: { name: 'Ground Stomp', kind: 'burst', r: 6, dmg: 13, up: 7, heft: 'mid', as: 'toward', says: 'Everybody near you leaves the ground' },
        },
    },
    water: {
        tap: {
            drain: { name: 'Siphon', kind: 'bolt', speed: 20, r: 0.32, dmg: 10, drain: 0.6, heft: 'mid', says: 'What it takes from them mends you' },
            wait: { name: 'Waiting Ice', kind: 'bolt', n: 3, hangs: 0.6, every: 0.14, speed: 30, r: 0.2, dmg: 4.5, chill: 0.3, ice: true, heft: 'mid', as: 'air', says: 'Three spears wait at your shoulders, then go' },
        },
        up: {
            cloud: { name: 'Rain Cloud', kind: 'zone', at: 'target', cloud: true, r: 1.8, secs: 4, dps: 5, says: 'Hangs over them, goes where they go, and soaks them' },
            row: { name: 'Geyser Row', kind: 'pillar', row: 4, delay: 0.2, r: 1.3, dmg: 11, up: 7, lifts: 1, as: 'toward', says: 'Geysers in a line, from you to them' },
            orb: { name: 'Lobbed Orb', kind: 'bolt', arc: true, speed: 16, r: 0.5, dmg: 13, blast: 3, push: 5, heft: 'mid', says: 'Goes up and over, and bursts' },
        },
        side: {
            tether: { name: 'Water Tether', kind: 'lash', reach: 16, dmg: 6, leash: { secs: 2.6, len: 5, snap: 7, pull: 9, breaks: 9 }, heft: 'mid', says: 'A rope between you. It lets them go no further' },
            riptide: { name: 'Riptide', kind: 'lash', reach: 17, dmg: 9, push: -13, says: 'Catches them, and drags them to you' },
            cross: { name: 'Crossing Waves', kind: 'wave', both: true, round: 3.4, seek: 2.6, speed: 13, len: 14, wide: 1.5, dmg: 12, push: 4, says: 'One wave from each side' },
        },
        circle: {
            trap: { name: 'Frost Trap', kind: 'zone', at: 'ahead', r: 1.5, secs: 9, mine: { r: 2.6, dmg: 10, freeze: 1.8 }, says: 'Freezes whoever steps on it' },
            breaker: { name: 'Breaker', kind: 'burst', r: 5, dmg: 18, push: 13, says: 'A ring of water that throws everybody back' },
        },
        down: {
            hail: { name: 'Hail', kind: 'rain', n: 9, over: 1, r: 1.3, dmg: 5, chill: 0.14, ice: true, says: 'Ice out of the sky. It adds up, and freezes' },
            hook: { name: 'Dragging Kick', kind: 'rush', speed: 15, secs: 0.36, hit: 1.6, dmg: 13, push: -9, hop: 3.5, as: 'toward', says: 'In at them, and drags them past you' },
        },
    },
    air: {
        tap: {
            echo: { name: 'Second Wind', kind: 'bolt', speed: 32, r: 0.34, dmg: 12, push: 6, again: 0.85, heft: 'mid', says: 'Throws the last move you made once more' },
            needle: { name: 'Wind Needle', kind: 'bolt', speed: 50, r: 0.2, dmg: 9, pierce: true, says: 'The quickest thing there is' },
            draw: { name: 'Drawn Breath', kind: 'cone', len: 10, angle: 0.4, dmg: 14, push: -12, as: 'back', says: 'Pulls everybody in front of you in' },
        },
        up: {
            devils: { name: 'Dust Devils', kind: 'pillar', row: 4, delay: 0.15, r: 1.3, dmg: 9, up: 9, lifts: 1, as: 'toward', says: 'They walk from you to them, and lift' },
            vanish: { name: 'Vanish', kind: 'leap', up: 5, go: -7, hides: 1.6, as: 'back', says: 'Back and away, and nobody sees where' },
        },
        side: {
            again: { name: 'Returning Wind', kind: 'bolt', returns: true, pierce: true, speed: 24, r: 0.6, dmg: 8, push: 4, heft: 'mid', says: 'Goes through, and comes back through' },
            cross: { name: 'Crossing Gales', kind: 'wave', both: true, round: 3, seek: 2.6, speed: 16, len: 15, wide: 1.2, dmg: 11, up: 5, says: 'Wind from both sides at once' },
        },
        circle: {
            trap: { name: 'Caught Breath', kind: 'zone', at: 'ahead', r: 1.6, secs: 9, mine: { r: 3, dmg: 10, up: 12, lifts: 1 }, says: 'Lifts whoever steps on it' },
            blades: { name: 'Blade Ring', kind: 'bolt', n: 9, ring: true, spread: 0.698, speed: 22, r: 0.5, dmg: 12, pierce: true, heft: 'mid', says: 'Blades thrown out every way at once' },
        },
        down: {
            hammers: { name: 'Hammer Row', kind: 'rain', row: 4, n: 4, over: 0.6, r: 1.8, dmg: 12, down: true, fells: 1, says: 'The wind comes down in a line, from you to them' },
            implode: { name: 'Implosion', kind: 'burst', r: 5.5, dmg: 13, push: -14, heft: 'mid', as: 'back', says: 'Everybody near you is pulled in' },
        },
    },
};
/** `MOVES[element][motion]`: the four it has by how you stand, beside them the ones that can be put in their place (`spare`), and what it is as its subtype (`sub`, data/subtypes.js). */
export const MOVES = Object.fromEntries(ELEMENTS.map(el => [el, Object.fromEntries(MOTIONS.map(m => [m, {
    ...Object.fromEntries(STANCES.map((s, i) => [s, { ...M[el][m][i], id: `${el}.${m}.${s}`, el }])),
    ...Object.fromEntries(Object.entries(N[el][m]).map(([k, mv]) => [k, { ...mv, id: `${el}.${m}.${k}`, el, spare: true }])),
    ...SUBMOVES[el][m],
}]))]));
/** What the new ones share. `turn`: s out before it comes back, past them by `past` m · `split`: that share of the way (nearer than `whole` m it stays in one piece) · `bounce` m/s up · `arm` s before a trap is live, `beat` s between its rings of light, `most` of them, `ahead` that share of the way to them. */
export const MORE = { across: 0.1, past: 3, turn: 1.1, split: 0.45, whole: 3, fan: 0.16, first: 4, bounce: 2.4, g: 14, row: 0.13, arm: 0.6, beat: 1.2, most: 3, ahead: 0.5, veil: { r: 2.2, secs: 1.5 } };

/** What the tricks share (Tricks.js, D-046). `cloud`: m up, m/s it goes after them · `up` s a stone from behind them stands before it goes. */
export const TRICKS = { cloud: { high: 3.3, speed: 3.6 }, up: 0.28 };

/** Kept up while the finger stays down. */
export const HOLDS = {
    fire: { name: 'Flame Jet', kind: 'beam', reach: 12, dps: 17, tick: 0.2 },
    earth: { name: 'Stone after Stone', kind: 'volley', every: 0.36, bolt: { kind: 'bolt', speed: 24, r: 0.3, dmg: 7, push: 3, arc: true } },
    water: { name: 'Stream', kind: 'beam', reach: 16, dps: 15, tick: 0.2 },
    air: { name: 'Cyclone', kind: 'vortex', r: 5.5, dps: 11, tick: 0.25, pull: 14 },
};

/**
 * Swipe up and keep holding: carried by your element (src/training/Ride.js). `speed` m/s, `grip`/`drag`: how fast it answers the stick · runs on
 * without it, 1/s; `low`/`top`: m between feet and ground; `climb` m/s; `pop`: m/s it leaves the ground at; `breath`: the share of it used a second.
 * `touch`: whoever it runs into, or (`under` m) has it over them. `end`: what letting go becomes, once it is open to you (MASTERY).
 */
export const RIDES = {
    earth: { name: 'Riding Slab', stance: 'surf', speed: 9.5, grip: 1.7, drag: 0.5, run: 1.6, low: 0.75, top: 4.5, climb: 3.2, pop: 3, sway: [2, 0.03], breath: 0.13,
        touch: { r: 1.1, speed: 5, every: 1, dmg: 10, push: 9 },
        end: { name: 'Slab Throw', el: 'earth', kind: 'bolt', heft: 'mid', big: true, speed: 24, r: 0.62, dmg: 19, push: 10, wind: 0.08 } },
    water: { name: 'Water Jet', stance: 'jet', speed: 8, grip: 6, drag: 4, low: 1.2, top: 6.5, climb: 5.5, pop: 6, sway: [3.4, 0.12], breath: 0.15,
        touch: { r: 0.9, under: 7, every: 0.35, dmg: 3, push: 3 },
        end: { name: 'Falling Tide', el: 'water', kind: 'burst', heft: 'mid', dive: true, r: 4.2, dmg: 15, push: 8, up: 3, wind: 0.08 } },
    fire: { name: 'Jet Flight', stance: 'thrust', speed: 13.5, grip: 3.2, drag: 1.1, low: 0.6, top: 7.5, climb: 7, dive: 8, sink: 1.6, pop: 7.5, breath: 0.23,
        touch: { r: 0.8, under: 3, every: 0.4, dmg: 3, burn: 1 },
        end: { name: 'Comet', el: 'fire', kind: 'burst', heft: 'mid', dive: true, r: 3.6, dmg: 18, burn: 2, push: 7, wind: 0.08 } },
    air: { name: 'Wind Ball', stance: 'ball', speed: 11, grip: 2.6, drag: 0.7, low: 1.05, top: 5, bob: 0.12, fall: 20, pop: 5, breath: 0.12,
        touch: { r: 1.0, speed: 4, every: 0.8, dmg: 6, push: 13, lift: 4 },
        end: { name: 'Loosed Ball', el: 'air', kind: 'wave', heft: 'mid', speed: 16, len: 15, wide: 2.4, dmg: 13, push: 13, up: 5, wind: 0.08 } },
};
/** `thumb` px up or down for all of the climb, `slack` of it that does nothing; `aside` px for a burst of speed. Struck by `falls`, you come off. */
export const RIDE = { thumb: 70, slack: 0.18, aside: 52, boost: { k: 1.75, secs: 0.45, breath: 0.14 }, falls: 9, least: 0.7, rest: 0.25, leash: 24, most: 9 };
/** What doing a thing well opens (Mastery.js). Nothing here is needed, and nothing you had is taken away. */
export const MASTERY = {
    'ride.earth': { need: 12, el: 'earth', name: 'Slab Throw', unit: 's', how: 'Ride the slab', then: 'Let go, and the slab flies at them.' },
    'ride.water': { need: 12, el: 'water', name: 'Falling Tide', unit: 's', how: 'Ride the jet', then: 'Let go, and all that water comes down with you.' },
    'ride.fire': { need: 10, el: 'fire', name: 'Comet', unit: 's', how: 'Fly on fire', then: 'Let go, and you come down burning.' },
    'ride.air': { need: 12, el: 'air', name: 'Loosed Ball', unit: 's', how: 'Ride the wind ball', then: 'Let go, and it goes on without you, at them.' },
    block: { need: 5, name: 'Counter', how: 'Stop blows with a wall or a guard', then: 'A move made right after a block hits harder.', secs: 1.2, worth: 1.35 },
    answer: { need: 5, name: 'Quick Hands', how: 'Meet or return their shots', then: 'After an answer, your next move needs no wind-up.', secs: 1.2 },
};

/** A move of one element (landing or not), then a hit with another. Whichever came first; keyed by both names in alphabetical order. */
export const COMBOS = {
    'air+water': { name: 'Freeze', dmg: 6, freeze: 2.2 },
    'air+fire': { name: 'Firestorm', dmg: 14, r: 3.5, up: 6, lifts: 1 },
    'earth+fire': { name: 'Lava', dmg: 6, zone: { r: 2, secs: 3, dps: 11 } },
    'fire+water': { name: 'Steam', dmg: 7, daze: 1.4 },
    'earth+water': { name: 'Mud', dmg: 4, slow: 3 },
    'air+earth': { name: 'Sandstorm', dmg: 6, daze: 1, r: 3 },
    ...SUBCOMBOS,
};

/**
 * More made of what you have (Chains.js). Spike: thrown up, then a swipe down within `spike.secs` (at the top they hang for up to `hang` s; a swipe begun while they are up counts for `late` s, however long the phone takes to read it) · Closing Ring: something turning round them, then a tap ·
 * Return Cut: sideways, then sideways the other way. And a pair of elements (COMBOS), then a swipe down within `end` s: FINISH.
 */
export const CHAIN = { end: 3, spike: { name: 'Spike', secs: 1.9, hang: 0.55, late: 1, wind: 0.22, dmg: 13, r: 2.4, fall: 20 }, ring: { name: 'Closing Ring', dmg: 12, secs: 0.28 }, cut: { name: 'Return Cut', secs: 2.4, more: 1.35, back: 1.2 } };
export const FINISH = {
    Freeze: { name: 'Shatter', dmg: 17, r: 3.4, push: 9 },
    Firestorm: { name: 'Fire Tornado', dmg: 5, burn: 2, zone: { el: 'fire', r: 2.5, secs: 2.4, dps: 9, pull: 9, tornado: 5 } },
    Lava: { name: 'Eruption', dmg: 17, r: 3, up: 9, burn: 3, wait: 0.25 },
    Steam: { name: 'Scalding Rain', dmg: 3, rain: { n: 9, over: 0.9, r: 1.6, dmg: 3 }, daze: 1.6 },
    Mud: { name: 'Swallowed', dmg: 13, r: 2.4, roots: 2 },
    Sandstorm: { name: 'Buried', dmg: 14, r: 2.6, fells: 1, slow: 3 },
};
// The subtypes' pairs end as one of those, or as one of two of their own. `as`: whose end it is.
for (const [k, as] of Object.entries(SUBFINISH.of)) FINISH[k] = { ...(FINISH[as] || SUBFINISH[as]), as };

/** A wall of wind, as seen: its body, its brightest. */
export const LOOK = { air: [0xe6f2ee, 0xffffff] };

/**
 * One move meeting another (src/training/Clash.js). What each brings is its damage × `mass` of its element ×
 * `beats` over the other's. Within `even` of each other, both are spent; otherwise the stronger goes on with what's left.
 */
export const CLASH = {
    mass: { earth: 1.6, water: 1.2, ice: 1.1, fire: 1, air: 0.8 },
    beats: { 'water>fire': 1.8, 'fire>ice': 1.8, 'earth>ice': 1.3, 'earth>water': 1.15, 'air>fire': 1.2 },
    even: 1.25, least: 0.4,                                     // the winner never keeps less than this
    kind: { wave: 1.7, big: 1.5, rush: 1.2, cone: 1.2, lash: 1, burst: 1.3 },
    wall: { earth: 95, fire: 26, air: 30 },                     // what a wall takes before it falls
    column: 45,                                                 // …and a raised column
    heavy: 0.4,                                                 // m: a stone this big isn't turned by wind, only pushed aside
    shove: 14,                                                  // m/s it is pushed so when it comes from straight above
    aside: 0.6,                                                 // radians
};
/** Power (Training.js, Moves.js): what a move is worth grows as its element lands, and with a real source at hand. */
export const POWER = {
    at: [0, 50, 125],                                           // what somebody has gathered this round → their rank
    taken: 0.5,                                                 // what they take counts this much of what they land
    worth: [1, 1.18, 1.4], fixed: { one: 0, two: 1, three: 2 },
    near: 1.15, reach: 5,                                       // a flame, water, loose stone or falling height within m: that much more
    size: 0.5,                                                  // how radius, width and count follow: power ^ this
};
/**
 * Your own wall, standing in front of you, and then another move: the two are one (Moves._through). `wall+move`.
 * Same thumb, no new gesture. `needs`: seconds it must have stood.
 */
export const THROUGH = {
    'earth+water': { name: 'Split Wall', dmg: 22, speed: 17 },          // water cuts it across: the top half goes, a wave behind it
    'earth+earth': { name: 'Battering Wall', dmg: 24, speed: 13, len: 16, fells: 1 },     // the whole of it, along the ground
    'earth+air': { name: 'Shard Storm', dmg: 5, n: 8, speed: 27, spread: 0.1 },  // blown to pieces, all of them at them
    'earth+fire': { name: 'Molten Wall', dmg: 20, speed: 16, burn: 3 },  // the top half, red hot
    'fire+air': { name: 'Walking Fire', dmg: 17, speed: 12, len: 16, burn: 3 },  // the wall of flame goes with the wind
    'fire+water': { name: 'Scalding Cloud', dmg: 13, len: 8, angle: 0.5, daze: 1.1 },
    reach: 4.5, needs: 0.25, launch: 1.5,                               // m in front · s · m up from the ground the top half starts
};
/** A move made as an enemy's shot arrives answers it, if it is the same element (or air, which turns anything light). */
export const ANSWER = { reach: 7, secs: 0.8, back: 1.15, taken: 1.35 };    // m, s before it lands, its harm going back, a fire move that took a fire in
/** The game's own controls, in here (Hands.js). `stone`: what one thrown does to a fighter, and more per kg·m/s, on top of the game's own. */
export const HANDS = { pickPx: 74, reach: 14, gust: 14, gustLen: 9, wind: 46, stream: 8, jet: 8, ball: 14, stone: [6, 0.13], orb: 9, face: 0.45 };            // `face`: m from a wall's middle to its face, and a little
/** What the elements are made of on screen, and how long it stays (Matter.js, Stories.js). */
export const MATTER = {
    gather: 0.11,                                               // s a shot takes from its source to the hand
    gravity: 18, bounce: 0.32, roll: 2.6, rest: 7,              // loose stone: m/s², share kept, 1/s, s it lies there
    ember: 2.6, puddle: 9, frost: 5, ripple: 1,                 // s a patch of fire, a puddle, ice on the ground last
    gust: { secs: 0.5, stone: 0.55, flame: 0.22, cloth: 5 },    // a gust's life; how far it moves stones, flames, cloaks
};
/** The gourd at the hip (Flask.js): where on the hips, how it leans. `pour`: the share of a whip that runs from it (or the pond) up to the hand. */
export const FLASK = { at: [-0.25, -0.05, 0.03], lean: [0.12, 0, 0.16], pour: 0.2 };

/** How the body carries a rush (HeroModel._moving), and for how many `secs` it follows through after any other move. */
export const POSES = { secs: 0.42, rush: { fire: 'dash', water: 'slide', earth: 'surf', air: 'dash' } };

/**
 * What falls (Moves._rain), and what stops it. A wall with something coming down on whoever stands behind it bends over them:
 * `deep` m of cover, `most` if they have backed away; who raises a wall has their feet planted `plant` s. `from` m up, `speed` m/s: that is how long there is to answer. `lead`: how much of the way they will have walked by then it allows for (1: all of it): keep walking straight and it finds you, turn and it does not.
 */
export const ABOVE = { from: 13, speed: 15, big: 13, lead: 0.7, deep: 3.6, most: 5.4, plant: 0.55, fold: 0.18, sees: 1.5, meets: 1.2 };

/**
 * What an element does to a body (States.js). Held is held: no moving, no casting. `rest`: s after any of them before the next can take hold.
 *   frozen   ice over all of them. It takes `ice` harm before it cracks open; a blow that does it hurts `shatter` times as much. Fire melts it
 *   floored  off their feet and on their back; tumble: thrown up, turning over, until they land
 *   clay     mud on them, baked hard round them by fire
 *   rooted   feet held in stone: they can cast, not walk; a dash or a leap tears them out
 *   blind    steam or sand in the eyes: aims `off` m wide
 *   slick    a frozen puddle underfoot: the share of your own steering that takes hold, the same at every frame rate
 *   chill    ice spears add up; at 1 they freeze. Soaked, twice as fast, and ice lasts longer on them
 */
export const STATE = {
    frozen: { most: 2.8, ice: 24, shell: 0.5, shatter: 1.35, wet: 1.3, slide: 1.3, chill: 1.8 },
    floored: { secs: 0.7, up: 0.4 }, tumble: { most: 1.3, spin: 7, after: 0.35 },
    clay: { secs: 1.5, shell: 0.6, ice: 18 }, shocked: {}, blind: { off: 1.9 },
    soaked: { secs: 5, hot: 0.7, dry: 2.5 }, mud: { secs: 4 }, slick: { grip: 0.17 },
    // Your own element's motion while in the ice: s it takes Fire to melt it, Water to bend it off, and the breath. What Water takes off flies at whoever is nearest, within `far` m.
    out: { fire: 0.45, water: 0.4, breath: 0.12, far: 22, ice: { name: 'Thrown Ice', kind: 'bolt', el: 'water', ice: true, n: 3, spread: 0.05, speed: 24, r: 0.16, dmg: 3 } },
    rest: 2.6, struggle: 0.16, thaw: 0.5,                       // s a tap takes off · s before it ends that it starts to shake
};

/**
 * The lessons (Coach.js builds the rest from the lists above): one element's, or all four's.
 * `block`: what stops what your partner drops on you, and what they drop. `meet`, `answer`: the same for a shot of your own.
 */
export const LESSON = {
    chapters: ['Standing', 'Your swing', 'Attacking', 'Defending', 'In the air', 'Being hit', 'Together', 'In your hands', 'Special moves'],
    stroke: { tap: 'tap', up: 'swipe up', side: 'swipe sideways', circle: 'draw a circle', down: 'swipe down' },
    does: {
        bolt: 'It flies at them.', lash: 'It strikes at once, and stops what it touches on the way.', sweep: 'It swings round across them.', rush: 'It carries you to them.', burst: 'All round you.', cone: 'Everything in front of you.',
        wave: 'It runs along the ground.', pillar: 'It comes up under them.', rain: 'It falls on them out of the sky.', zone: 'It stays there a while.', wall: 'It stops what comes, and bends over you if something falls.',
        guard: 'It takes the blows for you.', leap: 'It throws you clear.', heal: 'It mends you.',
    },
    block: { all: ['up', 'fire.down.still'], fire: ['up', 'water.down.air'], earth: ['up', 'fire.down.still'], water: ['circle', 'fire.down.still'], 'water+air': ['circle', 'fire.down.still'], air: ['side', 'earth.down.still'] },
    meet: { all: ['tap', 'water.down.air'], fire: ['tap', 'water.down.air'], earth: ['tap', 'fire.down.back'], water: ['tap', 'fire.down.back'], air: ['tap', 'fire.down.back'] },
    answer: { all: ['tap', 'fire.tap.still'], fire: ['tap', 'fire.tap.still'], earth: ['tap', 'earth.tap.still'], water: ['tap', 'water.tap.still'], air: ['tap', 'fire.tap.still'] },
    combos: [['circle', 'side'], ['circle', 'tap'], ['up', 'tap'], ['side', 'tap'], ['side', 'up'], ['circle', 'up']],
    walls: { all: [['up', 'side', 'earth+water'], ['up', 'circle', 'earth+air'], ['up', 'tap', 'earth+fire'], ['up', 'circle', 'fire+air'], ['up', 'side', 'fire+water']], earth: [['up', 'tap', 'earth+earth']] },
    // Three by the way the thumb goes, and one that ends a pair: what to draw, and what it is called (Chains.js).
    chains: [['up', 'down', 'Spike', 'They go up. Drive them down again.'], ['circle', 'tap', 'Closing Ring', 'The ring round them shuts.'], ['side', 'side', 'Return Cut', 'The second one the other way.']],
    draws: ['earth.up.back', 'fire.up.back', 'air.side.back', 'water.circle.toward'],      // what is drawn on with, the first that is yours
    every: 3.8, dmg: 0.15, slow: 6, fall: 0.48,                            // s between what your partner throws · its harm · its speed, m/s · how fast it falls, against a real one
};

export const OPPONENTS = {
    lessons: { name: 'Lessons', sub: 'the moves, one at a time', bots: 1, passive: true, lessons: true },
    partners: { name: 'Practice', sub: 'three who stand there and never hit back', bots: 3, passive: true, wielders: true },
    duel: { name: 'Duel', sub: 'one Wielder', bots: 1, wielders: true },
    team: { name: 'Three on one', sub: 'three Wielders, all after you', bots: 3, wielders: true },
    ffa: { name: 'Last standing', sub: 'you and four Wielders, everyone for themselves', bots: 4, wielders: true, ffa: true },
    birds: { name: 'Birds', sub: 'four emberwings, overhead', creatures: [{ species: 'emberwing', count: 4, spread: 7 }] },
    beasts: { name: 'Beasts', sub: 'a bristleback and two thornhounds', creatures: [{ species: 'bristleback', count: 1, spread: 1 }, { species: 'thornhound', count: 2, spread: 5 }] },
    golem: { name: 'Golem', sub: 'slow, heavy, hits hard', creatures: [{ species: 'golem', count: 1, spread: 1 }] },
};
/**
 * How the whole body winds up and follows through: by the way the element will go, and by how they stand (HeroModel WINDS, ENDS, LEANS draw them),
 * the same for everybody, so it can be learned. tap: one arm cocked back · up: low, hands to the ground · side: both hands at one hip, turned ·
 * circle: arms wide, going round · down: both arms overhead. A move with no motion of its own (the end of a ride) is read by its kind.
 */
export const WINDUP = { bolt: 'tap', wave: 'side', burst: 'down' };
/** → [motion, stance] of a move */
export const wayOf = mv => { const [, m, s] = (mv.id || '').split('.'); return MOTIONS.includes(m) && (mv.as || mv.spare || STANCES.includes(s)) ? [m, mv.as || (mv.spare ? 'still' : s)] : [WINDUP[mv.kind] || 'tap', 'still']; };
/**
 * The element while a move is made: m from the middle out at first, and how much more by the end (Stories._gathering). `at`: besides the hand,
 * where that way of going comes from: `n` of them, `r` m off, `up` m over the middle of the body (else on the ground), `size` against the hand's.
 */
export const GATHER = { from: 0.15, grow: 0.2, at: {
    up: { n: 5, r: 1.15, size: 0.65, rise: 0.35 }, side: { n: 3, r: 0.75, up: -0.25, size: 0.75, aside: true }, down: { n: 1, r: 0, up: 1.75, size: 1.7 },
    circle: { n: 4, r: 1.1, up: 0.1, size: 0.75, spin: 5 },
} };
/** The beginner's warnings (CHOICES.rings, off unless asked for): a ring closing on whoever is about to strike (from `from` to 1 times its size), and one closing on you when it is time to answer. */
export const WARN = { from: 2.6, least: 0.02, now: 0.5, rider: 0.55 };          // `now`: s between two of those; `rider`: s before somebody riding at you is there
/** Computer Wielders. `bend`: how often they steer what they throw; `chain`: how often they go on to what a move sets up. `special`: how often a move is its element's subtype (data/subtypes.js), when they have the breath. `ride`: how often, a second, one takes to its element; `opens`: which of MASTERY they have. */
export const SKILL = {
    // `great`: how long they keep a whole great move before they raise it, s, from and to (0: never); `aim`: how well they lead it. `take`: how often they take a shot out of the air; `topple`: how likely, each second, they bring a stone down on you.
    easy: { name: 'Easy', swing: 0, bend: 0, chain: 0, special: 0.06, out: 0.3, ride: 0.03, opens: [], great: 0, aim: 0, take: 0, topple: 0, every: 3, windup: 0.75, dodge: 0.1, guard: 0.05, dmg: 0.46, lead: 0.2, hp: 90 },
    normal: { name: 'Normal', swing: 0.35, bend: 0.25, chain: 0.35, special: 0.2, out: 0.6, ride: 0.08, opens: ['ride'], great: [4, 14], aim: 0.5, take: 0.08, topple: 0.02, every: 2, windup: 0.55, dodge: 0.4, guard: 0.2, dmg: 0.68, lead: 0.7, hp: 112 },
    hard: { name: 'Hard', swing: 0.8, bend: 0.6, chain: 0.8, special: 0.24, out: 0.9, ride: 0.12, opens: ['ride', 'block', 'answer'], great: [2, 8], aim: 0.85, take: 0.2, topple: 0.05, every: 1.25, windup: 0.38, dodge: 0.75, guard: 0.4, dmg: 0.72, lead: 1, hp: 146 },
};
/** What a computer Wielder casts, as motion.stance: close in, further off, and to protect itself. Between them, all twenty: your list is theirs. */
export const BOT = {
    lead: 0.42,                 // s a bot leads what it threw, when it does
    minds: 2.4, crowded: 5, grudge: 4,      // among several: s before they think again whom to go for · m further off each other bot at somebody makes them seem · m nearer, whoever struck them last
    range: [6, 10], leash: 21, partner: 9, regular: 0.25, speed: 4.4, dodgeSpeed: 8, hop: 6.8, rise: 0.3, careful: 0.12,
    near: ['tap.toward', 'side.toward', 'up.toward', 'circle.toward', 'down.toward', 'circle.still', 'circle.air', 'up.air', 'down.air', 'tap.still', 'side.still'],
    far: ['tap.still', 'up.still', 'side.still', 'circle.still', 'down.still', 'up.toward', 'side.toward', 'side.air', 'tap.air', 'circle.air', 'down.air'],
    guard: ['tap.back', 'up.back', 'side.back', 'circle.back', 'down.back'],
    names: { all: 'Rival', fire: 'Ember', earth: 'Stone', water: 'Tide', air: 'Gale' },
    looks: { fire: 'emberward', earth: 'stonebound', water: 'tidekeeper', air: 'galesworn' },
};
/**
 * The great moves (Great.js): one for each element, far bigger than a body, and led by the thumb for as long as they stand. `full`: what fills it:
 * harm dealt and taken for a whole one, an answer's share, s of a fight by itself (`clock`), s among partners who never hit back (`idle`); `marks`: where it chimes on the way. `rise`: s before it can strike. `most`: s it can be led.
 * `reach` m the thumb takes it to either side; `follow` m/s its middle goes after them. `breaks`: harm to whoever leads it that ends it. `cap`: harm in all to
 * any one, before power. Each: `pull`, `damp`, `top`: how it follows the thumb (1/s², 1/s, m/s: a hand of stone is heavy, a sun drifts). `touch`: what being in its way does; `end`: what
 * letting go does, `fall` s after. `digs`: the hole it makes: m across to its middle, deep, and its rim. `stays`: what is left, for both. `mood`: the light meanwhile. `cam`: how far, how steep, how high it looks.
 */
export const GREAT = {
    full: { dealt: 450, taken: 660, read: 0.02, clock: 165, idle: 25, marks: [1 / 3, 2 / 3] }, rise: 0.95, most: 5.5, reach: 10, thumb: 95, follow: 2.2, breaks: 16, cap: 56, again: 0.7, hold: 1.5, meets: 4.8,
    // Led over what another element left: `k` times as strong, and what it does besides (Great.js).
    fed: {
        'air+fire': { name: 'Firestorm', k: 1.3, tells: 'takes up the fire, and is fire' }, 'air+water': { name: 'Waterspout', k: 1.2, tells: 'takes up the water, all the way to the cloud' },
        'earth+fire': { name: 'Molten Hand', k: 1.3, tells: 'takes up the fire, and glows through' }, 'water+ice': { name: 'Winter River', k: 1.2, tells: 'takes up the cold, and will freeze where it breaks' },
    },
    earth: { name: "The Mountain's Hand", says: 'A hand of stone as big as a house', pull: 26, damp: 6.5, top: 15, mood: 'greatearth', cam: { dist: 10.5, pitch: 0.15, up: 2 },
        touch: { r: 3, dmg: 12, dash: 9, push: 15, up: 5, least: 4.5 }, fall: 0.5, end: { name: "The Mountain's Hand", r: 4.8, dmg: 34, push: 9, up: 8, fells: 1 }, digs: [4.4, 0.9, 0.5], stays: { secs: 24, r: 1.7, h: 2.3 } },
    water: { name: 'The River Wakes', says: 'A serpent of water, and it swallows', pull: 30, damp: 7, top: 17, mood: 'greatwater', cam: { dist: 10.2, pitch: 0.17, up: 2 }, speed: 15.5, turn: 3.6, long: 15,
        touch: { r: 1.5, dmg: 4, tick: 0.4 }, fall: 0.75, end: { name: 'The River Wakes', r: 5.2, dmg: 28, push: 13, up: 6 }, stays: { secs: 16, r: 13 } },
    fire: { name: 'Second Sun', says: 'A sun of your own, and where it looks, it burns', pull: 13, damp: 5.5, top: 8.5, mood: 'greatfire', cam: { dist: 11.5, pitch: 0.17, up: 2.6 }, high: 7.6,
        touch: { r: 1.5, dmg: 4, tick: 0.25, burn: 1.5 }, fall: 0.5, end: { name: 'Second Sun', r: 5.6, dmg: 34, push: 10, up: 7, burn: 3 }, digs: [5, 1.7, 0.6], stays: { secs: 11, r: 3.1 } },
    air: { name: 'The Walking Storm', says: 'It takes up everything that lies loose, people too', pull: 14, damp: 5, top: 9.5, mood: 'greatair', cam: { dist: 11.5, pitch: 0.06, up: 3.8 },
        touch: { r: 3.4, dmg: 3, tick: 0.35, draw: 9, rise: 5.2 }, fall: 0.25, end: { name: 'The Walking Storm', r: 6, dmg: 28, push: 17, up: 9 }, stays: { secs: 12, r: 2.2, up: 13 } },
};
/** How far out things may go in the ring, m: whoever the computer plays, a ride, a great move, a hole in the floor; and how far off a stone may stand and still be solid. The battle's is bigger (data/battle.js GROUND). */
export const ROOM = { leash: 21, ride: 24, great: 26, dig: 28, park: 50 };
/** The arena's own look (Stage.js): m the laid floor reaches, the gates of standing stone, the bowls of fire; how a blow runs through the runes. */
export const STAGE = { floor: 25, gates: { r: 30, h: 7.4, gap: 2.1, broken: [0, 1, 0, 0, -1, 0, 0, 1] }, bowls: 23.4, motes: 110, pulse: { speed: 21, secs: 1.1 }, fov: 47 };
/** Sets of moves (Sets.js): how many you keep, and the share of a bot's that are something new, by how good it is. */
/** `most` sets of your own, a name of `name` letters at most; and how much of a computer fighter's list is another than the usual */
export const SETS = { most: 8, name: 14, bots: { easy: 0, normal: 0.25, hard: 0.45 } };
/** What the panel can set; the first is what you get. */
export const CHOICES = {
    element: MIXES,
    lock: ['on', 'off'],
    movement: ['on', 'off'],
    swing: ['on', 'off'],
    opponent: Object.keys(OPPONENTS),
    theirs: ['same', ...MIXES],
    skill: ['normal', 'easy', 'hard'],
    power: ['rising', 'one', 'two', 'three'],
    hurt: ['on', 'off'],
    list: ['on', 'off'],
    rings: ['off', 'on'],                                       // for beginners: WARN's two rings
};
