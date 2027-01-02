// ============================================================
// MUSIC — what the orchestra plays, and where (audio/Score.js, D-053)
// ============================================================
//
// Written in steps of a scale, not in notes: 1 is home, 5 the fifth above it, `'` an octave up, `,` one down,
// `r` a rest, `#` and `b` a half step off the scale, and `:n` how many beats (1 if it isn't said).
// A chord is the step it stands on: 4 is steps 4, 6 and 8 of the scale.
//
// One tune runs through all of it: 1 2 3 5, four notes for four elements, climbing to the fifth. The title says
// it whole; every kingdom has it in its own scale and at its own pace; in a fight the horns take it up; and at
// the last it is told slowly, by a choir.
//
//   key, scale, bpm, beats     the home note (MIDI), its scale, beats a minute, beats a bar
//   form, sections             the order they come in; each { chords: one a bar (or [a, b]: half each), tune, alto }
//   parts                      who plays what. `from`, `to`: at which levels (0 walking about, 1 something means you
//                              harm, 2 fighting it, 3 the worst of it); `pass`: only when the tune comes round so many times
//   rest                       seconds of quiet after it, walking about: music that never stops isn't heard
// ============================================================

const DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], LYDIAN = [0, 2, 4, 6, 7, 9, 11], EMBER = [0, 1, 4, 5, 7, 8, 10];

// ---- accompaniments. `arp`: which tone of the chord (0 1 2, 3 is the first again an octave up), one every `every` beats; - is a rest --------------
const roll = '0 2 3 4 5 4 3 2', wave = '0 2 4 5 4 2', sparse = '0 - 2 - 4 - 5 -', drive = '0 0 3 0 2 0 3 2', gallop = '0 - 0 0 2 - 0 0', six = '0 2 3 4 3 2';

// ---- the fight: the same for every kingdom but its own drums, so what they were playing goes on, harder -----------------------------------------------
/** Drums, sixteen to a bar of four (as many as `every` says): x hard, o soft. */
const WAR = { drum: ['x-----o-x-------', 1], tom: ['----o-----o-o-oo', 2], frame: ['--x---x---x---x-', 1], shaker: ['x-o-x-o-x-o-x-o-', 2], rim: ['----x-------x---', 2] };
const WAR6 = { drum: ['x-----o-----', 1], tom: ['---------o-o', 2], frame: ['----x-----x-', 1], shaker: ['x-o-o-x-o-o-', 2], rim: ['------x-----', 2] };
const WAR3 = { drum: ['x-----o-----', 1], tom: ['--------o-oo', 2], frame: ['----x---x---', 1], shaker: ['x-o-x-o-x-o-', 2], rim: ['----x-------', 2] };
const fight = (drums, o = {}) => ({
    chug: { of: 'arp', by: 'low', arp: o.chug || drive, every: o.every || 0.5, oct: -1, short: 0.75, vol: 0.54, from: 1 },
    edge: { of: 'arp', by: 'strings', arp: o.edge || '3 - 4 - 5 - 4 -', every: o.every || 0.5, short: 0.55, vol: 0.4, from: 2, pan: 0.35 },
    horns: { of: 'tune', by: 'horn', oct: o.horns ?? 0, vol: 0.56, from: 2, pan: -0.25 }, horns2: { of: 'thirds', by: 'horn', oct: o.horns ?? 0, vol: 0.34, from: 3, pan: 0.25 },
    host: { of: 'pad', by: 'choir', vol: 0.32, from: 3 }, floor: { of: 'bass', by: 'low', oct: -1, vol: 0.42, from: 1 },
    war: { of: 'drums', drums, vol: o.war || 0.8, from: 1 },
});

