// ============================================================
// SOUND — the sound language's tuning, as data
// ============================================================
//
// Every sound in the game is synthesised at run time (audio/AudioSystem.js): no audio
// files. One family per element, so the ear can tell them apart with eyes shut:
//
//   earth  deep and granular: a sine that falls, under low filtered noise
//   fire   breathy: noise swept upward through a low-pass, a crackle bed
//   water  liquid: noise swept down through a band-pass, bubbly sine blips
//   air    airy: noise through a high band-pass that sweeps and lets go
//   ice    glassy: short high sines, a fifth apart
//
// Impacts are layered (thud + crunch) and scaled by mass and speed, so a big
// rock sounds heavier than a small one. Gains are linear, 0..1. Frequencies
// in Hz, times in seconds. D-018 and D-021 in docs/DESIGN_DECISIONS.md.
// ============================================================

export const SOUND = {
    bus: { beds: 0.5, hands: 0.85, sfx: 0.85, ui: 0.7 },   // a place's air, what's in the hands, one-shots, story and menus
    duck: { to: 0.45, attack: 0.08, release: 0.6 },    // beds and hands under dialogue
    voices: 34,                                        // one-shots at once; past this a new one is skipped
    gap: 0.035,                                        // the same sound again within this is skipped (no machine-gunning)
    falloff: { near: 6, far: 45 },                     // metres from the hero: full below near, silent past far
    impact: {
        thud: { hi: 150, lo: 42, massRef: 1, decay: 0.32 },    // a sine falling from `hi` to `lo`; a heavier thing sits lower
        speedRef: 14,                                  // m/s that counts as a full-strength hit
        quiet: 0.07,                                   // softer than this isn't heard
    },
    hold: { earth: [110, 165], fire: [220, 330], water: [330, 495], air: [440, 660], gain: 0.12 },     // the hold ring: a tone that rises as it fills
};

export const LAYERS = ['wind', 'howl', 'surf', 'cave', 'embers', 'brass', 'pad', 'forge', 'crickets'];
// What a place sounds like. Layers 0..1; `sparse` things happen now and then: seconds between them, about.
export const BEDS = {
    veyra:     { wind: 0.4, pad: 0.35, sparse: { chime: 5, bird: 7 } },
    fields:    { wind: 0.45, pad: 0.22, sparse: { bird: 5 } },
    evening:   { wind: 0.3, pad: 0.4, crickets: 0.5, sparse: { chime: 4 } },
    raid:      { wind: 0.35, embers: 1, brass: 0.75 },
    night:     { wind: 0.3, crickets: 0.6, pad: 0.25 },
    dawn:      { wind: 0.4, pad: 0.45, sparse: { bird: 9 } },
    sea:       { surf: 0.9, wind: 0.35, pad: 0.15, sparse: { gull: 9 } },
    cavern:    { cave: 0.8, pad: 0.12, sparse: { drip: 2.2 } },
    forge:     { forge: 0.7, embers: 0.4, cave: 0.3, sparse: { drip: 8 } },
    caldera:   { forge: 0.8, embers: 0.6, brass: 0.25, wind: 0.2 },
    peaks:     { howl: 0.85, wind: 0.5, pad: 0.15, sparse: { chime: 9 } },
    glass:     { howl: 0.3, wind: 0.5, pad: 0.2, sparse: { ping: 5 } },
    capital:   { wind: 0.3, pad: 0.3, sparse: { bell: 14, bird: 9 } },
    rotunda:   { cave: 0.5, brass: 0.8, howl: 0.25 },
    title:     { wind: 0.4, embers: 0.35, pad: 0.6, crickets: 0.25, sparse: { chime: 4 } },
};
export const BY_MOOD = { twilight: 'evening', dusk: 'evening', embernight: 'raid', night: 'night', dawn: 'dawn', rotunda: 'rotunda' };
export const BY_SCENE = { veyra: 'veyra', cistern: 'cavern', saltmere: 'sea', forge: 'forge', emberwall: 'caldera', skyreach: 'peaks', glass: 'glass', halcyra: 'capital', title: 'title' };

export const CHORD = { earth: [98, 147, 196], water: [220, 330, 440], fire: [165, 247, 311], air: [294, 440, 587] };       // the hum of each element
// How each voice is pitched, Hz. (The traveller at the Cistern has Thessaly's: for whoever is listening.)
export const VOICE = { cael: 118, thessaly: 172, traveller: 172, talia: 188, bram: 205, hollis: 104, mira: 248, 'elder wynn': 158, tam: 262, oriel: 222, nerys: 236, doran: 126, brask: 92, kestrel: 280, senn: 142, isolde: 214, corvane: 112, ilvane: 232, yessa: 176 };

/** The thud of an impact: pitch from mass, loudness from speed and mass (0..1). Pure, so unit tests can hold it. */
export function impactVoice(mass = 1, speed = SOUND.impact.speedRef) {
    const I = SOUND.impact;
    const m = Math.max(0.05, mass);
    const hi = Math.max(I.thud.lo * 1.2, Math.min(I.thud.hi * 1.6, I.thud.hi / Math.cbrt(m / I.thud.massRef)));
    const lo = Math.max(28, I.thud.lo / Math.cbrt(Math.max(1, m)));
    const loud = Math.min(1, (speed / I.speedRef) * (0.55 + 0.45 * Math.min(1, Math.cbrt(m) / 2)));
    return { hi, lo, loud, decay: I.thud.decay * (0.8 + 0.4 * Math.min(1, Math.cbrt(m) / 2)) };
}

/** How loud a sound at distance d (metres from the hero) plays, 0..1. */
export function falloff(d) {
    const F = SOUND.falloff;
    if (!(d > F.near)) return 1;
    if (d >= F.far) return 0;
    const t = (d - F.near) / (F.far - F.near);
    return (1 - t) * (1 - t);
}

// ============================================================
// HAPTICS — what the hand feels (art/Haptics.js). D-019.
// ============================================================
//
// Styles are Capacitor Haptics' impact styles (LIGHT, MEDIUM, HEAVY) on the
// native app; in a browser that has navigator.vibrate they become pulses of
// `ms`. iOS Safari has no vibrate, so there the browser build is silent to the
// hand and only the native app buzzes.
export const HAPTICS = {
    gap: 0.05,                                     // seconds: two buzzes closer than this become one
    ms: { LIGHT: 8, MEDIUM: 18, HEAVY: 35 },       // vibrate() fallback lengths
    near: 16,                                      // metres: a hit further from the hero than this isn't felt
    heavyAt: 0.6,                                  // an impact this strong (0..1, impactVoice's loud) is HEAVY, below it MEDIUM
    landAt: 0.4,                                   // a landing harder than this (LANDED k) is felt
};
