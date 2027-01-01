// ============================================================
// RIDE — carried by your own element, for as long as you hold on
// ============================================================
//
// Swipe up and keep the thumb down: whatever is in your hands picks you up.
// The left thumb steers, the right one goes up, down, and aside for a burst of
// speed; let go and you drop off. Each is its own way of moving:
//
//   earth  a slab torn out of the ground: heavy, slow to turn, holds its height.
//          Going down it lays a ramp and runs away with you
//   water  a jet under your feet: goes where you lean at once, and soaks whoever
//          stands under it
//   fire   blasts from hands and feet: fastest, sinks unless you push up, burns
//          what is under it, and your breath
//   air    a ball of wind: rolls, and bounces as high as you push
//
// Everyone in the ring rides by the same rules: the hero (Training.js reads the
// thumbs), a bot (Fighters.js) or the other player, whose own phone says where
// they are: here that one is only drawn, and can only hit you.
// ============================================================
import { THREE } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { lens } from '../engine/Post.js';
import { RIDE, RIDES, TEMPO } from '../data/training.js';
import { breathe } from './Tempo.js';
import { palm } from './Flask.js';

const Y = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), _c = new THREE.Vector3(), _at = new THREE.Vector3();
const rnd = k => (Math.random() - 0.5) * 2 * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Where their body is on screen, which a long frame puts a little behind where physics has it: what carries them is drawn there. */
const _drawn = f => { const q = (f.hero ? f.player.rig.root : f.c.model.root).position; return _at.set(q.x, q.y + f.radius, q.z); };

/** The element they used last is air (or, before the first, air is all they have). */
const _airy = f => f.used ? f.used === 'air' : !!f.home && Object.values(f.home).every(e => e === 'air');

export class Rides {
    constructor(moves) { this.m = moves; }
    get list() { return this.m.arena.fighters.filter(f => f.ride); }

    /** Up on it. → the ride: { el, steer: { x, z } (0..1 long), lift: -1..1 }, for whoever is riding to set; or null */
    start(by, el, target) {
        if (!by.alive || by.ride || by.held || (!by.net && (!by.ready || by.winded || by.rootT > 0))) return null;
        const m = this.m, p = by.body.position, R = RIDES[el], src = m.story.near(by, el);
        const mv = { name: R.name, el, kind: 'ride', power: m.power(by, el, src), tale: { name: R.name, el, kind: 'ride', by: by.id, t0: m.M.t } };
        m.tales.push(mv.tale); if (m.tales.length > 40) m.tales.shift();
        m.states.tearOut(by);
        by.charged(el); by.rush = by.shove = null;
        m.story.source(by, mv, src, _a.set(Math.sin(by.facing), 0, Math.cos(by.facing)).clone());
        const r = by.ride = { el, mv, target, t: 0, v: { x: by.body.velocity.x, z: by.body.velocity.z }, vy: R.pop, h: Math.max(R.low, by.height), steer: { x: 0, z: 0 }, lift: 0, boost: 0, far: 0, real: 0, was: null, hit: new Map(), ramp: [], base: new THREE.Vector3(p.x, 0, p.z), roll: 0, step: 0, up: 0 };
        m.splash(el, { x: p.x, y: p.y - by.radius + 0.1, z: p.z }, 1, 0.6, mv);
        m.sound({ fire: 'whoosh', water: 'wave', earth: 'slam', air: 'gust' }[el], 0.8, p);
        if (by.hero) m.g.cam.kick(5); else by.eye?.kick(5);
        m.arena.onRide?.(by, r);
        return r;
    }
    /** A burst of speed, the way they are steering (or at the target). */
    boost(by) {
        const r = by.ride, R = r && RIDES[r.el];
        if (!r || r.boost > 0 || by.breath < RIDE.boost.breath) return false;
        breathe(by, RIDE.boost.breath);
        let { x, z } = r.steer, l = Math.hypot(x, z);
        if (l < 0.3 && !r.target) { x = Math.sin(by.facing); z = Math.cos(by.facing); l = 1; }
        else if (l < 0.3) { const q = r.target.body.position, p = by.body.position; x = q.x - p.x; z = q.z - p.z; l = Math.hypot(x, z) || 1; }
        r.boost = RIDE.boost.secs; r.v.x = x / l * R.speed * RIDE.boost.k; r.v.z = z / l * R.speed * RIDE.boost.k;
        const p = by.body.position;
        this.m.splash(r.el, { x: p.x, y: p.y - 0.4, z: p.z }, 0.8, 0.6, r.mv);
        if (by.hero) this.m.g.cam.kick(8); else by.eye?.kick(8);
        return true;
    }
    /** Off it. `how`: 'let' (by choice: with its ending, if that is open to them) · 'spent' · 'knocked' · 'lost' */
    off(by, how = 'let') {
        const r = by.ride, m = this.m;
        if (!r) return;
        by.ride = null; by.posing = null; by.restT = Math.max(by.restT, RIDE.rest); by.soft = by.used = r.el;
        m.M.hoses.delete(r);
        const p = by.body.position, E = RIDES[r.el].end, y = p.y - by.radius;
        if (r.el === 'earth') { m.M.shatter({ x: p.x, y, z: p.z }, 7, 0.16, 2.5); } else m.splash(r.el, { x: p.x, y, z: p.z }, 0.8, 0.5, r.mv);
        const end = how === 'let' && !by.net && r.t > RIDE.least && r.target?.alive && m.arena.open?.(by, `ride.${r.el}`);
        m.arena.onDismount?.(by, how, r, end);
        if (!end) return;
        by.restT = 0;
        if (E.dive && by.height < 1.6) by.body.velocity.y = 6.5;
        m.cast(by, { ...E, id: `${r.el}.up.ride` }, r.target, { wind: E.wind });
        m.arena.onEnding?.(by, r.el, E);
    }
    clear() { if (this.m.g.glide) this.m.g.glide.barred = false; for (const f of this.m.arena.fighters) { if (f.ride) this.m.M.hoses.delete(f.ride); f.ride = null; f.soft = false; } }