export const PIECES = {
    // The tune itself: a lute alone, then a flute, then all of them.
    title: { name: 'Four Notes', key: 62, scale: DORIAN, bpm: 74, beats: 4, form: 'AABA', rest: 5,
        sections: {
            A: { chords: [1, 7, 4, 1, 3, 7, 5, 1], tune: "1:1.5 2:.5 3 5 | 4:1.5 3:.5 2:2 | 4:1.5 5:.5 6 1' | 5:3 r | 7:1.5 6:.5 5 3 | 4:1.5 5:.5 2:2 | 2 3:.5 4:.5 2 7, | 1:3 r" },
            B: { chords: [4, 7, 1, 1, 4, 7, 5, 5], tune: "1':2 6 1' | 7:1.5 6:.5 4:2 | 5:2 3 5 | 5:3 r | 6:2 4 6 | 2':2 7:2 | 5 7 2':2 | 2':2 r:2" } },
        parts: { lute: { of: 'arp', by: 'lute', arp: roll, every: 0.5, vol: 0.5, pan: -0.2 }, flute: { of: 'tune', by: 'flute', oct: 1, vol: 0.5, pan: 0.15 }, bed: { of: 'pad', by: 'strings', vol: 0.34 }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.4, pass: [2, 3, 4] },
            choir: { of: 'tune', by: 'choir', vol: 0.22, pass: [3, 4] }, bell: { of: 'first', by: 'bell', oct: 1, vol: 0.13, pass: [1, 3] }, beat: { of: 'drums', drums: { drum: ['x---------o-----', 0], frame: ['------o-----o-o-', 0] }, vol: 0.4, pass: [3, 4] } } },
    // Home, and the fields: a dance in six, on a lute.
    fields: { name: 'The Low Road', key: 55, scale: MIXO, bpm: 172, beats: 6, form: 'AABA', rest: 26,
        sections: {
            A: { chords: [1, 4, 1, 5, 6, 4, 7, 1], tune: "1 2 3 5:3 | 6:2 5 4:2 1 | 3:2 2 1:2 3 | 2:5 r | 3:2 5 6:2 5 | 4:2 5 6:2 1' | 2':2 7 4:2 2 | 1:5 r" },
            B: { chords: [4, 1, 7, 4, 4, 1, 5, 5], tune: "1':3 6:2 1' | 5:3 3:3 | 4:2 5 7:2 5 | 6:5 r | 1':2 7 6:2 4 | 5:2 6 5:2 3 | 2:2 3 2:2 7, | 2:4 r:2" } },
        parts: { lute: { of: 'arp', by: 'lute', arp: six, every: 1, vol: 0.5, pan: -0.25, to: 1 }, flute: { of: 'tune', by: 'flute', oct: 1, vol: 0.42, pan: 0.2, to: 1, pass: [2, 3, 4] }, harp: { of: 'tune', by: 'harp', oct: 1, vol: 0.4, to: 1, pass: [1] }, bed: { of: 'pad', by: 'strings', vol: 0.24, pass: [3, 4] }, under: { of: 'bass', by: 'low', oct: 0, vol: 0.3, to: 0, pass: [2, 3, 4] },
            hand: { of: 'drums', drums: { frame: ['x-----o---o-', 0], shaker: ['--o-----o---', 0] }, vol: 0.32, to: 0, pass: [3, 4] }, ...fight(WAR6, { every: 1, chug: '0 0 3 0 2 3', edge: '3 - 4 5 - 4' }) } },
    // The night Veyra burns.
    raid: { name: 'The Bells of Veyra', key: 55, scale: HARMONIC, bpm: 118, beats: 4, form: 'AB', rest: 0, least: 1,
        sections: {
            A: { chords: [1, 1, 4, 1, 6, 4, 5, 5], tune: "1:1.5 2:.5 3 5 | 5:3 r | 6:1.5 5:.5 4:2 | 3:3 r | 3:1.5 4:.5 6 1' | 6:2 4:2 | 5 4 2 7, | 2:3 r" },
            B: { chords: [6, 6, 1, 1, 4, 4, 5, 5], tune: "1':2 6:2 | 3:3 r | 5:2 3:2 | 1:3 r | 4 5 6 1' | 6:3 r | 7:2 5:2 | 2':3 r" } },
        parts: { bed: { of: 'pad', by: 'strings', vol: 0.34 }, toll: { of: 'first', by: 'bell', oct: 0, vol: 0.24 }, ...fight(WAR) } },
    // Under the ground: a harp, a long way off, and water.
    cavern: { name: 'What the Water Kept', key: 52, scale: MINOR, bpm: 60, beats: 4, form: 'AB', rest: 22,
        sections: {
            A: { chords: [1, 6, 3, 7, 1, 6, 4, 5], tune: "1 2 3 5 | 3:3 1 | 7:3 5 | 4:2 2:2 | 3:2 5:2 | 6:3 1' | 6:2 4:2 | 5:3 r" },
            B: { chords: [6, 7, 1, 1, 4, 6, 5, 1], tune: "1':3 6 | 7:2 4:2 | 5:3 3 | 5:3 r | 4 5 6 1' | 3':2 1':2 | 7:2 5:2 | 1':3 r" } },
        parts: { harp: { of: 'arp', by: 'harp', arp: sparse, every: 0.5, vol: 0.44, pan: -0.3, to: 1 }, glass: { of: 'tune', by: 'glass', oct: 1, vol: 0.32, pan: 0.2, to: 1 }, bed: { of: 'pad', by: 'low', oct: 0, vol: 0.3 }, bell: { of: 'first', by: 'bell', oct: 1, vol: 0.1, to: 0 }, ...fight(WAR, { every: 0.25, chug: drive, edge: '3 4 5 4' }) } },
    // The bay: a slow three, the way a boat goes.
    sea: { name: 'Saltmere', key: 50, scale: MAJOR, bpm: 98, beats: 3, form: 'AABA', rest: 24,
        sections: {
            A: { chords: [1, 5, 6, 4, 1, 5, 4, 1], tune: "1:.5 2:.5 3 5 | 5:2 2 | 3:2 1 | 1':3 | 5:2 1' | 7:2 5 | 6 5 4 | 3:3" },
            B: { chords: [4, 1, 5, 6, 4, 1, 2, 5], tune: "6:2 1' | 5:2 3 | 2':2 7 | 1':3 | 6:2 4 | 5:2 1' | 6 5 4 | 2:3" } },
        parts: { harp: { of: 'arp', by: 'harp', arp: wave, every: 0.5, vol: 0.46, pan: -0.25, to: 1 }, flute: { of: 'tune', by: 'flute', oct: 2, vol: 0.34, pan: 0.2, to: 1, pass: [2, 4] }, strings: { of: 'tune', by: 'strings', oct: 1, vol: 0.3, to: 1, pass: [1, 3, 4] }, bed: { of: 'pad', by: 'strings', vol: 0.24 }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.34, to: 0 },
            ...fight(WAR3, { chug: '0 0 3 2 0 3', edge: '3 - 4 - 5 4' }) } },
    // The caldera and the forge: low, and never quite still.
    ember: { name: 'Coals', key: 50, scale: EMBER, bpm: 92, beats: 4, form: 'AABA', rest: 18,
        sections: {
            A: { chords: [1, 2, 1, 7, 1, 2, 7, 1], tune: "1:1.5 2:.5 3 5 | 4:1.5 3:.5 2:2 | 5:2 3 5 | 4 2 7,:2 | 3:2 5:2 | 6:1.5 5:.5 4:2 | 4 3:.5 2:.5 7,:2 | 1:3 r" },
            B: { chords: [4, 4, 1, 1, 2, 2, 7, 1], tune: "1':2 6 4 | 6:3 r | 5:1.5 4:.5 3:2 | 1:3 r | 4:2 6 4 | 2':3 r | 7:1.5 6:.5 4 2 | 3:3 r" } },
        parts: { lute: { of: 'arp', by: 'lute', arp: gallop, every: 0.5, oct: 0, vol: 0.5, pan: -0.25, to: 1 }, strings: { of: 'tune', by: 'strings', oct: 1, vol: 0.32, to: 1, pass: [2, 4] }, horn: { of: 'tune', by: 'horn', vol: 0.32, to: 1, pass: [3] }, bed: { of: 'pad', by: 'low', oct: 0, vol: 0.32 },
            hand: { of: 'drums', drums: { drum: ['x-------o-------', 0], frame: ['---o--o----o--o-', 0], rim: ['------------o---', 0] }, vol: 0.4, to: 0 }, ...fight(WAR, { edge: '3 4 5 4 3 4 5 6' }) } },
    // Above the clouds: mostly air.
    peaks: { name: 'Thin Air', key: 53, scale: LYDIAN, bpm: 58, beats: 4, form: 'AB', rest: 26,
        sections: {
            A: { chords: [1, 2, 1, 2, 3, 2, 6, 1], tune: "1 2 3 5 | 6:3 4 | 5:2 3:2 | 2:3 r | 7:3 5 | 6:2 2':2 | 1':3 6 | 5:3 r" },
            B: { chords: [6, 3, 2, 1, 6, 3, 2, 5], tune: "1':2 3':2 | 3':2 7:2 | 6:3 4 | 5:3 r | 3':2 1':2 | 7:2 5:2 | 4 6 2':2 | 2':3 r" } },
        parts: { choir: { of: 'pad', by: 'choir', vol: 0.3 }, flute: { of: 'tune', by: 'flute', oct: 1, vol: 0.38, pan: 0.15, to: 1 }, harp: { of: 'arp', by: 'harp', arp: '0 2 3 4 5 6 5 4', every: 0.5, oct: 1, vol: 0.26, pan: -0.3, to: 1, pass: [2] }, bell: { of: 'first', by: 'bell', oct: 1, vol: 0.12, to: 1 }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.3 }, ...fight(WAR, { every: 0.25, edge: '3 4 5 6' }) } },
    // The capital: upright, and a little too sure of itself.
    capital: { name: 'Lantern Hours', key: 48, scale: MAJOR, bpm: 84, beats: 4, form: 'AABA', rest: 22,
        sections: {
            A: { chords: [1, 5, 6, 3, 4, 1, 2, 5], tune: "1:1.5 2:.5 3 5 | 5:2 2:2 | 3:1.5 2:.5 1:2 | 7,:3 r | 6:1.5 5:.5 4 6 | 5:2 3:2 | 4 3 2 1 | 2:3 r" },
            B: { chords: [6, 3, 4, 1, 2, 5, 5, 1], tune: "1':2 7 6 | 5:3 r | 6 5 4:2 | 3:3 r | 4:1.5 5:.5 6:2 | 7:2 2':2 | 5 4 3:.5 2:.5 7, | 1:3 r" } },
        parts: { harp: { of: 'arp', by: 'harp', arp: roll, every: 0.5, vol: 0.38, pan: -0.25, to: 1 }, horn: { of: 'tune', by: 'horn', oct: 1, vol: 0.28, to: 1, pass: [2, 4] }, strings: { of: 'tune', by: 'strings', oct: 1, vol: 0.3, to: 1, pass: [1, 3] }, bed: { of: 'pad', by: 'strings', vol: 0.26 }, under: { of: 'bass', by: 'low', oct: 0, vol: 0.3, to: 0 }, ...fight(WAR) } },
    // The Scar: glass, and too much room.
    glass: { name: 'Nothing Grows Here', key: 47, scale: HARMONIC, bpm: 54, beats: 4, form: 'AB', rest: 20,
        sections: {
            A: { chords: [1, 1, 6, 6, 4, 1, 5, 5], tune: "1 2 3 5 | 5:3 r | 6:2 3:2 | 1:3 r | 6:2 4:2 | 3:3 r | 2:2 5:2 | 7:3 r" },
            B: { chords: [6, 4, 1, 1, 6, 4, 5, 1], tune: "3':2 1':2 | 6:3 r | 5:2 3:2 | 1:3 r | 6 1' 3':2 | 1':2 6:2 | 7 5 2:2 | 1:3 r" } },
        parts: { glass: { of: 'tune', by: 'glass', oct: 2, vol: 0.32, pan: 0.2, to: 1 }, bed: { of: 'pad', by: 'glass', oct: 1, vol: 0.2 }, bell: { of: 'first', by: 'bell', oct: 1, vol: 0.14, pan: -0.3, to: 1 }, harp: { of: 'arp', by: 'harp', arp: '0 - - 4 - - 5 -', every: 0.5, oct: 1, vol: 0.28, to: 1 }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.32 }, ...fight(WAR, { every: 0.25 }) } },
    // The Rotunda: the tune once more, by all the voices there are.
    rotunda: { name: 'What She Lost', key: 50, scale: HARMONIC, bpm: 66, beats: 4, form: 'AB', rest: 10,
        sections: {
            A: { chords: [1, 6, 4, 1, 3, 6, 5, 1], tune: "1:1.5 2:.5 3 5 | 3:1.5 2:.5 1:2 | 4:1.5 5:.5 6 1' | 5:3 r | 7:1.5 5:.5 3:2 | 6:1.5 5:.5 3:2 | 2 4 5 7, | 1:3 r" },
            B: { chords: [4, 1, 6, 5, 4, 1, 5, 5], tune: "1':2 6:2 | 5:3 3 | 1':1.5 6:.5 3:2 | 2:3 r | 6:2 1':2 | 3':2 1':2 | 7:2 5:2 | 2':3 r" } },
        parts: { choir: { of: 'pad', by: 'choir', vol: 0.32 }, strings: { of: 'tune', by: 'strings', oct: 1, vol: 0.34, to: 1 }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.4 }, toll: { of: 'first', by: 'bell', vol: 0.18 }, ...fight(WAR, { every: 0.25 }) } },
    // The ring: the four notes, at a run.
    arena: { name: 'Four Hands', key: 52, scale: DORIAN, bpm: 126, beats: 4, form: 'AABACCBA', rest: 0, least: 1,
        sections: {
            A: { chords: [1, 1, 7, 4, 1, 1, 7, 1], tune: "1:1.5 2:.5 3 5 | 5:1.5 3:.5 1:2 | 4:1.5 2:.5 7 4 | 6:2 4:2 | 1:1.5 2:.5 3 5 | 1':2 5:2 | 7 6:.5 5:.5 4 2 | 1:3 r" },
            B: { chords: [3, 7, 4, 1, 3, 7, 5, 5], tune: "7:2 5 3 | 4:2 2:2 | 6 5:.5 4:.5 6 1' | 5:3 r | 3':2 7 5 | 2':2 7:2 | 5 4 2 4 | 5:3 r" },
            C: { chords: [1, 7, 1, 7, 3, 4, 5, 5], tune: "r:4 | r:4 | r:2 3 5 | 4:3 r | 3 5 7:2 | 6 4 1':2 | 7:2 5:2 | 2':3 r" } },
        parts: { bed: { of: 'pad', by: 'strings', vol: 0.24 }, lute: { of: 'arp', by: 'lute', arp: '0 3 2 4 3 5 4 3', every: 0.5, vol: 0.3, pan: -0.3 }, ...fight(WAR) } },
    // Told, all of it.
    ending: { name: 'Four Notes, Whole', key: 62, scale: MAJOR, bpm: 72, beats: 4, form: 'AABA', rest: 4,
        sections: {
            A: { chords: [1, 5, 4, 1, 6, 4, 5, 1], tune: "1:1.5 2:.5 3 5 | 5:1.5 4:.5 2:2 | 4:1.5 5:.5 6 1' | 5:3 r | 1':1.5 7:.5 6 3 | 4:1.5 5:.5 6:2 | 5 4 2 7, | 1:3 r" },
            B: { chords: [4, 5, 3, 6, 4, 1, 2, 5], tune: "1':2 6 1' | 7:1.5 6:.5 5:2 | 5:2 7 3 | 6:3 r | 6:2 4 6 | 1':2 5:2 | 4 6 2':2 | 2':3 r" } },
        parts: { lute: { of: 'arp', by: 'lute', arp: roll, every: 0.5, vol: 0.44, pan: -0.25 }, flute: { of: 'tune', by: 'flute', oct: 1, vol: 0.42, pan: 0.2 }, strings: { of: 'tune', by: 'strings', vol: 0.28, pass: [2, 3, 4] }, bed: { of: 'pad', by: 'strings', oct: -1, vol: 0.32 }, choir: { of: 'pad', by: 'choir', vol: 0.26, pass: [3, 4] }, under: { of: 'bass', by: 'low', oct: -1, vol: 0.4 }, bell: { of: 'first', by: 'bell', oct: 1, vol: 0.12 }, beat: { of: 'drums', drums: { drum: ['x-----o-x-------', 0], frame: ['------o-----o-o-', 0] }, vol: 0.4, pass: [3, 4] } } },
};

