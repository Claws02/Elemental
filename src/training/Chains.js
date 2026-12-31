// ============================================================
// CHAINS — moves that go on from one another (D-036)
// ============================================================
//
// Three by the way the thumb goes, whatever the element:
//   Spike          thrown up, then a swipe down: driven back into the ground
//   Closing Ring   something turning round them, then a tap: it shuts
//   Return Cut     sideways, then sideways the other way: the first comes back too
// and six that end a pair of elements (COMBOS), with a swipe down:
//   Freeze → Shatter · Firestorm → Fire Tornado · Lava → Eruption ·
//   Steam → Scalding Rain · Mud → Swallowed · Sandstorm → Buried
//
// Asked as a move leaves the hand (Moves._release), of whoever makes it: you,
// a bot, or the other phone. Numbers: data/training.js CHAIN, FINISH.
// ============================================================
import { THREE } from '../engine/lib.js';
import { CHAIN, FINISH, wayOf } from '../data/training.js';
import * as Lights from '../engine/Lights.js';
import { lens } from '../engine/Post.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const rnd = k => (Math.random() - 0.5) * 2 * k;

export class Chains {
    constructor(moves) { this.m = moves; this.driven = []; }
    get now() { return this.m.M.t; }

    /** What `by` could go on to now: { motion, name } or null (the list on screen, the bots). */
    next(by, target) {
        const T = this.now, p = target?.paired;
        if (p && p.by === by && T - p.t < CHAIN.end && FINISH[p.name]) return { motion: 'down', name: FINISH[p.name].name };
        if (this.up(by, target)) return { motion: 'down', name: CHAIN.spike.name };
        if (this._ring(by)) return { motion: 'tap', name: CHAIN.ring.name };
        if (by.sided && T - by.sided.t < CHAIN.cut.secs) return { motion: 'side', name: CHAIN.cut.name };
        return null;
    }
    /** Has `by` thrown `to` up, and are they still up there? */
    up(by, to) { return to?.tossed?.by === by && this.now - to.tossed.t < CHAIN.spike.secs && (to.height > 0.6 || this.now - (to.tossed.begun ?? -9) < CHAIN.spike.late); }
    /** A thumb has come down: what it is about to do counts from here. */
    begin(by, to) { if (this.up(by, to) && to.height > 0.6) to.tossed.begun = this.now; }
    _ring(by) { return this.m.zones.find(z => z.by === by && !z.shut && !z.mv.mine && !z.mv.hide && !z.mv.lava && !z.mv.tornado && !z.mv.follow && !z.mv.across && !z.mv.vent && !z.mv.cage && !z.mv.field && z.t > 0.1 && z.t < z.mv.secs - 0.1); }

    /** `mv` leaves `by`'s hands. → true: it became something else, and is done */
    go(by, mv, target) {
        if (!mv.id || mv.id.endsWith('.ride')) return false;
        const [motion] = wayOf(mv), T = this.now, m = this.m, p = target.paired;
        if (motion === 'down') {
            if (p && p.by === by && T - p.t < CHAIN.end && FINISH[p.name] && target.alive) { target.paired = null; this._finish(p.name, p.els, by, mv, target); return true; }
            // It counts from the swipe, however slow the phone: they are held up while it is made (before).
            if (mv.spike ? target.alive : this.up(by, target)) { target.tossed = null; this._spike(by, mv, target); }
        } else if (motion === 'tap') {
            const z = this._ring(by);
            if (z) { z.shut = { t: 0, r: z.mv.r }; z.mv = { ...z.mv }; m.arena.onCombo?.(CHAIN.ring.name, by, target, [z.mv.el]); }
        }
        if (motion === 'side') {
            const s = by.sided, C = CHAIN.cut, way = mv.way || 1;
            by.sided = { t: T, way };
            if (s && s.way !== way && T - s.t < C.secs) {
                by.sided = null;
                for (const k of ['dmg', 'dps']) if (mv[k]) mv[k] *= C.more;
                this._back(by, target, C);
                m.arena.onCombo?.(C.name, by, target, [mv.el]);
            }
        } else by.sided = null;
        return false;
    }
    // Whatever went out sideways turns round, and comes at them again.
    _back(by, target, C) {
        const m = this.m, side = q => q.by === by && wayOf(q.mv)[0] === 'side';
        for (const s of m.shots) if (side(s) && s.t >= 0 && !s.dead) { const v = s.v.length() * C.back; s.v.copy(target.at(_a)).sub(s.p).setLength(v); s.g = 0; s.back = s.turn = s.split = null; s.hit.clear(); s.life = s.t + 1.6; s.wall = null; m.M.gust(s.p, 1.6, 4, null, []); }
        for (const w of m.waves) if (side(w) && !w.dead) { const p = target.body.position; w.d.set(p.x - w.x, 0, p.z - w.z).normalize(); w.k = 1; w.s = Math.min(w.s, 1.5); w.hit.clear(); }
    }
    _spike(by, mv, to) {
        const C = CHAIN.spike, m = this.m;
        if (to.held?.kind === 'tumble') m.states.free(to, 'up', null, !!to.net);
        to.rush = to.shove = null; to.heldT = 0;
        this.driven.push({ by, to, el: mv.el, mv: { ...mv, bend: null }, t: 0, k: mv.power || 1 });
        m.arena.onCombo?.(C.name, by, to, [mv.el]);
        m.sound('whoosh', 1, to.body.position);
    }
    /** A ring has shut (Moves._zonesOn). */
    shut(z) {
        const C = CHAIN.ring, m = this.m, p = { x: z.x, y: z.y + 0.6, z: z.z };
        for (const f of m.foes(z.by)) { const q = f.body.position, d = Math.hypot(q.x - z.x, q.z - z.z); if (d < z.shut.r + f.radius && q.y - z.y < 5) m.hit(z.by, f, C.dmg * (z.mv.power || 1), z.mv.el, { up: 3, dir: _b.set((z.x - q.x) / (d || 1), 0, (z.z - q.z) / (d || 1)).clone(), push: 3 }); }
        m.splash(z.mv.el, p, 1.5, 1, null); m.story.column(z.mv.el === 'earth' ? 'sand' : z.mv.el, z.x, z.y, z.z, 0.9, 3.4, 0.5);
        lens(p, 2.4, 0.05, { secs: 0.35, ring: true }); m.g.juice.shake(0.3, p);
    }

