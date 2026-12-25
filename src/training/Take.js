// ============================================================
// TAKE — your thumb on what they threw, and it is yours to steer (D-045)
// ============================================================
//
// Anything of theirs in the air (a shot of any element, a boulder rolling, a
// wave) can be taken hold of: it stops belonging to whoever sent it, hangs
// where it is, and goes where the thumb goes. Let go, it flies at them. It
// uses breath for as long as it is held, and the heavier it is the slower it
// answers. Everyone takes the same way: your thumb (Training.js), a bot's mind
// (Fighters.js), the other phone (Versus.js) only say who and where to.
//
// What was thrown together is taken together. A grip: { by, q, all, wave, goal, t, top, rate }: `q` is the shot or the wave, `all` it and those with it.
// Numbers: data/training.js TAKE.
// ============================================================
import { THREE } from '../engine/lib.js';
import { ANSWER, STEER, TAKE } from '../data/training.js';
import { Ground } from '../world/Ground.js';
import { breathe, heft } from './Tempo.js';
import { lens } from '../engine/Post.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

export class Take {
    constructor(moves) { this.m = moves; this.list = []; }

    of(by) { return this.list.find(g => g.by === by) || null; }
    /** Everything `me` could take now: { q, p, wave }, p where it is. */
    all(me) {
        const out = [], P = me.body.position, near = (x, z) => Math.hypot(x - P.x, z - P.z) < TAKE.reach;
        for (const s of this.m.shots) if (s.t >= 0 && !s.dead && this.m.enemy(s.by, me) && near(s.p.x, s.p.z)) out.push({ q: s, p: s.p, wave: false });
        for (const w of this.m.waves) if (!w.dead && this.m.enemy(w.by, me) && near(w.x, w.z)) out.push({ q: w, p: new THREE.Vector3(w.x, w.y + 0.9, w.z), wave: true });
        return out;
    }
    can(by) { return by.alive && !by.held && !by.casting && !by.winded && !by.ride && !by.leads && !this.of(by) && by.breath > TAKE.costs; }