/** The piece a place has: by its light when that is a story of its own, or by where it is. */
export const PIECE_BY_MOOD = { embernight: 'raid', rotunda: 'rotunda' };
export const PIECE_BY_SCENE = { title: 'title', veyra: 'fields', gate: 'fields', village: 'fields', verdant: 'fields', lesson1: 'cavern', cistern: 'cavern', saltmere: 'sea', forge: 'ember', emberwall: 'ember', skyreach: 'peaks', halcyra: 'capital', glass: 'glass', rotunda: 'rotunda', training: 'arena', battle: 'arena' };
export const pieceFor = (scene, mood) => PIECE_BY_MOOD[mood] || PIECE_BY_SCENE[scene] || 'fields';

/** A few notes for a moment, in whatever key is playing: [step, beats at 120 a minute, by, loudness]. */
export const STINGS = {
    won: { by: 'horn', notes: "1:.5 2:.5 3:.5 5:2.5", oct: 0, vol: 0.6, chord: 1, swell: true, drums: [0, 1.5] },
    lost: { by: 'low', notes: "5:1 3:1 2:1 1:3", oct: 0, vol: 0.7, drums: [0, 3] },
    danger: { by: 'horn', notes: '1:.4 5:1.6', oct: -1, vol: 0.45, drums: [0, 0.4] },
    learned: { by: 'bell', notes: "1:.5 2:.5 3:.5 5:.5 1':2", oct: 1, vol: 0.22 },
};
/** `vol`: the whole of it beside everything else you hear. `ahead` s: how far on it is written down. `talk`: how far it steps back for words. `calm` s: it goes on that long after the last blow. */
export const MUSIC = { vol: 0.62, ahead: 0.45, talk: 0.5, calm: 3.5, voices: 72, hall: 0.34 };
