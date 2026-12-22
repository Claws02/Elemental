// ============================================================
// TRAINING — the Training Arena's numbers and move lists (src/training/)
// ============================================================
//
// A place to try controls before the game takes them (docs/TRAINING.md).
// Nothing here is read outside scene "training".
//
// MOVES[element][motion][stance]. With all four elements, the motion picks the
// element (HOME) and the stance picks its move: 16. With one element, the
// motion picks a row of that element's list: also 16.
//
// A move is data, a `kind` (src/training/Moves.js casts it) and its numbers:
//   bolt   flies at the target: n, spread, speed, r, dmg, arc, pierce, blast, every (s between)
//   lash   a line to the target, at once: reach, dmg
//   rush   the caster goes there: speed, secs, hit, dmg, past (ends behind them)
//   burst  round the caster: r, dmg, up · dive: from the air, on landing
//   cone   ahead: len, angle, dmg
//   wave   travels along the ground: speed, len, wide, dmg
//   pillar out of the ground under the target: delay, r, dmg, up
//   rain   out of the sky on the target: n, over (s), r, dmg
//   zone   stays: at ('target'|'self'), r, secs, dps, pull, slow, hide
//   wall   in front of the caster: secs, wide, turns (sends bolts back), dps
//   guard  on the caster: secs, cut (share let through), turns, thorns
//   leap   the caster jumps: up, go (toward +, back −), then `then` (another move)
//   heal   health back: hp
// ============================================================

export const ELEMENTS = ['fire', 'earth', 'water', 'air'];
export const MOTIONS = ['tap', 'up', 'side', 'circle'];
export const STANCES = ['still', 'toward', 'back', 'air'];
/** With all four elements, the motion that is each one's. */
export const HOME = { tap: 'fire', up: 'earth', side: 'water', circle: 'air' };

export const MOTION = {
    tapPx: 20,            // moved less than this: a tap
    holdMs: 260,          // a finger down and still this long: a hold
    restMs: 200,          // …or resting this long at the end of a stroke
    restPx: 7,            // how still is still
    step: 9,              // px between the points the turning is measured at
    turn: 3.5,            // radians turned, all told, to be a circle (a full one is 6.28)
    closed: 0.62,         // …with the ends no further apart than this share of the path
    upLean: 1.0,          // a stroke is up (or down) when it goes this many times more up than across
};
export const STANCE = { push: 0.45, lean: 1.15, height: 0.45 };      // stick pushed this far, and more to/from the target than across it; feet this high is "in the air"
export const STRING = { gap: 1.3, order: ['still', 'toward', 'air'] };      // thumb-only: the same motion again within gap s goes on to the next
export const CAST = { buffer: 0.35, wait: 0.42, pickPx: 58, switchPx: 40, lockRange: 45, flash: 1.1 };
export const CAM = { rate: 5, side: 0.16, pitch: 0.27, reach: 6, dist: 7.2 };
export const MARK = 5;                // s an element stays in your hands after a move, for the next hit to combine with
export const ROUND = { again: 3, heroHp: 100, from: 5 };

