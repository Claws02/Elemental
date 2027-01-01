// ============================================================
// WIRE — one fight on several phones: what each says of its own, and what it does with what it hears
// ============================================================
//
// Every phone runs the whole fight. What crosses between them is small: where
// each one stands (12 times a second), and what they do, as they do it.
// Whoever is fought from another phone is one more Fighter here (Rival), and
// Moves.js casts for them exactly as it does for a bot.
//
// The rule that keeps several copies of one fight honest: EACH PHONE DECIDES
// WHAT HAPPENS TO ITS OWN. If your wall stopped it on your screen, it was
// stopped. Your health, what holds you, what you turned back: your phone says,
// the others believe it. What you see your own moves do to them is only a
// picture until their phone answers, a moment later. The computer's fighters
// in a tournament are somebody's own too: the phone that runs them (Tourney.js).
//
// Versus.js (a duel) and Tourney.js (a tournament) are Wires. Each says how its
// words travel (`_say`), and who somebody is (`_who`). Words, of fighter f, some at somebody (→):
//     v  a number for each of data/looks.js FIGHTER       what I look like, as a round begins (MyLook.js)
//     s  ms, x, y, z, vx, vy, vz, facing, hp, flags     where I am (FLAG)
//     c  'el.motion.stance', power, wind, dx, dz        → a move begun
//     o  el, power  ·  q                                → a held one begun · let go
//     r  el  ·  r                                       → carried by my element · off it
//     h  el, harm, hp                                   → you hurt me
//     g  kind, secs, dx, dz  ·  f how                     something holds me · I am free
//     l                                                   my move was knocked out of my hands
//     t  name, x, y, z, vx, vy, vz                      → I turned your shot
//     T  name, wave, x, y, z  ·  m  x, y, z  ·  L  how, x, y, z    → I have hold of your shot or wave · where I lead it · let go (Take.js)
//     w  move id, power, ax, az, bx, bz                   one more step of the wall or ice I draw (Drawn.js)
//     S  which, dx, dz                                    a standing stone comes down, that way (Topple.js)
//     b  x, y, on                                         where my thumb leads what I sent
//     B  x, z                                            I am back, there (Battle.js)
//     G  el, power, x, z, fx, fz  ·  P  x, z  ·  E  x, z  ·  X  mine, yours     → a great move (Great.js): begun · where it is · let go (or lost) · how two of them met
// ============================================================
import { THREE } from '../engine/lib.js';
import { ELEMENT } from '../art/Palette.js';
import { NET } from '../data/net.js';
import { HOLDS, MOVES, RIDES, ROUND } from '../data/training.js';
import { CreatureFighter } from './Fighters.js';
import { wear } from './Flask.js';
import { dress } from '../creatures/Creatures.js';
import { fighter, fighterLook } from '../data/looks.js';
import { clean } from './Swing.js';
import { draws } from './Drawn.js';
import { scale } from './Power.js';

const FLAG = { wet: 1, mud: 2, burn: 4, root: 8, blind: 16, held: 32 };
export const FROM = ['fire', 'earth', 'water', 'air'];
const HOLDING = ['frozen', 'clay', 'floored', 'tumble', 'shocked'];
const _a = new THREE.Vector3(), _q = {};
export const num = (v, most = 200) => Number.isFinite(v) ? Math.max(-most, Math.min(most, v)) : 0;
export const r2 = v => Math.round(v * 100) / 100;
export const now = () => performance.now() / 1000;

