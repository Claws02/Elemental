// ============================================================
// STATES — what an element does to a body (Training Arena)
// ============================================================
//
//   frozen    held in ice from the feet up, in the pose they had. The ice is a thing: it slides
//             when pushed, cracks when struck, breaks off in pieces that lie there and melt; fire
//             frees them at once, dripping. Whoever has Fire can melt out of it, whoever has Water bend it off (escape)
//   soaked    dripping: fire takes them badly, ice takes them faster and holds longer
//   burning   until it burns out, or water, mud or a pool puts it out
//   muddy     heavy legs; washed off by water, and baked hard by fire: clay, held until it cracks
//   chilled   frost climbing up from the feet, slower and slower; at the top, frozen
//   floored   knocked off their feet by something heavy, on their back, and up again
//   tumbling  thrown into the air with nothing to stand on, turning over until they land
//   shocked   lightning in every muscle, for a moment: soaked, or when a pair says so (Subtypes.js)
//   rooted    feet held in stone: they can cast; a dash or a leap tears them out
//   blind     steam or sand in the eyes: they aim wide
//
// Nobody is held twice in a row: STATE.rest s must pass. Numbers: data/training.js STATE.
// What is on a body is fitted to its limbs (the hero and every Wielder have the same bones);
// a beast has it round its whole body.
// ============================================================
import { THREE } from '../engine/lib.js';
import { Ground } from '../world/Ground.js';
import { CLASH, STATE, TEMPO } from '../data/training.js';
import { breathe } from './Tempo.js';
import { DUST, MIST } from './Matter.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();
const Y = new THREE.Vector3(0, 1, 0);
const rnd = k => (Math.random() - 0.5) * 2 * k;
/** A body's limbs: [the joint it hangs from, from y, to y, how thick, how high up the body 0..1, sideways]. */
const LIMBS = [
    [r => r.knee[0], -0.47, 0.02, 0.105, 0], [r => r.knee[1], -0.47, 0.02, 0.105, 0.04], [r => r.thigh[0], -0.43, 0.02, 0.125, 0.2], [r => r.thigh[1], -0.43, 0.02, 0.125, 0.24],
    [r => r.hips, -0.2, 0.12, 0.235, 0.38], [r => r.spine, 0.02, 0.5, 0.265, 0.5], [r => r.shoulder[0], -0.31, 0.06, 0.1, 0.62], [r => r.shoulder[1], -0.31, 0.06, 0.1, 0.62],
    [r => r.elbow[0], -0.37, 0.02, 0.085, 0.72], [r => r.elbow[1], -0.37, 0.02, 0.085, 0.72], [r => r.neck, 0, 0.36, 0.165, 0.84],
];
const CLAY = new THREE.Color(0.34, 0.15, 0.08), MUD = new THREE.Color(0.075, 0.047, 0.027);
/** Skirts and cloaks stand away from the legs: what is all over somebody goes over those too. */
const SKIRT = [r => r.hips, -0.82, 0.05, 0.3, 0.1];
export const soaked = f => (f.wetT || 0) > 1.5;

export class States {
    constructor(moves) { this.m = moves; }
    get fighters() { return this.m.arena.fighters; }
    _rig(f) { return f.hero ? f.player.rig : f.c.model.rig || null; }
    _root(f) { return f.hero ? f.player.rig.root : f.c.model.root; }
    // The animator holds still, or goes on.
    _still(f, on) { const A = f.hero ? f.player.anim : f.c.model.anim; if (A) { if (on) A.update = () => {}; else delete A.update; } }

    // ---- taken hold of ----------------------------------------------------------------------------------------

