// ============================================================
// COACH — learning the moves by doing them, one at a time
// ============================================================
//
// The Lessons in the Training Arena: each step (data/training.js LESSONS) says
// what to do and draws the stroke on screen; doing it goes on to the next.
// The arena tells it what happened: did('lock'|'move'|'hold'|'combo', what).
// ============================================================
import { LESSONS } from '../data/training.js';

export class Coach {
    constructor(arena) { this.arena = arena; this.i = 0; this.rest = 0; this.show(); }
    get step() { return LESSONS[this.i]; }
    show() { const s = this.step; this.arena.panel.coach(s ? { ...s, n: this.i + 1, of: LESSONS.length } : null); }
    did(kind, what) {
        const s = this.step;
        if (!s || this.rest > 0 || s.need[0] !== kind || (s.need[1] && s.need[1] !== what)) return;
        this.rest = 0.9;
        this.arena.panel.coachDone();
        this.arena.sound('chime');
    }
    update(dt) {
        if (this.rest <= 0 || (this.rest -= dt) > 0) return;
        this.i++;
        this.show();
        if (!this.step) { this.arena.panel.say('That\u2019s all of them', null, 'Setup \u2192 Duel, when you\u2019re ready', 4); }
    }
}