    // ---- the end of a pair ------------------------------------------------------------------------------------

    _finish(pair, els, by, mv, to) {
        if (['thunder', 'gem'].includes(FINISH[pair].as)) { this.m.subs.finish(FINISH[pair], els, by, mv, to); return; }
        pair = FINISH[pair].as || pair;
        const F = FINISH[pair], m = this.m, M = m.M, S = m.states, L = m.look, k = mv.power || 1, o = { tag: mv.tag, name: F.name }, p = to.at(new THREE.Vector3()), foot = m._foot(p), el = { Freeze: 'water', Firestorm: 'fire', Lava: 'fire', Steam: 'water' }[pair] || 'earth';
        m.arena.onCombo?.(F.name, by, to, els);
        m.tell(mv, 'travel', F.name); m.tell(mv, 'clash', F.name);
        // Everybody within r of where they stand.
        const all = (dmg, r, more = {}) => { for (const f of m.foes(by)) { const q = f.at(new THREE.Vector3()), d = q.distanceTo(p); if (f === to || d < r + f.radius) m.hit(by, f, dmg * k * (f === to ? 1 : 0.6), el, { ...o, ...more, dir: _b.copy(q).sub(p).setY(0).normalize().clone() }); } };
        const end = () => { m.tell(mv, 'impact', 'ends it'); m.tell(mv, 'aftermath', 'what is left lies there'); m.g.juice.shake(0.5, p); if (by.hero || to.hero || to.human) m.g.juice.stop('heavy', p); };
        if (pair === 'Freeze') {
            if (to.held?.kind === 'frozen') S.free(to, 'shattered', null, !!to.net);
            all(F.dmg, F.r, { push: F.push });
            M.shatter(p, 24, 0.4, 8, null, 0, { ice: true, rest: 3 }); m.g.juice.crystals(p, 24); L.crown('ice', p.x, p.z, 1.1, 10, 1.5, { hold: 0.5 }); L.crown('ice', p.x, p.z, 2.3, 16, 1, { wait: 0.06, hold: 0.4 });
            m.sound('crack', 1, p); m.sound('freeze', 1, p); lens(p, 3, 0.05, { secs: 0.35, ring: true }); end();
        } else if (pair === 'Firestorm') {
            all(F.dmg, 1, { burn: F.burn });
            m.zone(by, { ...F.zone, name: F.name, kind: 'zone', dps: F.zone.dps * k, tag: mv.tag, power: k }, p.x, p.z); m.zones.at(-1).to = to;
            m.sound('boom', 1, p); end();
        } else if (pair === 'Lava') {
            m.g.juice.ring({ x: p.x, y: foot.y, z: p.z }, 0xff7a34, F.r, F.wait + 0.1); m.g.elementFx.plates.burst(p.x, p.z, 1);
            m.after(F.wait, () => {
                to.at(p); all(F.dmg, F.r, { up: F.up, burn: F.burn }); m.story.column('fire', p.x, foot.y, p.z, 1.3, 6, 0.9);
                for (let i = 0; i < 26; i++) M.chunk({ x: p.x + rnd(0.7), y: foot.y + 0.3, z: p.z + rnd(0.7) }, _a.set(rnd(5), 7 + Math.random() * 7, rnd(5)), 0.1 + Math.random() * 0.2, { hot: 1, rest: 3 });
                M.pool(p.x, p.z, F.r * 0.7, { kind: 'lava', secs: 2.5 }); m.look.crown('earth', p.x, p.z, F.r * 0.6, 10, 1.5); Lights.flash({ x: p.x, y: p.y + 1, z: p.z }, 0xff7a34, 55, 14, 0.6); m.sound('boom', 1, p); end();
            });
        } else if (pair === 'Steam') {
            all(F.dmg, 1); S.blind(to, F.daze, 'water'); m.story.steam(p, 16);
            m._rain(by, { ...F.rain, dmg: F.rain.dmg * k, name: F.name, el: 'water', kind: 'rain', scald: true, tag: mv.tag, tale: mv.tale, power: k }, to); end();
        } else if (pair === 'Mud') {
            all(F.dmg, F.r); to.mudT = 3; to.slowT = Math.max(to.slowT, F.roots); S.root(to, F.roots); M.pool(p.x, p.z, F.r, { kind: 'mud', turn: 1, secs: F.roots + 0.6 });
            for (let i = 0; i < 9; i++) { const a = i * 0.7, c = Math.cos(a), s = Math.sin(a); M.chunk({ x: p.x + c * F.r, y: foot.y + 0.2, z: p.z + s * F.r }, _a.set(-c * 4, 2.5, -s * 4), 0.14 + Math.random() * 0.1); m.after(i * 0.03, () => m.look.spike('earth', p.x + c * 0.8, p.z + s * 0.8, 1.1, { dx: -c * 0.7, dz: -s * 0.7, hold: F.roots * 0.6 })); }
            m.sound('splash', 1, p); m.sound('slam', 0.8, p); end();
        } else {
            all(F.dmg, F.r, { fells: F.fells }); to.slowT = Math.max(to.slowT, F.slow);
            m.story.column('sand', p.x, foot.y, p.z, 1.8, 4, 0.9);
            for (let i = 0; i < 26; i++) M.chunk({ x: p.x + rnd(1), y: foot.y + 4 + Math.random() * 3, z: p.z + rnd(1) }, _a.set(rnd(1), -9, rnd(1)), 0.1 + Math.random() * 0.14, { rest: 3 });
            m.story._dust(foot, 24, 2.6); lens(p, 2.6, 0.05, { secs: 0.4, ring: true }); m.sound('slam', 1, p); end();
        }
    }

