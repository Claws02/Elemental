// ============================================================
// MOVES — casting a move from any Fighter at any other (Training Arena)
// ============================================================
//
// cast(by, move, target) reads a row of data/training.js and does it: one
// function per `kind`. Shots fly by their own arithmetic, not as physics
// bodies (a duel can have thirty in the air), but they hit the real world:
// they stop at walls, light hay, break timber and shove whatever is loose.
//
// A move leaves its element in the caster's hands for a few seconds; the next
// hit with another element combines the two (COMBOS), landed or not the first.
// What it all looks like is Spectacle.js, and the game's own particles.
// Every particle comes from pools the game already has: none are claimed here.
// ============================================================
import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { ELEMENT } from '../art/Palette.js';
import { COMBOS, COMBO_REST } from '../data/training.js';
import { Spectacle } from './Spectacle.js';

const G = 16;                         // how fast an arcing shot falls (gentler than the world's 22)
const CAP = 48;                       // shots of one look at once
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const _from = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const rnd = k => (Math.random() - 0.5) * 2 * k;
const LIT = { fire: 0xff7a34, water: 0x4fd6ff, earth: 0xffb347, air: 0xc8f5e0 };

export class Moves {
    /** @param {object} g the game's api · @param {object} arena { fighters, onHit(by, to, amount), onCombo(name, to) } */
    constructor(g, arena) {
        Object.assign(this, { g, arena });
        this.root = new THREE.Group();
        g.scene.add(this.root);
        this.P = { flame: g.fx.flame, ember: g.fx.embers, drop: g.water.drops, mist: g.combos.mist, chip: g.juice.chips, dust: g.juice.dust, streak: g.air.streaks };
        const basic = (color, opacity, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o });
        this.mats = {
            fire: basic(0xffb050, 0.95, { blending: THREE.AdditiveBlending }), water: new THREE.MeshPhongMaterial({ color: 0x4fb6e8, transparent: true, opacity: 0.82, shininess: 120, emissive: 0x0f4a70 }),
            earth: new THREE.MeshLambertMaterial({ color: 0x8a7c68, flatShading: true }), air: basic(0xe4fff2, 0.6), ice: new THREE.MeshPhongMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.85, emissive: 0x3a8ab0, emissiveIntensity: 0.5, flatShading: true }),
        };
        this.soft = Object.fromEntries(Object.entries(LIT).map(([k, c]) => [k, basic(c, 0.3)]));
        const geo = { fire: new THREE.IcosahedronGeometry(1, 1), water: new THREE.SphereGeometry(1, 12, 9), earth: new THREE.DodecahedronGeometry(1, 0), air: new THREE.TorusGeometry(1, 0.2, 5, 14, Math.PI).rotateX(Math.PI / 2), ice: new THREE.ConeGeometry(0.6, 4, 6).rotateX(Math.PI / 2) };
        this.shotMesh = {};
        for (const k in geo) {
            const m = this.shotMesh[k] = new THREE.InstancedMesh(geo[k], this.mats[k], CAP);
            m.frustumCulled = false; m.count = 0; m.renderOrder = 2;
            this.root.add(m);
        }
        this.geo = { disc: new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), ball: new THREE.SphereGeometry(1, 18, 12), slab: new THREE.BoxGeometry(1, 1, 1, 6, 4, 1), beam: new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5) };
        const sp = this.geo.slab.attributes.position;                              // a rough slab, not a crate
        for (let i = 0; i < sp.count; i++) { const n = Math.sin(sp.getX(i) * 31 + sp.getY(i) * 17) * 0.05; sp.setXYZ(i, sp.getX(i), sp.getY(i) + (sp.getY(i) > 0.4 ? n : 0), sp.getZ(i) * (1 + n * 3)); }
        this.geo.slab.computeVertexNormals();
        this.look = new Spectacle(this.root);
        this.shots = []; this.waves = []; this.zones = []; this.walls = []; this.later = []; this.dives = []; this.beams = []; this.guards = [];
        this.casts = 0;
    }

    get materials() { return [...Object.values(this.mats), ...Object.values(this.soft)]; }
    get warm() { return [...this.materials, ...this.look.materials]; }
    enemy(a, b) { return a !== b && a.side !== b.side && b.alive; }
    foes(by) { return this.arena.fighters.filter(f => this.enemy(by, f)); }
    after(t, fn) { this.later.push({ t, fn }); }
    sound(name, k, p) { EventBus.emit(EV.SOUND, { name, k, x: p.x, z: p.z }); }

    /** Do it. `dir`: which way a rush goes, if not at the target. */
    cast(by, mv, target, { dir = null } = {}) {
        this.casts++;
        mv = { ...mv, tag: this.arena.onCast?.(by, mv) || null, chain: by.charged(mv.el) };
        const to = target.at(_a).sub(by.at(_b)).setY(0);
        if (to.lengthSq() < 1e-4) to.set(Math.sin(by.facing), 0, Math.cos(by.facing));
        to.normalize();
        if (mv.kind !== 'rush' || !dir) by.face(to);
        by.act(['pillar', 'wall', 'burst', 'wave', 'zone', 'rain'].includes(mv.kind));
        by.pose(mv.kind, mv.el, mv.kind === 'rush' ? mv.secs : undefined);
        this['_' + mv.kind](by, mv, target, to.clone(), dir);
    }

    // ---- shots ---------------------------------------------------------------------------------------

    _aim(from, target, speed, lead = 1) {
        const p = target.at(new THREE.Vector3()), v = target.body.velocity, t = from.distanceTo(p) / speed;
        p.x += v.x * t * lead; p.z += v.z * t * lead;
        if (target.height > 1) p.y += v.y * t * lead * 0.5;
        return p;
    }
    _bolt(by, mv, target) {
        const n = mv.n || 1, look = mv.ice ? 'ice' : mv.el;
        for (let i = 0; i < n; i++) this.after((mv.every || 0) * i, () => {
            if (!by.alive) return;
            const p = by.hand(new THREE.Vector3()), aim = this._aim(p, target, mv.speed, by.lead ?? 1), d = aim.sub(p), far = d.length();
            const v = d.normalize().multiplyScalar(mv.speed);
            v.applyAxisAngle(Y, (mv.spread || 0) * (i - (n - 1) / 2) * (by.hero ? 1 : 1.2));
            if (mv.arc) v.y += G * far / mv.speed / 2;
            this.shot({ by, mv, look, p, v, g: mv.arc ? G : 0, r: mv.r, life: 2.2 });
            this.sound({ fire: 'whoosh', water: 'splash', earth: 'throw', air: 'gust' }[mv.el], 0.5, p);
        });
    }
    shot(s) {
        if (this.shots.length >= CAP) this.shots.shift();
        this.shots.push(Object.assign(s, { t: 0, hit: new Set(), spin: Math.random() * 6 }));
        return s;
    }
    /** An enemy's shot that will reach `me` within the next moment, or null. */
    incoming(me) {
        const p = me.at(_a);
        for (const s of this.shots) {
            if (!this.enemy(s.by, me)) continue;
            _b.copy(p).sub(s.p);
            const v2 = s.v.lengthSq(), t = _b.dot(s.v) / v2;
            if (t > 0 && t < 0.7 && _b.addScaledVector(s.v, -t).length() < 1.6) return s;
        }
        return null;
    }
    _shots(dt) {
        const skip = e => !e || e.tier === TIER.PLAYER || !!e.data?.creature || e.tier === TIER.DEBRIS;
        for (const s of this.shots.slice()) {
            s.t += dt;
            const from = _from.copy(s.p), L = s.v.length() * dt;
            s.v.y -= s.g * dt;
            s.p.addScaledVector(s.v, dt);
            this._trail(s, dt);
            let gone = s.t > s.life;
            // Walls and guards somebody put up, before the people behind them.
            const w = this.walls.find(w => this.enemy(s.by, w.by) && this._crosses(w, from, s.p));
            if (w) { if (w.mv.turns) this._turn(s, w.by); else { this._land(s, s.p, null); gone = true; } }
            if (!gone) for (const f of this.foes(s.by)) {
                if (s.hit.has(f)) continue;
                const c = f.at(_b), u = L > 0 ? Math.max(0, Math.min(1, c.clone().sub(from).dot(s.v) / (s.v.length() * L))) : 0;
                const near = c.distanceTo(from.clone().addScaledVector(s.v, u * dt)), foot = Math.max(0.45, f.radius);
                if (near > foot + s.r + 0.1) continue;
                if (f.guard?.turns) { this._turn(s, f); break; }
                s.hit.add(f);
                this._land(s, c.clone(), f);
                if (!s.mv.pierce) { gone = true; break; }
            }
            if (!gone && L > 0) {
                const hit = Physics.rayFirst(from, { x: s.p.x, y: s.p.y, z: s.p.z }, skip);
                if (hit) {
                    this._touch(hit.entry, s.mv.el, s.mv.dmg || 6, s.by, s.v);
                    this._land(s, new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z), null); gone = true;
                } else if (s.p.y < Ground.height(s.p.x, s.p.z) + s.r * 0.4) { this._land(s, s.p, null); gone = true; }
            }
            if (gone) this.shots.splice(this.shots.indexOf(s), 1);
        }
        // Draw them.
        for (const k in this.shotMesh) this.shotMesh[k].count = 0;
        for (const s of this.shots) {
            const m = this.shotMesh[s.look];
            _q.setFromUnitVectors(Z, _b.copy(s.v).normalize());
            if (s.look === 'earth') _q.setFromAxisAngle(_b.set(1, 0.4, 0.2).normalize(), s.spin + s.t * 9);
            m.setMatrixAt(m.count++, _m.compose(s.p, _q, _s.setScalar(s.r * (s.look === 'fire' ? 1.15 + Math.sin(s.t * 50) * 0.15 : 1.1))));
        }
        for (const k in this.shotMesh) this.shotMesh[k].instanceMatrix.needsUpdate = true;
    }
    // Sent back at whoever threw it.
    _turn(s, f) {
        const v = s.v.length(), back = s.by;
        s.by = f; s.t = 0; s.g = 0; s.hit.clear(); s.seen = null;
        s.v.copy(back.at(_b)).sub(s.p).setLength(v * 1.1);
        this.g.juice.flare(s.p, 'air', 1.4);
        this.sound('gust', 1, s.p);
        this.arena.onTurn?.(f);
    }
    _trail(s, dt) {
        const p = s.p, el = s.look;
        this.look.trail(s, p, s.r * (el === 'air' ? 0.9 : 1.15), el, 0.14 + s.r * 0.35);
        if (el === 'fire') { this.g.fx.trail(p, dt * (0.6 + s.r)); Lights.hold(s, p, 0xff7a34, 14 + s.r * 14, 8); }
        else if (Math.random() < dt * (30 + s.r * 40)) {
            const o = { x: p.x + rnd(s.r * 0.6), y: p.y + rnd(s.r * 0.6), z: p.z + rnd(s.r * 0.6), vx: s.v.x * 0.1 + rnd(0.6), vy: rnd(0.6), vz: s.v.z * 0.1 + rnd(0.6) };
            if (el === 'water') this.P.drop?.spawn({ ...o, max: 0.5, s0: 0.14, s1: 0.05 });
            else if (el === 'earth') this.P.dust?.spawn({ ...o, max: 0.6, s0: 0.15, s1: 0.5 });
            else if (el === 'ice') this.P.mist?.spawn({ ...o, max: 0.5, s0: 0.15, s1: 0.4 });
            else this.P.streak?.spawn({ ...o, vx: s.v.x * 0.4, vz: s.v.z * 0.4, max: 0.3, s0: 0.3, s1: 0.1 });
        }
    }
    _land(s, p, f) {
        const mv = s.mv, dir = _b.copy(s.v).setY(0).normalize().clone();
        if (f) this.hit(s.by, f, mv.dmg, mv.el, { ...mv, dir });
        const r = mv.blast || s.blast;
        if (r) for (const q of this.foes(s.by)) if (q !== f && q.at(_a).distanceTo(p) < r + 0.4) this.hit(s.by, q, mv.dmg * (s.blast ? 1 : 0.7), mv.el, { ...mv, dir });
        this.splash(mv.el, p, r || 0.6 + s.r, f ? 0.7 : 0.45);
        if (r) {
            this.g.juice.ring(p, LIT[mv.el], r);
            this.look.dome(mv.el, p, r);
            const foot = { x: p.x, y: Ground.height(p.x, p.z), z: p.z };
            if (p.y - foot.y < 1.2) { this.g.juice.decal(foot, { fire: 'scorch', water: 'wet', earth: 'crack' }[mv.el] || 'crack', r * 0.9); if (mv.big && mv.el !== 'air') this.look.crown(mv.el === 'water' ? 'ice' : 'earth', p.x, p.z, r * 0.55, 8, 1.1); }
            if (mv.big) this.g.juice.shake(0.5, p);
        }
        if (s.look === 'ice' && p.y - Ground.height(p.x, p.z) < 1.6) this.look.crown('ice', p.x, p.z, 0.35, 4, 0.8);
    }

    // ---- a line, at once ------------------------------------------------------------------------------

    _lash(by, mv, target) {
        const a = by.hand(new THREE.Vector3()), b = target.at(new THREE.Vector3()), d = b.clone().sub(a), L = d.length();
        d.normalize();
        const end = this._reach(by, a, d, Math.min(L, mv.reach));
        this.look.whip(mv.el, a, end, 0.24);
        for (let i = 0; i < 16; i++) this.puff(mv.el, _s.copy(a).lerp(end, Math.random()), _b.set(rnd(1.5), rnd(1.5), rnd(1.5)), 0.7);
        this.sound(mv.el === 'water' ? 'splash' : 'whoosh', 0.9, a);
        if (L <= mv.reach + 0.5 && end.distanceTo(b) < 0.8) this.hit(by, target, mv.dmg, mv.el, { ...mv, dir: d.setY(0).normalize() });
        this.splash(mv.el, end, 0.8, 0.6);
    }
    /** How far a line from `a` along `d` gets: stopped by walls, slabs and the ground. */
    _reach(by, a, d, L) {
        const end = a.clone().addScaledVector(d, L);
        const hit = Physics.rayFirst(a, end, e => !e || e.tier === TIER.PLAYER || !!e.data?.creature || e.tier === TIER.DEBRIS);
        if (hit) end.set(hit.point.x, hit.point.y, hit.point.z);
        const w = this.walls.find(w => this.enemy(by, w.by) && this._crosses(w, a, end));
        if (w) end.lerp(a, 1 - Math.min(1, Math.hypot(w.x - a.x, w.z - a.z) / Math.max(0.1, a.distanceTo(end))));
        return end;
    }
    beam(el, a, b, r, secs) {
        const mesh = new THREE.Mesh(this.geo.beam, el === 'water' ? this.g.water.mat || this.mats.water : this.mats[el]);
        mesh.frustumCulled = false; mesh.renderOrder = 3;
        this.root.add(mesh);
        const q = { mesh, t: 0, secs, r };
        this.beams.push(q);
        this._layBeam(q, a, b);
        return q;
    }
    _layBeam(q, a, b) {
        q.mesh.position.copy(a);
        q.mesh.quaternion.setFromUnitVectors(Z, _b.copy(b).sub(a).normalize());
        q.mesh.scale.set(q.r, q.r, Math.max(0.05, a.distanceTo(b)));
    }

    // ---- going there ------------------------------------------------------------------------------------

    _rush(by, mv, target, to, dir) {
        const d = dir ? dir.clone() : to.clone();
        // Ending behind them: a line past their shoulder, not through them.
        if (mv.past && !dir) { const p = target.body.position, q = by.body.position; d.set(p.x - q.x + to.z * 1.2, 0, p.z - q.z - to.x * 1.2).normalize(); }
        by.rush = { mv, t: 0, d, target, free: !!dir, hit: new Set() };
        this.sound({ fire: 'whoosh', water: 'wave', earth: 'slam', air: 'gust' }[mv.el], 0.6, by.body.position);
        if (by.hero) this.g.cam.kick(5);
    }
    _rushing(by, dt) {
        const r = by.rush, b = by.body, mv = r.mv;
        r.t += dt;
        // It follows whoever it is for, until it has met them.
        if (!r.free && r.target.alive && !r.hit.has(r.target)) { const q = r.target.body.position; _a.set(q.x - b.position.x, 0, q.z - b.position.z); if (_a.lengthSq() > 0.6) r.d.lerp(_a.normalize(), 1 - Math.exp(-(mv.past ? 7 : 10) * dt)).normalize(); }
        this.look.trail(r, by.at(new THREE.Vector3()), 0.75, mv.el, 0.34);
        this.look.trail(b, _a.set(b.position.x - r.d.z * 0.35, b.position.y - by.radius + 0.3, b.position.z + r.d.x * 0.35), 0.3, mv.el, 0.42);
        const dy = r.target.body.position.y - b.position.y;
        const sp = mv.speed * (by.slowT > 0 ? 0.6 : 1);
        b.velocity.x = r.d.x * sp; b.velocity.z = r.d.z * sp;
        if (!r.free && dy > 1.2) b.velocity.y = Math.min(11, dy * 4); else if (b.velocity.y < 0) b.velocity.y *= 0.5;
        const p = b.position;
        for (let i = 0; i < 40 * dt + Math.random(); i++) this.puff(mv.el, { x: p.x + rnd(0.4), y: p.y - by.radius + Math.random() * 1.2, z: p.z + rnd(0.4) }, _b.copy(r.d).multiplyScalar(-3), 1);
        if (mv.el === 'earth' && Math.random() < dt * 22) { this.g.elementFx.plates.burst(p.x, p.z, 0.4); this.look.spike('earth', p.x + rnd(0.7), p.z + rnd(0.7), 0.5 + Math.random() * 0.4, { dx: -r.d.x * 0.6, dz: -r.d.z * 0.6, hold: 0.3 }); }
        for (const f of this.foes(by)) {
            if (r.hit.has(f) || f.at(_a).distanceTo(by.at(_b)) > mv.hit + f.radius * 0.6) continue;
            r.hit.add(f);
            this.hit(by, f, mv.dmg, mv.el, { push: 4, ...mv, dir: r.d });
            this.splash(mv.el, f.at(new THREE.Vector3()), 1.2, 0.8);
            this.look.dome(mv.el, f.at(_a), 1.8, 0.32);
            if (!mv.past) { b.velocity.x *= 0.2; b.velocity.z *= 0.2; by.rush = null; return; }
        }
        if (r.t > mv.secs) { by.rush = null; b.velocity.x *= 0.4; b.velocity.z *= 0.4; }
    }
    _leap(by, mv, target, to) {
        by.body.velocity.y = mv.up;
        by.shove = { x: to.x * mv.go, z: to.z * mv.go, t: 0.32 };
        const p = by.body.position;
        for (let i = 0; i < 14; i++) this.puff(mv.el, { x: p.x + rnd(0.6), y: p.y - 0.3, z: p.z + rnd(0.6) }, _b.set(rnd(3), 1, rnd(3)), 1);
        this.look.coil(mv.el, { x: p.x, y: p.y - by.radius, z: p.z }, 0.9, 1.8, 0.45);
        if (mv.then?.dive) by.posing = { t: 0.7, el: mv.el, stance: 'slam' };
        this.sound('vault', 0.8, p);
        if (mv.then) { const next = { ...mv.then, el: mv.el, tag: mv.tag, chain: mv.chain }; this.after(next.dive ? 0.34 : 0.05, () => by.alive && this['_' + next.kind](by, next, target, to)); }
    }
    _heal(by, mv) {
        by.heal(mv.hp);
        const p = by.body.position;
        this.g.juice.ring({ x: p.x, y: p.y - by.radius, z: p.z }, 'water', 2.4);
        for (let i = 0; i < 26; i++) this.P.drop?.spawn({ x: p.x + rnd(0.9), y: p.y, z: p.z + rnd(0.9), vx: 0, vy: 4 + Math.random() * 3, vz: 0, max: 0.8, s0: 0.14, s1: 0.05 });
        this.look.coil('water', { x: p.x, y: p.y - by.radius, z: p.z }, 1, 2.2, 0.9);
        this.sound('chime', 1, p);
    }

    // ---- round about, ahead, along the ground, up and down --------------------------------------------------

    _burst(by, mv) {
        if (mv.dive && by.height > 0.5) { by.posing = { t: 1, el: mv.el, stance: 'slam' }; this.dives.push({ by, mv, t: 0, y: by.body.position.y }); return; }
        const p = by.body.position, y = p.y - by.radius, at = new THREE.Vector3(p.x, y, p.z);
        for (const f of this.foes(by)) {
            const q = f.body.position, d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < mv.r + f.radius && Math.abs(q.y - p.y) < 3) this.hit(by, f, mv.dmg * (1 - 0.35 * d / mv.r), mv.el, { ...mv, dir: _b.set(q.x - p.x, 0, q.z - p.z).normalize().clone() });
        }
        this._area(by, mv, q => Math.hypot(q.x - p.x, q.z - p.z) < mv.r && Math.abs(q.y - p.y) < 2.5, at);
        this.g.juice.ring(at, LIT[mv.el], mv.r * 1.1);
        for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; this.puff(mv.freeze ? 'ice' : mv.el, { x: p.x + Math.cos(a) * 0.6, y: y + 0.2 + Math.random() * 0.5, z: p.z + Math.sin(a) * 0.6 }, _b.set(Math.cos(a) * mv.r * 2.4, 1 + Math.random() * 2, Math.sin(a) * mv.r * 2.4), 1.2); }
        by.posing = null;
        this.look.dome(mv.freeze ? 'ice' : mv.el, at, mv.r);
        if (mv.freeze) { this.look.crown('ice', p.x, p.z, mv.r * 0.45, 9, 1); this.look.crown('ice', p.x, p.z, mv.r * 0.85, 15, 1.5, { wait: 0.08 }); }
        if (mv.el === 'earth') { this.look.crown('earth', p.x, p.z, mv.r * 0.45, 9, 1.1); this.look.crown('earth', p.x, p.z, mv.r * 0.85, 14, 1.6, { wait: 0.09 }); }
        if (mv.el === 'air' || mv.el === 'fire') this.look.coil(mv.el, at, mv.r * 0.6, 2.4, 0.5);
        this.g.juice.decal(at, { fire: 'scorch', water: 'wet', earth: 'crack' }[mv.el] || 'crack', mv.r * 0.7);
        if (mv.el === 'earth') for (let i = 0; i < 6; i++) this.g.elementFx.plates.burst(p.x + Math.cos(i) * mv.r * 0.55, p.z + Math.sin(i) * mv.r * 0.55, 0.7);
        this.g.juice.shake(0.35, at);
        this.sound(mv.freeze ? 'freeze' : { fire: 'boom', earth: 'slam', water: 'splash', air: 'gust' }[mv.el], 1, at);
    }
    _cone(by, mv, target) {
        const o = by.at(new THREE.Vector3()), d = target.at(new THREE.Vector3()).sub(o).normalize(), tan = Math.tan(mv.angle);
        const inside = q => { _a.set(q.x - o.x, q.y - o.y, q.z - o.z); const s = _a.dot(d); return s > 0 && s < mv.len + 0.4 && _a.addScaledVector(d, -s).length() < s * tan + 0.8 ? 1 - 0.4 * s / mv.len : 0; };
        for (const f of this.foes(by)) { const k = inside(f.at(_b)); if (k && !this._shielded(by, f)) this.hit(by, f, mv.dmg * k, mv.el, { ...mv, dir: d.clone().setY(0).normalize() }); }
        this._area(by, mv, q => inside(q) > 0, o, d);
        if (mv.el === 'air') { this.g.elementFx.ribbons.show(o, d, mv.len, mv.angle); this.g.elementFx.shock.fire(o, d, mv.len, mv.angle); }
        this.look.spiral(mv.el, o, d, mv.len, tan, mv.el === 'earth' ? 3 : 6);
        if (mv.el === 'earth') for (let i = 0; i < 9; i++) { const s = 1.4 + i * 0.5, u = rnd(tan * s); this.look.spike('earth', o.x + d.x * s + d.z * u, o.z + d.z * s - d.x * u, 0.6 + s * 0.12, { dx: d.x * 0.7, dz: d.z * 0.7, wait: i * 0.02, hold: 0.35 }); }
        for (let i = 0; i < 50; i++) this.puff(mv.el, { x: o.x + d.x * 0.6, y: o.y, z: o.z + d.z * 0.6 }, _b.copy(d).multiplyScalar(mv.len * (1.4 + Math.random())).add(_s.set(rnd(tan * mv.len), rnd(tan * mv.len * 0.6), rnd(tan * mv.len))), 1.3);
        this.sound({ fire: 'whoosh', earth: 'crack', water: 'splash', air: 'gust' }[mv.el], 1, o);
    }
    _shielded(by, f) { const a = by.at(new THREE.Vector3()), b = f.at(new THREE.Vector3()); return this.walls.some(w => w.by === f && this._crosses(w, a, b)); }
    _wave(by, mv, target, to) {
        const p = by.body.position;
        const w = { by, mv, x: p.x + to.x * 0.8, z: p.z + to.z * 0.8, d: to.clone(), s: 0, hit: new Set(), mesh: null, n: 0 };
        if (mv.el === 'water') { w.mesh = new THREE.Mesh(this.g.combos.waveGeo, this.g.combos.waveMat); w.mesh.frustumCulled = false; w.mesh.renderOrder = 2; }
        else if (mv.el === 'earth' && mv.wide < 1.3) { w.mesh = new THREE.Mesh(this.shotMesh.earth.geometry, this.mats.earth); w.mesh.castShadow = true; }
        else if (mv.el === 'fire') w.mesh = new THREE.Mesh(this.wheelGeo ||= new THREE.TorusGeometry(0.75, 0.16, 6, 20).rotateY(Math.PI / 2), this.mats.fire);
        if (w.mesh) this.root.add(w.mesh);
        this.waves.push(w);
        this.sound({ fire: 'whoosh', earth: 'rise', water: 'wave', air: 'gust' }[mv.el], 0.8, p);
    }
    _wavesOn(dt) {
        for (const w of this.waves.slice()) {
            const mv = w.mv, step = mv.speed * dt;
            w.s += step; w.x += w.d.x * step; w.z += w.d.z * step;
            const y = Math.max(Ground.height(w.x, w.z), Ground.water(w.x, w.z)?.level ?? -99), k = Math.min(1, w.s / 1.5) * Math.min(1, (1 - w.s / mv.len) * 5);
            const wall = this.walls.find(q => this.enemy(w.by, q.by) && Math.hypot(q.x - w.x, q.z - w.z) < mv.wide * 0.5 + 0.7);
            if (w.s > mv.len || (wall && mv.el !== 'water')) { if (w.mesh) this.root.remove(w.mesh); this.splash(mv.el, { x: w.x, y: y + 0.4, z: w.z }, 1.2, 0.5); this.waves.splice(this.waves.indexOf(w), 1); continue; }
            if (w.mesh) {
                w.mesh.position.set(w.x, y + (mv.el === 'water' ? -0.1 : mv.el === 'earth' ? 1 : 0.8), w.z);
                w.mesh.rotation.set(0, Math.atan2(w.d.x, w.d.z), 0);
                if (mv.el === 'water') w.mesh.scale.set(mv.wide, 1.8 * Math.max(0.05, k), 1.3); else { w.mesh.scale.setScalar(mv.el === 'earth' ? 1.25 * Math.min(1, w.s / 1.2) : 1.15); w.mesh.rotateX(w.s / 1.2); }
            }
            const across = q => { const dx = q.x - w.x, dz = q.z - w.z, s = dx * w.d.x + dz * w.d.z; return s > -1.1 && s < 0.7 + step && Math.abs(dx * w.d.z - dz * w.d.x) < mv.wide + 0.3 && q.y - y < 2.6; };
            for (const f of this.foes(w.by)) if (!w.hit.has(f) && across(f.body.position)) { w.hit.add(f); this.hit(w.by, f, mv.dmg, mv.el, { ...mv, dir: w.d }); }
            if (w.mesh && mv.el !== 'water') this.look.trail(w, _a.set(w.x, y + 0.75, w.z), 0.7, mv.el, 0.35);
            if (w.n + step > 0.7 && mv.el === 'earth') {
                if (mv.wide > 1.3) for (const u of [-0.8, 0, 0.8]) this.look.spike('earth', w.x + w.d.z * u, w.z - w.d.x * u, u ? 1 : 1.9, { dx: w.d.x * 0.35 + w.d.z * u * 0.5, dz: w.d.z * 0.35 - w.d.x * u * 0.5 });
                else this.g.juice.decal({ x: w.x, y, z: w.z }, 'crack', 1.1);
            }
            if ((w.n += step) > 0.7) { w.n = 0; this._area(w.by, mv, across, w, w.d); if (mv.el === 'earth') this.g.elementFx.plates.burst(w.x, w.z, mv.wide > 1.3 ? 0.9 : 0.35); }
            for (let i = 0; i < 40 * dt * mv.wide + Math.random(); i++) { const u = rnd(mv.wide); this.puff(mv.el, { x: w.x + w.d.z * u, y: y + Math.random() * 0.9, z: w.z - w.d.x * u }, _b.set(w.d.x * 4, 2, w.d.z * 4), 1); }
        }
    }
    _pillar(by, mv, target) {
        const p = target.body.position, v = target.body.velocity, x = p.x + v.x * mv.delay * 0.6, z = p.z + v.z * mv.delay * 0.6, y = Ground.height(x, z);
        this.g.juice.ring({ x, y, z }, LIT[mv.el], mv.r * 1.2, mv.delay + 0.15);
        this.after(mv.delay, () => {
            const high = Math.max(6, target.height + 3);
            for (const f of this.foes(by)) { const q = f.body.position; if (Math.hypot(q.x - x, q.z - z) < mv.r + f.radius && q.y - y < high) this.hit(by, f, mv.dmg, mv.el, { ...mv, dir: _b.set(q.x - x, 0, q.z - z).multiplyScalar(0.2).clone() }); }
            this._area(by, mv, q => Math.hypot(q.x - x, q.z - z) < mv.r && q.y - y < 4, { x, y, z });
            for (let i = 0; i < 56; i++) this.puff(mv.el, { x: x + rnd(mv.r * 0.6), y: y + Math.random() * 1.5, z: z + rnd(mv.r * 0.6) }, _b.set(rnd(1.2), high * (1 + Math.random() * 1.4), rnd(1.2)), 1.5);
            if (mv.el === 'earth') this.g.elementFx.plates.burst(x, z, 1);
            this.look.column(mv.el, { x, y, z }, mv.r, high);
            this.look.coil(mv.el, { x, y, z }, mv.r * 1.1, high, 0.7);
            Lights.flash({ x, y: y + 1.5, z }, LIT[mv.el], 30, 9, 0.4);
            this.sound({ fire: 'boom', earth: 'crack', water: 'wave', air: 'gust' }[mv.el], 0.9, { x, z });
        });
    }
    _rain(by, mv, target) {
        for (let i = 0; i < mv.n; i++) this.after(mv.over * i / mv.n, () => {
            if (!target.alive) return;
            const q = target.body.position, off = mv.n > 1 ? 1.4 : 0, x = q.x + rnd(off), z = q.z + rnd(off), y = q.y + 9;
            this.g.juice.ring({ x, y: Ground.height(x, z), z }, LIT[mv.el], mv.r, 0.6);
            this.shot({ by, look: mv.el, blast: mv.r, mv: { ...mv, up: mv.down ? 0 : mv.up }, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(target.body.velocity.x * 0.4, mv.big ? -17 : -20, target.body.velocity.z * 0.4), g: 0, r: mv.big ? 0.85 : 0.26, life: 2 });
        });
        this.sound('whoosh', 0.7, target.body.position);
    }

    // ---- things that stay -----------------------------------------------------------------------------------

    _zone(by, mv, target) {
        const p = (mv.at === 'self' ? by : target).body.position;
        this.zone(by, mv, p.x, p.z);
    }
    zone(by, mv, x, z) {
        const mesh = this.look.shape('disc', mv.hide ? 'air' : mv.slow && mv.el !== 'air' ? 'earth' : mv.el), y = Math.max(Ground.height(x, z), Ground.water(x, z)?.level ?? -99);
        mesh.position.set(x, y + 0.07, z);
        this.zones.push({ by, mv, x, y, z, t: 0, tick: 0, mesh });
    }
    _zonesOn(dt) {
        for (const q of this.zones.slice()) {
            const mv = q.mv;
            q.t += dt;
            if (q.t > mv.secs) { this.root.remove(q.mesh); this.zones.splice(this.zones.indexOf(q), 1); continue; }
            q.mesh.scale.setScalar(mv.r * Math.min(1, q.t * 5) * Math.min(1, (mv.secs - q.t) * 4 + 0.01));
            q.tick -= dt;
            const beat = q.tick <= 0;
            if (beat) q.tick = 0.4;
            for (const f of this.arena.fighters) {
                const p = f.body.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
                if (!f.alive || d > mv.r + f.radius || p.y - q.y > 9) continue;
                if (mv.hide) { if (f === q.by) f.hiddenT = 0.2; continue; }
                if (!this.enemy(q.by, f)) continue;
                if (mv.pull) { f.body.velocity.x += (dx / (d || 1) - dz / (d || 1) * 0.6) * mv.pull * dt; f.body.velocity.z += (dz / (d || 1) + dx / (d || 1) * 0.6) * mv.pull * dt; }
                if (mv.slow) f.slowT = Math.max(f.slowT, 0.3);
                if (beat && mv.dps) this.hit(q.by, f, mv.dps * 0.4, mv.el, { tag: mv.tag, chain: mv.chain, quiet: q.t > 0.5, dir: _b.set(0, 0, 0).clone() });
            }
            for (let i = 0; i < 26 * dt + Math.random() * 0.7; i++) {
                const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * mv.r, s = mv.pull ? 4 : 0;
                if (mv.hide) this.P.mist?.spawn({ x: q.x + Math.cos(a) * r, y: q.y + Math.random() * 1.8, z: q.z + Math.sin(a) * r, vx: rnd(0.5), vy: 0.3, vz: rnd(0.5), max: 1.2, s0: 0.8, s1: 1.8 });
                else this.puff(mv.el, { x: q.x + Math.cos(a) * r, y: q.y + 0.15, z: q.z + Math.sin(a) * r }, _b.set(-Math.sin(a) * s, 1.5, Math.cos(a) * s), 1);
            }
            if (mv.el === 'fire') Lights.hold(q, { x: q.x, y: q.y + 1, z: q.z }, 0xff7a34, 16, 8);
        }
    }
    _wall(by, mv, target, to) {
        const p = by.body.position, x = p.x + to.x * 1.7, z = p.z + to.z * 1.7, y = Ground.height(x, z), H = 2.3;
        const w = { by, mv, x, y, z, d: to.clone(), t: 0, tick: 0, H, mesh: null, entry: null };
        const old = this.walls.filter(q => q.by === by);
        if (old.length > 1) old[0].t = 99;
        {
            w.mesh = mv.el === 'earth' ? new THREE.Mesh(this.geo.slab, this.mats.earth) : this.look.shape('wall', mv.el);
            w.mesh.scale.set(mv.wide, mv.el === 'fire' ? H * 1.25 : H, mv.el === 'earth' ? 0.55 : 1);
            w.mesh.rotation.y = Math.atan2(to.x, to.z);
            w.mesh.castShadow = mv.el === 'earth';
            this.root.add(w.mesh);
        }
        if (mv.el === 'earth') {
            const body = new CANNON.Body({ mass: 0, material: Physics.material('stone') });
            body.addShape(new CANNON.Box(new CANNON.Vec3(mv.wide / 2, H / 2, 0.27)));
            body.position.set(x, y + H / 2, z);
            body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.atan2(to.x, to.z));
            w.entry = Physics.add({ body, tier: TIER.STATIC, id: `TrainWall_${++this.casts}`, data: { slab: true } });
            for (const s of [-1, 0, 1]) this.g.elementFx.plates.burst(x + to.z * s * 1.3, z - to.x * s * 1.3, 0.6);
        }
        this.walls.push(w);
        this.sound({ fire: 'ignite', earth: 'rise', water: 'splash', air: 'gust' }[mv.el], 1, w);
    }
    // Does the way from a to b go through wall w?
    _crosses(w, a, b) {
        const s0 = (a.x - w.x) * w.d.x + (a.z - w.z) * w.d.z, s1 = (b.x - w.x) * w.d.x + (b.z - w.z) * w.d.z;
        if (s0 * s1 > 0) return false;
        const k = s0 / ((s0 - s1) || 1), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
        return Math.abs((x - w.x) * w.d.z - (z - w.z) * w.d.x) < w.mv.wide / 2 && y - w.y < w.H;
    }
    _wallsOn(dt) {
        for (const w of this.walls.slice()) {
            w.t += dt;
            const k = Math.min(1, w.t * 7) * Math.max(0, Math.min(1, (w.mv.secs - w.t) * 4));
            if (w.mesh) w.mesh.position.set(w.x, w.y - w.H / 2 + w.H * k, w.z);
            if (w.t > w.mv.secs) { if (w.mesh) this.root.remove(w.mesh); if (w.entry) Physics.remove(w.entry); this.walls.splice(this.walls.indexOf(w), 1); continue; }
            if (w.mv.el === 'fire') {
                for (let i = 0; i < 90 * dt; i++) { const u = rnd(w.mv.wide / 2); this.puff('fire', { x: w.x + w.d.z * u, y: w.y + Math.random() * 0.6, z: w.z - w.d.x * u }, _b.set(0, 3, 0), 1.3); }
                Lights.hold(w, { x: w.x, y: w.y + 1, z: w.z }, 0xff7a34, 26, 10);
            } else if (w.mv.turns && Math.random() < dt * 30) { const u = rnd(w.mv.wide / 2); this.puff('air', { x: w.x + w.d.z * u, y: w.y + Math.random() * 2, z: w.z - w.d.x * u }, _b.set(w.d.z * 5, 0.5, -w.d.x * 5), 1); }
            if (w.mv.dps && (w.tick -= dt) <= 0) {
                w.tick = 0.35;
                for (const f of this.foes(w.by)) { const p = f.body.position, s = (p.x - w.x) * w.d.x + (p.z - w.z) * w.d.z; if (Math.abs(s) < 1 && Math.abs((p.x - w.x) * w.d.z - (p.z - w.z) * w.d.x) < w.mv.wide / 2 + 0.3 && p.y - w.y < 2.6) this.hit(w.by, f, w.mv.dps * 0.35, w.mv.el, { chain: w.mv.chain, quiet: true, dir: _b.copy(w.d).clone(), push: 2 }); }
            }
        }
    }
    _guard(by, mv) {
        const old = this.guards.find(g => g.by === by);
        if (old) old.t = 0;
        by.guard = { t: mv.secs, cut: mv.cut, turns: mv.turns, thorns: mv.thorns, el: mv.el };
        const mesh = this.look.shape('ball', mv.el);
        this.look.coil(mv.el, { x: by.body.position.x, y: by.body.position.y - by.radius, z: by.body.position.z }, 1, 1.9, 0.6);
        this.guards.push({ by, mv, mesh, t: mv.secs });
        this.sound({ fire: 'ignite', earth: 'rise', water: 'draw', air: 'gust' }[mv.el], 1, by.body.position);
    }
    _guardsOn(dt) {
        for (const g of this.guards.slice()) {
            g.t -= dt;
            if (g.t <= 0 || !g.by.alive) { this.root.remove(g.mesh); this.guards.splice(this.guards.indexOf(g), 1); continue; }
            g.by.at(g.mesh.position);
            g.mesh.position.y -= 0.35;
            g.mesh.scale.set(0.85, 1.15, 0.85).multiplyScalar(Math.min(1, (g.mv.secs - g.t) * 8) * (1 + Math.sin(g.t * 12) * 0.03));
            if (Math.random() < dt * 40) { const a = Math.random() * 6.283; this.puff(g.mv.el, { x: g.mesh.position.x + Math.cos(a) * 0.8, y: g.mesh.position.y + rnd(0.8), z: g.mesh.position.z + Math.sin(a) * 0.8 }, _b.set(-Math.sin(a) * 3, 0.6, Math.cos(a) * 3), 0.7); }
        }
    }

    // ---- kept up while the finger is down ----------------------------------------------------------------------

    hold(by, h, el, target) { return { by, h, el, target, chain: by.charged(el), t: 0, tick: 0, beam: null }; }
    holding(o, dt) {
        const { by, h, el } = o, target = o.target;
        o.t += dt; o.tick -= dt;
        const p = by.hand(new THREE.Vector3());
        if (h.kind === 'volley') { if (o.tick <= 0) { o.tick = h.every; this._bolt(by, { ...h.bolt, el, chain: o.chain }, target); this.g.elementFx.plates.burst(p.x, p.z, 0.3); } return; }
        if (h.kind === 'vortex') {
            const c = target.body.position, y = Ground.height(c.x, c.z), beat = o.tick <= 0;
            if (beat) o.tick = h.tick;
            if (!o.mesh) { o.mesh = new THREE.Mesh(this.g.combos.funnelGeo, this.g.combos.funnelMat); o.mesh.frustumCulled = false; o.mesh.renderOrder = 3; this.root.add(o.mesh); o.at = new THREE.Vector3(c.x, y, c.z); }
            o.at.lerp(_a.set(c.x, y, c.z), Math.min(1, dt * 5));                      // it follows them, a step behind
            o.mesh.position.copy(o.at);
            o.mesh.scale.set(2.2, Math.max(5, target.height + 3), 2.2).multiplyScalar(Math.min(1, o.t * 3));
            o.mesh.rotation.y -= dt * 7;
            for (const f of this.foes(by)) {
                const q = f.body.position, dx = o.at.x - q.x, dz = o.at.z - q.z, d = Math.hypot(dx, dz);
                if (d > h.r) continue;
                f.body.velocity.x += (dx - dz * 0.7) / (d || 1) * h.pull * dt; f.body.velocity.z += (dz + dx * 0.7) / (d || 1) * h.pull * dt;
                if (beat) this.hit(by, f, h.dps * h.tick, el, { chain: o.chain, quiet: o.t > 0.6 });
            }
            for (let i = 0; i < 50 * dt; i++) { const a = Math.random() * 6.283; this.puff('air', { x: o.at.x + Math.cos(a) * 2, y: y + Math.random() * 4, z: o.at.z + Math.sin(a) * 2 }, _b.set(-Math.sin(a) * 8, 2, Math.cos(a) * 8), 1); }
            return;
        }
        // A beam: fire's jet, water's stream.
        const b = target.at(new THREE.Vector3()), d = b.clone().sub(p), L = d.length();
        d.normalize();
        const end = this._reach(by, p, d, Math.min(L, h.reach)), on = end.distanceTo(b) < 0.9;
        if (el === 'water') { if (!o.beam) o.beam = this.beam(el, p, end, 0.16, 1e9); this._layBeam(o.beam, p, end); }
        else for (let i = 0; i < 110 * dt; i++) this.P.flame?.spawn({ x: p.x, y: p.y, z: p.z, vx: d.x * h.reach * 2.4 + rnd(1.6), vy: d.y * h.reach * 2.4 + rnd(1.6), vz: d.z * h.reach * 2.4 + rnd(1.6), max: Math.min(0.42, L / (h.reach * 2.4) + 0.05), s0: 0.3, s1: 0.8 });
        if (el === 'fire') Lights.hold(o, p.clone().lerp(end, 0.5), 0xff7a34, 30, 10);
        if (o.tick <= 0) {
            o.tick = h.tick;
            if (on) this.hit(by, target, h.dps * h.tick, el, { chain: o.chain, quiet: o.t > 0.6, dir: d.clone().setY(0) });
            this.puff(el, end, _b.set(rnd(2), 2, rnd(2)), 1.2);
        }
    }
    letGo(o) { if (o.mesh) this.root.remove(o.mesh); if (o.beam) o.beam.t = o.beam.secs; }

    // ---- being hit ------------------------------------------------------------------------------------------------

    /** `quiet`: another tick of the same thing (no combination, no flare). */
    hit(by, to, dmg, el, o = {}) {
        if (!to.alive) return;
        if (o.tag && !o.tag.landed) { o.tag.landed = true; this.arena.onLanded?.(by); }
        if (to.guard) {
            dmg *= to.guard.cut;
            if (to.guard.thorns && !o.thorn && by.at(_a).distanceTo(to.at(_b)) < 4) this.hit(to, by, to.guard.thorns, to.guard.el, { thorn: true });
        }
        const from = o.chain && !o.chain.used && o.chain.from, combo = from && COMBOS[[from, el].sort().join('+')];
        if (combo) {
            o.chain.used = true;
            this._combine(by, to, combo, el, from);
        }
        if (!by.hero) dmg *= by.dmgK ?? 1;
        const was = to.hp;
        to.hurt(dmg, el, by);
        if (o.dir && (o.push || o.up)) { if (o.push && !to.guard) to.shove = { x: o.dir.x * o.push * Math.min(1, 90 / to.body.mass), z: o.dir.z * o.push * Math.min(1, 90 / to.body.mass), t: 0.18 }; if (o.up) to.push(o.dir, 0, o.up); }
        if (o.freeze && !to.guard) { to.freeze(o.freeze); this.g.juice.crystals(to.at(_a), 8); }
        if (o.burn) to.burn = { by, t: o.burn, tick: 0.5 };
        if (el === 'water') to.burn = null;
        if (!o.quiet) { this.g.juice.flare(to.at(_a), LIT[el], 0.7 + dmg * 0.05); if (by.hero && dmg > 10) this.g.juice.stop('light', to.at(_a)); }
        this.arena.onHit?.(by, to, dmg, { quiet: !!o.quiet, was });
    }
    _combine(by, to, c, el, from) {
        const p = to.at(new THREE.Vector3()), foot = { x: p.x, y: Ground.height(p.x, p.z), z: p.z };
        this.arena.onCombo?.(c.name, by, to, [from, el]);
        to.hurt(c.dmg * (by.hero ? 1 : by.dmgK ?? 1), el, by);
        // Held once, they can't be held again at once: two elements in turn would never let go.
        const held = to.heldT > 0;
        if (c.freeze || c.daze) to.heldT = held ? to.heldT : COMBO_REST;
        if (c.freeze && !held) { to.freeze(c.freeze); this.g.juice.crystals(p, 18); this.sound('freeze', 1, p); }
        if (c.daze && !held) to.daze(c.daze);
        if (c.slow) to.slowT = c.slow;
        if (c.up) to.push(_b.set(0, 0, 0), 0, c.up);
        if (c.zone) this.zone(by, { ...c.zone, el: 'fire' }, p.x, p.z);
        if (c.r) for (const f of this.foes(by)) if (f !== to && f.at(_a).distanceTo(p) < c.r) { f.hurt(c.dmg * 0.6, el, by); if (c.daze) f.daze(c.daze); }
        const L = this.look;
        L.dome(c.freeze ? 'ice' : el, p, 3.2, 0.55);
        if (c.freeze) { L.crown('ice', p.x, p.z, 0.55, 7, 1.5, { hold: c.freeze }); L.crown('ice', p.x, p.z, 1.3, 11, 1, { wait: 0.07, hold: c.freeze }); }
        if (c.name === 'Firestorm') { L.column('fire', foot, 1.7, 7, 1); L.coil('fire', foot, 2, 7, 1, 4); L.coil('air', foot, 2.6, 5, 1, 2); this.g.fx.burst(p, 40, 0.7, 6); this.sound('boom', 1, p); }
        if (c.name === 'Lava') { L.crown('earth', p.x, p.z, 1.5, 10, 0.9, { hold: 2.6 }); this.g.fx.burst(p, 24, 0.5, 5); this.sound('boom', 0.7, p); }
        if (c.name === 'Steam') { this.g.fx.steam(p, 14); L.column('ice', foot, 1.6, 4, 0.9); this.sound('hiss', 1, p); }
        if (c.name === 'Mud') { L.crown('earth', p.x, p.z, 1, 7, 0.7, { hold: 1.2 }); this.g.juice.puff(p, 14, 3); }
        if (c.name === 'Sandstorm') { L.column('earth', foot, 2.4, 5, 1.1); L.coil('earth', foot, 2.4, 4.5, 1.1, 4); this.g.juice.puff(p, 14, 3); }
        if (by.hero || to.hero) { this.g.juice.shake(0.5, p); this.g.juice.stop('heavy', p); }
        Lights.flash({ x: p.x, y: p.y + 1, z: p.z }, LIT[el], 45, 12, 0.5);
        this.g.juice.ring(foot, LIT[el], 2.8);
        this.g.juice.flare(p, LIT[el], 2.2);
    }

    // ---- the world round the ring --------------------------------------------------------------------------------------

    _touch(entry, el, dmg, by, v) {
        const cause = by.hero ? 'player' : 'environment', thing = entry && this.g.interactables.things.find(t => t.entry === entry);
        if (thing) this._element(thing, el, dmg, cause, v);
        const b = entry?.body;
        if (b && b.type === CANNON.Body.DYNAMIC) { b.wakeUp(); const k = dmg * 0.5 / (1 + b.mass / 15), l = Math.hypot(v.x, v.z) || 1; b.velocity.x += v.x / l * k; b.velocity.z += v.z / l * k; b.velocity.y += k * 0.3; }
    }
    _element(thing, el, dmg, cause, v = null) {
        const fire = this.g.fire;
        if (el === 'fire' && fire.flammables.has(thing) && dmg > 5) fire.ignite(thing, cause);
        if (el === 'water' && fire.isBurning(thing)) fire.douse(thing, cause);
        const piece = thing.entry?.data.piece, owner = thing.entry?.data.owner;
        if (piece && !piece.broken && owner?.wear && el !== 'fire') owner.wear(piece, dmg * (el === 'earth' ? 3 : 1.2), cause, v ? new THREE.Vector3(v.x, 1, v.z).setLength(5) : undefined);
    }
    // Everything loose, and everything that burns or breaks, where `inside` says.
    _area(by, mv, inside, from, d = null) {
        const cause = by.hero ? 'player' : 'environment';
        for (const t of this.g.interactables.things.slice()) if (t.entry?.body?.world !== null && inside(t.pos())) this._element(t, mv.el, mv.dmg || 6, cause, d);
        for (const e of Physics.all()) {
            const b = e.body;
            if (b.type !== CANNON.Body.DYNAMIC || e.tier === TIER.PLAYER || e.data?.creature || !inside(b.position)) continue;
            const dx = d ? d.x : b.position.x - from.x, dz = d ? d.z : b.position.z - from.z, l = Math.hypot(dx, dz) || 1, k = (mv.push || mv.up || 4) / (1 + b.mass / 20);
            b.wakeUp();
            b.velocity.x += dx / l * k; b.velocity.z += dz / l * k; b.velocity.y += k * 0.5;
        }
    }

    // ---- what it looks like ---------------------------------------------------------------------------------------------

    puff(el, p, v, k = 1) {
        const o = { x: p.x, y: p.y, z: p.z, vx: v.x + rnd(0.8), vy: v.y + rnd(0.5), vz: v.z + rnd(0.8) };
        if (el === 'fire') this.P.flame?.spawn({ ...o, max: 0.35 + Math.random() * 0.3, s0: 0.5 * k, s1: 0.1 });
        else if (el === 'water') { this.P.drop?.spawn({ ...o, max: 0.6, s0: 0.17 * k, s1: 0.07 }); if (Math.random() < 0.35) this.P.mist?.spawn({ ...o, max: 0.6, s0: 0.3 * k, s1: 0.9 * k }); }
        else if (el === 'earth') { if (Math.random() < 0.5) this.P.chip?.spawn({ ...o, vy: o.vy + 2, max: 0.7, s0: 0.17 * k, s1: 0.12 }); else this.P.dust?.spawn({ ...o, max: 0.8, s0: 0.3 * k, s1: 0.9 * k }); }
        else if (el === 'ice') this.P.mist?.spawn({ ...o, max: 0.7, s0: 0.3 * k, s1: 0.8 * k, c0: 0xc8f4ff });
        else this.P.streak?.spawn({ ...o, max: 0.35, s0: 0.32 * k, s1: 0.1 });
    }
    splash(el, p, r, k) {
        for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; this.puff(el, p, _b.set(Math.cos(a) * r * 3, 1 + Math.random() * 3, Math.sin(a) * r * 3), 1); }
        this.g.juice.flare(p, LIT[el], 0.5 + r * 0.6, 0.22);
        this.sound({ fire: 'whoosh', water: 'splash', earth: 'thump', air: 'gust' }[el], k, p);
    }

    // ---- per frame ---------------------------------------------------------------------------------------------------------

    /** Just before physics: whoever a move is carrying goes where it says. */
    before(dt) {
        for (const f of this.arena.fighters) {
            if (!f.alive) { f.rush = f.shove = null; continue; }
            if (f.rush) this._rushing(f, dt);
            else if (f.shove) { f.body.velocity.x = f.shove.x; f.body.velocity.z = f.shove.z; if ((f.shove.t -= dt) <= 0) f.shove = null; }
        }
        for (const d of this.dives.slice()) {
            d.t += dt;
            const y = d.by.body.position.y, stopped = d.t > 0.06 && d.y - y < dt * 3;      // on somebody's head, or a wall's top: that's the landing
            d.y = y;
            this.look.trail(d, d.by.at(new THREE.Vector3()), 0.8, d.mv.el, 0.3);
            d.by.body.velocity.set(d.by.body.velocity.x * 0.7, -17, d.by.body.velocity.z * 0.7);
            if (d.by.hero) d.by.vitals._vy = 0;                       // the element takes the landing
            if (d.by.height < 0.35 || stopped || d.t > 1.2 || !d.by.alive) { this.dives.splice(this.dives.indexOf(d), 1); d.by.body.velocity.y = 0; if (d.by.alive) this._burst(d.by, { ...d.mv, dive: false }); }
        }
    }
    update(dt) {
        for (const l of this.later.slice()) if ((l.t -= dt) <= 0) { this.later.splice(this.later.indexOf(l), 1); l.fn(); }
        this._shots(dt); this._wavesOn(dt); this._zonesOn(dt); this._wallsOn(dt); this._guardsOn(dt);
        // An element in the hands, waiting to combine: it circles whoever holds it.
        for (const f of this.arena.fighters) if (f.charge && f.alive) for (const k of [0, 1]) {
            const p = f.at(new THREE.Vector3()), a = this.g.particles.t * 7 + k * Math.PI;
            this.look.trail(f.charge.keys ? f.charge.keys[k] : (f.charge.keys = [{}, {}])[k], p.set(p.x + Math.cos(a) * 0.62, p.y - 0.2 + Math.sin(a * 0.5) * 0.25, p.z + Math.sin(a) * 0.62), 0.07, f.charge.el, 0.22);
        }
        this.look.update(dt);
        for (const b of this.beams.slice()) { b.t += dt; if (b.t >= b.secs) { this.root.remove(b.mesh); this.beams.splice(this.beams.indexOf(b), 1); } }
        for (const f of this.arena.fighters) {
            f.tick(dt);
            if (!f.burn || !f.alive) continue;
            f.burn.t -= dt; f.burn.tick -= dt;
            if (Math.random() < dt * 16) { const p = f.at(_a); this.puff('fire', { x: p.x + rnd(0.3), y: p.y - 0.3 + rnd(0.4), z: p.z + rnd(0.3) }, _b.set(0, 1.4, 0), 0.7); }
            if (f.burn.tick <= 0) { f.burn.tick = 0.5; const k = f.burn.by.hero ? 1 : f.burn.by.dmgK ?? 1; f.hurt(1.5 * k, 'fire', f.burn.by); this.arena.onHit?.(f.burn.by, f, 1.5 * k, { quiet: true }); }
            if (f.burn.t <= 0) f.burn = null;
        }
    }
    /** Everything in the air and on the ground, gone: a new round. */
    clear() {
        for (const l of [this.waves, this.zones, this.walls, this.guards, this.beams]) { for (const q of l) { if (q.mesh) this.root.remove(q.mesh); if (q.entry) Physics.remove(q.entry); } l.length = 0; }
        this.look.clear();
        this.shots.length = this.later.length = this.dives.length = 0;
        for (const f of this.arena.fighters) f.guard = f.rush = f.shove = f.burn = f.charge = f.posing = null;
    }
    dispose() {
        this.clear();
        this.look.dispose();
        this.root.parent?.remove(this.root);
        for (const m of this.materials) m.dispose();
        for (const m of Object.values(this.shotMesh)) m.geometry.dispose();
        for (const g of Object.values(this.geo)) g.dispose();
        this.wheelGeo?.dispose();
    }
}
