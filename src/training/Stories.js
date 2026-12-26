// ============================================================
// STORIES — each element's own, in every move (Training Arena)
// ============================================================
//
// A move is told in five beats: where it comes from (source), how it goes
// (travel), what it does when it gets there (impact), what it leaves
// (aftermath), and what else it met on the way (clash).
//
//   earth  torn out of the ground, or picked up from what lies there · heavy, turning,
//          shedding dust · breaks what it hits, and itself · rubble lies about, and can
//          be kicked, blown, dragged under or thrown again
//   fire   drawn from a flame nearby, or struck from a spark in the palm · streams back
//          from where it is going, leans on the wind · bursts, clings, burns · scorched
//          ground, small fires, smoke; water ends it in steam
//   water  drawn in a rope from a pool or a puddle, or poured from the gourd at their hip · a heavy
//          clear body that wobbles and drips · throws up a crown · puddles that shine,
//          freeze, turn to mud, or boil away; whoever was hit drips
//   air    drawn in from all round: cloaks, dust and leaves go with it · seen by the
//          light it bends and what it carries · shoves everything loose · dust settles
//
// Moves.tell() writes each beat down as it happens; qa/stories.js reads them, and
// then looks at the world and the picture to see that it was true.
// ============================================================
import { THREE } from '../engine/lib.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { ripple } from '../world/WaterBodies.js';
import { lens } from '../engine/Post.js';
import { GATHER, MATTER, POWER } from '../data/training.js';
import { SUBS } from '../data/subtypes.js';
import { takes } from './Tempo.js';
import { PUFF, TRAIL } from './Bursts.js';

const _m = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const rnd = k => (Math.random() - 0.5) * 2 * k;
const each = (n, fn) => { for (let i = 0; i < n; i++) { const a = (i + Math.random() * 0.5) / n * 6.283; fn(Math.cos(a), Math.sin(a), i); } };
const foot = p => ({ x: p.x, y: Ground.height(p.x, p.z), z: p.z });

export class Stories {
    constructor(moves) { Object.assign(this, { m: moves, M: moves.M, g: moves.g, P: moves.P, cols: [] }); }

    // ---- where it comes from ---------------------------------------------------------------------------------