    /**
     * Hold `f`: 'frozen' | 'clay' | 'floored' | 'tumble', for `secs`. → true if it took. Somebody on another phone (`net`) is
     * held, and let go, when that phone says so (`told`): here, nothing else can.
     */
    hold(f, kind, secs, { dir = null, by = null, told = false } = {}) {
        if (f.net) { if (!told) return false; if (f.held) this.free(f, 'up', null, true); f.guard = null; f.heldT = 0; }
        const person = f.hero || f.c.sp.person, was = f.held;
        if (f.steady) { if (kind === 'frozen' && f.alive) f.c.freeze(secs, by?.hero ? 'player' : 'environment'); return false; }
        if (!f.alive || (f.guard && kind !== 'floored') || (!person && kind !== 'frozen') || f.c?.sp.behaviour === 'freezer') return false;
        if (was ? !(kind === 'frozen' && ['tumble', 'floored'].includes(was.kind)) : f.heldT > 0) return false;
        if (was) this._up(f);
        const S = STATE[kind];
        if (kind === 'frozen') { if (soaked(f) && !told) secs *= S.wet; secs = Math.min(S.most, secs); f.burn = null; f.wetT = 0; f.chill = 0; f.rootT = 0; }
        const v = f.body.velocity;
        f.held = { kind, t: 0, secs, hp: S.ice || 0, full: S.ice || 1, crack: 0, vx: v.x, vz: v.z, vy: v.y, by, seed: Math.random() * 6, axis: new THREE.Vector3() };
        // Over backward, away from what struck them.
        const d = dir && (dir.x || dir.z) ? _a.set(dir.x, 0, dir.z).normalize() : _a.set(-Math.sin(f.facing), 0, -Math.cos(f.facing));
        f.held.axis.set(d.z, 0, -d.x);
        // Whatever they were doing, they are not doing now.
        f.casting = f.rush = f.posing = null;
        for (const q of this.m.dives.filter(q => q.by === f)) this.m.dives.splice(this.m.dives.indexOf(q), 1);
        if (kind === 'frozen' || kind === 'clay' || kind === 'shocked') { this._still(f, true); f.guard = null; }
        if (f.hero) { if (f.player.climb) f.player.letClimb(); this.m.arena.dropAll?.(); }
        else if (f.c.state === 'windup') f.c._to('circle');
        const p = f.at(new THREE.Vector3()), foot = this.m._foot(p);
        if (kind === 'frozen') {
            this.m.look.crown('ice', p.x, p.z, 0.42, 7, 0.75, { hold: secs });
            this.m.M.pool(p.x, p.z, 1.3, { kind: 'ice', secs: secs + 2 });
            for (let i = 0; i < 10; i++) this.m.P.mist?.spawn({ x: p.x + rnd(0.4), y: foot.y + Math.random() * 1.6, z: p.z + rnd(0.4), vx: rnd(0.8), vy: -0.3, vz: rnd(0.8), max: 1, s0: 0.2, s1: 0.8, c0: 0xdff6ff });
            this.m.sound('freeze', 1, p);
        } else if (kind === 'clay') { this.m.story.steam(p, 6); this.m.sound('hiss', 0.8, p); }
        this.m.arena.onHeld?.(f, kind, secs);
        return true;
    }
    /** Held in ice, somebody makes a motion of their own `el`: Fire melts it from inside, Water bends it off and throws it. → true if it began */
    escape(f, el) {
        const h = f.held, O = STATE.out;
        if (h?.kind !== 'frozen' || h.out || !['fire', 'water'].includes(el)) return false;
        h.out = { el, t: 0, of: O[el] * (f.winded ? TEMPO.winded.slow : 1) };
        breathe(f, O.breath);
        this.m.sound(el === 'fire' ? 'whoosh' : 'splash', 0.6, f.at(_a));
        return true;
    }
    // What Water took off them, at whoever is nearest.
    _throwIce(f) {
        const p = f.at(new THREE.Vector3()), near = this.m.foes(f).map(q => ({ q, d: q.at(_c).distanceTo(p) })).filter(o => o.d < STATE.out.far).sort((a, b) => a.d - b.d)[0];
        if (near) this.m._bolt(f, { ...STATE.out.ice, from: p }, near.q);
    }
    /** Let go: 'thawed' | 'shattered' | 'melted' | 'bent' | 'broke free' | 'up'. */
    free(f, how, dir = null, told = false) {
        const h = f.held;
        if (!h || (f.net && !told)) return;
        f.held = null; f.heldT = STATE.rest;
        this._still(f, false); this._up(f);
        if (f.c && h.kind === 'frozen') { f.c.frozen = 0; if (f.c.ice) f.c.ice.visible = false; }
        const p = f.at(new THREE.Vector3()), M = this.m.M;
        if (h.kind === 'frozen') {
            const hard = how === 'shattered', soft = how === 'melted';
            if (how === 'bent') this._throwIce(f);
            if (!soft) for (let i = 0, n = hard ? 20 : 12; i < n; i++) { const a = i * 2.4, s = (hard ? 5 : 1.8) * (0.5 + Math.random()); M.chunk({ x: p.x + Math.cos(a) * 0.3, y: p.y - 0.8 + i / n * 1.6, z: p.z + Math.sin(a) * 0.3 }, _b.set(Math.cos(a) * s + (dir?.x || 0) * 3, hard ? 2 + Math.random() * 3 : 0.8, Math.sin(a) * s + (dir?.z || 0) * 3), 0.06 + Math.random() * 0.1, { ice: true, rest: 3 + Math.random() * 2 }); }
            else { M.crown({ x: p.x, y: p.y - 0.95, z: p.z }, 0.9, 0.5, 0.5); this.m.story.steam(p, 8); M.pool(p.x, p.z, 1); }
            f.wetT = soft ? STATE.soaked.secs : 1.4;
            for (const s of this.m.look.spikes.ice.live) if (Math.hypot(s.x - p.x, s.z - p.z) < 1) s.t = Math.max(s.t, s.hold);
            this.m.sound(soft ? 'hiss' : 'crack', 1, p);
        } else if (h.kind === 'clay') { M.shatter(p, 14, 0.4, how === 'shattered' ? 4 : 2, dir, 0, { tint: CLAY }); f.mudT = 0; this.m.sound('crack', 0.8, p); }
        this.m.arena.onFree?.(f, h.kind, how);
    }
    // Upright again (Creature._pose and PlayerController write the place and the way they face every frame).
    _up(f) { const r = this._root(f); r.rotation.set(0, f.facing, 0); }
    /** A held body fights it: each go is a little sooner out. */
    struggle(f) {
        const h = f.held;
        if (!h || !['frozen', 'clay'].includes(h.kind) || this.m.M.t - (h.went || 0) < 0.1) return;
        h.went = this.m.M.t; h.secs -= STATE.struggle; h.crack = Math.min(1, h.crack + 0.09); h.kick = 1; h.tries = (h.tries || 0) + 1;
        const p = f.at(_a);
        this.m.M.chunk({ x: p.x + rnd(0.3), y: p.y + rnd(0.6), z: p.z + rnd(0.3) }, _b.set(rnd(2), 1.5, rnd(2)), 0.05, h.kind === 'frozen' ? { ice: true, rest: 2 } : { tint: CLAY, rest: 2 });
        this.m.sound('crack', 0.35, p);
    }
    root(f, secs) { if (f.net || f.guard || f.held || f.steady || f.heldT > 0 || !(f.hero || f.c.sp.person)) return; f.rootT = secs; this.m.story._dust(this.m._foot(f.body.position), 6, 1.2); }
    tearOut(f) { if (!(f.rootT > 0)) return; f.rootT = 0; const p = this.m._foot(f.body.position); this.m.M.shatter({ x: p.x, y: p.y + 0.2, z: p.z }, 9, 0.35, 3.5); }
    blind(f, secs, el) { if (f.net || f.guard) return; f.blindT = Math.max(f.blindT || 0, secs); f.blindOf = el; if (f.c) f.c.daze(secs, 'blind'); }