const M = {
    fire: {
        tap: [
            { name: 'Fireball', kind: 'bolt', speed: 24, r: 0.3, dmg: 11, burn: 2 },
            { name: 'Flame Dash', kind: 'rush', speed: 17, secs: 0.42, hit: 1.5, dmg: 15, burn: 2 },
            { name: 'Fire Wall', kind: 'wall', secs: 5, wide: 4.4, dps: 12 },
            { name: 'Fire Rain', kind: 'rain', n: 7, over: 1, r: 1.5, dmg: 7, burn: 2 },
        ],
        up: [
            { name: 'Flame Pillar', kind: 'pillar', delay: 0.4, r: 1.5, dmg: 15, up: 5, burn: 2 },
            { name: 'Rising Fist', kind: 'rush', speed: 14, secs: 0.35, hit: 1.6, dmg: 13, up: 7 },
            { name: 'Ember Burst', kind: 'burst', r: 3.6, dmg: 11, push: 8, burn: 2 },
            { name: 'Meteor', kind: 'rain', n: 1, over: 0.1, r: 3, dmg: 24, big: 1, burn: 3, wait: 1 },
        ],
        side: [
            { name: 'Flame Whip', kind: 'lash', reach: 17, dmg: 10, burn: 2 },
            { name: 'Wheel of Fire', kind: 'wave', speed: 14, len: 15, wide: 0.9, dmg: 14, burn: 2 },
            { name: 'Backdraft', kind: 'leap', up: 4, go: -9, then: { kind: 'cone', len: 6, angle: 0.55, dmg: 11, push: 7, burn: 2 } },
            { name: 'Twin Crescents', kind: 'bolt', n: 2, spread: 0.16, speed: 22, r: 0.55, dmg: 9, burn: 2 },
        ],
        circle: [
            { name: 'Ring of Fire', kind: 'zone', at: 'target', r: 2.2, secs: 3, dps: 8 },
            { name: 'Dragon Breath', kind: 'cone', len: 8, angle: 0.4, dmg: 15, push: 4, burn: 3 },
            { name: 'Flame Cloak', kind: 'guard', secs: 3, cut: 0.45, thorns: 9 },
            { name: 'Inferno', kind: 'burst', r: 5, dmg: 17, push: 9, dive: true, burn: 3, wait: 0.9 },
        ],
    },
    earth: {
        tap: [
            { name: 'Stone Shot', kind: 'bolt', n: 3, every: 0.1, spread: 0.03, speed: 30, r: 0.17, dmg: 5 },
            { name: 'Rock Fist', kind: 'rush', speed: 12, secs: 0.4, hit: 1.5, dmg: 16, push: 9 },
            { name: 'Gravel Spray', kind: 'cone', len: 6, angle: 0.55, dmg: 9, push: 7 },
            { name: 'Falling Stones', kind: 'rain', n: 5, over: 0.9, r: 1.4, dmg: 10 },
        ],
        up: [
            { name: 'Boulder', kind: 'bolt', speed: 19, r: 0.55, dmg: 18, push: 8, arc: true },
            { name: 'Rolling Boulder', kind: 'wave', speed: 14, len: 19, wide: 1.25, dmg: 18, push: 11, up: 3 },
            { name: 'Stone Wall', kind: 'wall', secs: 6, wide: 4 },
            { name: 'Earth Slam', kind: 'burst', r: 5, dmg: 18, push: 8, up: 5, dive: true, wait: 0.9 },
        ],
        side: [
            { name: 'Stone Ram', kind: 'rush', speed: 14, secs: 0.6, hit: 1.7, dmg: 18, push: 11, up: 3 },
            { name: 'Stone Slide', kind: 'rush', speed: 16, secs: 0.55, hit: 1.5, dmg: 11, past: true },
            { name: 'Mud Pit', kind: 'zone', at: 'target', r: 2.8, secs: 4, dps: 2, slow: true },
            { name: 'Shard Fan', kind: 'bolt', n: 5, spread: 0.15, speed: 26, r: 0.18, dmg: 6 },
        ],
        circle: [
            { name: 'Quake', kind: 'burst', r: 5.5, dmg: 12, push: 5, up: 4 },
            { name: 'Fissure', kind: 'wave', speed: 20, len: 18, wide: 1.4, dmg: 13, up: 6 },
            { name: 'Stone Armour', kind: 'guard', secs: 4, cut: 0.25 },
            { name: 'Sinkhole', kind: 'zone', at: 'target', r: 3.4, secs: 2.2, dps: 6, pull: 13, slow: true, wait: 0.9 },
        ],
    },
    water: {
        tap: [
            { name: 'Water Bolt', kind: 'bolt', speed: 27, r: 0.26, dmg: 9 },
            { name: 'Splash Kick', kind: 'rush', speed: 15, secs: 0.36, hit: 1.6, dmg: 12, push: 7 },
            { name: 'Mist Veil', kind: 'zone', at: 'self', r: 3.2, secs: 3.5, dps: 0, hide: true },
            { name: 'Downpour', kind: 'rain', n: 9, over: 1.2, r: 1.5, dmg: 4 },
        ],
        up: [
            { name: 'Geyser', kind: 'pillar', delay: 0.4, r: 1.6, dmg: 12, up: 8 },
            { name: 'Tidal Wave', kind: 'wave', speed: 13, len: 18, wide: 3.2, dmg: 13, push: 9, wait: 0.8 },
            { name: 'Healing Spring', kind: 'heal', hp: 24, wait: 1.4 },
            { name: 'Waterfall', kind: 'rain', n: 1, over: 0.1, r: 3, dmg: 18, big: 1, wait: 0.9 },
        ],
        side: [
            { name: 'Water Whip', kind: 'lash', reach: 19, dmg: 11 },
            { name: 'Wave Ride', kind: 'rush', speed: 16, secs: 0.6, hit: 1.8, dmg: 14, push: 9 },
            { name: 'Water Shield', kind: 'guard', secs: 2.6, cut: 0.15 },
            { name: 'Bursting Orb', kind: 'bolt', speed: 18, r: 0.5, dmg: 13, blast: 3 },
        ],
        circle: [
            { name: 'Whirlpool', kind: 'zone', at: 'target', r: 3.4, secs: 2.8, dps: 6, pull: 12 },
            { name: 'Water Drill', kind: 'rush', speed: 19, secs: 0.45, hit: 1.4, dmg: 13, past: true },
            { name: 'Ice Ring', kind: 'burst', r: 3.8, dmg: 7, freeze: 1.6, wait: 0.9 },
            { name: 'Ice Spears', kind: 'bolt', n: 3, spread: 0.1, speed: 30, r: 0.2, dmg: 7, freeze: 0.7, ice: true },
        ],
    },
    air: {
        tap: [
            { name: 'Air Bullet', kind: 'bolt', speed: 34, r: 0.3, dmg: 8, push: 5 },
            { name: 'Palm Strike', kind: 'rush', speed: 16, secs: 0.3, hit: 1.5, dmg: 11, push: 13 },
            { name: 'Backstep Shot', kind: 'leap', up: 4, go: -11, then: { kind: 'bolt', speed: 30, r: 0.35, dmg: 9, push: 6 } },
            { name: 'Falling Gale', kind: 'burst', r: 4.5, dmg: 12, push: 13, dive: true },
        ],
        up: [
            { name: 'Lift', kind: 'pillar', delay: 0.25, r: 1.7, dmg: 8, up: 10 },
            { name: 'Leap Strike', kind: 'leap', up: 7, go: 11, then: { kind: 'burst', r: 3.6, dmg: 13, push: 8, dive: true } },
            { name: 'Wind Leap', kind: 'leap', up: 11, go: -3 },
            { name: 'Downburst', kind: 'rain', n: 1, over: 0.1, r: 3.6, dmg: 13, big: 1, down: true },
        ],
        side: [
            { name: 'Wind Blade', kind: 'bolt', speed: 25, r: 0.7, dmg: 10, pierce: true },
            { name: 'Slipstream', kind: 'rush', speed: 21, secs: 0.38, hit: 1.3, dmg: 7 },
            { name: 'Crosswind', kind: 'wall', secs: 4, wide: 4.4, turns: true },
            { name: 'Blade Storm', kind: 'bolt', n: 5, every: 0.09, spread: 0.13, speed: 26, r: 0.45, dmg: 5 },
        ],
        circle: [
            { name: 'Gust', kind: 'cone', len: 11, angle: 0.4, dmg: 8, push: 13 },
            { name: 'Rush Past', kind: 'rush', speed: 20, secs: 0.6, hit: 1.4, dmg: 9, past: true },
            { name: 'Deflect', kind: 'guard', secs: 1.4, cut: 0.1, turns: true },
            { name: 'Updraft', kind: 'pillar', delay: 0.2, r: 2.4, dmg: 9, up: 12 },
        ],
    },
};
export const MOVES = Object.fromEntries(ELEMENTS.map(el => [el, Object.fromEntries(MOTIONS.map(m => [m,
    Object.fromEntries(STANCES.map((s, i) => [s, { ...M[el][m][i], id: `${el}.${m}.${s}`, el }]))]))]));