/** Somebody on another phone: a Wielder with no mind, moved by what their phone says, and hurt only by what it says. */
export class Rival extends CreatureFighter {
    constructor(c, els, name = null, side = 'rival') {
        super(c, name || (els.length === 4 ? 'Rival: all four' : `Rival: ${els.map(e => ELEMENT[e].name).join(', ')}`), side);
        this.net = true; this.power = 1; this.path = []; this.lag = null; this.holding = null;
        this.bend = null; this.led = false; this.goal = null; this.early = []; this.heard = now();          // their thumb; and words that came sooner than what they are about
        c.mind = () => {};
        c.react = () => null;                                    // nothing here can hurt them
        c.daze = () => {};
        // A shove is theirs to feel.
        Object.defineProperty(this, 'shove', { get: () => null, set: () => {} });
    }
    push() {}
    hurt(amount) { if (amount > 3) { this.c.flash = 0.15; if (amount > 6) this.c.model.anim.flinch(); } }
    heal() {}
    /** As they made themselves. The stone at their belt, and the veins, say which element is in their hands. */
    dress(a) { dress(this.c, a ? fighterLook(a) : this.c.sp.person); wear(this.rig); this.worn = !!a; }
    glow(dt, t) { const k = this.casting?.mv.el || this.holding?.el || this.posing?.el || this.el; if (FROM.includes(k)) this.rig.setElement(k, { active: this.casting || this.holding ? 1 : 0.2 }); this.rig.glow(dt, t); }
    /** Heard where they are, by their own clock (ms). */
    hear(q) {
        const at = q[1] / 1000, off = now() - at;
        // The quickest word so far says how far apart the clocks are; it creeps back up, in case the line gets slower.
        this.lag = this.lag === null ? off : Math.min(off, this.lag + 0.002);
        this.path.push({ t: at, x: num(q[2]), y: num(q[3]), z: num(q[4]), vx: num(q[5], 40), vy: num(q[6], 40), vz: num(q[7], 40), f: num(q[8], 7) });
        if (this.path.length > 30) this.path.shift();
        this.c.hp = Math.max(0.5, num(q[9], 100));
        const F = num(q[10], 63) | 0;
        this.wetT = F & FLAG.wet ? Math.max(this.wetT, 1.8) : Math.min(this.wetT, 1); this.mudT = F & FLAG.mud ? 0.6 : 0;
        this.rootT = F & FLAG.root ? 0.4 : 0; this.blindT = F & FLAG.blind ? 0.4 : 0;
        if (!(F & FLAG.burn)) this.burn = null; else this.burn ||= { by: this, t: 1, tick: 9 };
        this.free = !(F & FLAG.held);
    }
    /** Where they were, NET.behind ago. */
    place(out) {
        const P = this.path;
        if (!P.length) return null;
        const t = now() - this.lag - (this.behind ?? NET.behind);
        let i = P.length - 1;
        while (i > 0 && P[i].t > t) i--;
        const a = P[i], b = P[i + 1];
        if (i > 1) P.splice(0, i - 1);
        if (b && b.t > a.t) { const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))), turn = Math.atan2(Math.sin(b.f - a.f), Math.cos(b.f - a.f)); return Object.assign(out, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, f: a.f + turn * k, vy: a.vy + (b.vy - a.vy) * k }); }
        const on = Math.max(0, Math.min(0.25, t - a.t));               // nothing newer: a little further the same way
        return Object.assign(out, { x: a.x + a.vx * on, y: a.y, z: a.z + a.vz * on, f: a.f, vy: 0 });
    }
}

const _told = () => ({ sentAt: 0, sent: null, lead: null, bentAs: 'off', bentAt: 0, leadAt: 0, leadTo: null, greatAt: 0, owed: null });

export class Wire {
    constructor(arena) {
        this.a = arena; this.fighting = false; this.count = 0;
        this.gone = []; this.seen = [];
        this.hooks = [];
    }
    get me() { return this.a.hero; }
    /** Everybody fought from another phone. */
    get rivals() { return this.a.fighters.filter(f => f.net); }
    /** Everybody this phone answers for. */
    get own() { return this.a.fighters.filter(f => !f.net); }
    /** Not begun yet: three, two, one. */
    get waiting() { return this.fighting && this.count > 0; }
    /** A new round: nothing told, nothing heard. */
    fresh() { this.gone = []; this.seen = []; for (const f of this.a.fighters) f.told_ = _told(); }
    /** What `f` really loses, and to whom: owed to whoever did it, and said with the next frame. */
    watch(f) {
        const hurt = f.hurt, hp = () => f.hero ? this.a.g.vitals.health : f.hp * 100;
        f.hurt = (amount, el, by) => { const was = hp(); hurt.call(f, amount, el, by); const lost = was - hp(); if (lost > 0.01 && by) f.lastBy = by; if (by?.net && this.fighting && lost > 0.01) { const O = (f.told_ ||= _told()).owed ||= new Map(), q = O.get(by) || {}; q[el] = (q[el] || 0) + lost; O.set(by, q); } };
        this.hooks.push(() => { f.hurt = hurt; });
    }
    unhook() { this.hooks.forEach(h => h()); this.hooks = []; }

