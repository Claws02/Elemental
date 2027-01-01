// ============================================================
// TWO PLAYERS, ONE SCREEN — rounds, how the screen is split, and which button does what (D-064)
// ============================================================

export const COUCH = {
    wins: 3,                    // rounds to win a match
    count: 3, after: 2.8,       // s: before a round, and after one
    apart: 5.5,                 // m from the middle, each
    bar: 100,                   // health
    behind: 1,                  // boosts the loser of a round takes, before the next one
    head: 0.15,                 // of a great move, for whoever lost the last round
};
/** Whose half is whose: the same colour on their bar, their name and the ring at their feet. */
export const SEATS = [{ name: 'Player 1', colour: '#ffb84a', hex: 0xffb84a }, { name: 'Player 2', colour: '#58c8ff', hex: 0x58c8ff }];

/**
 * A colour for everybody else in a final of four (and for whoever you duel), so a name tells who is who from across the ring.
 * `ink` is the lettering that reads on it. By the seat they entered with: it stays theirs for the whole tournament.
 */
export const WHO = [['#ffb84a', '#1b1208'], ['#58c8ff', '#081722'], ['#ff6b81', '#21060c'], ['#7ddc6a', '#0a1c06'], ['#c69bff', '#170a2b'], ['#fff3d0', '#1e1a10'], ['#2fd6c3', '#04201c'], ['#ff9ad5', '#260a1b']];

/**
 * How the screen is split. `of`: each one's share of it, from the top left, 0..1.
 * How each camera stands is worked out from the shape its half comes to (Halves.js): a tall one stands further off, a wide one closer and lower.
 */
export const SPLITS = {
    side:  { name: 'Side by side',    of: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }] },
    stack: { name: 'Top and bottom',  of: [{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }] },
};
/** The camera in a half, by its shape (width over height): between these, a mix of the two next to it. `dist` m, `pitch` and `side` rad, `fov` degrees up and down, `reach` m toward the other one. */
export const LENS = [
    { at: 0.65, dist: 9.2, pitch: 0.26, side: 0.2, fov: 56, reach: 6 },
    { at: 0.9, dist: 7.8, pitch: 0.21, side: 0.2, fov: 54, reach: 6 },
    { at: 1.6, dist: 6.6, pitch: 0.15, side: 0.2, fov: 50, reach: 6 },
    { at: 2.7, dist: 6.5, pitch: 0.15, side: 0.26, fov: 45, reach: 6 },
    { at: 3.6, dist: 6.5, pitch: 0.14, side: 0.3, fov: 44, reach: 6 },
];

/**
 * A controller, by what a phone's thumb does (data/training.js HOME): each face button is one stroke, and so, with all four elements, one element,
 * in that button's own colour on an Xbox controller. Numbers are the standard layout's (Gamepad API).
 */
export const PAD = {
    motions: { 1: 'tap', 3: 'up', 2: 'side', 0: 'circle', 5: 'down' },      // B red: fire · Y yellow: earth · X blue: water · A green: air · RB: the strike down
    jump: 4, special: 6, great: 7, split: 8, menu: 9,                      // LB · LT · RT · View · Menu
    up: 12, down: 13, left: 14, right: 15,
    dead: 0.18, press: 0.35,        // of a stick · of a trigger
    hold: 0.3,                      // s a button is down before its element is kept up
    lead: 6,                        // m/s the end of a drawn line goes at, with the right stick all the way over
};
/** What to call them. `keys`: one keyboard is one more controller. */
export const CALLED = {
    pad: { tap: 'B', up: 'Y', side: 'X', circle: 'A', down: 'RB', jump: 'LB', special: 'LT', great: 'RT', split: 'View', menu: 'Menu' },
    keys: { tap: 'L', up: 'I', side: 'J', circle: 'K', down: 'O', jump: 'Space', special: 'Shift', great: 'U', split: 'V', menu: 'Esc' },
    phone: { tap: 'tap', up: 'swipe up', side: 'swipe across', circle: 'circle', down: 'swipe down', jump: 'Jump', special: 'hold', great: 'Great', split: 'Split', menu: 'Menu' },
};
export const KEYS = { KeyL: 1, KeyI: 3, KeyJ: 2, KeyK: 0, KeyO: 5, Space: 4, ShiftLeft: 6, ShiftRight: 6, KeyU: 7, KeyV: 8, Escape: 9, Enter: 9 };
/** A shake in the hands, s and how hard: by what happened. */
export const RUMBLE = { hit: [0.12, 0.5], hard: [0.22, 0.9], great: [0.45, 1], full: [0.18, 0.35], down: [0.5, 0.8] };

/** What the loser of a match may choose for the next one: a cup's one rule (data/purse.js CUPS). */
export const TWISTS = ['open', 'glass', 'great', 'narrow', 'single'];
export const TWIST = { open: 'Nothing changed.', glass: 'Every blow does twice as much.', great: 'Both begin with a great move ready.', narrow: 'The ring closes from the first second.', single: 'One element each.' };

/**
 * A phone as a controller (net/Peer.js, pad/Pad.js). It goes by the duel's server, which passes its words on, and straight from the phone to the
 * screen as soon as the two have found each other. `stick`: s between words on where the thumbs are, straight · by the server, which takes 40 a second.
 * `state`: s between words on how you are doing. `quiet`: s without a word before it counts as gone; `dead`: before a straight line is given up for the server, and how long somebody may be between two lines without the fight stopping for it. `life`: s a room is used before the next one (the server closes one at 40 min).
 */
export const PHONE = { stick: [1 / 60, 1 / 18], state: 0.12, beat: 0.8, quiet: 5, dead: 2.6, ping: 1, life: 36 * 60, piece: 900, again: 6, still: 170, doubt: 600, ice: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] };