    // ---- struck -------------------------------------------------------------------------------------------------

    /** A blow on `f`, before it is felt: what they are covered in has it first. → the harm left */
    blow(f, dmg, el, o) {
        const h = f.held;
        if (h?.kind === 'frozen' || h?.kind === 'clay') {
            const S = STATE[h.kind];
            if (h.kind === 'frozen' && el === 'fire') { h.secs -= o.quiet ? 0.3 : 9; if (h.secs <= h.t) this.free(f, 'melted'); return dmg * 0.6; }
            if (h.t < 0.12 || o.freeze || o.chill) return dmg * S.shell;          // what froze them doesn't break it
            h.hp -= dmg * (CLASH.mass[el] || 1); h.crack = Math.max(h.crack, 1 - h.hp / h.full); h.kick = 1;
            if (h.hp <= 0) { this.free(f, 'shattered', o.dir); return dmg * STATE.frozen.shatter; }
            this.m.M.shatter(f.at(_a), 3, 0.4, 3, null, 0, h.kind === 'frozen' ? { ice: true, rest: 2.5 } : { tint: CLAY });
            return dmg * S.shell;
        }
        if (el === 'fire' && soaked(f)) { if (!o.quiet || Math.random() < 0.3) this.m.story.steam(f.at(_a), 3); f.wetT -= STATE.soaked.dry * (o.quiet ? 0.15 : 1); return dmg * STATE.soaked.hot; }
        return dmg;
    }
    /** …and after it is: what it leaves them in. */
    after(f, by, el, o) {
        if (!f.alive) return;
        if (el === 'water') { f.wetT = Math.max(f.wetT || 0, o.quiet || o.chill || o.freeze ? 1.4 : STATE.soaked.secs); if (f.mudT > 0) { f.mudT = 0; this.m.M.pool(f.body.position.x, f.body.position.z, 0.7, { kind: 'mud', secs: 3 }); } }
        if (f.guard) return;
        if (o.freeze) this.hold(f, 'frozen', o.freeze, { by });
        if (o.chill && !f.held) { f.chill = (f.chill || 0) + o.chill * (soaked(f) ? 2 : 1); f.slowT = Math.max(f.slowT, 1); if (f.chill >= 1) this.hold(f, 'frozen', STATE.frozen.chill, { by }); }
        if (el === 'fire' && f.mudT > 0 && !o.quiet) this.hold(f, 'clay', STATE.clay.secs, { by });
        if (o.fells) this.hold(f, 'floored', STATE.floored.secs + STATE.floored.up, { dir: o.dir, by });
        if (o.lifts) this.hold(f, 'tumble', STATE.tumble.most, { dir: o.dir, by });
    }