    // ---- how it goes: just before physics ------------------------------------------------------------------

    before(dt) {
        for (const f of this.m.arena.fighters) {
            // Set down by the element: nobody is hurt by the end of a ride.
            if (f.soft) { if (f.body.velocity.y < -9) f.body.velocity.y = -9; if (f.height < 0.2 || f.ride) f.soft = false; }
            // With air in your hands you float down; with anything else you drop. A fall never hurts here: what they do to you does.
            if (f.hero) { const A = this.m.arena; if (!A.field || A.on || f.ride || f.soft) f.vitals._vy = 0; if (this.m.g.glide) this.m.g.glide.barred = !!f.ride || !(A.field || _airy(f)); }
            const r = f.ride;
            if (!r) continue;
            if (!f.alive || f.held) { this.off(f, 'lost'); continue; }
            r.t += dt;
            if (f.net) { if (r.t > RIDE.most) this.off(f, 'lost'); continue; }
            breathe(f, (RIDES[r.el].breath + TEMPO.back) * dt);
            if (f.breath <= 0) { this.off(f, 'spent'); continue; }
            this._go(f, r, dt);
        }
    }
    _go(f, r, dt) {
        const R = RIDES[r.el], b = f.body, p = b.position, feet = f.height, S = r.steer, room = this.m.arena.room?.ride ?? RIDE.leash, c = this.m.arena.centre || { x: 0, z: 0 };
        if (dt <= 0) return;
        // Stopped by something solid: the speed is lost, not saved up.
        if (r.was) { const v = Math.hypot(p.x - r.was.x, p.z - r.was.z) / dt; r.real += (v - r.real) * (1 - Math.exp(-10 * dt)); if (r.t > 0.4 && r.real < Math.hypot(r.v.x, r.v.z) * 0.35) { const k = Math.exp(-8 * dt); r.v.x *= k; r.v.z *= k; } }
        r.was = { x: p.x, z: p.z };
        r.boost = Math.max(0, r.boost - dt);
        const run = r.el === 'earth' && r.lift < -0.15 && feet > R.low + 0.15, top = R.speed * (r.boost > 0 ? RIDE.boost.k : run ? R.run : 1), grip = r.boost > 0 ? 1 : Math.hypot(S.x, S.z) > 0.1 ? R.grip : R.drag;
        const k = 1 - Math.exp(-grip * dt);
        r.v.x += (S.x * top - r.v.x) * k; r.v.z += (S.z * top - r.v.z) * k;
        // The ring's edge leans them back in.
        const ox = p.x - c.x, oz = p.z - c.z, o = Math.hypot(ox, oz), away = (r.v.x * ox + r.v.z * oz) / (o || 1);
        if (o > room && away > 0) { const q = Math.min(1, (o - room) / 3) * away; r.v.x -= ox / o * q; r.v.z -= oz / o * q; }
        if (f.shove) { r.v.x = f.shove.x; r.v.z = f.shove.z; if ((f.shove.t -= dt) <= 0) f.shove = null; }
        // Up and down.
        if (r.el === 'air') {
            r.vy -= R.fall * dt;
            if (feet <= R.low && r.vy <= 0) {
                const up = r.lift > 0.15 ? r.lift * R.top : r.lift < -0.3 ? 0 : R.bob;
                r.vy = Math.sqrt(2 * R.fall * up); r.squash = Math.min(1, up / 2 + 0.2);
                if (up > 1) { this.m.sound('gust', 0.5, p); this.m.M.gust({ x: p.x, y: p.y - f.radius, z: p.z }, 1.8, 5, null, this.m.arena.fighters.filter(q => q !== f)); }
            }
            if (feet < R.low * 0.6) r.vy = Math.max(r.vy, (R.low - feet) * 9);
        } else if (r.el === 'fire') {
            const want = r.lift > 0.15 && feet < R.top ? r.lift * R.climb : r.lift < -0.15 ? r.lift * R.dive : -R.sink;
            r.vy += (want - r.vy) * (1 - Math.exp(-5 * dt));
            if (feet < R.low) r.vy = Math.max(r.vy, (R.low - feet) * 8);
        } else {
            r.h = clamp(r.h + r.lift * R.climb * dt, R.low, R.top);
            const want = r.h + Math.sin(r.t * R.sway[0]) * R.sway[1];
            r.vy = clamp((want - feet) * 7, -R.climb * 1.8, R.climb * 1.8);
        }
        b.wakeUp?.();
        b.velocity.set(r.v.x, r.vy - Physics.getWorld().gravity.y * Math.min(dt, 0.1), r.v.z);
        if (!f.hero && Math.hypot(r.v.x, r.v.z) > 0.5 && r.target) { const q = r.target.body.position; f.c._face(Math.atan2(q.x - p.x, q.z - p.z), 8 * dt); }
    }

