// ============================================================
// ELEMENT CUES — how each element reads without its colour (D-020)
//
// Earth's amber and Fire's orange-red sit close together for a player with
// red-green colour blindness (and in bright sun on a phone). So every place
// the game shows "which element is acting" also shows a SHAPE:
//
//   - the hold ring at the finger is cut into a pattern of its own:
//       Earth: a few heavy blocks  · Fire: many thin teeth
//       Water: one unbroken band   · Air: short far-apart dashes
//   - a glyph sits in the ring's hole and in the element badge (top-left):
//       Earth: a stacked block · Fire: a flame tip · Water: a drop · Air: three gust lines
//
// Colour stays; shape is the second channel, never the only one changed.
// `gap` is the dark share of each piece (0 = unbroken). Glyphs are drawn on
// a 24x24 box (SVG path data, filled unless `stroke`); tuning lives here.
// ============================================================

export const CUES = {
    earth: { segments: 6,  gap: 0.18, glyph: 'M4 19h16v-5H4zM7 13h10V8H7zM10 7h4V4h-4z', name: 'blocks' },
    fire:  { segments: 20, gap: 0.5, glyph: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z', name: 'teeth' },
    water: { segments: 1,  gap: 0,   glyph: 'M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z', name: 'band' },
    air:   { segments: 10, gap: 0.65, glyph: 'M3 8h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h8', name: 'dashes', stroke: true },
};

/**
 * The CSS mask that cuts the hold ring into its element's pattern: a
 * repeating conic gradient, `segments` pieces round the circle, each one
 * dark for its last `gap` share. One segment (Water) is an unbroken band.
 */
export function ringPattern(element) {
    const c = CUES[element] || CUES.water;
    if (c.segments <= 1 || c.gap <= 0) return 'linear-gradient(#000, #000)';
    const step = 360 / c.segments, on = step * (1 - c.gap);
    return `repeating-conic-gradient(#000 0deg ${on.toFixed(2)}deg, transparent ${on.toFixed(2)}deg ${step.toFixed(2)}deg)`;
}

/** How much of the ring is lit (0..1): a quick number the unit test compares. */
export function ringDuty(element) {
    const c = CUES[element] || CUES.water;
    if (c.segments <= 1 || c.gap <= 0) return 1;
    return 1 - c.gap;
}