    // ---- every frame ------------------------------------------------------------------------------------------------

    /** Just before physics: nobody held goes where they would. */
    before(dt) {
        for (const f of this.fighters) {
            const v = f.body.velocity, h = f.held;
            if (h) {
                if (f.shove) { h.vx = f.shove.x; h.vz = f.shove.z; }
                const low = f.height < 0.25, drag = !low ? 0 : h.kind === 'frozen' ? STATE.frozen.slide : h.kind === 'tumble' ? 2 : 6;
                h.vx *= Math.exp(-drag * dt); h.vz *= Math.exp(-drag * dt);
                v.x = h.vx; v.z = h.vz;
            } else if (f.rootT > 0 && !f.rush && !f.shove) { v.x = v.z = 0; if (f.hero) v.y = Math.min(v.y, 0); }
            else if (!f.rush && !f.shove && f.height < 0.25 && this.m.M.poolAt(f.body.position.x, f.body.position.z)?.kind === 'ice') {
                // On ice the feet go on where they were going.
                const s = f.slip ||= { x: v.x, z: v.z }, k = STATE.slick.grip;          // (whoever steers has already taken dt into account)
                s.x += (v.x - s.x) * k; s.z += (v.z - s.z) * k; v.x = s.x; v.z = s.z;
            } else f.slip = null;
        }
    }
    update(dt) {
        const M = this.m.M;
        for (const f of this.fighters) {
            if (!f.alive) { if (f.held) this.free(f, 'up'); f.wetT = f.mudT = f.chill = f.rootT = f.blindT = 0; continue; }
            // Frozen by the game's own ice: the same ice.
            if (f.c?.frozen > 0 && !f.held && !f.steady) this.hold(f, 'frozen', f.c.frozen);
            const p = f.body.position, w = Ground.water(p.x, p.z), pool = f.height < 0.3 ? M.poolAt(p.x, p.z) : null;
            if (w && p.y - f.radius < w.level) { f.wetT = Math.max(f.wetT || 0, STATE.soaked.secs); f.burn = null; f.mudT = 0; }
            if (f.burn && pool && pool.kind !== 'ice') { f.burn = null; this.m.story.steam(f.at(_a), 4); }
            f.wetT = Math.max(0, (f.wetT || 0) - dt); f.mudT = Math.max(0, (f.mudT || 0) - dt); f.rootT = Math.max(0, (f.rootT || 0) - dt); f.blindT = Math.max(0, (f.blindT || 0) - dt);
            f.chill = Math.max(0, (f.chill || 0) - dt * 0.18);
            if (f.mudT > 0) f.slowT = Math.max(f.slowT, 0.2);
            if (f.held) this._holding(f, dt);
            this._worn(f, dt);
        }
    }
    _holding(f, dt) {
        const h = f.held, r = this._root(f), v = f.body.velocity;
        h.t += dt; h.kick = Math.max(0, (h.kick || 0) - dt * 6);
        if (f.c) { if (h.kind === 'frozen') { f.c.frozen = Math.max(0.05, h.secs - h.t + 0.1); if (f.c.ice) f.c.ice.visible = false; } else f.c.dazed = Math.max(f.c.dazed, 0.12); }
        const landed = h.vy < -5 && v.y > h.vy + 4 && f.height < 0.4, hard = -h.vy; h.vy = v.y;
        r.rotation.set(0, f.facing, 0);
        if (h.kind === 'frozen' || h.kind === 'clay') {
            if (landed && h.t > 0.1) { h.hp -= (hard - 5) * 4; h.crack = Math.max(h.crack, 1 - h.hp / h.full); }        // dropped
            const shake = Math.max(h.kick, h.secs - h.t < STATE.thaw ? 0.6 : 0);
            if (shake) r.quaternion.premultiply(_q.setFromAxisAngle(_a.set(Math.sin(h.seed), 0, Math.cos(h.seed)), Math.sin(h.t * 70) * 0.03 * shake));
            if (h.out) { h.out.t += dt; h.kick = Math.max(h.kick, 0.5); h.crack = Math.max(h.crack, Math.min(1, h.out.t / h.out.of)); if (h.out.t >= h.out.of) return this.free(f, h.out.el === 'fire' ? 'melted' : 'bent'); }
            if (h.hp <= 0) return this.free(f, 'shattered');
            if (h.t >= h.secs) this.free(f, h.tries > 2 ? 'broke free' : 'thawed');
            return;
        }
        if (h.kind === 'shocked') { const k = Math.sin(h.t * 90 + h.seed); r.quaternion.premultiply(_q.setFromAxisAngle(_a.set(Math.sin(h.seed), 0, Math.cos(h.seed)), k * 0.07)); r.position.x += k * 0.025; if (h.t >= h.secs) this.free(f, 'up'); return; }
        let a, up = 0;
        if (h.kind === 'tumble') {
            a = h.t * STATE.tumble.spin * Math.min(1, h.t * 5); up = 0.9;
            if ((f.height < 0.15 && h.t > 0.2) || h.t > h.secs) { h.kind = 'floored'; h.t = 0.16; h.secs = 0.16 + STATE.tumble.after + STATE.floored.up; h.vx *= 0.4; h.vz *= 0.4; const q = this.m._foot(f.body.position); if (f.height < 0.4) { this.m.story._dust(q, 7, 1.6); this.m.sound('thump', 0.7, q); } return; }
        } else {
            const rise = h.secs - STATE.floored.up, k = h.t < 0.16 ? (h.t / 0.16) ** 2 : h.t > rise ? Math.max(0, 1 - (h.t - rise) / STATE.floored.up) : 1;
            a = k * k * (3 - 2 * k) * 1.5;
            if (!h.hit && h.t >= 0.16) { h.hit = true; const q = this.m._foot(f.body.position); this.m.story._dust(q, 8, 1.8); this.m.sound('thump', 0.8, q); }
            // Arms out, knees up.
            const R = this._rig(f); if (R) for (const i of [0, 1]) { R.shoulder[i].rotation.z += (i ? 1 : -1) * 1.1 * k; R.thigh[i].rotation.x -= (0.5 + i * 0.4) * k; R.knee[i].rotation.x += 0.8 * k; }
        }
        _q.setFromAxisAngle(h.axis, a); r.quaternion.premultiply(_q);
        if (up) { _a.set(0, up, 0).applyQuaternion(_q); r.position.x -= _a.x; r.position.y += up - _a.y; r.position.z -= _a.z; } else r.position.y += 0.16 * Math.sin(Math.min(1, a) * 1.57);
        if (h.t >= h.secs) this.free(f, 'up');
    }

