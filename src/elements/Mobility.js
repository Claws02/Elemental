// ============================================================
// MOBILITY — the four elements as ways of moving (docs/ABILITIES.md)
// ============================================================
//
//   AIR VAULT    jump again in the air: a puff of wind throws the hero up and
//                the cloak catches it, straight into a glide. Once a flight.
//   EARTH SURF   moving, hold a finger on the ground at the hero's feet or
//                behind them: a wedge of stone rises under them and carries
//                them at MOVE.surf.speed until the finger lifts.
//   TIDE-SLIDE   moving through water or mud, or beside it, with a stream in
//                hand: the hero rides the water's skin instead of wading or
//                swimming, and leaves a trail of foam (ice, with Air).
//   FLAME DASH   with Fire the element in hand, a quick flick that starts at
//                the hero's feet: fire bursts behind and throws them forward.
//   EARTH VAULT  jump off a column while it is still rising: it launches you.
//   TECTONIC SLAM  in the air, hold a finger on the ground: the hero drives
//                down into it. Everything round them is thrown and cracked.
//
// Each is learned (data/growth.js ABILITIES), costs nothing but its gesture,
// and says what it did on the bus (EV.MOBILITY): the sound, the dust and the
// shake are someone else's business.
// ============================================================

import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { Kit, at } from '../engine/Kit.js';
import { WORLD, ELEMENT } from '../art/Palette.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Particles } from '../art/Particles.js';
import * as Lights from '../engine/Lights.js';
import { Ground } from '../world/Ground.js';
import { ripple } from '../world/WaterBodies.js';
import { MOVE } from '../data/elements.js';

const _d = new THREE.Vector3();

export class Mobility {
    constructor({ scene, player, prog, glide, works, water, fire, fx, creatures, vitals }) {
        Object.assign(this, { scene, player, prog, glide, works, water, fire, fx, creatures, vitals });
        player.mobility = this;
        this.vaulted = false;
        this.surfing = false;
        this.sliding = false;
        this.dashT = 0; this.dashWait = 0; this.dashDir = new THREE.Vector3();
        this.slamming = null;          // { t } on the way down
        this.count = { vault: 0, surf: 0, slide: 0, dash: 0, slam: 0, launch: 0 };
        const P = Particles.current;
        this.dust = P?.pool(70, 'dust'); this.chips = P?.pool(50, 'chip'); this.foam = P?.pool(80, 'mist'); this.air = P?.pool(40, 'streak'); this.motes = P?.pool(40, 'mote');
        this.wedge = _wedge();
        this.wedge.visible = false;
        scene.add(this.wedge);
        this.rise = 0;
    }

    /** Feet this far above whatever is below. */
    get height() { return Ground.above(this.player.body.position) - this.player.radius; }
    _tell(kind, on = true, extra = {}) { const p = this.player.position; EventBus.emit(EV.MOBILITY, { kind, on, x: p.x, y: p.y, z: p.z, ...extra }); }

    // ---- the jump, asked for in the air (PlayerController.jump) ------------------------------------

    /** Take a jump if it is a vault or a launch. False: an ordinary jump. */
    jump() {
        const P = this.player, b = P.body;
        if (P.climb || P.swimming || this.slamming) return false;
        // Off a rising column: Earth throws you.
        const c = this.prog.can('raise') && P.sinceGround < 0.25 && this.works.columns.find(c => c.state === 'rising' && c.body.velocity.y > 0.5 && Math.abs(c.body.position.x - b.position.x) < 1 && Math.abs(c.body.position.z - b.position.z) < 1);
        if (c) {
            b.velocity.y = MOVE.launch;
            P.sinceGround = 1; P.anim.jump?.();
            this.count.launch++;
            this._tell('launch');
            return true;
        }
        if (this.vaulted || P.sinceGround < MOVE.vault.after || !this.prog.can('vault') || this.height < MOVE.vault.height) return false;
        this.vaulted = true;
        b.velocity.y = MOVE.vault.up;
        this.glide.want = true;
        P.anim.jump?.();
        this.count.vault++;
        for (let i = 0; i < 22; i++) {
            const a = i / 22 * 6.283, p = P.position;
            this.air?.spawn({ x: p.x + Math.cos(a) * 0.4, y: p.y + 0.1, z: p.z + Math.sin(a) * 0.4, vx: Math.cos(a) * 4, vy: -1.5, vz: Math.sin(a) * 4, max: 0.4, s0: 0.35, s1: 0.1, c0: ELEMENT.air.rune, c1: 0x9fe0c0 });
            if (i % 2) this.motes?.spawn({ x: p.x, y: p.y + 0.4, z: p.z, vx: Math.cos(a) * 2, vy: 1 + Math.random(), vz: Math.sin(a) * 2, max: 0.9, s0: 0.1, s1: 0.03 });
        }
        this._tell('vault');
        return true;
    }

