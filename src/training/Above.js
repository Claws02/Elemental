// ============================================================
// ABOVE — what comes down on somebody, and what stops it (Training Arena)
// ============================================================
//
// A wall stands up; a falling stone goes over it. So a wall with something
// coming down on whoever is behind it bends over them, and is a roof: the same
// wall, with the same strength, met by the same rules (Clash.js).
//
//   stone   its top half folds over: a slab you could stand on. It cracks, and rubble lies on it
//   fire    its tongues lean over: water boils off in it, ice melts, stones come through glowing
//   wind    it slants up and over: light things are thrown back, heavy ones aside
//
// Water has no wall: its shield is round the whole body, and takes what falls as
// it takes the rest. And anything may be met on its way down: a shot or a whip
// let go while something is falling on you goes up to it first (target()).
// Somebody diving is stopped by a roof of stone, burnt through one of fire and
// thrown off by one of wind; struck hard enough on the way, they fall.
// ============================================================
import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { ABOVE } from '../data/training.js';
import { AIR, DUST } from './Matter.js';

const Y = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const falls = s => s.v.y < -6;

export class Above {
    constructor(moves) { this.m = moves; }

    /** Does the way from a to b go through the roof of wall w? → how far along, 0..1, or -1 */
    through(w, a, b) {
        if (!(w.roof > 0.6)) return -1;
        const top = w.y + w.H;
        if ((a.y - top) * (b.y - top) >= 0) return -1;
        const k = (a.y - top) / (a.y - b.y);
        return this._under(w, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) ? k : -1;
    }
    // Is (x, z) under what the roof of w covers, or would cover?
    _under(w, x, z, more = 0) {
        const back = -((x - w.x) * w.d.x + (z - w.z) * w.d.z);
        return back > -0.4 - more && back < (w.deep || ABOVE.deep) + more && Math.abs((x - w.x) * w.d.z - (z - w.z) * w.d.x) < w.mv.wide / 2 + more;
    }
    _coming(w) {
        for (const s of this.m.shots) if (s.t >= 0 && !s.dead && falls(s) && this.m.enemy(s.by, w.by)) {
            const t = (s.p.y - w.y - w.H) / -s.v.y, q = s.mv.follow?.body.position;
            if (t > 0 && t < ABOVE.sees && this._under(w, q ? q.x : s.p.x + s.v.x * t, q ? q.z : s.p.z + s.v.z * t, (s.blast || 0) * 0.7)) return s.mv;
        }
        for (const d of this.m.dives) if (this.m.enemy(d.by, w.by) && d.by.body.position.y > w.y + w.H && this._under(w, d.by.body.position.x, d.by.body.position.z, d.mv.r * 0.6)) return d.mv;
        return null;
    }
    update(dt) {
        for (const w of this.m.walls) {
            if (w.line) continue;                                          // a drawn step is too thin to lean over anybody
            if (w.t >= w.mv.secs || w.H < 1.5) { this.drop(w); continue; }
            // It reaches as far as whoever raised it has backed away, up to a point.
            const b = w.by.body.position, back = -((b.x - w.x) * w.d.x + (b.z - w.z) * w.d.z) + 1.1;
            if (back > (w.deep || ABOVE.deep) && back < ABOVE.most + 1) { w.deep = Math.min(ABOVE.most, back); if (w.lid) { Physics.remove(w.lid); w.lid = null; } }
            if (!w.bent && w.t > 0.04) {
                const mv = this._coming(w);
                if (!mv) continue;
                w.bent = true; w.roof = 0;
                this.m.tell(w.mv, 'clash', 'bends over whoever is behind it');
                this.m.sound({ earth: 'rise', fire: 'whoosh', air: 'gust' }[w.mv.el], 0.9, w);
                if (w.mv.el === 'earth') this.m.M.shatter({ x: w.x, y: w.y + w.H, z: w.z }, 5, 0.6, 2.5);
            }
            if (!w.bent) continue;
            w.roof = Math.min(1, w.roof + dt / ABOVE.fold);
            if (w.mv.el === 'earth' && w.roof >= 1 && !w.lid) w.lid = this._lid(w);
            this._draw(w, dt);
        }
        this.m.M.roofs = this.m.walls.filter(w => w.lid);
    }
    _lid(w) {
        const body = new CANNON.Body({ mass: 0, material: Physics.material('stone') });
        body.addShape(new CANNON.Box(new CANNON.Vec3(w.mv.wide / 2, 0.16, (w.deep || ABOVE.deep) / 2)));
        body.position.set(w.x - w.d.x * (w.deep || ABOVE.deep) / 2, w.y + w.H + 0.12, w.z - w.d.z * (w.deep || ABOVE.deep) / 2);
        body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.atan2(w.d.x, w.d.z));
        return Physics.add({ body, tier: TIER.STATIC, id: `TrainRoof_${++this.m.casts}`, data: { slab: w } });
    }
    drop(w) { if (w.lid) { Physics.remove(w.lid); w.lid = null; } w.roof = 0; }
    /** On top of a loose thing's fall: is there a roof at (x, z) under height y? → its top, or null (Matter._stones) */
    static floor(roofs, p) { for (const w of roofs) { const top = w.y + w.H + 0.28, back = -((p.x - w.x) * w.d.x + (p.z - w.z) * w.d.z); if (p.y > top - 0.35 && back > -0.2 && back < (w.deep || ABOVE.deep) && Math.abs((p.x - w.x) * w.d.z - (p.z - w.z) * w.d.x) < w.mv.wide / 2) return top; } return null; }

    _draw(w, dt) {
        const M = this.m.M, W = w.mv.wide, el = w.mv.el, k = w.roof * (2 - w.roof), top = w.y + w.H, worn = 1 - Math.max(0, w.hp / w.full);
        if (el === 'earth') {
            const n = 5, yaw = Math.atan2(w.d.x, w.d.z);
            _d.set(-w.d.x * k, 1.02 - k, -w.d.z * k).normalize();
            _q.setFromUnitVectors(Y, _d).multiply(_q2.setFromAxisAngle(Y, yaw));
            for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W, sag = worn * 0.25 * Math.sin(i * 2.6 + w.seed); M.slab(_a.set(w.x + w.d.z * u, top - 0.02 + sag * 0.4, w.z - w.d.x * u), _q, W / n * 1.14, ((w.deep || ABOVE.deep) + 0.2 * Math.sin(i * 4)) * (0.3 + 0.7 * k), 0.42); }
        } else if (el === 'fire') {
            const n = Math.round(W * 2.6);
            for (let i = 0; i < n * 2; i++) { const row = i % 2, u = ((i * 0.5 + 0.25) / n - 0.5) * W, L = (w.deep || ABOVE.deep) * 0.62 * k; M.fire(_a.set(w.x + w.d.z * u - w.d.x * row * L * 0.75, top - 0.35 + row * 0.35, w.z - w.d.x * u - w.d.z * row * L * 0.75), _b.set(-w.d.x * L, 0.75 - row * 0.65 + 0.2 * Math.sin(M.t * 9 + i), -w.d.z * L), 1, 1.1, k * (1 - worn * 0.5), (i * 0.171 + w.seed) % 1); }
        } else for (let i = 0; i < 16; i++) { const v = (M.t * 1.7 + i * 0.37) % 1, u = (((i * 0.618) % 1) - 0.5) * W; M.veil(_a.set(w.x + w.d.z * u - w.d.x * v * (w.deep || ABOVE.deep), top - 0.5 + v * 0.9, w.z - w.d.x * u - w.d.z * v * (w.deep || ABOVE.deep)), _b.set(-w.d.x * 1.5, 0.45, -w.d.z * 1.5), i % 3 ? 0.36 : 0.7, k * Math.sin(v * Math.PI), i % 3 ? AIR : DUST, i * 0.29); }
    }

    // ---- met on the way down --------------------------------------------------------------------------------

    /** What is about to land on `f`: { shot } or { diver }, or null. */
    over(f) {
        let best = null, bt = ABOVE.meets;
        const p = f.at(new THREE.Vector3());
        for (const s of this.m.shots) {
            if (s.t < 0 || s.dead || !falls(s) || !this.m.enemy(s.by, f)) continue;
            const t = (s.p.y - p.y) / -s.v.y;
            if (t > 0.05 && t < bt && Math.hypot(s.p.x + s.v.x * t - p.x, s.p.z + s.v.z * t - p.z) < (s.blast || 0) + s.r + 0.5) { bt = t; best = { shot: s }; }
        }
        if (!best) for (const d of this.m.dives) { const q = d.by.body.position; if (this.m.enemy(d.by, f) && q.y > p.y + 1 && Math.hypot(q.x - p.x, q.z - p.z) < d.mv.r) return { diver: d.by }; }
        return best;
    }
    /** Somebody to aim at, instead of the one who dropped it: where the falling thing will be when a move of `speed` gets there. */
    target(by, speed = 60) {
        const o = this.over(by);
        if (!o) return null;
        if (o.diver) return o.diver;
        const s = o.shot, from = by.at(new THREE.Vector3()), still = { velocity: { x: 0, y: 0, z: 0 }, position: s.p };
        return { falling: s, alive: true, height: 0, radius: s.r, body: still, at: (out = new THREE.Vector3()) => out.copy(s.p).addScaledVector(s.v, Math.max(0, s.p.distanceTo(from) - 0.6) / (speed + s.v.length())) };
    }

    // ---- somebody coming down -----------------------------------------------------------------------------------

    /** Each frame of a dive, from height `was`. → true if a roof ended it */
    dive(d, was) {
        const f = d.by, p = f.body.position;
        for (const w of this.m.walls) {
            if (w.mv.el === 'earth' || d.met === w || !this.m.enemy(f, w.by) || this.through(w, _a.set(p.x, was, p.z), _b.set(p.x, p.y - 0.4, p.z)) < 0) continue;
            d.met = w;
            this.m.tell(d.mv, 'clash', 'met a roof');
            this.m.arena.onBlock?.(w.by, w.mv.name, d.mv);
            if (w.mv.el === 'fire') { this.m.clashes.wear(w, this.m.clashes._of(d.mv), p); this.m.hit(w.by, f, 8, 'fire', { burn: 2, up: 0 }); continue; }
            w.hp -= 12; if (w.hp <= 0) w.t = w.mv.secs;
            f.body.velocity.set(w.d.x * 7, 5, w.d.z * 7); f.shove = { x: w.d.x * 7, z: w.d.z * 7, t: 0.4 }; f.posing = null;
            this.m.M.gust(p, 2.6, 8, w.d, this.m.arena.fighters);
            return true;
        }
        return false;
    }
    /** Somebody has come down on top of an enemy's stone wall, or its roof, folded yet or not: that wall. */
    lid(f) {
        const p = f.body.position, w = this.m.walls.find(w => w.mv.el === 'earth' && !w.line && w.t < w.mv.secs && this.m.enemy(f, w.by) && p.y > w.y + w.H && this._under(w, p.x, p.z, 0.4));
        if (w) { w.bent = true; w.roof = Math.max(w.roof || 0, 0.7); }
        return w || null;
    }
}
