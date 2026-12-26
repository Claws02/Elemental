// ============================================================
// SUBTYPES — lightning, ice, lava and crystal (Training Arena, D-050)
// ============================================================
//
// Most of a subtype's move is an ordinary one (Moves.js): a bolt, a pillar, something out of the sky. Here is what
// is its own:
//   lightning  strike: there at once, and on to whoever is near · field: strikes whoever is inside, and what flies in
//   ice        skate: aside, throwing as you go · blizzard: it adds up, and they freeze (States.js)
//   lava       spill, moat, vent: ground that burns, wherever a move leaves it
//   crystal    gems: stuck in somebody until a blow of anything else breaks them · mirror, cage
// what two of them make (combine, finish), and how all of it looks. The rows are in data/subtypes.js.
//
// Online, each phone does all of this for both, and hurts only its own (Versus.js), as with every move.
// ============================================================
import { THREE } from '../engine/lib.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { lens } from '../engine/Post.js';
import { get as view } from '../engine/Renderer.js';
import { CLASH, MATTER, STEER } from '../data/training.js';
import { GEMS, SHOCK, SUBS } from '../data/subtypes.js';
import { MIST } from './Matter.js';
import { PUFF } from './Bursts.js';
import { Arcs } from './Arcs.js';
import * as Steer from './Steer.js';
import { soaked } from './States.js';

const N = 130, G = 16;                                          // crystals drawn at once · how fast what a vent throws falls (as Moves.js)
const UP = new THREE.Vector3(0, 1, 0), PINK = new THREE.Color(0.62, 0.16, 0.5), BASALT = new THREE.Color(0.05, 0.042, 0.042);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const RAINBOW = [[1, 0.2, 0.2], [1, 0.62, 0.15], [1, 0.95, 0.25], [0.3, 0.95, 0.4], [0.3, 0.6, 1], [0.8, 0.35, 1]];
const rnd = k => (Math.random() - 0.5) * 2 * k;
const round = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; fn(Math.cos(a), Math.sin(a), i, a); } };

/** What a shot of it is drawn as. */
export const lookOf = mv => mv.ice ? 'ice' : mv.sub === 'lava' ? 'earth' : mv.sub === 'crystal' ? 'crystal' : mv.el;
/** Its colour, as light. */
export const glow = (mv, LIT) => SUBS[mv.sub]?.glow ?? LIT[mv.el];
/** Six sides and a point, standing on 0, a metre high. No two sides next to each other are the same, dark at the foot and light at the point, so it reads as cut even where little light falls. */
export const prism = () => {
    const g = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.21, 0.35], [0.19, 0.72], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(), P = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < P.count; i += 3) {
        const side = Math.floor(((Math.atan2(P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2), P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 6.283 + 1) % 1) * 6), k = [1, 0.5, 0.82, 0.42, 0.95, 0.62][side];
        for (let j = 0; j < 3; j++) { const y = P.getY(i + j); c.setRGB(0.34 + y * 0.66, 0.1 + y * y * 0.62, 0.5 + y * 0.42).multiplyScalar(k); col.push(c.r, c.g, c.b); }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
};
export const gemMaterial = () => new THREE.MeshPhongMaterial({ vertexColors: true, emissive: 0x6a1a78, emissiveIntensity: 0.34, transparent: true, opacity: 0.93, flatShading: true, shininess: 140, specular: 0xffe6ff });

export class Subtypes {
    constructor(moves) {
        this.m = moves; this.marks = []; this.n = 0;
        this.arcs = new Arcs(moves.root);
        this.mesh = new THREE.InstancedMesh(prism(), gemMaterial(), N); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 2; moves.root.add(this.mesh);
    }
    get materials() { return [this.arcs.material, this.mesh.material]; }
    get M() { return this.m.M; }
    /** One crystal standing at p along d, `h` long, `w` times as thick. */
    gem(p, d, h, w = 1, turn = 0) { if (this.mesh.count >= N || h < 0.01) return; _q.setFromUnitVectors(UP, _d.copy(d).normalize()); if (turn) _q.multiply(_q2.setFromAxisAngle(UP, turn)); this.mesh.setMatrixAt(this.mesh.count++, _m.compose(p, _q, _s.set(h * w, h, h * w))); }
    flash(p, sub, k = 40, r = 12, secs = 0.3) { Lights.flash({ x: p.x, y: p.y + 0.5, z: p.z }, SUBS[sub].glow, k, r, secs); }

    // ---- lightning -------------------------------------------------------------------------------------------------------

