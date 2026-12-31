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
// What it is made of is Matter.js, its story from source to aftermath Stories.js,
// what happens when it meets another move Clash.js, how it grows Power.js.
// Every particle comes from pools the game already has: none are claimed here.
// ============================================================
import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { ELEMENT } from '../art/Palette.js';
import { ALOFT, TRICKS, CHAIN, FLASK, GREAT, MASTERY, RIDE, RIDES, WARN, ABOVE, ANSWER, CLASH, COMBOS, MATTER, MORE, POWER, STATE, STEER, SWING, TEMPO, THROUGH, wayOf } from '../data/training.js';
import { Spectacle } from './Spectacle.js';
import { Matter, AIR, DUST, MIST } from './Matter.js';
import { Chains } from './Chains.js';
import * as Steer from './Steer.js';
import { Stories } from './Stories.js';
import { Clash } from './Clash.js';
import { rankOf, scale } from './Power.js';
import { curve, curving, leans, swung } from './Swing.js';
import { breathe, made, takes } from './Tempo.js';
import { boosted, harm, hastened } from './Boosts.js';
import { BOOST } from '../data/boosts.js';
import { Above } from './Above.js';
import { States } from './States.js';
import { lens } from '../engine/Post.js';
import { Rides } from './Ride.js';
import { Great } from './Great.js';
import { Take } from './Take.js';
import { Tricks } from './Tricks.js';
import { Drawn, draws } from './Drawn.js';
import { Subtypes, glow, lookOf } from './Subtypes.js';
import { SHOCK, SUBS, pairOf } from '../data/subtypes.js';

const PEBBLE = 8;                    // kg: a loose stone lighter than this stops nothing that is swung or breathed
const G = 16;                         // how fast an arcing shot falls (gentler than the world's 22)
const CAP = 48;                       // shots of one look at once
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const _from = new THREE.Vector3(), _lo = new THREE.Vector3(), _hi = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _w = new THREE.Vector3(), _qy = new THREE.Quaternion();
const name_ = c => c.name === 'Steam' ? 'water' : 'earth';
const rnd = k => (Math.random() - 0.5) * 2 * k;
const LIT = { fire: 0xff7a34, water: 0x8fdcf4, earth: 0xc8a878, air: 0xe6f2ee };

