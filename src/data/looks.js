// ============================================================
// LOOKS — the character creator's choices (art/Palette.js HERO keys)
// ============================================================
//
// Physical only (the brief): skin, hair, clothes. Who the protagonist is
// comes from what the player does, not from a menu.
//
// The arena has its own fighter (training/MyLook.js, D-049): the same person with more to choose, and the other
// phone in an online duel sees them. Kept, and sent, as one small number for each of FIGHTER's keys, in their order:
// only ever ADD to the end of a list, or everybody's fighter changes. Some have to be bought or won first (data/purse.js). Never by size: whoever is smaller is hit less.
// ============================================================

export const CREATOR = {
    skin:   [0xf1c7a3, 0xd9a37e, 0xc99a74, 0xa87050, 0x7d4e33, 0x5a3624],
    hair:   [0x2a1c14, 0x3a2a1e, 0x6a4020, 0x9a5a2a, 0xc9a45a, 0xd8d4cc, 0x1c1c22],
    tunic:  [0x3f5a6e, 0x5a6e3f, 0x6e3f3f, 0x6e5a3f, 0x4a3f6e, 0x3a3a3a],
    cloak:  [0x6b3a2e, 0x2c4a3a, 0x2e3a6b, 0x5a4a30, 0x4a2a4a, 0x7a6a50],
};

/** A full HERO look from the creator's picks. */
export function lookFrom(p) {
    const darker = (c, k) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; return (Math.round(r * k) << 16) | (Math.round(g * k) << 8) | Math.round(b * k); };
    return { skin: p.skin, hair: p.hair, tunic: p.tunic, cloak: p.cloak, cloakIn: darker(p.cloak, 0.7) };
}

/** What a fighter is made of. Colours as numbers; the rest by name (art/HeroModel.js hair, story/Npc.js extras). The first of `usual` is what the hero wears. */
export const FIGHTER = {
    skin:  { name: 'Skin', of: [0xf1c7a3, 0xd9a37e, 0xc99a74, 0xa87050, 0x7d4e33, 0x5a3624, 0x3e2519], usual: 2 },
    style: { name: 'Hair', of: ['tied', 'short', 'long', 'curls', 'knot', 'braids', 'crest', 'bald'], says: ['Tied back', 'Short', 'Long', 'Curls', 'Top knot', 'Two braids', 'Crest', 'None'], usual: 0 },
    hair:  { name: 'Hair colour', of: [0x2a1c14, 0x3a2a1e, 0x6a4020, 0x9a5a2a, 0xc9a45a, 0xd8d4cc, 0x1c1c22, 0x8a3222], usual: 1 },
    face:  { name: 'Face', of: ['', 'beard', 'paint', 'mask', 'lenses', 'halfmask', 'silvermask'], says: ['Bare', 'Beard', 'Paint', 'Half mask', 'Goggles', 'Horned mask', 'Silver face'], usual: 0 },
    head:  { name: 'On your head', of: ['', 'cowl', 'band', 'wrap', 'helm', 'widehat', 'shellcirclet', 'hood', 'plumedhelm', 'ironcrown', 'crown'], says: ['Nothing', 'Hood', 'Circlet', 'Head wrap', 'Helm', 'Wide hat', 'Shell circlet', 'Deep hood', 'Plumed helm', 'Iron crown', 'The crown'], usual: 0 },
    cut:   { name: 'Clothes', of: ['', 'scarf', 'pauldrons', 'robe', 'train'], says: ['Tunic', 'Scarf', 'Armour', 'Robe', 'Long train'], usual: 0 },
    tunic: { name: 'Tunic', of: [0x3f5a6e, 0x5a6e3f, 0x6e3f3f, 0x6e5a3f, 0x4a3f6e, 0x3a3a3a, 0xb8ab94, 0x2f6660, 0x9c2230, 0x1d2f63, 0xd8a62a], usual: 0 },
    cloak: { name: 'Cloak', of: [0x6b3a2e, 0x2c4a3a, 0x2e3a6b, 0x5a4a30, 0x4a2a4a, 0x7a6a50, 0x26262b, 0xa89f90, 0xb3202c, 0x0f7a68, 0x6a2fa0, 0xe2ac28], usual: 0 },
    trim:  { name: 'Metal', of: [0xc8b27a, 0xb8bcc0, 0xb5744a, 0x5f6670, 0xe6dcc6, 0xffc93c, 0x7fdcff, 0xff5a34], usual: 0 },
};
const KEYS = Object.keys(FIGHTER);
export const USUAL = KEYS.map(k => FIGHTER[k].usual);
/** Whatever was kept or sent, made a fighter: one number for each key, each one that is there. null: not a fighter at all. */
export function fighter(a) { return Array.isArray(a) ? KEYS.map((k, i) => Number.isInteger(a[i]) && a[i] >= 0 && a[i] < FIGHTER[k].of.length ? a[i] : USUAL[i]) : null; }
/** Everything that model needs (story/Npc.js npcModel). `conduit`: the stone, and the veins that show their element. */
export function fighterLook(a) {
    const p = Object.fromEntries((fighter(a) || USUAL).map((n, i) => [KEYS[i], FIGHTER[KEYS[i]].of[n]]));
    return { ...lookFrom(p), trim: p.trim, style: p.style, capped: ({ cowl: 'cowl', wrap: 'wrap', helm: 'helm', hood: 'cowl', plumedhelm: 'helm', widehat: 'wrap' })[p.head] || false, scale: 1, conduit: true, extras: [p.face, p.head, p.cut].filter(Boolean) };
}