/** Kept up while the finger stays down. */
export const HOLDS = {
    fire: { name: 'Flame Jet', kind: 'beam', reach: 12, dps: 20, tick: 0.2 },
    earth: { name: 'Stone after Stone', kind: 'volley', every: 0.36, bolt: { kind: 'bolt', speed: 24, r: 0.3, dmg: 7, push: 3, arc: true } },
    water: { name: 'Stream', kind: 'beam', reach: 16, dps: 16, tick: 0.2 },
    air: { name: 'Cyclone', kind: 'vortex', r: 5.5, dps: 9, tick: 0.25, pull: 14 },
};

/** A move of one element (landing or not), then a hit with another. Whichever came first; keyed by both names in alphabetical order. */
export const COMBOS = {
    'air+water': { name: 'Freeze', dmg: 6, freeze: 2.2 },
    'air+fire': { name: 'Firestorm', dmg: 14, r: 3.5, up: 5 },
    'earth+fire': { name: 'Lava', dmg: 6, zone: { r: 2, secs: 3, dps: 11 } },
    'fire+water': { name: 'Steam', dmg: 7, daze: 1.4 },
    'earth+water': { name: 'Mud', dmg: 4, slow: 3 },
    'air+earth': { name: 'Sandstorm', dmg: 6, daze: 1, r: 3 },
};

