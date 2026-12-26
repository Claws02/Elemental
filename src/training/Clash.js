// ============================================================
// CLASH — one move meeting another (Training Arena)
// ============================================================
//
// Everything a move puts in the world is there for every other move:
//
//   shot  × shot      they meet in the air: the stronger goes on, weakened
//   shot  × wave      the same: a tide swallows sparks, a boulder ploughs through
//   shot  × wall      stone stops it, and cracks, and falls in the end · fire sets a
//                     stone alight, melts ice, is put out by water, rides on the wind
//                     · a crosswind turns the light and shoves the heavy aside
//   wave  × wave, wall · rush × rush, wall, shot · lash, beam, cone, burst × all of them
//   anything × a zone water puts a ring of fire out, ice sets a whirlpool hard, wind
//                     clears a mist, fire bakes mud dry
//
// meet() is the whole of the arithmetic (numbers: data/training.js CLASH) and is
// tested alone (qa/unit.mjs). The rest finds what touches what.
// ============================================================
import { THREE } from '../engine/lib.js';
import { CLASH } from '../data/training.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _look = q => q.mv.ice || q.look === 'ice' ? 'ice' : q.mv.el;

/** Two forces meet: { el, force } each. → { a, b }: the share of itself each keeps (0: spent). */
export function meet(a, b) {
    const w = (x, y) => x.force * CLASH.mass[x.el] * (CLASH.beats[`${x.el}>${y.el}`] || 1), fa = w(a, b), fb = w(b, a);
    if (fa >= fb * CLASH.even) return { a: Math.max(CLASH.least, 1 - fb / fa), b: 0 };
    if (fb >= fa * CLASH.even) return { a: 0, b: Math.max(CLASH.least, 1 - fa / fb) };
    return { a: 0, b: 0 };
}
/** What two elements make where they meet. */
export const makes = (a, b) => {
    const k = [a, b].sort().join('+');
    return { 'fire+water': 'steam', 'fire+ice': 'steam', 'earth+water': 'mud', 'earth+fire': 'lava', 'air+fire': 'flare', 'air+earth': 'dust', 'air+water': 'spray', 'ice+water': 'spray', 'air+ice': 'frost' }[k] || (a === b ? a : 'dust');
};

export class Clash {
    constructor(moves) { this.m = moves; this.n = 0; }

    // Told to the look of it, to the story of each move, and to the probe.
    _tell(a, b, p, k = 1) {
        const what = makes(a.el, b.el);
        this.n++;
        this.m.story.clash(what, a.el, b.el, p, k);
        this.m.arena.onClash?.({ a: a.name, b: b.name, what });
        for (const q of [a, b]) this.m.tell(q.mv, 'clash', what);
    }
    _of(mv, kind = null) { return { el: mv.ice || mv.freeze ? 'ice' : mv.el, force: (mv.dmg || 6) * (CLASH.kind[mv.big ? 'big' : kind || mv.kind] || 1), mv, name: mv.name }; }
    _weaken(mv, k) { mv.dmg *= k; }

    // ---- every frame: what is in flight, or on its way ---------------------------------------------------

