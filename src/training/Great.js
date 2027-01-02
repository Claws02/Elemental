// ============================================================
// GREAT — one move of each element, as big as the arena, led by the thumb (D-043)
// ============================================================
//
// Fighting fills it. Then a sign of whatever is in your hands lights up beside the thumb: press it and
// something far bigger than you stands up. It goes where the thumb goes. Let go, and it comes down.
//
//   earth  a hand of stone. It rakes across the ring, takes hold of whoever it meets, and comes down as a fist. It stays, to hide behind
//   water  a serpent. Whoever it runs through goes along inside it. It breaks, and the ring stands in water,
//          with waves in it, that can be frozen
//   fire   a sun. Where it looks the ground melts. It falls
//   air    a storm that walks, takes up all that lies loose, and throws it
//
//   while it stands   whoever leads it stands still and can do nothing else; struck hard enough, they lose it
//   a mark            all four are led alike: a point on the ground that follows the thumb, each as heavily as it is
//   what lies there   led over fire, water or ice, it takes that up: a storm of fire, a molten hand (GREAT.fed)
//   two of them       can be led into each other, and what they make bursts over the ring
//   the one struck    can run, ride, block, or go for whoever leads it. It never does more than `cap` to anybody
//
// Everyone in the ring by the same rules: the hero (Training.js reads the thumb), a bot (Fighters.js), the
// other player (Versus.js says where their thumb is; what it does to you is reckoned on your own phone).
// ============================================================
import { CANNON, THREE } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import * as Renderer from '../engine/Renderer.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { lens } from '../engine/Post.js';
import { GREAT } from '../data/training.js';
import { Flood, Hand, Nova, Serpent, Splash, Storm, Sun } from './GreatLook.js';
import { AIR, DUST } from './Matter.js';
import { makes, meet } from './Clash.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
const rnd = k => (Math.random() - 0.5) * 2 * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const LIT = { fire: 0xff7a34, water: 0x8fdcf4, earth: 0xc8a878, air: 0xe6f2ee };

export class Great {
    constructor(moves) {
        this.m = moves; this.M = moves.M; this.all = []; this.left = [];
        // Two of each, for two who call on the same one.
        this.looks = Object.fromEntries(Object.entries({ earth: Hand, water: Serpent, fire: Sun, air: Storm }).map(([el, L]) => [el, [new L(this.M, moves.root), new L(this.M, moves.root)]]));
        this.novas = [new Nova(this.M, moves.root), new Nova(this.M, moves.root)];
        this.flood = new Flood(this.M, moves.root); this.splash = new Splash(this.M, moves.root);
        this.drawn = [...Object.values(this.looks).flat(), ...this.novas, this.flood, this.splash];
    }
    get meshes() { return this.drawn.flatMap(l => l.meshes); }
    get materials() { return this.drawn.flatMap(l => l.materials || []); }

    /** The one `f` leads now; or an enemy's, for them to run from. */
    of(f) { return this.all.find(G => G.by === f) || null; }
    against(f) { return this.all.find(G => this.m.enemy(G.by, f)) || null; }

    // ---- what fills it ----------------------------------------------------------------------------------------

    /** `k` more of it, 0..1. → true if that made it whole */
    fill(f, k) { const was = f.will || 0; if (f.net || f.leads) return false; f.will = Math.min(1, was + k); if (GREAT.full.marks.some(q => was < q && f.will >= q)) this.m.arena.onMark?.(f); return was < 1 && f.will >= 1; }
    ready(f) { return f.alive && !f.leads && this.all.length < (f.net ? 4 : 2) && (f.net || ((f.will || 0) >= 1 && !f.held && !f.casting && !f.ride && !f.rush)); }

    // ---- begun, led, let go -----------------------------------------------------------------------------------

    /** `bend`: the thumb: { x, y } −1..1, right and away. `from`: { x, z, fx, fz }, as the other phone began it. → it, or null */
    start(by, el, target, bend, from = null) {
        if (!target || !this.ready(by)) return null;
        const look = this.looks[el].find(l => !this.all.some(q => q.look === l)); if (!look) return null;          // (a third of the same one: eight can do that, D-068)
        const m = this.m, D = GREAT[el], p = by.body.position, q = target.body.position, f = new THREE.Vector3(q.x - p.x, 0, q.z - p.z);
        if (f.lengthSq() < 0.5) f.set(Math.sin(by.facing), 0, Math.cos(by.facing)); f.normalize();
        if (from) f.set(from.fx, 0, from.fz).normalize();
        const X = from ? from.x : q.x, Z0 = from ? from.z : q.z;
        by.will = 0; by.leads = true; by.guard = by.rush = by.shove = null; by.used = el; m.states.tearOut(by);
        const mv = { name: D.name, el, kind: 'great', power: m.power(by, el), tale: { name: D.name, el, kind: 'great', by: by.id, t0: this.M.t } };
        m.tales.push(mv.tale); if (m.tales.length > 40) m.tales.shift();
        const G = { by, el, D, mv, look, fed: null, target, bend, t: 0, phase: 'rise', C: new THREE.Vector3(X, 0, Z0), P: new THREE.Vector3(X, 0, Z0), V: new THREE.Vector3(), f, side: new THREE.Vector3(-f.z, 0, f.x), harm: 0, spent: new Map(), at: new Map(), caught: [], tick: 0, seed: Math.random() * 9 };
        if (el === 'earth') { G.S = this._elbowRoom(G, new THREE.Vector3()); G.H = new THREE.Vector3(G.S.x, G.S.y + 4, G.S.z); G.way = G.side.clone().multiplyScalar(-0.86).addScaledVector(f, -0.5).normalize(); G.g = G.way.clone().setY(1.2).normalize(); G.b = G.side.clone().setY(0.6).normalize(); G.curl = 0.8; }
        if (el === 'water') { const s = _a.set(X, 0, Z0).addScaledVector(G.side, 9).addScaledVector(f, 5); this._in(s, this.m.arena.room.great); G.H = new THREE.Vector3(s.x, Ground.height(s.x, s.z) - 1.5, s.z); G.v = new THREE.Vector3(0, 1, 0); G.way = [G.H.clone()]; G.open = 0; G.n = 0; }
        if (el === 'air') G.lean = new THREE.Vector3();
        this.all.push(G); if (this.all.length === 1) this.was = Renderer.setMood.current; Renderer.setMood(D.mood, 0.8);
        m.sound({ earth: 'slam', water: 'wave', fire: 'ignite', air: 'gust' }[el], 1, p); m.sound('boom', 0.5, p);
        by.pose({ id: `${el}.up.still`, el, kind: 'great' });
        m.arena.onGreat?.(by, G);
        return G;
    }
    /** The thumb is off it: it comes down where it is (and where it was going). `at`: there, as the other phone has it. */
    let(G, at = null) {
        if (!G || !['rise', 'led'].includes(G.phase)) return;
        if (G.phase === 'rise' && !at) { G.eager = true; return; }
        G.phase = 'fall'; G.ft = 0;
        if (at) { G.P.x = at.x; G.P.z = at.z; } else G.P.addScaledVector(G.V, 0.14);
        this._in(G.P, this.m.arena.room.great); G.P.y = this._floor(G.P);
        if (G.el === 'water') { G.from = G.H.clone(); G.v0 = G.v.clone(); }
        if (G.el === 'earth') G.from = G.H.clone();
        this.m.arena.onGreatLet?.(G.by, G);
    }
    /** Lost: whoever led it was struck too hard, or taken hold of. */
    lose(G, how = 'broken') {
        if (!G || G.phase === 'done') return;
        const p = this._heart(G), M = this.M, m = this.m;
        for (let i = 0; i < 26; i++) { const v = _b.set(rnd(5), rnd(4) + 1, rnd(5)); _a.copy(p).add(_c.set(rnd(2), rnd(2), rnd(2))); if (G.el === 'earth') M.chunk(_a, v, 0.12 + Math.random() * 0.3); else m.puff(G.el, _a, v, 1.6); }
        if (G.el === 'water') for (const q of G.way.filter((_, i) => i % 5 === 0)) { M.crown({ x: q.x, y: this._floor(q), z: q.z }, 1.2, 0.8); M.pool(q.x, q.z, 1.1); }
        m.sound(G.el === 'earth' ? 'crack' : 'hiss', 1, p);
        m.tell(G.mv, 'clash', 'lost: whoever led it was struck');
        this._over(G, how);
    }
    _over(G, how) {
        G.phase = 'done'; for (const c of G.caught) this._drop(G, c, false);
        G.look.hide?.(); this.all = this.all.filter(q => q !== G); G.by.leads = false; G.by.restT = Math.max(G.by.restT, GREAT.again); G.by.posing = null;
        Renderer.setMood(this.all[0]?.D.mood || this.was || 'day', 1.8);
        this.m.arena.onGreatOver?.(G.by, G, how);
    }
    /** Struck while leading one: told by Moves.hit. */
    struck(f, dmg) { const G = this.of(f); if (G && !f.net && G.phase !== 'fall' && (G.harm += dmg) >= GREAT.breaks) this.lose(G); }

