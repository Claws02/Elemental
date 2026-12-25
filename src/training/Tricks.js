// ============================================================
// TRICKS — moves that change where things are, and when (D-046)
// ============================================================
//
// Eight that go in a set of your own (Sets.js), two for each element, each a
// thing none of the hundred and twenty does:
//   Slow Fuse        sticks to whoever it hits, and goes off a moment later
//   Burning Double   you slip away, and a burning copy of you stands there
//   Called Stone     comes up out of the ground behind them, and flies to you
//   Burrow           down into the ground, and up again under them; led as you go
//   Rain Cloud       hangs over them, goes where they go, and soaks them
//   Water Tether     a rope between you: they get no further than it lets them
//   Second Wind      the last move you made, thrown again
//   Trade Places     you stand where they stood, and they where you did
//
// What each needs of its own is here; the rest is Moves.js, as for any move.
// Online, everybody moves and hurts only the body on their own phone (Versus.js).
// Numbers: data/training.js, on the moves themselves, and TRICKS.
// ============================================================
import { THREE } from '../engine/lib.js';
import * as Lights from '../engine/Lights.js';
import { Ground } from '../world/Ground.js';
import { MOVES, STATE, TRICKS } from '../data/training.js';
import { lens } from '../engine/Post.js';
import { AIR, MIST } from './Matter.js';
import { role } from './Sets.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const rnd = k => (Math.random() - 0.5) * 2 * k;

export class Tricks {
    constructor(moves) { this.m = moves; this.stuck = []; this.leashes = []; this.under = new Set(); }

    // ---- what a blow leaves on whoever it lands on ------------------------------------------------------------------

