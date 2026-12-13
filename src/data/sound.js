// ============================================================
// SOUND — the sound language's tuning, as data
// ============================================================
//
// Every sound in the game is synthesised at run time (art/Sound.js): no audio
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
// in Hz, times in seconds. D-018 in docs/DESIGN_DECISIONS.md.
// ============================================================

export const SOUND = {
    master: 0.8,
    bus: { sfx: 1.0, loops: 0.55, amb: 0.22 },
    duck: { to: 0.45, attack: 0.08, release: 0.6 },    // loops and ambience under dialogue
    voices: 14,                                        // one-shots at once; the oldest is let go past this
    gap: 0.035,                                        // the same sound again within this is skipped (no machine-gunning)
    falloff: { near: 6, far: 45 },                     // metres from the hero: full below near, silent past far
    pan: 0.8,                                          // how far left/right a sound can sit

    impact: {
        // thud: a sine falling from `hi` to `lo`; a heavier thing sits lower
        thud: { hi: 150, lo: 42, massRef: 1, decay: 0.32, gain: 0.9 },
        // crunch: noise through a low-pass, the granular part
        crunch: { cutoff: 900, decay: 0.18, gain: 0.5 },
        speedRef: 14,                                  // m/s that counts as a full-strength hit
    },
    land:   { hi: 110, lo: 50, decay: 0.2, gain: 0.55 },
    grab:   { earth: 190, fire: 520, water: 420, air: 760, decay: 0.06, gain: 0.25 },
    throw:  { from: 380, to: 1600, time: 0.22, gain: 0.35 },
    caught: { hi: 220, lo: 90, decay: 0.16, gain: 0.6 },
    crack:  { band: 1800, decay: 0.12, gain: 0.45 },          // wood or a plank giving way
    blast:  { cutoff: 420, decay: 1.1, sub: 55, gain: 1.0 },
    rumble: { cutoff: 240, sub: 62, time: 0.55, gain: 0.65 }, // earth raised or pulled
    ignite: { from: 300, to: 2400, time: 0.35, gain: 0.5 },   // fire catching: a breathy "fwump"
    hiss:   { band: 3200, decay: 0.7, gain: 0.35 },           // fire out, hot stone cooled
    splash: { from: 2200, to: 500, time: 0.35, blips: 3, gain: 0.55 },
    gust:   { from: 450, to: 1700, time: 0.32, gain: 0.5 },
    ice:    { notes: [1320, 1980, 2640], decay: 0.35, gain: 0.25 },
    shatter:{ band: 4200, decay: 0.3, gain: 0.45 },
    squelch:{ from: 260, to: 90, time: 0.25, gain: 0.45 },
    hurt:   { hi: 120, lo: 70, decay: 0.25, gain: 0.6 },
    chime:  { notes: [523.25, 783.99], decay: 1.4, gain: 0.22 }, // a lesson learned, a checkpoint: the music hook
    door:   { band: 700, knocks: 2, gap: 0.09, gain: 0.4 },

    loops: {
        fire:   { band: 1400, q: 0.7, per: 0.09, max: 0.55, pops: 9 },   // per burning thing, up to max; pops a second at max
        stream: { band: 900, q: 1.2, wobble: 0.6, gain: 0.45 },
        wind:   { band: 700, q: 0.9, wobble: 0.35, gain: 0.5 },
        hold:   { earth: [110, 165], fire: [220, 330], water: [330, 495], air: [440, 660], gain: 0.12 }, // the hold ring: a tone that rises as it fills
        glide:  { band: 1200, q: 0.8, wobble: 0.5, gain: 0.3 },
    },

    // A quiet bed per kingdom (scene region): filtered noise, a low hum.
    amb: {
        verdant:  { cutoff: 900,  hum: 0,  gain: 0.5 },
        saltmere: { cutoff: 700,  hum: 0,  gain: 0.6 },   // the coast: more surf
        emberwall:{ cutoff: 380,  hum: 48, gain: 0.5 },
        skyreach: { cutoff: 1800, hum: 0,  gain: 0.45 },
        glass:    { cutoff: 1200, hum: 0,  gain: 0.35 },
        capital:  { cutoff: 600,  hum: 0,  gain: 0.4 },
        default:  { cutoff: 800,  hum: 0,  gain: 0.4 },
    },
};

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