export class Moves {
    /** @param {object} g the game's api · @param {object} arena { fighters, onHit(by, to, amount), onCombo(name, to) } */
    constructor(g, arena) {
        Object.assign(this, { g, arena });
        this.root = new THREE.Group();
        g.scene.add(this.root);
        this.P = { flame: g.fx.flame, ember: g.fx.embers, drop: g.water.drops, mist: g.combos.mist, chip: g.juice.chips, dust: g.juice.dust, streak: g.air.streaks };
        const basic = (color, opacity, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o });
        // Fire, water and stone are Matter's; only what has an edge of its own is drawn here.
        this.mats = { air: basic(0xf2fbf8, 0.34), ice: new THREE.MeshPhongMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.85, emissive: 0x3a8ab0, emissiveIntensity: 0.5, flatShading: true }) };
        const geo = { air: new THREE.TorusGeometry(1, 0.09, 4, 16, Math.PI * 0.9).rotateX(Math.PI / 2), ice: new THREE.ConeGeometry(0.6, 4, 6).rotateX(Math.PI / 2) };
        this.shotMesh = {};
        for (const k in geo) {
            const m = this.shotMesh[k] = new THREE.InstancedMesh(geo[k], this.mats[k], CAP);
            m.frustumCulled = false; m.count = 0; m.renderOrder = 2;
            this.root.add(m);
        }
        this.look = new Spectacle(this.root);
        this.M = new Matter(this.root);
        this.story = new Stories(this);
        this.clashes = new Clash(this);
        this.above = new Above(this); this.M.floor = Above.floor;
        this.states = new States(this);
        this.rides = new Rides(this);
        this.chains = new Chains(this);
        this.great = new Great(this);
        this.take = new Take(this); this.drawn = new Drawn(this); this.tricks = new Tricks(this); this.subs = new Subtypes(this);
        this.tales = [];                                           // the last few moves, beat by beat (qa/stories.js)
        this.shots = []; this.waves = []; this.zones = []; this.walls = []; this.later = []; this.dives = []; this.guards = []; this.ropes = []; this.sweeps = []; this.veils = [];
        this.casts = 0;
    }

    get materials() { return Object.values(this.mats); }
    get warm() { return [...this.materials, ...this.look.materials, ...this.M.materials, ...this.great.materials, ...this.subs.materials]; }
    /** One of everything, for the one frame that compiles it (Training.js). */
    show() { for (const m of [...this.M.meshes, ...Object.values(this.shotMesh), this.subs.mesh]) { m.count = 1; m.visible = true; m.setMatrixAt(0, _m.makeScale(0.001, 0.001, 0.001).setPosition(this.arena.hero.body.position.x, this.arena.hero.body.position.y, this.arena.hero.body.position.z)); } }
    /** A beat of a move's story, the first time it happens. */
    tell(mv, beat, what) {
        const q = mv?.tale;
        if (!q) return;
        if (beat === 'clash') (q.clash ||= []).push(what); else q[beat] ||= { what, t: +(this.M.t - q.t0).toFixed(2) };
    }
    enemy(a, b) { return a !== b && a.side !== b.side && b.alive; }
    foes(by) { return this.arena.fighters.filter(f => !f.buried && this.enemy(by, f)); }
    after(t, fn) { this.later.push({ t, fn }); }
    sound(name, k, p) { EventBus.emit(EV.SOUND, { name, k, x: p.x, z: p.z }); }

    /**
     * Do it: the element gathers in the hand for as long as the move takes (Tempo.js), then it goes. `dir`: which way a rush
     * goes, if not at the target. `wind`: that long instead (a bot that has already shown it). `bend`: what leads it once it has gone (Steer.js).
     * `way`: 1 or -1, the side a sideways stroke went to, or the way round a circle went. `swing`: how it was made (Swing.js): { w, s, l }.
     */
    cast(by, mv, target, { dir = null, wind = null, bend = null, way = 0, swing = null } = {}) {
        this.casts++; if (mv.again) mv = this.tricks.again(by, mv); else by.made = mv.id;
        by.used = mv.el;
        const to = target.at(_a).sub(by.at(_b)).setY(0);
        if (to.lengthSq() < 1e-4) to.set(Math.sin(by.facing), 0, Math.cos(by.facing));
        to.normalize();
        const src = this.story.near(by, mv.el), once = mv.row || mv.ring ? new Set() : null;
        mv = { ...boosted(by.boost, this._swing(swung(scale(mv, this.power(by, mv.el, src)), swing), swing)), id: mv.id, bend, way: way || (Math.random() < 0.5 ? 1 : -1), once, tag: this.arena.onCast?.(by, mv) || null, chain: by.charged(mv.sub || mv.el), tale: { name: mv.name, el: mv.el, kind: mv.kind, by: by.id, t0: this.M.t } };
        this.tales.push(mv.tale); if (this.tales.length > 40) this.tales.shift();
        mv.spike = wayOf(mv)[0] === 'down' && this.chains.up(by, target);              // they are in the air: quick, before they are down
        const T = hastened(by.boost, takes(mv, by, this.M.t), mv), w = wind ?? (by.quickT > 0 ? 0 : mv.spike ? Math.min(T.wind, CHAIN.spike.wind) : T.wind);
        if (mv.spike) target.tossed.caught = this.M.t + w + 0.1;
        if (by.quickT > 0) { by.quickT = 0; this.arena.onEdge?.(by, 'answer'); }
        if (by.counterT > 0 && mv.dmg) { by.counterT = 0; mv.dmg *= MASTERY.block.worth; mv.power = (mv.power || 1) * MASTERY.block.worth; this.arena.onEdge?.(by, 'block'); }
        breathe(by, T.breath); by.last = made(mv, by, this.M.t); by.restT = 0;
        if (mv.kind !== 'rush' || !dir) by.face(to);
        if (w > 0.05) by.posing = { t: w, el: mv.el, mode: `${wayOf(mv).join('.')}.wind${mv.way < 0 ? '.l' : ''}` };
        this._answer(by, mv);
        mv.from = this.story.source(by, mv, src, to.clone());
        by.casting = { mv, target, dir, t: w, of: Math.max(0.01, w), rest: T.rest };
        if (w <= 0) this._release(by);
    }
    // What leaning a sideways stroke does, whatever kind of move it is: rising, it goes over and throws them up; falling, it comes in low, at their feet.
    _swing(mv, swing) {
        const l = mv.lean || 0;
        if (!l || !leans(mv, 'side') || wayOf(mv)[0] !== 'side') return mv;
        if (l > 0) mv.up = Math.max(mv.up || 0, SWING.rise.up * l / Math.sqrt(mv.n || 1)); else { mv.low = -l; mv.trip = SWING.low.slow * -l; }
        return mv;
    }
    _strike(by, mv, target) { this.subs.strike(by, mv, target); }
    // It goes.
    _release(by) {
        const { mv, dir, rest } = by.casting;
        let target = by.casting.target;
        by.casting = null; by.restT = rest;
        if (!by.alive) return;
        // Something is coming down on them, and this can reach it: that first.
        if (['bolt', 'lash', 'cone'].includes(mv.kind)) { const t = this.above.target(by, mv.kind === 'bolt' ? mv.speed : 60); if (t) { target = t; mv.meets = true; } }
        const to = target.at(_a).sub(by.at(_b)).setY(0);
        if (to.lengthSq() < 0.04) to.set(Math.sin(by.facing), 0, Math.cos(by.facing));
        to.normalize();
        if (mv.kind !== 'rush' || !dir) by.face(to);
        by.act(['pillar', 'wall', 'burst', 'wave', 'zone', 'rain'].includes(mv.kind) || !!mv.sky);
        by.pose(mv);
        if (['rush', 'leap'].includes(mv.kind)) this.states.tearOut(by);
        const dirTo = to.clone();
        if (this.chains.go(by, mv, target)) return;
        if (this._through(by, mv, target, dirTo)) return;
        this['_' + mv.kind](by, mv, target, dirTo, dir);
        // Every so many moves, one goes again by itself (data/boosts.js echo).
        if (by.boost?.echo && BOOST.echo.includes(mv.kind) && (by.echoes = (by.echoes || 0) + 1) % by.boost.echo === 0) this.after(BOOST.after, () => { if (by.alive && !by.held && target.alive) this['_' + mv.kind](by, { ...mv, bend: null, chain: null, tag: null, once: mv.once && new Set() }, target, target.at(new THREE.Vector3()).sub(by.at(_b)).setY(0).normalize(), null); });
    }
    /** Struck before it was made: it falls apart in the hand. */
    lose(by) {
        const c = by.casting;
        if (!c) return;
        by.casting = null; by.posing = null; by.restT = TEMPO.light.rest; by.charge = null;
        const p = by.hand(new THREE.Vector3());
        for (let i = 0; i < 7; i++) this.puff(c.mv.el, p, _b.set(rnd(2), rnd(1), rnd(2)), 0.8);
        this.tell(c.mv, 'clash', 'lost: struck while making it');
        this.arena.onLost?.(by, c.mv);
    }
    /** Made just as an enemy's shot arrives, a move of the same element takes hold of it; air turns whatever is light. */
    _answer(by, mv) {
        if (by.net) return null;                                 // their phone says what they turned (Versus.js)
        const c = by.at(new THREE.Vector3());
        for (const s of this.shots) {
            if (s.dead || s.t < 0 || !this.enemy(s.by, by)) continue;
            const el = s.look === 'ice' ? 'water' : s.mv.el, heavy = s.look === 'earth' && s.r >= CLASH.heavy;
            if (el !== mv.el && mv.el !== 'air') continue;
            _w.copy(c).sub(s.p);
            const L = _w.length(), t = _w.dot(s.v) / s.v.lengthSq();
            if (L > ANSWER.reach || t < 0 || t > ANSWER.secs || _w.addScaledVector(s.v, -t).length() > 1.7) continue;
            const how = mv.el === 'fire' ? 'taken in' : mv.el === 'air' ? (heavy ? 'pushed aside' : 'blown back') : mv.el === 'water' ? 'led round and sent back' : 'caught and thrown back';
            this.tell(mv, 'clash', how); this.tell(s.mv, 'clash', how);
            if (mv.el === 'fire') {                                  // breathed in: the move that did it is the stronger for it
                for (let i = 0; i < 9; i++) this.M.lick(s.p, by.hand(_a).clone().sub(s.p).multiplyScalar(4 + i * 0.4), 0.45, 0.3, 1.2);
                this.shots.splice(this.shots.indexOf(s), 1);
                for (const k of ['dmg', 'dps']) if (mv[k]) mv[k] *= ANSWER.taken;
                this._grow(by, 'fire', s.mv.dmg);
            } else if (heavy && mv.el === 'air') { s.v.applyAxisAngle(Y, Math.random() < 0.5 ? CLASH.aside : -CLASH.aside); s.hit.add(by); this.M.gust(s.p, 2, 6, _a.copy(s.v).normalize()); }
            else {
                if (mv.el === 'water') { const a = s.p.clone(), q = c.clone(); this.M.tube(Symbol('round'), 0.3, (u, k, out) => { const b = Math.atan2(a.x - q.x, a.z - q.z) + (u * 0.7 + k * 0.6) * 6.283; return out.set(q.x + Math.sin(b) * 0.95, q.y - 0.1 + Math.sin(b * 2) * 0.12, q.z + Math.cos(b) * 0.95); }, u => 0.13 * Math.sin(Math.min(1, u + 0.05) * Math.PI) + 0.01); }
                s.mv.dmg *= ANSWER.back; this._turn(s, by);
            }
            this.arena.onAnswer?.(by, how, el);
            return s;
        }
        return null;
    }
    // Your own wall standing between you and them, and now another element: one move out of two (THROUGH).
    _through(by, mv, target, to) {
        if (['guard', 'heal', 'leap', 'wall', 'rush'].includes(mv.kind) || mv.hide || mv.dive || mv.meets || mv.sub) return false;
        const p = by.body.position, w = this.walls.find(w => { const dx = w.x - p.x, dz = w.z - p.z, s = dx * to.x + dz * to.z; return w.by === by && !w.line && !w.mv.mirror && w.t > THROUGH.needs && w.t < w.mv.secs && s > 0.3 && s < THROUGH.reach && Math.abs(dx * to.z - dz * to.x) < w.mv.wide / 2 + 0.5; }), T = w && THROUGH[`${w.mv.el}+${mv.el}`];
        if (!T) return false;
        const q = mv.power || 1, tale = mv.tale, n = { ...T, dmg: T.dmg * q, el: w.mv.el, tag: mv.tag, chain: mv.chain, tale, power: q };
        this.arena.onCombo?.(T.name, by, target, [w.mv.el, mv.el]);
        this.tell(mv, 'clash', T.name);
        const at = new THREE.Vector3(w.x, w.y + 1, w.z), drop = () => { w.gone = true; w.t = w.mv.secs; };
        if (w.mv.el === 'earth' && (mv.el === 'water' || mv.el === 'fire')) {
            if (mv.el === 'water') {
                // The water goes across it like a blade; then on, low, under the half it has thrown.
                const s = new THREE.Vector3(to.z, 0, -to.x), W = w.mv.wide * 0.7;
                this.M.tube(Symbol('blade'), 0.4, (u, k, out) => out.set(w.x, w.y + w.H * 0.5, w.z).addScaledVector(s, (u - 0.5) * 2 * W * Math.min(1, k * 4)).addScaledVector(to, -0.35 + Math.cos((u - 0.5) * 2.6) * 0.9 * Math.min(1, k * 3)), u => 0.17 * Math.sin(u * Math.PI) + 0.02);
                this.M.crown(at, 1.6, 0.8, 0.4);
                this.after(0.12, () => this._wave(by, { kind: 'wave', el: 'water', name: T.name, speed: 13, len: 12, wide: 1.8, dmg: 7 * q, push: 6, tale, tag: mv.tag, chain: null }, target, to));
            } else { for (let i = 0; i < 16; i++) this.M.lick(at, _b.set(rnd(5), rnd(3) + 1, rnd(5)), 0.6, 0.4, 1.3); }
            this.cut(w, by, target, mv.el, { mv: n, hot: mv.el === 'fire' ? 1 : 0 });
        } else if (w.mv.el === 'earth' && mv.el === 'earth') {
            this._wave(by, { ...n, kind: 'wave', wide: w.mv.wide / 2, push: 12, up: 3.5, slab: w.H }, target, to);
            const v = this.waves[this.waves.length - 1]; v.x = w.x; v.z = w.z; drop();
        } else if (w.mv.el === 'earth') {
            const N = Math.round(T.n * Math.sqrt(q));
            for (let i = 0; i < N; i++) { const u = (i + 0.5) / N - 0.5, a = new THREE.Vector3(w.x + w.d.z * u * w.mv.wide, w.y + 0.5 + Math.random() * 1.4, w.z - w.d.x * u * w.mv.wide), v = this._aim(a, target, T.speed, by.lead ?? 1).sub(a).normalize().multiplyScalar(T.speed).applyAxisAngle(Y, rnd(T.spread)); this.shot({ by, mv: { ...n }, look: 'earth', p: a, v, g: 0, r: 0.2 + Math.random() * 0.12, life: 2 }); }
            this.M.gust(at, 3, 9, to, this.arena.fighters); this.M.shatter(at, 10, 0.4, 3, to); drop();
        } else if (mv.el === 'air') {
            this._wave(by, { ...n, kind: 'wave', wide: w.mv.wide / 2, push: 5 }, target, to);
            const v = this.waves[this.waves.length - 1]; v.x = w.x; v.z = w.z; this.M.gust(at, 3.5, 9, to, this.arena.fighters); drop();
        } else {
            for (let i = 0; i < 5; i++) this.after(i * 0.05, () => { this.g.fx.steam({ x: w.x + to.x * i * 1.6, y: w.y + 1, z: w.z + to.z * i * 1.6 }, 6); for (let j = 0; j < 9; j++) { const u = rnd(T.angle), s = 9 + Math.random() * 7; this.M.drift({ x: w.x + w.d.z * rnd(1.4), y: w.y + 0.3 + Math.random() * 1.4, z: w.z - w.d.x * rnd(1.4) }, _b.set(to.x * s + to.z * u * s, 0.6 + Math.random(), to.z * s - to.x * u * s), 1 + Math.random() * 0.7, 0.8 + Math.random() * 0.6, MIST, 0.95); } });
            lens(at.clone().addScaledVector(to, 3), 3, 0.03, { secs: 0.8 });
            for (const f of this.foes(by)) { _a.copy(f.at(_s)).sub(at); const s = _a.dot(to); if (s > -0.5 && s < T.len && _a.addScaledVector(to, -s).length() < s * Math.tan(T.angle) + 1.2) { this.hit(by, f, n.dmg, 'water', { tag: mv.tag, chain: mv.chain, dir: to, push: 4 }); if (!(f.heldT > 0)) { this.states.blind(f, T.daze, 'water'); } } }
            drop();
        }
        for (const [b, t] of [['travel', 'the wall itself goes'], ['impact', 'hits with what the wall was made of'], ['aftermath', 'what is left of the wall lies there']]) this.tell(mv, b, t);
        this.sound(w.mv.el === 'earth' ? 'crack' : 'whoosh', 1, w); this.g.juice.shake(0.35, w);
        return true;
    }
    /** A stone wall cut across: the top half flies, at `target` or along `dir`; the bottom half stands. Cut again, that goes too. */
    cut(w, by, target, el, { mv = null, dir = null, hot = 0 } = {}) {
        const T = THROUGH['earth+water'], q = by ? this.power(by, 'earth') : 1, half = w.H > 1.5, p = new THREE.Vector3(w.x, w.y + (half ? THROUGH.launch : 0.7), w.z);
        const to = target ? this._aim(p, target, T.speed, by.lead ?? 1).sub(p) : dir.clone().multiplyScalar(12), far = to.length(), v = to.normalize().multiplyScalar(T.speed);
        v.y += 9 * far / T.speed / 2;
        const m = { push: 11, up: 3, blast: 1.7, ...(mv || { name: 'Cut Wall', el: 'earth', dmg: T.dmg * q, kind: 'bolt', tale: null }) };
        this.shot({ by, mv: m, look: 'earth', slab: { w: w.mv.wide, h: half ? w.H / 2 : w.H, yaw: Math.atan2(w.d.x, w.d.z), seed: w.seed }, p, v, g: 9, r: 0.75, life: 2.5, hot, wall: w });
        this.M.shatter(p, 7, 0.3, 4, _b.copy(v).normalize()); this.story._dust(w, 10, 2.2);
        this.arena.onCut?.(by, w);
        if (half) {
            w.H /= 2; w.hp = Math.min(w.hp, w.full * 0.5); w.full *= 0.5;
            this.above.drop(w); w.bent = false;
            if (w.entry) { Physics.remove(w.entry); w.entry = this._block(w); }
        } else { w.gone = true; w.t = w.mv.secs; }
        this.sound('crack', 1, w);
    }
    _block(w) {
        const body = new CANNON.Body({ mass: 0, material: Physics.material('stone') });
        body.addShape(new CANNON.Box(new CANNON.Vec3(w.mv.wide / 2, w.H / 2, 0.27)));
        body.position.set(w.x, w.y + w.H / 2, w.z);
        body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.atan2(w.d.x, w.d.z));
        return Physics.add({ body, tier: TIER.STATIC, id: `TrainWall_${++this.casts}`, data: { slab: w } });
    }
    /** What a move of `el` is worth in `by`'s hands now. */
    power(by, el, src = null) { return by.net ? by.power || 1 : POWER.worth[this.arena.rank?.(by) ?? rankOf(by.grew || 0)] * (src ? POWER.near : 1); }

    // ---- shots ---------------------------------------------------------------------------------------

    _aim(from, target, speed, lead = 1) {
        const p = target.at(new THREE.Vector3()), v = target.body.velocity, t = from.distanceTo(p) / speed;
        p.x += v.x * t * lead; p.z += v.z * t * lead;
        if (target.height > 1) p.y += v.y * t * lead * 0.5;
        return p;
    }
    // A falling thing meets a roof with its underside. → how far along its way this frame, or -1
    _under(w, s, from) { const k = s.r + 0.2; return s.v.y < -6 ? this.above.through(w, _hi.copy(from).setY(from.y - k), _lo.copy(s.p).setY(s.p.y - k)) : -1; }
    // Somebody who can't see aims wide.
    _astray(by, p) { if (by.blindT > 0) { const k = STATE.blind.off; p.x += rnd(k); p.z += rnd(k); p.y += Math.random() * 0.8; } return p; }
    _bolt(by, mv, target) {
        // Several from one sideways stroke or circle leave the hand in the order it went.
        const n = mv.n || 1, look = lookOf(mv), hot = mv.sub === 'lava' ? 1 : 0, turn = ['side', 'circle'].includes(wayOf(mv)[0]) ? -(mv.way || 1) : 1;
        for (let i = 0; i < n; i++) this.after(mv.hangs ? 0 : (mv.every || 0) * i, () => {
            if (!by.alive) return;
            // Drawn from its source into the hand first (MATTER.gather s), then aimed and let go.
            const p = by.hand(new THREE.Vector3()), from = mv.behind ? this._behind(by, mv, target) : mv.el === 'fire' || mv.el === 'air' || !mv.from ? p.clone() : mv.from.clone();
            const loose = s => {
                if (!mv.hangs && !mv.behind) by.hand(s.p); s.was.copy(s.p);
                const bow = mv.bows && !mv.lean ? mv.bows * (n > 1 ? i * 2 / (n - 1) - 1 : mv.way || 1) : 0, l = bow || mv.lean || 0, sp = mv.speed / (1 + SWING.curve.slow * Math.abs(l)), at = this._aim(s.p, target, sp, by.lead ?? 1);
                if (mv.low) at.y += (Ground.height(at.x, at.z) + 0.55 - at.y) * mv.low;
                const d = this._astray(by, at).sub(s.p), far = d.length();
                s.v.copy(d.normalize().multiplyScalar(sp)).applyAxisAngle(Y, (mv.spread || 0) * turn * (i - (n - 1) / 2) * (by.hero || mv.seek ? 1 : 1.2));
                if (mv.arc) s.v.y += G * far / sp / 2;
                if (mv.skips) { const t = Math.min(MORE.first, far * 0.45) / sp, h = s.p.y - Ground.height(s.p.x, s.p.z); s.v.setY(0).setLength(sp).setY(Math.max(-5.5, MORE.g * t / 2 - h / t)); s.g = MORE.g; }      // down first, and up at them off the ground, however long a frame is
                if (mv.splits) s.split = far > MORE.whole ? far * MORE.split : 0;
                if (mv.returns) s.turn = Math.min(MORE.turn, (far + MORE.past) / sp);
                if (l && !mv.low && !mv.skips) this._thrown(s, mv, d, far, sp, bow);
                this.sound({ fire: 'whoosh', water: 'splash', earth: 'throw', air: 'gust' }[mv.el], 0.5, s.p);
                if (mv.el === 'air') this.M.gust(s.p, 2, 3, d, []);
            };
            this.shot({ by, to: target, mv: { ...mv }, look, hot, p: from.clone(), from, loose, v: new THREE.Vector3(0, 0, 1), g: mv.arc ? G : 0, r: mv.r, life: mv.returns ? 4 : 2.2, t: -MATTER.gather - (mv.behind ? TRICKS.up : mv.hangs ? mv.hangs + (mv.every || 0) * i : 0), at: mv.hangs ? i - (n - 1) / 2 : 0 });
        });
    }
    // On the far side of them, in the ground: it breaks out there, and has you to come to.
    _behind(by, mv, target) {
        const a = by.body.position, b = target.body.position, d = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = b.x + (b.x - a.x) / d * mv.behind, z = b.z + (b.z - a.z) / d * mv.behind, y = Ground.height(x, z);
        this.g.elementFx.plates.burst(x, z, 0.7); this.story._dust({ x, z }, 8, 1.8); this.M.shatter({ x, y: y + 0.2, z }, 6, 0.25, 3); this.sound('crack', 0.8, { x, z }); this.g.juice.ring({ x, y, z }, LIT.earth, 1.4, 0.4);
        return new THREE.Vector3(x, y - 0.3, z);
    }
    // Over the shoulders, in a row across the back: where one that hangs waits.
    _over(s, out) { const f = s.by.facing, a = s.at * 0.62; return s.by.at(out).add(_s.set(Math.cos(f) * a - Math.sin(f) * 0.25, 0.95 - Math.abs(s.at) * 0.16 + Math.sin(this.M.t * 3 + s.at) * 0.05, -Math.sin(f) * a - Math.cos(f) * 0.25)); }
    // Part of the way there, one becomes several: fanned out, and each finds its own way in.
    _split(s) {
        const { n, share } = s.mv.splits, sp = s.v.length() * 1.15;
        s.dead = 'split';
        for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2, v = s.v.clone().setLength(sp).applyAxisAngle(Y, u * MORE.fan); v.y += Math.abs(u) * 0.8; const q = this.shot({ by: s.by, to: s.to, mv: { ...s.mv, splits: null, dmg: s.mv.dmg * share, seek: 5, speed: sp }, look: s.look, p: s.p.clone(), v, g: 0, r: s.r * 0.6, life: 1.6 }); q.wall = s.wall; }
        this.tell(s.mv, 'travel', 'comes apart, and goes on as several');
        if (s.look === 'earth') this.M.shatter(s.p, 5, 0.2, 3, _b.copy(s.v).normalize()); else for (let i = 0; i < 8; i++) this.puff(s.mv.el, s.p, _b.set(rnd(3), rnd(3), rnd(3)), 1);
        this.sound(s.look === 'earth' ? 'crack' : 'whoosh', 0.6, s.p);
    }
    // Leaned as it was thrown, it bows out that way and breaks back in at the end; or, from a rising sideways stroke, up and over.
    _thrown(s, mv, d, far, sp, bow = 0) {
        const l = bow || mv.lean, C = !bow && wayOf(mv)[0] === 'side' ? SWING.over : SWING.curve, out = l * Math.min(C.most, C.by * far);
        s.curve = { base: s.v.clone(), A: C === SWING.over ? new THREE.Vector3(0, out, 0) : new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(out), T: far / sp, u: 0, sp, was: s.v.clone() };
        this.tell(mv, 'swing', C === SWING.over ? 'up and over' : 'round from the side');
    }
    // One frame of that. Anything else that has turned it since (the thumb, the wind, a wall) has it from there.
    _curving(s, dt) {
        const c = s.curve;
        if (s.steered || c.was.distanceTo(s.v) > 0.5) { s.curve = null; return; }
        const n = Math.min(1, c.u + dt / c.T);
        s.v.copy(c.base).addScaledVector(c.A, (curve(n) - curve(c.u)) / dt);
        c.base.y -= s.g * dt; c.was.copy(s.v); c.was.y -= s.g * dt; c.u = n;
        if (n >= 1) { s.v.copy(c.base).addScaledVector(c.A, curving(0.999) / c.T).setLength(c.sp); s.curve = null; }
    }
    shot(s) {
        if (this.shots.length >= CAP) this.shots.shift();
        this.shots.push(Object.assign(s, { t: s.t || 0, was: s.p.clone(), hit: new Set(), spin: Math.random() * 6 }));
        return s;
    }
    /** An enemy's shot that will reach `me` within the next moment, or null. */
    incoming(me) {
        const p = me.at(_a);
        for (const s of this.shots) {
            if (s.t < 0 || !this.enemy(s.by, me)) continue;
            _b.copy(p).sub(s.p);
            const v2 = s.v.lengthSq(), t = _b.dot(s.v) / v2;
            if (t > 0 && t < (s.v.y < -6 ? 1 : 0.7) && _b.addScaledVector(s.v, -t).length() < 1.6) return s;
        }
        return null;
    }
    /** The element of whatever will reach `me` in a moment, a shot, a wave or something falling: it is time to answer. Or null. */
    due(me) {
        const s = this.incoming(me) || this.above.over(me)?.shot;
        if (s) return s.look === 'ice' ? 'water' : s.mv.el;
        const p = me.body.position;
        // Somebody riding straight at you.
        for (const f of this.rides.list) {
            if (!this.enemy(f, me)) continue;
            const q = f.body.position, v = f.body.velocity, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, near = d - RIDES[f.ride.el].touch.r - me.radius, on = (v.x * dx + v.z * dz) / d;
            if (near > 0 && on > 4 && near < on * WARN.rider && Math.abs(v.x * dz - v.z * dx) / d < on * 0.5) return f.ride.el;
        }
        for (const w of this.waves) {
            if (!this.enemy(w.by, me)) continue;
            const dx = p.x - w.x, dz = p.z - w.z, on = dx * w.d.x + dz * w.d.z;
            if (on > 0 && on < Math.min(w.mv.speed * 0.6, w.mv.len - w.s) && Math.abs(dx * w.d.z - dz * w.d.x) < (w.mv.wide || 2) / 2 + 0.4) return w.mv.el;
        }
        return null;
    }
    _shots(dt) {
        const skip = (e, s) => !e || (s?.wall && e.data?.slab === s.wall) || e.tier === TIER.PLAYER || !!e.data?.creature || e.tier === TIER.DEBRIS;
        for (const s of this.shots.slice()) {
            if (s.mv.follow && s.v.y < -6 && !s.dead) { const q = s.mv.follow.body.position; s.v.x = (q.x - s.p.x) * 3; s.v.z = (q.z - s.p.z) * 3; }        // a lesson's rain finds you
            const held = s.t < 0;
            s.t += dt;
            if (held) {
                if (!s.by.alive) { this.shots.splice(this.shots.indexOf(s), 1); continue; }
                if (s.t < 0) { const k = 1 + s.t / MATTER.gather; if (s.mv.behind) { const u = Math.min(1, 1 + s.t / (MATTER.gather + TRICKS.up)); s.p.copy(s.from).setY(s.from.y + 1.5 * u * (2 - u)); s.v.copy(s.by.at(_b)).sub(s.p); } else if (s.mv.hangs) { const w = -s.t < MATTER.gather ? 1 : Math.min(1, (s.up = (s.up || 0) + dt) / 0.18); s.p.copy(s.from).lerp(this._over(s, _b), w); s.v.set(Math.sin(s.by.facing), 0, Math.cos(s.by.facing)); } else s.p.copy(s.from).lerp(s.by.hand(_b), k * (2 - k)); s.was.copy(s.p); this.story.shot(s, dt); continue; }
                s.loose(s);
            }
            if (s.back) { s.v.copy(s.by.at(_b)).sub(s.p); const d = s.v.length(), sp = s.mv.speed; if (d < Math.max(0.9, sp * dt * 1.5) || !s.by.alive) { this.shots.splice(this.shots.indexOf(s), 1); this.puff(s.mv.el, s.p, _b.set(0, 1, 0), 1); continue; } s.v.setLength(sp); } else if (s.grip) this.take.fly(s, dt); else Steer.shot(this, s, dt);
            // Far enough: it comes home, and whoever is in the way can have it twice.
            if (s.turn && !s.back && s.t > s.turn) { s.back = true; s.curve = null; s.hit.clear(); s.g = 0; this.tell(s.mv, 'steer', 'turns, and comes back'); }
            if (s.curve && dt > 0) this._curving(s, dt);
            const from = _from.copy(s.p), L = s.v.length() * dt;
            s.was.copy(s.p);
            s.v.y -= s.g * dt;
            s.p.addScaledVector(s.v, dt);
            this.story.shot(s, dt);
            if (s.split && s.t > 0 && (s.gone = (s.gone || 0) + L) > s.split) { this._split(s); this.shots.splice(this.shots.indexOf(s), 1); continue; }
            let gone = s.t > s.life;
            // Walls somebody put up, before the people behind them.
            const w = s.dead ? null : this.walls.find(w => w !== s.wall && w.t < w.mv.secs && (this._crosses(w, from, s.p) || this._under(w, s, from) >= 0)), top = w ? this._under(w, s, from) : -1;
            if (w && (w.mv.el !== 'earth' || this.enemy(s.by, w.by))) {
                const k = (w.x - from.x) * w.d.x + (w.z - from.z) * w.d.z, along = s.v.x * w.d.x + s.v.z * w.d.z;
                if (top >= 0) s.p.copy(from).addScaledVector(s.v, dt * top).setY(w.y + w.H + 0.3 + s.r);
                else if (along) s.p.copy(from).addScaledVector(s.v, Math.max(0, Math.min(dt, k / along)));      // where it met the wall, not a frame past it
                s.wall = w;
                const does = this.clashes.shotWall(s, w);
                if (this.enemy(s.by, w.by)) this.arena.onBlock?.(w.by, w.mv.name, s.mv, s.v.y < -6);
                if (does === 'turn') this._turn(s, w.by); else if (does === 'stop') { this._land(s, s.p, null, w); gone = true; }
            }
            if (s.dead) { this.story.impact(s.mv, s.look === 'ice' ? 'ice' : s.mv.el, s.p, s.r * 0.8, { d: _b.copy(s.v).normalize().clone() }); gone = true; }
            if (!gone) for (const f of this.foes(s.by)) {
                if (s.hit.has(f)) continue;
                if (f.rush?.mv.away && s.v.y > -6) { s.hit.add(f); continue; }               // under it, low along the ground
                const c = f.at(_b); if (s.mv.skips && f.height < SWING.low.tall) c.y = from.y;      // at their legs, whatever it is doing: only a jump clears it
                const u = L > 0 ? Math.max(0, Math.min(1, c.clone().sub(from).dot(s.v) / (s.v.length() * L))) : 0;
                const near = c.distanceTo(from.clone().addScaledVector(s.v, u * dt)), foot = Math.max(0.45, f.radius), g = f.guard || f.held?.kind === 'frozen' ? 0.4 : 0;      // a guard is round them, not on them
                if (near > foot + s.r + 0.1 + g) continue;
                if (f.guard?.turns) {
                    // Wind can't turn a boulder: it slows it.
                    this.arena.onBlock?.(f, f.guard.name, s.mv, s.v.y < -6);
                    if (s.look === 'earth' && s.r >= CLASH.heavy) { s.mv.dmg *= 0.6; f.guard.t = 0.05; } else { this._turn(s, f); break; }
                }
                if (f.rush && this.clashes.through(f, s)) { s.dead = true; break; }
                s.hit.add(f);
                if (f.guard) this.arena.onBlock?.(f, f.guard.name, s.mv, s.v.y < -6);
                this._land(s, g ? c.clone().addScaledVector(_a.copy(s.v).normalize(), -0.75) : c.clone(), f);
                if (!s.mv.pierce) { gone = true; break; }
            }
            if (!gone && L > 0) {
                let hit = Physics.rayFirst(from, { x: s.p.x, y: s.p.y, z: s.p.z }, e => skip(e, s));
                // The ground itself, met by the ray before the stone is under it: it skips off that as well.
                if (hit && s.mv.skips && hit.point.y < Ground.height(hit.point.x, hit.point.z) + 0.2) { s.p.x = hit.point.x; s.p.z = hit.point.z; s.p.y = hit.point.y - 0.01; hit = null; }
                if (hit) {
                    const at = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z), q = hit.entry?.data?.slab, stood = q && q.t < q.mv.secs && this.enemy(s.by, q.by) ? q : null;
                    this._touch(hit.entry, s.mv.el, s.mv.dmg || 6, s.by, s.v);
                    // A stone wall is thicker than the line down its middle: a frame that ends inside its face has met it all the same.
                    const does = stood && this.clashes.shotWall(s.p.copy(at) && s, stood); if (stood) this.arena.onBlock?.(stood.by, stood.mv.name, s.mv, s.v.y < -6);
                    if (does === 'turn') { s.wall = stood; this._turn(s, stood.by); if (s.dead) gone = true; } else { this._land(s, at, null, stood); gone = true; }
                } else if (s.p.y < Math.max(Ground.height(s.p.x, s.p.z), Ground.water(s.p.x, s.p.z)?.level ?? -99) + s.r * 0.4) {
                if (s.mv.skips && (s.n = (s.n || 0) + 1) <= s.mv.skips) { s.p.y = Math.max(Ground.height(s.p.x, s.p.z), Ground.water(s.p.x, s.p.z)?.level ?? -99) + s.r * 0.4 + 0.02; s.v.y = MORE.bounce; this.story._dust(s.p, 4, 1.4); this.sound('crack', 0.4, s.p); this.tell(s.mv, 'travel', 'skips along the ground'); }
                else { this._land(s, s.p, null); gone = true; }
            }
            }
            if (gone) this.shots.splice(this.shots.indexOf(s), 1);
        }
        // The two with an edge of their own: a blade of air, a spear of ice.
        for (const k in this.shotMesh) this.shotMesh[k].count = 0;
        for (const s of this.shots) {
            const m = this.shotMesh[s.look];
            if (!m) continue;
            const k = s.t < 0 && !s.mv.hangs ? Math.max(0.05, 1 + s.t / MATTER.gather) : 1;
            m.setMatrixAt(m.count++, _m.compose(s.p, _q.setFromUnitVectors(Z, _b.copy(s.v).normalize()), _s.setScalar(s.r * 1.1 * k)));
        }
        for (const k in this.shotMesh) { this.shotMesh[k].visible = this.shotMesh[k].count > 0; this.shotMesh[k].instanceMatrix.needsUpdate = true; }
    }
    // Sent back at whoever threw it.
    _turn(s, f) {
        if (f.net && !f.told) { s.dead = true; return; }         // theirs to say: it is gone here, and comes back when they do
        const v = s.v.length(), back = s.by;
        s.by = f; s.t = 0; s.g = 0; s.hit.clear(); s.seen = null; s.to = back; s.back = s.turn = s.split = s.curve = null; s.homeT = 0; s.mv = { ...s.mv, bend: null, seek: 0 };
        s.v.copy(back.at(_b)).sub(s.p).setLength(v * 1.1);
        this.M.gust(s.p, 2, 6, _b.copy(s.v).normalize(), [f]);
        lens(s.p, 1.4, 0.05, { secs: 0.3, ring: true });
        this.sound('gust', 1, s.p);
        this.arena.onTurn?.(f, s);
    }
    // `met`: the wall it was stopped by. That has had the blow already, and keeps its blast off whoever is behind, even as it falls.
    _land(s, p, f, met = null) {
        const mv = s.mv, dir = _b.copy(s.v).setY(0).normalize().clone(), el = s.look === 'ice' ? 'ice' : mv.el;
        if (f) this.hit(s.by, f, mv.dmg, mv.el, { ...mv, dir });
        const r = mv.blast || s.blast;
        if (r) for (const q of this.foes(s.by)) if (q !== f && q.at(_a).distanceTo(p) < r + 0.4 && !this._shielded(q, p, q.at(_s)) && !(met?.by.side === q.side && this._crosses(met, p, q.at(_s)))) this.hit(s.by, q, mv.dmg * (s.blast ? 1 : 0.7), mv.el, { ...mv, dir });
        this.splash(el, p, r || 0.6 + s.r, f ? 0.7 : 0.45, mv, { d: dir, on: f, hot: s.hot || 0 });
        if (r) this._area(s.by, mv, q => Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < 2.5, p, null, null, met);
        const R = Math.max(r || 0, 0.5 + s.r);
        for (const z of this.zones) if (Math.hypot(z.x - p.x, z.z - p.z) < z.mv.r + R * 0.5 && p.y - z.y < 1.6) this.clashes.zone(mv, z);
        if (p.y - Ground.height(p.x, p.z) < 1.6) for (const q of this.M.pools) if (!q.turn && q.t > 0.1 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + R * 0.4) this.clashes.pool(el, q);
        if (mv.big && mv.el === 'earth') this.look.crown('earth', p.x, p.z, r * 0.55, 8, 1.1);
        if (mv.big) this.g.juice.shake(0.5, p);
        if (mv.spill) this.subs.spill(s.by, mv, p);
    }

    // ---- a line, at once ------------------------------------------------------------------------------

    _lash(by, mv, target) {
        const a = by.hand(new THREE.Vector3()), b = target.at(new THREE.Vector3()), over = Math.max(0, mv.lean || 0); if (mv.low) b.y += (Ground.height(b.x, b.z) + 0.4 - b.y) * mv.low;
        const d = b.clone().sub(a), L = d.length();
        d.normalize();
        if (by.blindT > 0) d.add(_s.set(rnd(0.3), rnd(0.1), rnd(0.3))).normalize();
        // A rising one goes up first, and comes down on them: over what stands between.
        const high = over > 0.45 ? a.clone().lerp(b, 0.7).add(_s.set(0, 0.6 + 2.6 * over, 0)) : null, clear = high && L <= mv.reach && this._reach(by, a, _w.copy(high).sub(a).normalize().clone(), high.distanceTo(a), mv.el).distanceTo(high) < 0.1;
        const end = clear ? this._reach(by, high, _w.copy(b).sub(high).normalize().clone(), b.distanceTo(high), mv.el) : this._reach(by, a, d, Math.min(L, mv.reach), mv.el), D = end.clone().sub(a), side = new THREE.Vector3().crossVectors(D, Y).normalize(), s = mv.way || 1, k0 = Math.sqrt(mv.power || 1), H = new THREE.Vector3(), S = new THREE.Vector3();
        // Water runs from the pond it was drawn from, or the gourd, through the hand: one rope, never out of the body.
        const pond = this.story.near(by, 'water')?.p, pour = mv.el === 'water' && (pond || by.flask(S)) ? FLASK.pour : 0;
        // Thrown out in a curl from the hand, cracked straight, let fall.
        const at = (u, k, out) => {
            if (u < pour) { const q = u / pour; by.hand(H); if (pond) S.copy(pond); else by.flask(S); return out.copy(S).lerp(H, q).addScaledVector(side, s * Math.sin(q * Math.PI) * 0.16).addScaledVector(Y, -Math.sin(q * Math.PI) * 0.1); }
            u = (u - pour) / (1 - pour);
            const v = u * Math.min(1, k * 3.4 + 0.15), curl = Math.max(0, 1 - k * 2.6) * 1.9 + 0.12;
            by.hand(H);
            return out.copy(H).addScaledVector(D, v).addScaledVector(side, s * Math.sin(u * 5 - k * 14) * curl * u).addScaledVector(Y, Math.sin(u * Math.PI) * curl * 0.7 + over * 3 * curve(u) - Math.max(0, k - 0.45) ** 2 * u * 4.5);
        };
        if (mv.el === 'water') this.M.tube(Symbol('whip'), 0.5, at, u => 0.15 * k0 * (1.15 - u * 0.75) + (u > 0.93 ? 0.05 : 0));
        else this.ropes.push({ t: 0, secs: 0.46, at, w: 0.6 * k0 });
        this.tell(mv, 'travel', mv.el === 'water' ? 'a rope of water, thrown out in a curl' : 'a rope of fire, thrown out in a curl');
        for (let i = 0; i < 12; i++) this.after(0.05 + i * 0.012, () => this.puff(mv.el, at(Math.random(), 0.25, new THREE.Vector3()), _b.set(rnd(1.5), rnd(1.5), rnd(1.5)), 0.7));
        this.sound(mv.el === 'water' ? 'splash' : 'whoosh', 0.9, a);
        this.clashes.line(by, mv, a, end);
        const on = !target.falling && L <= mv.reach + 0.5 && end.distanceTo(b) < 0.8 && !(mv.low > 0.5 && target.height > SWING.low.tall);
        if (on) this.hit(by, target, mv.dmg, mv.el, { ...mv, push: mv.push || 4 * Math.max(0, mv.w || 0), dir: d.setY(0).normalize().addScaledVector(side, mv.push < 0 ? 0 : s * 0.8).normalize() });
        this.splash(mv.el, end, 0.7, 0.6, mv, { on: on ? target : null });
        if (mv.bend) this.after(0.16, () => by.alive && mv.bend.on && this._flail(by, mv, target));
    }
    /** How far a line from `a` along `d` gets: stopped by walls, slabs and the ground. Fire doesn't stop water. */
    _reach(by, a, d, L, el = null) {
        const end = a.clone().addScaledVector(d, L);
        // A loose stone the size of a fist on its way is swept along with it: it stops nothing.
        const hit = Physics.rayFirst(a, end, e => !e || e.tier === TIER.PLAYER || !!e.data?.creature || e.tier === TIER.DEBRIS || (e.tier === TIER.INTERACTIVE && e.body.mass > 0 && e.body.mass < PEBBLE));
        if (hit) end.set(hit.point.x, hit.point.y, hit.point.z);
        const w = this.walls.find(w => w.t < w.mv.secs && this.enemy(by, w.by) && !(w.mv.el === 'fire' && el === 'water') && this._crosses(w, a, end));
        if (w) end.lerp(a, 1 - Math.min(1, Math.hypot(w.x - a.x, w.z - a.z) / Math.max(0.1, a.distanceTo(end))));
        return end;
    }
    // ---- going there ------------------------------------------------------------------------------------

    _rush(by, mv, target, to, dir) {
        if (mv.skates && !mv.shards?.gone) { mv.shards = { ...mv.shards, gone: true }; this.subs.skate(by, mv, target, to); return; }
        const d = dir ? dir.clone() : to.clone();
        if (mv.away && !dir) d.negate();
        if (mv.hop) by.body.velocity.y = mv.hop;
        // Ending behind them: a line past their shoulder, not through them.
        if (mv.past && !dir) { const p = target.body.position, q = by.body.position; const w = wayOf(mv)[0] === 'circle' ? -(mv.way || 1) : 1; d.set(p.x - q.x + to.z * 1.2 * w, 0, p.z - q.z - to.x * 1.2 * w).normalize(); }
        // Swept sideways, it swings out that way and hooks in; round, it goes round them; leaned, it comes from there.
        const [m, st] = wayOf(mv), R = SWING.rush, hook = dir || mv.away ? 0 : (m === 'side' && st === 'toward' ? (mv.way || 1) * R.side : 0) + (m === 'up' || m === 'down' ? (mv.lean || 0) * R.lean : 0), near = Math.hypot(target.body.position.x - by.body.position.x, target.body.position.z - by.body.position.z), out = hook * Math.min(1, Math.max(0, (near - 1.6) / 4));
        if (out) d.applyAxisAngle(Y, -out);
        by.rush = { out, mv: out ? { ...mv, secs: mv.secs * (1 + 0.35 * Math.abs(out)) } : mv, t: 0, d, target, free: !!dir || !!mv.away, hit: new Set(), way: [by.at(new THREE.Vector3())], n: 0, met: new Set() };
        if (mv.burrows) this.tricks.down(by);
        // Low and away, and a stone comes down where they stood.
        if (mv.leaves) { const q = by.body.position.clone(), spot = { alive: true, height: 0, radius: 0.4, body: { position: q, velocity: { x: 0, y: 0, z: 0 } }, at: (o = new THREE.Vector3()) => o.copy(q) }; this._rain(by, { ...mv.leaves, kind: 'rain', el: mv.el, name: mv.name, n: 1, over: 0, dmg: mv.leaves.dmg * (mv.power || 1), tag: mv.tag, chain: mv.chain, tale: null, power: mv.power }, spot); }
        this.sound({ fire: 'whoosh', water: 'wave', earth: 'slam', air: 'gust' }[mv.el], 0.6, by.body.position);
        if (by.hero) this.g.cam.kick(5); else by.eye?.kick(5);
    }
    _rushing(by, dt) {
        const r = by.rush, b = by.body, mv = r.mv;
        r.t += dt;
        Steer.rush(by, r, dt);
        if (mv.burrows && this.tricks.burrow(by, r, dt)) { this.tricks.out(by, mv); return; }
        // It follows whoever it is for, until it has met them.
        if (!r.free && !r.led && r.target.alive && !r.hit.has(r.target)) { const q = r.target.body.position; _a.set(q.x - b.position.x, 0, q.z - b.position.z); if (_a.lengthSq() > 0.6) r.d.lerp(_a.normalize(), 1 - Math.exp(-(r.out && r.t < mv.secs * SWING.rush.k ? 3 : mv.past ? 7 : r.out ? 16 : 10) * dt)).normalize(); }
        const dy = r.target.body.position.y - b.position.y;
        const sp = mv.speed * (by.slowT > 0 ? 0.6 : 1);
        b.velocity.x = r.d.x * sp; b.velocity.z = r.d.z * sp;
        if (!r.free && dy > 1.2) b.velocity.y = Math.min(11, dy * 4); else if (b.velocity.y < 0 && !mv.hop) b.velocity.y *= 0.5;
        const p = b.position;
        if (mv.burrows) return;
        this._riding(by, r, dt);
        const ahead = _s.copy(p).addScaledVector(r.d, 1);
        for (const w of this.walls) if (!r.met.has(w) && w.t < w.mv.secs && this.enemy(by, w.by) && this._crosses(w, p, ahead)) {
            r.met.add(w);
            if (this.clashes.rushWall(by, w)) { by.rush = null; by.shove = { x: -r.d.x * 4, z: -r.d.z * 4, t: 0.15 }; this.splash(mv.el, by.at(new THREE.Vector3()), 0.9, 0.8, mv); return; }
        }
        for (const f of this.foes(by)) {
            if (r.hit.has(f) || f.at(_a).distanceTo(by.at(_b)) > mv.hit + f.radius * 0.6) continue;
            if (f.rush) { this.clashes.charge(by, f); return; }          // coming the other way: they meet, whichever was looked at first
            r.hit.add(f);
            this.hit(by, f, mv.dmg, mv.el, { push: 4, ...mv, dir: r.d });
            this.splash(mv.el, f.at(new THREE.Vector3()), 1.1, 0.8, mv, { d: r.d, on: f });
            if (mv.rise) b.velocity.y = mv.rise;
            if (!mv.past) { b.velocity.x *= 0.2; b.velocity.z *= 0.2; by.rush = null; return; }
        }
        if (r.t > mv.secs) { this.tell(mv, 'impact', mv.away ? 'low, under it, and clear' : 'spent on the way'); by.rush = null; b.velocity.x *= 0.4; b.velocity.z *= 0.4; }
    }
    // What carries somebody rushing: under them, behind them, and on the ground after.
    _riding(by, r, dt) {
        const mv = r.mv, p = by.body.position, y = p.y - by.radius, M = this.M, q = Math.sqrt(mv.power || 1), way = r.way, last = way[way.length - 1], flat = p.y - Ground.height(p.x, p.z) < 1.4;
        if (last.distanceTo(p) > 0.4) { way.push(new THREE.Vector3(p.x, p.y, p.z)); if (way.length > 12) way.shift(); }
        const step = (r.n += mv.speed * dt) > 1.1; if (step) r.n = 0;
        this.tell(mv, 'travel', { fire: 'flame streams off their heels', water: 'a wave carries them', earth: 'a slab tears along under them', air: 'the wind at their back' }[mv.el]);
        if (mv.el === 'fire') {
            for (const s of [-1, 1]) M.fire(_a.set(p.x + r.d.z * 0.16 * s, y + 0.2, p.z - r.d.x * 0.16 * s), _b.set(-r.d.x * 1.7, 0.45, -r.d.z * 1.7), 0.75 * q, 1.2, 1, s * 0.3 + 0.4);
            M.fire(_a.set(p.x, p.y + 0.3, p.z), _b.set(-r.d.x * 2.2, 0.3, -r.d.z * 2.2), 1.1 * q, 0.9, 0.75, 0.1);
            if (step && flat) M.burn(p.x - r.d.x * 0.5, p.z - r.d.z * 0.5, 0.34, 1.6);
            Lights.hold(r, p, 0xff7a34, 24, 9);
        } else if (mv.el === 'water') {
            if (mv.skates) M.puffs.add(3, _a.set(p.x - r.d.x * 0.3, y + 0.15, p.z - r.d.z * 0.3), _b.set(-r.d.x * 3, 1.2, -r.d.z * 3), 0.24, 0.35);
            else M.tube(r, 1e9, (u, k, out) => { const f = u * (way.length - 1), i = Math.min(way.length - 1, f | 0), n = way[Math.min(way.length - 1, i + 1)]; return out.copy(way[i]).lerp(n, f - i).setY(out.y - 0.32 + Math.sin(u * 8 + this.M.t * 12) * 0.08); }, u => 0.1 + 0.34 * u * q);
            if (!mv.skates) M.orb(_a.set(p.x + r.d.x * 0.25, y + 0.32, p.z + r.d.z * 0.25), 0.5 * q, _b.copy(r.d).multiplyScalar(18), 0.9, 0.6);
            if (step && flat) { M.pool(p.x - r.d.x * 0.6, p.z - r.d.z * 0.6, mv.skates ? 0.8 : 0.55, { secs: 5, kind: mv.skates ? 'ice' : 'water' }); if (mv.skates) for (const s of [-1, 1]) this.look.spike('ice', p.x + r.d.z * 0.7 * s, p.z - r.d.x * 0.7 * s, 0.75, { dx: r.d.z * s * 0.6, dz: -r.d.x * s * 0.6, hold: 0.7 }); M.crown({ x: p.x, y, z: p.z }, 0.7, 0.5, 0.35); }
            for (let i = 0; i < 40 * dt; i++) this.puff(mv.skates ? 'ice' : 'water', { x: p.x + rnd(0.5), y: y + 0.3, z: p.z + rnd(0.5) }, _b.set(-r.d.x * 2, 2, -r.d.z * 2), 0.9);
        } else if (mv.el === 'earth') {
            const yaw = Math.atan2(r.d.x, r.d.z);
            for (const [f, s, k] of [[0.35, 0, 0.42], [-0.25, 0.26, 0.34], [-0.3, -0.26, 0.32]]) M.stone(_a.set(p.x + r.d.x * f + r.d.z * s, y + 0.02 + Math.sin(this.M.t * 40 + f * 9) * 0.03, p.z + r.d.z * f - r.d.x * s), _q.setFromAxisAngle(Y, yaw + s * 2), k * q);
            if (step && flat) { this.g.elementFx.plates.burst(p.x, p.z, 0.4); this.story.stain({ x: p.x, y, z: p.z }, 'crack', 1); for (const s of [-1, 1]) M.chunk({ x: p.x + r.d.z * 0.4 * s, y: y + 0.1, z: p.z - r.d.x * 0.4 * s }, _b.set(r.d.z * 2.5 * s - r.d.x, 3 + Math.random() * 2, -r.d.x * 2.5 * s - r.d.z), 0.07 + Math.random() * 0.1); }
            if (Math.random() < dt * 40) this.puff('earth', { x: p.x + rnd(0.4), y: y + 0.1, z: p.z + rnd(0.4) }, _b.set(-r.d.x * 3, 1, -r.d.z * 3), 1.1);
        } else {
            if (step) M.gust({ x: p.x, y, z: p.z }, 1.8 * q, 5, r.d, this.arena.fighters.filter(f => f !== by));
            lens(_a.set(p.x - r.d.x * 0.7, p.y + 0.3, p.z - r.d.z * 0.7), 1.2, 0.03);
            for (let i = 0; i < 8; i++) { const a = i * 2.4 + this.M.t * 9; M.veil(_a.set(p.x + r.d.z * Math.cos(a) * 0.5, p.y + Math.sin(a) * 0.7, p.z - r.d.x * Math.cos(a) * 0.5), _b.set(-r.d.x * 2, 0, -r.d.z * 2), 0.3, 0.8, AIR, i * 0.3); if (flat && i < 4) M.veil(_a.set(p.x - r.d.x * (0.4 + i * 0.5), y + 0.2, p.z - r.d.z * (0.4 + i * 0.5)), _b.set(-r.d.x, 0.1, -r.d.z), 0.6 + i * 0.2, 0.9 - i * 0.2, DUST, i * 0.41); }
        }
        if (step) this.tell(mv, 'aftermath', { fire: 'little fires where they ran', water: 'a wet trail', earth: 'a torn furrow, stones thrown aside', air: 'dust and loose things blown along' }[mv.el]);
    }
    _leap(by, mv, target, to) {
        by.body.velocity.y = mv.up; by.bend = mv.bend; by.bendT = 1.2; by.bendTo = target;
        // A leap at them is as long as they are far; one that stands on what lifts it goes straight up.
        const go = mv.then?.dive ? Math.max(3, Math.min(mv.go, (Math.hypot(target.body.position.x - by.body.position.x, target.body.position.z - by.body.position.z) - 0.8) / 0.4)) : mv.go;
        const aside = (mv.lean || 0) * SWING.leap;
        if (go || aside) by.shove = { x: to.x * go - to.z * aside, z: to.z * go + to.x * aside, t: 0.32 };
        if (mv.hang) by.hangT = mv.hang + 0.5;
        if (mv.hides) { const p = by.body.position; this.zone(by, { ...mv, kind: 'zone', hide: true, ...MORE.veil }, p.x, p.z); by.hiddenT = Math.max(by.hiddenT, mv.hides); }
        if (mv.under) this._burst(by, { ...mv.under, el: mv.el, tag: mv.tag, chain: mv.chain, tale: mv.tale, name: mv.name, power: mv.power });
        if (mv.stone) this._step(by, mv);
        if (mv.spout) this.story.column('water', by.body.position.x, Ground.height(by.body.position.x, by.body.position.z), by.body.position.z, 0.9, by.height + 3.4, 1);
        const p = by.body.position;
        this.splash(mv.el, { x: p.x, y: p.y - by.radius + 0.15, z: p.z }, 0.8, 0.4, mv);          // it throws them up off the ground
        this.tell(mv, 'travel', 'carried up on it');
        if (mv.then?.dive) by.posing = { t: 0.7, el: mv.el, stance: 'slam' };
        if (!mv.then) { this.tell(mv, 'impact', 'up, and clear'); this.tell(mv, 'aftermath', mv.stone ? 'the rock stands there a while' : 'they come down again'); }
        this.sound('vault', 0.8, p);
        if (mv.then) { const next = { ...mv.then, el: mv.el, tag: mv.tag, chain: mv.chain, tale: mv.tale, name: mv.name, from: null }; this.after(next.dive ? 0.34 : 0.05, () => by.alive && this['_' + next.kind](by, next, target, to)); }
    }
    _heal(by, mv) {
        by.heal(mv.hp);
        const p = by.body.position, y = p.y - by.radius, A = mv.from || p;
        // Two ropes of it climb round them from the ground, and what's left runs down into a pool.
        for (const s of [0, Math.PI]) this.M.tube(Symbol('heal'), 1.05, (u, k, out) => { const v = Math.max(0, Math.min(1, k * 1.7 - 0.6 + u * 0.6)), a = s + v * 9, q = by.body.position; return v < 0.02 ? out.set(A.x, A.y + 0.05, A.z) : out.set(q.x + Math.cos(a) * 0.62, y + v * 2, q.z + Math.sin(a) * 0.62); }, u => 0.09 * Math.sin(Math.min(1, u + 0.1) * Math.PI) + 0.015);
        this.tell(mv, 'travel', 'two ropes of water climb round them');
        this.after(0.5, () => { const q = by.at(new THREE.Vector3()); for (let i = 0; i < 20; i++) this.P.drop?.spawn({ x: q.x + rnd(0.5), y: q.y + 0.6 + rnd(0.3), z: q.z + rnd(0.5), vx: rnd(0.6), vy: 0.5, vz: rnd(0.6), max: 0.8, s0: 0.12, s1: 0.05 }); this.M.pool(q.x, q.z, 0.9); by.wetT = 5; if (by.burn) { by.burn = null; this.story.steam(q, 3); } Lights.flash(q, 0x9adcf0, 18, 6, 0.5); this.tell(mv, 'impact', 'sinks in, and mends'); this.tell(mv, 'aftermath', 'runs off into a pool'); });
        this.sound('chime', 1, p);
    }

    // ---- round about, ahead, along the ground, up and down --------------------------------------------------

    _burst(by, mv) {
        if (mv.dive && by.height > 0.5) { by.posing = { t: 1, el: mv.el, stance: 'slam' }; this.dives.push({ by, mv, t: 0, y: by.body.position.y }); return; }
        const p = by.body.position, y = p.y - by.radius, at = new THREE.Vector3(p.x, y, p.z), roof = mv.fell ? this.above.lid(by) : null;
        // Come down on a roof of stone: the roof has it.
        if (roof) { const k = this.clashes._of(mv); this.clashes.wear(roof, k, new THREE.Vector3(p.x, y, p.z)); this.arena.onBlock?.(roof.by, roof.mv.name, mv, true); }
        for (const f of this.foes(by)) {
            const q = f.body.position, d = Math.hypot(q.x - p.x, q.z - p.z);
            // A wall between keeps it off, unless it comes through the ground.
            if (d < mv.r + f.radius && Math.abs(q.y - p.y) < (mv.tall || 3) && ((mv.el === 'earth' && !roof) || !this._shielded(f, by.at(_a), f.at(_s)))) this.hit(by, f, mv.dmg * (1 - 0.35 * d / mv.r), mv.el, { ...mv, dir: _b.set(q.x - p.x, 0, q.z - p.z).normalize().clone() });
        }
        this._area(by, mv, q => Math.hypot(q.x - p.x, q.z - p.z) < mv.r && Math.abs(q.y - p.y) < 2.5, at);
        if (mv.fell || by.posing?.stance === 'slam') by.pose({ id: `${mv.el}.down.air`, kind: 'burst', el: mv.el });
        if (mv.flat) this._press(by, mv, at);
        if (mv.moat) this.subs.moat(by, mv, at);
        this.story.burst(mv, mv.freeze ? 'ice' : mv.el, at, mv.r);
        if (draws(mv)) { if (by.net) by.drew = new Set(); const t = this.foes(by).sort((a, b) => a.body.position.distanceTo(p) - b.body.position.distanceTo(p))[0]; if (t) this.drawn.begin(by, mv, t); }
        // Drawn in, not thrown out: everything on the ground runs to the middle.
        if (mv.push < 0) for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, d = mv.r * (0.45 + Math.random() * 0.6), v = d / 0.42; this.P.dust?.spawn({ x: p.x + Math.cos(a) * d, y: y + 0.15 + Math.random() * 1.1, z: p.z + Math.sin(a) * d, vx: -Math.cos(a) * v - Math.sin(a) * 2, vy: 0.3, vz: -Math.sin(a) * v + Math.cos(a) * 2, max: 0.42, s0: 0.5, s1: 0.15 }); }
        if (mv.freeze) { this.look.crown('ice', p.x, p.z, mv.r * 0.45, 9, 1); this.look.crown('ice', p.x, p.z, mv.r * 0.85, 15, 1.5, { wait: 0.08 }); }
        if (mv.el === 'earth') { this.look.crown('earth', p.x, p.z, mv.r * 0.45, 9, 1.1); this.look.crown('earth', p.x, p.z, mv.r * 0.85, 14, 1.6, { wait: 0.09 }); }
        this.g.juice.shake(0.35, at);
        this.sound(mv.freeze ? 'freeze' : { fire: 'boom', earth: 'slam', water: 'splash', air: 'gust' }[mv.el], 1, at);
    }
    _cone(by, mv, target, to = null, way = null) {
        const o = by.at(new THREE.Vector3()), d = way || target.at(new THREE.Vector3()).sub(o).normalize(), tan = Math.tan(mv.angle);
        const inside = q => { _a.set(q.x - o.x, q.y - o.y, q.z - o.z); const s = _a.dot(d); return s > 0 && s < mv.len + 0.4 && _a.addScaledVector(d, -s).length() < s * tan + 0.8 ? 1 - 0.4 * s / mv.len : 0; };
        for (const f of this.foes(by)) { const k = inside(f.at(_b)); if (k && !this._shielded(f, o, f.at(_s))) this.hit(by, f, mv.dmg * k, mv.el, { ...mv, dir: d.clone().setY(0).normalize() }); }
        this._area(by, mv, q => inside(q) > 0, o, d, 'cone');
        if (mv.el === 'air') { this.g.elementFx.ribbons.show(o, d, mv.len, mv.angle); this.g.elementFx.shock.fire(o, d, mv.len, mv.angle); }
        this.story.cone(mv, o, d, mv.len, tan);
        this.sound({ fire: 'whoosh', earth: 'crack', water: 'splash', air: 'gust' }[mv.el], 1, o);
        if (way) return;
        if (mv.kick) by.shove = { x: -d.x * mv.kick, z: -d.z * mv.kick, t: 0.22 };
        // Led, the breath is turned, once.
        if (mv.bend) this.after(STEER.cone.wait, () => { const B = mv.bend; if (by.alive && Steer.led(B)) { this.tell(mv, 'steer', 'turned'); this._cone(by, { ...mv, dmg: mv.dmg * STEER.cone.share, kick: 0 }, target, null, Steer.turned(d.clone(), B.x * STEER.cone.turn, B.y * 0.4)); } });
    }
    /** Has `f`, or somebody with them, a wall standing between a and b? */
    _shielded(f, a, b) { return this.walls.some(w => w.by.side === f.side && w.t < w.mv.secs && this._crosses(w, a, b)); }
    _wave(by, mv, target, to) {
        if (mv.both) { for (const way of [1, -1]) this._wave(by, { ...mv, both: false, way }, target, to); return; }
        const p = by.body.position;
        const w = { by, mv: { ...mv }, x: p.x + to.x * 0.8, z: p.z + to.z * 0.8, y: Ground.height(p.x, p.z), d: to.clone(), to: target, s: 0, k: 1, hit: new Set(), met: new Set(), mesh: null, n: 0 };
        // Round from the side: it starts out there, and comes in. Leaned, it goes out that way.
        if (mv.lean && !mv.round && wayOf(mv)[0] !== 'side') { const l = mv.lean, W = SWING.wave, q = target.body.position; w.x += -to.z * l * W.out * 0.5; w.z += to.x * l * W.out * 0.5; w.d.set(q.x - w.x, 0, q.z - w.z).normalize().applyAxisAngle(Y, -l * 0.55); w.mv.seek = Math.max(mv.seek || 0, W.seek * Math.abs(l)); this.tell(mv, 'swing', 'round from the side'); }
        if (mv.round) { const s = -(mv.way || 1); w.x += -to.z * mv.round * s; w.z += to.x * mv.round * s; const q = target.body.position; w.d.set(q.x - w.x, 0, q.z - w.z).normalize().applyAxisAngle(Y, -s * 0.35); }
        if (mv.el === 'water') { w.mesh = new THREE.Mesh(this.M.tide.geo, this.M.tide.mat); w.mesh.frustumCulled = false; w.mesh.renderOrder = 2; }
        if (w.mesh) this.root.add(w.mesh);
        this.waves.push(w);
        this.sound({ fire: 'whoosh', earth: 'rise', water: 'wave', air: 'gust' }[mv.el], 0.8, p);
    }
    _wavesOn(dt) {
        for (const w of this.waves.slice()) {
            const mv = w.mv, step = mv.speed * (mv.eases ? Math.max(mv.eases, Math.sqrt(Math.max(0, 1 - w.s / mv.len))) : 1) * dt * (w.grip ? this.take.roll(w, dt) : Steer.wave(this, w, dt));
            w.s += Math.max(Math.abs(step), mv.speed * dt * (mv.eases ? 0.1 : 0.35)); w.x += w.d.x * step; w.z += w.d.z * step;
            const y = Math.max(Ground.height(w.x, w.z), Ground.water(w.x, w.z)?.level ?? -99), k = Math.min(1, w.s / 1.5) * Math.min(1, (1 - w.s / mv.len) * 5);
            w.y = y;
            // Not past a wall, unless it goes through it (Clash.waveWall).
            let stop = w.dead;
            for (const q of this.walls) if (!w.met.has(q) && q.t < q.mv.secs && q.by !== w.by && (this.enemy(w.by, q.by) || q.mv.el === 'fire') && Math.abs((q.x - w.x) * w.d.x + (q.z - w.z) * w.d.z) < 0.8 && Math.abs((q.x - w.x) * w.d.z - (q.z - w.z) * w.d.x) < mv.wide + q.mv.wide * 0.4) { w.met.add(q); if (this.clashes.waveWall(w, q)) stop = true; }
            // The world stops it too: a house, a ruin, a column you raised.
            if (!stop) { const hit = Physics.rayFirst(_a.set(w.x - w.d.x * (step + 0.4), y + 0.7, w.z - w.d.z * (step + 0.4)), _b.set(w.x + w.d.x * 0.3, y + 0.7, w.z + w.d.z * 0.3), e => !e || e.tier === TIER.PLAYER || !!e.data?.creature || e.tier === TIER.DEBRIS || !!e.data?.slab || e.body.type === CANNON.Body.DYNAMIC); if (hit) { stop = true; this._touch(hit.entry, mv.el, mv.dmg, w.by, w.d); if (hit.entry?.data.column) this._wearColumn(hit.entry, mv.dmg); } }
            if (w.s > mv.len || stop) { if (w.mesh) this.root.remove(w.mesh); this.splash(mv.el, { x: w.x, y: y + 0.4, z: w.z }, mv.el === 'water' ? mv.wide * 0.6 : 1.1, 0.5, mv, { hot: w.hot || 0 }); this.waves.splice(this.waves.indexOf(w), 1); if (w.rests) w.rests(w); continue; }
            if (w.mesh) { w.mesh.position.set(w.x, y - 0.1, w.z); w.mesh.rotation.set(0, Math.atan2(w.d.x, w.d.z), 0); w.mesh.scale.set(mv.wide * 1.12, 2.5 * (mv.low || 1) * Math.max(0.05, k), 1.75 * (0.5 + 0.5 * k)); }
            this._rolling(w, y, k, dt);
            const across = q => { const dx = q.x - w.x, dz = q.z - w.z, s = dx * w.d.x + dz * w.d.z; return s > -1.1 + Math.min(0, step) && s < 0.7 + Math.max(0, step) && Math.abs(dx * w.d.z - dz * w.d.x) < mv.wide + 0.3 && q.y - y < 2.6; };
            for (const f of this.foes(w.by)) if (!w.hit.has(f) && across(f.body.position)) { w.hit.add(f); this.hit(w.by, f, mv.dmg, mv.el, { ...mv, dir: w.d }); if (mv.mires && !f.guard) f.slowT = Math.max(f.slowT, mv.mires); this.story.impact(mv, mv.el, f.at(new THREE.Vector3()), 0.7, { d: w.d, on: f, hot: w.hot || 0 }); }
            if (w.n + Math.abs(step) > 0.7 && mv.el === 'earth') {
                if (mv.wide > 1.3) for (const u of [-0.8, 0, 0.8]) this.look.spike('earth', w.x + w.d.z * u, w.z - w.d.x * u, u ? 1 : 1.9, { dx: w.d.x * 0.35 + w.d.z * u * 0.5, dz: w.d.z * 0.35 - w.d.x * u * 0.5 });
                this.story.stain({ x: w.x, y, z: w.z }, 'crack', 1.1);
            }
            if ((w.n += Math.abs(step)) > 0.7) { w.n = 0; this._area(w.by, mv, across, w, w.d, 'wave'); this._leaving(w, y); if (mv.el === 'earth') this.g.elementFx.plates.burst(w.x, w.z, mv.wide > 1.3 ? 0.9 : 0.35); }
            if (mv.el !== 'fire') for (let i = 0; i < 34 * dt * mv.wide + Math.random(); i++) { const u = rnd(mv.wide); this.puff(mv.el, { x: w.x + w.d.z * u, y: y + Math.random() * 0.9, z: w.z - w.d.x * u }, _b.set(w.d.x * 4, 2, w.d.z * 4), 1); }
        }
    }
    // A wave in itself: a boulder rolling, a wheel turning, the crest of a tide.
    _rolling(w, y, k, dt) {
        const mv = w.mv, M = this.M, side = _s.set(w.d.z, 0, -w.d.x), q = Math.sqrt(mv.power || 1);
        if (mv.el === 'earth') {
            this.tell(mv, 'travel', mv.wide < 1.6 && mv.up === 3 ? 'rolls, and wears a groove' : 'the ground splits, on and on');
            if (mv.slab) { const n = 5, W = mv.wide * 2; for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W; M.slab(_a.set(w.x + side.x * u, y - 0.15 + Math.abs(Math.sin(w.s * 2.4 + i)) * 0.14, w.z + side.z * u), _qy.setFromAxisAngle(side, 0.12), W / n * 1.12, mv.slab * (0.95 + 0.1 * Math.sin(i * 3)), 0.55); } _qy.identity(); }
            else if (mv.up === 3) { const r = 1.25 * q * Math.min(1, 0.4 + w.s / 2); M.stone(_a.set(w.x, y + r * 0.86, w.z), _q.setFromAxisAngle(side, w.s / r), r, w.hot || 0); if (w.hot) for (let i = 0; i < 4; i++) M.stand(w.x + rnd(0.5), y + r, w.z + rnd(0.5), 1.5, 1, 1, 0.9, i * 0.3); }
        } else if (mv.el === 'fire') {
            this.tell(mv, 'travel', 'turns, and sets light to where it has been');
            const R = 0.8 * q * Math.min(1, 0.4 + w.s / 2);
            if (mv.wide > 1.3) for (let i = 0, n = Math.round(mv.wide * 7); i < n; i++) { const u = ((i + 0.5) / n - 0.5) * 2 * mv.wide, b = (i % 3 - 1) * 0.3; M.stand(w.x + side.x * u + w.d.x * b, y, w.z + side.z * u + w.d.z * b, (1.7 + 0.5 * Math.sin(i * 2.3)) * q, 1.05, 1.12, 1, (i * 0.171) % 1); }      // a whole wall of it, walking
            else for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 - w.s / R, c = Math.cos(a), s = Math.sin(a); M.fire(_a.set(w.x + w.d.x * c * R, y + R + 0.1 + s * R, w.z + w.d.z * c * R), _b.set(w.d.x * -s * -0.9 + w.d.x * c * 0.25, c * -0.9 + s * 0.35, w.d.z * -s * -0.9 + w.d.z * c * 0.25), 0.62 * q, 1.2, 1, i * 0.083); }
            Lights.hold(w, { x: w.x, y: y + 1, z: w.z }, 0xff7a34, 26, 9);
        } else if (mv.el === 'water') {
            this.tell(mv, 'travel', 'a wall of water, carrying what lies loose');
            // The crest breaks as it goes: water thrown off the lip, and white at the foot of it.
            for (let i = 0; i < 16 * dt * mv.wide + Math.random() - 0.5; i++) { const u = rnd(mv.wide * 0.85), H = 2.3 * k * (mv.low || 1); M.gout(_a.set(w.x + side.x * u + w.d.x * 1.2, y + H * 0.85, w.z + side.z * u + w.d.z * 1.2), 1, 0.2, 3, _b.copy(w.d).multiplyScalar(2.6), 0.5); if (i % 2) M.puffs.add(2, _a.set(w.x + side.x * u + w.d.x * 1.1, y + 0.2, w.z + side.z * u + w.d.z * 1.1), _b.set(w.d.x * mv.speed * 0.8, 1.5, w.d.z * mv.speed * 0.8), 0.42 * (0.4 + k), 0.42, { drag: 2 }); }
            for (const c of M.loose) if (!c.to) { const dx = c.p.x - w.x, dz = c.p.z - w.z; if (Math.abs(dx * w.d.x + dz * w.d.z) < 1 && Math.abs(dx * w.d.z - dz * w.d.x) < mv.wide) { c.v.x = w.d.x * mv.speed * 0.7; c.v.z = w.d.z * mv.speed * 0.7; c.v.y = Math.max(c.v.y, 2); c.down = false; } }
            lens(_a.set(w.x, y + 0.8, w.z), mv.wide * 0.7, 0.012);
        } else this.tell(mv, 'travel', 'runs along the ground');
    }
    // …and what it leaves every step.
    _leaving(w, y) {
        const mv = w.mv, back = { x: w.x - w.d.x * 0.6, z: w.z - w.d.z * 0.6 };
        if (mv.el === 'fire') this.M.burn(back.x, back.z, 0.38, 1.9);
        if (mv.el === 'water') { w.wet = !w.wet; if (w.wet) this.M.pool(back.x + w.d.z * rnd(mv.wide * 0.5), back.z - w.d.x * rnd(mv.wide * 0.5), mv.wide * 0.42, { secs: 6 }); }
        if (mv.el === 'earth') this.M.chunk({ x: back.x + rnd(0.5), y: y + 0.3, z: back.z + rnd(0.5) }, _b.set(w.d.z * rnd(3), 3 + Math.random() * 2, -w.d.x * rnd(3)), 0.08 + Math.random() * 0.12);
        this.tell(mv, 'aftermath', { fire: 'a line of small fires', water: 'puddles where it passed', earth: 'a torn furrow and loose stones' }[mv.el]);
    }
    _pillar(by, mv, target, _to = null, _dir = null, spot = null) {
        if (mv.row) { this._line(by, mv, target, (at, i) => this._pillar(by, { ...mv, row: 0 }, target, null, null, at)); return; }
        const p = spot || target.body.position, v = spot ? { x: 0, z: 0 } : target.body.velocity, x0 = p.x + v.x * mv.delay * 0.6, z0 = p.z + v.z * mv.delay * 0.6; let x = x0, z = z0, y = Ground.height(x, z);
        // It shows before it comes: stand anywhere else.
        this.g.juice.ring({ x, y, z }, glow(mv, LIT), mv.r * 1.2, mv.delay + 0.15);
        for (let i = 0; i < 5; i++) this.after(mv.delay * i / 5, () => {
            if (Steer.led(mv.bend)) { Steer.drift(by, target, mv.bend, 2.4, _a); x = x0 + _a.x; z = z0 + _a.z; y = Ground.height(x, z); this.g.juice.ring({ x, y, z }, LIT[mv.el], mv.r * 1.2, mv.delay * (1 - i / 5) + 0.15); }
            const q = { x: x + rnd(mv.r * 0.5), y: y + 0.1, z: z + rnd(mv.r * 0.5) };
            if (mv.sub) this.subs.swell(mv, q, mv.r, i / 5);
            else if (mv.el === 'fire') this.M.lick(q, _b.set(0, 1.5 + i * 0.5, 0), 0.3 + i * 0.08, 0.3); else if (mv.el === 'water') { for (let j = 0; j < 3; j++) this.P.drop?.spawn({ ...q, vx: rnd(1), vy: 2 + i, vz: rnd(1), max: 0.4, s0: 0.12, s1: 0.05 }); if (!i) this.M.pool(x, z, mv.r * 0.8, { secs: 7 }); } else this.story._dust(q, 3, -1.4);
        });
        this.tell(mv, 'travel', { fire: 'runs under the ground, and glows through', water: 'wells up under them', air: 'the air under them begins to turn', earth: 'the ground swells' }[mv.el]);
        this.after(mv.delay, () => {
            const high = Math.max(6, target.height + 3);
            for (const f of this.foes(by)) { const q = f.body.position; if (Math.hypot(q.x - x, q.z - z) < mv.r + f.radius && q.y - y < high) this.hit(by, f, mv.dmg, mv.el, mv.lean ? { ...mv, push: SWING.pillar * Math.abs(mv.lean), dir: Steer.drift(by, target, { x: Math.sign(mv.lean), y: 0 }, 1, _b).clone() } : { ...mv, dir: _b.set(q.x - x, 0, q.z - z).multiplyScalar(0.2).clone() }); }
            this._area(by, mv, q => Math.hypot(q.x - x, q.z - z) < mv.r && q.y - y < 4, { x, y, z });
            if (mv.sub) { this.subs.risen(mv, x, y, z, mv.r, high); return; }
            if (mv.el === 'earth') this.g.elementFx.plates.burst(x, z, 1);
            this.story.column(mv.el, x, y, z, mv.r, high * 0.8);
            if (mv.el === 'air') { const n = this.M.gust({ x, y, z }, mv.r * 1.6, 5, null, this.arena.fighters); this.story._dust({ x, z }, 10, 2.6); this.tell(mv, 'impact', `lifts whatever is there (${n})`); this.tell(mv, 'aftermath', 'it falls back, and dust settles'); }
            else this.splash(mv.el, { x, y: y + 0.3, z }, mv.r, 0.6, mv);
            Lights.flash({ x, y: y + 1.5, z }, LIT[mv.el], 30, 9, 0.4);
            this.sound({ fire: 'boom', earth: 'crack', water: 'wave', air: 'gust' }[mv.el], 0.9, { x, z });
        });
    }
    // One after another along the ground: from you to where they stand as each comes, and one past them.
    _line(by, mv, target, fn) {
        const a = by.body.position, x = a.x, z = a.z, n = mv.row;
        for (let i = 0; i < n; i++) this.after(i * MORE.row, () => { if (!by.alive) return; const q = target.body.position, u = (i + 1) / (n - 1); fn({ x: x + (q.x - x) * u, z: z + (q.z - z) * u }, i); });
    }
    _rain(by, mv, target) {
        // It goes up from the caster first, and comes down on them.
        const h = by.hand(new THREE.Vector3()), T0 = target.body.position, sky = new THREE.Vector3((h.x + T0.x) / 2, h.y + 7, (h.z + T0.z) / 2), rise = sky.clone().sub(h);
        if (mv.el === 'fire') for (let i = 0; i < 6; i++) this.after(i * 0.03, () => this.M.lick(h, _b.copy(rise).multiplyScalar(2.6), 0.5 + (mv.big ? 0.35 : 0), 0.42, 1.2));
        else if (mv.el === 'water') { this.M.tube(Symbol('rise'), 0.4, (u, k, out) => out.copy(h).addScaledVector(rise, Math.max(0, Math.min(1, k * 1.9 - 0.7 + u * 0.7))), u => 0.14 * Math.sin(Math.min(1, u + 0.08) * Math.PI) + 0.01); for (let i = 0; i < 10; i++) this.P.mist?.spawn({ x: T0.x + rnd(mv.r + 0.6), y: T0.y + 8 + rnd(0.5), z: T0.z + rnd(mv.r + 0.6), vx: rnd(0.4), vy: 0, vz: rnd(0.4), max: 1.4, s0: 1, s1: 2.4, c0: 0xaebfca, c1: 0x8fa3b0 }); }
        else if (mv.el === 'earth') for (let i = 0; i < mv.n; i++) { const F = mv.from || h; this.g.elementFx.plates.burst(F.x + rnd(0.6), F.z + rnd(0.6), 0.4); this.M.chunk({ x: F.x + rnd(0.6), y: Ground.height(F.x, F.z), z: F.z + rnd(0.6) }, _b.set(0, 0, 0), 0.26, { to: () => sky, pull: 0.35 + i * 0.03 }); }
        else { lens(sky, 3, 0.04, { secs: 0.5 }); this.M.gust(h, 2.5, -4, null, [by]); }
        this.tell(mv, 'travel', { fire: 'thrown up burning, and falls', water: 'gathers overhead, and falls', earth: 'torn up into the sky, and falls', air: 'pressed together overhead, and falls' }[mv.el]);
        // A curtain of it: across, between the two of them, from one side to the other.
        const veil = mv.curtain ? (() => { const f = Steer.ahead(by, target, new THREE.Vector3()), p = by.body.position, far = Math.hypot(T0.x - p.x, T0.z - p.z), s = Math.max(1.4, Math.min(3, far - 1.1)); return { by, mv: { ...mv, dmg: 14 * (mv.power || 1) }, x: p.x + f.x * s, z: p.z + f.z * s, y: Ground.height(p.x, p.z), d: f, t: 0, secs: mv.over + 1.1, wide: mv.curtain }; })() : null;
        if (veil) this.veils.push(veil);
        // Spread, and dealt out evenly: near the middle and near the edge in equal shares, in any order. By chance alone the same rain hit somebody once or six times.
        const spread = Array.from({ length: mv.n }, (_, i) => Math.sqrt((i + 0.5) / mv.n) * 1.13).sort(() => Math.random() - 0.5), turn = Math.random() * 6.283;
        for (let i = 0; i < mv.n; i++) this.after(mv.over * i / mv.n, () => {
            if (!target.alive) return;
            const sx = Math.cos(turn + i * 2.4) * spread[i], sz = Math.sin(turn + i * 2.4) * spread[i], q = target.body.position, off = veil ? 0 : mv.n > 1 ? 1.4 * (1 + 0.5 * (mv.s || 0)) : 0, aim = veil || !mv.lean ? _b.set(0, 0, 0) : Steer.drift(by, target, { x: mv.lean, y: 0 }, SWING.rain, _b), ax = aim.x, az = aim.z, fall = (mv.big ? ABOVE.big : ABOVE.speed) * (mv.fall ?? 1), secs = ABOVE.from / fall, lead = ABOVE.lead * (by.lead ?? 1), u = veil ? ((i + 0.5) / mv.n - 0.5) * veil.wide * (mv.way || 1) : 0, o0 = by.body.position, along = mv.row ? (i + 1) / Math.max(1, mv.n - 1) : 0, x = mv.row ? o0.x + (q.x + target.body.velocity.x * secs * lead - o0.x) * along + ax : veil ? veil.x - veil.d.z * u : q.x + ax + sx * off + target.body.velocity.x * secs * lead, z = mv.row ? o0.z + (q.z + target.body.velocity.z * secs * lead - o0.z) * along + az : veil ? veil.z + veil.d.x * u : q.z + az + sz * off + target.body.velocity.z * secs * lead, y = q.y + ABOVE.from;
            // Its mark on the ground, for as long as it falls: walk out of it, get under something, or go up and meet it.
            this.g.juice.ring({ x, y: Ground.height(x, z), z }, glow(mv, LIT), mv.r, secs);
            this.shot({ by, to: target, look: lookOf(mv), hot: mv.sub === 'lava' ? 1 : 0, blast: mv.r, mv: { ...mv, up: mv.down ? 0 : mv.up }, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(0, -fall, 0), g: 0, r: (mv.big ? 0.85 : 0.26) * Math.sqrt(mv.power || 1), life: secs + 0.6 });
        });
        this.sound('whoosh', 0.7, target.body.position);
    }

    // ---- swung round ----------------------------------------------------------------------------------------------------

    _sweep(by, mv, target, to) {
        const p = by.body.position, q = target.body.position, far = Math.hypot(q.x - p.x, q.z - p.z);
        const w = { by, mv, to: target, d: to.clone(), s: mv.way || 1, t: 0, a: null, far: Math.max(1, far), y: q.y, R: mv.tip ? Math.max(2, Math.min(mv.reach, far)) : mv.reach, up: 0, tilt: mv.low ? 0 : (mv.lean || 0) * 0.22, hit: new Set(), at: new THREE.Vector3(), tick: 0, key: Symbol('sweep') };
        this.sweeps.push(w);
        this.tell(mv, 'travel', { fire: 'a fan of flame, swung across', earth: 'a stone, swung round on the end of nothing', water: 'a blade of water, swung across', air: 'swung across' }[mv.el]);
        this.sound({ fire: 'whoosh', earth: 'throw', water: 'wave', air: 'gust' }[mv.el], 1, p);
    }
    // A whip the thumb still has hold of: swung where it leads, for as long as there is reach in it.
    _flail(by, mv, target) {
        const T = STEER.lash, k = Math.sqrt(mv.power || 1), w = { by, mv: { ...mv, dmg: mv.dmg * T.share, chain: mv.chain }, to: target, flail: true, d: Steer.ahead(by, target, new THREE.Vector3()), t: 0, a: 0, up: 0, R: Math.min(mv.reach, Math.max(4, by.at(_a).distanceTo(target.at(_b)) + 1)), hit: new Map(), at: new THREE.Vector3(), key: Symbol('flail'), k };
        this.sweeps.push(w); this.tell(mv, 'steer', 'kept going, and swung');
    }
    _sweepsOn(dt) {
        for (const w of this.sweeps.slice()) {
            const { by, mv } = w, M = this.M, hand = by.hand(new THREE.Vector3()), p = by.body.position, y0 = p.y;
            w.t += dt;
            const B = mv.bend, secs = w.flail ? STEER.lash.secs : mv.secs, was = w.a;
            if (!by.alive || w.t > secs || (w.flail && !B?.on)) {
                this.sweeps.splice(this.sweeps.indexOf(w), 1);
                if (!w.flail && by.alive) { const g = w.at; this.splash(mv.el, g.clone(), mv.tip ? 0.9 : 0.6, 0.5, mv, { d: _b.set(-w.d.z * w.s, 0, w.d.x * w.s).clone() }); }
                continue;
            }
            if (w.flail) { const e = 1 - Math.exp(-9 * dt); w.a += (B.x * STEER.lash.arc - w.a) * e; w.up += (Math.max(-0.1, B.y) * 0.9 - w.up) * e; }
            else { const u = w.t / secs, e = u * u * (3 - 2 * u); w.up = Math.max(-1, Math.min(0.5, Math.atan2(w.y - y0, w.far))); /* falling as they swing, still at where it was meant */ w.a = w.s * mv.arc * (e - 0.5) + (Steer.led(B) ? B.x * 0.6 : 0); w.up += w.tilt * (e - 0.5) * 2 - (mv.low ? 0.09 * mv.low : 0); if (Steer.led(B)) w.R = Math.max(2, Math.min(mv.reach * 1.25, w.R + B.y * 9 * dt)); }
            const d = Steer.turned(w.d.clone(), w.a, w.up), from = new THREE.Vector3(p.x, y0, p.z), reach = this._reach(by, from, d, w.R, mv.el), R = from.distanceTo(reach);
            w.at.copy(reach); if (!w.flail) w.at.y = Math.max(Ground.height(reach.x, reach.z) + 0.7, w.at.y);
            this._swinging(w, hand, d, R, dt);
            // Whoever it has passed since the last look: from one angle to the other, not only where it is now.
            const lo = Math.min(was ?? w.a, w.a) - 0.12, hi = Math.max(was ?? w.a, w.a) + 0.12;
            const across = (q, r = 0) => { const dx = q.x - p.x, dz = q.z - p.z, s = Math.hypot(dx, dz), a = Math.atan2(-w.d.z * dx + w.d.x * dz, w.d.x * dx + w.d.z * dz), o = r / Math.max(0.6, s); return a > lo - o && a < hi + o && (mv.tip ? Math.abs(s - R) < mv.tip + r : s < R + 0.3 + r) && Math.abs(q.y - y0 - Math.tan(w.up) * s) < (mv.tall || 2.4); };
            for (const f of this.foes(by)) {
                if (w.flail ? this.M.t - (w.hit.get(f) ?? -9) < STEER.lash.again : w.hit.has(f)) continue;
                if (mv.low > 0.5 && f.height > SWING.low.tall) continue;                                             // over it
                if (!across(f.body.position, f.radius) || this._shielded(f, by.at(_a), f.at(_s))) continue;
                if (w.flail) w.hit.set(f, this.M.t); else w.hit.add(f);
                const side = _b.set(-d.z, 0, d.x).multiplyScalar(w.flail ? 0.2 : w.s * 0.8).addScaledVector(d, 0.6).setY(0).normalize().clone();
                this.hit(by, f, mv.dmg, mv.el, { ...mv, dir: side });
                this.splash(mv.el, f.at(new THREE.Vector3()), 0.9, 0.7, mv, { d: side, on: f });
            }
            if ((w.tick -= dt) <= 0) { w.tick = 0.07; this._area(by, w.flail ? { ...mv, push: 2 } : mv, q => across(q, 0.4), from, d, 'cone'); }
        }
        for (const v of this.veils.slice()) {
            v.t += dt;
            if (v.t > v.secs || !v.by.alive) { this.veils.splice(this.veils.indexOf(v), 1); continue; }
            // What it looks like: fire coming down, all the way across.
            const k = Math.min(1, v.t * 4) * Math.min(1, (v.secs - v.t) * 3);
            for (let i = 0; i < 12; i++) { const u = ((i + 0.5) / 12 - 0.5) * v.wide, y = 5 - (v.t * 9 + i * 1.7) % 5; this.M.fire(_a.set(v.x - v.d.z * u, v.y + y, v.z + v.d.x * u), _b.set(0, 1.5 * k, 0), 0.7 * k, 1.1, 0.9 * k, i * 0.13); }
            if (v.t < 0.25) continue;
            const within = q => { const dx = q.x - v.x, dz = q.z - v.z; return Math.abs(dx * v.d.x + dz * v.d.z) < 0.9 && Math.abs(dx * v.d.z - dz * v.d.x) < v.wide / 2 + 0.4 && q.y - v.y < 5; };
            this.clashes.area(v.by, v.mv, within, null, 'shots');
        }
    }
    // Fire: a sheet of tongues behind its leading edge · stone: the stone, and grit streaming off it · water: a blade from the hand to its end.
    _swinging(w, hand, d, R, dt) {
        if (w.mv.sub === 'lightning') { this.subs.swinging(w, hand, d, R, dt); return; }
        const { mv, by } = w, M = this.M, q = Math.sqrt(mv.power || 1), side = _s.set(-d.z, 0, d.x).multiplyScalar(w.flail ? 0 : w.s);
        if (mv.el === 'fire') {
            const n = 11;
            for (let i = 1; i <= n; i++) { const u = i / n, sag = w.flail ? Math.sin(u * 5 + M.t * 14) * 0.18 : 0; _a.copy(hand).addScaledVector(d, u * R); _a.y += sag; M.fire(_a, _b.copy(side).multiplyScalar(-(0.5 + u * 1.3)).addScaledVector(d, 0.4).setY(0.25), (w.flail ? 0.55 : 0.75 + u * 0.45) * q, 1.25, 1, i * 0.13); }
            if (!w.flail && Math.random() < dt * 60) { const u = 0.4 + Math.random() * 0.6; M.lick(_a.copy(hand).addScaledVector(d, u * R), _b.copy(side).multiplyScalar(4).setY(1), 0.5, 0.3, 1.1); if (Math.random() < 0.3) M.burn(hand.x + d.x * u * R, hand.z + d.z * u * R, 0.35, 1.5); }
            Lights.hold(w, _a.copy(hand).addScaledVector(d, R * 0.6), 0xff7a34, 26, 9);
        } else if (mv.el === 'earth') {
            const r = (mv.r || 0.45) * q;
            M.stone(w.at, _q.setFromAxisAngle(Y, w.t * 13), r * 1.3, 0);
            for (let i = 1; i < 6; i++) M.stone(_a.copy(w.at).addScaledVector(side, -i * 0.34).addScaledVector(Y, Math.sin(i * 2 + M.t * 9) * 0.12), _q.setFromAxisAngle(Y, i + M.t * 7), r * (0.5 - i * 0.07));
            if (Math.random() < dt * 60) this.puff('earth', w.at, _b.copy(side).multiplyScalar(-2), 1);
        } else {
            const H = hand.clone(), D = d.clone(), S = side.clone(), k = w.flail ? w.k : 1.25 * q;
            M.tube(w.key, 0.12, (u, _t, out) => out.copy(H).addScaledVector(D, u * R).addScaledVector(S, -Math.sin(u * 1.6) * (w.flail ? 0 : 1.1)).addScaledVector(Y, w.flail ? Math.sin(u * 5 + M.t * 14) * 0.2 * u : Math.sin(u * Math.PI) * 0.25), u => k * (w.flail ? 0.14 * (1.1 - u * 0.7) : 0.04 + 0.16 * Math.sin(Math.min(1, u * 1.05) * Math.PI)));
            for (let i = 0; i < 40 * dt + Math.random(); i++) this.puff('water', _a.copy(hand).addScaledVector(d, Math.random() * R), _b.copy(side).multiplyScalar(3), 0.7);
        }
    }
    // Fire wound up into the sky: two arms of it, wider the higher they go.
    _tornado(q, dt) {
        const M = this.M, k = Math.min(1, q.t * 4) * Math.min(1, (q.mv.secs - q.t) * 3), H = 5.2, n = 30;
        for (let i = 0; i < n; i++) { const u = i / n, a = (i % 2) * Math.PI + u * 9 - M.t * 10, r = (0.45 + u * 1.5) * k; M.fire(_a.set(q.x + Math.cos(a) * r, q.y + 0.2 + u * H * k, q.z + Math.sin(a) * r), _b.set(-Math.sin(a) * -1.1, 0.55, Math.cos(a) * -1.1), 0.75 + u * 0.5, 1.15, k, i * 0.13); }
        M.whirl(q.x, q.y, q.z, 1.4, H * 0.9, k, dt, { n: 12, wide: 1 });
        Lights.hold(q, { x: q.x, y: q.y + 2, z: q.z }, 0xff7a34, 40, 12);
    }
    // The wind that turns on the spot, or round whoever called it.
    _wind(q, k, dt) {
        const mv = q.mv, M = this.M, r = mv.r, high = mv.eye ? 3.2 : 4.2;
        if (mv.eye) M.rope(q.x, q.y, q.z, r * 1.35, high * 1.3 * k, 0.6 * k, (mv.way || 1) * 1.6); else M.rope(q.x, q.y, q.z, r * 1.5, high * 1.35 * k, k, (mv.way || 1) * 2);
        if (mv.eye) for (const [u, h] of [[0.95, 1.5], [0.72, high]]) M.whirl(q.x, q.y, q.z, r * u, h * k, k, dt, { n: 22, wide: 0.9, way: mv.way });
        else M.whirl(q.x, q.y, q.z, r * 0.7, high * k, k, dt, { n: 28, wide: 0.9, way: mv.way });
        if (Math.random() < dt * 20) { const a = Math.random() * 6.283; M.leaf({ x: q.x + Math.cos(a) * r * 0.8, y: q.y + 0.1, z: q.z + Math.sin(a) * r * 0.8 }, _b.set(-Math.sin(a) * 4, 2.5, Math.cos(a) * 4)); }
        if ((q.blow = (q.blow || 0) - dt) <= 0) { q.blow = 0.4; M.gust(q, r, 3, null, this.arena.fighters.filter(f => f !== q.by)); this.story._dust(q, 5, 2); }
        lens(_a.set(q.x, q.y + high * 0.45, q.z), r * 0.8, 0.02 * k);
    }
    _orbiting(g, p, in_, dt) {
        const O = g.mv.orbit, M = this.M, T = M.t, by = g.by;
        for (let i = 0; i < g.n; i++) { const a = i / g.n * 6.283 + (g.mv.way || 1) * T * 4.6 + g.seed, r = O.r * in_; M.stone(_a.set(p.x + Math.cos(a) * r, p.y - 0.15 + Math.sin(a * 2 + i) * 0.28, p.z + Math.sin(a) * r), _q.setFromAxisAngle(Y, a * 2), 0.3 + 0.05 * Math.sin(i * 5)); if (Math.random() < dt * 5) this.puff('earth', _a, _b.set(-Math.sin(a) * 2, 0.3, Math.cos(a) * 2), 0.5); }
        if ((g.tick -= dt) > 0) return;
        g.tick = O.every;
        for (const f of this.foes(by)) { const q = f.at(_s); if (Math.hypot(q.x - p.x, q.z - p.z) < O.r + 0.4 + f.radius && Math.abs(q.y - p.y) < 1.8 && !this._shielded(f, p, q)) this.hit(by, f, O.dmg * (g.mv.power || 1), 'earth', { tag: g.mv.tag, chain: g.mv.chain, push: O.push, dir: _b.copy(q).sub(p).setY(0).normalize().clone() }); }
    }
    // Its time up, what is still going round goes at them.
    _fling(g, p) {
        const O = g.mv.orbit, by = g.by, f = this.foes(by).sort((a, b) => a.body.position.distanceTo(by.body.position) - b.body.position.distanceTo(by.body.position))[0];
        if (!f) return;
        for (let i = 0; i < g.n; i++) { const a = i / g.n * 6.283 + (g.mv.way || 1) * this.M.t * 4.6 + g.seed, at = new THREE.Vector3(p.x + Math.cos(a) * O.r, p.y, p.z + Math.sin(a) * O.r); this.shot({ by, to: f, mv: { name: g.mv.name, el: 'earth', kind: 'bolt', speed: 22, dmg: O.loose * (g.mv.power || 1), tale: null }, look: 'earth', p: at, v: this._aim(at, f, 22, by.lead ?? 1).sub(at).setLength(22), g: 0, r: 0.24, life: 1.6 }); }
        this.sound('throw', 1, p);
    }
    // A rock comes up out of the ground under them, and they stand on it (elements/Earthworks.js: a column like any other; it can be broken).
    _step(by, mv) {
        const p = by.body.position, W = this.g.works;
        if (Ground.water(p.x, p.z)) return;
        const c = W.raise({ x: p.x, z: p.z }, by.hero ? 'player' : 'environment');
        c.want = Math.min(c.H - 0.2, mv.stone); c.swift = 3; by.stepT = 0.45;
        (this.steps ||= []).push(c); if (this.steps.length > 4) W._sink(this.steps.shift());
        this.after(4.5, () => { if (this.steps.includes(c)) { this.steps.splice(this.steps.indexOf(c), 1); W._sink(c); } });
        this.g.elementFx.plates.burst(p.x, p.z, 1); this.story._dust({ x: p.x, z: p.z }, 14, 2.4); this.sound('rise', 1, p);
    }
    // Everything of theirs in the air near by, pressed flat.
    _press(by, mv, at) {
        for (const s of this.shots) if (!s.dead && s.t >= 0 && this.enemy(s.by, by) && Math.hypot(s.p.x - at.x, s.p.z - at.z) < mv.r + mv.flat) {
            const f = this._foot(s.p); s.dead = true;
            this.story.impact(null, s.look === 'ice' ? 'ice' : s.mv.el, f, s.r); this.tell(mv, 'clash', 'pressed flat'); this.tell(s.mv, 'clash', 'pressed flat');
            if (s.v.y < -6) this.arena.onMeet?.(by, s.mv, true); else this.arena.onBlock?.(by, mv.name, s.mv, false);
        }
        for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(Math.random()) * mv.r; this.P.streak?.spawn({ x: at.x + Math.cos(a) * r, y: at.y + 3 + Math.random() * 2, z: at.z + Math.sin(a) * r, vx: 0, vy: -16, vz: 0, max: 0.2, s0: 0.35, s1: 0.1 }); }
    }
    /** Where a falling thing will land now, shown again: its mark follows it (Steer.js). */
    mark(s) { const y = Ground.height(s.p.x, s.p.z); this.g.juice.ring({ x: s.p.x, y, z: s.p.z }, glow(s.mv, LIT), s.blast, Math.max(0.1, (s.p.y - y) / -s.v.y)); }

    // ---- things that stay -----------------------------------------------------------------------------------

    _zone(by, mv, target) {
        if (mv.double) { this.tricks.double(by, mv); return; }
        if (mv.mine) {
            const a = by.body.position, b = target.body.position, d = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = Math.min(MORE.ahead, 6 / d), mine = this.zones.filter(z => z.by === by && z.mv.mine);
            if (mine.length >= MORE.most) mine[0].t = 99;
            this.zone(by, mv, a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u); return;
        }
        if (mv.vent) { const a = by.body.position, b = target.body.position, d = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = Math.min(0.45, 3.2 / d), o = Steer.led(mv.bend) ? Steer.drift(by, target, mv.bend, 2.5, new THREE.Vector3()) : { x: 0, z: 0 }; this.zone(by, mv, a.x + (b.x - a.x) * u + o.x, a.z + (b.z - a.z) * u + o.z); this.zones.at(-1).to = target; return; }
        const p = (mv.at === 'self' ? by : target).body.position;
        // Swept across their way, from one side to the other as the thumb went: three of it, the middle one under them.
        if (mv.across) { const f = Steer.ahead(by, target, new THREE.Vector3()), x = p.x - f.x * 0.5, z = p.z - f.z * 0.5, w = mv.way || 1, shared = new Map(); [-w, 0, w].forEach((u, i) => this.after(i * MORE.across, () => { this.zone(by, { ...mv, shared }, x - f.z * u * mv.across, z + f.x * u * mv.across); this.zones.at(-1).to = target; })); return; }
        this.zone(by, mv, p.x, p.z);
        this.zones.at(-1).to = target;
        if (mv.hang) by.hangT = mv.hang;
    }
    zone(by, mv, x, z) {
        const y = Math.max(Ground.height(x, z), Ground.water(x, z)?.level ?? -99), el = mv.el, q = { by, mv, x, y, z, t: 0, tick: 0, pool: null, seed: Math.random() };
        if (mv.mine) this._laid(q);
        else if (mv.sub) q.pool = this.subs.laid(q);
        else if (mv.lava) q.pool = this.M.pool(x, z, mv.r, { kind: 'lava', secs: mv.secs });
        else if (mv.hide) q.pool = this.M.pool(x, z, mv.r * 0.55, { secs: mv.secs + 2 });
        else if (el === 'water') q.pool = this.M.pool(x, z, mv.r, { turn: mv.pull ? -(mv.way || 1) : 0.01, secs: mv.secs });
        else if (el === 'earth') { q.pool = this.M.pool(x, z, mv.r, { kind: mv.pull ? 'sand' : 'mud', turn: mv.pull ? -(mv.way || 1) : 0.01, secs: mv.secs }); this.g.elementFx.plates.burst(x, z, 0.8); }
        else if (el === 'fire') this.story.stain({ x, y, z }, 'scorch', mv.r * 1.2);
        this.zones.push(q);
        if (mv.mine || mv.sub) return;
        this.tell(mv, 'travel', { fire: 'runs round them in a ring', water: mv.hide ? 'spreads, hanging in the air' : 'the ground fills, and turns', earth: mv.pull ? 'the ground gives way, and runs in' : 'the ground goes to mud', air: mv.eye ? 'turns round them, and leaves them still in the middle' : 'turns round them' }[el]);
        this.after(0.35, () => this.tell(mv, 'impact', { fire: 'burns whoever stands in it', water: mv.hide ? 'hides whoever is in it' : 'drags in whatever is near', earth: mv.pull ? 'drags in whatever is near' : 'holds feet', air: mv.eye ? 'throws back what comes near' : 'drags in whatever is near' }[el]));
    }
    // A trap: set in the ground, seen if you look, and quiet until an enemy is on it.
    _laid(q) {
        const { mv, x, y, z } = q, el = mv.el;
        if (el === 'earth') { this.g.elementFx.plates.burst(x, z, 0.5); this.story.stain({ x, y, z }, 'crack', mv.r); } else if (el === 'fire') this.story.stain({ x, y, z }, 'scorch', mv.r * 1.1); else if (el === 'water') q.pool = this.M.pool(x, z, mv.r * 0.9, { kind: 'ice', secs: mv.secs });
        this.tell(mv, 'travel', 'sinks into the ground, and waits'); this.sound({ fire: 'ignite', earth: 'crack', water: 'freeze', air: 'gust' }[el], 0.4, q);
    }
    _lying(q, dt) {
        const { mv, by } = q, M = this.M, r = mv.r, k = Math.min(1, q.t / MORE.arm);
        const lit = q.limbs && this.tricks.burns(q, dt), on = lit || q.t > MORE.arm && this.foes(by).find(f => { const p = f.body.position; return Math.hypot(p.x - q.x, p.z - q.z) < r * 0.75 + f.radius && p.y - q.y < 1.7; });
        if (on || q.met) { this.zones.splice(this.zones.indexOf(q), 1); if (q.pool) q.pool.t = Math.max(q.pool.t, q.pool.life - 0.2); if (on || q.met === 'feed') this._sprung(q); else this.splash(mv.el, { x: q.x, y: q.y + 0.2, z: q.z }, 0.8, 0.5, mv); return; }
        if (q.limbs) return;
        // Its edge glints, and it breathes a ring of light now and then: there to be seen, by whoever looks.
        const beat = Math.floor((q.t - MORE.arm) / MORE.beat);
        if (q.t > MORE.arm && beat !== q.beat) { q.beat = beat; this.g.juice.ring({ x: q.x, y: q.y, z: q.z }, LIT[mv.el], r * 1.3, 0.8); }
        const n = 7, spin = q.seed * 6 + q.t * (mv.el === 'air' ? 4 : mv.el === 'fire' ? 0.6 : 0);
        for (let i = 0; i < n; i++) {
            const a = spin + i / n * 6.283, x = q.x + Math.cos(a) * r * 0.8, z = q.z + Math.sin(a) * r * 0.8;
            if (mv.el === 'fire') M.stand(x, q.y, z, 0.3 * k, 0.5 * k, 0.9, k, i * 0.2);
            else if (mv.el === 'air') M.veil(_a.set(x, q.y + 0.15, z), _b.set(-Math.sin(a) * 1.8, 0.1, Math.cos(a) * 1.8), 0.45, 0.8 * k, AIR, i * 0.2);
            else if (mv.el === 'earth') M.stone(_a.set(x, q.y + 0.06 + 0.04 * Math.sin(q.t * 7 + i * 2), z), _q.setFromAxisAngle(Y, a * 3), 0.2 * k);
        }
        if (mv.el === 'air') M.rope(q.x, q.y, q.z, r * 1.1, 1.5 * k, 0.85 * k, 2);
        if (mv.el === 'fire') Lights.hold(q, q, 0xff7a34, 9 * k, 5);
        if (mv.el === 'water' && Math.random() < dt * 14) { const a = Math.random() * 6.283; this.P.mist?.spawn({ x: q.x + Math.cos(a) * r * 0.6, y: q.y + 0.1, z: q.z + Math.sin(a) * r * 0.6, vx: 0, vy: 0.5, vz: 0, max: 0.9, s0: 0.2, s1: 0.55 }); }
    }
    // Somebody is on it: all of it at once, round where it lay.
    _sprung(q) {
        const { mv, by } = q, B = { ...mv.mine, el: mv.el, name: mv.name, tag: mv.tag, chain: mv.chain, tale: mv.tale, kind: 'burst' }, at = new THREE.Vector3(q.x, q.y, q.z);
        for (const f of this.foes(by)) { const p = f.body.position, d = Math.hypot(p.x - q.x, p.z - q.z); if (d < B.r + f.radius && Math.abs(p.y - q.y) < 3.4) { this.hit(by, f, B.dmg * (1 - 0.3 * d / B.r), mv.el, { ...B, dir: _b.set(p.x - q.x, 0, p.z - q.z).normalize().clone() }); } }
        this._area(by, B, p => Math.hypot(p.x - q.x, p.z - q.z) < B.r && Math.abs(p.y - q.y) < 2.5, at);
        this.story.burst(B, B.freeze ? 'ice' : mv.el, at, B.r);
        if (B.freeze || mv.el === 'earth') this.look.crown(B.freeze ? 'ice' : 'earth', q.x, q.z, B.r * 0.6, 12, 1.4); else this.story.column(mv.el, q.x, q.y, q.z, B.r * 0.5, 4.5);
        this.tell(mv, 'impact', 'goes off under them'); this.tell(mv, 'aftermath', 'a torn ring where it lay');
        this.g.juice.shake(0.35, at); this.sound(B.freeze ? 'freeze' : { fire: 'boom', earth: 'slam', water: 'splash', air: 'gust' }[mv.el], 1, at);
    }
    // What burns, turns, bubbles or slides there now.
    _inside(q, dt) {
        const mv = q.mv, M = this.M, k = Math.min(1, q.t * 4) * Math.min(1, (mv.secs - q.t) * 3), r = mv.r;
        if (mv.pull) for (const c of M.loose) if (!c.to) { const dx = q.x - c.p.x, dz = q.z - c.p.z, d = Math.hypot(dx, dz); if (d < r * 1.15) { c.v.x += (dx - dz) / (d || 1) * mv.pull * dt * 1.3; c.v.z += (dz + dx) / (d || 1) * mv.pull * dt * 1.3; c.down = false; if (d < 0.5) c.t = Math.max(c.t, c.rest + 0.2); } }
        if (mv.lava) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + q.seed * 6; M.stand(q.x + Math.cos(a) * r * 0.6, q.y, q.z + Math.sin(a) * r * 0.6, 0.7 * k, 0.5, 0.9, k, i * 0.2); } if (Math.random() < dt * 5) M.chunk({ x: q.x + rnd(r * 0.5), y: q.y + 0.1, z: q.z + rnd(r * 0.5) }, _b.set(rnd(2), 5, rnd(2)), 0.1, { hot: 1, rest: 2 }); lens(_a.set(q.x, q.y + 0.8, q.z), r, 0.01); }
        else if (mv.el === 'fire') { const n = Math.min(18, Math.round(r * 6)); for (let i = 0; i < n; i++) { const a = (i / n + q.t * 0.03) * 6.283, in_ = Math.min(1, q.t * 5 - i / n) ; if (in_ > 0) M.stand(q.x + Math.cos(a) * r * 0.92, q.y, q.z + Math.sin(a) * r * 0.92, (1.15 + 0.35 * Math.sin(i * 2.7)) * in_, 0.85, 1.05, k, (i * 0.137 + q.seed) % 1); } for (let i = 0; i < 4; i++) { const a = i * 1.9 + q.seed * 6; M.stand(q.x + Math.cos(a) * r * 0.45, q.y, q.z + Math.sin(a) * r * 0.45, 0.6, 0.5, 0.8, k * 0.9, i * 0.23); } if (Math.random() < dt * 5) this.g.fx.smoke?.spawn({ x: q.x + rnd(r), y: q.y + 1, z: q.z + rnd(r), vx: 0, vy: 1.4, vz: 0, max: 1.6, s0: 0.5, s1: 1.8 }); }
        else if (mv.el === 'earth') { if (Math.random() < dt * (mv.pull ? 26 : 12)) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r, c = Math.cos(a), s = Math.sin(a); if (mv.pull) this.P.dust?.spawn({ x: q.x + c * r, y: q.y + 0.15, z: q.z + s * r, vx: -c * 3 - s * 2, vy: 0.2, vz: -s * 3 + c * 2, max: 0.9, s0: 0.3, s1: 0.8 }); else this.P.drop?.spawn({ x: q.x + c * d, y: q.y + 0.08, z: q.z + s * d, vx: 0, vy: 1.6, vz: 0, max: 0.4, s0: 0.13, s1: 0.2, c0: 0x5c4630, c1: 0x4a3522 }); } }
        else if (mv.el === 'air') this._wind(q, k, dt);
        else if (mv.el === 'water') { for (let i = 0; i < 14 * dt + Math.random() * 0.5; i++) { const a = Math.random() * 6.283, c = Math.cos(a), s = Math.sin(a); this.P.drop?.spawn({ x: q.x + c * r * 0.8, y: q.y + 0.1, z: q.z + s * r * 0.8, vx: -s * 5 - c, vy: 1.5, vz: c * 5 - s, max: 0.5, s0: 0.13, s1: 0.05 }); } }
    }
    _zonesOn(dt) {
        for (const q of this.zones.slice()) {
            const mv = q.mv;
            q.t += dt;
            if (q.t > mv.secs) { this._closing(q); this.zones.splice(this.zones.indexOf(q), 1); continue; }
            if (mv.mine) { this._lying(q, dt); continue; }
            if (mv.tornado) this._tornado(q, dt);
            if (mv.follow) { q.x = q.by.body.position.x; q.z = q.by.body.position.z; if (!q.by.alive) q.t = mv.secs; }
            else { const g = Steer.ground(q, STEER.zone, dt) || (mv.tornado && q.to?.alive ? _a.set(q.to.body.position.x - q.x, 0, q.to.body.position.z - q.z).multiplyScalar(Math.min(1, dt * 1.6)) : null); if (g) { q.x += g.x; q.z += g.z; q.y = Ground.height(q.x, q.z); if (q.pool) { q.pool.x = q.x; q.pool.z = q.z; } } }
            if (q.shut) { const u = Math.min(1, (q.shut.t += dt) / CHAIN.ring.secs); q.mv.r = Math.max(0.4, q.shut.r * (1 - u)); if (q.pool) q.pool.r = q.mv.r; if (u >= 1) { this.chains.shut(q); this._closing(q); this.zones.splice(this.zones.indexOf(q), 1); continue; } }
            if (mv.aside) for (const s of this.shots) if (!s.dead && s.t >= 0 && !s.round && this.enemy(s.by, q.by) && s.v.y > -6 && Math.hypot(s.p.x - q.x, s.p.z - q.z) < mv.r) { s.round = true; if (s.r < CLASH.heavy + 0.1) { s.v.applyAxisAngle(Y, (Math.random() < 0.5 ? 1 : -1) * mv.aside); this.tell(mv, 'clash', 'carried round'); this.arena.onBlock?.(q.by, mv.name, s.mv, false); } }
            if (q.pool && q.met) q.pool.t = Math.max(q.pool.t, q.pool.life - 0.3);
            if (mv.cloud) this.tricks.cloud(q, dt); else if (mv.sub) this.subs.inside(q, dt); else if (!mv.hide) this._inside(q, dt);
            q.tick -= dt;
            const beat = q.tick <= 0;
            if (beat) q.tick = 0.4;
            for (const f of this.arena.fighters) {
                const p = f.body.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
                if (!f.alive || d > mv.r + f.radius || (mv.eye && d < mv.eye) || p.y - q.y > 9) continue;
                if (mv.hide) { if (f === q.by) f.hiddenT = 0.2; continue; }
                if (!this.enemy(q.by, f)) continue;
                if (mv.pull) { const s = (mv.way || 1) * 0.6; f.body.velocity.x += (dx / (d || 1) + dz / (d || 1) * s) * mv.pull * dt; f.body.velocity.z += (dz / (d || 1) - dx / (d || 1) * s) * mv.pull * dt; }
                if (mv.slow) { f.slowT = Math.max(f.slowT, 0.3); if (!mv.pull) f.mudT = Math.max(f.mudT || 0, STATE.mud.secs * 0.6); }
                if (mv.drags) f.slowT = Math.max(f.slowT, 0.3);
                if (!beat || !mv.dps) continue;
                if (mv.shared) { if (this.M.t - (mv.shared.get(f) ?? -9) < 0.38) continue; mv.shared.set(f, this.M.t); }      // where two of the same meet, it is still one
                this.hit(q.by, f, mv.dps * 0.4, mv.el, { sub: mv.sub, chill: (mv.chills || 0) * 0.4, tag: mv.tag, chain: mv.chain, quiet: q.t > 0.5, up: mv.tornado || 0, dir: _b.set(0, 0, 0).clone() });
            }
            // Mist: slow banks of it, turning over each other.
            if (mv.hide) { const k = Math.min(1, q.t * 2.5) * Math.min(1, mv.secs - q.t); for (let i = 0; i < 20; i++) { const a = i * 2.4 + this.M.t * (i % 2 ? 0.35 : -0.25), r = mv.r * (0.25 + 0.7 * ((i * 0.618) % 1)); this.M.veil(_a.set(q.x + Math.cos(a) * r, q.y + 0.25 + (i % 4) * 0.42, q.z + Math.sin(a) * r), _b.set(-Math.sin(a) * 1.5, 0.1, Math.cos(a) * 1.5), 1.7, 0.85 * k, MIST, i * 0.31); } }
            if (mv.el === 'fire' && !mv.vent) Lights.hold(q, { x: q.x, y: q.y + 1, z: q.z }, 0xff7a34, 16, 8);
        }
    }
    // A zone ends: burnt out, drained, set, or put out by another move.
    _closing(q) {
        const mv = q.mv, M = this.M;
        if (mv.sub && !mv.lava) { this.subs.closing(q); return; }
        if (mv.roots && !q.met) for (const f of this.foes(q.by)) { const p = f.body.position; if (Math.hypot(p.x - q.x, p.z - q.z) < mv.r * 0.8 && f.height < 0.4) this.states.root(f, mv.roots); }       // the hole closes on their feet
        if (mv.lava) { M.pool(q.x, q.z, mv.r * 0.8, { kind: 'mud', secs: 3 }); M.shatter({ x: q.x, y: q.y + 0.1, z: q.z }, 7, 0.35, 1.5, null, 0.5); }
        else if (mv.el === 'fire') { if (q.met !== 'out') for (let i = 0; i < 4; i++) M.burn(q.x + Math.cos(i * 1.6) * mv.r * 0.8, q.z + Math.sin(i * 1.6) * mv.r * 0.8, 0.4, 1.6); }
        else if (mv.el === 'water') { if (q.met !== 'ice') M.pool(q.x, q.z, mv.r * 0.55); }
        else if (mv.el === 'earth') { if (mv.pull) { M.shatter({ x: q.x, y: q.y + 0.2, z: q.z }, 9, 0.35, 4); this.story._dust(q, 10, 2); } else M.pool(q.x, q.z, mv.r * 0.75, { kind: 'mud', secs: 3 }); }
        this.tell(mv, 'aftermath', { fire: 'embers in a scorched ring', water: mv.hide ? 'the mist thins, the ground stays wet' : 'the last of it lies in a pool', earth: mv.pull ? 'the hole closes, and spits out stones' : 'drying mud', air: 'dust settles' }[mv.el]);
    }
    _wall(by, mv, target, to) {
        const p = by.body.position, x = p.x + to.x * 1.7, z = p.z + to.z * 1.7, y = Ground.height(x, z), H = 2.3 * (mv.high || 1), hp = CLASH.wall[mv.el] * (mv.power || 1) * (mv.tough || 1);
        const w = { by, to: target, mv, x, y, z, d: to.clone(), t: 0, tick: 0, H, mesh: null, entry: null, hp, full: hp, seed: Math.random() * 9 };
        by.slowT = Math.max(by.slowT, ABOVE.plant);            // feet planted: who runs back out from under it has no roof
        // Two at a time; what was drawn on from the older one goes with it.
        const old = this.walls.filter(q => q.by === by && !q.line);
        if (old.length > 1) for (const q of this.walls) if (q === old[0] || q.line === old[0]) q.t = 99;
        w.whole = hp; w.tall = H; if (by.net) by.drew = new Set();
        if (mv.el === 'air') { w.mesh = this.look.airWall(); w.mesh.scale.set(mv.wide, H, 1); w.mesh.rotation.y = Math.atan2(to.x, to.z); }
        this.tell(mv, 'travel', { fire: 'runs along the ground, and stands up', earth: 'pushes up out of the ground, piece by piece', air: 'turns aside, and blows across' }[mv.el]);
        if (mv.el === 'fire') for (const s of [-1, 0, 1]) this.story.stain({ x: x + to.z * s * mv.wide * 0.33, y, z: z - to.x * s * mv.wide * 0.33 }, 'scorch', 1.2);
        if (mv.el === 'earth') this.story._dust({ x, z }, 12, 1.8);
        this.after(0.25, () => this.tell(mv, 'impact', { fire: 'stands and burns: nothing cold gets through', earth: 'stands: it takes blows, and cracks', air: 'blows across: light things are turned back' }[mv.el]));
        if (mv.el === 'earth') {
            w.entry = this._block(w);
            for (const s of [-1, 0, 1]) this.g.elementFx.plates.burst(x + to.z * s * 1.3, z - to.x * s * 1.3, 0.6);
        }
        this.walls.push(w);
        this.drawn.begin(by, mv, target, w);
        this.sound({ fire: 'ignite', earth: 'rise', water: 'splash', air: 'gust' }[mv.el], 1, w);
    }
    // Does the way from a to b go through wall w?
    _crosses(w, a, b) {
        if (this.above.through(w, a, b) >= 0) return true;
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
            if (w.t >= w.mv.secs) {
                this._falling(w);
                this.above.drop(w);
                if (w.mesh) this.root.remove(w.mesh); if (w.entry) Physics.remove(w.entry); this.walls.splice(this.walls.indexOf(w), 1); continue;
            }
            const left = Math.max(0, w.hp / w.full), M = this.M, W = w.mv.wide;
            if (w.mv.el === 'fire') {
                const n = Math.round(W * 3);
                for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W, in_ = Math.min(1, w.t * 6 - Math.abs(u) * 0.6), z = (i % 2 - 0.5) * 0.3; if (in_ > 0) M.stand(w.x + w.d.z * u + w.d.x * z, w.y, w.z - w.d.x * u + w.d.z * z, w.H * (0.75 + 0.3 * Math.sin(i * 2.3 + w.seed)) * in_ * k * (0.45 + 0.55 * left), 1.05, 1.12, k, (i * 0.171 + w.seed) % 1); }
                if (Math.random() < dt * 7 * W) this.P.ember?.spawn({ x: w.x + w.d.z * rnd(W / 2), y: w.y + 1, z: w.z - w.d.x * rnd(W / 2), vx: rnd(0.6), vy: 2.5, vz: rnd(0.6), max: 1.1, s0: 0.09, s1: 0.02 });
                if (Math.random() < dt * 1.4 * W) this.g.fx.smoke?.spawn({ x: w.x + w.d.z * rnd(W / 2), y: w.y + 2, z: w.z - w.d.x * rnd(W / 2), vx: 0, vy: 1.4, vz: 0, max: 1.6, s0: 0.6, s1: 2 });
                if (!w.line) lens(_a.set(w.x, w.y + 1.9, w.z), W * 0.5, 0.008);
                if (!w.line || (w.n ??= this.casts++) % 4 === 0) Lights.hold(w, { x: w.x, y: w.y + 1, z: w.z }, 0xff7a34, 26, 10);
            } else if (w.mv.mirror) this.subs.mirror(w, Math.min(1, (w.mv.secs - w.t) * 3));
            else if (w.mv.el === 'earth') {
                // Five pieces, up one after another, leaning apart as it cracks.
                const yaw = Math.atan2(w.d.x, w.d.z), n = Math.max(1, Math.min(5, Math.round(W / 0.8))), mid = (n - 1) / 2, sink = Math.min(1, (w.mv.secs - w.t) * 3);
                for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W, h = Math.max(0, Math.min(1, w.t * 8 - Math.abs(i - mid) * 0.35)), up = h * (2 - h) * sink, lean = (1 - left) * 0.16 * Math.sin(i * 2.1 + w.seed); if (up > 0) M.slab(_a.set(w.x + w.d.z * u, w.y - w.H * 1.15 * (1 - up), w.z - w.d.x * u), _q.setFromAxisAngle(_b.set(w.d.z, 0, -w.d.x), lean).multiply(_qy.setFromAxisAngle(Y, yaw + Math.sin(i * 1.7 + w.seed) * 0.12)), W / n * 1.12, w.H * (0.95 + 0.14 * Math.sin(i * 3.1 + w.seed)), 0.55); }
            } else {
                for (let i = 0, N = w.line ? 5 : 16; i < N; i++) { const s = -(w.mv.way || 1), v = (this.M.t * 1.9 + i * 0.37) % 1, u = (v - 0.5) * W * 1.15 * s, h = i / N, low = i % 2; M.veil(_a.set(w.x + w.d.z * u, w.y + (low ? 0.2 + h * 0.5 : 0.2 + h * w.H), w.z - w.d.x * u), _b.set(s * w.d.z * (low ? 0.9 : 1.6), 0.05, -s * w.d.x * (low ? 0.9 : 1.6)), low ? 0.75 : 0.34, k * Math.sin(v * Math.PI), low ? DUST : AIR, i * 0.29); }
                if ((w.blow = (w.blow || 0) - dt) <= 0) { w.blow = 0.45; M.gust(w, W * 0.5, 4, { x: w.d.z, z: -w.d.x }, this.arena.fighters); }
                lens(_a.set(w.x, w.y + 1.1, w.z), W * 0.55, 0.02);
            }
            if (w.mv.dps && (w.tick -= dt) <= 0) {
                w.tick = 0.35;
                for (const f of this.foes(w.by)) { const p = f.body.position, s = (p.x - w.x) * w.d.x + (p.z - w.z) * w.d.z; if (Math.abs(s) < 1 && Math.abs((p.x - w.x) * w.d.z - (p.z - w.z) * w.d.x) < w.mv.wide / 2 + 0.3 && p.y - w.y < 2.6) this.hit(w.by, f, w.mv.dps * 0.35, w.mv.el, { chain: w.mv.chain, quiet: true, dir: _b.copy(w.d).clone(), push: 2 }); }
            }
        }
    }
    // Broken, it comes down in pieces; its time up, it goes back where it came from.
    _falling(w) {
        if (w.gone) return;                                         // it went as part of a move: nothing is left to fall
        const M = this.M, at = u => ({ x: w.x + w.d.z * u, y: w.y + 0.9, z: w.z - w.d.x * u });
        if (w.mv.mirror) { if (w.broken) { for (const u of w.line ? [0] : [-1.4, -0.5, 0.5, 1.4]) this.subs.shatter(at(u), 7, 4); this.sound('shatter', 1, w); } this.tell(w.mv, 'aftermath', w.broken ? 'broken: splinters where it stood' : 'goes back into the ground'); return; }
        if (w.mv.el === 'earth') { for (const u of w.line ? [0] : [-1.5, -0.7, 0, 0.7, 1.5]) { if (w.broken) { M.shatter(at(u), 5, 0.42, 3.2); if (w.bent) M.shatter({ x: at(u).x - w.d.x * 1.6, y: w.y + w.H, z: at(u).z - w.d.z * 1.6 }, 3, 0.4, 1.5); } else M.shatter({ ...at(u), y: w.y + 0.15 }, 2, 0.2, 1.4); } this.story._dust(w, w.broken ? 14 : 8, 2); if (w.broken) { this.sound('crack', 1, w); this.g.juice.shake(0.3, w); } }
        else if (w.mv.el === 'fire') { if (w.hp > 0) for (const u of w.line ? [0] : [-1.4, 0, 1.4]) M.burn(at(u).x, at(u).z, 0.45, 1.8); else this.story.steam(w, 8); }
        else this.story._dust(w, 6, 1.6);
        this.tell(w.mv, 'aftermath', w.mv.el === 'earth' ? (w.broken ? 'broken: rubble where it stood' : 'sinks back, and leaves loose stones') : w.mv.el === 'fire' ? (w.hp > 0 ? 'burns down to embers' : 'put out, in steam') : 'drops, and dust settles');
    }
    _guard(by, mv) {
        const old = this.guards.find(g => g.by === by);
        if (old) old.t = 0;
        by.guard = { name: mv.name, t: mv.secs, cut: mv.cut, turns: mv.turns, thorns: mv.thorns, el: mv.el };
        const g = { by, to: this.arena.fighters.find(f => this.enemy(by, f)), mv, t: mv.secs, seed: Math.random() * 6, n: mv.orbit ? mv.orbit.n : 13, hp: null, tick: 0 };
        this.guards.push(g);
        by.guard.lose = () => { if (mv.orbit) { if (--g.n < 1) g.t = 0; this.M.shatter(by.at(new THREE.Vector3()), 3, 0.3, 5); return; } if (mv.el === 'earth' && g.n > 4) { g.n -= 2; const p = by.at(new THREE.Vector3()); this.M.shatter(p, 2, 0.3, 4); } if (mv.el === 'water') { this.M.crown(by.at(new THREE.Vector3()).add(_b.set(0, -0.5, 0)), 1, 0.7, 0.35); } if (mv.el === 'fire') { const p = by.at(new THREE.Vector3()); for (let i = 0; i < 6; i++) this.M.lick(p, _b.set(rnd(5), 1.5, rnd(5)), 0.45, 0.35); } };
        if (mv.el === 'earth') this.g.elementFx.plates.burst(by.body.position.x, by.body.position.z, 0.6);
        this.tell(mv, 'travel', { fire: 'climbs round them', earth: 'stones fly up and close round them', water: 'wraps round them', air: 'spins up round them' }[mv.el]);
        this.after(0.3, () => this.tell(mv, 'impact', { fire: 'burns whoever comes close', earth: 'takes blows, and chips', water: 'swallows blows', air: 'turns light things back' }[mv.el]));
        this.sound({ fire: 'ignite', earth: 'rise', water: 'draw', air: 'gust' }[mv.el], 1, by.body.position);
    }
    _guardsOn(dt) {
        for (const g of this.guards.slice()) {
            g.t -= dt;
            const by = g.by, M = this.M, p = by.at(_from), in_ = Math.min(1, (g.mv.secs - g.t) * 5), T = M.t, el = g.mv.el, y0 = p.y - 0.95;
            if (!by.guard || by.guard.el !== el) g.t = Math.min(g.t, 0);
            else g.t = Math.min(g.t, by.guard.t + 0.05);
            if (g.t <= 0 || !by.alive) {
                if (g.mv.orbit && by.guard?.name === g.mv.name) by.guard = null;
                if (g.mv.orbit && by.alive && g.n > 0) this._fling(g, p);
                if (g.mv.orbit) { this.after(0.6, () => this.tell(g.mv, 'aftermath', 'what is left flies at them, and lies there')); this.guards.splice(this.guards.indexOf(g), 1); continue; }
                if (el === 'earth') M.shatter({ x: p.x, y: p.y, z: p.z }, g.n, 0.36, 1.6);
                if (el === 'water') { M.crown({ x: p.x, y: y0, z: p.z }, 1.1, 0.5, 0.5); M.pool(p.x, p.z, 0.9); by.wetT = 1; }
                if (el === 'fire') for (let i = 0; i < 3; i++) M.burn(p.x + rnd(0.7), p.z + rnd(0.7), 0.35, 1.3);
                if (el === 'air') { M.gust(p, 2.4, 4, null, this.arena.fighters); this.story._dust({ x: p.x, z: p.z }, 8, 2.2); }
                this.tell(g.mv, 'aftermath', { fire: 'drops off in small fires', earth: 'falls off, and lies there', water: 'falls, into a puddle', air: 'flies apart; dust settles' }[el]);
                this.guards.splice(this.guards.indexOf(g), 1); continue;
            }
            if (g.mv.orbit) this._orbiting(g, p, in_, dt);
            else if (el === 'earth') for (let i = 0; i < g.n; i++) { const a = i * 2.4 + g.seed + T * 0.5, h = 0.12 + (i / 13) * 1.65, q = 0.56 + 0.1 * Math.sin(i * 3), k = Math.max(0, Math.min(1, in_ * 1.6 - i * 0.045)); M.stone(_a.set(p.x + Math.cos(a) * q * (2 - k), y0 + h * k, p.z + Math.sin(a) * q * (2 - k)), _qy.setFromAxisAngle(_b.set(Math.cos(i), Math.sin(i), 0.4).normalize(), i + T * 0.6), 0.21 + 0.06 * Math.sin(i * 5)); }
            else if (el === 'water') { M.orb(_a.set(p.x, p.y - 0.1, p.z), 1.05 * in_ * (1 + Math.sin(T * 7) * 0.025), null, 0.85, 0.1); lens(_a, 1.1, 0.02); if (Math.random() < dt * 22) this.P.drop?.spawn({ x: p.x + rnd(0.8), y: p.y - 0.4, z: p.z + rnd(0.8), vx: 0, vy: 0, vz: 0, max: 0.5, s0: 0.12, s1: 0.06 }); }
            else if (el === 'fire') { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + T * 2.6, h = (i % 3) * 0.5; M.fire(_a.set(p.x + Math.cos(a) * 0.62, y0 + 0.1 + h * in_, p.z + Math.sin(a) * 0.62), _b.set(Math.sin(a) * 0.45 - by.body.velocity.x * 0.05, 0.8, -Math.cos(a) * 0.45 - by.body.velocity.z * 0.05), 0.56, 1.05, 0.9 * in_, i * 0.1); } Lights.hold(g, p, 0xff7a34, 22, 8); if (Math.random() < dt * 20) this.P.ember?.spawn({ x: p.x + rnd(0.6), y: p.y + rnd(0.6), z: p.z + rnd(0.6), vx: rnd(1), vy: 2, vz: rnd(1), max: 0.8, s0: 0.08, s1: 0.02 }); }
            else { M.whirl(p.x, y0, p.z, 0.95, 1.9, in_, dt, { wide: 0.35, n: 16, lift: 0.7, way: g.mv.way }); if (Math.random() < dt * 5) M.leaf({ x: p.x + rnd(1), y: y0 + 0.1, z: p.z + rnd(1) }, _b.set(0, 2, 0)); lens(_a.set(p.x, p.y, p.z), 1.3, 0.01); }
        }
    }

    // ---- kept up while the finger is down ----------------------------------------------------------------------

    hold(by, h, el, target, bend = null) {
        by.used = el;
        const src = this.story.near(by, el), mv = { ...scale(h, this.power(by, el, src)), el, tale: { name: h.name, el, kind: h.kind, by: by.id, t0: this.M.t }, dmg: h.dps ? h.dps * 0.5 : 6 };
        this.tales.push(mv.tale);
        this.story.source(by, mv, src, target.at(_a).sub(by.at(_b)).setY(0).normalize().clone());
        return { by, h: mv, el, target, src, bend, chain: by.charged(el), t: 0, tick: 0, drip: 0 };
    }
    holding(o, dt) {
        const { by, h, el } = o, target = o.target;
        o.t += dt; o.tick -= dt;
        const p = by.hand(new THREE.Vector3());
        if (h.kind === 'volley') { if (o.tick <= 0) { o.tick = h.every; const src = this.story.near(by, el), mv = { ...h.bolt, el, bend: o.bend, chain: o.chain, tale: h.tale, name: h.name }; mv.from = this.story.source(by, mv, src, target.at(_a).sub(by.at(_b)).setY(0).normalize().clone()); this._bolt(by, mv, target); } return; }
        if (h.kind === 'vortex') {
            const c = target.body.position, y = Ground.height(c.x, c.z), beat = o.tick <= 0;
            if (beat) o.tick = h.tick;
            o.at ||= new THREE.Vector3(c.x, y, c.z);
            if (Steer.led(o.bend)) { Steer.drift(by, target, o.bend, 6, _b); _a.set(c.x + _b.x, y, c.z + _b.z); } else _a.set(c.x, y, c.z);
            o.at.lerp(_a, Math.min(1, dt * 5));                      // it follows them, a step behind
            const wide = 1.5 * Math.min(1, o.t * 3), high = Math.max(4.5, target.height + 3) * Math.min(1, o.t * 3);
            this.M.whirl(o.at.x, y, o.at.z, wide, high, 1, dt, { n: 30, wide: 0.9 });
            if (Math.random() < dt * 16) this.M.leaf({ x: o.at.x + rnd(1), y: y + 0.1, z: o.at.z + rnd(1) }, _b.set(0, 3, 0));
            lens(_a.set(o.at.x, y + high * 0.5, o.at.z), 2.4, 0.02);
            for (const f of this.foes(by)) {
                const q = f.body.position, dx = o.at.x - q.x, dz = o.at.z - q.z, d = Math.hypot(dx, dz);
                if (d > h.r) continue;
                f.body.velocity.x += (dx - dz * 0.7) / (d || 1) * h.pull * dt; f.body.velocity.z += (dz + dx * 0.7) / (d || 1) * h.pull * dt;
                if (beat) this.hit(by, f, h.dps * h.tick, el, { chain: o.chain, quiet: o.t > 0.6 });
            }
            if (beat) { this.M.gust(o.at, h.r, 2.5, null, this.arena.fighters); this._area(by, { ...h, dmg: 3, push: 1 }, q => Math.hypot(q.x - o.at.x, q.z - o.at.z) < 1.8 && q.y - y < 4, o.at, null, 'cone'); }
            this.tell(h, 'travel', 'walks after them, full of dust and stones'); this.tell(h, 'impact', 'drags in whatever is near'); this.tell(h, 'aftermath', 'what it carried falls where it stops');
            return;
        }
        // A beam: fire's jet, water's stream.
        const b = target.at(new THREE.Vector3()), d = b.clone().sub(p), L = d.length();
        d.normalize();
        // Led, it goes where the thumb says, and burns or drenches whoever is there.
        const led = Steer.led(o.bend); if (led) { Steer.turned(d, o.bend.x * STEER.beam[0], o.bend.y * STEER.beam[1]); this.tell(h, 'steer', 'led by the thumb'); }
        const end = this._reach(by, p, d, led ? h.reach : Math.min(L, h.reach), el), who = led ? this.foes(by).find(f => { const c = f.at(new THREE.Vector3()).sub(p), s = Math.max(0, Math.min(p.distanceTo(end), c.dot(d))); return c.addScaledVector(d, -s).length() < 0.6 + f.radius; }) : target, on = led ? !!who : end.distanceTo(b) < 0.9, q = Math.sqrt(h.power || 1);
        this.tell(h, 'travel', el === 'water' ? 'a rope of water, from its source through the hand' : 'flame, roaring out and swelling');
        if (el === 'water') {
            // From where it is drawn, through the hand, to where it strikes: it bows under its own weight.
            const A = p.clone(), B = end.clone(), S = o.src?.p;
            this.M.tube(o, 1e9, (u, k, out) => out.copy(A).lerp(B, u).setY(A.y + (B.y - A.y) * u + Math.sin(u * Math.PI) * 0.22 + Math.sin(u * 9 - o.t * 22) * 0.05 * u), u => (0.12 + 0.05 * u) * q * Math.min(1, o.t * 5));
            if (S) this.M.tube(h, 1e9, (u, k, out) => out.copy(S).lerp(A, u).setY(S.y + (A.y - S.y) * u + Math.sin(u * Math.PI) * 0.7), u => (0.07 + 0.05 * u) * q);
            for (let i = 0; i < 26 * dt + Math.random() * 0.5; i++) { const u = Math.random(); this.P.drop?.spawn({ x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, z: A.z + (B.z - A.z) * u, vx: d.x * 3, vy: 0, vz: d.z * 3, max: 0.5, s0: 0.1, s1: 0.05 }); }
        } else {
            const sp = h.reach * 2.6;
            o.owe = (o.owe || 0) + 60 * dt;
            while (o.owe > 1) { o.owe--; _b.set(d.x * sp + rnd(1.7), d.y * sp + rnd(1.4), d.z * sp + rnd(1.7)); this.M.lick(_a.copy(p).addScaledVector(_b, dt * Math.random()), _b, 0.72 * q, Math.min(0.5, 0.1 + p.distanceTo(end) / (h.reach * 1.75)), 1.3); }
            this.M.fire(p, _b.copy(d).multiplyScalar(1.5), 0.42 * q, 1.3, 1, 0.5);
            Lights.hold(o, p.clone().lerp(end, 0.5), 0xff7a34, 30, 10);
        }
        this.clashes.line(by, h, p, end, dt);
        if (o.tick <= 0) {
            o.tick = h.tick;
            if (on) { this.hit(by, who, h.dps * h.tick, el, { chain: o.chain, quiet: o.t > 0.6, dir: d.clone().setY(0) });  }
            this.tell(h, 'impact', el === 'water' ? 'breaks on them, and splashes' : 'clings, and burns');
            if ((o.drip += h.tick) >= 0.4) { o.drip = 0; if (el === 'water') this.splash('water', end, 0.5, 0.2, h); else { const f = this._foot(end); this.M.burn(f.x + rnd(0.4), f.z + rnd(0.4), 0.4, 2); this.story.stain(f, 'scorch', 1); } this.tell(h, 'aftermath', el === 'water' ? 'a puddle grows under them' : 'the ground under them burns'); }
        }
    }
    _foot(p) { return { x: p.x, y: Ground.height(p.x, p.z), z: p.z }; }
    letGo(o) { this.M.hoses.delete(o); this.M.hoses.delete(o.h); }

    // ---- being hit ------------------------------------------------------------------------------------------------

    /** `quiet`: another tick of the same thing (no combination, no flare). */
    hit(by, to, dmg, el, o = {}) {
        if (o.once) { if (o.once.has(to)) return; o.once.add(to); }                 // one of many side by side: whoever it is, once
        if (!to.alive || to.buried) return;
        if (o.tag && !o.tag.landed) { o.tag.landed = true; this.arena.onLanded?.(by); }
        if (to.guard) {
            dmg *= to.guard.cut * this.clashes.guard(to, el);
            if (!o.quiet) to.guard.lose?.();
            if (to.guard.thorns && !o.thorn && by.at(_a).distanceTo(to.at(_b)) < 4) this.hit(to, by, to.guard.thorns, to.guard.el, { thorn: true });
        }
        const from = o.chain && !o.chain.used && o.chain.from, is = o.sub || el, combo = from && pairOf(COMBOS, from, is);
        if (combo) {
            o.chain.used = true;
            this._combine(by, to, combo, el, from, is, o.power || 1);
        }
        if (!by.hero) dmg *= by.dmgK ?? 1;
        if (by.boost || to.boost) dmg = harm(by, to, dmg);
        // Struck while making a move, or on the way down: it is lost.
        if (!to.net && !o.quiet && !to.guard && dmg >= TEMPO.breaks && to.casting && !['guard', 'wall'].includes(to.casting.mv.kind)) { this.lose(to); this.arena.onRead?.(by, 'broke'); }
        if (to.ride && !to.net && !o.quiet && dmg >= RIDE.falls) { this.rides.off(to, 'knocked'); this.arena.onRead?.(by, 'broke'); }
        const dive = !to.net && !o.quiet && this.dives.find(d => d.by === to);
        if (dive && (dmg >= TEMPO.breaks || el === 'air')) { this.dives.splice(this.dives.indexOf(dive), 1); this.tell(dive.mv, 'clash', 'knocked out of the air'); to.posing = null; this.arena.onBlock?.(by, o.name || 'A blow', dive.mv, true); }
        // Crystals in them, and a blow of anything else: they break.
        if (to.gems?.n && !o.quiet && is !== 'crystal' && dmg >= 3 && !to.guard) dmg += this.subs.crack(by, to, o);
        const wet = is === 'lightning' && (to.wetT || 0) > 1.5; if (wet) dmg *= SHOCK.wet;
        dmg = this.states.blow(to, dmg, el, o);
        const was = to.hp;
        to.hurt(dmg, el, by);
        this.great.struck(to, dmg);
        if (!o.great) { if (this.great.fill(by, dmg / GREAT.full.dealt)) this.arena.onWill?.(by); if (this.great.fill(to, dmg / GREAT.full.taken)) this.arena.onWill?.(to); }
        if (!to.net) { this._grow(by, el, dmg); this._grow(to, el, dmg, true); }
        if (o.drain && !by.net && dmg > 0) { by.heal(dmg * o.drain); this._drunk(to, by); }
        if (by.boost?.drain && dmg > 0) by.heal(dmg * by.boost.drain);
        if (to.boost?.back && !o.thorn && !o.quiet && by.alive && by.at(_a).distanceTo(to.at(_b)) < BOOST.close) this.hit(to, by, dmg * to.boost.back, to.used || el, { thorn: true });
        if (o.up >= 5 && !to.guard) to.tossed = { by, t: this.M.t };
        if (o.dir && (o.push || o.up)) { if (o.push && !to.guard) to.shove = { x: o.dir.x * o.push * Math.min(1, 90 / to.body.mass), z: o.dir.z * o.push * Math.min(1, 90 / to.body.mass), t: 0.18 }; if (o.up) to.push(o.dir, 0, o.up); }
        if ((o.sticks || o.leash) && !to.guard) this.tricks.onto(by, to, o);
        if (o.trip && !to.guard) to.slowT = Math.max(to.slowT, o.trip);                        // taken low, at the legs
        this.states.after(to, by, el, o);
        if (wet && !o.quiet && !to.guard) this.states.hold(to, 'shocked', SHOCK.secs, { by });
        if (o.gems) this.subs.stick(by, to, o.gems);
        if (o.burn && !(to.guard?.el === 'water') && !(to.wetT > 0.5) && !to.held) to.burn = { by, t: o.burn, tick: 0.5 };
        if (el === 'water') { if (to.burn) this.story.steam(to.at(_a), 3); to.burn = null; }
        if (!o.quiet) { this.g.juice.flare(to.at(_a), SUBS[is]?.glow ?? LIT[el], 0.4 + dmg * 0.025); this.arena.onBlow?.(by, to, dmg, el, o); }
        this.arena.onHit?.(by, to, dmg, { quiet: !!o.quiet, was });
    }
    // A rope of it from them to you.
    _drunk(from, by) { const a = from.at(new THREE.Vector3()), h = new THREE.Vector3(); this.M.tube(Symbol('drain'), 0.55, (u, k, out) => { const v = Math.max(0, Math.min(1, k * 1.8 - 0.8 + u * 0.8)); return out.copy(a).lerp(by.at(h), v).setY(out.y + Math.sin(v * Math.PI) * 0.5); }, u => 0.15 * Math.sin(Math.min(1, u + 0.1) * Math.PI) + 0.02); }
    // Whoever lands a blow grows by it, and whoever takes it by some of it (Power.js).
    _grow(by, el, dmg, taken = false) {
        const was = rankOf(by.grew || 0);
        if (!taken) { const L = by.landed ||= {}; L[el] = (L[el] || 0) + dmg; }
        by.grew = (by.grew || 0) + dmg * (taken ? POWER.taken : 1);
        if (rankOf(by.grew) > was) this.arena.onRank?.(by, by.used || el, rankOf(by.grew));
    }
    _combine(by, to, c, el, from, is = el, power = 1) {
        const p = to.at(new THREE.Vector3()), foot = { x: p.x, y: Ground.height(p.x, p.z), z: p.z };
        to.paired = { by, name: c.name, els: [from, is], t: this.M.t };
        this.arena.onCombo?.(c.name, by, to, [from, is]);
        to.hurt(c.dmg * (by.hero ? 1 : by.dmgK ?? 1) * (by.boost?.pair || 1), el, by);
        // Held once, they can't be held again at once: two elements in turn would never let go.
        const S_ = this.states;
        if (c.freeze && S_.hold(to, 'frozen', c.freeze, { by })) this.g.juice.crystals(p, 18);
        if (c.daze) S_.blind(to, c.daze, name_(c));
        if (c.slow) { to.slowT = c.slow; to.mudT = STATE.mud.secs; to.wetT = 0; }
        if (c.up) to.push(_b.set(0, 0, 0), 0, c.up);
        if (c.lifts) S_.hold(to, 'tumble', STATE.tumble.most, { by });
        if (c.zone) this.zone(by, { ...c.zone, el: 'fire', lava: c.name === 'Lava', name: c.name }, p.x, p.z);
        if (c.r) for (const f of this.foes(by)) if (f !== to && f.at(_a).distanceTo(p) < c.r) { f.hurt(c.dmg * 0.6, el, by); if (c.daze) S_.blind(f, c.daze, name_(c)); }
        if (from in SUBS || is in SUBS) this.subs.combine(c, by, to, p, foot, power);
        const L = this.look, S = this.story, M = this.M;
        if (c.freeze) { L.crown('ice', p.x, p.z, 0.55, 7, 1.5, { hold: c.freeze }); L.crown('ice', p.x, p.z, 1.3, 11, 1, { wait: 0.07, hold: c.freeze }); M.pool(p.x, p.z, 2.2, { kind: 'ice', secs: MATTER.frost }); M.gust(p, 2.5, 4); }
        if (c.name === 'Firestorm') { S.column('fire', foot.x, foot.y, foot.z, 1.7, 7, 1.1); S.column('air', foot.x, foot.y, foot.z, 2.6, 5, 1.1); S.impact({}, 'fire', p, 2.4); this.sound('boom', 1, p); }
        if (c.name === 'Lava') { M.shatter(p, 12, 0.4, 6, null, 1); S.impact({}, 'fire', p, 1.4); this.sound('boom', 0.7, p); }
        if (c.name === 'Steam') { S.steam(p, 18); M.crown(foot, 1.6, 1.3); lens(p, 2.6, 0.03, { secs: 0.8, ring: true }); this.sound('hiss', 1, p); }
        if (c.name === 'Mud') { S.clash('mud', 'earth', 'water', p, 2); M.pool(p.x, p.z, 1.7, { kind: 'mud', secs: 6 }); }
        if (c.name === 'Sandstorm') { S.column('sand', foot.x, foot.y, foot.z, 2.4, 4.5, 1.3); M.shatter(p, 8, 0.22, 4); M.gust(p, 3.4, 7, null, this.arena.fighters); lens(p, 3, 0.05, { secs: 0.45, ring: true }); }
        if (by.hero || to.hero || by.human || to.human) { this.g.juice.shake(0.5, p); this.g.juice.stop('heavy', p); }
        Lights.flash({ x: p.x, y: p.y + 1, z: p.z }, SUBS[is]?.glow ?? LIT[el], 45, 12, 0.5);
        this.g.juice.flare(p, SUBS[is]?.glow ?? LIT[el], 1.4);
    }

    // ---- the world round the ring --------------------------------------------------------------------------------------

    _touch(entry, el, dmg, by, v) {
        const cause = by.hero ? 'player' : 'environment', thing = entry && this.g.interactables.things.find(t => t.entry === entry);
        if (entry?.data.column) this._wearColumn(entry, el === 'earth' ? dmg : dmg * 0.5);
        if (thing) this._element(thing, el, dmg, cause, v);
        const b = entry?.body;
        if (b && b.type === CANNON.Body.DYNAMIC) { b.wakeUp(); const k = dmg * 0.5 / (1 + b.mass / 15), l = Math.hypot(v.x, v.z) || 1; b.velocity.x += v.x / l * k; b.velocity.z += v.z / l * k; b.velocity.y += k * 0.3; }
    }
    // A column raised by the game's own Earth stands in the way like anything else, and breaks like anything else.
    _wearColumn(entry, dmg) {
        const c = this.g.works.columns.find(c => c.entry === entry);
        if (!c || c.state === 'sinking') return;
        this.M.shatter({ x: c.x, y: c.base + c.top * 0.7, z: c.z }, 3, 0.3, 3);
        if ((c.worn = (c.worn || 0) + dmg) < CLASH.column) return;
        this.M.shatter({ x: c.x, y: c.base + c.top * 0.5, z: c.z }, 14, 0.5, 4); this.story._dust(c, 12, 2);
        this.g.works._sink(c);
    }
    _element(thing, el, dmg, cause, v = null) {
        const fire = this.g.fire;
        if (el === 'fire' && fire.flammables.has(thing) && dmg > 5) fire.ignite(thing, cause);
        if (el === 'water' && fire.isBurning(thing)) fire.douse(thing, cause);
        const piece = thing.entry?.data.piece, owner = thing.entry?.data.owner;
        if (piece && !piece.broken && owner?.wear && el !== 'fire') owner.wear(piece, dmg * (el === 'earth' ? 3 : 1.2), cause, v ? new THREE.Vector3(v.x, 1, v.z).setLength(5) : undefined);
    }
    // Everything loose, and everything that burns or breaks, where `inside` says.
    _area(by, mv, inside, from, d = null, kind = null, met = null) {
        this.clashes.area(by, mv, inside, d, kind, met);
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
        if (el === 'fire') { this.M.lick(p, o.vx !== undefined ? _w.set(o.vx, o.vy, o.vz) : v, 0.3 * k, 0.3); if (Math.random() < 0.4) this.P.ember?.spawn({ ...o, max: 0.6, s0: 0.08, s1: 0.02 }); }
        else if (el === 'water') { this.P.drop?.spawn({ ...o, max: 0.6, s0: 0.17 * k, s1: 0.07 }); if (Math.random() < 0.35) this.P.mist?.spawn({ ...o, max: 0.6, s0: 0.3 * k, s1: 0.9 * k }); }
        else if (el === 'earth') { if (Math.random() < 0.5) this.P.chip?.spawn({ ...o, vy: o.vy + 2, max: 0.7, s0: 0.17 * k, s1: 0.12 }); else this.P.dust?.spawn({ ...o, max: 0.8, s0: 0.3 * k, s1: 0.9 * k }); }
        else if (el === 'ice') this.P.mist?.spawn({ ...o, max: 0.7, s0: 0.3 * k, s1: 0.8 * k, c0: 0xc8f4ff });
        else this.P.streak?.spawn({ ...o, max: 0.35, s0: 0.32 * k, s1: 0.1 });
    }
    /** It gets there: Stories.impact, with its sound. */
    splash(el, p, r, k, mv = null, o = {}) {
        this.story.impact(mv, el, p, r, o);
        this.sound({ fire: 'whoosh', water: 'splash', earth: 'thump', air: 'gust', ice: 'freeze' }[el], k, p);
    }

    // ---- per frame ---------------------------------------------------------------------------------------------------------

    // Up too long, by whatever it was: down (ALOFT).
    _aloft(f, dt) {
        const b = f.body, p = b.position;
        if (this.arena.field && (f.hero ? !this.arena.on || f.player.gliding : f.c.sp.flies || f.c.sp.behaviour === 'flyer')) { f.aloftT = 0; return; }          // (the story's sky is for flying in)
        if (f.net || !f.alive || f.ride || f.buried || f.player?.climb || f.height < 0.4 || this.great.holds(f) || Ground.water(p.x, p.z)?.level > p.y - f.radius || Physics.supported(b)) { f.aloftT = 0; return; }
        if ((f.aloftT = (f.aloftT || 0) + dt) < ALOFT.most) return;
        f.hangT = 0; if (f.hero && this.g.glide) this.g.glide.barred = true;
        b.velocity.y = Math.min(b.velocity.y, -ALOFT.down);
    }
    // Come down on somebody: a step off their shoulders, to the side they are already on. (Nothing moves a body that stands on another, so they stayed
    // there, half a man up, for as long as the other stood still; and only pushed, the one drags the other along.)
    _perched(f, dt) {
        const p = f.body.position, v = f.body.velocity;
        if (f.net || !f.alive || f.wild || f.rush || f.ride || f.held || f.casting || f.height < 0.2) { f.off = null; return; }
        if (!f.off) for (const q of this.arena.fighters) {
            if (q === f || !q.alive || q.body.position.y > p.y - 0.25 || p.distanceTo(q.body.position) > f.radius + q.radius + 0.08) continue;
            const x = p.x - q.body.position.x, z = p.z - q.body.position.z, d = Math.hypot(x, z);
            f.off = d < 0.05 ? { x: -Math.sin(f.facing), z: -Math.cos(f.facing), t: 0.3 } : { x: x / d, z: z / d, t: 0.3 };
            v.y = Math.max(v.y, ALOFT.hop); break;
        }
        if (!f.off) return;
        const out = v.x * f.off.x + v.z * f.off.z; if (out < ALOFT.off) { v.x += f.off.x * (ALOFT.off - out); v.z += f.off.z * (ALOFT.off - out); }
        if ((f.off.t -= dt) <= 0) f.off = null;
    }
    /** Just before physics: whoever a move is carrying goes where it says. */
    before(dt) {
        for (const f of this.arena.fighters) {
            if (!f.alive) { f.rush = f.shove = f.casting = null; continue; }
            const c = f.casting, v = f.body.velocity;
            // Winding up: the feet slow, and in the air the element holds them there a moment.
            if (c && !f.held) { const k = Math.exp(-(f.height > 0.4 ? 3 : 6) * dt); v.x *= k; v.z *= k; if (f.height > 0.4 && v.y < -1 && (c.mv.dive || c.mv.kind === 'rain')) v.y = -1; }
            if (f.hangT > 0 && !f.ride) { f.hangT -= dt; if (v.y < -1 && !this.dives.some(d => d.by === f)) { v.y = -1; if (f.hero) f.vitals._vy = 0; } }
            if (f.bendT > 0) { f.bendT -= dt; if (f.height > 0.4) Steer.body(f, f.bend, f.bendTo, dt); }
            if (f.ride) continue;
            if (f.rush) this._rushing(f, dt);
            else if (f.shove) { f.body.velocity.x = f.shove.x; f.body.velocity.z = f.shove.z; if ((f.shove.t -= dt) <= 0) f.shove = null; }
        }
        this.rides.before(dt);
        this.states.before(dt);
        this.chains.before(dt); this.great.before(dt);
        for (const d of this.dives.slice()) {
            d.t += dt;
            // On somebody's head, or a wall's top: that's the landing. Not one still frame, though: physics steps at 60 and a phone may draw at 120.
            const y = d.by.body.position.y;
            d.stuck = d.dt === undefined || d.y - y >= d.dt * 3 ? 0 : d.stuck + d.dt; d.y = y; d.dt = dt;            // how far it fell, against the frame it fell in: the last one, not this
            const stopped = !d.by.net && d.t > 0.06 && d.stuck > 0.04;
            if (this.above.dive(d, d.above ?? y)) { this.dives.splice(this.dives.indexOf(d), 1); continue; }
            d.above = y;
            this._diving(d, dt);
            d.by.body.velocity.set(d.by.body.velocity.x * 0.7, -17, d.by.body.velocity.z * 0.7);
            Steer.body(d.by, d.mv.bend, d.by.bendTo, dt * 2);
            if (d.by.hero) d.by.vitals._vy = 0;                       // the element takes the landing
            if (d.by.height < 0.35 || stopped || d.t > 1.2 || !d.by.alive) { this.dives.splice(this.dives.indexOf(d), 1); d.by.body.velocity.y = 0; if (d.by.alive) this._burst(d.by, { ...d.mv, dive: false, fell: true }); }
        }
        this.tricks.before(dt);
        for (const f of this.arena.fighters) { this._perched(f, dt); this._aloft(f, dt); }                 // last: nothing after it holds anybody up
    }
    update(dt) {
        for (const l of this.later.slice()) if ((l.t -= dt) <= 0) { this.later.splice(this.later.indexOf(l), 1); l.fn(); }
        this.M.begin(); this.subs.begin();
        for (const f of this.arena.fighters) if (f.casting && !f.held && (f.casting.t -= dt) <= 0) this._release(f);
        this.take.update(dt); this._shots(dt); this.clashes.update(); this._sweepsOn(dt); this._wavesOn(dt); this._zonesOn(dt); this._wallsOn(dt); this.drawn.update(dt); this.tricks.update(dt); this.above.update(dt); this._guardsOn(dt);
        for (const r of this.ropes) { r.t += dt; const k = r.t / r.secs; for (let i = 0; i < 15 && k < 1; i++) { r.at((i + 1) / 15, k, _a); r.at(i / 15, k, _b); this.M.fire(_a, _b.sub(_a).multiplyScalar(1.3).add(_s.set(0, 0.12, 0)), r.w * (1.1 - i / 26), 1.2, Math.min(1, (1 - k) * 2.5), i * 0.07); } }
        this.ropes = this.ropes.filter(r => r.t < r.secs);
        this.rides.update(dt); this.great.update(dt); this.story.bodies(dt); this.states.update(dt); this.subs.update(dt);
        this.look.update(dt);
        for (const f of this.arena.fighters) {
            f.tick(dt);
            if (!f.burn || !f.alive) continue;
            f.burn.t -= dt; f.burn.tick -= dt;
            if (f.burn.tick <= 0) { f.burn.tick = 0.5; const k = f.burn.by.hero ? 1 : f.burn.by.dmgK ?? 1; f.hurt(1.5 * k, 'fire', f.burn.by); this.arena.onHit?.(f.burn.by, f, 1.5 * k, { quiet: true }); }
            if (f.burn.t <= 0) f.burn = null;
        }
        this.arena.stage?.draw(this.M);
        this.M.end(dt, this.arena.fighters.filter(f => f.alive && f.height < 0.3).map(f => ({ x: f.body.position.x, z: f.body.position.z, v: Math.hypot(f.body.velocity.x, f.body.velocity.z) })));
    }
    // Coming down on it: the element round them as they fall.
    _diving(d, dt) {
        const p = d.by.at(new THREE.Vector3()), M = this.M, el = d.mv.el;
        this.tell(d.mv, 'travel', 'falls, wrapped in it');
        if (el === 'fire') for (let i = 0; i < 4; i++) M.lick({ x: p.x + rnd(0.4), y: p.y - 0.6, z: p.z + rnd(0.4) }, _b.set(rnd(1), 6, rnd(1)), 0.7, 0.3, 1.2);
        else if (el === 'earth') { if (Math.random() < dt * 60) M.chunk({ x: p.x + rnd(0.7), y: p.y - 0.5, z: p.z + rnd(0.7) }, _b.set(rnd(1), -12, rnd(1)), 0.1 + Math.random() * 0.1); }
        else for (let i = 0; i < 4; i++) this.P.streak?.spawn({ x: p.x + rnd(0.8), y: p.y + rnd(0.8), z: p.z + rnd(0.8), vx: 0, vy: 9, vz: 0, max: 0.25, s0: 0.3, s1: 0.08 });
        lens(p, 1.4, 0.02);
    }
    /** Everything in the air and on the ground, gone: a new round. */
    /** A lesson's next step: nothing more falls from the last one, and no wall of it is in the way. */
    tidy(but) {
        this.later.length = 0; this.shots = this.shots.filter(s => s.by === but);
        for (const w of this.walls) w.t = Math.max(w.t, w.mv.secs - 0.2);
    }
    clear() {
        for (const l of [this.waves, this.zones, this.walls, this.guards]) { for (const q of l) { if (q.mesh) this.root.remove(q.mesh); if (q.entry) Physics.remove(q.entry); if (q.lid) Physics.remove(q.lid); } l.length = 0; }
        for (const c of this.steps || []) { Physics.remove(c.entry); this.g.works.scene.remove(c.mesh); const i = this.g.works.columns.indexOf(c); if (i >= 0) this.g.works.columns.splice(i, 1); }
        this.steps = [];
        this.take.clear(); this.drawn.clear(); this.tricks.clear(); this.subs.clear(); this.states.clear(); this.great.clear(); this.rides.clear(); this.chains.clear(); this.sweeps.length = this.veils.length = 0;
        this.look.clear(); this.M.clear(); this.story.clear();
        this.ropes.length = 0;
        this.shots.length = this.later.length = this.dives.length = 0;
        for (const f of this.arena.fighters) { f.guard = f.rush = f.shove = f.burn = f.charge = f.posing = f.casting = f.last = f.used = f.made = f.bend = null; f.hangT = f.bendT = 0; f.restT = f.counterT = f.quickT = 0; f.breath = 1; f.winded = false; }
    }
    dispose() {
        this.clear();
        this.look.dispose(); this.great.dispose(); this.subs.dispose(); this.M.dispose();
        this.root.parent?.remove(this.root);
        for (const m of this.materials) m.dispose();
        for (const m of Object.values(this.shotMesh)) m.geometry.dispose();
    }
}