/** s before the same fighter can be frozen or dazed by a combination again. */
export const COMBO_REST = 4.5;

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
    wall: { earth: 70, fire: 26, air: 30 },                     // what a wall takes before it falls
    column: 45,                                                 // …and a raised column
    heavy: 0.4,                                                 // m: a stone this big isn't turned by wind, only pushed aside
    aside: 0.6,                                                 // radians
};
/** Power (Training.js, Moves.js): what a move is worth grows as its element lands, and with a real source at hand. */
export const POWER = {
    at: [0, 45, 120],                                           // damage landed with an element this round → its rank
    worth: [1, 1.22, 1.5], fixed: { one: 0, two: 1, three: 2 },
    near: 1.15, reach: 5,                                       // a flame, water, loose stone or falling height within m: that much more
    size: 0.5,                                                  // how radius, width and count follow: power ^ this
};
/**
 * Your own wall, standing in front of you, and then another move: the two are one (Moves._through). `wall+move`.
 * Same thumb, no new gesture. `needs`: seconds it must have stood.
 */
export const THROUGH = {
    'earth+water': { name: 'Split Wall', dmg: 22, speed: 17 },          // water cuts it across: the top half goes, a wave behind it
    'earth+earth': { name: 'Battering Wall', dmg: 24, speed: 13, len: 16 },     // the whole of it, along the ground
    'earth+air': { name: 'Shard Storm', dmg: 5, n: 8, speed: 27, spread: 0.1 },  // blown to pieces, all of them at them
    'earth+fire': { name: 'Molten Wall', dmg: 20, speed: 16, burn: 3 },  // the top half, red hot
    'fire+air': { name: 'Walking Fire', dmg: 17, speed: 12, len: 16, burn: 3 },  // the wall of flame goes with the wind
    'fire+water': { name: 'Scalding Cloud', dmg: 13, len: 8, angle: 0.5, daze: 1.1 },
    reach: 4.5, needs: 0.25, launch: 1.5,                               // m in front · s · m up from the ground the top half starts
};
/** A move made as an enemy's shot arrives answers it, if it is the same element (or air, which turns anything light). */
export const ANSWER = { reach: 7, secs: 0.8, back: 1.15, taken: 1.35 };    // m, s before it lands, its harm going back, a fire move that took a fire in
/** The game's own controls, in here (Hands.js). `stone`: what one thrown does to a fighter, and more per kg·m/s, on top of the game's own. */
export const HANDS = { pickPx: 74, reach: 14, gust: 14, gustLen: 9, wind: 46, stream: 8, jet: 8, ball: 14, stone: [6, 0.13], orb: 9 };
/** What the elements are made of on screen, and how long it stays (Matter.js, Stories.js). */
export const MATTER = {
    gather: 0.11,                                               // s a shot takes from its source to the hand
    gravity: 18, bounce: 0.32, roll: 2.6, rest: 7,              // loose stone: m/s², share kept, 1/s, s it lies there
    ember: 2.6, puddle: 9, frost: 5, ripple: 1,                 // s a patch of fire, a puddle, ice on the ground last
    gust: { secs: 0.5, stone: 0.55, flame: 0.22, cloth: 5 },    // a gust's life; how far it moves stones, flames, cloaks
};
/** How the body carries a kind of move, for `secs`: a channelling pose (HeroModel._stance) or a way of moving (_moving). */
export const POSES = {
    secs: 0.42, cone: { fire: 'jet', water: 'stream', earth: 'raising', air: 'wind' }, rush: { fire: 'dash', water: 'slide', earth: 'surf', air: 'dash' },
    lash: 'stream', wave: 'raising', pillar: 'raising', rain: 'raising', zone: 'wind', wall: 'raising', guard: 'wind', heal: 'raising',
};