    /** Somebody has been hit by a move that holds on to them: a fuse, or a rope. */
    onto(by, to, mv) {
        if (mv.sticks) { this.stuck.push({ by, to, mv, B: mv.sticks, t: 0, at: new THREE.Vector3(rnd(0.12), 0.25 + rnd(0.15), rnd(0.12)) }); this.m.sound('ignite', 0.7, to.at(_a)); }
        if (mv.leash && !this.leashes.some(l => l.to === to && l.by === by)) this.leashes.push({ by, to, mv, L: mv.leash, t: 0, key: Symbol('leash') });
    }
    update(dt) {
        const m = this.m, M = m.M;
        for (const s of this.stuck.slice()) {
            s.t += dt; const k = s.t / s.B.secs, p = s.to.at(_a).add(s.at);
            // It spits faster and faster.
            if (Math.random() < dt * (20 + 90 * k)) m.P.ember?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(2.4), vy: 1 + Math.random() * 3, vz: rnd(2.4), max: 0.4, s0: 0.12, s1: 0.03 });
            M.fire(p, _b.set(0, 0.35 + 0.3 * k, 0), 0.42 + 0.4 * k + 0.12 * Math.sin(s.t * (14 + 40 * k)), 1.35, 1, 0.3); Lights.hold(s, p, 0xff7a34, 10 + 24 * k, 5);
            if (s.t < s.B.secs && s.to.alive) continue;
            this.stuck.splice(this.stuck.indexOf(s), 1); if (s.to.alive || s.t >= s.B.secs) this._blow(s.by, s.mv, s.B, s.to.at(new THREE.Vector3()));
        }
        for (const l of this.leashes.slice()) {
            const { by, to, L } = l, a = by.body.position, b = to.body.position, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1, tight = Math.min(1, d / L.len);
            l.t += dt;
            if (!by.alive || !to.alive || l.t > L.secs || by.held || d > L.len + L.breaks) { this.leashes.splice(this.leashes.indexOf(l), 1); if (by.alive && to.alive && l.t > L.secs && !by.held) this._snap(l, dx / d, dz / d); continue; }
// Swung out to one side and up, so whoever holds it sees it; drawn straighter as it tightens; the end of it goes round them.
            M.tube(l.key, 999, (u, k, out) => {
                const q = Math.min(1, u / 0.72), w = Math.max(0, (u - 0.72) / 0.28), bow = Math.sin(q * Math.PI) * (2.1 - 1.1 * tight), swing = Math.sin(q * 9 - M.t * 11) * 0.09 * (1 + tight);
                to.at(_b); if (w) { const a = Math.atan2(dz, dx) + w * 7; return out.set(_b.x + Math.cos(a) * 0.55, _b.y - 0.25 + 0.35 * w, _b.z + Math.sin(a) * 0.55); }
                _b.x += dx / d * 0.55; _b.z += dz / d * 0.55; _b.y -= 0.25;
                return out.copy(by.hand(_a)).lerp(_b, q).add(_a.set(-dz / d * (bow + swing), bow * 0.35 + swing, dx / d * (bow + swing)));
            }, u => 0.13 + 0.035 * Math.sin(u * 20 - M.t * 18));
            if (Math.random() < dt * 20) m.puff('water', to.at(_a), _b.set(rnd(1), 0.5, rnd(1)), 0.6);
        }
        for (const f of this.under) if (!f.rush?.mv.burrows) this.up(f);
    }
    /** Just before physics. Out at the end of the rope nothing lets them go further, and it swings them back. */
    before(dt) {
        for (const { by, to, L } of this.leashes) {
            if (to.net) continue;
            const a = by.body.position, b = to.body.position, v = to.body.velocity, d = Math.hypot(a.x - b.x, a.z - b.z) || 1, x = (a.x - b.x) / d, z = (a.z - b.z) / d, over = d - L.len; if (over <= 0) continue;
            const out = -(v.x * x + v.z * z), k = Math.max(0, out) + Math.min(1, over) * L.pull * 0.6; v.x += x * k; v.z += z * k;
        }
    }
    // Its time is up: one pull, and it breaks over them.
    _snap(l, x, z) {
        const { by, to, mv, L } = l;
        this.m.hit(by, to, L.snap * (mv.power || 1), 'water', { name: mv.name, tag: mv.tag, push: L.pull, up: 3, dir: _b.set(x, 0, z).clone() });
        this.m.splash('water', to.at(new THREE.Vector3()), 1, 0.7, mv, { on: to }); this.m.tell(mv, 'aftermath', 'one last pull, and it lets go');
    }
    /** All of it at once, round `p`. */
    _blow(by, mv, B, p) {
        const m = this.m, q = Math.sqrt(mv.power || 1), r = B.r * q;
        for (const f of m.foes(by)) { const c = f.at(_a), d = c.distanceTo(p); if (d < r + f.radius && !(d > 1 && m._shielded(f, p, c))) m.hit(by, f, B.dmg * (mv.power || 1) * (1 - 0.3 * d / r), mv.el, { ...B, name: mv.name, tag: mv.tag, chain: mv.chain, dir: _b.copy(c).sub(p).setY(0).normalize().clone() }); }
        const at = new THREE.Vector3(p.x, Ground.height(p.x, p.z), p.z), S = { ...B, el: mv.el, name: mv.name, kind: 'burst', tale: mv.tale };
        m._area(by, S, o => Math.hypot(o.x - p.x, o.z - p.z) < r && Math.abs(o.y - p.y) < 2.5, at);
        m.story.burst(S, mv.el, at, r); m.tell(mv, 'impact', 'goes off'); m.tell(mv, 'aftermath', 'scorched all round');
        m.g.juice.shake(0.35, at); m.sound('boom', 1, at); Lights.flash(p, 0xff7a34, 40, 11, 0.4);
    }

    // ---- a burning double --------------------------------------------------------------------------------------------

    /** `by` slips off, and leaves this where they stood: a trap (Moves.zone) with their shape. */
    double(by, mv) {
        const p = by.body.position, m = this.m, limbs = [];
        m.states._limbs(by, M => limbs.push(new THREE.Vector3().setFromMatrixPosition(M)));
        m.zone(by, { ...mv }, p.x, p.z); const z = m.zones.at(-1); z.limbs = limbs.length ? limbs : [0.3, 0.7, 1.1, 1.5].map(h => new THREE.Vector3(p.x, z.y + h, p.z)); z.y0 = z.y;
        by.hiddenT = Math.max(by.hiddenT, mv.hides); by.shove = { x: -Math.sin(by.facing) * mv.slips, z: -Math.cos(by.facing) * mv.slips, t: 0.32 }; if (by.body.velocity.y < 2) by.body.velocity.y = 3;
        for (let i = 0; i < 16; i++) m.puff('fire', _a.copy(limbs[i % limbs.length] || p), _b.set(rnd(3), 1 + Math.random() * 2, rnd(3)), 1.2);
        m.tell(mv, 'travel', 'steps out of itself, and stands there burning');
    }
    /** The double an enemy of `f` has standing, for a bot to be taken in by. */
    decoy(f) { return this.m.zones.find(z => z.limbs && this.m.enemy(f, z.by)) || null; }
    /** …burning there. Something of theirs through it, and it goes off as well. → true when it does */
    burns(z, dt) {
        const m = this.m, M = m.M, k = Math.min(1, z.t * 6) * Math.min(1, (z.mv.secs - z.t) * 3);
        z.limbs.forEach((p, i) => { _a.copy(p); _a.x += Math.sin(M.t * 5 + i) * 0.03; for (const j of [0, 1]) M.fire(_a, _b.set(Math.sin(M.t * 7 + i * 2) * 0.06, 0.34 - j * 0.12, Math.cos(M.t * 6 + i) * 0.06), (i === 4 || i === 5 ? 0.62 : 0.4) * k, 1.1 + j * 0.3, 0.95 * k, i * 0.17 + j * 0.4); });
        Lights.hold(z, { x: z.x, y: z.y + 1.2, z: z.z }, 0xff7a34, 22 * k, 8);
        if (Math.random() < dt * 26) { const p = z.limbs[Math.random() * z.limbs.length | 0]; m.P.ember?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(0.5), vy: 1.6, vz: rnd(0.5), max: 0.8, s0: 0.09, s1: 0.02 }); }
        for (const s of m.shots) if (!s.dead && s.t >= 0 && m.enemy(s.by, z.by) && Math.hypot(s.p.x - z.x, s.p.z - z.z) < 0.7 + s.r && s.p.y - z.y < 2.2) { s.dead = true; return true; }
        return false;
    }

    // ---- under the ground --------------------------------------------------------------------------------------------

    /** Down: nothing finds them there. */
    down(f) { this.under.add(f); f.buried = true; this.m.states._root(f).visible = false; const p = this.m._foot(f.body.position); this.m.M.shatter({ x: p.x, y: p.y + 0.2, z: p.z }, 12, 0.35, 4); this.m.story._dust(p, 14, 2.2); this.m.look.crown('earth', p.x, p.z, 0.8, 8, 0.7); this.m.sound('crack', 1, p); }
    up(f) { this.under.delete(f); f.buried = false; this.m.states._root(f).visible = true; }
    /** Going along down there: the ground humps up over them. → true when it is time to come up */
    burrow(f, r, dt) {
        const m = this.m, p = f.body.position, q = r.target.body.position, y = Ground.height(p.x, p.z);
        if ((r.hump = (r.hump || 0) - dt) <= 0) { r.hump = 0.045; m.look.spike('earth', p.x + rnd(0.2), p.z + rnd(0.2), 0.55, { dx: -r.d.x * 0.3, dz: -r.d.z * 0.3 }); m.g.elementFx.plates.burst(p.x, p.z, 0.45); m.story._dust(p, 3, 1.4); m.story.stain({ x: p.x, y, z: p.z }, 'crack', 1); }
        m.M.chunk({ x: p.x + rnd(0.5), y: y + 0.1, z: p.z + rnd(0.5) }, _b.set(rnd(1.5), 2.5 + Math.random() * 2, rnd(1.5)), 0.08 + Math.random() * 0.1);
        return r.t > r.mv.secs || (!r.led && r.t > 0.25 && Math.hypot(q.x - p.x, q.z - p.z) < 0.9);
    }
    /** Up, and whoever is over them goes up as well. */
    out(f, mv) {
        const m = this.m, p = f.body.position, at = new THREE.Vector3(p.x, Ground.height(p.x, p.z), p.z), k = Math.sqrt(mv.power || 1), r = mv.r * k;
        this.up(f); f.rush = null; f.body.velocity.set(0, 6.5, 0);
        for (const t of m.foes(f)) { const q = t.body.position, d = Math.hypot(q.x - at.x, q.z - at.z); if (d < r + t.radius && q.y - at.y < 3.2) m.hit(f, t, mv.dmg, 'earth', { ...mv, dir: _b.set(q.x - at.x, 0, q.z - at.z).normalize().clone() }); }
        m._area(f, mv, o => Math.hypot(o.x - at.x, o.z - at.z) < r && Math.abs(o.y - at.y) < 2.5, at);
        m.look.crown('earth', at.x, at.z, r * 0.55, 11, 1.5); m.story.burst({ ...mv, kind: 'burst' }, 'earth', at, r); m.M.shatter({ x: at.x, y: at.y + 0.4, z: at.z }, 16, 0.4, 6);
        m.tell(mv, 'impact', 'up out of the ground, under them'); m.tell(mv, 'aftermath', 'a hole, and stones thrown about it'); m.g.juice.shake(0.4, at); m.sound('slam', 1, at);
    }

    // ---- a cloud ------------------------------------------------------------------------------------------------------

    /** After them, not as fast as they can run; and it rains. */
    cloud(z, dt) {
        const m = this.m, M = m.M, C = TRICKS.cloud, k = Math.min(1, z.t * 3) * Math.min(1, (z.mv.secs - z.t) * 2.5), r = z.mv.r, H = C.high;
        if (z.to?.alive) { const p = z.to.body.position, dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz), s = Math.min(d, C.speed * dt); if (d > 0.05) { z.x += dx / d * s; z.z += dz / d * s; } z.y = Ground.height(z.x, z.z); if (z.pool) { z.pool.x = z.x; z.pool.z = z.z; } }
        for (let i = 0; i < 15; i++) { const a = i * 2.4 + M.t * (i % 2 ? 0.5 : -0.4), q = r * (0.15 + 0.75 * ((i * 0.618) % 1)); M.veil(_a.set(z.x + Math.cos(a) * q, z.y + H + 0.35 * Math.sin(i * 1.7 + M.t), z.z + Math.sin(a) * q), _b.set(-Math.sin(a) * 0.9, 0.1, Math.cos(a) * 0.9), 1.25 * k, 0.95 * k, MIST, i * 0.23); }
        // Rain, drawn as long drops each frame, not as sprites that live and die: there is always as much of it.
        for (let i = 0; i < 26; i++) { const a = i * 2.4 + z.seed * 6, q = r * Math.sqrt((i * 0.618) % 1), y = H - 0.3 - (M.t * 10 + i * 1.37) % (H - 0.3); _a.set(z.x + Math.cos(a) * q, z.y + y, z.z + Math.sin(a) * q); M.veil(_a, _b.set(0, 0.75, 0), 0.13, 1, AIR, i * 0.31); if (i % 2) M.orb(_a, 0.085 * k, _b.set(0, -30, 0), 1, 0.5); }
        if (Math.random() < dt * 30) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; m.P.mist?.spawn({ x: z.x + Math.cos(a) * q * 0.9, y: z.y + H - 0.1 + rnd(0.2), z: z.z + Math.sin(a) * q * 0.9, vx: rnd(0.3), vy: 0, vz: rnd(0.3), max: 0.7, s0: 0.8, s1: 1.5, c0: 0x5d7288, c1: 0x4c6076 }); }
        if (Math.random() < dt * 22) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; M.crown({ x: z.x + Math.cos(a) * q, y: z.y + 0.03, z: z.z + Math.sin(a) * q }, 0.25, 0.2, 0.25); }
        for (const f of m.foes(z.by)) if (Math.hypot(f.body.position.x - z.x, f.body.position.z - z.z) < r + f.radius) { f.wetT = Math.max(f.wetT || 0, STATE.soaked.secs); f.burn = null; }
    }

    // ---- places traded -------------------------------------------------------------------------------------------------

    /** You there, and them here; and what they had in the air for you turns round. */
    swap(by, mv, target) {
        const m = this.m, a = by.before?.(target.body.position) || by.body.position, b = target.before?.(by.body.position) || target.body.position, A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z);
        if (Math.hypot(A.x - B.x, A.z - B.z) > mv.reach) { m.splash('air', by.at(new THREE.Vector3()), 0.8, 0.5, mv); return; }
        for (const s of m.shots.slice()) if (!s.dead && s.t >= 0 && !s.grip && s.by === target && !by.net && s.v.y > -6 && s.p.distanceTo(A) < TRICKS.swap.turns) m._turn(s, by);
        const go = (f, to, from) => { if (f.net) return; const p = f.body.position; p.x = to.x; p.z = to.z; p.y = Ground.height(to.x, to.z) + (f.radius || 0.5) + Math.max(0.1, from.y - Ground.height(from.x, from.z) - (f.radius || 0.5)); f.body.velocity.set(0, 1.5, 0); f.body.previousPosition?.copy(p); f.body.interpolatedPosition?.copy(p); };
        go(by, B, A); go(target, A, B);
        by.rush = by.shove = null; if (!target.net) { target.rush = target.shove = null; }
        for (const [p, f] of [[A, by], [B, target]]) { m.M.gust(p, 3, 7, null, m.arena.fighters); lens(_a.copy(p).setY(p.y + 0.4), 2, 0.09, { secs: 0.45, ring: true }); for (let i = 0; i < 12; i++) { const w = i / 12 * 6.283; m.M.drift({ x: p.x + Math.cos(w) * 0.7, y: p.y - 0.6 + i % 4 * 0.5, z: p.z + Math.sin(w) * 0.7 }, { x: -Math.sin(w) * 5, y: 1.2, z: Math.cos(w) * 5 }, 0.8, 0.5, AIR, 0.9); } m.story._dust(p, 8, 2); f.act(true); }
        m.hit(by, target, mv.dmg, 'air', { ...mv, dir: null }); if (target.c) { target.c.daze?.(TRICKS.swap.daze); }
        const d = _b.copy(A).sub(B).setY(0).normalize(); by.face(d.clone());
        m.sound('gust', 1, A); m.sound('vault', 0.8, B); m.tell(mv, 'travel', 'the wind takes them both'); m.tell(mv, 'impact', 'each stands where the other did'); m.tell(mv, 'aftermath', 'dust turning where they were');
        m.arena.onSwap?.(by, target);
    }

    // ---- the last one again ---------------------------------------------------------------------------------------------

    /** What Second Wind (`mv`) throws for `by`: their last move, or itself if there is none that strikes. */
    again(by, mv) {
        const [el, mo, k] = (by.made || '').split('.'), was = MOVES[el]?.[mo]?.[k];
        if (!was || was.again || was.dive || was.kind === 'swap' || role(was) === 'guard') return mv;
        const out = { ...was, name: `Second Wind: ${was.name}`, id: was.id, heft: mv.heft, echo: true };
        for (const q of ['dmg', 'dps']) if (out[q]) out[q] *= mv.again;
        for (const q of ['then', 'under', 'mine', 'sticks']) if (out[q]?.dmg) out[q] = { ...out[q], dmg: out[q].dmg * mv.again };
        return out;
    }

    clear() { this.stuck.length = this.leashes.length = 0; for (const f of [...this.under]) this.up(f); }
}
