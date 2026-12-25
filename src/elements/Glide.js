// ============================================================
// GLIDE — Air under the Conduit: a fall becomes a glide; fire lifts it
// ============================================================
//
// With glide learned (Air), stepping off anything high (a raised column, a
// wall, later cliffs) doesn't drop the hero: Air holds them, falling at most
// GLIDE.fall m/s and moving a little faster than they run. No button: falling
// is the gesture, the stick steers.
//
// THERMALS: gliding over a fire, the hot air rises and carries the hero up
// with it (Fire + Air as traversal). Burn a haystack under a wall and ride
// the heat over it.
// ============================================================

import { EventBus, EV } from '../core/EventBus.js';
import { GLIDE } from '../data/elements.js';
import * as Physics from '../engine/Physics.js';
import { Ground } from '../world/Ground.js';

export class Glide {
    constructor({ player, prog, fire }) {
        Object.assign(this, { player, prog, fire });
        this.gliding = false;
        this.thermal = false;
        this.barred = false;       // dropping on purpose (the Training Arena: off a ride)
        this.cold = false;         // no heat lifts it (the Training Arena)
        this.want = false;         // a vault asked for the glide at once
        Physics.getWorld().beforeStep = h => { if (this.gliding) this._hold(h); };
    }

    /** Before the physics step: hold the fall, find the heat. */
    update(dt) {
        const b = this.player.body, p = b.position;
        const high = Ground.above(p) > this.player.radius + GLIDE.minHeight;
        const was = this.gliding;
        // Once gliding, until the ground; a vault (elements/Mobility.js) opens it at the top of its rise. Never on the way down in a slam.
        this.gliding = this.prog.can('glide') && !this.barred && high && !this.player.held && (b.velocity.y < (this.want ? 0.5 : -GLIDE.trigger) || was);
        if (this.gliding || !high) this.want = false;
        this.player.gliding = this.gliding;
        this.thermal = false;
        if (!this.gliding) { if (was) EventBus.emit(EV.GLIDE, { on: false }); return; }
        if (!was) EventBus.emit(EV.GLIDE, { on: true });
        this._hold(Physics.STEP);
        if (this.cold) return;
        // A fire below: the heat rises, and carries the hero with it.
        for (const f of this.fire.live) {          // (only what is alight or heating: never the whole village)
            if (!f.burning) continue;
            const q = f.thing.pos();
            if (q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < GLIDE.thermalRadius && p.y - q.y < GLIDE.thermalHeight) { this.thermal = true; break; }
        }
        // …and so does the heat over a brazier, or an open vent.
        if (!this.thermal) for (const q of this.heats?.() || []) if (q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < GLIDE.thermalRadius && p.y - q.y < GLIDE.thermalHeight) { this.thermal = true; break; }
        if (this.thermal) b.velocity.y = Math.min(GLIDE.rise, Math.max(b.velocity.y, 0) + GLIDE.lift * dt);
        this.preVy = b.velocity.y;
    }

    /**
     * Sinking at GLIDE.fall: gravity's share of one physics step is paid in advance. Before every step, not once a
     * frame: paid for a whole long frame at once, a glide sank three times slower on a slow machine.
     */
    _hold(h) {
        const v = this.player.body.velocity, g = -Physics.getWorld().gravity.y * h;
        const fall = this.prog.stat('air', 'glideFall');           // Air Control carries a glide further (data/growth.js)
        if (v.y < -fall + g) v.y = -fall + g;
    }

    /** After the physics step: gravity over a long frame mustn't turn a glide back into a drop. */
    after() {
        const b = this.player.body;
        if (this.gliding && b.velocity.y < -this.prog.stat('air', 'glideFall')) b.velocity.y = -this.prog.stat('air', 'glideFall');
        if (this.thermal) b.velocity.y = Math.max(b.velocity.y, this.preVy);    // in the heat, gravity doesn't win
    }
}