    update() {
        const { shots, waves } = this.m;
        for (let i = 0; i < shots.length; i++) for (let j = i + 1; j < shots.length; j++) {
            const s = shots[i], q = shots[j];
            if (s.t < 0 || q.t < 0 || s.dead || q.dead || !this.m.enemy(s.by, q.by)) continue;
            // Nearest approach in the last frame: two fast shots would pass through each other between frames.
            _a.copy(s.p).sub(q.p); _b.copy(s.p).sub(s.was).sub(_c.copy(q.p).sub(q.was));
            const k = _b.lengthSq() ? Math.max(0, Math.min(1, _a.dot(_b) / _b.lengthSq())) : 0;
            if (_a.addScaledVector(_b, -k).length() > s.r + q.r + 0.3) continue;
            const A = { ...this._of(s.mv), el: _look(s) }, B = { ...this._of(q.mv), el: _look(q) }, r = meet(A, B);
            this._tell(A, B, _c.copy(s.p).add(q.p).multiplyScalar(0.5).clone(), 0.6 + s.r + q.r);
            this._left(s, r.a); this._left(q, r.b);
            for (const [x, y] of [[s, q], [q, s]]) if (x.v.y < -6 && y.v.y >= -6) this.m.arena.onMeet?.(y.by, x.mv, !!x.dead);          // met on its way down
        }
        for (const w of waves) {
            if (w.dead) continue;
            const W = this._of(w.mv, 'wave');
            for (const s of shots) {
                if (s.t < 0 || s.dead || !this.m.enemy(s.by, w.by) || !this._inWave(w, s.p)) continue;
                const S = { ...this._of(s.mv), el: _look(s) }, r = meet(S, W);
                this._tell(S, W, s.p.clone(), 0.6 + s.r);
                this._left(s, r.a); if (r.b) this._weaken(w.mv, Math.max(0.75, r.b)); else w.dead = true;
            }
            for (const q of waves) {
                if (q === w || q.dead || w.dead || !this.m.enemy(q.by, w.by) || Math.hypot(q.x - w.x, q.z - w.z) > 1.6) continue;
                const Q = this._of(q.mv, 'wave'), r = meet(W, Q);
                this._tell(W, Q, new THREE.Vector3((q.x + w.x) / 2, w.y + 0.8, (q.z + w.z) / 2), 2);
                if (r.a) this._weaken(w.mv, r.a); else w.dead = true;
                if (r.b) this._weaken(q.mv, r.b); else q.dead = true;
            }
        }
        // Two people going at each other, each with an element under them.
        const F = this.m.arena.fighters;
        for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
            const f = F[i], g = F[j];
            if (!f.rush || !g.rush || !this.m.enemy(f, g) || f.at(_a).distanceTo(g.at(_b)) > 1.9) continue;
            this.charge(f, g);
        }
    }
    /** Two people, each on a rush, have met. */
    charge(f, g) {
        f.at(_a); g.at(_b);
        const A = this._of(f.rush.mv, 'rush'), B = this._of(g.rush.mv, 'rush'), r = meet(A, B), d = _b.sub(_a).setY(0).normalize().clone();
        this._tell(A, B, f.at(new THREE.Vector3()).lerp(g.at(_c), 0.5), 1.6);
        if (r.a) this.m.hit(f, g, f.rush.mv.dmg * r.a, f.rush.mv.el, { ...f.rush.mv, push: 9, dir: d }); else f.shove = { x: -d.x * 7, z: -d.z * 7, t: 0.2 };
        if (r.b) this.m.hit(g, f, g.rush.mv.dmg * r.b, g.rush.mv.el, { ...g.rush.mv, push: 9, dir: d.clone().negate() }); else g.shove = { x: d.x * 7, z: d.z * 7, t: 0.2 };
        f.rush = g.rush = null;
    }
    _inWave(w, p) { const dx = p.x - w.x, dz = p.z - w.z, s = dx * w.d.x + dz * w.d.z; return Math.abs(s) < 1 && Math.abs(dx * w.d.z - dz * w.d.x) < w.mv.wide + 0.2 && p.y - w.y < (w.mv.el === 'water' ? 2 : 2.4); }
    _left(s, k) { if (!k) s.dead = true; else { s.mv = { ...s.mv, dmg: s.mv.dmg * k }; s.r *= Math.max(0.7, Math.sqrt(k)); } }

    // ---- a wall ---------------------------------------------------------------------------------------------

    /** Shot `s` comes to wall `w`, whoever's. → 'stop' | 'turn' | 'on' */
    shotWall(s, w) {
        const S = { ...this._of(s.mv), el: _look(s) }, foe = this.m.enemy(s.by, w.by), W = { el: w.mv.el, mv: w.mv, name: w.mv.name };
        // A mirror gives everything back, and is the worse for it.
        if (w.mv.mirror && foe) { this._tell(S, W, s.p.clone(), 0.6 + s.r); w.hp -= S.force * (CLASH.mass[S.el] || 1); this.m.sound('crystal', 1, s.p); if (w.hp > 0) return 'turn'; w.broken = true; w.t = w.mv.secs; return 'turn'; }
        if (w.mv.el === 'earth') { this.wear(w, S, s.p); return 'stop'; }
        if (w.mv.el === 'fire') {
            if (S.el === 'fire') { if (!foe) { s.mv = { ...s.mv, dmg: s.mv.dmg * 1.2 }; s.r *= 1.12; return 'on'; } w.t = Math.min(w.t, w.mv.secs - 1.2); return 'stop'; }
            this._tell(S, W, s.p.clone(), 0.6 + s.r);
            if (S.el === 'ice') return 'stop';
            if (S.el === 'water') { w.hp -= S.force * CLASH.beats['water>fire']; if (w.hp <= 0) w.t = w.mv.secs; return 'stop'; }
            // Stone comes out glowing; wind carries the fire off with it.
            s.mv = { ...s.mv, burn: 2, lit: true, dmg: s.mv.dmg * 1.15 };
            if (S.el === 'air') { s.mv.el = 'fire'; s.look = 'fire'; } else s.hot = 1;
            return 'on';
        }
        if (!foe) {                                              // your own wind at its back
            s.v.multiplyScalar(1.35); s.mv = { ...s.mv, dmg: s.mv.dmg * 1.2 };
            this._tell(S, W, s.p.clone(), 0.5);
            return 'on';
        }
        this._tell(S, W, s.p.clone(), 0.6 + s.r);
        w.hp -= S.force * 0.5; if (w.hp <= 0) w.t = w.mv.secs;
        // A great stone coming down: too heavy to throw back, so it is shoved out from over whoever stands there, and has less left.
        if (S.el === 'earth' && s.r >= CLASH.heavy && s.v.y < -6) { _a.copy(s.by.body.position).sub(w.by.body.position).setY(0); if (_a.lengthSq() < 0.1) _a.set(1, 0, 0); s.v.addScaledVector(_a.normalize(), CLASH.shove).setY(s.v.y * 0.6); s.mv = { ...s.mv, dmg: s.mv.dmg * 0.6 }; return 'on'; }
        if (S.el === 'earth' && s.r >= CLASH.heavy) { s.v.applyAxisAngle(_a.set(0, 1, 0), (Math.random() < 0.5 ? -1 : 1) * CLASH.aside); s.v.multiplyScalar(0.7); return 'on'; }
        return 'turn';
    }
    /** Something of force spends itself on wall `w`. → true if the wall fell */
    wear(w, S, p) {
        if (w.t >= w.mv.secs) return true;
        const W = { el: w.mv.el, mv: w.mv, name: w.mv.name };
        this._tell(S, W, p.clone ? p.clone() : new THREE.Vector3(p.x, p.y, p.z), 0.9);
        w.hp -= S.force * (CLASH.mass[S.el] || 1) * (CLASH.beats[`${S.el}>${W.el}`] || 1) * (w.mv.el === 'earth' && S.el === 'air' ? 0.5 : 1);
        if (w.hp > 0) return false;
        w.broken = true; w.t = Math.max(w.t, w.mv.secs);
        return true;
    }
    /** A wave comes to a wall. → true if it stops there */
    waveWall(w, q) {
        const W = this._of(w.mv, 'wave');
        if (q.mv.el === 'fire' && w.mv.el === 'earth') { this._tell(W, { el: 'fire', mv: q.mv, name: q.mv.name }, new THREE.Vector3(w.x, w.y + 1, w.z), 1.2); w.hot = 1; w.mv.burn = 2; return false; }
        if (q.mv.el === 'fire' && w.mv.el === 'fire') return false;
        const left = q.hp, fell = this.wear(q, W, new THREE.Vector3(q.x, q.y + 1, q.z));
        if (fell) this._weaken(w.mv, Math.max(CLASH.least, 1 - left / (W.force * 2.2)));
        return !fell;
    }
    /** Someone rushing comes to a wall. → true if it stops them */
    rushWall(f, w) {
        const mv = f.rush.mv, S = this._of(mv, 'rush');
        if (w.mv.el === 'fire') {
            if (mv.el === 'water') { this.wear(w, { ...S, force: 99 }, f.at(new THREE.Vector3())); return false; }
            this._tell(S, { el: 'fire', mv: w.mv, name: w.mv.name }, f.at(new THREE.Vector3()), 1);
            if (mv.el !== 'fire') f.burn = { by: w.by, t: 2, tick: 0.3 };
            return false;
        }
        if (w.mv.el === 'air') { mv.speed *= 0.6; this._tell(S, { el: 'air', mv: w.mv, name: w.mv.name }, f.at(new THREE.Vector3()), 1); return mv.el !== 'earth'; }
        return !this.wear(w, { ...S, force: S.force * (mv.el === 'earth' ? 2.6 : 1) }, f.at(new THREE.Vector3()));
    }

    /** Shot `s` meets somebody rushing: does what carries them go through it? */
    through(f, s) {
        const A = this._of(f.rush.mv, 'rush'), S = { ...this._of(s.mv), el: _look(s) };
        if (!meet(A, S).a) return false;
        this._tell(A, S, s.p.clone(), 0.8);
        return true;
    }

    // ---- everything `inside` a blast, a breath, a rising pillar ----------------------------------------------------

    /** `mv` happens where `inside(p)` says: the shots, waves, walls and zones there meet it. `d`: which way it blows, if it does. */
    area(by, mv, inside, d = null, kind = null, met = null) {
        const A = this._of(mv, kind);
        for (const s of this.m.shots) {
            if (s.dead || s.t < 0 || !this.m.enemy(by, s.by) || !inside(s.p)) continue;
            const S = { ...this._of(s.mv), el: _look(s) }, r = meet(A, S);
            this._tell(A, S, s.p.clone(), 0.7);
            if (s.v.y < -6) this.m.arena.onMeet?.(by, s.mv, !!r.a);
            if (!r.a) { this._left(s, r.b); continue; }
            if (A.el === 'air' && d && s.r < CLASH.heavy + 0.2) { s.by = by; s.t = 0; s.g = 0; s.hit.clear(); s.seen = null; s.v.copy(d).multiplyScalar(Math.max(16, s.v.length())); }       // blown back where it came from
            else s.dead = true;
        }
        if (kind === 'shots') return;
        for (const w of this.m.waves) if (!w.dead && this.m.enemy(by, w.by) && inside(_a.set(w.x, w.y + 0.6, w.z))) { const W = this._of(w.mv, 'wave'), r = meet(A, W); this._tell(A, W, _a.clone(), 1.2); if (r.b) this._weaken(w.mv, r.b); else w.dead = true; }
        for (const w of this.m.walls) if (w !== met && w.t < w.mv.secs && (this.m.enemy(by, w.by) || mv.el === 'water') && inside(_a.set(w.x, w.y + 0.8, w.z)) && !(w.mv.el === 'fire' && mv.el === 'fire')) this.wear(w, A, _a.clone());
        for (const z of this.m.zones) if (inside(_a.set(z.x, z.y + 0.2, z.z))) this.zone(mv, z);
        for (const q of this.m.M.pools) if (!q.turn && inside(_a.set(q.x, q.y + 0.1, q.z))) this.pool(A.el, q);
    }
    /** A move lands on something that stays. */
    zone(mv, z) {
        if (z.mv === mv || z.met || z.by.zoneOf === mv) return;
        const el = mv.ice || mv.freeze ? 'ice' : mv.el, it = z.mv.hide ? 'mist' : z.mv.el === 'earth' ? 'mud' : z.mv.el;
        const does = { 'water>fire': 'out', 'ice>fire': 'out', 'earth>fire': z.mv.lava ? null : 'out', 'ice>water': 'ice', 'fire>water': 'out', 'air>mist': 'out', 'fire>mist': 'out', 'fire>mud': 'dry', 'ice>mud': 'dry', 'air>fire': 'feed' }[`${el}>${it}`];
        if (!does) return;
        z.met = does;
        this._tell({ el, mv, name: mv.name }, { el: z.mv.el, mv: z.mv, name: z.mv.name }, new THREE.Vector3(z.x, z.y + 0.5, z.z), 1.5);
        if (does === 'feed') { z.mv = { ...z.mv, r: z.mv.r * 1.3, dps: z.mv.dps * 1.3 }; return; }
        z.t = Math.max(z.t, z.mv.secs - 0.25);
        if (does === 'ice') this.m.M.pool(z.x, z.z, z.mv.r, { kind: 'ice', secs: 6 });
    }
    /** …or on what an earlier move left lying. */
    pool(el, q) {
        if (el === 'fire' && q.kind !== 'lava' && q.kind !== 'mud' && q.kind !== 'sand' && q.t < q.life * 0.6) { q.t = Math.max(q.t, q.life * 0.75); if (q.kind === 'ice') { q.kind = 'water'; q.t = q.life * 0.4; } this.m.story.steam(q, 3); return; }
        if (el === 'ice' && q.kind === 'water') { q.kind = 'ice'; q.t = 0; q.life = Math.max(q.life, 5); }
        if (el === 'earth' && q.kind === 'water') q.kind = 'mud';
        if (el === 'water' && q.kind === 'ice') q.t = 0;
    }
    /** Along a line (a whip, a stream): what it meets on the way. */
    line(by, mv, a, b, dt = 1) {
        const L = _b.copy(b).sub(a).length(), d = _b.normalize().clone(), near = p => { _c.set(p.x - a.x, p.y - a.y, p.z - a.z); const s = Math.max(0, Math.min(L, _c.dot(d))); return _c.addScaledVector(d, -s).length(); };
        for (const s of this.m.shots) if (!s.dead && s.t >= 0 && this.m.enemy(by, s.by) && near(s.p) < s.r + 0.45) { const A = this._of(mv, 'lash'), S = { ...this._of(s.mv), el: _look(s) }, r = meet({ ...A, force: Math.max(A.force, 8) }, S); this._tell(A, S, s.p.clone(), 0.7); this._left(s, r.b); if (s.v.y < -6) this.m.arena.onMeet?.(by, s.mv, !!s.dead); }
        const far = new THREE.Vector3(b.x + d.x * 0.7, b.y, b.z + d.z * 0.7);          // it stops at a wall: that is meeting it
        for (const w of this.m.walls) if (w.mv.el !== 'air' && this.m._crosses(w, a, far) && w.mv.el !== mv.el && w.t < w.mv.secs) { if (dt === 1 || (w.metT = (w.metT || 0) + dt) > 0.3) { w.metT = 0; this.wear(w, this._of(mv, 'lash'), new THREE.Vector3(w.x, a.y, w.z)); } }
        const foot = { x: b.x, z: b.z };
        for (const z of this.m.zones) if (Math.hypot(z.x - foot.x, z.z - foot.z) < z.mv.r) this.zone(mv, z);
        for (const q of this.m.M.pools) if (!q.turn && Math.hypot(q.x - foot.x, q.z - foot.z) < q.r) this.pool(mv.el, q);
    }
    /** What a guard of one element does with a blow of another. → the share let through, over its own */
    guard(f, el) {
        const g = f.guard;
        if (!g) return 1;
        if ((g.el === 'fire' && el === 'water') || (g.el === 'water' && el === 'fire')) { g.t = Math.min(g.t, Math.max(0.1, g.t - 1)); this.m.story.steam(f.at(new THREE.Vector3()), 3); }
        return g.el === 'earth' && el === 'air' ? 0.6 : 1;
    }
}
