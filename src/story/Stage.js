// ============================================================
// STAGE — what a story does to the picture (the script's stage directions)
// ============================================================
//
// Story.js runs a script; what it asks of the camera, the sky and the air is
// done here, so every scene's directions behave alike:
//
//   shoot([shot, …])   the camera is the story's: each shot in turn, letterbox
//                      bars up (EV.CINEMATIC). Dragging the view skips the lot.
//                        { from, to, look, lookTo?, secs, hold? }
//                      A point is [x, metres above the ground, z], or an object's id.
//   ash(k)             ash falling round you, 0..1 (golden evening: a few flakes; ember night: thick)
//   horizon(k, secs)   something burning beyond the eastern ridge, brighter or dimmer over `secs`
//   carry('hoop')      a thing on the hero's shoulder (null: set down)
//
// Nothing here changes the world: skip every shot and the story is the same.
// ============================================================

import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import { Kit, at } from '../engine/Kit.js';
import { Ground } from '../world/Ground.js';
import { Particles } from '../art/Particles.js';
import { EventBus, EV } from '../core/EventBus.js';

const ASH = { rate: 46, spread: 16, up: 9 };        // flakes a second at k = 1, in a box this wide and this high round the hero

export class Stage {
    constructor({ cam, hero, world }) {
        Object.assign(this, { cam, hero, world });
        this.shots = [];
        this.now = null;                   // the shot on screen
        this.on = false;
        this.ashK = this.ashWant = 0;
        this.glow = { k: 0, from: 0, to: 0, t: 1, secs: 1 };
        this.flakes = Particles.current?.pool(150, 'chip');
        this.prop = null;
        Renderer.setHorizonFire(0);
    }

    _point(p) {
        if (Array.isArray(p)) return { x: p[0], y: Ground.height(p[0], p[2]) + p[1], z: p[2] };
        const o = this.world.objects.get(p), q = o?.npc?.position || o?.mesh?.position || (p === 'hero' ? this.hero.position : null);
        return q ? { x: q.x, y: q.y + 1.5, z: q.z } : null;
    }

    shoot(list) {
        const shots = [].concat(list || []).filter(s => s && this._point(s.from) && this._point(s.look));
        this.shots.push(...shots);
        if (shots.length) this._next();
    }

    _next() {
        const s = this.cam.shot ? null : this.shots.shift();
        if (!s) return;
        const from = this._point(s.from), look = this._point(s.look);
        this.cam.play({ from, to: this._point(s.to || s.from) || from, look, lookTo: s.lookTo ? this._point(s.lookTo) : null, secs: s.secs || 4, hold: s.hold || 0 });
        this.now = this.cam.shot;
        if (!this.on) { this.on = true; EventBus.emit(EV.CINEMATIC, { on: true }); }
    }

    /** End the shots now (a drag on the view, or a test in a hurry). */
    skip() { this.shots.length = 0; this.cam.shot = null; this._end(); }
    _end() { this.now = null; if (this.on) { this.on = false; EventBus.emit(EV.CINEMATIC, { on: false }); } }

    ash(k) { this.ashWant = Math.max(0, Math.min(1, +k || 0)); }
    horizon(k, secs = 0) { this.glow = { k: this.glow.k, from: this.glow.k, to: +k || 0, t: 0, secs: Math.max(0.01, secs) }; }

    carry(what) {
        this.prop?.parent?.remove(this.prop);
        this.prop = null;
        if (what !== 'hoop') return;
        const k = new Kit(), iron = 0x4a4650;
        k.geo('sheen', new THREE.TorusGeometry(0.42, 0.028, 7, 26), null, iron);
        k.geo('sheen', new THREE.TorusGeometry(0.42, 0.012, 5, 26), at(0, 0, 0.05), 0x7a6a58);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.box('body', 0.03, 0.03, 0.12, at(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.05), iron); }      // the hooks the lanterns hang from
        this.prop = k.build();
        this.prop.position.set(0.05, 0.2, 0);
        this.prop.rotation.set(0.12, 0.25, 0.3);
        this.prop.traverse(o => { o.castShadow = true; });
        this.hero.rig.spine.add(this.prop);
    }

    update(dt) {
        if (this.on) {
            if (this.cam.shot !== this.now) {                              // ended, or skipped by a drag before its time
                if (this.now && this.now.t < this.now.secs) this.shots.length = 0;
                if (this.shots.length) this._next(); else this._end();
            }
        } else if (this.shots.length) this._next();
        const g = this.glow;
        if (g.t < g.secs) {
            g.t = Math.min(g.secs, g.t + dt);
            g.k = g.from + (g.to - g.from) * (g.t / g.secs);
            Renderer.setHorizonFire(g.k);
        }
        this.ashK += (this.ashWant - this.ashK) * Math.min(1, dt * 0.5);
        if (this.ashK > 0.01 && this.flakes) {
            const c = this.cam.cam.position;
            for (let n = ASH.rate * this.ashK * dt + Math.random(); n >= 1; n--) {
                const grey = 0x6a + Math.floor(Math.random() * 0x40), col = grey << 16 | grey << 8 | grey, s = 0.03 + Math.random() * 0.05;
                this.flakes.spawn({ x: c.x + (Math.random() - 0.3) * ASH.spread * 1.4, y: c.y + Math.random() * ASH.up - 2, z: c.z + (Math.random() - 0.5) * ASH.spread * 1.4,
                    vx: -0.9 - Math.random() * 0.8, vy: -0.5, vz: 0.2, g: -0.05, max: 4 + Math.random() * 2, s0: s, s1: s * 0.7, c0: col, c1: col });
            }
        }
    }

    dispose() { this._end(); this.carry(null); Renderer.setHorizonFire(0); }
}