    // ---- what our own do, told -----------------------------------------------------------------------------------

    say(f, to, ...x) { if (this.fighting) this._say(f, to, x); }
    cast(id, dir, way = 1, g = null, f = this.me, to = this.a.target) { const c = f.casting; this._where(f, true); this.say(f, to, 'c', id, r2(c?.mv.power || 1), r2(c?.of ?? 0), dir ? r2(dir.x) : 0, dir ? r2(dir.z) : 0, way, ...(g ? [r2(g.w), r2(g.s), r2(g.l)] : [])); }
    /** Where a thumb leads what it sent: when it changes, no oftener than NET.bend (what came sooner is said by the next frame: tellAll). */
    bent(B, f = this.me) { const T = f.told_ ||= _told(); T.lead = B; const t = now(), k = B.on ? `${Math.round(B.x * 8)},${Math.round(B.y * 8)}` : 'off'; if (k === T.bentAs || (B.on && T.bentAs !== 'off' && t - T.bentAt < NET.bend)) return; T.bentAs = k; T.bentAt = t; this.say(f, null, 'b', r2(B.x), r2(B.y), B.on ? 1 : 0); }
    /** A great move: begun where, facing which way; let go where; or lost. */
    great(G) { const f = G.by; this._where(f, true); this.say(f, G.target, 'G', G.el, r2(G.mv.power), r2(G.C.x), r2(G.C.z), r2(G.f.x), r2(G.f.z)); (f.told_ ||= _told()).greatAt = now(); }
    greatEnd(G, f = G?.by || this.me) { if (G) this.say(f, null, 'E', r2(G.P.x), r2(G.P.z)); else this.say(f, null, 'E'); }
    met(a, b, r) { const f = this.judge(a.by, b.by); this.say(f, f === a.by ? b.by : a.by, 'X', r2(f === a.by ? r.a : r.b), r2(f === a.by ? r.b : r.a)); }
    held(o) { if (o) this.say(this.me, this.a.target, 'o', o.el, r2(o.h.power || 1)); else this.say(this.me, null, 'q'); }
    ride(r, f = this.me) { if (r) this.say(f, r.target, 'r', r.el, r2(r.mv.power)); else this.say(f, null, 'r'); }
    gripped(h, f = this.me) { this.say(f, null, 'g', h.kind, r2(h.secs), r2(-h.axis.z), r2(h.axis.x)); }
    freed(how, f = this.me) { this.say(f, null, 'f', how); }
    lost(f = this.me) { this.say(f, null, 'l'); }
    turned(s, f = this.me) { this.say(f, s.to, 't', s.mv.name, ...[s.p.x, s.p.y, s.p.z, s.v.x, s.v.y, s.v.z].map(r2)); }
    took(G) { const p = this.a.moves.take.at(G, _a); this.say(G.by, G.back, 'T', G.q.mv.name, G.wave ? 1 : 0, r2(p.x), r2(p.y), r2(p.z)); }
    /** Where a thumb leads it: no oftener than NET.bend. */
    leads(G, must = false) { const T = G.by.told_ ||= _told(), t = now(), p = G.goal; if (!must && (t - T.leadAt < NET.bend || (T.leadTo && T.leadTo.distanceTo(p) < 0.25))) return; T.leadAt = t; (T.leadTo ||= new THREE.Vector3()).copy(p); this.say(G.by, null, 'm', r2(p.x), r2(p.y), r2(p.z)); }
    tookOff(G, how) { if (how === 'gone') return; const p = this.a.moves.take.at(G, _a); this.say(G.by, null, 'L', how, r2(p.x), r2(p.y), r2(p.z)); }
    piece(mv, a, b, f = this.me) { this.say(f, null, 'w', mv.id, r2(mv.power || 1), r2(a.x), r2(a.z), r2(b.x), r2(b.z)); }
    topple(i, d, f = this.me) { this.say(f, null, 'S', i, r2(d.x), r2(d.z)); }
    _where(h = this.me, must = false) {
        const T = h.told_ ||= _told(), b = h.body, p = b.position, v = b.velocity, t = now();
        const F = (h.wetT > 1.5 ? FLAG.wet : 0) | (h.mudT > 0 ? FLAG.mud : 0) | (h.burn ? FLAG.burn : 0) | (h.rootT > 0 ? FLAG.root : 0) | (h.blindT > 0 ? FLAG.blind : 0) | (h.held ? FLAG.held : 0);
        const q = [p.x, p.y, p.z, v.x, v.y, v.z, Math.atan2(Math.sin(h.facing), Math.cos(h.facing)), h.hero ? this.a.g.vitals.health : h.hp * 100].map(r2), key = q.concat(F).map((n, i) => i < 8 ? n.toFixed(1) : n).join();
        if (!must && t - T.sentAt < (key === T.sent ? NET.idle : NET.send)) return;
        T.sentAt = t; T.sent = key;
        this.say(h, null, 's', Math.round(t * 1000), ...q, F);
    }

