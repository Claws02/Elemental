// ============================================================
// CAMERA RIG — third person, collision-aware, frames the interaction
// ============================================================
//
// Orbits a focus point above the hero's shoulders. Two rules on top of that:
//
//   NO CLIPPING. A ray from the focus to the desired camera position is cast
//   against the solid world; if it hits, the camera comes in to just short of
//   the hit (fast in, slow back out, so it never pumps).
//
//   FRAME THE TARGET. While the player holds something, the focus slides
//   toward it, so the object being manipulated never leaves the screen.
// ============================================================

import { THREE } from '../engine/lib.js';
import { Ground } from '../world/Ground.js';

import { CAMERA } from '../data/feel.js';

const { minDist: MIN_DIST, maxDist: MAX_DIST, pitchMin: PITCH_MIN, pitchMax: PITCH_MAX } = CAMERA;

export class CameraRig {
    constructor(camera) {
        this.cam = camera;
        this.yaw = Math.PI;         // camera sits behind a hero facing +Z… once turned
        this.pitch = 0.38;
        this.dist = 7.5;
        this.curDist = 7.5;
        this.focus = new THREE.Vector3();
        this.solids = [];           // meshes the camera may not pass through
        this.ray = new THREE.Raycaster();
        this.sensitivity = 0.005;
        this.invertY = false;
        this.fov = this.baseFov = camera.fov;
        this.kickV = 0;             // degrees of extra view, springing back (a dash, a gust)
        this.wide = 0;              // held open while something fast goes on (a glide, a jet): Game sets it
        this.shot = null;           // a cinematic move under way: play()
    }

    orbit(dx, dy) {
        this.skip();
        this.yaw -= dx * this.sensitivity;
        this.pitch += (this.invertY ? -dy : dy) * this.sensitivity;
        this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch));
    }

    /** Open the view for a moment, `deg` degrees. */
    kick(deg = 6) { this.kickV = Math.min(14, Math.max(this.kickV, deg)); }

    /**
     * A cinematic move: from one place to another, looking at things, over `secs`; then back to the hero.
     * { from: {x,y,z}, to: {x,y,z}, look: {x,y,z}, lookTo?, secs, hold? }. A touch on the camera ends it early (skip()).
     */
    play(shot) { this.shot = shot ? { hold: 0, ...shot, t: 0 } : null; }
    skip() { if (this.shot && this.shot.t > 0.6) this.shot = null; }

    zoom(f) { this.dist = Math.max(MIN_DIST, Math.min(MAX_DIST, this.dist * f)); }

    /** The yaw the player controller uses to make stick input camera-relative. */
    get moveYaw() { return this.yaw + Math.PI; }

    update(dt, heroPos, frameTarget = null) {
        this.kickV *= Math.exp(-5 * dt);
        const fov = this.baseFov + this.kickV + this.wide;
        this.fov += (fov - this.fov) * (1 - Math.exp(-9 * dt));
        if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
        if (this.shot) { this._play(dt); return; }
        const want = new THREE.Vector3(heroPos.x, heroPos.y + 1.6, heroPos.z);
        if (frameTarget) want.lerp(frameTarget, 0.35);
        this.focus.lerp(want, 1 - Math.exp(-10 * dt));

        const dir = new THREE.Vector3(
            Math.sin(this.yaw) * Math.cos(this.pitch),
            Math.sin(this.pitch),
            Math.cos(this.yaw) * Math.cos(this.pitch));
        let d = this.dist;
        if (this.solids.length) {
            this.ray.set(this.focus, dir);
            this.ray.far = this.dist;
            const hit = this.ray.intersectObjects(this.solids, true)[0];
            if (hit) d = Math.max(1.2, hit.distance - 0.35);
        }
        // In fast, out slow.
        this.curDist += (d - this.curDist) * (d < this.curDist ? 1 - Math.exp(-25 * dt) : 1 - Math.exp(-3 * dt));
        this.cam.position.copy(this.focus).addScaledVector(dir, this.curDist);
        const cp = this.cam.position, w = Ground.water(cp.x, cp.z);
        const gy = Math.max(Ground.height(cp.x, cp.z), w ? w.level : -Infinity) + 0.3;      // never under the ground, or the water
        if (this.cam.position.y < gy) this.cam.position.y = gy;
        this.cam.lookAt(this.focus);
    }

    _play(dt) {
        const s = this.shot;
        s.t += dt;
        const k = Math.min(1, s.t / s.secs), e = k * k * (3 - 2 * k), L = s.lookTo || s.look, c = this.cam.position;
        c.set(s.from.x + (s.to.x - s.from.x) * e, s.from.y + (s.to.y - s.from.y) * e, s.from.z + (s.to.z - s.from.z) * e);
        c.y = Math.max(c.y, Ground.height(c.x, c.z) + 0.5);
        this.cam.lookAt(s.look.x + (L.x - s.look.x) * e, s.look.y + (L.y - s.look.y) * e, s.look.z + (L.z - s.look.z) * e);
        if (s.t >= s.secs + s.hold) { this.shot = null; this.curDist = Math.min(this.curDist, this.dist); }
    }
}