    /** A real source of `el` within reach of `by`: { p, what } or null. */
    near(by, el) {
        const c = by.body.position, R = POWER.reach, M = this.M;
        let best = null, bd = R;
        const try_ = (x, y, z, what, o) => { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; best = { p: new THREE.Vector3(x, y, z), what, o }; } };
        if (el === 'earth') for (const s of M.loose) { if (!s.to && !s.ice && s.t > 0.8 && s.r > 0.07) try_(s.p.x, s.p.y, s.p.z, 'a stone lying there', s); }
        if (el === 'fire') {
            for (const f of M.fires) try_(f.x, f.y + 0.3, f.z, 'a fire still burning', f);
            for (const q of [...this.m.zones, ...this.m.walls]) if (q.mv.el === 'fire') try_(q.x, q.y + 0.4, q.z, 'a fire still burning', q);
            for (const t of [...this.g.fire.flammables.keys(), ...this.g.fire.sources.map(s => s.thing)]) if (this.g.fire.flammables.has(t) ? this.g.fire.isBurning(t) : true) { const p = t.pos(); try_(p.x, p.y + 0.5, p.z, 'something alight', t); }
        }
        if (el === 'water') {
            for (const c of M.loose) if (c.ice && !c.to) try_(c.p.x, c.p.y, c.p.z, 'a piece of ice', null);
            for (const q of M.pools) if (q.kind === 'water' || q.kind === 'ice') try_(q.x, q.y + 0.05, q.z, 'a puddle', q);
            const W = this.g.world.waters;
            for (const b of W?.bodies || []) if (!b.lava) { const p = W.nearest(b, c); try_(p.x, p.y, p.z, 'the pond', null); }
        }
        if (el === 'air' && by.height > 1.2) return { p: by.at(new THREE.Vector3()), what: 'the wind up there' };
        return best;
    }
    /** A mark on the ground; not another on top of one: they'd add up to a black hole. */
    stain(p, kind, size) {
        const T = this.M.t, L = this.stains = (this.stains || []).filter(q => T - q.t < 9);
        if (L.some(q => q.kind === kind && Math.hypot(q.x - p.x, q.z - p.z) < Math.max(size, q.size) * 0.45)) return;
        L.push({ x: p.x, z: p.z, kind, size, t: T });
        this.g.juice.decal(p, kind, size);
    }
    /** The element comes to the caster. → where a shot starts from */
    source(by, mv, src, to) {
        const el = mv.el, p = by.body.position, hand = () => by.hand(_d), k = Math.sqrt(mv.power || 1);
        const at = src?.p.clone() || new THREE.Vector3(p.x + to.x * 0.7 + rnd(0.3), Ground.height(p.x + to.x * 0.7, p.z + to.z * 0.7), p.z + to.z * 0.7 + rnd(0.3));
        const up = by.height > 1;                                   // in the air: from further down, or out of the sky
        if (el === 'earth') {
            if (src?.o) { this.M.loose.splice(this.M.loose.indexOf(src.o), 1); this.M.chunk(src.p, _a.set(0, 0, 0), src.o.r, { to: hand, pull: MATTER.gather * 1.4 }); }
            else { this.g.elementFx.plates.burst(at.x, at.z, 0.35 * k); this.stain(at, 'crack', 0.9 * k); }
            for (let i = 0; i < 4; i++) this.M.chunk({ x: at.x + rnd(0.5), y: at.y, z: at.z + rnd(0.5) }, _a.set(0, 0, 0), 0.06 + Math.random() * 0.08, { to: hand, pull: MATTER.gather * (1.2 + Math.random()) });
            this._dust(at, 4, 0.7); this.M.puffs.burst(PUFF.dust, at, 4, 0.34 * k, 1.6, 0.6, { flat: 0.7 });
            this.m.tell(mv, 'source', src?.what || 'torn out of the ground');
        } else if (el === 'fire') {
            const from = src?.p || null;
            if (from) { const h = hand().clone(); for (let i = 0; i < 7; i++) this.M.lick(from, _a.copy(h).sub(from).multiplyScalar(4.4 + i * 0.5), 0.3, 0.3); if (src.o?.life && src.o.r) src.o.t = Math.max(src.o.t, src.o.life - 0.5); }
            const h = by.hand(new THREE.Vector3());
            for (let i = 0; i < 9; i++) { _a.set(rnd(1), rnd(1), rnd(1)).normalize(); this.P.ember?.spawn({ x: h.x + _a.x * 0.6, y: h.y + _a.y * 0.6, z: h.z + _a.z * 0.6, vx: -_a.x * 5, vy: -_a.y * 5, vz: -_a.z * 5, max: 0.13, s0: 0.07, s1: 0.03 }); }
            this.M.lick(h, _a.set(rnd(0.4), 1, rnd(0.4)), 0.42 * k, 0.2, 1.2);
            this.m.tell(mv, 'source', src?.what || 'a spark in the palm');
        } else if (el === 'water') {
            const jug = !src && by.flask(at), A = up && !src && !jug ? at.set(p.x + rnd(1.5), p.y + 1.6, p.z + rnd(1.5)) : at, H = by.hand(new THREE.Vector3()), lift = 0.5 + A.distanceTo(H) * 0.16;
            this.M.tube(Symbol('draw'), 0.3, (u, q, out) => { const s = Math.max(0, Math.min(1, q * 1.9 - 0.75 + u * 0.75)); by.hand(H); return out.copy(A).lerp(H, s).add(_b.set(Math.sin(s * 9 + q * 20) * 0.07, Math.sin(s * Math.PI) * lift, 0)); }, u => (0.05 + 0.055 * k) * Math.sin(Math.min(1, u * 0.9 + 0.1) * Math.PI));
            for (let i = 0; i < 6; i++) this.P.drop?.spawn({ x: A.x + rnd(0.3), y: A.y + 0.05, z: A.z + rnd(0.3), vx: rnd(1), vy: 1.5 + Math.random() * 2, vz: rnd(1), max: 0.4, s0: 0.1, s1: 0.05 });
            if (src?.o) { src.o.r *= 0.86; if (src.o.r < 0.25) src.o.t = src.o.life; } else if (!src && !up && !jug) this.stain(at, 'wet', 0.7);
            if (Ground.water(A.x, A.z)) ripple(A.x, A.z, 1);
            this.m.tell(mv, 'source', src?.what || (jug ? 'poured from the gourd at the hip' : up ? 'wrung out of the air' : 'wrung out of the ground'));
        } else {
            // Breath drawn in: whatever is loose goes with it.
            const h = by.hand(new THREE.Vector3()), n = this.M.gust(p, 3.2 * k, -3.2, null, this.m.arena.fighters);
            for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, r = 1.1 + Math.random() * 1.5, y = Math.random() * 1.6; const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, Y = foot(p).y + y; this.P[i % 3 ? 'streak' : 'dust']?.spawn({ x, y: Y, z, vx: (h.x - x) * 5, vy: (h.y - Y) * 5, vz: (h.z - z) * 5, max: 0.19, s0: i % 3 ? 0.22 : 0.3, s1: 0.08 }); }
            lens(h, 0.8 * k, -0.016, { secs: 0.22 });
            this.m.tell(mv, 'source', src?.what || `drawn in from all round (${n} things stirred)`);
        }
        return at;
    }

    // ---- on its way ---------------------------------------------------------------------------------------------

    /** A shot, drawn: and what it sheds, and stirs, as it goes. */
    shot(s, dt) {
        if (s.look === 'crystal') { this.m.subs.shot(s); if (s.t >= 0) this.M.trails.add(s, s.p, s.r * 0.9, TRAIL.air, 0.22); return; }
        const p = s.p, el = s.look, hung = s.mv.hangs && s.t < 0, grown = hung ? 0.9 : s.t < 0 ? 0.35 + 0.65 * (1 + s.t / MATTER.gather) : 1, r = s.r * grown, h = p.y - Ground.height(p.x, p.z), wild = Math.random();
        if (s.t >= 0) this.m.tell(s.mv, 'travel', { fire: 'streams back from where it goes', water: 'a body of water, dripping', earth: 'turns, and sheds dust', air: 'bends the light, drags dust under it', ice: 'a spear, smoking cold' }[el]);
        _a.copy(s.v).normalize();
        if (s.t >= 0 && !s.slab) this.M.trails.add(s, p, { fire: r * 1.5, water: r * 0.95, earth: r * 0.95, ice: r * 0.8, air: r * 1.25 }[el] ?? r, TRAIL[s.hot ? 'fire' : el], { earth: 0.3, air: 0.2 }[el] ?? 0.26);
        if (s.slab) {                                                // half a wall, end over end
            const n = 5, S = s.slab, W = S.w, T = s.t * 4.2;
            _q.setFromAxisAngle(_b.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw)), T);
            for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W * (1 - Math.min(0.35, s.t * 0.4)); _c.set(Math.cos(S.yaw) * u, 0, -Math.sin(S.yaw) * u).add(p); _d.set(0, -S.h / 2, 0).applyQuaternion(_q); this.M.slab(_c.add(_d), _q2.setFromAxisAngle(UP, S.yaw).premultiply(_q), W / n * 1.1, S.h * (0.95 + 0.14 * Math.sin(i * 3.1 + S.seed)), 0.52, s.hot || 0); }
            if (wild < dt * 40) this._dust({ x: p.x, y: p.y, z: p.z }, 1, 0.5);
            this.m.tell(s.mv, 'travel', 'half a wall, end over end');
            if (!s.hot) return;
        }
        if (el === 'fire' || s.hot) {
            const L = hung ? 0.12 : s.t < 0 ? 0.6 : 1;
            if ((s.mv.big || s.hot) && !s.slab) this.M.stone(p, _q.setFromAxisAngle(_b.set(1, 0.4, 0.2).normalize(), s.spin + s.t * 5), r * (s.hot ? 1.1 : 0.72), 0.7);
            for (let i = 0; i < 2; i++) this.M.fire(_b.copy(p).addScaledVector(_a, r * (0.35 - i * 0.2)), _c.copy(_a).multiplyScalar(-r * (3.4 + i * 1.6) * L).add(_d.set(0, r * (hung ? 2.6 : 0.8), 0)), r * (2.7 - i * 0.7), 1.25 - i * 0.25, 1, s.spin + i * 0.37);
            if (wild < dt * 40) this.P.ember?.spawn({ x: p.x + rnd(r), y: p.y + rnd(r), z: p.z + rnd(r), vx: s.v.x * 0.15 + rnd(1), vy: 1 + rnd(1), vz: s.v.z * 0.15 + rnd(1), max: 0.7, s0: 0.09, s1: 0.02 });
            if (wild > 1 - dt * (8 + r * 16)) this.g.fx.smoke?.spawn({ x: p.x, y: p.y + r * 0.5, z: p.z, vx: 0, vy: 0.8, vz: 0, max: 0.9, s0: r, s1: r * 3 });
            Lights.hold(s, p, 0xff7a34, 14 + r * 16, 8);
            if (r > 0.5) lens(p, r * 2.4, 0.008);
        }
        if (el === 'water') {
            this.M.orb(p, r * 1.12, s.t < 0 ? null : s.v);
            lens(p, r * 1.7, 0.012);
            if (wild < dt * (26 + r * 40)) this.P.drop?.spawn({ x: p.x + rnd(r * 0.6), y: p.y - r * 0.5, z: p.z + rnd(r * 0.6), vx: s.v.x * 0.35 + rnd(0.6), vy: rnd(0.6), vz: s.v.z * 0.35 + rnd(0.6), max: 0.55, s0: 0.13, s1: 0.06 });
        } else if (s.mv.long && !s.slab) {                            // a spear of stone
            const L = s.mv.long * grown; _q.setFromUnitVectors(UP, _a);
            this.M.slab(_b.copy(p).addScaledVector(_a, -L * 0.6), _q, r * 0.95, L, r * 0.95); this.M.stone(_b.copy(p).addScaledVector(_a, L * 0.42), _q, r * 0.75);
            if (wild < dt * 50) this.P.dust?.spawn({ x: p.x, y: p.y, z: p.z, vx: s.v.x * 0.1, vy: 0.2, vz: s.v.z * 0.1, max: 0.6, s0: 0.2, s1: 0.7 });
        } else if (el === 'earth' && !s.hot) {
            this.M.stone(p, _q.setFromAxisAngle(_b.set(1, 0.4, 0.2).normalize(), s.spin + s.t * 9), r * 1.15);
            if (wild < dt * (18 + r * 50)) this.P.dust?.spawn({ x: p.x + rnd(r * 0.5), y: p.y + rnd(r * 0.5), z: p.z + rnd(r * 0.5), vx: s.v.x * 0.08, vy: 0.2, vz: s.v.z * 0.08, max: 0.7, s0: 0.12 + r * 0.4, s1: 0.4 + r });
            if (r > 0.35 && wild > 1 - dt * 5) this.M.chunk(p, _b.copy(s.v).multiplyScalar(0.5), 0.05 + Math.random() * 0.05);
        } else if (el === 'air') {
            lens(p, r * 2.6, 0.026);
            // Blades of it, turning about the way they go; out of the sky, a rope of it with them on the end.
            { const T = this.M.t * 13 + s.spin, w = r * (s.v.y < -6 ? 3 : 2.5); this.M.blade(p, _a, w, 0.95 * grown, T); this.M.blade(_b.copy(p).addScaledVector(_a, -r * 0.7), _a, w * 0.8, 0.75 * grown, T + 1.57); if (s.v.y < -6 && s.t >= 0) this.M.rope(p.x, p.y - 0.2, p.z, r * 2.2, 6, 0.9, 2); }
            for (let i = 0; i < 5; i++) { const a = i * 1.257 + this.M.t * 16, c = Math.cos(a) * r, e = Math.sin(a) * r; _b.copy(s.v).multiplyScalar(-0.09); _c.set(p.x - c * _b.z / (_b.length() || 1), p.y + e, p.z + c * _b.x / (_b.length() || 1)); this.M.veil(_c, _b, 0.34 + r * 0.3, 0.9, i % 2 ? 0 : 2, i * 0.3); }
            if (Math.random() < dt * 22) this.M.leaf(p, _a.copy(s.v).multiplyScalar(0.5).add(_b.set(rnd(2), rnd(2), rnd(2))));
            if (h < 2.2 && s.t >= 0) {
                if (wild < dt * 34) this.P.dust?.spawn({ x: p.x + rnd(0.3), y: p.y - h + 0.1, z: p.z + rnd(0.3), vx: s.v.x * 0.14 + rnd(0.6), vy: 1.1, vz: s.v.z * 0.14 + rnd(0.6), max: 0.8, s0: 0.2, s1: 0.8 });
                for (const c of this.M.loose) if (!c.to && Math.abs(c.p.x - p.x) < 1 && Math.abs(c.p.z - p.z) < 1 && c.p.y - p.y + h < 1.4) { c.v.addScaledVector(s.v, dt * 1.6 / (0.5 + c.r * 3)); c.v.y += dt * 14; c.down = false; }
            }
        } else if (el === 'ice') {
            // Out of the sky, icicles as long as an arm, trailing cold.
            if (s.v.y < -6 && s.t >= 0) { const L = r * 6.5; this.M.ice(_m.compose(_b.copy(p).addScaledVector(_a, -L * 0.3), _q.setFromUnitVectors(UP, _a), _c.set(r * 1.7, L, r * 1.7)), 1, 0, 2); this.M.blade(_b.copy(p).addScaledVector(_a, -L * 0.4), _a, r * 2.6, 0.55, s.spin); }
            if (wild < dt * 40) this.P.mist?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(0.3), vy: -0.3, vz: rnd(0.3), max: 0.6, s0: 0.14, s1: 0.5, c0: 0xdff6ff }); }
        // Low over water, it leaves a wake.
        if (h < 1.8 && (s.wake = (s.wake || 0) - dt) <= 0 && Ground.water(p.x, p.z)) { s.wake = 0.12; ripple(p.x, p.z, 0.7); }
    }

    // ---- there --------------------------------------------------------------------------------------------------------

    /** It lands at `p`, `r` across. `d`: the way it was going. `on`: somebody. */
    impact(mv, el, p, r, { d = null, on = null, k = 0.5, hot = 0 } = {}) {
        if (mv?.sub && el !== 'ice' && this.m.subs.impact(mv, p, r, on)) return;
        const f = foot(p), low = p.y - f.y < 1.7, big = r > 1.2, M = this.M;
        if (el === 'earth') {
            M.shatter(p, Math.round(5 + r * 7), Math.min(0.5, 0.12 + r * 0.22), 2.6 + r * 1.3, d ? _a.copy(d).multiplyScalar(-0.5) : null, hot);
            this._dust(p, 5 + r * 5, 1.2 + r); this._cloud(p, r, d);
            if (low) { this.stain(f, 'crack', 0.7 + r * 0.8); if (big) this.g.elementFx.plates.burst(f.x, f.z, Math.min(1, r * 0.3)); }
            this.m.tell(mv, 'impact', 'breaks'); this.m.tell(mv, 'aftermath', 'rubble lies there');
        } else if (el === 'fire') {
            each(Math.round(7 + r * 5), (c, s) => { const q = 0.35 + Math.random() * 0.8; M.lick({ x: p.x + rnd(0.2), y: p.y + rnd(0.2), z: p.z + rnd(0.2) }, _a.set(c * (2 + r * 3) * q, 0.5 + Math.random() * (2.5 + r * 1.6), s * (2 + r * 3) * q), (0.35 + r * 0.25) * (0.6 + Math.random() * 0.6), 0.22 + Math.random() * (0.2 + r * 0.08), 1.15); });
            for (let i = 0; i < 8 + r * 5; i++) this.P.ember?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(4 + r), vy: 2 + Math.random() * 4, vz: rnd(4 + r), max: 0.6 + Math.random() * 0.7, s0: 0.1, s1: 0.02 });
            M.puffs.burst(PUFF.fire, p, Math.round(5 + r * 3), 0.34 + r * 0.32, 2.2 + r * 1.9, 0.42 + r * 0.14, { flat: 0.15, dir: d, rise: 2.4 }); M.puffs.add(PUFF.fire, p, _a.set(0, 0.6, 0), 0.5 + r * 0.5, 0.34 + r * 0.1, { heat: 1.1, from: 0.6 });
            Lights.flash({ x: p.x, y: p.y + 0.4, z: p.z }, 0xff8436, 26 + r * 16, 7 + r * 3, 0.4);
            let left = 'smoke';
            if (p.y - f.y < 2.2) { const lit = M.burn(f.x, f.z, Math.max(0.3, Math.min(1.6, r * 0.6)), MATTER.ember * (big ? 1.4 : 1)); if (lit) { this.stain(f, 'scorch', 0.8 + r); left = 'the ground burns, scorched'; } else { this.steam(f, 4); left = 'steam off the water'; } }
            lens(p, 1 + r, 0.02, { secs: 0.35, ring: true });
            this.m.tell(mv, 'impact', 'bursts and clings'); this.m.tell(mv, 'aftermath', left);
        } else if (el === 'water') {
            M.crown(low ? f : { x: p.x, y: p.y - 0.4, z: p.z }, 0.5 + r * 0.8, 0.6 + r * 0.55, 0.45 + r * 0.06);
            M.gout(p, Math.round(7 + r * 5), 0.26 + r * 0.16, 3.6 + r * 1.2, d); M.puffs.burst(PUFF.spray, p, Math.round(3 + r * 1.5), 0.16 + r * 0.13, 3 + r * 1.6, 0.3 + r * 0.06, { flat: 0.1, dir: d, rise: -5, drag: 2.4 });
            for (let i = 0; i < 12 + r * 8; i++) this.P.drop?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(2.5 + r * 1.4), vy: 1.5 + Math.random() * (3 + r), vz: rnd(2.5 + r * 1.4), max: 0.8, s0: 0.12 + Math.random() * 0.1, s1: 0.06 });
            for (let i = 0; i < 3 + r * 2; i++) this.P.mist?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(2), vy: 0.8, vz: rnd(2), max: 0.7, s0: 0.3, s1: 0.8 + r * 0.4 });
            if (p.y - f.y < 4) { M.pool(f.x, f.z, Math.max(0.55, Math.min(2.6, r * 0.85))); }
            if (Ground.water(p.x, p.z)) ripple(p.x, p.z, 1 + r);
            this.m.tell(mv, 'impact', 'throws up a crown'); this.m.tell(mv, 'aftermath', 'a puddle, and whoever it hit drips');
        } else if (el === 'ice') {
            for (let i = 0; i < 5; i++) this.P.mist?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(1.5), vy: 0.2, vz: rnd(1.5), max: 0.9, s0: 0.3, s1: 1, c0: 0xdff6ff });
            this.g.juice.crystals(p, 9); M.puffs.burst(PUFF.steam, p, 4, 0.3 + r * 0.2, 2.2, 0.5, { flat: 0.5 });
            M.blast({ x: p.x, y: p.y + 0.2, z: p.z }, 1.1, 4, 0.26);
            if (low) { this.m.look.crown('ice', p.x, p.z, 0.42, 5, 1.05, { hold: 1.2 }); M.pool(f.x, f.z, 0.7, { kind: 'ice', secs: MATTER.frost }); }
            this.m.tell(mv, 'impact', 'splinters'); this.m.tell(mv, 'aftermath', 'frost on the ground');
        } else {
            const n = M.gust(p, 1.6 + r * 1.5, 4 + r * 1.6, d && r < 1.4 ? d : null, this.m.arena.fighters);
            lens(p, 1.2 + r * 1.3, 0.045, { secs: 0.32, ring: true });
            M.blast({ x: p.x, y: Math.max(p.y, f.y + 0.6), z: p.z }, 1.6 + r * 1.8, Math.round(5 + r * 3));
            each(8 + r * 4, (c, s) => this.P.streak?.spawn({ x: p.x + c * 0.3, y: p.y + rnd(0.4), z: p.z + s * 0.3, vx: c * (5 + r * 3), vy: rnd(1), vz: s * (5 + r * 3), max: 0.25, s0: 0.3, s1: 0.08 }));
            if (p.y - f.y < 2.5) { this._dust(f, 7 + r * 5, 2 + r * 1.3); M.puffs.burst(PUFF.dust, f, Math.round(5 + r * 2), 0.26 + r * 0.16, 3.4 + r * 1.6, 0.42, { flat: 0.92 }); }
            this.m.tell(mv, 'impact', `shoves everything loose (${n})`); this.m.tell(mv, 'aftermath', 'dust settles');
        }
        if (on) { if (el === 'earth') this._dust(on.at(_c), 4, 1.2); }
    }
    /** Two elements where they met (Clash.js). */
    clash(what, a, b, p, k = 1) {
        const M = this.M;
        if (what === 'steam') this.steam(p, 5 + k * 4);
        else if (what === 'mud') { M.shatter(p, 6, 0.2, 4); for (let i = 0; i < 12; i++) this.P.drop?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(4), vy: 2 + rnd(2), vz: rnd(4), max: 0.7, s0: 0.16, s1: 0.07, c0: 0x6a4c30, c1: 0x4a3522 }); if (p.y - Ground.height(p.x, p.z) < 2) M.pool(p.x, p.z, 0.6 + k * 0.4, { kind: 'mud', secs: 6 }); }
        else if (what === 'lava') { M.shatter(p, 7, 0.22, 5, null, 0.9); each(6, (c, s) => M.lick(p, _a.set(c * 3, 2, s * 3), 0.5, 0.35)); }
        else if (what === 'flare' || what === 'fire') each(10, (c, s) => M.lick(p, _a.set(c * 5 * k, 1.5 + rnd(1.5), s * 5 * k), 0.55, 0.4, 1.3));
        else if (what === 'earth') { M.shatter(p, 10, 0.3, 6); this._dust(p, 8, 2); }
        else if (what === 'dust') { M.shatter(p, 3, 0.16, 4); this._dust(p, 9, 2.4); M.gust(p, 2, 5); }
        else if (what === 'air') { M.gust(p, 3, 7, null, this.m.arena.fighters); lens(p, 2.2, 0.05, { secs: 0.35, ring: true }); this._dust(p, 6, 2.6); }
        else { M.crown({ x: p.x, y: p.y - 0.3, z: p.z }, 0.8 + k * 0.4, 0.8, 0.4); for (let i = 0; i < 16; i++) this.P.drop?.spawn({ x: p.x, y: p.y, z: p.z, vx: rnd(5), vy: 2 + rnd(3), vz: rnd(5), max: 0.7, s0: 0.15, s1: 0.06 }); if (what === 'frost' || a === 'ice' || b === 'ice') this.g.juice.crystals(p, 8); }
        Lights.flash({ x: p.x, y: p.y + 0.3, z: p.z }, what === 'steam' || what === 'spray' ? 0xbfe8ff : 0xffb060, 16 * k, 7, 0.22);
        this.m.sound({ steam: 'hiss', mud: 'splash', lava: 'crack', flare: 'boom', fire: 'boom', earth: 'crack', dust: 'thump', air: 'gust', frost: 'freeze' }[what] || 'splash', 0.8, p);
    }
    /** Dust that has a body: out along the ground, and some of it up. `r`: how big what fell was. */
    _cloud(p, r, d = null) { const M = this.M, f = foot(p), up = p.y - f.y; M.puffs.burst(PUFF.dust, up < 1.6 ? f : p, Math.round(5 + r * 3), 0.34 + r * 0.3, 2.4 + r * 1.5, 0.62 + r * 0.16, { flat: 0.85, dir: d && _b.copy(d).multiplyScalar(0.35), rise: 0.5 }); M.puffs.burst(PUFF.dust, p, Math.round(2 + r), 0.3 + r * 0.28, 1.8 + r, 0.55 + r * 0.12, { flat: 0 }); }
    steam(p, n = 6) { this.M.puffs.burst(PUFF.steam, p, Math.round(3 + n * 0.4), 0.42, 1.5, 0.9, { rise: 2.2, drag: 2.4 }); for (let i = 0; i < 6; i++) this.M.drift({ x: p.x + rnd(0.4), y: p.y + 0.2, z: p.z + rnd(0.4) }, _a.set(rnd(1.6), 1.6 + Math.random() * 1.6, rnd(1.6)), 0.6 + Math.random() * 0.5, 0.9 + Math.random() * 0.7, 1, 0.9); 
        this.g.fx.steam(p, Math.round(n));
        lens({ x: p.x, y: (p.y ?? Ground.height(p.x, p.z)) + 0.6, z: p.z }, 1.3, 0.012, { secs: 0.9 });
        this.m.sound('hiss', 0.5, p);
    }
    _dust(p, n, sp) { const y = Ground.height(p.x, p.z); each(Math.round(n), (c, s) => this.P.dust?.spawn({ x: p.x + c * 0.25, y: Math.max(y + 0.2, p.y ?? y), z: p.z + s * 0.25, vx: c * sp * (0.7 + Math.random() * 0.6), vy: 0.5 + Math.random() * 0.6, vz: s * sp * (0.7 + Math.random() * 0.6), max: 0.9 + Math.random() * 0.7, s0: 0.35, s1: 1.1 + Math.random() * 0.6 })); }

    // ---- larger shapes of the same things ------------------------------------------------------------------------------

    /** Out from the caster, `r` across. */
    burst(mv, el, at, r) {
        const M = this.M, p = { x: at.x, y: at.y + 0.5, z: at.z };
        if (el === 'fire') { for (const w of [1, 0.55]) each(20, (c, s) => { const q = w * (0.55 + Math.random() * 0.6), z = 0.6 + Math.random() * 0.6; M.lick({ x: p.x + c * 0.4 + rnd(0.3), y: p.y + rnd(0.3), z: p.z + s * 0.4 + rnd(0.3) }, _a.set(c * r * 3.3 * q + rnd(1.5), 0.4 + Math.random() * 2 + (1 - w) * 6, s * r * 3.3 * q + rnd(1.5)), 0.85 * z, 0.32 + Math.random() * 0.3, 1.1); }); each(6, (c, s) => M.burn(at.x + c * r * 0.6, at.z + s * r * 0.6, 0.55)); this.stain(at, 'scorch', r * 0.9); for (const [n, q] of [[20, 1], [9, 0.5]]) M.puffs.burst(PUFF.fire, p, n, (0.34 + r * 0.07) * (1.25 - q * 0.25), r * 3.8 * q, 0.62, { flat: 0.55 * q + 0.2, rise: 2.6 }); Lights.flash({ x: p.x, y: p.y + 1, z: p.z }, 0xff7a34, 70, 15, 0.55); lens(p, r * 1.2, 0.04, { secs: 0.4, ring: true }); }
        else if (el === 'earth') { each(5, (c, s) => this.g.elementFx.plates.burst(at.x + c * r * 0.55, at.z + s * r * 0.55, 0.7)); each(18, (c, s) => M.chunk({ x: at.x + c * r * 0.5, y: at.y + 0.2, z: at.z + s * r * 0.5 }, _a.set(c * 3, 5 + Math.random() * 3, s * 3), 0.09 + Math.random() * 0.16)); this._dust(at, 14, r * 0.9); M.puffs.burst(PUFF.dust, at, 18, 0.36 + r * 0.09, r * 3.2, 0.95, { flat: 0.8 }); this.stain(at, 'crack', r * 0.8); M.gust(at, r, 2.5); }
        else if (el === 'ice') { M.pool(at.x, at.z, r, { kind: 'ice', secs: MATTER.frost }); each(12, (c, s) => this.P.mist?.spawn({ x: at.x + c, y: at.y + 0.3, z: at.z + s, vx: c * r, vy: 0.4, vz: s * r, max: 1.1, s0: 0.5, s1: 1.6, c0: 0xdff6ff })); }
        else if (el === 'water') { const S = this.m.great?.splash; if (r > 2.2 && S && S.t > S.secs) S.begin(at, r * 0.72, r * 0.62, 0.8); else M.crown(at, r, r * 0.5, 0.7); M.pool(at.x, at.z, r * 0.7); M.gout(p, 16, 0.4, 5 + r * 0.9); M.puffs.burst(PUFF.spray, p, 9, 0.32, r * 3.2, 0.42, { flat: 0.35, rise: -5, drag: 2.6 }); }
        else { const n = M.gust(at, r * 1.2, 9, null, this.m.arena.fighters); this._dust(at, 18, r * 1.3); M.puffs.burst(PUFF.dust, at, 12, 0.4, r * 4.4, 0.5, { flat: 0.95 }); M.blast({ x: at.x, y: at.y + 0.9, z: at.z }, r * 1.25, 12, 0.42); lens(p, r * 1.5, 0.07, { secs: 0.45, ring: true }); each(20, (c, s) => this.P.streak?.spawn({ x: p.x + c * 0.5, y: at.y + 0.3 + Math.random() * 0.8, z: p.z + s * 0.5, vx: c * r * 4, vy: 0.4, vz: s * r * 4, max: 0.32, s0: 0.35, s1: 0.1 })); this.m.tell(mv, 'impact', `shoves everything loose (${n})`); }
        this.m.tell(mv, 'travel', { fire: 'rolls outward', earth: 'the ground heaves, and drops', ice: 'cold runs out along the ground', water: 'a ring of water', air: 'a wall of wind, outward' }[el]);
        this.m.tell(mv, 'impact', { fire: 'bursts and clings', earth: 'throws up spikes and stones', ice: 'freezes what it reaches', water: 'throws up a crown' }[el]);
        this.m.tell(mv, 'aftermath', { fire: 'small fires round a scorched ring', earth: 'cracked ground, rubble', ice: 'frost on the ground', water: 'a puddle', air: 'dust settles' }[el]);
    }
    /** Ahead of the caster. */
    cone(mv, o, d, len, tan) {
        const M = this.M, el = mv.el, X = _c.set(d.z, 0, -d.x);
        const end = { x: o.x + d.x * len * 0.75, z: o.z + d.z * len * 0.75 };
        if (el === 'fire') {
            for (let i = 0; i < 4; i++) this.m.after(i * 0.05, () => { for (let j = 0; j < 9; j++) { const u = rnd(tan), w = rnd(tan * 0.5); M.lick({ x: o.x + d.x * 0.5, y: o.y, z: o.z + d.z * 0.5 }, _a.set((d.x + X.x * u) * len * 2.7, (d.y + w) * len * 2.7, (d.z + X.z * u) * len * 2.7), 0.5 + Math.random() * 0.3, 0.42 + Math.random() * 0.12, 1.25); } });
            for (let i = 0; i < 12; i++) { const u = rnd(tan * 0.7), q = 0.5 + Math.random() * 0.6; M.puffs.add(PUFF.fire, { x: o.x + d.x * 0.7, y: o.y, z: o.z + d.z * 0.7 }, _a.set((d.x + X.x * u) * len * 3.6 * q, (d.y + rnd(tan * 0.3)) * len * 3.6 * q, (d.z + X.z * u) * len * 3.6 * q), 0.45 + q * len * 0.09, 0.5 + q * 0.2, { drag: 3.6, rise: 3, wait: i * 0.014, from: 0.18 }); }
            for (const k of [0.45, 0.75, 1]) M.burn(o.x + d.x * len * k * 0.85 + rnd(0.6), o.z + d.z * len * k * 0.85 + rnd(0.6), 0.4 + k * 0.35);
            this.stain(foot(end), 'scorch', len * 0.3);
            Lights.flash({ x: o.x + d.x * 2, y: o.y, z: o.z + d.z * 2 }, 0xff7a34, 40, 12, 0.45);
        } else if (el === 'earth') {
            for (let i = 0; i < 16; i++) { const u = rnd(tan); M.chunk({ x: o.x + d.x * 0.7, y: o.y - 0.5, z: o.z + d.z * 0.7 }, _a.set((d.x + X.x * u) * (11 + Math.random() * 6), 1.5 + Math.random() * 3, (d.z + X.z * u) * (11 + Math.random() * 6)), 0.06 + Math.random() * 0.1); }
            for (let i = 0; i < 9; i++) { const u = rnd(tan * 0.8), q = 0.4 + Math.random() * 0.7; M.puffs.add(PUFF.dust, { x: o.x + d.x * 0.8, y: o.y - 0.3, z: o.z + d.z * 0.8 }, _a.set((d.x + X.x * u) * len * 3 * q, 0.6, (d.z + X.z * u) * len * 3 * q), 0.5 + q * 0.5, 0.75, { from: 0.2 }); }
            for (let i = 1; i < 5; i++) this._dust({ x: o.x + d.x * i * 1.2, z: o.z + d.z * i * 1.2 }, 4, 1.4);
        } else if (el === 'water') {
            // As wide as they are, from both hands: it swells as it goes, and breaks.
            const A = o.clone(), D = d.clone(), side = X.clone();
            for (const s of [-1, 0, 1]) M.tube(Symbol('cannon'), 0.42, (u, k, out) => { const v = u * Math.min(1, k * 3.2 + 0.1); return out.copy(A).addScaledVector(D, 0.5 + v * len).addScaledVector(side, s * v * len * tan * 0.5).setY(A.y + D.y * v * len + Math.sin(u * 8 - k * 20) * 0.08 - (k > 0.6 ? (k - 0.6) * 2.2 * u : 0)); }, u => 0.2 + 0.3 * u);
            for (let i = 0; i < 46; i++) { const u = rnd(tan), w = rnd(tan * 0.6); this.P.drop?.spawn({ x: o.x + d.x, y: o.y, z: o.z + d.z, vx: (d.x + side.x * u) * len * (1.4 + Math.random()), vy: (d.y + w) * len * 1.8 + 1, vz: (d.z + side.z * u) * len * (1.4 + Math.random()), max: 0.6, s0: 0.2, s1: 0.08 }); }
            for (const w of [0.02, 0.09, 0.16]) this.m.after(w, () => M.gout({ x: A.x + D.x * 0.9, y: A.y, z: A.z + D.z * 0.9 }, 7, 0.34, 3.2, _a.copy(D).multiplyScalar(len * 0.8), 0.6));
            for (let i = 0; i < 6; i++) { const u = rnd(tan * 0.8), q = 0.5 + Math.random() * 0.7; M.puffs.add(PUFF.spray, { x: o.x + d.x * 0.8, y: o.y, z: o.z + d.z * 0.8 }, _a.set((d.x + X.x * u) * len * 3 * q, (d.y + 0.1) * len * 2, (d.z + X.z * u) * len * 3 * q), 0.2 + q * 0.2, 0.42, { drag: 2.6, rise: -5, wait: i * 0.012, from: 0.2 }); }
            for (const k of [0.5, 1]) this.m.after(0.1 + k * 0.12, () => { const f = foot({ x: A.x + D.x * len * k * 0.85, z: A.z + D.z * len * k * 0.85 }); M.crown(f, 0.8 + k * 0.8, 0.8, 0.45); M.pool(f.x, f.z, 0.9 + k * 0.6); });
        } else if (el === 'air') {
            for (const k of [0.2, 0.55, 0.9]) M.gust({ x: o.x + d.x * len * k, y: 0, z: o.z + d.z * len * k }, 1 + len * tan * k, 9 * (1.2 - k * 0.5), d, k === 0.55 ? this.m.arena.fighters : []);
            for (let i = 0; i < 4; i++) { const u = (i % 2 ? 1 : -1) * tan * 0.45 * (i > 1 ? 1 : 0.35); this.M.slash({ x: o.x + d.x * 0.8, y: o.y, z: o.z + d.z * 0.8 }, { x: d.x + X.x * u, y: d.y, z: d.z + X.z * u }, 0.9, len / 0.34, { secs: 0.36, roll: (i - 1.5) * 0.7, grow: 2.6 }); }
            for (let i = 0; i < 4; i++) this.m.after(i * 0.05, () => lens({ x: o.x + d.x * len * (0.15 + i * 0.25), y: o.y, z: o.z + d.z * len * (0.15 + i * 0.25) }, 0.8 + i * 0.6, 0.05, { secs: 0.25 }));
            for (let i = 0; i < 26; i++) { const u = rnd(tan), s = Math.random() * len * 0.7; this.P[i % 2 ? 'dust' : 'streak']?.spawn({ x: o.x + d.x * s + X.x * u * s, y: Ground.height(o.x, o.z) + 0.2 + Math.random() * (i % 2 ? 0.4 : 1.8), z: o.z + d.z * s + X.z * u * s, vx: d.x * 13, vy: 0.6, vz: d.z * 13, max: i % 2 ? 0.7 : 0.3, s0: 0.3, s1: i % 2 ? 1 : 0.1 }); }
        }
        this.m.tell(mv, 'travel', { fire: 'a breath of flame, rolling out', earth: 'gravel, flung', water: 'a head of water, let go all at once', air: 'a gust, dust running before it' }[el]);
        this.m.tell(mv, 'impact', { fire: 'clings to what it washes over', earth: 'peppers what is in front', water: 'knocks back what it meets', air: 'shoves everything loose' }[el]);
        this.m.tell(mv, 'aftermath', { fire: 'fires along the ground', earth: 'gravel lies about', water: 'puddles where it broke', air: 'dust settles' }[el]);
    }
    /** Something standing up out of the ground a while: a fire, a spout, a whirl of wind or sand. */
    column(el, x, y, z, r, h, secs = 0.75) { this.cols.push({ el, x, y, z, r, h, t: 0, secs, acc: 0 }); if (el === 'water') { this.M.tube(Symbol('spout'), secs, (u, k, out) => out.set(x + Math.sin(u * 5 + k * 14) * 0.12, y + u * h * Math.min(1, k * 5) * (1 - Math.max(0, k - 0.65) * 2.2), z + Math.cos(u * 4 + k * 11) * 0.12), (u, k) => r * 0.55 * (1.15 - u * 0.55 + Math.max(0, u - 0.8) * 2.4) * Math.min(1, k * 8)); this.M.crown({ x, y, z }, r * 1.25, r * 0.8, secs * 0.9); } }
    _columns(dt) {
        for (const c of this.cols) {
            c.t += dt;
            const k = c.t / c.secs, up = Math.min(1, k * 4.5), a = Math.min(1, (1 - k) * 2.5), T = this.M.t;
            if (k >= 1) continue;
            if (c.el === 'fire') {
                // Tongues winding up round each other, each one climbing: a pillar that turns, not two candles.
                for (let i = 0; i < 20; i++) { const v = (i / 20 + T * 0.9) % 1, b = i * 2.4 + T * 7 + v * 3, q = c.r * (0.55 - v * 0.3), w = c.r * (1 - v * 0.55) * (0.75 + 0.35 * Math.sin(i * 5)); this.M.fire(_b.set(c.x + Math.cos(b) * q, c.y + v * c.h * up * 0.85, c.z + Math.sin(b) * q), _a.set(-Math.sin(b) * 0.8, c.h * 0.24 * up, Math.cos(b) * 0.8), w, 1.15 - v * 0.6, a * Math.min(1, (1 - v) * 3), i * 0.37); }
                Lights.hold(c, { x: c.x, y: c.y + 1.6, z: c.z }, 0xff7a34, 34 * a, 11);
                if (Math.random() < dt * 40) this.P.ember?.spawn({ x: c.x + rnd(c.r), y: c.y + Math.random() * c.h * 0.6, z: c.z + rnd(c.r), vx: rnd(1.5), vy: 4, vz: rnd(1.5), max: 1, s0: 0.1, s1: 0.02 });
            } else if (c.el === 'water') { for (let i = 0; i < 60 * dt * a + Math.random(); i++) this.P.drop?.spawn({ x: c.x + rnd(c.r * 0.5), y: c.y + c.h * up * (0.6 + Math.random() * 0.4), z: c.z + rnd(c.r * 0.5), vx: rnd(3), vy: 1 + rnd(2), vz: rnd(3), max: 0.9, s0: 0.17, s1: 0.07 }); }
            else {
                // Air, or air full of sand: nothing but what goes round in it.
                const sand = c.el === 'sand';
                this.M.whirl(c.x, c.y, c.z, c.r, c.h * up, a, dt, { n: sand ? 26 : 18 }); if (c.el === 'air') this.M.rope(c.x, c.y, c.z, c.r * 1.7, c.h * up * 1.1, a, 2.2);
                if (Math.random() < dt * 14) this.M.leaf({ x: c.x + rnd(c.r), y: c.y + 0.1, z: c.z + rnd(c.r) }, _a.set(0, 2, 0));
                lens({ x: c.x, y: c.y + c.h * 0.4 * up, z: c.z }, c.r * 1.7, (sand ? 0.008 : 0.02) * a);
            }
        }
        this.cols = this.cols.filter(c => c.t < c.secs);
    }

    // ---- on somebody ------------------------------------------------------------------------------------------------------

    /** What holding, wearing or suffering an element looks like on each fighter, each frame. */
    bodies(dt) {
        const M = this.M, T = M.t;
        this._columns(dt);
        for (const f of this.m.arena.fighters) {
            if (!f.alive) continue;
            const p = f.at(_d).clone(), low = foot(p);
            // The last element used, still in the hands: the next hit with another combines with it.
            if (f.charge) for (const k of [0, 1]) {
                const a = T * 5 + k * Math.PI, x = p.x + Math.cos(a) * 0.62, y = p.y - 0.15 + Math.sin(a * 0.5) * 0.22, z = p.z + Math.sin(a) * 0.62, c = SUBS[f.charge.el]?.of || f.charge.el, s = Math.min(1, f.charge.t * 2);
                if (c === 'fire') M.fire(_b.set(x, y, z), _a.set(Math.sin(a) * 0.16, 0.12, -Math.cos(a) * 0.16), 0.2 * s, 1.1, s, k);
                else if (c === 'water') M.orb(_b.set(x, y, z), 0.085 * s);
                else if (c === 'earth') M.stone(_b.set(x, y, z), _q.setFromAxisAngle(_a.set(1, 0.4, 0.2).normalize(), T * 4 + k), 0.085 * s);
                else if (Math.random() < dt * 26) this.P.streak?.spawn({ x, y, z, vx: -Math.sin(a) * 3.5, vy: 0, vz: Math.cos(a) * 3.5, max: 0.22, s0: 0.17, s1: 0.05 });
            }
            if (f.casting) this._gathering(f, dt);
            // The hands draw the shape of the swing, in what they swing; a body going fast draws its way.
            const el = f.casting?.mv.el || f.posing?.el, kind = TRAIL[el];
            if (el && !f.held) M.trails.add(f.id + 'h', f.hand(_a), f.casting ? 0.11 : 0.16, kind, 0.26, f.casting ? 0.75 : 1);
            if (f.rush && el) M.trails.add(`${f.id}r`, _a.set(p.x, p.y - (f.rush.mv.skates ? 0.7 : 0.05), p.z), f.rush.mv.skates ? 0.2 : 0.72, kind, 0.36, 0.95);
            // What gathers toward a great move shows on them, for whoever faces them too: motes drawn up past them, then, whole, two bands of it going round.
            const will = f.leads ? 0 : f.will || 0, is = f.used || f.el || 'fire';
            if (will > 0.33 && Math.random() < dt * (will * 34 - 8)) { const a = Math.random() * 6.283, r = 0.55 + Math.random() * 0.5; this.m.puff(is, _b.set(p.x + Math.cos(a) * r, low.y + 0.15, p.z + Math.sin(a) * r), _c.set(-Math.sin(a) * 1.2, 2.2 + will * 1.6, Math.cos(a) * 1.2), 0.42); }
            if (will >= 1) { for (const k of [0, 1]) { const a = T * 4.4 + k * Math.PI, y = 0.95 + 0.75 * Math.sin(T * 1.7 + k * 2.4); M.trails.add(`${f.id}w${k}`, _b.set(p.x + Math.cos(a) * 0.72, low.y + y, p.z + Math.sin(a) * 0.72), 0.075, TRAIL[is], 0.62, 0.95); } if (is === 'fire') Lights.hold(f.id + 'w', p, 0xff8a3c, 9, 5); }
            // Knocked back along the ground, or stopping hard: heels drag.
            const b = f.body.velocity, v = Math.hypot(b.x, b.z);
            if (f.shove && f.height < 0.25 && v > 4 && Math.random() < dt * 45) this.P.dust?.spawn({ x: p.x, y: low.y + 0.12, z: p.z, vx: b.x * 0.25, vy: 0.7, vz: b.z * 0.25, max: 0.8, s0: 0.25, s1: 0.9 });
        }
    }
    // A move being made: the element grows in the hand, as big as the move will be heavy, and where the move will come from
    // (WINDUP): at the heels, in the ground, overhead, all round. With the body's own shape, this is what there is to see coming.
    _gathering(f, dt) {
        const c = f.casting, el = c.mv.freeze || c.mv.ice || c.mv.sub === 'ice' ? 'ice' : c.mv.el, k = 1 - Math.max(0, c.t) / c.of, big = Math.min(1.7, 0.55 + takes(c.mv).wind * 2.6), h = f.hand(_d), r = (GATHER.from + GATHER.grow * k) * big, T = this.M.t;
        this._grow(el, h, r, k, dt);
        if (el === 'fire') Lights.hold(f, h, 0xff7a34, 14 * k * big, 7);
        const at = GATHER.at[f.posing?.mode?.split('.')[0]], p = f.body.position;
        if (!at) return;
        // Leaned, it gathers on the side it will come from.
        const l = f.posing.mode.startsWith('side') ? 0 : (c.mv.lean || 0) * 0.8, ox = -Math.cos(f.facing) * l, oz = Math.sin(f.facing) * l;
        const y = at.up !== undefined ? p.y + at.up : foot(p).y + 0.12;
        for (let i = 0; i < at.n; i++) {
            const a = f.facing + (at.aside ? (c.mv.way < 0 ? 1 : -1) * -(1.2 + i * 0.35) : (at.spin ? T * at.spin * -(c.mv.way || 1) : 0) + (i + 0.5) / at.n * 6.283), q = at.r * (at.n > 1 ? 1.25 - 0.25 * k : 1);
            this._grow(el, _p.set(p.x + ox + Math.sin(a) * q, y + (at.rise || 0) * k, p.z + oz + Math.cos(a) * q), r * at.size, k, dt);
        }
    }
    // `el` at `h`, `r` m across the middle, `k` of the way there.
    _grow(el, h, r, k, dt) {
        const T = this.M.t;
        if (el === 'fire') { this.M.fire(_b.set(h.x, h.y - r, h.z), _a.set(0, r * 3.4, 0), r * 3, 1.25, 0.4 + 0.6 * k, 0.3); this.M.fire(_b.set(h.x, h.y - r * 0.6, h.z), _a.set(Math.sin(T * 12) * 0.1, r * 2.2, Math.cos(T * 12) * 0.1), r * 2, 1.4, 0.4 + 0.6 * k, 0.7); }
        else if (el === 'water' || el === 'ice') { this.M.orb(h, r * 1.2); if (el === 'ice' && Math.random() < dt * 40) this.P.mist?.spawn({ x: h.x + rnd(r), y: h.y, z: h.z + rnd(r), vx: 0, vy: -0.4, vz: 0, max: 0.6, s0: 0.1, s1: 0.4, c0: 0xdff6ff }); }
        else if (el === 'earth') for (let i = 0; i < 4; i++) { const a = T * 6 + i * 1.57, q = r * (1.6 - k); this.M.stone(_b.set(h.x + Math.cos(a) * q, h.y + Math.sin(a * 1.3) * q * 0.5, h.z + Math.sin(a) * q), _q.setFromAxisAngle(UP, a), r * (i ? 0.6 : 0.95)); }
        else { this.M.whirl(h.x, h.y - 0.35, h.z, 0.3 + r, 0.7, 0.35 + 0.65 * k, dt, { wide: 0.4, n: 7, lift: 0 }); lens(h, 0.5 + r, 0.03 * k); }
    }
    clear() { this.cols.length = 0; }
}
