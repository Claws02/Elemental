// ============================================================
// HANDS — the game's own controls, in the arena's fights
// ============================================================
//
// With targeting off (or nobody locked) you fight as in the story: lift,
// throw, stream, burn, blow. This is where those meet the arena's moves:
//
//   touch what is flying at you   a stone, a ball of fire or of water becomes a real one, in
//                                 your hand: throw it, drop it, heat it, anything the game lets
//                                 you do with one. Works while locked on, too
//   flick a standing wall         its top half comes off and goes where you flicked (Moves.cut)
//   wind, a stream, a jet         turn, douse, wear and light the moves they cross, as a gust,
//                                 a whip or a flame from the arena's own list would (Clash.js)
//   anything thrown               meets shots, walls, waves and guards
//
// Nothing here changes the controls themselves; no other scene loads it.
// ============================================================
import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { EventBus, EV } from '../core/EventBus.js';
import { CLASH, HANDS, TEMPO } from '../data/training.js';
import { breathe } from './Tempo.js';
import { meet } from './Clash.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class Hands {
    constructor(arena) {
        Object.assign(this, { arena, g: arena.g, m: arena.moves });
        this.met = new WeakMap();                                  // thrown thing → what it has already met on this throw
        this.went = new WeakMap();                                 // thrown thing → where it was at the last look, and how fast
        this.wallT = null; this.caught = 0;
        this.off = EventBus.on(EV.WIND, e => { if (e.kind === 'gust' && e.dir) this._gust(e.dir); });
        this.off2 = EventBus.on(EV.OBJECT_THROWN, e => { if (e.cause !== 'player') return; this._spend(TEMPO.hand.throw); const q = this.g.channel.lastThrown; if (q) this._mark(q); });
    }
    get hero() { return this.arena.hero; }
    _spend(k) { breathe(this.hero, k); }
    /** Out of breath, a throw or a gust has little behind it. */
    feeble(r) { if (this.hero.winded && r?.flick) { r.vx *= TEMPO.winded.feeble; r.vy *= TEMPO.winded.feeble; } }

    // ---- the finger ----------------------------------------------------------------------------------------

    /** A shot in flight under the finger? Then it is in the hand. → true if it was */
    press(x, y) {
        let best = null, bd = HANDS.pickPx;
        for (const s of this.m.shots) {
            if (s.t < 0 || s.dead || s.look === 'air' || !this.m.enemy(s.by, this.hero) || s.p.distanceTo(this.hero.at(_a)) > HANDS.reach) continue;
            const q = this._screen(s.p), d = q ? Math.hypot(q.x - x, q.y - y) : Infinity;
            if (d < bd) { bd = d; best = s; }
        }
        return best ? this.take(best, x, y) : false;
    }
    /** The shot becomes the game's own stone, fireball or orb, held as if it had been picked up. */
    take(s, x = innerWidth * 0.6, y = innerHeight * 0.5) {
        const el = s.look === 'ice' ? 'water' : s.mv.el, g = this.g, I = g.intent;
        if (g.channel.held) return false;
        const thing = el === 'earth' ? g.works.pull(s.p).thing : el === 'fire' ? g.fire._makeFireball(s.p.clone(), 'player') : g.water._makeOrb(s.p.clone());
        const e = thing.entry;
        e.body.position.set(s.p.x, s.p.y, s.p.z); e.mesh.position.copy(s.p);
        Object.assign(I, { x, y, ax: x, ay: y, thing, t: 0, still: 0, state: 'holding', element: el, pulled: null, trail: [] });
        g.channel.grab(e, el, { lift: 0 });
        this.m.shots.splice(this.m.shots.indexOf(s), 1);
        this.m.tell(s.mv, 'clash', 'caught');
        this.caught++;
        this.arena.onAnswer?.(this.hero, 'caught', el);
        return true;
    }
    /** A wall under the finger (anyone's): it waits for the flick. */
    pressWall(x, y) {
        for (const w of this.m.walls) {
            if (w.mv.el !== 'earth' || w.t < 0.2 || Math.hypot(w.x - this.hero.body.position.x, w.z - this.hero.body.position.z) > HANDS.reach) continue;
            const a = this._screen(_a.set(w.x + w.d.z * w.mv.wide / 2, w.y, w.z - w.d.x * w.mv.wide / 2)), b = this._screen(_b.set(w.x - w.d.z * w.mv.wide / 2, w.y + w.H, w.z + w.d.x * w.mv.wide / 2));
            if (a && b && x > Math.min(a.x, b.x) - 14 && x < Math.max(a.x, b.x) + 14 && y > Math.min(a.y, b.y) - 14 && y < Math.max(a.y, b.y) + 8) { this.wallT = w; return true; }
        }
        return false;
    }
    releaseWall(r) {
        const w = this.wallT;
        this.wallT = null;
        if (!r.flick && this.behind?.alive) this.arena.lock(this.behind);
        this.behind = null;
        if (!r.flick || !this.m.walls.includes(w)) return;
        const y = this.g.cam.yaw, l = Math.hypot(r.vx, r.vy) || 1, ux = r.vx / l, uy = -r.vy / l;
        const d = new THREE.Vector3(ux * Math.cos(y) - uy * Math.sin(y), 0, -ux * Math.sin(y) - uy * Math.cos(y)).normalize();
        // Toward somebody, near enough: at them.
        const aim = this.arena.fighters.filter(f => this.m.enemy(this.hero, f)).map(f => ({ f, d: f.at(new THREE.Vector3()).sub(_a.set(w.x, w.y, w.z)).setY(0).normalize() })).sort((a, b) => b.d.dot(d) - a.d.dot(d))[0];
        this.hero.act(true);
        this.m.cut(w, this.hero, aim && aim.d.dot(d) > 0.7 ? aim.f : null, 'earth', { dir: d });
    }
    _screen(p) { _b.copy(p).project(this.g.cam.cam); return _b.z > 1 ? null : { x: (_b.x + 1) / 2 * innerWidth, y: (1 - _b.y) / 2 * innerHeight }; }

    // ---- what the game's own elements do to the arena's moves -------------------------------------------------

    _mv(el, dmg, name) { return { el, dmg, name, kind: 'lash', tale: null }; }
    _gust(dir) {
        const o = this.g.air.origin(new THREE.Vector3()), d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize(), mv = this._mv('air', HANDS.gust, 'Gust');
        const inside = q => { const v = _b.set(q.x - o.x, q.y - o.y, q.z - o.z), s = v.dot(d); return s > 0 && s < HANDS.gustLen && v.addScaledVector(d, -s).length() < s * 0.55 + 1; };
        // What is falling on you, the same breath takes from under.
        const o_ = this.m.above.over(this.hero)?.shot;
        if (o_ && o_.r < CLASH.heavy) { this.m._turn(o_, this.hero); this.arena.onMeet?.(this.hero, o_.mv, true); } else if (o_) { o_.v.x += d.x * 9; o_.v.z += d.z * 9; this.arena.onMeet?.(this.hero, o_.mv, true); }
        this._spend(TEMPO.hand.gust);
        this.m.clashes.area(this.hero, mv, inside, d, 'cone');
        for (const k of [0.25, 0.7]) this.m.M.gust({ x: o.x + d.x * HANDS.gustLen * k, y: 0, z: o.z + d.z * HANDS.gustLen * k }, 1.5 + k * 3, 8, d, this.arena.fighters);
    }
    update(dt) {
        const g = this.g, C = this.m.clashes, w = g.air.wind, s = g.water.stream, j = g.jet;
        if (g.intent.state !== 'idle') this.hero.used = g.intent.element;      // what they last used, by hand too
        // Kept up, they use breath as a held motion does; out of it, they stop.
        if (w || s || j.on) { this._spend((TEMPO.hand.steady + TEMPO.back) * dt); if (this.hero.breath <= 0) { g.intent.release({ flick: false, vx: 0, vy: 0, x: 0, y: 0 }); this.arena.spent(); return; } }
        if (w) {                                                    // a steady wind leans on what flies through it
            const o = g.air.origin(new THREE.Vector3()), d = w.dir;
            for (const q of this.m.shots) { _b.copy(q.p).sub(o); const u = _b.dot(d); if (q.t < 0 || !this.m.enemy(q.by, this.hero) || u < 0 || u > HANDS.gustLen || _b.addScaledVector(d, -u).length() > u * 0.5 + 0.8) continue; q.v.addScaledVector(d, HANDS.wind * dt / (q.look === 'earth' ? 1 + q.r * 4 : 1)); }
            if ((this.windT = (this.windT || 0) - dt) <= 0) { this.windT = 0.4; this.m.M.gust({ x: o.x + d.x * 4, y: 0, z: o.z + d.z * 4 }, 3.5, 4, d, this.arena.fighters); }
        }
        if (s) C.line(this.hero, this._mv('water', HANDS.stream, 'Stream'), s.source.surface, s.cur, dt);
        if (j.on) { const e = j.end(); if (e) C.line(this.hero, this._mv('fire', HANDS.jet, 'Flame Jet'), this.hero.hand(new THREE.Vector3()), e.clone(), dt); }
        for (const e of Physics.all()) this._flying(e, dt);
        // A raised column stands in the way of what rolls and runs along the ground: it is worn down by it.
    }
    _mark(e) { const p = e.body.position, v = e.body.velocity; this.went.set(e, { p: { x: p.x, y: p.y, z: p.z }, v: { x: v.x, y: v.y, z: v.z } }); }
    // What struck something since the last look has lost its speed by now, or been thrown back: it counts as it was before.
    _flying(e, dt) {
        const was = this.went.get(e), v = e.body.velocity, p = e.body.position;
        if (was) {
            const w = was.v, l2 = w.x * w.x + w.y * w.y + w.z * w.z;
            if (l2 > 25 && v.x * w.x + v.y * w.y + v.z * w.z < l2 / 2) {
                const p1 = { x: p.x, y: p.y, z: p.z }, v1 = { x: v.x, y: v.y, z: v.z };
                p.set(was.p.x, was.p.y, was.p.z); v.set(w.x, w.y, w.z);
                this._thrown(e, dt);
                p.set(p1.x, p1.y, p1.z); v.set(v1.x, v1.y, v1.z);
            }
        }
        this._thrown(e, dt);
        if (e.data.thrownBy === 'player' && v.x * v.x + v.y * v.y + v.z * v.z > 25) this._mark(e); else if (was) this.went.delete(e);
    }
    // Anything of the game's own flying: a stone, a fireball, an orb.
    _thrown(e, dt) {
        const b = e.body, D = e.data;
        if (b.type !== CANNON.Body.DYNAMIC || D.creature || (D.thrownBy !== 'player' && !D.fireball && !D.waterOrb) || this.g.channel.held?.entry === e) return;
        const v = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z);
        if (v < 5) { this.met.delete(e); return; }
        const el = D.fireball ? 'fire' : D.waterOrb ? 'water' : 'earth', p = _a.set(b.position.x, b.position.y, b.position.z).clone(), from = p.clone().addScaledVector(b.velocity, -dt * 1.5), r = D.radius || 0.4;
        let met = this.met.get(e);
        if (!met || met.at !== D.thrownAt) this.met.set(e, met = { at: D.thrownAt, all: new Set() });
        const mv = this._mv(el, el === 'earth' ? Math.min(24, 4 + b.mass * v * 0.05) : HANDS.ball, el === 'earth' ? 'A thrown stone' : el === 'fire' ? 'A thrown fireball' : 'A thrown orb'), C = this.m.clashes, O = C._of(mv);
        // Along the way it goes this frame, not only where it is: in a slow frame it crosses 2 m, and bursts there before the next look.
        const step = new THREE.Vector3(b.velocity.x, b.velocity.y, b.velocity.z).multiplyScalar(Math.max(dt, 1 / 60) * 1.5), L2 = step.lengthSq();
        const near = q => { const u = Math.max(-1, Math.min(1, _c.copy(q).sub(p).dot(step) / L2)); return _c.copy(p).addScaledVector(step, u).distanceTo(q); };
        const stop = () => { if (el === 'fire') this.g.fire.spendFireball(e); else if (el === 'water') for (const q of this.g.water.orbs) { if (q.entry === e) this.g.water._burst(q); } else b.velocity.scale(0.25, b.velocity); };
        for (const s of this.m.shots) {
            if (met.all.has(s) || s.dead || s.t < 0 || !this.m.enemy(this.hero, s.by) || near(s.p) > r + s.r + 0.35) continue;
            met.all.add(s);
            const S = { ...C._of(s.mv), el: s.look === 'ice' ? 'ice' : s.mv.el }, k = meet(O, S);
            C._tell(O, S, s.p.clone(), 0.8);
            C._left(s, k.b);
            if (!k.a) { stop(); return; }
        }
        // Somebody: harder than in the story, as the arena's own moves are, and it counts toward the element's rank.
        if (el !== 'fire') for (const f of this.m.foes(this.hero)) if (!met.all.has(f) && near(f.at(_b)) < r + f.radius + 0.35 && !this.m.walls.some(w => w.mv.el === 'earth' && w.t < w.mv.secs && this.m._crosses(w, p, _b))) {
            met.all.add(f);
            const d = _b.set(b.velocity.x, 0, b.velocity.z).normalize().clone();
            if (f.guard?.turns && r < CLASH.heavy) { b.velocity.x *= -1; b.velocity.z *= -1; return; }
            this.m.hit(this.hero, f, (el === 'earth' ? Math.min(24, HANDS.stone[0] + b.mass * v * HANDS.stone[1]) : HANDS.orb) * this.m.power(this.hero, el), el, { push: el === 'earth' ? 4 : 6, dir: d });
            this.m.story.impact(null, el, p, el === 'earth' ? 0.5 : 0.9, { d, on: f });
        }
        // A stone stops at a wall's face, its own radius short of that; what it crosses is the wall's middle. So look that much further.
        const ahead = p.clone().addScaledVector(b.velocity, dt * 2 + (r + HANDS.face) / v);
        for (const w of this.m.walls) {
            if (met.all.has(w) || w.t >= w.mv.secs || !(this.m._crosses(w, from, p) || this.m._crosses(w, p, ahead))) continue;
            met.all.add(w);
            if (w.mv.el === 'earth') C.wear(w, O, p);
            else if (w.mv.el === 'fire') { if (el === 'water') { C.wear(w, O, p); stop(); return; } C._tell(O, { el: 'fire', mv: w.mv, name: w.mv.name }, p, 0.8); if (el === 'earth') D.lit = 4; }
            else if (this.m.enemy(this.hero, w.by)) { C._tell(O, { el: 'air', mv: w.mv, name: w.mv.name }, p, 0.8); if (el === 'earth' && r >= CLASH.heavy) b.velocity.scale(0.6, b.velocity); else { b.velocity.x *= -1; b.velocity.z *= -1; } }
        }
        for (const w of this.m.waves) if (!met.all.has(w) && !w.dead && this.m.enemy(this.hero, w.by) && C._inWave(w, p)) { met.all.add(w); const W = C._of(w.mv, 'wave'), k = meet(O, W); C._tell(O, W, p, 1.2); if (k.b) C._weaken(w.mv, Math.max(0.75, k.b)); else w.dead = true; if (!k.a) { stop(); return; } }
        if (D.lit > 0) {                                           // it went through a fire: it burns, and what it hits catches
            D.lit -= dt;
            this.m.M.fire(p, _b.set(-b.velocity.x * 0.05, 0.4, -b.velocity.z * 0.05), r * 2.4, 1.1, Math.min(1, D.lit), 0.4);
            for (const f of this.arena.fighters) if (!f.hero && f.alive && f.at(_b).distanceTo(p) < r + 0.7) { f.burn = { by: this.hero, t: 2, tick: 0.3 }; D.lit = 0; }
        }
    }
    dispose() { this.off?.(); this.off2?.(); }
}
