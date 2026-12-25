// ============================================================
// JUICE — what a blow, a landing or a break does to the screen (art/Juice.js)
// ============================================================

export const JUICE = {
    stop: { catch: 35, shatter: 45, slam: 55, phase: 55, heavy: 25, blow: 40, hard: 80, great: 110, last: 260 },      // milliseconds the world holds its breath on a blow (hitstop)
    shake: { decay: 1.7, offset: 0.32, roll: 0.035, freq: 22, far: 28 },  // trauma per second; metres; radians; Hz; falloff
    flares: 40, rings: 24, decals: 48,
    decalLife: 22,                                                         // seconds a mark stays
    tint: { earth: 0xc8a878, fire: 0xffa040, water: 0x9ad8ff, air: 0xe8f4ff, ice: 0xc8f0ff, dust: 0xb09a7a },
};