    _in(p, r) { const c = this.m.arena.centre, x = p.x - c.x, z = p.z - c.z, l = Math.hypot(x, z); if (l > r) { p.x = c.x + x * r / l; p.z = c.z + z * r / l; } return p; }
    _floor(p) { return Math.max(Ground.height(p.x, p.z), Ground.water(p.x, p.z)?.level ?? -99); }
    /** Whether one of them has `f` inside it, going along. */
    holds(f) { return this.all.some(G => G.caught?.some(c => c.f === f)); }
    /** The middle of it, for the camera and for what breaks. */
    _heart(G) { return G.el === 'earth' ? G.H.clone() : G.el === 'water' ? G.H.clone() : G.el === 'fire' ? _a.copy(G.P).setY(G.P.y + G.D.high).clone() : _a.copy(G.P).setY(G.P.y + 4).clone(); }

    // ---- what it does to people -------------------------------------------------------------------------------

    foes(G) { return this.m.foes(G.by); }
    // `dmg` of it, as far as there is any left for them.
    _hit(G, f, dmg, o, more = 0) {
        const had = G.spent.get(f) || 0, k = Math.min(dmg * G.mv.power, (GREAT.cap + more) * G.mv.power - had);
        if (k <= 0.2) return;
        G.spent.set(f, had + k);
        this.m.hit(G.by, f, k, G.el, { great: true, name: G.D.name, ...o });
    }
    // One that is carried: in the serpent, or round the storm.
    _catch(G, f) {
        if (G.caught.some(c => c.f === f) || (G.at.get(f) ?? -9) > G.t - 2.2 || f.guard || f.held) return false;
        G.at.set(f, G.t); G.caught.push({ f, t: 0, u: 0.05, tick: 0, a: Math.atan2(f.body.position.z - G.P.z, f.body.position.x - G.P.x) });
        if (!f.net) { if (f.ride) this.m.rides.off(f, 'knocked'); this.m.states.hold(f, 'tumble', GREAT.hold, { by: G.by }); }
        this.m.tell(G.mv, 'impact', { water: 'swallows them, and they go along inside it', air: 'takes them up, round and round', earth: 'takes hold of them, and lifts' }[G.el]);
        this.m.sound(G.el === 'water' ? 'splash' : 'gust', 1, f.body.position); if (f.hero || G.by.hero || f.human) this.m.g.juice.shake(0.35, f.body.position);
        return true;
    }
    _drop(G, c, thrown = true) {
        const f = c.f; if (f.net || !f.alive) return;
        if (f.held?.kind === 'tumble') f.held.secs = Math.min(f.held.secs, f.held.t + 0.5);
        if (thrown) { const v = G.el === 'water' ? _b.copy(G.v).setY(0) : G.el === 'earth' ? _b.copy(G.V).addScaledVector(G.f, 0.5).setY(0) : _b.set(-Math.sin(c.a), 0, Math.cos(c.a)); v.normalize(); if (f.held) { f.held.vx = v.x * 9; f.held.vz = v.z * 9; } f.push(v, 9, 5); }
    }

    // ---- every frame, before physics --------------------------------------------------------------------------

    before(dt) { for (const G of this.all) this._before(G, dt); }
    _before(G, dt) {
        const b = G.by.body.velocity;
        if (!G.by.net && G.phase !== 'fall') { const k = Math.exp(-8 * dt); b.x *= k; b.z *= k; }                 // both feet on the ground
        for (const c of G.caught) {
            const f = c.f; if (f.net || !f.alive || !f.held) continue;
            const p = f.body.position, v = f.body.velocity, to = this._place(G, c, _a);
            const k = Math.min(1 / Math.max(dt, 0.005), 11); v.set((to.x - p.x) * k, (to.y - p.y) * k, (to.z - p.z) * k);
            const s = Math.hypot(v.x, v.y, v.z); if (s > 26) v.scale(26 / s, v);
            f.held.vx = v.x; f.held.vz = v.z; if (f.hero) f.vitals._vy = 0;
        }
    }
    _place(G, c, out) {
        if (G.el === 'earth') return out.copy(G.H).addScaledVector(G.g, 2.9).addScaledVector(G.b, -1).setY(Math.max(this._floor(G.H) + 0.6, G.H.y + G.g.y * 2.9 - 1));
        if (G.el === 'water') { const i = Math.min(G.way.length - 1, c.u * (G.way.length - 1) | 0), q = G.way[i]; return out.set(q.x, q.y - 0.2, q.z); }
        const r = 1.7 + c.t * 0.9; return out.set(G.P.x + Math.cos(c.a) * r, G.P.y + 1.2 + Math.min(1, c.t / 1.1) * G.D.touch.rise, G.P.z + Math.sin(c.a) * r);
    }

    // ---- every frame ------------------------------------------------------------------------------------------