    strike(by, mv, target) {
        if (mv.sky) { const p = target.body.position; this.marks.push({ by, mv, to: target, x: p.x, z: p.z, t: 0, tick: 0 }); this.m.tell(mv, 'travel', 'the sky over them gathers'); return; }
        // Aimed, and a moment later there: whoever is quick enough is gone by then.
        const a = by.hand(new THREE.Vector3()), at = target.at(new THREE.Vector3());
        if (by.blindT > 0) at.add(_a.set(rnd(1.9), rnd(0.5), rnd(1.9)));
        this.arcs.line(a, at, { secs: mv.lag + 0.03, w: 0.07, rough: 0.5 });
        this.m.after(mv.lag, () => { if (!by.alive || by.held) return; by.hand(a); const d = at.clone().sub(a), L = d.length(); if (Steer.led(mv.bend)) Steer.turned(d, mv.bend.x * 0.6, mv.bend.y * 0.2); this._leap(by, mv, a, d.normalize(), Math.min(mv.reach, L + 2)); if (mv.bend) this.m.after(0.14, () => by.alive && mv.bend.on && this.m._flail(by, mv, target)); });
    }
    // From a along d: the first it comes to, and on from there. What sends things back sends this back.
    _leap(by, mv, a, d, L, back = false) {
        const m = this.m, end = m._reach(by, a, d, L, 'air'), D = a.distanceTo(end);
        // A mirror on the way is met before whoever is behind it, whatever the ray made of it.
        const wall = m.walls.find(w => w.mv.mirror && w.t < w.mv.secs && m.enemy(by, w.by) && m._crosses(w, a, _b.copy(a).addScaledVector(d, D + 0.8)));
        let on = null, best = (wall ? Math.min(D, Math.hypot(wall.x - a.x, wall.z - a.z)) : D) + (wall ? 0 : 0.6);
        for (const f of m.foes(by)) { const c = f.at(_a).sub(a), s = c.dot(d); if (s > 0 && s < best && c.addScaledVector(d, -s).length() < 0.75 + f.radius) { best = s; on = f; } }
        if (on) on.at(end); else if (wall) end.copy(a).addScaledVector(d, best);
        this.bolt(a, end, 1, 3); m.clashes.line(by, mv, a, end); m.sound('thunder', 0.8, a);
        m.tell(mv, 'travel', 'there at once'); m.tell(mv, 'aftermath', 'the air smells of it, and the ground is scorched');
        const sends = !on && wall;
        const who = sends ? wall.by : on?.guard?.turns ? on : null;
        if (who && !back) { m.arena.onBlock?.(who, sends ? wall.mv.name : who.guard.name, mv, false); m.tell(mv, 'clash', 'sent back'); this._leap(who, { ...mv, bend: null, chain: null, tag: null, jumps: null }, end.clone(), by.at(_c).sub(end).normalize().clone(), 30, true); return; }
        if (!on) { this.impact(mv, end, 0.7); return; }
        m.hit(by, on, mv.dmg, 'air', { ...mv, dir: d.clone().setY(0).normalize(), push: 3 }); this.impact(mv, end, 0.7, on);
        if (mv.jumps) this.jump(by, mv, on, new Set([on]), mv.jumps.n, mv.jumps.share);
    }
    /** On to the nearest it has not been to; twice as far, to somebody who is wet. */
    jump(by, mv, from, had, n, k) {
        if (n < 1) return;
        const m = this.m, a = from.at(new THREE.Vector3()), R = mv.jumps?.r || 6, f = m.foes(by).filter(q => !had.has(q) && q.at(_b).distanceTo(a) < R * (soaked(q) ? 2 : 1) && !m._shielded(q, a, q.at(_b))).sort((p, q) => p.at(_a).distanceTo(a) - q.at(_b).distanceTo(a))[0];
        if (!f) return;
        had.add(f);
        m.after(0.07, () => { if (!f.alive) return; const b = f.at(new THREE.Vector3()); this.bolt(from.at(a), b, 0.75, 1); m.hit(by, f, mv.dmg * k, 'air', { ...mv, push: 2, dir: b.clone().sub(a).setY(0).normalize() }); m.sound('spark', 0.7, b); this.jump(by, mv, f, had, n - 1, k * 0.8); });
    }
    /** A line of it, as seen: three, one over the other, and its light at both ends. */
    bolt(a, b, k = 1, forks = 2) {
        this.arcs.line(a, b, { secs: 0.24, w: 0.5 * k, forks, rough: 0.9 }); this.arcs.line(a, b, { secs: 0.15, w: 0.3 * k, rough: 1.5 }); this.arcs.line(a, b, { secs: 0.32, w: 0.16 * k, rough: 1.2 });
        this.flash(b, 'lightning', 46 * k, 14, 0.24); this.flash(a, 'lightning', 20 * k, 8, 0.18); lens(b, 1.3 * k, 0.04, { secs: 0.25, ring: true });
    }
    // The mark goes after them; for the last of it, it stays where it is.
    _marks(dt) {
        const m = this.m;
        for (const q of this.marks.slice()) {
            const { mv, by, to } = q, T = mv.delay - mv.lag, S = STEER.fall; q.t += dt;
            if (!by.alive) { this.marks.splice(this.marks.indexOf(q), 1); continue; }
            if (q.t < T && to.alive) { if (Steer.led(mv.bend)) { Steer.drift(by, to, mv.bend, S, _a); q.x += _a.x * dt; q.z += _a.z * dt; } else { const p = to.body.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), s = Math.min(d, 4.4 * dt); if (d > 0.01) { q.x += dx / d * s; q.z += dz / d * s; } } }
            const y = Ground.height(q.x, q.z), k = Math.min(1, q.t / mv.delay);
            if ((q.tick -= dt) <= 0) { q.tick = 0.09; m.g.juice.ring({ x: q.x, y, z: q.z }, SUBS.lightning.rune, mv.r * (1.35 - 0.35 * k), 0.16); }
            round(3, (c, s, i) => this.arcs.held(_a.set(q.x + c * mv.r * 0.8, y + 0.1, q.z + s * mv.r * 0.8), _b.set(q.x + c * 0.4, y + 7 + i, q.z + s * 0.4), 700 + i, 0.05 + 0.05 * k, 1, 0.25 + 0.4 * k));
            if (Math.random() < dt * 30) m.P.mist?.spawn({ x: q.x + rnd(2), y: y + 9 + rnd(0.6), z: q.z + rnd(2), vx: rnd(1), vy: 0, vz: rnd(1), max: 0.6, s0: 1.2, s1: 2.6, c0: 0x4a4460, c1: 0x363048 });
            if (q.t < mv.delay) continue;
            this.marks.splice(this.marks.indexOf(q), 1); this.fall(by, mv, { x: q.x, y, z: q.z });
        }
    }
    /** Out of the sky, on (x, z): everybody within r, unless there is a roof over them. */
    fall(by, mv, p, k = 1) {
        const m = this.m, sky = new THREE.Vector3(p.x + rnd(1.5), p.y + 15, p.z + rnd(1.5)), at = new THREE.Vector3(p.x, p.y + 0.1, p.z);
        const w = m.walls.find(w => m.enemy(by, w.by) && w.t < w.mv.secs && !w.line && m.above._under(w, p.x, p.z));
        // A wall leans over whoever is behind it: it has the blow.
        if (w) { at.y = w.y + w.H; w.bent = true; w.roof = Math.max(w.roof || 0, 0.7); m.clashes.wear(w, m.clashes._of({ ...mv, big: 1 }), at); m.arena.onBlock?.(w.by, w.mv.name, mv, true); }
        this.arcs.line(sky, at, { secs: 0.34, w: 1.1 * k, forks: 4, rough: 0.8 }); this.arcs.line(sky, at, { secs: 0.2, w: 0.6 * k, rough: 1.4 }); this.arcs.line(sky, at, { secs: 0.45, w: 0.3 * k, rough: 1.1 });
        if (!w) for (const f of m.foes(by)) { const q = f.body.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < mv.r + f.radius && q.y - p.y < 7) m.hit(by, f, mv.dmg * (1 - 0.35 * d / mv.r), 'air', { ...mv, dir: _b.set(q.x - p.x, 0, q.z - p.z).normalize().clone(), push: 5 }); }
        m._area(by, mv, q => Math.hypot(q.x - p.x, q.z - p.z) < mv.r && q.y - p.y < 3, at);
        this.impact(mv, at, mv.r); this.flash(at, 'lightning', 90 * k, 22, 0.35); m.g.juice.shake(0.55 * k, at); m.sound('thunder', 1, at);
        m.tell(mv, 'impact', 'the ground jumps'); m.tell(mv, 'aftermath', 'scorched, and smoking');
    }
    // Something of theirs in it, or them: from the nearest of it, at once.
    _field(q, dt) {
        const m = this.m, F = q.mv.field, r = q.mv.r, k = Math.min(1, q.t * 4) * Math.min(1, (q.mv.secs - q.t) * 3), y = q.y + 0.9, near = p => { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1; return q.mv.storm ? new THREE.Vector3(q.x + rnd(1), q.y + 3.6, q.z + rnd(1)) : new THREE.Vector3(q.x + dx / d * Math.min(d, 1.5), y, q.z + dz / d * Math.min(d, 1.5)); };
        q.beat = (q.beat ?? 0.15) - dt; q.zap = (q.zap || 0) - dt;
        if (q.beat <= 0) {
            const f = m.foes(q.by).filter(f => { const p = f.body.position; return Math.hypot(p.x - q.x, p.z - q.z) < r + f.radius && p.y - q.y < 6 && !m._shielded(f, _a.set(q.x, y, q.z), f.at(_b)); }).sort((a, b) => Math.hypot(a.body.position.x - q.x, a.body.position.z - q.z) - Math.hypot(b.body.position.x - q.x, b.body.position.z - q.z))[0];
            if (f) { q.beat = F.every; const b = f.at(new THREE.Vector3()); this.bolt(near(b), b, 0.6, 1); m.hit(q.by, f, F.dmg * (q.mv.power || 1), 'air', { name: q.mv.name, sub: 'lightning', tag: q.mv.tag, chain: q.mv.chain, push: 3, dir: _b.set(b.x - q.x, 0, b.z - q.z).normalize().clone() }); m.sound('spark', 0.8, b); m.tell(q.mv, 'impact', 'strikes whoever comes near'); }
        }
        if (q.zap <= 0 && !q.mv.storm) for (const s of m.shots) if (!s.dead && s.t >= 0 && m.enemy(s.by, q.by) && Math.hypot(s.p.x - q.x, s.p.z - q.z) < r * 0.8 && s.p.y - q.y < 5) { q.zap = 0.22; this.bolt(near(s.p), s.p.clone(), 0.4, 0); if (s.r < CLASH.heavy) { s.dead = true; m.arena.onBlock?.(q.by, q.mv.name, s.mv, s.v.y < -6); } else s.mv = { ...s.mv, dmg: s.mv.dmg * 0.7 }; m.sound('spark', 0.6, s.p); break; }
        if (q.mv.storm) {
            for (let i = 0; i < 16; i++) { const a = i * 2.4 + this.M.t * (i % 2 ? 0.9 : -0.7), u = r * (0.15 + 0.7 * ((i * 0.618) % 1)); this.M.veil(_a.set(q.x + Math.cos(a) * u, q.y + 3.7 + 0.4 * Math.sin(i * 1.7 + this.M.t), q.z + Math.sin(a) * u), _b.set(-Math.sin(a) * 1.1, 0.1, Math.cos(a) * 1.1), 1.35 * k, 0.95 * k, 0, i * 0.23); }
            if (Math.random() < dt * 24) { const a = Math.random() * 6.283, u = Math.sqrt(Math.random()) * r; m.P.mist?.spawn({ x: q.x + Math.cos(a) * u, y: q.y + 3.6, z: q.z + Math.sin(a) * u, vx: 0, vy: 0, vz: 0, max: 0.7, s0: 0.9, s1: 1.7, c0: 0x3c3440, c1: 0x2a2430 }); }
        } else {
            // Six sparks going round, a crooked line from each to the next.
            const w = (q.mv.way || 1) * -this.M.t * 3.2, R = 1.5 + 0.12 * Math.sin(this.M.t * 9), at = (i, o) => { const a = w + i / 6 * 6.283; return o.set(q.x + Math.cos(a) * R, y + 0.35 * Math.sin(a * 2 + i), q.z + Math.sin(a) * R); };
            for (let i = 0; i < 6; i++) this.arcs.held(at(i, _a), at(i + 1, _b), 40 + i, 0.17 * k, 1.5, k);
            if ((q.ring = (q.ring || 0) - dt) <= 0) { q.ring = 0.5; m.g.juice.ring({ x: q.x, y: q.y, z: q.z }, SUBS.lightning.rune, r, 0.5); }
            if (Math.random() < dt * 9) { const a = Math.random() * 6.283; this.arcs.line(at(i6(), _a), _b.set(q.x + Math.cos(a) * r * 0.8, q.y + 0.05, q.z + Math.sin(a) * r * 0.8), { secs: 0.12, w: 0.12 }); }
        }
        Lights.hold(q, { x: q.x, y: q.y + 1.4, z: q.z }, SUBS.lightning.glow, 20 * k, 9);
    }
    /** Swung across (Moves._sweepsOn): from the hand to its end, and what it leaves hanging. */
    swinging(w, hand, d, R, dt) {
        const e = _c.copy(hand).addScaledVector(d, R), k = Math.sqrt(w.mv.power || 1); e.y = Math.max(Ground.height(e.x, e.z) + 0.15, e.y);
        this.arcs.held(hand, e, 90, 0.42 * k, 1.1); this.arcs.held(hand, e, 91, 0.2 * k, 1.8);
        if ((w.arc = (w.arc || 0) - dt) <= 0) { w.arc = 0.05; this.arcs.line(hand, e, { secs: 0.2, w: 0.26 * k, forks: 1, rough: 1.3 }); this.m.P.ember?.spawn({ x: e.x, y: e.y, z: e.z, vx: rnd(3), vy: 3, vz: rnd(3), max: 0.4, s0: 0.09, s1: 0.02 }); }
        Lights.hold(w, _a.copy(hand).addScaledVector(d, R * 0.6), SUBS.lightning.glow, 30, 11);
    }

    // ---- lava ----------------------------------------------------------------------------------------------------------------

    /** Some of it left lying at p. */
    spill(by, mv, p, S = mv.spill) {
        if (Ground.water(p.x, p.z) || p.y - Ground.height(p.x, p.z) > 3) return;
        this.m.zone(by, { kind: 'zone', el: 'fire', sub: 'lava', lava: true, drags: true, name: mv.name, r: S.r, secs: S.secs, dps: S.dps * (mv.power || 1), tag: mv.tag, chain: mv.chain, tale: null, power: mv.power, shared: S.shared }, p.x, p.z);
    }
    /** Round whoever called it. */
    moat(by, mv, at) { const T = { ...mv.moat, shared: new Map() }; round(T.n, (c, s, i) => this.m.after(i * 0.02, () => this.spill(by, mv, { x: at.x + c * T.out, y: at.y, z: at.z + s * T.out }, T))); }
    // Out of the top of it, at whoever is nearest.
    _vent(q, dt) {
        const m = this.m, V = q.mv.vent, B = V.bolt, k = Math.min(1, q.t * 5), top = new THREE.Vector3(q.x, q.y + 1.65 * k, q.z), M = this.M;
        q.beat = (q.beat ?? 0.45) - dt;
        if (q.beat <= 0 && q.t < q.mv.secs - 0.3) {
            const f = m.foes(q.by).sort((a, b) => a.at(_a).distanceTo(top) - b.at(_b).distanceTo(top))[0];
            if (f && f.at(_a).distanceTo(top) < 20) {
                q.beat = V.every; const p = m._aim(top, f, B.speed, q.by.lead ?? 1).sub(top), far = p.length(), v = p.normalize().multiplyScalar(B.speed); v.y += G * far / B.speed / 2;
                m.shot({ by: q.by, to: f, mv: { ...B, el: 'fire', sub: 'lava', name: q.mv.name, dmg: B.dmg * (q.mv.power || 1), tag: q.mv.tag, chain: q.mv.chain, tale: q.mv.tale }, look: 'earth', hot: 1, p: top.clone(), v, g: G, r: B.r, life: 2.4 });
                q.puff = 0.18; m.sound('boom', 0.45, q); this.flash(top, 'lava', 26, 8);
            }
        }
        // A cone of black stone, open at the top, and lava down the side of it.
        const rock = (r, y, h, turn) => (c, s, i) => M.clod(_m.compose(_a.set(q.x + c * r, q.y + y * k, q.z + s * r), _q.setFromAxisAngle(UP, i * turn), _s.set(h, h * 1.15, h).multiplyScalar(k)), BASALT);
        round(9, rock(0.86, 0.15, 0.5, 1.7)); round(7, rock(0.56, 0.68, 0.42, 2.3)); round(5, rock(0.32, 1.16, 0.29, 1.1));
        M.stone(_a.set(q.x, q.y + 1.26 * k, q.z), _q.setFromAxisAngle(UP, M.t), 0.27 * k, 1); round(3, (c, s, i, a) => { const x = Math.cos(a + q.seed * 6), z = Math.sin(a + q.seed * 6); for (let j = 0; j < 4; j++) M.stone(_a.set(q.x + x * (0.42 + j * 0.24), q.y + (1.2 - j * 0.34) * k, q.z + z * (0.42 + j * 0.24)), _q.setFromAxisAngle(UP, j + i), 0.17 * k, 1); }); q.puff = Math.max(0, (q.puff || 0) - dt);
        for (let i = 0; i < 3; i++) M.stand(q.x + rnd(0.1), q.y + 1.25 * k, q.z + rnd(0.1), (0.9 + q.puff * 8) * k, 0.8, 1.1, 1, i * 0.3 + M.t * 0.1);
        if (Math.random() < dt * (7 + q.puff * 90)) M.chunk(top, _b.set(rnd(2.4), 4 + Math.random() * 3, rnd(2.4)), 0.07 + Math.random() * 0.06, { hot: 1, rest: 1.5 });
        if (Math.random() < dt * 8) m.g.fx.smoke?.spawn({ x: top.x, y: top.y + 0.6, z: top.z, vx: rnd(0.3), vy: 1.6, vz: rnd(0.3), max: 1.2, s0: 0.35, s1: 1.4 });
        Lights.hold(q, top, SUBS.lava.glow, 22 * k, 8);
    }

    // ---- ice -------------------------------------------------------------------------------------------------------------------

    /** Aside, a little toward them, on ice that is there as they come to it. */
    skate(by, mv, target, to) {
        const w = mv.way || 1, d = new THREE.Vector3(-to.z * w + to.x * 0.22, 0, to.x * w + to.z * 0.22).normalize(), S = mv.shards;
        if (Steer.led(mv.bend) && mv.bend.y < -0.3) d.addScaledVector(to, -0.6).normalize();
        this.m._rush(by, { ...mv, away: false }, target, to, d);
        this.m.after(0.14, () => { if (!by.alive || by.held) return; by.face(target.at(_a).sub(by.at(_b)).setY(0).normalize()); this.m._bolt(by, { ...S, el: 'water', sub: 'ice', id: null, dmg: S.dmg * (mv.power || 1), name: mv.name, tag: mv.tag, chain: mv.chain, tale: mv.tale, way: w, power: mv.power, bend: mv.bend }, target); });
    }
    _blizzard(q, dt) {
        const M = this.M, r = q.mv.r, k = Math.min(1, q.t * 4) * Math.min(1, (q.mv.secs - q.t) * 3), way = q.mv.way || 1;
        M.whirl(q.x, q.y, q.z, r * 0.8, 3.2 * k, k, dt, { kind: MIST, wide: 1, n: 22, way });
        for (let i = 0; i < 80 * dt + Math.random(); i++) { const a = Math.random() * 6.283, u = r * Math.sqrt(Math.random()), c = Math.cos(a), s = Math.sin(a); this.m.P.mist?.spawn({ x: q.x + c * u, y: q.y + 0.2 + Math.random() * 3, z: q.z + s * u, vx: s * 6 * way, vy: -0.8, vz: -c * 6 * way, max: 0.5, s0: 0.11, s1: 0.07, c0: 0xffffff, c1: 0xe4f4ff }); }
        for (let i = 0; i < 9; i++) { const a = i * 0.698 - M.t * 3.4 * way, u = r * (0.45 + 0.5 * ((i * 0.618) % 1)); M.ice(_m.compose(_a.set(q.x + Math.cos(a) * u, q.y + 0.5 + (i % 4) * 0.55, q.z + Math.sin(a) * u), _q.setFromAxisAngle(_b.set(1, i, 0.4).normalize(), M.t * 5 + i), _s.set(0.07, 0.16, 0.07)), k); }
        if ((q.cold = (q.cold || 0) - dt) <= 0) { q.cold = 0.4; const a = Math.random() * 6.283; this.m.look.spike('ice', q.x + Math.cos(a) * r * 0.9, q.z + Math.sin(a) * r * 0.9, 0.7, { hold: 0.9 }); }
    }

    // ---- crystal -----------------------------------------------------------------------------------------------------------------

    /** `n` more of them in `to`, and all of them as long again. */
    stick(by, to, n) {
        if (to.guard || !to.alive) return;
        const g = to.gems ||= { n: 0, at: [] }; g.by = by; g.t = GEMS.secs;
        for (let i = 0; i < n && g.n < GEMS.most; i++, g.n++) { const a = g.n * 2.1 + rnd(0.5); g.at.push({ a, y: 0.15 - (g.n % 3) * 0.32 + rnd(0.08), up: 0.35 + rnd(0.3), h: 0.52 + Math.random() * 0.2, t: 0 }); }
        this.m.sound('crystal', 0.6, to.body.position);
    }
    /** A blow of anything else: they all go. → how much worse that makes it */
    crack(by, to, o) {
        const g = to.gems, p = to.at(new THREE.Vector3()), k = o.power || 1; to.gems = null;
        this.shatter(p, 5 + g.n * 3, 5); this.flash(p, 'crystal', 30, 9); this.m.sound('shatter', 1, p); this.m.g.juice.flare(p, SUBS.crystal.glow, 1 + g.n * 0.25);
        this.m.arena.onCrack?.(by, to, g.n);
        return g.n * GEMS.dmg * k;
    }
    shatter(p, n, v) { for (let i = 0; i < n; i++) this.M.chunk({ x: p.x + rnd(0.3), y: p.y + rnd(0.5), z: p.z + rnd(0.3) }, _b.set(rnd(v), 1.5 + Math.random() * v * 0.7, rnd(v)), 0.05 + Math.random() * 0.09, { tint: PINK, rest: 1.6 }); this.m.g.juice.crystals(p, Math.round(n * 0.6), 0xffd0f4, 0xff6fd0); }
    _cage(q, dt) {
        const u = Math.min(1, q.t / q.mv.secs), r = q.mv.r * (1 - 0.6 * u), up = Math.min(1, q.t * 5);
        round(9, (c, s, i) => this.gem(_a.set(q.x + c * r, q.y - 0.1, q.z + s * r), _b.set(-c * (0.25 + 0.5 * u), 1, -s * (0.25 + 0.5 * u)), (1.9 + 0.5 * Math.sin(i * 2.4)) * up, 1.05, i));
        Lights.hold(q, { x: q.x, y: q.y + 0.8, z: q.z }, SUBS.crystal.glow, 14, 7);
    }
    /** A wall of it, each piece up after the one beside it: from the side the thumb came from. */
    mirror(w, sink) {
        const W = w.mv.wide, n = Math.max(2, Math.round(W / 0.48)), way = w.mv.way || 1, left = Math.max(0, w.hp / w.full);
        for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W, late = (way > 0 ? i : n - 1 - i) * 0.03, h = Math.max(0, Math.min(1, (w.t - late) * 8)) * sink; if (h > 0) this.gem(_a.set(w.x + w.d.z * u, w.y - 0.1, w.z - w.d.x * u), _b.set(w.d.z * 0.1 * Math.sin(i * 2) + (1 - left) * 0.2 * Math.sin(i * 5), 1, -w.d.x * 0.1 * Math.sin(i * 2)), w.H * (1 + 0.16 * Math.sin(i * 2.7 + w.seed)) * h, 0.86, Math.atan2(w.d.x, w.d.z) + i); }
    }

    // ---- wherever a move of theirs goes, as the others do (Moves.js asks) ----------------------------------------------------------

    /** One going up under them, `u` of the way there. */
    swell(mv, p, r, u) {
        const m = this.m;
        if (mv.sub === 'lightning') { this.arcs.line({ x: p.x + rnd(r), y: p.y, z: p.z + rnd(r) }, { x: p.x + rnd(r), y: p.y + 0.3 + u, z: p.z + rnd(r) }, { secs: 0.14, w: 0.12 }); m.sound('spark', 0.25, p); }
        else if (mv.sub === 'crystal') m.look.spike('crystal', p.x + rnd(r * 0.8), p.z + rnd(r * 0.8), 0.3 + u * 0.3, { hold: 0.3 });
        else { m.P.mist?.spawn({ x: p.x, y: p.y + 0.1, z: p.z, vx: rnd(1), vy: 0.3, vz: rnd(1), max: 0.6, s0: 0.3, s1: 0.9, c0: 0xdff6ff }); }
    }
    /** …and there. */
    risen(mv, x, y, z, r, high) {
        const m = this.m, p = { x, y: y + 0.4, z };
        if (mv.sub === 'lightning') { for (let i = 0; i < 4; i++) { const c = rnd(r * 0.6), s = rnd(r * 0.6); this.arcs.line({ x: x + c, y, z: z + s }, { x: x + c * 1.6 + rnd(0.5), y: y + high, z: z + s * 1.6 + rnd(0.5) }, { secs: 0.24 + i * 0.05, w: i ? 0.3 : 0.8, forks: 2 }); } m.sound('thunder', 0.8, p); this.impact(mv, new THREE.Vector3(x, y + 0.1, z), r); }
        else if (mv.sub === 'crystal') { m.look.spike('crystal', x, z, 2.5, { hold: 1.6 }); m.look.crown('crystal', x, z, r * 0.42, 6, 1.7, { hold: 1.5 }); m.look.crown('crystal', x, z, r * 0.8, 9, 1, { hold: 1.3, wait: 0.05 }); m.g.elementFx.plates.burst(x, z, 0.8); m.g.juice.flare({ x, y: y + 1, z }, SUBS.crystal.glow, 1.6); m.sound('crystal', 1, p); }
        else { m.look.spike('ice', x, z, 2.1, { hold: 1.3 }); m.look.crown('ice', x, z, r * 0.6, 6, 1.4, { hold: 1.2 }); this.M.pool(x, z, r * 1.05, { kind: 'ice', secs: MATTER.frost }); for (let i = 0; i < 6; i++) m.P.mist?.spawn({ x: x + rnd(r), y: y + 0.3, z: z + rnd(r), vx: rnd(1.5), vy: 0.6, vz: rnd(1.5), max: 0.9, s0: 0.4, s1: 1.3, c0: 0xdff6ff }); m.sound('freeze', 0.6, p); }
        this.flash(p, mv.sub, 26, 9, 0.35);
        m.tell(mv, 'impact', 'up out of the ground'); m.tell(mv, 'aftermath', { lightning: 'the ground is scorched', crystal: 'crystals stand there a while', ice: 'the ground is slick' }[mv.sub]);
    }
    /** It gets there. → true: drawn (what it leaves alone, its element draws) */
    impact(mv, p, r, on = null) {
        const m = this.m, f = m._foot(p), low = p.y - f.y < 1.4;
        if (mv.sub === 'lightning') {
            for (let i = 0; i < 4 + r * 2; i++) { const a = Math.random() * 6.283, l = 0.6 + r * (0.5 + Math.random() * 0.7); this.arcs.line(p, { x: p.x + Math.cos(a) * l, y: low ? f.y + 0.06 : p.y + rnd(l), z: p.z + Math.sin(a) * l }, { secs: 0.12 + Math.random() * 0.16, w: 0.14 + r * 0.05, rough: 1.4 }); }
            for (let i = 0; i < 8 + r * 5; i++) m.P.ember?.spawn({ x: p.x, y: p.y + 0.1, z: p.z, vx: rnd(5), vy: 1.5 + Math.random() * 4, vz: rnd(5), max: 0.5, s0: 0.09, s1: 0.02 });
            if (low) m.story.stain(f, 'scorch', 0.6 + r * 0.7); if (r > 1.2) { m.story._dust(f, 10, 2.4); this.M.puffs.burst(PUFF.dust, f, 8, 0.5, 5, 0.5, { flat: 0.9 }); }
            lens(p, 1 + r, 0.05, { secs: 0.3, ring: true }); m.tell(mv, 'impact', 'cracks, and jumps off them');
            // Water has it at once, all of it.
            for (const q of this.M.pools) if ((q.kind === 'water' || q.kind === 'mud') && Math.hypot(q.x - p.x, q.z - p.z) < q.r + r) round(5, (c, s) => this.arcs.line({ x: q.x, y: f.y + 0.06, z: q.z }, { x: q.x + c * q.r, y: f.y + 0.06, z: q.z + s * q.r }, { secs: 0.3, w: 0.12 }));
            return true;
        }
        if (mv.sub === 'crystal') { this.shatter(p, Math.round(3 + r * 4), 2.5 + r); if (low && !on) m.look.crown('crystal', p.x, p.z, 0.3, 3, 0.7, { hold: 0.9 }); this.flash(p, 'crystal', 12, 6); m.tell(mv, 'impact', on ? 'sticks' : 'breaks'); m.tell(mv, 'aftermath', 'splinters that catch the light'); return true; }
        if (mv.sub === 'lava') this.M.shatter(p, Math.round(4 + r * 4), 0.2, 3 + r, null, 1);
        return false;
    }
    /** A crystal in the air. */
    shot(s) { const r = s.r * (s.t < 0 ? 0.4 + 0.6 * (1 + s.t / MATTER.gather) : 1); _c.copy(s.v).normalize(); this.gem(_a.copy(s.p).addScaledVector(_c, -r * 2.6), _c, r * 5.2, 1.15, s.spin + s.t * 8); if (Math.random() < 0.25) this.m.P.mist?.spawn({ x: s.p.x, y: s.p.y, z: s.p.z, vx: rnd(0.3), vy: 0.2, vz: rnd(0.3), max: 0.35, s0: 0.1, s1: 0.03, c0: 0xffc4f0, c1: 0xff8ae0 }); this.m.tell(s.mv, 'travel', 'turns, and catches the light'); }
    /** A zone of one of them begins: what lies there. → its pool */
    laid(q) {
        const { mv, x, z } = q, P = (r, o) => this.M.pool(x, z, r, { secs: mv.secs, ...o });
        this.m.tell(mv, 'travel', { lightning: 'goes round, crackling', ice: 'snow, going round', lava: 'the ground melts', crystal: 'they come up in a ring' }[mv.sub]);
        this.m.after(0.35, () => this.m.tell(mv, 'impact', { lightning: 'strikes whoever comes near', ice: 'whoever is in it goes stiff', lava: 'burns whoever stands on it', crystal: 'closes' }[mv.sub]));
        if (mv.sub === 'lightning') { this.m.sound('spark', 1, q); return null; }
        if (mv.sub === 'ice') { this.m.sound('freeze', 0.8, q); return P(mv.r, { kind: 'ice', secs: mv.secs + 2 }); }
        if (mv.sub === 'crystal') { this.m.sound('crystal', 1, q); this.m.g.elementFx.plates.burst(x, z, 0.7); return null; }
        if (mv.vent) { this.m.g.elementFx.plates.burst(x, z, 1); this.m.story._dust(q, 12, 2.2); this.m.sound('rise', 1, q); }
        else this.m.sound('hiss', 0.6, q);
        return P(mv.r * (mv.vent ? 1.35 : 1), { kind: 'lava' });
    }
    /** Every frame of it. */
    inside(q, dt) {
        if (q.mv.field) this._field(q, dt); else if (q.mv.vent) this._vent(q, dt); else if (q.mv.cage) this._cage(q, dt); else if (q.mv.sub === 'ice') this._blizzard(q, dt);
        else this.m._inside(q, dt);
    }
    /** It is over. */
    closing(q) {
        const m = this.m, p = new THREE.Vector3(q.x, q.y + 0.6, q.z);
        if (q.mv.cage) { for (const f of m.foes(q.by)) { const b = f.body.position; if (Math.hypot(b.x - q.x, b.z - q.z) < q.mv.r * 0.75 + f.radius && b.y - q.y < 2) { m.hit(q.by, f, 6 * (q.mv.power || 1), 'earth', { name: q.mv.name, sub: 'crystal', gems: q.mv.gems, tag: q.mv.tag, chain: q.mv.chain, dir: new THREE.Vector3() }); m.states.root(f, q.mv.roots); } } m.look.crown('crystal', q.x, q.z, 0.75, 9, 1.5, { hold: q.mv.roots, dx: 0, dz: 0 }); m.sound('crystal', 1, p); }
        else if (q.mv.vent) { this.M.shatter(p, 12, 0.35, 3, null, 0.5); m.story._dust(q, 10, 2); this.M.pool(q.x, q.z, 1.2, { kind: 'mud', secs: 2 }); }
        else if (q.mv.sub === 'ice') m.story.steam(p, 3);
        m.tell(q.mv, 'aftermath', { lightning: 'the last of it runs into the ground', ice: 'the ground is slick', lava: 'it goes black, and cracks', crystal: 'their feet are held' }[q.mv.sub]);
    }

    // ---- two of them ------------------------------------------------------------------------------------------------------------------

    /** What a pair does that no pair of the first six did (data SUBCOMBOS), and how each looks. Moves._combine has done the harm to `to`. */
    combine(c, by, to, p, foot, k) {
        const m = this.m, S = m.states, L = m.look, M = this.M, out = f => { const q = f.body.position; return _d.set(q.x - by.body.position.x, 0, q.z - by.body.position.z).normalize().clone(); };
        if (c.push) for (const f of m.foes(by)) if (f === to || f.at(_a).distanceTo(p) < c.r) if (!f.guard) { const d = out(f); f.shove = { x: d.x * c.push, z: d.z * c.push, t: 0.22 }; }
        if (c.burns && !to.held) to.burn = { by, t: c.burns, tick: 0.5 };
        if (c.gems) this.stick(by, to, c.gems);
        if (c.shock) for (const f of m.foes(by)) if (f === to || (soaked(f) && f.at(_a).distanceTo(p) < c.r)) { S.hold(f, 'shocked', c.shock, { by }); if (f !== to) this.bolt(p, f.at(new THREE.Vector3()), 0.8, 1); }
        if (c.storm) m.zone(by, { ...c.storm, kind: 'zone', el: 'air', sub: 'lightning', storm: true, name: c.name, power: k }, p.x, p.z);
        if (c.glass) { for (const [r, n, h, w] of [[0.6, 7, 1.7, 0], [c.r * 0.7, 13, 1.2, 0.07]]) L.crown(c.glass > 1 ? 'earth' : 'ice', p.x, p.z, r, n, h, { wait: w, hold: 1.1 }); m.sound('shatter', 1, p); }
        if (c.name === 'Thunderclap' || c.name === 'Thundercrack') { round(9, (x, z) => this.arcs.line(p, { x: p.x + x * c.r, y: foot.y + 0.3, z: p.z + z * c.r }, { secs: 0.26, w: 0.3 })); M.gust(p, c.r, 9, null, m.arena.fighters); M.blast(p, c.r, 12, 0.36); m.story._dust(foot, 16, 4); lens(p, c.r * 0.9, 0.07, { secs: 0.4, ring: true }); m.sound('thunder', 1, p); }
        if (c.name === 'Thundercrack') { if (to.held?.kind === 'frozen') S.free(to, 'shattered', null, !!to.net); M.shatter(p, 18, 0.35, 7, null, 0, { ice: true, rest: 2.5 }); m.g.juice.crystals(p, 18); }
        if (c.name === 'Live Water') { M.pool(p.x, p.z, 3, { secs: 5 }); M.crown(foot, 2.2, 2.4); round(9, (x, z, i) => { this.arcs.line({ x: p.x + x * 0.3, y: foot.y + 0.15, z: p.z + z * 0.3 }, { x: p.x + x * 3.3, y: foot.y + 0.15, z: p.z + z * 3.3 }, { secs: 0.6, w: 0.3 }); if (i % 3 === 0) this.arcs.line({ x: p.x + x * 1.9, y: foot.y + 0.1, z: p.z + z * 1.9 }, { x: p.x + x * 0.4, y: foot.y + 3.2, z: p.z + z * 0.4 }, { secs: 0.4, w: 0.3 }); }); m.sound('thunder', 0.8, p); }
        if (c.name === 'Deep Freeze') { M.pool(p.x, p.z, 3.4, { kind: 'ice', secs: 7 }); L.crown('ice', p.x, p.z, 2.2, 16, 1.5, { wait: 0.1, hold: 1.8 }); m.sound('freeze', 1, p); }
        if (c.name === 'Magma Burst' || c.name === 'Black Glass') { m.story.column('fire', foot.x, foot.y, foot.z, 1.2, 5, 0.7); M.shatter(p, 16, 0.3, 7, null, 1); m.sound('boom', 1, p); }
        if (c.name === 'Magma Burst') this.spill(by, { name: c.name, power: k }, foot, { r: 1.8, secs: 2.6, dps: 8 });
        if (c.name === 'Black Glass') m.story.steam(p, 14);
        if (c.name === 'Geode' || c.name === 'Crystal Bomb') { this.shatter(p, 22, 8); L.crown('crystal', p.x, p.z, 0.8, 9, 1.8, { hold: 1 }); M.blast(p, 2.4, 10, 0.34); lens(p, 2.6, 0.05, { secs: 0.4, ring: true }); m.sound('shatter', 1, p); }
        if (c.name === 'Crystal Bomb') { m.story.impact({}, 'fire', p, 1.8); m.sound('boom', 1, p); }
        if (c.name === 'Diamond Dust') { L.crown('ice', p.x, p.z, 1.5, 9, 1.5, { hold: 0.9 }); L.crown('crystal', p.x, p.z, 0.8, 7, 2, { wait: 0.06, hold: 0.9 }); for (let i = 0; i < 80; i++) { const [r, g, b] = RAINBOW[i % 6], tint = new THREE.Color(0.45 + r * 0.55, 0.45 + g * 0.55, 0.45 + b * 0.55).getHex(); m.P.mist?.spawn({ x: p.x + rnd(2), y: p.y + rnd(1.3), z: p.z + rnd(2), vx: rnd(1), vy: 0.5, vz: rnd(1), max: 0.9 + Math.random() * 0.8, s0: 0.16, s1: 0.04, c0: 0xffffff, c1: tint }); } this.shatter(p, 16, 5); m.g.juice.crystals(p, 26); m.sound('chime', 1, p); }
        if (c.name === 'Prism') { L.spike('crystal', p.x, p.z, 3.4, { hold: 0.8 }); this.shatter(p, 14, 5); for (let i = 0; i < c.beams; i++) { const e = view().camera.position, a = Math.atan2(e.z - p.z, e.x - p.x) + (i + 0.5) / c.beams * 6.283, r = i % 5 ? 7 : 4; this.arcs.line({ x: p.x, y: foot.y + 2.2, z: p.z }, { x: p.x + Math.cos(a) * r, y: foot.y + 0.4 + (i % 3) * 1.5, z: p.z + Math.sin(a) * r }, { secs: 0.75, w: 0.85, rough: 0.03, tint: RAINBOW[i % 6] }); } for (const f of m.foes(by)) if (f !== to && f.at(_a).distanceTo(p) < c.r) this.bolt(p, f.at(new THREE.Vector3()), 0.9, 1); m.sound('shatter', 1, p); m.sound('thunder', 0.8, p); }
    }
    /** A pair ended with a swipe down, one of the two of their own (data SUBFINISH). */
    finish(F, els, by, mv, to) {
        const m = this.m, k = mv.power || 1, p = m._foot(to.body.position), sub = F.as === 'gem' ? 'crystal' : 'lightning', row = { ...F, kind: 'strike', el: sub === 'crystal' ? 'earth' : 'air', sub, dmg: F.dmg * k, power: 1, tag: mv.tag, tale: mv.tale, chain: null };
        m.arena.onCombo?.(F.name, by, to, els); m.tell(mv, 'travel', F.name); m.tell(mv, 'clash', F.name);
        m.g.juice.ring(p, SUBS[sub].rune, F.r, 0.3);
        if (F.as === 'thunder') { for (let i = 0; i < F.n; i++) m.after(0.2 + i * F.every, () => { const q = to.alive ? to.body.position : p; this.fall(by, { ...row, fells: i === F.n - 1 ? 1 : 0 }, { x: q.x + rnd(0.5), y: Ground.height(q.x, q.z), z: q.z + rnd(0.5) }, 0.8); }); return; }
        // One as big as a house, point down.
        this.drops ||= []; this.drops.push({ by, row, x: p.x, y: p.y, z: p.z, t: 0, secs: 0.42 });
    }
    _drops(dt) {
        const m = this.m;
        for (const d of (this.drops || []).slice()) {
            d.t += dt; const u = Math.min(1, d.t / d.secs), y = d.y + 3.4 + 9 * (1 - u * u);
            this.gem(_a.set(d.x, y, d.z), _b.set(0, -1, 0), 3.4, 1.15, d.t * 3);
            if (u < 1) continue;
            this.drops.splice(this.drops.indexOf(d), 1); const p = new THREE.Vector3(d.x, d.y + 0.5, d.z);
            for (const f of m.foes(d.by)) { const q = f.body.position, l = Math.hypot(q.x - d.x, q.z - d.z); if (l < d.row.r + f.radius && q.y - d.y < 4) m.hit(d.by, f, d.row.dmg * (1 - 0.3 * l / d.row.r), 'earth', { ...d.row, dir: _b.set(q.x - d.x, 0, q.z - d.z).normalize().clone(), push: 6 }); }
            this.shatter(p, 30, 8); m.look.crown('crystal', d.x, d.z, 1.3, 12, 1.8, { hold: 1.2 }); m.g.elementFx.plates.burst(d.x, d.z, 1); m.story._dust(p, 14, 3); m.g.juice.shake(0.6, p); this.flash(p, 'crystal', 50, 14); m.sound('slam', 1, p); m.sound('shatter', 1, p); m.tell(d.row, 'impact', 'comes down');
        }
    }

    // ---- every frame ---------------------------------------------------------------------------------------------------------------------

    begin() { this.mesh.count = 0; }
    update(dt) {
        this._marks(dt); this._drops(dt);
        for (const f of this.m.arena.fighters) {
            if (!f.alive) { f.gems = null; continue; }
            const g = f.gems, c = f.casting?.mv, p = f.at(new THREE.Vector3());
            if (g) {
                if ((g.t -= dt) <= 0) { f.gems = null; this.shatter(p, g.n * 2, 1.5); }
                else for (const q of g.at) { q.t += dt; const a = q.a + f.facing, x = Math.sin(a), z = Math.cos(a), h = q.h * Math.min(1, q.t * 7) * Math.min(1, g.t * 4); this.gem(_a.set(p.x + x * 0.2, p.y + q.y, p.z + z * 0.2), _b.set(x, q.up, z), h, 1.1, q.a); }
            }
            if (f.hero && this.charged && !c) this._ready(f, dt);
            if (c?.sub) this._made(f, c, 1 - Math.max(0, f.casting.t) / f.casting.of, dt);
            if (f.held?.kind === 'shocked') for (let i = 0; i < 3; i++) { const o = () => _c.set(p.x + rnd(0.42), p.y - 0.8 + Math.random() * 1.7, p.z + rnd(0.42)); if (Math.random() < dt * 40) this.arcs.line(o().clone(), o().clone(), { secs: 0.1, w: 0.16, rough: 1.8 }); }
        }
        this.mesh.visible = this.mesh.count > 0; if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate = true;
        this.arcs.draw(dt);
    }
    // The thumb has sparked, and what it will be is not said yet: with one element, that one's, in the hand; with more, sparks of all of theirs.
    _ready(f, dt) {
        if (this.charged.length === 1) { this._made(f, { sub: this.charged[0] }, 0.8, dt); return; }
        const h = f.hand(new THREE.Vector3()), n = this.charged.length;
        this.charged.forEach((s, i) => { const a = i / n * 6.283 + this.M.t * 7, c = Math.cos(a) * 0.4, d = Math.sin(a) * 0.4; this.arcs.held(_a.set(h.x + c * 0.15, h.y + d * 0.15, h.z), _b.set(h.x + c, h.y + d, h.z + d * 0.4), 300 + i, 0.16, 1.4, 1, new THREE.Color(SUBS[s].rune).toArray()); });
        Lights.hold(f, h, 0xffe6b0, 20, 7);
    }
    // While it is made: seen from across the ring, and never taken for the element it comes from.
    _made(f, mv, k, dt) {
        const h = f.hand(new THREE.Vector3()), big = 0.4 + k * 0.8;
        if (mv.sub === 'lightning') { for (let i = 0; i < 3; i++) this.arcs.held(h, _a.set(h.x + Math.sin(i * 2.1 + this.M.t * 9) * big * 0.6, h.y + Math.cos(i * 3.7 + this.M.t * 7) * big * 0.6, h.z + Math.cos(i * 2.1 + this.M.t * 8) * big * 0.6), 200 + i, 0.14, 1.6); Lights.hold(f, h, SUBS.lightning.glow, 26 * k, 8); if (Math.random() < dt * 14) this.m.sound('spark', 0.3, h); }
        else if (mv.sub === 'crystal') { for (let i = 0; i < 4; i++) { const a = i * 1.571 + this.M.t * 6; this.gem(_a.set(h.x + Math.cos(a) * 0.32, h.y - 0.15, h.z + Math.sin(a) * 0.32), _b.set(-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3), 0.42 * k, 1, a); } Lights.hold(f, h, SUBS.crystal.glow, 14 * k, 6); }
        else if (mv.sub === 'lava') { this.M.stone(h, _q.setFromAxisAngle(UP, this.M.t * 5), 0.24 * k * (mv.big ? 1.6 : 1), 1); Lights.hold(f, h, SUBS.lava.glow, 22 * k, 7); }
        else for (let i = 0; i < 3; i++) { const a = i * 2.1 + this.M.t * 5; this.M.ice(_m.compose(_a.set(h.x + Math.cos(a) * 0.3, h.y, h.z + Math.sin(a) * 0.3), _q.setFromAxisAngle(_b.set(1, i, 0).normalize(), a), _s.set(0.08 * k, 0.2 * k, 0.08 * k)), 1); }
    }
    clear() { this.charged = null; this.marks.length = 0; if (this.drops) this.drops.length = 0; this.arcs.clear(); this.mesh.count = 0; this.mesh.visible = false; for (const f of this.m.arena.fighters) f.gems = null; }
    dispose() { this.arcs.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
const i6 = () => Math.random() * 6 | 0;
