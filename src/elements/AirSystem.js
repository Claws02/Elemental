// ============================================================
// AIR — the Conduit's own breath (docs/CONTEXT_CONTROLS.md, "Air")
// ============================================================
//
// Earth needs stone, Fire needs coals or flame, Water needs a basin. Air
// needs nothing: it comes from the hero. Touch the hero, then:
//
//   WIND    drag: a steady cone of wind from the hero toward what the finger
//           points at, ~7 m long, for as long as the finger stays down
//   GUST    flick: one hard blast in the flick's direction
//
// What moving air does:
//   pushes     light things fly, rocks roll (heavy ones barely), a fireball
//              or water orb in flight is deflected
//   fans fire  a young flame (< 2.5 s old) blows out; an established fire
//              flares and spreads DOWNWIND. Blowing on a fire too late
//              drives it across the wall. That is on purpose.
//   breaks     a gust finishes off timber that is nearly broken; it barely
//              marks sound timber (weakened after the phone test: three
//              gusts used to bring the whole barricade down)
//
// Air carries nothing. It only blows.
//
// Everything moving air causes is the player's (§12).
// ============================================================

import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Particles } from '../art/Particles.js';
import { ElementFx } from '../art/ElementFx.js';
import { AIR } from '../data/elements.js';
import { Ground } from '../world/Ground.js';
import { SWIM } from '../world/WaterBodies.js';

// Tuning lives in src/data/elements.js (data, not code).
export { AIR };

const _ray = new THREE.Raycaster();
const _v2 = new THREE.Vector2();

export class AirSystem {
    constructor({ scene, camera, interactables, channel, hero, fire, solids, prog = null }) {
        this.prog = prog;
        Object.assign(this, { scene, camera, interactables, channel, hero, fire, solids });
        this.wind = null;          // { dir: Vector3, aim: Vector3 } while blowing
        this.time = 0;
        this.gusts = 0;
        this.streaks = Particles.current.pool(220, 'streak');      // thin lines stretched along the wind (art/Particles.js)
        this.leaves = Particles.current.pool(60, 'chip');          // what a gust picks up off the ground
        this.motes = Particles.current.pool(60, 'mote');           // specks carried in it
    }

    /** A number that grows with Air's Power or Control (data/growth.js), or the base tuning without a hero's progress. */
    _s(key) { return this.prog ? this.prog.stat('air', key) : AIR[key]; }

    /** The hero's chest: where Air comes from. */
    origin(out = new THREE.Vector3()) { const p = this.hero.position; return out.set(p.x, p.y + 1.3, p.z); }