    // ---- what they did -------------------------------------------------------------------------------------------

    /** `x`, from fighter `f` (somebody else's), at `to`. `again`: kept from before, tried once more. → false: still too soon */
    _do(x, f = this.rival, to = this.a.hero, again = false) {
        const A = this.a, m = A.moves;
        // Whoever it was meant for has been beaten on this screen already: it still flies, and may meet somebody else.
        if (!to?.alive && ['c', 'o', 'G', 'r'].includes(x[0])) to = A.nearest(f) || A.hero; to ||= A.hero;
        switch (x[0]) {
            case 's': f.heard = now(); f.hear(x); break;
            case 'v': this._worn(f, x.length > 1 ? fighter(x.slice(1)) : null); break;
            case 'c': {
                const [el, motion, stance] = String(x[1]).split('.'), L = FROM.includes(el) && Object.hasOwn(MOVES[el], String(motion)) ? MOVES[el][motion] : null, mv = L && motion === 'up' && stance === 'ride' ? { ...RIDES[el].end, id: x[1] } : L && Object.hasOwn(L, stance) ? L[stance] : null;
                if (!mv || !to.alive || !f.alive) return;
                f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1));
                if (f.casting) m._release(f);                                   // the last one's wind-up was all but over
                f.rush = null; m.rides.off(f, 'lost');
                const dir = x[4] || x[5] ? new THREE.Vector3(num(x[4], 1), 0, num(x[5], 1)).normalize() : null;
                m.cast(f, mv, to, { dir, way: x[6] === -1 ? -1 : 1, swing: x.length > 7 ? clean({ w: x[7], s: x[8], l: x[9] }) : null, bend: f.bend = { x: 0, y: 0, on: !!f.led }, wind: Math.max(0, Math.min(1, num(x[3])) - (f.behind ?? NET.behind) / 2) });
                break;
            }
            case 'o': if (!Object.hasOwn(HOLDS, x[1]) || !to.alive) return; this._drop(f); f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1)); f.holding = m.hold(f, HOLDS[x[1]], x[1], to, f.bend = { x: 0, y: 0, on: !!f.led }); break;
            case 'b': { const B = f.bend; f.led = !!x[3]; if (B) { B.on = f.led; B.x = B.on ? num(x[1], 1) : 0; B.y = B.on ? num(x[2], 1) : 0; } break; }
            case 'q': this._drop(f); break;
            case 'G': {
                if (!FROM.includes(x[1]) || !to.alive || !f.alive) return;
                { const was = m.great.of(f); if (was) m.great.lose(was, 'lost'); }
                this._drop(f); if (f.casting) m._release(f); m.rides.off(f, 'lost'); f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1));
                m.great.start(f, x[1], to, f.bend = { x: 0, y: 0, on: true }, { x: num(x[3], 30), z: num(x[4], 30), fx: num(x[5], 1), fz: num(x[6], 1) || 0.01 });
                break;
            }
            case 'P': { const G = m.great.of(f); if (G) G.told = { x: num(num(x[1], 40) - G.P.x, 12), z: num(num(x[2], 40) - G.P.z, 12) }; break; }
            case 'E': { const G = m.great.of(f); if (G) { if (x.length > 2) m.great.let(G, { x: num(x[1], 40), z: num(x[2], 40) }); else m.great.lose(G, 'lost'); } break; }
            // The two of them met, as the first of the two saw it: what is left of theirs, and of the other's.
            case 'X': { const G = m.great.of(f), O = m.great.of(to), k = v => Math.max(0, Math.min(1, num(v))); if (G && O && this.judge(f, to) === f) m.great.crash(G, O, { a: k(x[1]), b: k(x[2]) }); break; }
            case 'r': m.rides.off(f, 'lost'); if (FROM.includes(x[1]) && f.alive) { f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1)); m.rides.start(f, x[1], to); } break;
            case 'h': {
                if (!FROM.includes(x[1])) return;
                const harm = num(x[2], 100);
                if (harm <= 0) return;
                f.c.hp = Math.max(0.5, num(x[3], 100));
                if (!to.net) m._grow(to, x[1], harm / ROUND.toll); A.panel.hurt(f);
                break;
            }
            case 'g': if (HOLDING.includes(x[1])) { this._drop(f); m.states.hold(f, x[1], Math.max(0.1, Math.min(4, num(x[2]))), { dir: { x: num(x[3], 1), z: num(x[4], 1) }, by: to, told: true }); } break;
            case 'f': m.states.free(f, ['thawed', 'shattered', 'melted', 'bent', 'broke free', 'up'].includes(x[1]) ? x[1] : 'up', null, true); break;
            case 'l': m.lose(f); break;
            // They have hold of ours: it goes where their thumb goes, on this screen too.
            case 'T': {
                const at = _a.set(num(x[3], 60), num(x[4], 60), num(x[5], 60)).clone(), wave = !!x[2], q = this._thrown(to, x[1], at, wave);
                if (!q) { if (!again) f.early.push({ x, to, at: now() }); return false; }
                q.dead = false;
                if (wave) { if (!m.waves.includes(q)) { m.waves.push(q); if (q.mesh) m.root.add(q.mesh); } q.x = at.x; q.z = at.z; } else { if (!m.shots.includes(q)) m.shots.push(q); q.p.copy(at); q.was.copy(at); }
                const G = m.take.start(f, q, wave); if (f.goal && now() - f.goal.at < 0.5) G.goal.copy(f.goal.p);
                break;
            }
            case 'm': { const G = m.take.of(f), p = new THREE.Vector3(num(x[1], 60), num(x[2], 60), num(x[3], 60)); f.goal = { p, at: now() }; if (G) G.goal.copy(p); break; }
            case 'L': { f.early = f.early.filter(q => q.x[0] !== 'T'); const G = m.take.of(f); if (G) { const p = _a.set(num(x[2], 60), num(x[3], 60), num(x[4], 60)); if (G.wave) { G.q.x = p.x; G.q.z = p.z; } else G.q.p.copy(p); m.take.let(G, x[1] === 'lost' ? 'lost' : 'let'); } break; }
            case 'w': {
                const [el, motion, stance] = String(x[1]).split('.'), L = FROM.includes(el) && Object.hasOwn(MOVES[el], String(motion)) ? MOVES[el][motion] : null, mv = L && Object.hasOwn(L, stance) ? L[stance] : null;
                if (!mv || !draws(mv) || !f.alive) return;
                const a = { x: num(x[3], 40), z: num(x[4], 40) }, b = { x: num(x[5], 40), z: num(x[6], 40) }; if (Math.hypot(b.x - a.x, b.z - a.z) > 3) return;
                m.drawn.piece(f, { ...scale(mv, Math.max(0.5, Math.min(3, num(x[2]) || 1))), el, id: x[1] }, a, b, m.walls.filter(w => w.by === f && !w.line && w.mv.el === el).pop() || null);
                break;
            }
            case 'S': { const i = num(x[1]) | 0, d = new THREE.Vector3(num(x[2], 1), 0, num(x[3], 1)); if (A.topple.posts[i] && d.lengthSq() > 0.1) A.topple.fell(f, i, d.normalize()); break; }
            case 't': {
                // Ours, sent back by them: the nearest of that name, from where they had it.
                const at = _a.set(num(x[2]), num(x[3]), num(x[4])).clone(), s = this._thrown(to, x[1], at);
                if (!s) { if (!again) f.early.push({ x, to, at: now() }); return false; }      // not thrown yet on this screen, the slower of the two: kept till it is (update)
                if (!m.shots.includes(s)) m.shots.push(s);
                s.dead = false; s.p.copy(at); s.was.copy(at); s.wall = null; s.life = Math.max(s.life, 2.2);
                f.told = true; m._turn(s, f); f.told = false;
                s.v.setLength(Math.min(60, Math.hypot(num(x[5]), num(x[6]), num(x[7])) || s.v.length()));
                break;
            }
        }
    }
    // The one of `by`'s they mean: of that name, the nearest to where they had it; or, over already on this screen, the last one of that name.
    _thrown(by, name, at, wave = false) {
        const m = this.a.moves, d = q => wave ? Math.hypot(q.x - at.x, q.z - at.z) : q.p.distanceTo(at); let s = null;
        for (const q of wave ? m.waves : m.shots) if (q.by === by && q.mv.name === name && (!s || d(q) < d(s))) s = q;
        s ||= this.gone.filter(q => q.by === by && q.mv.name === name && !q.p === wave).pop() || null;
        if (s) this.gone = this.gone.filter(q => q !== s);
        return s;
    }
    _drop(f) { if (f?.holding) { this.a.moves.letGo(f.holding); f.holding = null; } }
    _worn(f, a) { f.dress(a); }
    /** Of two whose great moves meet, whose phone says how it went: the lower seat's. */
    judge(a, b) { return this._seat(a) < this._seat(b) ? a : b; }

    // ---- every frame ------------------------------------------------------------------------------------------------

    /** Just before physics, after everything else has had its say: they go where they went. */
    before(dt) {
        if (dt > 0) for (const f of this.rivals) {
            const q = f.place(_q);
            if (!q || f.beaten) continue;
            const p = f.body.position, v = f.body.velocity, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, far = Math.hypot(dx, dy, dz), k = Math.min(1 / dt, 14);
            f.body.wakeUp();
            if (far > NET.snap) { p.set(q.x, q.y, q.z); v.set(0, 0, 0); }
            else { v.x = num(dx * k, NET.top); v.z = num(dz * k, NET.top); v.y = Math.abs(dy) < 0.06 && Math.abs(q.vy) < 1 ? v.y : num(dy * k, NET.top); }
            f.c.facing = q.f;
        }
    }
    /** What has happened to our own since the last frame, told. */
    tellAll() {
        const A = this.a, t = now();
        for (const f of this.own) {
            const T = f.told_ ||= _told();
            if (T.owed) { for (const [by, all] of T.owed) for (const [el, d] of Object.entries(all)) this.say(f, by, 'h', el, r2(d), r2(f.hero ? A.g.vitals.health : f.hp * 100)); T.owed = null; }
            if (T.lead) { this.bent(T.lead, f); if (!T.lead.on) T.lead = null; }
            this._where(f);
            const G = A.moves.great.of(f); if (G && G.phase === 'led' && t - T.greatAt > 0.25) { T.greatAt = t; this.say(f, null, 'P', r2(G.P.x), r2(G.P.z)); }
            if (!f.hero) { const g = A.moves.take.of(f); if (g) this.leads(g); }          // (a thumb says it as it goes: Training._leads)
        }
    }
    /** What we have heard, and what of it still waits. `over`: the round is. */
    hearAll(dt, over) {
        const A = this.a, m = A.moves, t = now();
        // What has just gone: somebody may yet say they turned it.
        this.gone = this.gone.filter(s => t - s.goneAt < NET.recall);
        for (const s of this.seen) if (!m.shots.includes(s) && !m.waves.includes(s) && !this.gone.includes(s)) { s.goneAt = t; this.gone.push(s); }
        this.seen = [...m.shots, ...m.waves];
        for (const f of this.rivals) {
            f.glow(dt, t);
            f.early = f.early.filter(q => t - q.at < NET.recall && this._do(q.x, f, q.to, true) === false);
            if (f.holding) { if (f.alive && !f.held && !over && f.holding.target.alive) m.holding(f.holding, dt); else this._drop(f); }
            if (f.held && f.free && f.held.t > 0.6) m.states.free(f, 'up', null, true);           // that word went missing
        }
    }
}