    update(dt) {
        this._stays(dt);
        if (dt <= 0) return;
        for (const G of this.all.slice()) if (G.phase !== 'done') this._one(G, dt);
        if (this.all.length > 1) this._meet(this.all[0], this.all[1]);
    }
    _one(G, dt) {
        const D = G.D, by = G.by;
        G.t += dt;
        if (!by.alive || by.held || (this.m.arena.over && G.phase === 'rise')) { this.lose(G, 'lost'); return; }
        if (G.phase === 'rise' && G.t >= GREAT.rise) { G.phase = 'led'; if (G.eager) this.let(G); }
        if (G.phase === 'led' && !by.net && G.t > GREAT.rise + GREAT.most) this.let(G);
        if (G.phase === 'led' && by.net && G.t > GREAT.rise + GREAT.most + 1.5) this.let(G);                       // that word went missing
        // The mark: where the thumb would have it, and how it gets there.
        if (G.phase !== 'fall') {
            const q = G.target?.alive ? G.target.body.position : G.C, dx = q.x - G.C.x, dz = q.z - G.C.z, d = Math.hypot(dx, dz), s = Math.min(d, GREAT.follow * dt);
            if (d > 0.01) { G.C.x += dx / d * s; G.C.z += dz / d * s; }
            const B = G.bend || _c.set(0, 0, 0), k = Math.min(1, G.t / GREAT.rise), R = GREAT.reach;
            _a.copy(G.C).addScaledVector(G.side, (B.x || 0) * R).addScaledVector(G.f, (B.y || 0) * R); this._in(_a, this.m.arena.room.great);
            G.V.x += ((_a.x - G.P.x) * D.pull - G.V.x * D.damp) * dt * k; G.V.z += ((_a.z - G.P.z) * D.pull - G.V.z * D.damp) * dt * k;
            const v = Math.hypot(G.V.x, G.V.z); if (v > D.top) { G.V.x *= D.top / v; G.V.z *= D.top / v; }
            G.P.x += G.V.x * dt; G.P.z += G.V.z * dt;
            if (G.told) { const e = Math.min(1, dt * 5); G.P.x += G.told.x * e; G.P.z += G.told.z * e; G.told.x *= 1 - e; G.told.z *= 1 - e; }       // the other phone's word for it
        } else G.ft += dt;
        G.P.y = this._floor(G.P);
        for (const c of G.caught.slice()) { c.t += dt; if (c.t > GREAT.hold || !c.f.alive || (!c.f.net && !c.f.held)) { this._drop(G, c); if (G.el === 'earth') this._hit(G, c.f, G.D.touch.dash, { up: 0, push: 8, fells: 1, dir: _c.copy(G.V).addScaledVector(G.f, 0.5).setY(0).normalize().clone() }); G.caught.splice(G.caught.indexOf(c), 1); } }
        if (by.hero || by.human || G.target === this.m.arena.hero || G.phase === 'fall') this.m.g.juice.shake(G.phase === 'rise' ? 0.22 : 0.1);
        by.posing = { t: 0.3, el: G.el, mode: { earth: 'pull', water: 'stream', fire: 'jet', air: 'gust' }[G.el] };
        if (G.phase === 'led' && !G.fed && (G.sniff = (G.sniff || 0) - dt) <= 0) { G.sniff = 0.12; this._feed(G); }
        this[`_${G.el}`](G, dt);
    }

    // ---- what it finds on its way, and what it finds in its way -------------------------------------------------