/** The lessons, in order. need: [what the arena reports, which]. `draw`: the stroke shown on screen; `stick`: which way the left thumb goes. */
export const LESSONS = [
    { title: 'Lock on', text: 'Tap your partner.', need: ['lock'] },
    { title: 'Fire', text: 'Tap anywhere on the right.', draw: 'tap', need: ['move', 'tap.still'] },
    { title: 'Earth', text: 'Swipe up.', draw: 'up', need: ['move', 'up.still'] },
    { title: 'Water', text: 'Swipe sideways.', draw: 'side', need: ['move', 'side.still'] },
    { title: 'Air', text: 'Draw a circle.', draw: 'circle', need: ['move', 'circle.still'] },
    { title: 'Keep it going', text: 'Swipe sideways, and keep your thumb down.', draw: 'side', need: ['hold'] },
    { title: 'Attack', text: 'Push the stick toward them and swipe up.', draw: 'up', stick: 'up', need: ['move', 'up.toward'] },
    { title: 'Defend', text: 'Pull the stick back and draw a circle.', draw: 'circle', stick: 'down', need: ['move', 'circle.back'] },
    { title: 'From above', text: 'Jump, and tap before you land.', draw: 'tap', need: ['move', 'tap.air'] },
    { title: 'Combine: Freeze', text: 'Stick still. A circle, then a sideways swipe.', draw: 'circle', then: 'side', need: ['combo', 'Freeze'] },
    { title: 'Combine: Firestorm', text: 'A circle, then a tap.', draw: 'circle', then: 'tap', need: ['combo', 'Firestorm'] },
    { title: 'Combine: Lava', text: 'A swipe up, then a tap.', draw: 'up', then: 'tap', need: ['combo', 'Lava'] },
];

export const OPPONENTS = {
    lessons: { name: 'Lessons', sub: 'the moves, one at a time', bots: 1, passive: true, lessons: true },
    partners: { name: 'Practice partners', sub: 'three who stand there and never hit back', bots: 3, passive: true, wielders: true },
    birds: { name: 'Birds', sub: 'four emberwings, overhead', creatures: [{ species: 'emberwing', count: 4, spread: 7 }] },
    duel: { name: 'Duel', sub: 'one Wielder', bots: 1, wielders: true },
    team: { name: 'Three on one', sub: 'three Wielders, all after you', bots: 3, wielders: true },
    ffa: { name: 'Last one standing', sub: 'you and four Wielders, everyone for themselves', bots: 4, wielders: true, ffa: true },
    beasts: { name: 'Beasts', sub: 'a bristleback and two thornhounds', creatures: [{ species: 'bristleback', count: 1, spread: 1 }, { species: 'thornhound', count: 2, spread: 5 }] },
    golem: { name: 'Golem', sub: 'slow, heavy, hits hard', creatures: [{ species: 'golem', count: 1, spread: 1 }] },
};
export const SKILL = {
    easy: { name: 'Easy', every: 3, windup: 0.75, dodge: 0.1, guard: 0.05, dmg: 0.5, lead: 0.2, hp: 80 },
    normal: { name: 'Normal', every: 2, windup: 0.55, dodge: 0.4, guard: 0.2, dmg: 0.75, lead: 0.7, hp: 100 },
    hard: { name: 'Hard', every: 1.25, windup: 0.38, dodge: 0.75, guard: 0.4, dmg: 1, lead: 1, hp: 120 },
};
/** What a computer Wielder casts, as motion.stance: close in, further off, and to protect itself. Between them, all sixteen: your list is theirs. */
export const BOT = {
    range: [6, 10], leash: 21, partner: 9, regular: 0.25, speed: 4.4, dodgeSpeed: 8, hop: 6.8, careful: 0.12,
    near: ['tap.toward', 'side.toward', 'up.toward', 'circle.toward', 'circle.still', 'tap.air', 'up.air', 'tap.still', 'side.still'],
    far: ['tap.still', 'up.still', 'side.still', 'circle.still', 'up.toward', 'side.toward', 'side.air', 'tap.air', 'circle.air', 'up.air'],
    guard: ['tap.back', 'up.back', 'side.back', 'circle.back'],
    names: { all: 'Rival', fire: 'Ember', earth: 'Stone', water: 'Tide', air: 'Gale' },
    looks: { fire: 'emberward', earth: 'stonebound', water: 'tidekeeper', air: 'galesworn' },
};
/** What the panel can set; the first is what you get. */
export const CHOICES = {
    element: ['all', 'fire', 'earth', 'water', 'air'],
    lock: ['on', 'off'],
    movement: ['on', 'off'],
    opponent: Object.keys(OPPONENTS),
    theirs: ['same', 'each', 'fire', 'earth', 'water', 'air'],
    skill: ['normal', 'easy', 'hard'],
    power: ['rising', 'one', 'two', 'three'],
    hurt: ['on', 'off'],
    list: ['on', 'off'],
};
