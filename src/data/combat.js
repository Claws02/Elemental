// ============================================================
// COMBAT — how a fight with the world's creatures reads and paces (story side)
// ============================================================
//
// The arena's moves have their own numbers (data/training.js). These are for
// the creatures of the story (creatures/Creatures.js), the HUD's warning of
// a blow from off screen (ui/Hud.js), and what a hit and a kill look like
// (art/Juice.js). Decision: D-031.
// ============================================================

export const COMBAT = {
    // The glow (and the hound's crouch) before a blow lands: seconds of warning before a lunge or a dive.
    tell: { window: 0.5 },

    // Attack tokens: how many creatures may commit to a blow at the hero at the same time (a lunge, a charge,
    // a dive at you). One who wants to and can't waits `again` seconds (a range) and asks again.
    tokens: { melee: 2, again: [0.35, 0.8] },

    // A creature winding up out of view: a mark at the screen's edge, toward it, while its tell is at least
    // `minTell` and it is within `range` metres. `inset` px from the edge.
    threat: { range: 16, minTell: 0.25, inset: 34 },

    // A creature struck by the player: a flare where it stands, `size` by damage, and a knock of the camera
    // felt from `shake` per 10 damage. A kill: a ring and a puff of dust, and a light.
    hit: { size: [0.7, 2.0], perDmg: 0.04, shake: 0.03 },
    kill: { ring: 1.8, puff: 8, light: 24 },
};

/** The element's flare colour (art/Juice.js JUICE.tint) for a creature-hit channel. */
export const HIT_TINT = { impact: 'earth', fire: 'fire', water: 'water', wind: 'air' };