    /** Led over what another element left lying, it takes that up, and is something else from there on (data GREAT.fed). */
    _feed(G) {
        const p = G.P, w = this.M.poolAt(p.x, p.z), on = Ground.water(p.x, p.z) ? 'water' : w ? { water: 'water', ice: 'ice', lava: 'fire' }[w.kind] : this.M.fires.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.6 && q.t < q.life) ? 'fire' : null, F = on && GREAT.fed[`${G.el}+${on}`];
        if (!F) return;
        G.fed = on; G.F = F; G.mv.power *= F.k;
        this.m.tell(G.mv, 'travel', F.tells); this.m.sound(on === 'fire' ? 'ignite' : 'wave', 1, p); this.m.g.juice.shake(0.4, p);
        for (let i = 0; i < 30; i++) this.m.puff(on, _a.set(p.x + rnd(2.5), p.y + Math.random() * 3, p.z + rnd(2.5)), _b.set(rnd(3), 5, rnd(3)), 1.8);
        this.m.arena.onGreatFed?.(G, F);
    }
    // Two of them, led into each other: the elements settle it, and which came at the other harder. What they make bursts over the ring.
    _meet(a, b) {
        if (a.phase !== 'led' || b.phase !== 'led' || !this.m.enemy(a.by, b.by)) return;
        const dx = b.P.x - a.P.x, dz = b.P.z - a.P.z, d = Math.hypot(dx, dz) || 1, p = this._heart(a), q = this._heart(b); if (Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)) > GREAT.meets) return;
        if (this.m.arena.judges?.(a, b) === false) { for (const G of [a, b]) G.V.multiplyScalar(0.6); return; }              // the other phone says how it went
        const at = (G, s) => 1 + Math.max(0, s * (G.V.x * dx + G.V.z * dz) / d) / G.D.top * 1.6, r = meet({ el: a.fed || a.el, force: at(a, 1) * a.mv.power }, { el: b.fed || b.el, force: at(b, -1) * b.mv.power });
        this.m.arena.onGreatMeet?.(a, b, r);
        this.crash(a, b, r);
    }
    /** `r`: { a, b }: the share each keeps; 0, it is gone. */
    crash(a, b, r) {
        const m = this.m, M = this.M, J = m.g.juice, at = new THREE.Vector3((a.P.x + b.P.x) / 2, 0, (a.P.z + b.P.z) / 2); at.y = this._floor(at);
        const up = { x: at.x, y: at.y + 2.5, z: at.z }, what = makes(a.el, b.el), dx = b.P.x - a.P.x, dz = b.P.z - a.P.z, d = Math.hypot(dx, dz) || 1, has = el => a.el === el || b.el === el;
        m.clashes._tell({ el: a.el, mv: a.mv, name: a.D.name }, { el: b.el, mv: b.mv, name: b.D.name }, new THREE.Vector3(up.x, up.y, up.z), 5);
        J.shake(1, at); J.stop('great', at); m.g.cam.kick(14); lens(up, 11, 0.06, { secs: 0.7, ring: true }); J.flash(0xffffff, 0.45, 0.35); m.sound('boom', 1, at); m.sound('slam', 1, at);
        for (const G of [a, b]) Lights.flash({ x: up.x, y: up.y, z: up.z }, LIT[G.el], 170, 26, 0.7);
        if (has('water')) this.splash.begin(at, 5.5, 6, 1.2);
        if (what === 'steam') for (let i = 0; i < 10; i++) m.story.steam({ x: at.x + rnd(4), y: at.y + 0.6, z: at.z + rnd(4) }, 6);
        if (has('fire')) { for (let i = 0; i < 40; i++) { const q = i / 40 * 6.28, s = 8 + Math.random() * 8; M.lick({ x: at.x, y: at.y + 1 + Math.random() * 2, z: at.z }, _b.set(Math.cos(q) * s, 2 + Math.random() * 6, Math.sin(q) * s), 1.7, 0.8, 1.3); } this._nova(at, 9); }
        if (what === 'lava') { this._dig(at, 3.6, 1); M.pool(at.x, at.z, 3, { kind: 'lava', secs: 9, hot: 6, apart: true, flat: true, rise: 0.45 }); }
        if (what === 'mud') M.pool(at.x, at.z, 3.2, { kind: 'mud', secs: 12, apart: true });
        if (has('earth')) { M.shatter({ x: at.x, y: at.y + 2, z: at.z }, 28, 0.55, 11, null, what === 'lava' ? 1 : 0); for (let i = 0; i < 14; i++) { const q = i / 14 * 6.28; M.drift({ x: at.x, y: at.y + 1, z: at.z }, _b.set(Math.cos(q) * 12, 2, Math.sin(q) * 12), 1.9, 1.3, DUST, 1); } }
        if (has('air')) { M.gust(at, 16, 12, null, m.arena.fighters); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.28; M.drift({ x: at.x, y: at.y + 1 + Math.random() * 3, z: at.z }, _b.set(Math.cos(q) * 16, 1, Math.sin(q) * 16), 1.7, 1, AIR, 1); } }
        for (const f of m.arena.fighters) { const p = f.body.position, l = Math.hypot(p.x - at.x, p.z - at.z) || 1; if (f.alive && !f.net && !f.leads && l < 8) f.push(_b.set((p.x - at.x) / l, 0, (p.z - at.z) / l), 12, 6); }
        for (const [G, k, s] of [[a, r.a, -1], [b, r.b, 1]]) if (k <= 0) this.lose(G, 'met'); else { G.mv.power *= 0.5 + 0.5 * k; G.V.x = s * dx / d * 6; G.V.z = s * dz / d * 6; }
    }
    _nova(at, r) { const L = this.novas.find(n => !this.left.some(q => q.look === n)) || this.novas[0]; this.left = this.left.filter(q => q.look !== L); this.left.push({ kind: 'nova', t: 0, secs: 0.9, x: at.x, y: at.y, z: at.z, r, look: L }); }

    // ---- earth ------------------------------------------------------------------------------------------------

    // Where its arm comes up: off to the right and a little beyond, so all of the hand is in plain sight; never under whoever leads it.
    _elbowRoom(G, out) {
        const b = G.by.body.position; out.copy(G.P).addScaledVector(G.f, 3.2).addScaledVector(G.side, 7);
        const dx = out.x - b.x, dz = out.z - b.z, d = Math.hypot(dx, dz) || 1; if (d < 4.5) { out.x = b.x + (G.side.x * 0.8 + dx / d * 0.2) * 4.6; out.z = b.z + (G.side.z * 0.8 + dz / d * 0.2) * 4.6; }
        this._in(out, 32); out.y = Ground.height(out.x, out.z); return out;
    }
    _earth(G, dt) {
        const D = G.D, T = D.touch, k = clamp(G.t / GREAT.rise, 0, 1), v = Math.hypot(G.V.x, G.V.z), M = this.M, m = this.m;
        const wrist = (out, y) => out.set(G.P.x, G.P.y + y, G.P.z).addScaledVector(G.g, -3.1);
        // The arm wades after the hand, and the ground breaks before it.
        const to = this._elbowRoom(G, _a), dx = to.x - G.S.x, dz = to.z - G.S.z, far = Math.hypot(dx, dz), go = Math.min(far, (far > 1.2 ? 8.5 : 2) * dt);
        if (far > 0.05) { G.S.x += dx / far * go; G.S.z += dz / far * go; G.S.y = Ground.height(G.S.x, G.S.z); if (go > 4 * dt && Math.random() < dt * 24) { M.shatter({ x: G.S.x + rnd(1.6), y: G.S.y + 0.2, z: G.S.z + rnd(1.6) }, 2, 0.28, 4); m.story._dust(G.S, 2, 1.8); } if ((G.plough = (G.plough || 0) + go) > 1.7) { G.plough = 0; m.g.elementFx.plates.burst(G.S.x, G.S.z, 1.1); } }
        const got = G.caught[0];
        if (G.phase !== 'fall') {
            // High and open when it waits, over them like a claw; low, raking, when it sweeps; and up again, shut, with whoever it took hold of.
            const low = got ? 0 : clamp((v - 2.5) / 5, 0, 1); G.low = (G.low || 0) + (low - (G.low || 0)) * Math.min(1, dt * 9);
            _b.copy(G.way).setY(got ? 0.15 : -0.5 + G.low * 0.34); G.g.lerp(_b.normalize(), Math.min(1, dt * 7)).normalize();
            _b.copy(G.f).multiplyScalar(-0.35).setY(1); if (v > 0.5) _b.addScaledVector(G.V, -G.low * 1.1 / v); G.b.lerp(_b.normalize(), Math.min(1, dt * 8)).normalize();
            G.curl += ((got ? 0.74 : k < 1 ? 0.8 - k * 0.68 : 0.12 + G.low * 0.14 + Math.sin(G.t * 3.1) * 0.04) - G.curl) * Math.min(1, dt * (got ? 13 : 7));
            G.H.lerp(wrist(_a, (got ? 5.4 : 5.8 - G.low * 3.7) + Math.sin(G.t * 2.3) * 0.25), 1 - Math.exp(-(G.phase === 'rise' ? 6 : 14) * dt));
            if (G.t < GREAT.rise) { if (Math.random() < dt * 40) M.shatter({ x: G.S.x + rnd(2.2), y: G.S.y + 0.3, z: G.S.z + rnd(2.2) }, 3, 0.35, 6); if (!G.torn) { G.torn = true; m.g.elementFx.plates.burst(G.S.x, G.S.z, 1.8); m.story.stain(G.S, 'crack', 4); m.tell(G.mv, 'source', 'the ground opens, and a hand comes out of it'); } }
            if (G.phase === 'led' && v > T.least && G.low > 0.45) {
                m.tell(G.mv, 'travel', 'sweeps across the ring, shedding stone');
                // The first it meets it takes hold of; the rest it knocks flying.
                for (const f of this.foes(G)) { const p = f.body.position, d = Math.hypot(p.x - G.P.x, p.z - G.P.z); if (d < T.r + f.radius && f.height < 3 && (G.at.get(f) ?? -9) < G.t - 0.9) {
                    if (!G.caught.length && this._catch(G, f)) { this._hit(G, f, T.dmg * 0.5, { quiet: true }); m.sound('slam', 0.9, p); if (G.by.hero || f.hero || f.human) m.g.juice.stop('heavy', p); continue; }
                    G.at.set(f, G.t); this._hit(G, f, T.dmg, { push: T.push, up: T.up, lifts: 1, dir: _c.set(G.V.x, 0, G.V.z).normalize().clone() }); m.tell(G.mv, 'impact', 'knocks them flying'); m.sound('slam', 0.9, p); if (G.by.hero || f.hero || f.human) m.g.juice.stop('heavy', p); } }
                if (Math.random() < dt * 30) m.story._dust(_a.set(G.P.x + rnd(1.5), G.P.y, G.P.z + rnd(1.5)), 2, 2);
                if ((G.tick -= dt) <= 0) { G.tick = 0.2; m._area(G.by, { el: 'earth', dmg: 14, push: 9, up: 3, name: D.name }, q => Math.hypot(q.x - G.P.x, q.z - G.P.z) < T.r && q.y - G.P.y < 3, G.P.clone(), _c.set(G.V.x, 0, G.V.z).normalize().clone()); }
            }
        } else {
            const u = clamp(G.ft / D.fall, 0, 1), up = u < 0.45 ? ease(u / 0.45) : 1, down = u < 0.45 ? 0 : ((u - 0.45) / 0.55) ** 2;
            G.curl += (1 - G.curl) * Math.min(1, dt * 14); G.b.lerp(_b.copy(G.f).multiplyScalar(-0.3).setY(1).normalize(), Math.min(1, dt * 12)).normalize(); G.g.lerp(_b.copy(G.way).setY(0.6 - down * 0.7).normalize(), Math.min(1, dt * 12)).normalize();
            _a.set(G.P.x, G.P.y, G.P.z).addScaledVector(G.g, -2.3); const top = G.P.y + 7.2;
            G.H.x = G.from.x + (_a.x - G.from.x) * ease(u); G.H.z = G.from.z + (_a.z - G.from.z) * ease(u); G.H.y = (G.from.y + (top - G.from.y) * up) * (1 - down) + (G.P.y + 1.35) * down;
            if (u >= 1) { this._down(G); return; }
        }
        G.look.draw({ S: G.S, H: G.H, g: G.g, b: G.b, k, curl: G.curl, key: G, hot: G.hot = Math.min(1, (G.hot || 0) + (G.fed ? dt * 2.5 : 0)) }, dt);
        if (G.fed && Math.random() < dt * 40) M.lick(_a.copy(G.H).addScaledVector(G.g, Math.random() * 4), _b.set(rnd(1), 3, rnd(1)), 0.8, 0.5, 1.2);
    }

    // ---- water ------------------------------------------------------------------------------------------------

    _water(G, dt) {
        const D = G.D, T = D.touch, m = this.m, M = this.M, k = clamp(G.t / GREAT.rise, 0, 1);
        const step = () => { const w = G.way[0], d = w.distanceTo(G.H); if (d > 0.28) { const n = Math.min(6, Math.floor(d / 0.28)); for (let i = 1; i <= n; i++) G.way.unshift(w.clone().lerp(G.H, i / n)); if (G.way.length > D.long / 0.28) G.way.length = D.long / 0.28 | 0; } };
        if (G.phase !== 'fall') {
            // It swims at the mark, past it, and round again: over the ground, and up, and down through whoever is there.
            const y = G.P.y + 1.15 + 2.6 * (0.5 + 0.5 * Math.sin(G.t * 2.5 + G.seed)) * clamp(_a.copy(G.P).sub(G.H).setY(0).length() / 7, 0, 1) + (1 - k) * 4;
            _a.set(G.P.x, y, G.P.z).sub(G.H); const far = _a.length() || 1; _a.divideScalar(far);
            // Close in, it goes on the way it was going, and comes round.
            const turn = D.turn * (far < 2.2 ? 0.35 : 1) * dt, w = Math.acos(clamp(_a.dot(G.v), -1, 1)); if (w > 1e-3) { _b.crossVectors(G.v, _a); if (_b.lengthSq() < 1e-5) _b.copy(Y); G.v.applyAxisAngle(_b.normalize(), Math.min(turn, w)).normalize(); }
            const sp = D.speed * (0.55 + 0.45 * k) * (1 + clamp((far - 6) / 14, 0, 0.45)); G.H.addScaledVector(G.v, sp * dt);
            const g = this._floor(G.H) + (k < 1 ? -2 : 0.75); if (G.H.y < g) { G.H.y = g; G.v.y = Math.max(G.v.y, 0.1); G.v.normalize(); }
            G.open += ((G.phase === 'led' && far < 7 ? 1 : 0.15) - G.open) * Math.min(1, dt * 8);
            if (G.phase === 'led') for (const f of this.foes(G)) { const p = f.at(_a); if (p.distanceTo(G.H) < T.r + f.radius + 0.35) this._catch(G, f); }
            if (!G.torn) { G.torn = true; this.splash.begin({ x: G.H.x, y: this._floor(G.H), z: G.H.z }, 3, 3.6, 1); M.pool(G.H.x, G.H.z, 2.6, { secs: 8 }); m.tell(G.mv, 'source', 'the ground runs with water, and something rises out of it'); m.tell(G.mv, 'travel', 'goes where the thumb goes, and round, all of it after its head'); }
        } else {
            // Up, over, and head first into the mark.
            const u = clamp(G.ft / D.fall, 0, 1), was = _b.copy(G.H); _a.copy(G.from).lerp(_c.set(G.P.x, G.P.y, G.P.z), ease(u)); _a.y = G.from.y + (G.P.y - G.from.y) * u + Math.sin(u * Math.PI) * 7.5; _a.addScaledVector(G.v0, Math.sin(u * Math.PI) * 2.5);
            G.v.copy(_a).sub(was); if (G.v.lengthSq() > 1e-6) G.v.normalize(); G.H.copy(_a); G.open += (1 - G.open) * Math.min(1, dt * 9);
            if (u >= 1) { this._down(G); return; }
        }
        step();
        for (const c of G.caught) { c.u = Math.min(0.5, c.u + dt * 0.17); if (!c.f.net && (c.tick -= dt) <= 0) { c.tick = T.tick; this._hit(G, c.f, T.dmg, { quiet: true, burn: G.fed === 'fire' ? 1.5 : 0 }); } c.f.wetT = 5; }
        // It streams off all along it.
        for (let i = 0; i < 3; i++) if (Math.random() < dt * 45) { const q = G.way[Math.random() * G.way.length | 0]; m.P.drop?.spawn({ x: q.x + rnd(0.8), y: q.y + rnd(0.6), z: q.z + rnd(0.8), vx: rnd(1.5), vy: 0.5, vz: rnd(1.5), max: 0.9, s0: 0.2, s1: 0.07 }); }
        if (Math.random() < dt * 9) { const q = G.way[Math.random() * Math.min(20, G.way.length) | 0], y = this._floor(q); if (q.y - y < 1.7) { M.crown({ x: q.x, y, z: q.z }, 1.3, 0.7); M.pool(q.x, q.z, 0.9, { secs: 5 }); } }
        if (this.flood.q) this.flood.strike(G.H.x, G.H.z, 1.4, 5 * dt);
        if ((G.tick -= dt) <= 0) { G.tick = 0.3; m._area(G.by, { el: 'water', dmg: 8, push: 6, name: D.name }, q => _a.set(q.x, q.y, q.z).distanceTo(G.H) < 2, G.H.clone(), G.v.clone()); }
        G.look.draw({ ice: G.cold = Math.min(1, (G.cold || 0) + (G.fed ? dt * 2.5 : 0)), way: G.way, v: G.v, k: ease(k), open: G.open, full: G.caught[0] ? G.caught[0].u : -1 }, dt);
    }

    // ---- fire -------------------------------------------------------------------------------------------------

    _fire(G, dt) {
        const D = G.D, T = D.touch, m = this.m, M = this.M, k = clamp(G.t / GREAT.rise, 0, 1), hand = G.by.hand(new THREE.Vector3());
        let r = 1.75 * ease(k) * (1 + 0.03 * Math.sin(G.t * 9)), p = _a.set(G.P.x, G.P.y + D.high, G.P.z), ray = 0;
        // It goes up from the hands of whoever made it, and grows.
        if (G.phase === 'rise') { p.lerpVectors(hand.setY(hand.y + 1.2), p, ease(k)); m.tell(G.mv, 'source', 'a spark, and it goes up, and grows'); }
        if (G.phase === 'led') {
            ray = clamp((G.t - GREAT.rise) * 5, 0, 1);
            m.tell(G.mv, 'travel', 'stands over the ring, and looks down');
            if ((G.tick -= dt) <= 0) {
                G.tick = T.tick;
                for (const f of this.foes(G)) { const q = f.body.position; if (Math.hypot(q.x - G.P.x, q.z - G.P.z) < T.r + f.radius && q.y < p.y - 1 && !m._shielded(f, p, f.at(_b))) { this._hit(G, f, T.dmg, { quiet: true, burn: T.burn }); m.tell(G.mv, 'impact', 'burns whoever it looks at'); } }
                m._area(G.by, { el: 'fire', dmg: 12, name: D.name }, q => Math.hypot(q.x - G.P.x, q.z - G.P.z) < T.r, G.P.clone());
                // The ground melts where it has looked.
                if (!G.mark || G.mark.distanceTo(G.P) > 0.85) { G.mark = G.P.clone(); M.pool(G.P.x, G.P.z, 1.15, { kind: 'lava', secs: 5.5, hot: 2.4 }); if (this.flood.q) m.story.steam(G.P, 8); this.left.push({ kind: 'melt', x: G.P.x, z: G.P.z, r: 1.1, t: 0, secs: 4.5, by: G.by, G, tick: 0 }); }
            }
            for (let i = 0; i < 2; i++) if (Math.random() < dt * 50) M.lick({ x: G.P.x + rnd(0.7), y: G.P.y + 0.2, z: G.P.z + rnd(0.7) }, _b.set(rnd(3.5), 3 + Math.random() * 4, rnd(3.5)), 0.7, 0.5, 1.3);
        }
        if (G.phase === 'fall') {
            const u = clamp(G.ft / D.fall, 0, 1); p.y = G.P.y + D.high * (1 - u ** 2.6) + 0.4; r *= 1 + 0.35 * u;
            for (let i = 0; i < 3; i++) M.lick({ x: p.x + rnd(1), y: p.y + 1, z: p.z + rnd(1) }, _b.set(rnd(1), 7, rnd(1)), 1.3, 0.5, 1.2);
            if (u >= 1) { this._down(G); return; }
        }
        if (Math.random() < dt * 40) m.P.ember?.spawn({ x: p.x + rnd(2), y: p.y + rnd(2), z: p.z + rnd(2), vx: rnd(2), vy: 1.5, vz: rnd(2), max: 1.4, s0: 0.14, s1: 0.02 });
        G.look.draw({ p, r, ray, to: G.P }, dt);
    }

    // ---- air --------------------------------------------------------------------------------------------------

    _air(G, dt) {
        const D = G.D, T = D.touch, m = this.m, M = this.M, k = ease(clamp(G.t / GREAT.rise, 0, 1)) * (G.phase === 'fall' ? 1 + 0.5 * clamp(G.ft / D.fall, 0, 1) : 1);
        G.lean.lerp(_a.set(-G.V.x * 0.32, 0, -G.V.z * 0.32), Math.min(1, dt * 2.5));
        m.tell(G.mv, 'source', 'the sky comes down in a rope'); if (G.phase === 'led') m.tell(G.mv, 'travel', 'walks, and takes up all that lies loose');
        for (const c of G.caught) { c.a += dt * (4.6 - c.t); if (!c.f.net && (c.tick -= dt) <= 0) { c.tick = T.tick; this._hit(G, c.f, T.dmg, { quiet: true, burn: G.fed === 'fire' ? 1.5 : 0 }); } }
        if (G.phase === 'led') for (const f of this.foes(G)) {
            const p = f.body.position, dx = G.P.x - p.x, dz = G.P.z - p.z, d = Math.hypot(dx, dz) || 1;
            if (d < T.r + 3.5 && !f.net && !f.held) { const w = T.draw * dt * (1.4 - d / (T.r + 3.5)); f.body.velocity.x += dx / d * w * 6; f.body.velocity.z += dz / d * w * 6; }
            if (d < T.r * 0.62 && f.height < 5) this._catch(G, f);
        }
        // Whatever is not tied down: the arena's own crates and stones go round it too.
        for (const e of Physics.all()) {
            const b = e.body; if (b.type !== CANNON.Body.DYNAMIC || e.tier === Physics.TIER.PLAYER || e.data?.creature || b.mass > 400) continue;
            const dx = G.P.x - b.position.x, dz = G.P.z - b.position.z, d = Math.hypot(dx, dz) || 1; if (d > 8.5 || b.position.y - G.P.y > 9) continue;
            b.wakeUp(); const u = clamp((8.5 - d) / 4, 0, 1) * k, w = 60 * u * dt; b.velocity.x += (dx / d * 0.8 - dz / d * (d < 4 ? 1.3 : 0.5)) * w; b.velocity.z += (dz / d * 0.8 + dx / d * (d < 4 ? 1.3 : 0.5)) * w; b.velocity.y += (d < 4 ? 46 : 18) * u * dt * (b.velocity.y < 6 ? 1 : 0);
            const s = b.velocity.length(); if (s > 15) b.velocity.scale(15 / s, b.velocity);
        }
        if ((G.tick -= dt) <= 0) { G.tick = 0.35; this.M.gust(G.P, 7, 4, null, m.arena.fighters); if (this.flood.q) this.flood.strike(G.P.x, G.P.z, 2.4, 1.6); m._area(G.by, { el: 'air', dmg: 6, push: 2, name: D.name }, q => Math.hypot(q.x - G.P.x, q.z - G.P.z) < 3, G.P.clone()); }
        if (G.phase === 'fall' && G.ft >= D.fall) { this._down(G); return; }
        G.look.draw({ p: G.P, k: Math.min(1, k), sx: G.lean.x, sz: G.lean.z, fire: G.hot = Math.min(1, (G.hot || 0) + (G.fed === 'fire' ? dt * 2 : 0)), wet: G.wet = Math.min(1, (G.wet || 0) + (G.fed === 'water' ? dt * 2 : 0)) }, dt);
        if (G.fed === 'fire') for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const a = Math.random() * 6.28; M.lick({ x: G.P.x + Math.cos(a) * 1.2, y: G.P.y + 0.4 + Math.random() * 5, z: G.P.z + Math.sin(a) * 1.2 }, _b.set(-Math.sin(a) * 7, 6, Math.cos(a) * 7), 1.2, 0.6, 1.3); }
    }

    // ---- it comes down ----------------------------------------------------------------------------------------

    _down(G) {
        const { D, by, el, P } = G, E = D.end, m = this.m, M = this.M, at = new THREE.Vector3(P.x, P.y, P.z), J = m.g.juice, up = { x: P.x, y: P.y + 1, z: P.z };
        const thrown = G.caught.splice(0), struck = [];
        for (const f of this.foes(G)) {
            const q = f.body.position, d = Math.hypot(q.x - P.x, q.z - P.z), had = thrown.find(c => c.f === f);
            if (!had && (d > E.r + f.radius || Math.abs(q.y - P.y) > 5 || (el !== 'earth' && m._shielded(f, up, f.at(_b))))) continue;
            // From the storm they are thrown the way it was last led; from the others, away.
            const dir = _c.set(q.x - P.x, 0, q.z - P.z); if (el === 'air' && Math.hypot(G.V.x, G.V.z) > 2) dir.set(G.V.x, 0, G.V.z); if (dir.lengthSq() < 0.05) dir.copy(G.f); dir.normalize();
            if (!f.net && f.held?.kind === 'tumble') m.states.free(f, 'up');
            struck.push(f); f.heldT = 0; this._hit(G, f, E.dmg * (had ? 0.85 : 1 - 0.4 * d / E.r), { push: E.push, up: E.up, burn: E.burn || (G.fed === 'fire' ? 3 : 0), fells: E.fells, lifts: E.fells ? 0 : 1, dir: dir.clone() });
        }
        if (D.digs) this._dig(at, ...D.digs);
        if (G.fed === 'ice') m.after(0.35, () => { for (const f of struck) if (!f.net && f.alive) m.states.hold(f, 'frozen', 1.6, { by }); });
        m._area(by, { ...E, el }, q => Math.hypot(q.x - P.x, q.z - P.z) < E.r && Math.abs(q.y - P.y) < 5, at);
        J.shake(1, at); J.stop('great', at); m.g.cam.kick(13); lens(up, 8, 0.03, { secs: 0.6, ring: true }); Lights.flash({ x: P.x, y: P.y + 2.5, z: P.z }, LIT[el], 160, 24, 0.7);
        m.tell(G.mv, 'impact', { earth: 'comes down, a fist', water: 'breaks', fire: 'falls', air: 'lets go of everything at once' }[el]);
        this[`_${el}Down`](G, at);
        m.tell(G.mv, 'aftermath', { earth: 'the fist stays where it fell', water: 'the ring stands in water', fire: 'a pool of melted stone', air: 'the air goes on rising there' }[el]);
        this._over(G, 'done');
    }
    // The ground gives way, really: it is lower there from now on, to stand in, to hide in, for water to run into.
    _dig(at, r, deep, rim) {
        const T = Ground.terrain; if (!T?.dent || this.m.arena.field || Ground.water(at.x, at.z) || Math.hypot(at.x, at.z) > this.m.arena.room.dig) return;          // (in the story the ground stays as it is: people walk there)
        T.dent(at.x, at.z, r, deep, rim);
        for (const e of Physics.all()) { const b = e.body; if (b.type !== CANNON.Body.DYNAMIC || Math.hypot(b.position.x - at.x, b.position.z - at.z) > r * 1.6) continue; b.wakeUp(); const y = Ground.height(b.position.x, b.position.z) + (e.data?.radius || 0.45); if (b.position.y < y) b.position.y = y; }
        at.y = Ground.height(at.x, at.z);
    }
    _earthDown(G, at) {
        const m = this.m, M = this.M, D = G.D, E = D.end, S = D.stays;
        m.sound('slam', 1, at); m.sound('boom', 1, at); m.g.elementFx.plates.burst(at.x, at.z, 2.2); m.story.stain(at, 'crack', E.r * 1.5); m.story.burst({ el: 'earth' }, 'earth', at, E.r);
        for (const [r, n, h, w] of [[0.5, 11, 1.5, 0.03], [0.85, 17, 2.1, 0.1]]) m.look.crown('earth', at.x, at.z, E.r * r, n, h, { wait: w });
        M.shatter({ x: at.x, y: at.y + 0.6, z: at.z }, 26, 0.5, 9); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; M.drift({ x: at.x + Math.cos(a), y: at.y + 0.4, z: at.z + Math.sin(a) }, _b.set(Math.cos(a) * 11, 1.5, Math.sin(a) * 11), 1.8, 1.3, DUST, 1); }
        // What is left of it is as solid as it looks.
        const old = this.left.filter(q => q.kind === 'fist'); if (old.length > 1) old[0].t = Math.max(old[0].t, old[0].secs - 1);
        const body = new CANNON.Body({ mass: 0 }); body.addShape(new CANNON.Cylinder(S.r, S.r * 1.15, S.h, 10)); body.position.set(at.x, at.y + S.h / 2 - 0.2, at.z);
        const clear = this.m.arena.fighters.filter(f => f.alive && Math.hypot(f.body.position.x - at.x, f.body.position.z - at.z) < S.r + f.radius + 0.1);
        for (const f of clear) if (!f.net) { const dx = f.body.position.x - at.x || 0.1, dz = f.body.position.z - at.z || 0.1, l = Math.hypot(dx, dz); f.body.position.x = at.x + dx / l * (S.r + f.radius + 0.3); f.body.position.z = at.z + dz / l * (S.r + f.radius + 0.3); }
        this.left.push({ kind: 'fist', t: 0, secs: S.secs, x: at.x, z: at.z, r: S.r, o: { S: G.S.clone(), H: G.H.clone(), g: G.g.clone(), b: G.b.clone(), k: 1, curl: 1, still: true, hot: G.fed ? 1 : 0 }, entry: Physics.add({ body, tier: Physics.TIER.STATIC, data: { great: true } }) });
    }
    _waterDown(G, at) {
        const m = this.m, M = this.M, S = G.D.stays;
        m.sound('splash', 1, at); m.sound('wave', 1, at); this.splash.begin(at, 5.2, 6.2, 1.25); m.story.burst({ el: 'water' }, 'water', at, G.D.end.r);
        for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 8; m.P.drop?.spawn({ x: at.x, y: at.y + 1, z: at.z, vx: Math.cos(a) * s, vy: 5 + Math.random() * 8, vz: Math.sin(a) * s, max: 1.5, s0: 0.28, s1: 0.09 }); }
        for (const q of this.M.pools) if (q.flood) q.t = q.life;
        const c = m.arena.centre, x = c.x + clamp(at.x - c.x, -10, 10), z = c.z + clamp(at.z - c.z, -10, 10), q = { x, y: Ground.height(x, z), z, r: S.r, kind: 'water', turn: 0, t: 0, life: S.secs, flood: true };
        M.pools.unshift(q); this.flood.begin(q); this.flood.strike(at.x, at.z, 4, 13);
        if (G.fed === 'ice') m.after(0.55, () => { if (this.flood.q === q) { q.kind = 'ice'; m.sound('crack', 1, at); } });
        for (const p of M.fires) if (Math.hypot(p.x - x, p.z - z) < S.r) p.t = Math.max(p.t, p.life - 0.2);
    }
    _fireDown(G, at) {
        const m = this.m, M = this.M, S = G.D.stays, E = G.D.end;
        m.sound('boom', 1, at); m.sound('ignite', 1, at); m.g.juice.flash(0xffd090, 0.6, 0.6); m.story.burst({ el: 'fire' }, 'fire', at, E.r);
        this._nova(at, E.r * 1.7); this.left.push({ kind: 'melt', x: at.x, z: at.z, r: S.r, t: 0, secs: S.secs, by: G.by, G, tick: 0 });
        for (const q of M.pools) if (q.kind === 'lava' && Math.hypot(q.x - at.x, q.z - at.z) < 7) q.t = q.life; M.pool(at.x, at.z, S.r, { kind: 'lava', secs: S.secs + 1.5, hot: 9, apart: true, flat: true, rise: 0.6 }); M.shatter({ x: at.x, y: at.y + 0.5, z: at.z }, 14, 0.3, 9, null, 1);
        for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28, s = 9 + Math.random() * 7; M.lick({ x: at.x + Math.cos(a), y: at.y + 0.6 + Math.random(), z: at.z + Math.sin(a) }, _b.set(Math.cos(a) * s, 1 + Math.random() * 5, Math.sin(a) * s), 1.7, 0.75, 1.3); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; M.burn(at.x + Math.cos(a) * (S.r + 1), at.z + Math.sin(a) * (S.r + 1), 0.6, 5); }
        if (this.flood.q) m.story.steam({ x: at.x, y: at.y + 0.5, z: at.z }, 22);
    }
    _airDown(G, at) {
        const m = this.m, M = this.M, S = G.D.stays; m.sound('gust', 1, at); m.sound('boom', 0.7, at);
        for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + rnd(0.1), s = 9 + Math.random() * 9; M.chunk({ x: at.x + Math.cos(a) * 1.5, y: at.y + 2 + Math.random() * 5, z: at.z + Math.sin(a) * 1.5 }, _b.set(Math.cos(a) * s, 3 + Math.random() * 5, Math.sin(a) * s), 0.12 + Math.random() * 0.26); M.drift({ x: at.x + Math.cos(a), y: at.y + 0.6 + Math.random() * 3, z: at.z + Math.sin(a) }, _b.set(Math.cos(a) * 15, 1, Math.sin(a) * 15), 1.7, 1, i % 2 ? DUST : AIR, 1); }
        for (let i = 0; i < 10; i++) M.leaf({ x: at.x + rnd(2), y: at.y + 2 + rnd(1), z: at.z + rnd(2) }, _b.set(rnd(12), 5, rnd(12)));
        M.gust(at, 14, 12, null, m.arena.fighters); if (this.flood.q) this.flood.strike(at.x, at.z, 5, 9);
        // Everything it held goes with it.
        for (const e of Physics.all()) { const b = e.body, dx = b.position.x - at.x, dz = b.position.z - at.z, d = Math.hypot(dx, dz) || 1; if (b.type !== CANNON.Body.DYNAMIC || e.tier === Physics.TIER.PLAYER || e.data?.creature || d > 7) continue; b.wakeUp(); const k = 12 / (1 + b.mass / 60); b.velocity.x += (dx / d + G.V.x * 0.08) * k; b.velocity.z += (dz / d + G.V.z * 0.08) * k; b.velocity.y += k * 0.4; }
        this.left.push({ kind: 'draught', t: 0, secs: S.secs, x: at.x, y: at.y, z: at.z, r: S.r, up: S.up });
    }

    // ---- what is left, for everybody --------------------------------------------------------------------------

    _stays(dt) {
        const m = this.m, M = this.M;
        this.splash.draw(dt); this.flood.draw(dt, m.arena.fighters.filter(f => f.alive));
        for (const q of this.left) {
            q.t += dt; const end = q.secs - q.t;
            if (q.kind === 'fist') { if (end < 1 && q.entry) { Physics.remove(q.entry); q.entry = null; m.story._dust({ x: q.x, y: Ground.height(q.x, q.z), z: q.z }, 14, 3); m.sound('crack', 0.8, q); } q.o.k = clamp(end, 0, 1); this.looks.earth[0].draw(q.o, dt); }
            else if (q.kind === 'nova') { if (end <= 0) q.look.hide(); else q.look.draw(q); }
            else if (q.kind === 'melt') { if ((q.tick -= dt) <= 0) { q.tick = 0.5; for (const f of m.arena.fighters) if (f.alive && !f.net && (f.meltAt ?? -9) < this.M.t - 0.5 && f !== q.by && f.side !== q.by.side && f.height < 0.3 && !f.ride && Math.hypot(f.body.position.x - q.x, f.body.position.z - q.z) < q.r * 0.9) { f.meltAt = this.M.t; this._hit(q.G, f, 2.5, { quiet: true }, 12); } if (q.r > 2 && Math.random() < 0.7) M.burn(q.x + rnd(q.r * 0.7), q.z + rnd(q.r * 0.7), 0.35, 1.2); if (q.r > 2) Lights.hold(q, { x: q.x, y: Ground.height(q.x, q.z) + 0.8, z: q.z }, 0xff6a20, 26 * clamp(end, 0, 1), 8); } }
            else if (q.kind === 'draught') {
                // Step in, and up you go: whoever you are.
                const k = clamp(end, 0, 1); M.whirl(q.x, q.y, q.z, 1.5 * k, 6.5, 0.55 * k, dt, { n: 12, wide: 0.35, kind: AIR, lift: 0.5 });
                if (Math.random() < dt * 14) M.drift({ x: q.x + rnd(1.3), y: q.y + Math.random() * 2, z: q.z + rnd(1.3) }, _b.set(rnd(0.5), 11, rnd(0.5)), 0.6, 0.7, AIR, 0.9 * k);
                for (const f of m.arena.fighters) { const p = f.body.position; const on = Math.hypot(p.x - q.x, p.z - q.z) < q.r, R = q.rode ||= new Set(); if (!on && f.height < 0.3) R.delete(f); if (on && p.y - q.y > 6.5) R.add(f); if (on && f.alive && !f.net && !f.held && !R.has(f)) { f.body.velocity.y = Math.max(f.body.velocity.y, Math.min(q.up, f.body.velocity.y + 60 * dt)); f.hangT = Math.max(f.hangT || 0, 0.5); if (f.hero) f.vitals._vy = 0; } }
            }
        }
        this.left = this.left.filter(q => q.t < q.secs);
    }

    /** Where the camera should look, how far and how steep, while one stands: { at, D } or null. */
    /** `me`: through whose eyes. */
    view(me = this.m.arena.hero) { const G = this.of(me) || this.against(me) || this.all[0]; if (!G) return null; const h = this._heart(G); return { G, at: _b.set(G.P.x, G.P.y + G.D.cam.up, G.P.z).lerp(h.setY(Math.min(h.y, G.P.y + 6)), 0.4), cam: G.D.cam }; }

    clear() {
        if (this.all.length) { for (const G of this.all) G.phase = 'done'; this.all = []; Renderer.setMood(this.was || 'day', 0); }
        for (const q of this.left) if (q.entry) Physics.remove(q.entry);
        Ground.terrain?.mend?.(); this.left = []; for (const l of this.drawn) l.hide?.();
        for (const f of this.m.arena.fighters) { f.will = 0; f.leads = false; }
    }
    dispose() { this.clear(); for (const g of this.meshes) g.traverse(q => q.geometry?.dispose()); for (const q of this.materials) q.dispose(); }
}