    // ---- per frame ----------------------------------------------------------------------------------------------

    /** Before physics: whoever is being driven down goes down. */
    before(dt) {
        const C = CHAIN.spike, m = this.m;
        // Thrown up, they hang a moment at the top: long enough to be seen, and met.
        for (const f of m.arena.fighters) { const u = f.tossed; if (!u || f.net || f.ride || this.now - u.t > C.secs) continue; const v = f.body.velocity; if (this.now < (u.caught || 0) || v.y < 0.5 && f.height > 1 && (u.hung = (u.hung || 0) + dt) < C.hang) { v.y = Math.max(v.y, -0.6); if (f.hero) f.vitals._vy = 0; } }
        for (const d of this.driven.slice()) {
            d.t += dt;
            const b = d.to.body, done = !d.to.alive || d.to.height < 0.4 || d.t > 0.9;
            if (!done) { if (!d.to.net) { b.velocity.x *= 0.8; b.velocity.z *= 0.8; b.velocity.y = -C.fall; if (d.to.hero) d.to.vitals._vy = 0; } m.puff(d.el, d.to.at(_a), _b.set(0, 6, 0), 1.2); continue; }
            this.driven.splice(this.driven.indexOf(d), 1);
            if (!d.to.alive) continue;
            const p = d.to.at(new THREE.Vector3());
            for (const f of m.foes(d.by)) { const q = f.at(new THREE.Vector3()); if (f === d.to || q.distanceTo(p) < C.r) m.hit(d.by, f, C.dmg * d.k * (f === d.to ? 1 : 0.6), d.el, { fells: 1, name: C.name, dir: _b.copy(q).sub(p).setY(0).normalize().clone() }); }
            m.story.impact(null, d.el, { x: p.x, y: p.y - 0.7, z: p.z }, 1.7); m.look.crown('earth', p.x, p.z, 1.2, 10, 0.9); m.g.elementFx.plates.burst(p.x, p.z, 1); m.g.juice.shake(0.5, p); m.sound('slam', 1, p);
        }
    }
    clear() { this.driven.length = 0; for (const f of this.m.arena.fighters) { f.paired = f.tossed = f.sided = null; } }
}