    // ---- as seen -----------------------------------------------------------------------------------------------------

    // The way out, as seen: fire glowing through the ice and running off it; water drawn off them in a turning ring, with the ice in it.
    _leaving(f, o, k, p, dt) {
        const M = this.m.M;
        if (o.el === 'fire') {
            for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) M.lick({ x: p.x + rnd(0.3), y: p.y + rnd(0.7), z: p.z + rnd(0.3) }, _d.set(rnd(0.6), 1.4 + Math.random(), rnd(0.6)), 0.16 + k * 0.2, 0.3, 1);
            if (Math.random() < dt * 40) this.m.story.steam(p, 1);
            return;
        }
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + o.t * 14, r = 0.45 + k * 0.55; M.orb(_d.set(p.x + Math.sin(a) * r, p.y - 0.5 + k * 0.8 + (i % 2) * 0.25, p.z + Math.cos(a) * r), 0.07 + k * 0.06); }
    }

    // Each limb's place: fn(matrix of a unit ball over it, how high up the body, i).
    _limbs(f, fn, thick = 1, skirt = false) {
        const R = this._rig(f);
        if (R) {
            R.root.updateWorldMatrix(true, true);
            (skirt ? [...LIMBS, SKIRT] : LIMBS).forEach(([of, y0, y1, r, h], i) => fn(_m.multiplyMatrices(of(R).matrixWorld, _n.makeScale(r * thick, (y1 - y0) / 2 * (1 + (thick - 1) * 0.5) * 1.08, r * thick).setPosition(0, (y0 + y1) / 2, 0)), h, i));
        } else {
            const p = f.body.position, r = f.radius;
            for (let i = 0; i < 6; i++) { const a = i * 2.4, s = i ? 0.55 : 1; fn(_m.compose(_c.set(p.x + (i ? Math.cos(a) * r * 0.65 : 0), p.y + (i ? Math.sin(i * 1.7) * r * 0.5 : 0), p.z + (i ? Math.sin(a) * r * 0.65 : 0)), _q.setFromAxisAngle(Y, a), _d.setScalar(r * 1.05 * s * thick)), i / 6, i); }
        }
    }
    _worn(f, dt) {
        const M = this.m.M, h = f.held, p = f.at(new THREE.Vector3()), foot = p.y - 0.95;
        if (h?.kind === 'frozen') {
            // It climbs them, then stands: a rough coat on every limb, and clear ice filling in between.
            const up = Math.min(1, h.t / 0.26);
            const o = h.out, gone = o ? Math.min(1, o.t / o.of) : 0;                       // melting from inside, or lifting off
            this._limbs(f, (m, y) => { const k = Math.max(0, Math.min(1, up * 1.9 - y * 0.95)) * (1 - gone * 0.6); if (k > 0) M.ice(m, k, h.crack); }, 1.32 - (o?.el === 'fire' ? gone * 0.2 : -gone * 0.25), true);
            if (o) this._leaving(f, o, gone, p, dt);
            const k = Math.max(0, Math.min(1, h.t / 0.4 - 0.4)) * (1 - gone);
            if (k > 0 && this._rig(f)) { const r = this._root(f); r.updateWorldMatrix(true, false); for (const [x, y, z, sx, sy, sz] of [[0, 0.62, 0, 0.44, 0.72, 0.4], [0.03, 1.16, 0, 0.42, 0.56, 0.36], [-0.12, 0.22, 0.08, 0.42, 0.3, 0.42]]) M.ice(_m.multiplyMatrices(r.matrixWorld, _n.makeScale(sx * k, sy * k, sz * k).setPosition(x, y, z)), k * 0.8, h.crack, 2); }
            if (Math.random() < dt * 9) this.m.P.mist?.spawn({ x: p.x + rnd(0.4), y: p.y + rnd(0.8), z: p.z + rnd(0.4), vx: rnd(0.2), vy: -0.5, vz: rnd(0.2), max: 1.2, s0: 0.15, s1: 0.7, c0: 0xdff6ff });
            if (h.secs - h.t < STATE.thaw * 1.4 && Math.random() < dt * 30) this.m.P.drop?.spawn({ x: p.x + rnd(0.3), y: p.y + rnd(0.7), z: p.z + rnd(0.3), vx: 0, vy: 0, vz: 0, max: 0.5, s0: 0.09, s1: 0.05 });
            return;
        }
        if (h?.kind === 'clay') { const k = Math.min(1, h.t / 0.15); this._limbs(f, (m, y) => { if (k > y * 0.9) M.clod(m, CLAY); }, 1.22 + h.crack * 0.04, true); return; }
        if (f.chill > 0.05) this._limbs(f, (m, y) => { const k = Math.min(1, f.chill * 1.3 - y); if (k > 0) M.ice(m, k * 0.9, 0); }, 1.12);
        if (f.mudT > 0) { const k = Math.min(1, f.mudT); this._limbs(f, (m, y, i) => { if (i === 11) m.scale(_d.set(0.84, 0.9, 0.84)); if (y < 0.3 || (k === 1 && i === 8)) M.clod(m, MUD); }, 1.16 * (0.8 + 0.2 * k), true); if (f.height < 0.2 && Math.random() < dt * 8) this.m.P.chip?.spawn({ x: p.x + rnd(0.2), y: foot + 0.2, z: p.z + rnd(0.2), vx: rnd(0.6), vy: 0.6, vz: rnd(0.6), max: 0.5, s0: 0.08, s1: 0.06 }); }
        if (soaked(f)) { const k = Math.min(1, (f.wetT - 1.5) * 1.5); this._limbs(f, m => M.ice(m, k, 0, 1), 1.09); }
        if (f.wetT > 0 && Math.random() < dt * (soaked(f) ? 34 : 18)) this.m.P.drop?.spawn({ x: p.x + rnd(0.28), y: p.y - 0.4 + rnd(0.5), z: p.z + rnd(0.28), vx: 0, vy: -0.4, vz: 0, max: 0.5, s0: 0.09, s1: 0.05 });
        if (f.burn) this._alight(f, dt);
        if (f.rootT > 0) for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, k = Math.min(1, f.rootT * 5), q = i % 2 ? 0.24 : 0.34; M.stone(_a.set(p.x + Math.cos(a) * q, foot + 0.1 * k - 0.05 + (i % 2) * 0.13, p.z + Math.sin(a) * q), _q.setFromAxisAngle(Y, a * 3), 0.17 * k); }
        if (f.blindT > 0) for (let i = 0; i < 5; i++) { const a = i * 1.26 + M.t * 2.2, k = Math.min(1, f.blindT * 2); M.veil(_a.set(p.x + Math.cos(a) * 0.24, p.y + 0.62 + 0.12 * Math.sin(i * 2 + M.t * 3), p.z + Math.sin(a) * 0.24), _b.set(-Math.sin(a) * 0.45, 0.12, Math.cos(a) * 0.45), 0.5, 0.95 * k, f.blindOf === 'earth' ? DUST : MIST, i * 0.31); }
    }
    // Flames that hold on to the body, wherever its limbs go, and stream back as it moves.
    _alight(f, dt) {
        const M = this.m.M, k = Math.min(1, f.burn.t * 2), v = f.body.velocity;
        this._limbs(f, (m, y, i) => { if (i % 2 && i !== 5) return; _a.setFromMatrixPosition(m); M.fire(_a, _b.set(-v.x * 0.05 + Math.sin(M.t * 7 + i) * 0.06, 0.42 + 0.12 * Math.sin(M.t * 11 + i * 2), -v.z * 0.05 + Math.cos(M.t * 6 + i) * 0.06), i === 5 ? 0.62 : 0.36, 1.05, k, i * 0.17); });
        if (Math.random() < dt * 12) this.m.P.ember?.spawn({ x: f.body.position.x + rnd(0.3), y: f.at(_a).y + rnd(0.5), z: f.body.position.z + rnd(0.3), vx: rnd(0.5), vy: 2, vz: rnd(0.5), max: 0.8, s0: 0.07, s1: 0.02 });
    }
    clear() { for (const f of this.fighters) { if (f.held) { this._still(f, false); if (f.c) { f.c.frozen = f.c.dazed = 0; if (f.c.ice) f.c.ice.visible = false; } this._up(f); f.held = null; } f.heldT = f.wetT = f.mudT = f.chill = f.rootT = f.blindT = 0; f.slip = null; } }
}