    /** `by` has hold of `q`. → the grip */
    start(by, q, wave = !q.p) {
        const was = this.list.find(g => g.q === q); if (was) this.list.splice(this.list.indexOf(was), 1);
        const mv = q.mv, back = q.by, h = heft(mv), sp = mv.speed || (wave ? 10 : Math.max(12, q.v.length()));
        const all = wave || !mv.tale ? [q] : [q, ...this.m.shots.filter(s => s !== q && s.by === back && s.mv.tale === mv.tale && s.t >= 0 && !s.dead && s.p.distanceTo(q.p) < TAKE.with)], tag = this.m.arena.onCast?.(by, mv) || null;
        for (const s of all) {
            s.by = by; s.to = back; s.hit.clear(); s.dead = false; s.steered = true;
            s.mv = { ...s.mv, bend: null, seek: 0, follow: null, dmg: s.mv.dmg * ANSWER.back, tag };
            if (wave) { s.met.clear(); s.s = Math.min(s.s, TAKE.wave.from); }
            else { Object.assign(s, { t: 0, g: 0, seen: null, wall: null, homeT: 0, life: TAKE.most + 4 }); s.back = s.turn = s.split = s.curve = null; }
        }
        const g = { by, q, all, wave, back, t: 0, goal: wave ? new THREE.Vector3(q.x, q.y + 1, q.z) : q.p.clone(), top: Math.max(TAKE.least, sp * TAKE.speed), sp, rate: TAKE.rate[h] };
        this.list.push(g); for (const s of all) s.grip = g;
        if (!by.net) breathe(by, TAKE.costs);
        by.act(true); by.used = mv.ice ? 'water' : mv.el;
        const p = this.at(g, _a);
        this.m.tell(mv, 'clash', 'taken out of the air');
        this.m.g.juice.ring({ x: p.x, y: Ground.height(p.x, p.z), z: p.z }, 0xffe2a8, 2.4, 0.45); lens(p, 1.6, 0.06, { secs: 0.3, ring: true });
        this.m.sound('catch', 1, p); this.m.g.juice.stop?.('catch', p);
        this.m.arena.onTake?.(by, g);
        return g;
    }
    at(g, out) { return g.wave ? out.set(g.q.x, g.q.y + 0.9, g.q.z) : out.copy(g.q.p); }
    /** It goes: at whoever sent it. `how`: 'let' | 'spent' | 'lost' (whoever held it was struck: it drops where it is) */
    let(g, how = 'let') {
        const i = this.list.indexOf(g); if (i < 0) return;
        this.list.splice(i, 1);
        const { q, by } = g, to = g.back?.alive ? g.back : this.m.foes(by)[0];
        const all = g.all; for (const s of all) { s.grip = null; s.steered = false; s.hit.clear(); }
        if (how === 'lost') { if (g.wave) q.dead = true; else for (const s of all) { s.g = 16; s.v.set(0, -1, 0); s.life = s.t + 2; } }
        else if (to) {
            const sp = Math.max(g.sp * 1.1, g.wave ? TAKE.wave.back : TAKE.back);
            if (g.wave) { q.to = to; q.d.set(to.body.position.x - q.x, 0, to.body.position.z - q.z).normalize(); q.k = 1; q.s = TAKE.wave.from; q.mv.seek = TAKE.wave.seek; q.mv.speed = sp; }
            else for (const s of all) { s.to = to; s.v.copy(to.at(_a)).sub(s.p).setLength(sp); s.mv.speed = sp / STEER.slow; Object.assign(s, { t: 0.01, life: 2.2, homeT: TAKE.home }); s.mv.bend = { x: 0, y: 0, on: false }; }
            this.m.sound('throw', 1, this.at(g, _b));
        }
        this.m.arena.onTakeOver?.(by, g, how);
    }
    update(dt) {
        for (const g of this.list.slice()) {
            const { by } = g, there = g.wave ? this.m.waves : this.m.shots; g.t += dt;
            g.all = g.all.filter(s => there.includes(s) && !s.dead); if (g.all.length && !g.all.includes(g.q)) g.q = g.all[0];
            if (!g.all.length) { this.list.splice(this.list.indexOf(g), 1); g.q.grip = null; this.m.arena.onTakeOver?.(by, g, 'gone'); continue; }
            if (!by.alive || by.held) { this.let(g, 'lost'); continue; }
            if (!by.net) breathe(by, TAKE.breath * dt);
            if (g.t > TAKE.most + (by.net ? 1.5 : 0) || (!by.net && by.breath <= 0)) { this.let(g, 'spent'); continue; }
            this._look(g, dt);
        }
    }
    /** A shot that is held, before it moves this frame: after the thumb, and never quite still. */
    fly(s, dt) {
        const g = s.grip, T = this.m.M.t, i = g.all.indexOf(s), o = i > 0 ? TAKE.apart : 0, a = i * 2.4 + T * 5, y = Math.cos(a) * o * 0.6 + Math.max(Ground.height(g.goal.x, g.goal.z) + 0.55 + s.r, g.goal.y);
        _a.set(g.goal.x + Math.sin(a) * o - s.p.x, y - s.p.y, g.goal.z + Math.cos(a) * o - s.p.z);
        const d = _a.length(); _a.multiplyScalar(d > 1e-3 ? Math.min(g.top, d * TAKE.pull) / d : 0);
        _a.x += Math.cos(T * 7 + s.spin) * 0.5; _a.y += Math.sin(T * 9 + s.spin) * 0.45; _a.z += Math.sin(T * 7 + s.spin) * 0.5;
        const was = s.v.x * _a.x + s.v.z * _a.z; s.v.lerp(_a, 1 - Math.exp(-g.rate * dt));
        if (was < -4) s.hit.clear();                                 // turned right back: it can meet them again
    }
    /** …a wave: turned toward the thumb, as fast as it is far. → the share of its speed it goes at (Steer.wave) */
    roll(w, dt) {
        const g = w.grip, dx = g.goal.x - w.x, dz = g.goal.z - w.z, d = Math.hypot(dx, dz);
        if (d > 0.4) { const a = Math.atan2(w.d.x * dz - w.d.z * dx, dx * w.d.x + dz * w.d.z), m = TAKE.wave.turn * dt; w.d.applyAxisAngle(Y, -Math.max(-m, Math.min(m, a))); }
        w.k += (Math.min(1.1, d / 2.5) - w.k) * (1 - Math.exp(-6 * dt)); w.s = Math.min(w.s, TAKE.wave.from + 0.5);
        return w.k;
    }
    // What holds it: a thread of light from the hand, and a turning ring round it.
    _look(g, dt) {
        const P = this.m.P, h = g.by.hand(_a), p = this.at(g, _b), n = 70 * dt + Math.random();
        for (let i = 1; i <= n; i++) { const u = Math.random(); P.ember?.spawn({ x: h.x + (p.x - h.x) * u, y: h.y + (p.y - h.y) * u + Math.sin(u * 3.14) * 0.35, z: h.z + (p.z - h.z) * u, vx: (p.x - h.x) * 0.6, vy: 0.2, vz: (p.z - h.z) * 0.6, max: 0.35, s0: 0.17, s1: 0.04 }); }
        const r = (g.wave ? 1.3 : g.q.r) + 0.45; for (let i = 0; i < 2; i++) { const a = g.t * 9 + i * 3.14; P.ember?.spawn({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a * 0.5) * 0.25, z: p.z + Math.sin(a) * r, vx: 0, vy: 0, vz: 0, max: 0.32, s0: 0.2, s1: 0.04 }); }
        g.by.face(_a.copy(p).sub(g.by.body.position).setY(0).normalize());
    }
    clear() { for (const g of this.list) for (const s of g.all) s.grip = null; this.list.length = 0; }
}