    // ---- surf ----------------------------------------------------------------------------------------

    /** Is a ground touch at `g` a place to surf from: at the feet or behind, on the move, on dry land. */
    canSurf(g) {
        const P = this.player;
        if (!this.prog.can('surf') || !P.grounded || P.water || P.speed < MOVE.surf.min) return false;
        const p = P.position, dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), v = P.body.velocity;
        return d < MOVE.surf.under || (d < MOVE.surf.behind && (dx * v.x + dz * v.z) / (d * P.speed) < 0.1);
    }
    surf() { this.surfing = true; this.rise = 0; this.count.surf++; this._tell('surf'); }
    stopSurf() {
        if (!this.surfing) return;
        this.surfing = false;
        const p = this.wedge.position;
        for (let i = 0; i < 14; i++) this.chips?.spawn({ x: p.x, y: p.y + 0.2, z: p.z, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 5, max: 0.7, s0: 0.2, s1: 0.12 });
        this.wedge.visible = false;
        this._tell('surf', false);
    }

    // ---- dash ----------------------------------------------------------------------------------------

    /** Fire behind, hero forward: on the way they're going, or standing, away from the blast (`away`). False if it can't be done now. */
    dash(away = null) {
        const P = this.player;
        if (!this.prog.can('dash') || this.dashWait > 0 || P.climb || P.swimming || this.slamming) return false;
        const v = P.body.velocity;
        if (P.speed > 0.8) this.dashDir.set(v.x, 0, v.z).normalize(); else if (away) this.dashDir.copy(away).negate(); else this.dashDir.set(Math.sin(P.facing), 0, Math.cos(P.facing));
        this.dashT = MOVE.dash.time; this.dashWait = MOVE.dash.wait;
        this.count.dash++;
        const p = P.position, D = this.dashDir;
        for (let i = 0; i < 34; i++) this.fx?.flame?.spawn({ x: p.x - D.x * 0.3, y: p.y + 0.4 + Math.random() * 0.9, z: p.z - D.z * 0.3, vx: -D.x * (4 + Math.random() * 7) + (Math.random() - 0.5) * 3, vy: Math.random() * 1.6, vz: -D.z * (4 + Math.random() * 7) + (Math.random() - 0.5) * 3, max: 0.35 + Math.random() * 0.25, s0: 0.5, s1: 0.1 });
        Lights.flash({ x: p.x - D.x, y: p.y + 0.8, z: p.z - D.z }, 0xff7a30, 40, 10, 0.45);
        this._tell('dash', true, { dx: D.x, dz: D.z });
        return true;
    }

    // Dry stuff in the way of it: hay, brush, a crate. Never a house, never a barrel: a dash is quick, not a torch.
    _singe() {
        const p = this.player.position;
        for (const f of this.fire.flammables.values()) {
            if (f.burning || f.burned || f.thing.entry?.data.piece || f.thing.material === 'barrel') continue;
            const q = f.thing.pos();
            if (Math.hypot(q.x - p.x, q.z - p.z) < MOVE.dash.singe && Math.abs(q.y - p.y) < 2) this.fire.ignite(f.thing, 'player');
        }
    }

    // ---- slam ----------------------------------------------------------------------------------------

    canSlam() { return this.prog.can('slam') && !this.player.grounded && !this.player.climb && !this.player.swimming && this.height > MOVE.slam.height; }
    /** Down, hard. */
    slam() {
        const b = this.player.body;
        this.slamming = { t: 0, from: b.position.y };
        this.player.gliding = false;
        b.velocity.set(0, 3, 0);
        this._tell('slam', true, { phase: 'dive' });
    }
    _landSlam() {
        const P = this.player, p = P.position, S = MOVE.slam, fall = Math.max(0, this.slamming.from - P.body.position.y);
        const k = Math.min(1.5, 0.8 + fall * 0.08) * (0.8 + 0.4 * this.prog.power('earth'));
        this.slamming = null;
        // The ground gives way to them: no harm done. Stopped here, a hand above it: at 60 frames a second the feet touch
        // a frame later, and that would be a fall at the slam's own speed (it took 92 of 100, one slam in four).
        P.body.velocity.y = 0; if (this.vitals) this.vitals._vy = 0;
        this.count.slam++;
        let hits = 0;
        for (const e of Physics.all()) {
            const b = e.body;
            if (b.type !== CANNON.Body.DYNAMIC || e.tier === TIER.PLAYER) continue;
            const dx = b.position.x - p.x, dz = b.position.z - p.z, d = Math.hypot(dx, dz);
            if (d > S.radius || Math.abs(b.position.y - p.y) > 3) continue;
            const f = (1 - 0.7 * d / S.radius) * k, m = 1 / (1 + b.mass / 90);
            b.wakeUp();
            b.velocity.x += dx / (d || 1) * S.push * f * m; b.velocity.y += S.push * 0.6 * f * m; b.velocity.z += dz / (d || 1) * S.push * f * m;
            const c = e.data.creature;
            if (c) { c.react('impact', S.hit * f, 'player'); c.daze?.(S.daze); hits++; }
        }
        // Barriers crack: anything built of pieces, whoever owns it.
        for (const f of [...this.fire.flammables.values()]) this._crack(f.thing, p, k);
        this._tell('slam', false, { phase: 'land', k, hits, radius: S.radius });
    }
    _crack(t, p, k) {
        const piece = t.entry?.data.piece, owner = t.entry?.data.owner;
        if (!piece || piece.broken || !owner?.wear) return;
        const q = t.pos(), d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < MOVE.slam.radius * 0.8 && q.y - p.y < 3) owner.wear(piece, MOVE.slam.wear * (1 - d / MOVE.slam.radius) * k, 'player', _d.set(q.x - p.x, 1.5, q.z - p.z).normalize().multiplyScalar(6).clone());
    }

    // ---- per frame -------------------------------------------------------------------------------------

    /** Before the hero moves: which way of moving is on, and how fast it goes. */
    update(dt, moving) {
        const P = this.player, b = P.body, p = P.position;
        if (P.grounded) this.vaulted = false;
        this.dashWait = Math.max(0, this.dashWait - dt);
        let pace = 1, stance = null;

        if (this.surfing) {
            this.rise = Math.min(1, this.rise + dt * 6);
            if (!moving || P.water || P.climb || (!P.grounded && this.height > 1.2) || this.prog.live('earth') === 'locked') this.stopSurf();
            else {
                pace = MOVE.surf.speed; stance = 'surf';
                const a = Math.atan2(b.velocity.x, b.velocity.z), gx = p.x, gz = p.z, y = Ground.height(gx, gz);
                this.wedge.visible = true;
                this.wedge.position.set(gx, Math.max(y, p.y) - 0.34 * (1 - this.rise) - 0.3, gz);
                this.wedge.rotation.set(-0.06 + Math.sin(P.anim.clock * 14) * 0.02, a, Math.sin(P.anim.clock * 9) * 0.03);
                const s = Math.sin(a), c = Math.cos(a);
                for (let i = 0; i < 26 * dt + Math.random(); i++) {
                    const w = (Math.random() - 0.5) * 1.3;
                    this.dust?.spawn({ x: gx - s * 0.9 + c * w, y: y + 0.2, z: gz - c * 0.9 - s * w, vx: -s * 1.5 + c * w * 2, vy: 0.8 + Math.random(), vz: -c * 1.5 - s * w * 2, max: 1 + Math.random() * 0.5, s0: 0.5, s1: 1.7 });
                    if (Math.random() < 0.3) this.chips?.spawn({ x: gx - s * 0.7 + c * w, y: y + 0.2, z: gz - c * 0.7 - s * w, vx: -s * 2 + c * w * 3, vy: 2.5 + Math.random() * 2, vz: -c * 2 - s * w * 3, max: 0.6, s0: 0.15, s1: 0.1 });
                }
            }
        }

        // The slide: a stream in hand, on the move, water or mud under or beside.
        const S = MOVE.slide, st = this.water.stream;
        const wet = st && moving && this.prog.can('slide') && !P.climb && (P.water || P.mired > 0 || this.sliding || this._shore(p) < S.near);
        if (wet && (P.water || P.mired > 0 || P.speed > 1)) {
            if (!this.sliding) { this.sliding = true; this.dryT = 0; this.count.slide++; this._tell('slide'); }
            this.dryT = P.water || P.mired > 0 || this._over ? 0 : this.dryT + dt;
            if (this.dryT > S.dry) this._stopSlide();
            else {
                pace = S.speed; stance = 'slide';
                this._ride(dt, st);
            }
        } else if (this.sliding) this._stopSlide();

        if (this.dashT > 0) {
            this.dashT -= dt;
            stance = 'dash';
            this._singe();
            this.fx?.trail?.({ x: p.x, y: p.y + 0.7, z: p.z }, dt);
            this.fx?.smoke?.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: 0, vy: 0.4, vz: 0, max: 0.9, s0: 0.3, s1: 0.9, white: false });
        }
        if (this.slamming) {
            stance = 'slam';
            this.slamming.t += dt;
            const wind = this.slamming.t < MOVE.slam.windup;
            b.velocity.x *= 0.8; b.velocity.z *= 0.8;
            if (!wind) b.velocity.y = -MOVE.slam.speed;
            if (!wind && (P.grounded || this.height < 0.12)) this._landSlam();
            else if (P.swimming || P.water) this.slamming = null;                    // into water: only a splash
        }
        if (P.gliding && !stance) stance = 'glide';
        P.pace = pace; P.stance = stance;
        P.push = this.dashT > 0 ? { x: this.dashDir.x * MOVE.dash.speed, z: this.dashDir.z * MOVE.dash.speed } : null;
        P.held = !!this.slamming;                                 // the stick has no say on the way down
        this.wedge.visible = this.surfing;
    }

    // How far the hero is from the nearest open water.
    _shore(p) {
        let best = Infinity;
        for (const s of this.water.sources) if (s.surfaceFor) best = Math.min(best, s.surfaceFor(p).distanceTo(p));
        return best;
    }

    // On the water's skin: held up on it, the stream drawn from wherever the hero is now, foam behind.
    _ride(dt, st) {
        const P = this.player, b = P.body, p = P.position, pool = Ground.water(p.x, p.z);
        this._over = !!pool;
        if (pool && b.position.y < pool.level + P.radius + 0.3) {
            const want = Math.max(-2, Math.min(4, (pool.level + P.radius + 0.02 - b.position.y) * 9));
            b.velocity.y = want - Physics.getWorld().gravity.y * Math.min(dt, 0.1);
            if (st.source.surfaceFor && st.source.contains?.(p)) st.source.surface.set(p.x - b.velocity.x * 0.12, pool.level, p.z - b.velocity.z * 0.12);
            this._rip = (this._rip || 0) - dt;
            if (this._rip <= 0) { this._rip = 0.16; ripple(p.x, p.z, 1); }
        }
        const v = Math.max(0.1, P.speed), s = b.velocity.x / v, c = b.velocity.z / v;
        for (let i = 0; i < 34 * dt + Math.random(); i++) {
            const w = Math.random() < 0.5 ? -1 : 1;
            this.foam?.spawn({ x: p.x - s * 0.5, y: p.y + 0.1, z: p.z - c * 0.5, vx: c * w * 2.4 - s, vy: 1 + Math.random() * 1.6, vz: -s * w * 2.4 - c, max: 0.7 + Math.random() * 0.5, s0: 0.35, s1: 1.0, c0: 0xf2fcff });
            this.water.drops?.spawn({ x: p.x - s * 0.4, y: p.y + 0.1, z: p.z - c * 0.4, vx: c * w * 3 - s * 2, vy: 2 + Math.random() * 2, vz: -s * w * 3 - c * 2, max: 0.6, s0: 0.18, s1: 0.07 });
        }
    }
    /** Riding the water now: WaterBodies leaves the hero on top of it. */
    get afloat() { return this.sliding; }
    _stopSlide() { this.sliding = false; this._over = false; this._tell('slide', false); }

    dispose() { this.scene.remove(this.wedge); }
}

// The surfer's stone: a wedge torn out of the ground, high at the back.
function _wedge() {
    const k = new Kit();
    k.box('body', 1.15, 0.34, 1.7, at(0, 0.12, 0, 0.1, 0, 0), WORLD.rock[1], { ch: 0.09, top: WORLD.stoneTop });
    k.box('body', 0.95, 0.26, 0.6, at(0.02, 0.06, 0.95, -0.35, 0.1, 0), WORLD.rock[0], { ch: 0.08 });
    k.box('body', 0.8, 0.4, 0.35, at(-0.04, 0.1, -0.85, 0.5, -0.1, 0), WORLD.rock[2], { ch: 0.07 });
    for (const s of [-1, 1]) k.box('glow', 0.03, 0.03, 1.2, at(s * 0.52, 0.2, 0, 0.1, 0, 0), ELEMENT.earth.rune);
    return k.build();
}

