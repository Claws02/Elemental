// ============================================================
// FEEL — the hero's body, the camera and the fingers, as data
// ============================================================
//
// Every number a feel card in docs/FEEL.md points at, moved here from the
// modules that use them (2026-12-13, director pass: "tuning lives only in
// src/data"). The move changed no values; the 2026-12 overhaul then eased coyote, reach and yank. Element tuning is in elements.js,
// sound and haptics in sound.js, the element cues in cues.js.
// ============================================================

// The hero on foot (player/PlayerController.js).
export const MOVE = {
    radius: 0.42,      // the body's sphere
    walk: 3.2,         // m/s at a light push of the stick
    run: 6.8,          // m/s at full push
    accel: 28,         // m/s² getting up to speed
    decel: 36,         // m/s² stopping: a little sharper than starting
    turn: 12,          // rad/s the body turns toward the direction of travel
    gravity: 22,       // engine/Physics.js's gravity
};
export const JUMP = { height: 1.1, coyote: 0.14, buffer: 0.12 };   // metres; seconds after leaving an edge; seconds a press is remembered
export const CLIMB = {
    reach: 2.6,            // how far above the feet the hands find a ledge top
    low: 0.4,              // anything lower the hero just steps or hops onto
    push: 0.1,             // seconds walking into it before climbing
    time: [0.45, 1.0],     // how long the climb takes: a low ledge … one at full reach
    onto: 0.5,             // how far past the edge the hero ends up
};

// The camera (player/CameraRig.js).
export const CAMERA = {
    minDist: 3.2, maxDist: 13,       // metres behind the hero, pinch range
    pitchMin: -0.15, pitchMax: 1.2,  // radians
};

// The fingers (input/Gestures.js, input/Intent.js).
export const GESTURE = {
    flickSpeed: 900,       // px/s at release to count as a throw
    velWindow: 90,         // ms of history used for release velocity
};
export const TOUCH = {
    movePx: 10,            // finger travel that counts as a drag, not a hold
    range: 14,             // how far from the hero a touch can act
    ringAfter: 0.2,        // seconds of stillness before a holding ring appears
    yankPx: 2000,          // px/s away from the basin that tears the water free (deliberate, not a quick aim)
    yankWindow: 80,        // ms of finger history the yank is measured over
    doorRange: 4,          // a door opens from close by, not across the square
};

// Aim assist (input/AimAssist.js; D-008: Assist at 10°, decided).
export const ASSIST = {
    modes: ['off', 'assist', 'lock'],
    bend: 10 * Math.PI / 180,       // assist: how close a throw must already be (decided 2026-11-02: subtle)
    lockCone: 40 * Math.PI / 180,   // lock: how roughly a flick must point at the lock
    range: 28,                      // metres: nothing further is considered
    lockView: 0.62,                 // lock: how far off the camera's centre (radians) a target can be picked
    gravity: 22,
    beads: 22, step: 0.055, after: 0.3,     // the arc's beads; seconds of flight between them; seconds held before it shows
};