    // ---- who it touches, and what it looks like ------------------------------------------------------------

    update(dt) {
        for (const f of this.list) {
            const r = f.ride;
            if (!r) continue;       // run down by somebody this same frame
            f.posing = { t: 0.12, el: r.el, stance: RIDES[r.el].stance };
            r.sp = Math.hypot(f.body.velocity.x, f.body.velocity.z);
            this._touch(f, r, dt);
            if (f.ride) this['_' + r.el](f, r, dt);
        }
    }
    _touch(f, r, dt) {
        const T = RIDES[r.el].touch, p = f.body.position, y = p.y - f.radius;
        for (const [q, t] of r.hit) if ((t - dt) <= 0) r.hit.delete(q); else r.hit.set(q, t - dt);
        if (dt <= 0 || r.t < 0.25) return;
        for (const q of this.m.foes(f)) {
            if (f.ride !== r) return;
            if (r.hit.has(q) || q.held) continue;
            const o = q.body.position, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), under = y - (o.y - q.radius);
            // Under it: the jet, the flames. Against it: the slab, the ball.
            if (d > T.r + q.radius || (T.under ? under < 0.5 || under > T.under : Math.abs(under) > 1.6 || r.sp < T.speed)) continue;
            r.hit.set(q, T.every);
            this.m.hit(f, q, T.dmg * (r.mv.power || 1), r.el, { name: r.mv.name, quiet: !!T.under, push: T.push, up: T.lift, burn: T.burn, dir: _b.set(dx, 0, dz).normalize().clone() });
        }
    }

    _earth(f, r, dt) {
        const M = this.m.M, p = _drawn(f), v = f.body.velocity, y = p.y - f.radius, flat = r.sp > 0.6 ? Math.atan2(v.x, v.z) : f.facing;
        r.yaw = r.yaw === undefined ? flat : r.yaw + Math.atan2(Math.sin(flat - r.yaw), Math.cos(flat - r.yaw)) * (1 - Math.exp(-8 * dt));
        const slope = clamp(-(r.vy || 0) * 0.09, -0.35, 0.4), far = f.height;
        _q.setFromAxisAngle(Y, r.yaw).multiply(_p.setFromAxisAngle(X, slope + Math.sin(r.t * 5) * 0.02));
        const grow = Math.min(1, r.t * 5);
        M.slab(_a.set(p.x, y - 0.26, p.z), _q, 1.5 * grow, 0.28, 2 * grow);
        // Its broken underside, as it came out of the ground.
        for (const [x, z, k, d] of [[0.3, 0.45, 0.42, 0.32], [-0.35, 0.1, 0.46, 0.36], [0.15, -0.5, 0.4, 0.34], [-0.1, -0.15, 0.34, 0.62]]) M.stone(_a.set(x, -0.15 - d, z).applyQuaternion(_q).add(_b.set(p.x, y, p.z)), _p.setFromAxisAngle(Y, r.yaw + x * 9), k * grow);
        // The ramp: plates come up out of the ground to meet it, and go back.
        const down = r.lift < -0.15 || r.t < 0.5;
        r.step += r.sp * dt;
        if (r.step > 0.75 && far > 0.35 && far < 4.5 && down) { r.step = 0; r.ramp.push({ x: p.x, y: y - 0.42, z: p.z, q: _q.clone(), t: 0 }); if (r.ramp.length > 9) r.ramp.shift(); }
        for (const s of r.ramp) {
            s.t += dt;
            const k = Math.min(1, s.t * 9), g = Ground.height(s.x, s.z), sink = Math.max(0, s.t - 0.8) * 5, top = s.y - sink;
            if (top < g - 0.2) { s.gone = true; continue; }
            M.slab(_a.set(s.x, top, s.z), s.q, 1.35 * k, 0.2, 1);
            const h = top - g; if (h > 0.25) M.slab(_a.set(s.x, g - 0.05, s.z), _p.setFromAxisAngle(Y, r.yaw), 0.6 * k, h, 0.5);
        }
        r.ramp = r.ramp.filter(s => !s.gone);
        if (Math.random() < dt * 9) M.chunk({ x: p.x + rnd(0.6), y: y - 0.6, z: p.z + rnd(0.6) }, _b.set(v.x * 0.4, -0.5, v.z * 0.4), 0.05 + Math.random() * 0.08);
        if (far < 1.4 && Math.random() < dt * 26) this.m.puff('earth', { x: p.x + rnd(0.6), y: Ground.height(p.x, p.z) + 0.15, z: p.z + rnd(0.6) }, _b.set(-v.x * 0.3, 0.8, -v.z * 0.3), 1);
    }
    _water(f, r, dt) {
        const m = this.m, M = m.M, p = _drawn(f), v = f.body.velocity, y = p.y - f.radius, g = Math.max(Ground.height(p.x, p.z), Ground.water(p.x, p.z)?.level ?? -99);
        // Its foot runs after them, so the jet bends as they swing.
        const k = 1 - Math.exp(-4.5 * dt); r.base.x += (p.x - r.base.x) * k; r.base.z += (p.z - r.base.z) * k; r.base.y = g;
        const B = r.base, w = Math.min(1, r.t * 4);
        M.tube(r, 1e9, (u, q, out) => out.set(B.x + (p.x - B.x) * u * u, B.y + (y + 0.1 - B.y) * u, B.z + (p.z - B.z) * u * u).add(_b.set(Math.sin(u * 7 - r.t * 15) * 0.09 * (1 - u), 0, Math.cos(u * 6 - r.t * 13) * 0.09 * (1 - u))), u => (0.46 - 0.24 * Math.sin(u * Math.PI) + 0.1 * u) * w);
        M.orb(_a.set(p.x, y + 0.02, p.z), 0.5 * w, null, 0.95, 0.9);
        if ((r.step += dt) > 0.3) { r.step = 0; M.crown({ x: B.x, y: g, z: B.z }, 0.9, 0.55, 0.4); M.pool(B.x, B.z, 0.7, { secs: 5 }); }
        for (let i = 0; i < 46 * dt; i++) { const a = Math.random() * 6.283; m.puff('water', { x: p.x + Math.cos(a) * 0.4, y, z: p.z + Math.sin(a) * 0.4 }, _b.set(Math.cos(a) * 2.4 - v.x * 0.2, 0.6, Math.sin(a) * 2.4 - v.z * 0.2), 0.9); }
        // And some of it round their arms: it is bent, not stood on.
        const h = palm(f.rig, _a); if (h) M.orb(h, 0.1);
    }
    _fire(f, r, dt) {
        const M = this.m.M, p = _drawn(f), v = f.body.velocity, y = p.y - f.radius, hard = 0.75 + Math.max(0, r.lift) * 0.45 + (r.boost > 0 ? 0.6 : 0), L = 0.9 * hard;
        const bx = -v.x * 0.06, bz = -v.z * 0.06;
        for (const i of [0, 1]) {
            const h = palm(f.rig, _a, i) || _a.set(p.x, y + 0.9, p.z);
            M.fire(h, _b.set(bx, -L, bz), 0.42 * hard, 1.3, 1, i * 0.3); M.fire(h, _b.set(bx * 1.3, -L * 1.5, bz * 1.3), 0.55 * hard, 0.9, 0.7, i * 0.3 + 0.5);
            const s = i ? 0.14 : -0.14, F = f.facing;
            _a.set(p.x + Math.cos(F) * s, y + 0.12, p.z - Math.sin(F) * s);
            M.fire(_a, _b.set(bx, -L * 1.25, bz), 0.55 * hard, 1.3, 1, i * 0.4 + 0.1); M.fire(_a, _b.set(bx * 1.6, -L * 2, bz * 1.6), 0.7 * hard, 0.85, 0.65, i * 0.4 + 0.6);
        }
        Lights.hold(r, p, 0xff7a34, 26 * hard, 10);
        if (Math.random() < dt * 30) this.m.puff('fire', { x: p.x + rnd(0.3), y: y - 0.4, z: p.z + rnd(0.3) }, _b.set(-v.x * 0.3, -3, -v.z * 0.3), 0.8);
        if (f.height < 2.2 && (r.step += dt) > 0.28) { r.step = 0; M.burn(p.x, p.z, 0.4, 1.6); }
    }
    _air(f, r, dt) {
        const M = this.m.M, p = _drawn(f), v = f.body.velocity, y = p.y - f.radius, s = 0.7 * Math.min(1, r.t * 5);
        r.roll += r.sp * dt / 0.7;
        r.squash = Math.max(0, (r.squash || 0) - dt * 5);
        const cy = y - 0.42 + r.squash * -0.12, d = r.sp > 0.3 ? _a.set(v.x / r.sp, 0, v.z / r.sp).clone() : _a.set(Math.sin(f.facing), 0, Math.cos(f.facing)).clone();
        // Three hoops of wind wound round a ball, turning the way it rolls, and mist caught up inside.
        for (let i = 0; i < 30; i++) {
            const h = i % 3, a = (i / 30) * 6.283 + r.roll * 1.2 + r.t * (6 + h), c = Math.cos(a), n = Math.sin(a), q = s * (1 + h * 0.05);
            _p.setFromAxisAngle(d, (h - 1) * 1.05 + r.t * 0.7);
            _a.set(d.x * n, c * (1 - r.squash * 0.3), d.z * n).applyQuaternion(_p).multiplyScalar(q).add(_c.set(p.x, cy, p.z));
            M.veil(_a, _b.set(d.x * c, -n, d.z * c).applyQuaternion(_p).multiplyScalar(s * 0.9), 0.52, 1.35, 2, i * 0.31);
        }
        for (let i = 0; i < 4; i++) { const a = i * 1.57 - r.t * 5; M.veil(_a.set(p.x + Math.cos(a) * 0.3 * s, cy - 0.35 * s, p.z + Math.sin(a) * 0.3 * s), _b.set(Math.cos(a) * 0.2, 0.8 * s, Math.sin(a) * 0.2), 0.8 * s, 0.4, 1, i * 0.27); }
        if ((r.step += dt) > 0.12) { r.step = 0; if (f.height < 1.4) { const a = Math.random() * 6.283; this.m.puff('air', { x: p.x + Math.cos(a) * 0.6, y: Ground.height(p.x, p.z) + 0.1, z: p.z + Math.sin(a) * 0.6 }, _b.set(Math.cos(a) * 3, 0.5, Math.sin(a) * 3), 0.8); } }
        M.whirl(p.x, cy - 0.5, p.z, 0.5, 0.7, 0.5, dt, { n: 6, wide: 0.5, lift: 1 });
        lens(_a.set(p.x, cy, p.z), 0.8, 0.03);
    }
}