    /** The hero's middle on screen, px. */
    center() {
        const p = this.hero.position, q = new THREE.Vector3(p.x, p.y + 0.95, p.z).project(this.camera);
        return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight };
    }

    /** Is the screen point (x, y) on the hero (generously)? */
    onHero(x, y) {
        const p = this.hero.position;
        const a = new THREE.Vector3(p.x, p.y + 0.1, p.z).project(this.camera);
        const b = new THREE.Vector3(p.x, p.y + 1.8, p.z).project(this.camera);
        if (a.z > 1 || b.z > 1) return false;
        const ax = (a.x + 1) / 2 * innerWidth, ay = (1 - a.y) / 2 * innerHeight;
        const bx = (b.x + 1) / 2 * innerWidth, by = (1 - b.y) / 2 * innerHeight;
        const cx = (ax + bx) / 2, cy = (ay + by) / 2;
        const r = Math.max(AIR.touchPx, Math.abs(ay - by) * 0.6);
        return Math.hypot(x - cx, (y - cy) * 0.8) < r;
    }

    // ---- wind -------------------------------------------------------------

    /** Point the wind at what is under the finger (or along the view, at the sky). */
    aim(x, y) {
        const dir = this._dirTo(x, y);
        if (!this.wind) { this.wind = { dir: dir.clone(), aim: new THREE.Vector3() }; EventBus.emit(EV.WIND, { kind: 'wind', cause: 'player' }); }
        this.wind.dir.lerp(dir, 0.5).normalize();
        this.wind.aim.copy(this.origin()).addScaledVector(this.wind.dir, 3);
    }

    // From the hero's chest toward what is under screen point (x, y).
    _dirTo(x, y) {
        _v2.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
        _ray.setFromCamera(_v2, this.camera);
        const meshes = this.solids.concat(this.interactables.things.map(t => t.mesh));
        const hit = _ray.intersectObjects(meshes, true)[0];
        const g = Ground.raycast(_ray.ray);
        let p = hit ? hit.point : g;
        if (hit && g && _ray.ray.origin.distanceTo(g) < hit.distance) p = g;
        const o = this.origin();
        const dir = p ? p.clone().sub(o) : _ray.ray.direction.clone();
        const flat = Math.max(0.001, Math.hypot(dir.x, dir.z));
        dir.set(dir.x / flat, Math.max(-0.35, Math.min(0.5, dir.y / flat)), dir.z / flat).normalize();
        return dir;
    }

    stop() { this.wind = null; }

    /** A gust along `dir` (world). */
    gust(dir) {
        const d = dir.clone();
        d.y = Math.max(-0.2, Math.min(0.35, d.y));
        d.normalize();
        this.gusts++;
        this._blow(d, this._s('gustLen'), this._s('gustAngle'), 0, true);
        const o = this.origin();
        ElementFx.current?.ribbons.show(o, d, this._s('gustLen'), this._s('gustAngle'));
        ElementFx.current?.shock.fire(o, d, this._s('gustLen'), this._s('gustAngle'));
        for (let i = 0; i < 60; i++) this._streak(o, d, 14, 0.5);
        this._litter(o, d, this._s('gustLen'));
        EventBus.emit(EV.WIND, { kind: 'gust', cause: 'player', dir: d });
    }

    /**
     * A gust from a flick. It goes toward what is under the finger where it
     * lifted: on a phone a flick at a wall 5 m ahead is mostly sideways on
     * screen (depth is squashed), so screen direction alone aims badly. A
     * flick that ends on the hero falls back to screen direction.
     */
    gustFromFlick(vx, vy, x, y) {
        if (x !== undefined && !this.onHero(x, y)) { this.gust(this._dirTo(x, y)); return; }
        const fwd = new THREE.Vector3();
        this.camera.getWorldDirection(fwd);
        fwd.y = 0; fwd.normalize();
        const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
        const len = Math.hypot(vx, vy) || 1;
        const dir = right.multiplyScalar(vx / len).addScaledVector(fwd, -vy / len);
        dir.y = 0.08;
        this.gust(dir);
    }

    // Everything in the cone from the hero along `dir`. Steady wind: `dt`
    // seconds of it; a gust: dt = 0 and `gust` true.
    _blow(dir, len, angle, dt, gust) {
        const o = this.origin();
        const tan = Math.tan(angle), weak = this.hero.swimming ? SWIM.weak : 1;
        const _q = new THREE.Vector3();
        const inCone = q => {
            const v = _q.set(q.x, q.y, q.z).sub(o);       // q may be a three or a cannon vector
            const along = v.dot(dir);
            if (along <= 0 || along > len) return 0;
            const across = v.addScaledVector(dir, -along).length();
            const wide = along * tan + 0.6;
            // A gust carries its strength further than a steady wind.
            const fall = gust ? 1 - 0.6 * along / len : 1 - along / len;
            return across < wide ? fall * (1 - 0.5 * across / wide) * weak : 0;
        };
        // Fire: blown out if young, fanned if established.
        for (const t of this.interactables.things) {
            if (!this.fire.isBurning(t)) continue;
            const k = inCone(t.pos());
            if (k > 0) this.fire.wind(t, gust ? 1 : dt, dir, 'player');
        }
        // A gust finishes off timber that is nearly broken.
        if (gust) {
            for (const t of this.interactables.things) {
                const piece = t.entry?.data.piece, owner = t.entry?.data.owner;
                if (!piece || piece.broken) continue;
                const k = inCone(t.pos());
                if (k > 0) owner.wear(piece, AIR.gustWear * k, 'player', dir.clone().multiplyScalar(6));
            }
        }
        // Push everything loose. Heavier moves less.
        for (const e of Physics.all()) {
            const b = e.body;
            if (b.type !== CANNON.Body.DYNAMIC || e.tier === TIER.PLAYER || this.channel.held?.entry === e) continue;
            const k = inCone(b.position);
            if (k <= 0) continue;
            // A stone in flight at you, met by a sure gust: it goes back the way it came.
            if (gust && e.data.stonebound && this.prog?.level('air', 'control') >= AIR.deflect && b.velocity.length() > 5) {
                const s = b.velocity.length();
                b.velocity.set(dir.x * s, Math.max(2, b.velocity.y), dir.z * s);
                e.data.thrownBy = 'player'; e.data.thrownAt = performance.now(); e.data.stonebound = false; e.data.turned = true;
                continue;
            }
            const m = k / (1 + b.mass / 4);
            const dv = gust ? this._s('gustPush') * m : this._s('windPush') * m * dt;
            b.wakeUp();
            b.velocity.x += dir.x * dv; b.velocity.y += (dir.y + 0.25) * dv; b.velocity.z += dir.z * dv;
            e.data.creature?.react('wind', dv, 'player');
            if (dv > 0.02) { e.data.thrownBy = 'player'; e.data.thrownAt = performance.now(); }
        }
    }

    // What the ground gives up to a gust: leaves on grass, grit everywhere.
    _litter(o, d, len) {
        for (let i = 0; i < 18; i++) {
            const k = 1 + Math.random() * len * 0.8, side = (Math.random() - 0.5) * k * 0.9, x = o.x + d.x * k - d.z * side, z = o.z + d.z * k + d.x * side, y = Ground.height(x, z) + 0.1;
            if (Math.abs(y - o.y) > 3) continue;
            this.leaves.spawn({ x, y, z, vx: d.x * (4 + Math.random() * 5), vy: 1.5 + Math.random() * 3, vz: d.z * (4 + Math.random() * 5), g: -3, max: 0.9 + Math.random() * 0.8, s0: 0.13, s1: 0.1,
                c0: [0x8aa84a, 0xb89a4a, 0x9a8264][i % 3], c1: 0x6a5a3a });
        }
    }

    _streak(o, dir, speed, spread) {
        const j = () => (Math.random() - 0.5) * spread;
        const v = dir.clone().multiplyScalar(speed * (0.7 + Math.random() * 0.5));
        this.streaks.spawn({
            x: o.x + j() * 0.5, y: o.y + j() * 0.5, z: o.z + j() * 0.5,
            vx: v.x + j() * speed * 0.35, vy: v.y + j() * speed * 0.2, vz: v.z + j() * speed * 0.35,
            max: 0.35 + Math.random() * 0.3, s0: 0.3, s1: 0.12,
        });
        if (Math.random() < 0.15) this.motes.spawn({ x: o.x + j(), y: o.y + j() * 0.5, z: o.z + j(), vx: v.x * 0.6, vy: v.y * 0.6 + 0.3, vz: v.z * 0.6, max: 0.9 + Math.random() * 0.6, s0: 0.06, s1: 0.03 });
    }

    update(dt) {
        this.time += dt;
        if (this.wind) {
            this._blow(this.wind.dir, this._s('windLen'), this._s('windAngle'), dt, false);
            const o = this.origin();
            for (let i = 0; i < 90 * dt; i++) this._streak(o, this.wind.dir, 9, 0.6);
            ElementFx.current?.ribbons.show(o, this.wind.dir, this._s('windLen'), this._s('windAngle'), 0.1);
        }
    }

    stats() { return { blowing: !!this.wind, gusts: this.gusts, streaks: this.streaks.alive }; }
}
