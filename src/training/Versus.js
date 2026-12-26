// ============================================================
// VERSUS — a duel with somebody on another phone, best of three
// ============================================================
//
// Both phones run the whole fight. What crosses between them is small: where
// each one stands (12 times a second), and what they do, as they do it. The
// other player is one more Fighter here (Rival), and Moves.js casts for them
// exactly as it does for a bot.
//
// The rule that keeps two copies of one fight honest: EACH PHONE DECIDES WHAT
// HAPPENS TO ITS OWN PLAYER. If your wall stopped it on your screen, it was
// stopped. Your health, what holds you, what you turned back: your phone says,
// the other believes it. What you see your own moves do to them is only a
// picture until their phone answers, a moment later.
//
//   to the referee (server/src/room.js)   pick · down · time · claim · again · bye
//   to the other phone, { x: [kind, …] }:
//     v  a number for each of data/looks.js FIGHTER       what I look like, as a round begins (MyLook.js)
//     s  ms, x, y, z, vx, vy, vz, facing, hp, flags     where I am (FLAG)
//     c  'el.motion.stance', power, wind, dx, dz          a move begun
//     o  el, power  ·  q                                  a held one begun · let go
//     r  el  ·  r                                         carried by my element · off it
//     h  el, harm, hp                                     you hurt me
//     g  kind, secs, dx, dz  ·  f how                     something holds me · I am free
//     l                                                   my move was knocked out of my hands
//     t  name, x, y, z, vx, vy, vz                        I turned your shot
//     T  name, wave, x, y, z  ·  m  x, y, z  ·  L  how, x, y, z    I have hold of your shot or wave · where I lead it · let go (Take.js)
//     w  move id, power, ax, az, bx, bz                   one more step of the wall or ice I draw (Drawn.js)
//     S  which, dx, dz                                    a standing stone comes down, that way (Topple.js)
//
// Lobby.js is what is on screen round about it; net/Link.js the line.
// ============================================================
import { THREE } from '../engine/lib.js';
import { ELEMENT } from '../art/Palette.js';
import { DUEL, NET } from '../data/net.js';
import { CAM, HOLDS, MOVES, RIDES, ROUND } from '../data/training.js';
import { Link } from '../net/Link.js';
import { CreatureFighter } from './Fighters.js';
import { Lobby } from './Lobby.js';
import { elementsOf, mixOf } from './Motions.js';
import { wear } from './Flask.js';
import { dress } from '../creatures/Creatures.js';
import { fighter, fighterLook } from '../data/looks.js';
import { clean } from './Swing.js';
import { draws } from './Drawn.js';
import { scale } from './Power.js';

export const ONLINE = { name: 'Online', online: true };
const FLAG = { wet: 1, mud: 2, burn: 4, root: 8, blind: 16, held: 32 };
const FROM = ['fire', 'earth', 'water', 'air'], HOLDING = ['frozen', 'clay', 'floored', 'tumble', 'shocked'];
const _a = new THREE.Vector3();
const num = (v, most = 200) => Number.isFinite(v) ? Math.max(-most, Math.min(most, v)) : 0;
const r2 = v => Math.round(v * 100) / 100;
const now = () => performance.now() / 1000;

/** The other player: a Wielder with no mind, moved by what their phone says, and hurt only by what it says. */
class Rival extends CreatureFighter {
    constructor(c, els) {
        super(c, els.length === 4 ? 'Rival: all four' : `Rival: ${els.map(e => ELEMENT[e].name).join(', ')}`, 'rival');
        this.net = true; this.power = 1; this.path = []; this.lag = null; this.holding = null;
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
        const t = now() - this.lag - NET.behind;
        let i = P.length - 1;
        while (i > 0 && P[i].t > t) i--;
        const a = P[i], b = P[i + 1];
        if (i > 1) P.splice(0, i - 1);
        if (b && b.t > a.t) { const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))), turn = Math.atan2(Math.sin(b.f - a.f), Math.cos(b.f - a.f)); return Object.assign(out, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, f: a.f + turn * k, vy: a.vy + (b.vy - a.vy) * k }); }
        const on = Math.max(0, Math.min(0.25, t - a.t));               // nothing newer: a little further the same way
        return Object.assign(out, { x: a.x + a.vx * on, y: a.y, z: a.z + a.vz * on, f: a.f, vy: 0 });
    }
}

export class Versus {
    constructor(arena) {
        this.a = arena;
        this.fighting = false; this.link = null; this.seat = 0; this.count = 0; this.score = [0, 0]; this.els = null; this.other = false;
        this.lobby = new Lobby(this);
        // What the hero really lost, and to whom.
        const hero = arena.hero, hurt = hero.hurt;
        hero.hurt = (amount, el, by) => {
            const was = arena.g.vitals.health;
            hurt.call(hero, amount, el, by);
            const lost = was - arena.g.vitals.health;
            if (by?.net && this.fighting && lost > 0.01) { this.owed = this.owed || {}; this.owed[el] = (this.owed[el] || 0) + lost; }
        };
        this.unhook = () => { hero.hurt = hurt; };
    }
    /** The duel is on, but not yet: three, two, one. */
    get waiting() { return this.fighting && this.count > 0; }

    // ---- the room -------------------------------------------------------------------------------------------

    open() { this.lobby.show(this.link ? this.view : 'home'); }
    join(code) {
        this.link?.close();
        this.other = false; this.score = [0, 0];
        this.lobby.show('joining');
        this.code = code;
        this.link = new Link(code, { on: m => this._hear(m), lost: (how, why) => this._lost(how, why) });
    }
    get view() { return this.phase === 'fight' ? null : this.phase || 'joining'; }
    /** Something of ours is another than it was (elements, a move, our look): not ready, then, and still choosing. */
    stir() { if (!this.link) return; this.stirred = true; if (this.phase === 'pick') { this.pick(elementsOf(this.a.set.element), false); this.lobby.draw(); } }
    pick(els, ready) { this.busy = now(); this.mine = els; this.ready = ready; this.link?.send({ k: 'pick', els, ready }); }
    again() { this.link?.send({ k: 'again' }); }
    leave() {
        this.link?.close(); this.link = null; this.phase = null;
        this._home();
        this.lobby.hide();
    }
    // Back to the arena as it was.
    _home() {
        const was = this.fighting;
        this.fighting = false; this.count = 0; this.rival = null;
        if (this.kept) { Object.assign(this.a.set, this.kept, { movement: this.a.set.movement, swing: this.a.set.swing, list: this.a.set.list }); this.kept = null; }
        const mix = this.a.sets[this.a.slot].mix, other = mix !== this.a.set.element || this.stirred; this.a.set.element = mix; this.stirred = false; this.worn = null;      // the set you had on in there is the one you have on
        if (was || other || this.a.fighters.some(f => f.net)) this.a.start();
    }
    _lost(how, why) {
        if (how === 'trying') { this.lobby.line('Lost the line. Trying again…'); return; }
        this.link = null; this.phase = null;
        this._home();
        this.lobby.show('gone', why);
    }

    _hear(m) {
        if (!m || typeof m !== 'object') return;
        if (Array.isArray(m.x)) { this.heard = now(); if (this.fighting && this.rival) this._do(m.x); return; }
        switch (m.k) {
            case 'seat':
                this.seat = m.seat; this.other = m.other; this.score = m.score; this.lobby.line(null);
                // Back in the middle of a round: the fight went on. Otherwise, wherever the room is.
                if (m.phase === 'fight' && this.fighting && m.round === this.round) return;
                if (m.phase === 'fight') { this._fight(m.round, m.els); return; }
                this.since ||= now(); this.phase = m.phase; this.lobby.show(m.phase);
                break;
            case 'other':
                this.other = m.here; this.goneAt = m.here ? 0 : now();
                if (m.here) this.dressed();                     // back, they have forgotten
                if (this.fighting) this.lobby.line(m.here ? null : 'They have lost the line. Waiting for them…');
                else if (m.left) { this.worn = null; this.phase = this.phase === 'over' ? 'over' : 'lobby'; this.lobby.show(this.phase, 'left'); } else this.lobby.draw();
                break;
            case 'ready': if (m.seat !== this.seat) { this.theirs = m.ready; this.heardAt = now(); this.lobby.draw(); } break;
            case 'pick': this.score = m.score; this.theirs = false; this.ready = false; this.since = now(); this.busy = this.heardAt = 0; this.phase = 'pick'; this.lobby.show('pick'); break;
            case 'round': this.score = m.score; this._fight(m.round, m.els); break;
            case 'score': this._scored(m); break;
        }
    }

    // ---- a round ----------------------------------------------------------------------------------------------

    _fight(round, els) {
        const A = this.a;
        this.kept ||= { ...A.set };
        this.round = round; this.els = els.map(q => FROM.filter(e => q.includes(e)));
        this.phase = 'fight'; this.fighting = true; this.toldDown = this.toldTime = false; this.owed = null; this.early = []; this.t0 = now(); this.heard = now(); this.goneAt = this.other ? 0 : now(); this.asked = 0; this.bend = this.lead = null; this.led = false; this.bentAs = 'off'; this.sentAt = 0; this.sent = null;
        Object.assign(A.set, { element: mixOf(this.els[this.seat]), lock: 'on', hurt: 'on', power: 'rising' });
        this.lobby.hide();
        A.panel.setup.close();
        A.start();
        this.dressed();
    }
    /** Training.start(), with the ring cleared: both in their places, facing. */
    enter() {
        const A = this.a, g = A.g, side = this.seat ? -1 : 1, H = (x, z) => g.world.terrain.height(x, z);
        const b = g.player.body, z = DUEL.apart * side;
        b.position.set(0, H(0, z) + 0.6, z); g.player.facing = side > 0 ? Math.PI : 0; g.cam.yaw = side > 0 ? 0 : Math.PI; g.cam.pitch = A.view.pitch;
        const group = g.creatures.spawn({ id: `Rival_${A.round}`, species: `duelist_${this.els[1 - this.seat][0]}`, x: 0, y: H(0, -z), z: -z, count: 1, spread: 0.01, aggressive: true });
        this.rival = new Rival(group.members[0], this.els[1 - this.seat]);
        this.rival.c.hp = this.rival.c.maxHp = 100;
        if (this.worn) this.rival.dress(this.worn);
        A.fighters.push(this.rival);
        A.lock(this.rival);
        this.count = DUEL.count; this.said = 0;
    }
    /** Beaten: ours to say. */
    down() {
        if (this.toldDown) return;
        this.toldDown = true;
        this.a.letGo();
        this.a.over = { won: false, t: 0 };
        this.link?.send({ k: 'down', round: this.round });
    }
    _scored(m) {
        const A = this.a, won = m.won === this.seat;
        this.score = m.score; this.last = { won: m.won === null ? null : won, why: m.why, over: m.over };
        this.phase = m.over ? 'over' : 'pick'; this.theirs = false; this.ready = false; this.since = now();
        if (this.fighting) {
            A.letGo(); A.over ||= { won, t: 0 };
            if (m.won !== null && m.why === 'beaten') A._last(won ? this.rival : A.hero);
            if (m.won !== null) { if (won) { if (m.why === 'beaten') this.rival?.c._to('yield'); } else A.hero.out = true; }
            A.panel.say(m.won === null ? 'A draw' : won ? 'You win the round' : 'They win the round', null, `${this.score[this.seat]} : ${this.score[1 - this.seat]}`, DUEL.after);
            clearTimeout(this.T); this.T = setTimeout(() => { this.fighting = false; if (this.link) this.lobby.show(this.phase); }, DUEL.after * 1000);
        } else this.lobby.show(this.phase);
    }

    // ---- what we do, told ---------------------------------------------------------------------------------------

    /** Our look; bare, if we have made none: they see a Wielder of our element's order. */
    dressed() { this.tell('v', ...(this.a.look || [])); }
    tell(...x) { if (this.fighting) this.link?.send({ x }); }
    cast(id, dir, way = 1, g = null) { const c = this.a.hero.casting; this._where(true); this.tell('c', id, r2(c?.mv.power || 1), r2(c?.of ?? 0), dir ? r2(dir.x) : 0, dir ? r2(dir.z) : 0, way, ...(g ? [r2(g.w), r2(g.s), r2(g.l)] : [])); }
    /** Where our thumb leads what we sent: when it changes, no oftener than NET.bend (what came sooner is said by the next frame: update). */
    bent(B) { this.lead = B; const t = now(), k = B.on ? `${Math.round(B.x * 8)},${Math.round(B.y * 8)}` : 'off'; if (k === this.bentAs || (B.on && this.bentAs !== 'off' && t - (this.bentAt || 0) < NET.bend)) return; this.bentAs = k; this.bentAt = t; this.tell('b', r2(B.x), r2(B.y), B.on ? 1 : 0); }
    /** A great move: begun where, facing which way; let go where; or lost. */
    great(G) { this._where(true); this.tell('G', G.el, r2(G.mv.power), r2(G.C.x), r2(G.C.z), r2(G.f.x), r2(G.f.z)); this.greatAt = now(); }
    greatEnd(G) { if (G) this.tell('E', r2(G.P.x), r2(G.P.z)); else this.tell('E'); }
    met(ours, theirs) { this.tell('X', r2(ours), r2(theirs)); }
    held(o) { if (o) this.tell('o', o.el, r2(o.h.power || 1)); else this.tell('q'); }
    ride(r) { if (r) this.tell('r', r.el, r2(r.mv.power)); else this.tell('r'); }
    gripped(h) { this.tell('g', h.kind, r2(h.secs), r2(-h.axis.z), r2(h.axis.x)); }
    freed(how) { this.tell('f', how); }
    lost() { this.tell('l'); }
    turned(s) { this.tell('t', s.mv.name, ...[s.p.x, s.p.y, s.p.z, s.v.x, s.v.y, s.v.z].map(r2)); }
    took(G) { const p = this.a.moves.take.at(G, _a); this.tell('T', G.q.mv.name, G.wave ? 1 : 0, r2(p.x), r2(p.y), r2(p.z)); }
    /** Where our thumb leads it: no oftener than NET.bend. */
    leads(G, must = false) { const t = now(), p = G.goal; if (!must && (t - (this.leadAt || 0) < NET.bend || (this.leadTo && this.leadTo.distanceTo(p) < 0.25))) return; this.leadAt = t; (this.leadTo ||= new THREE.Vector3()).copy(p); this.tell('m', r2(p.x), r2(p.y), r2(p.z)); }
    tookOff(G, how) { if (how === 'gone') return; const p = this.a.moves.take.at(G, _a); this.tell('L', how, r2(p.x), r2(p.y), r2(p.z)); }
    piece(mv, a, b) { this.tell('w', mv.id, r2(mv.power || 1), r2(a.x), r2(a.z), r2(b.x), r2(b.z)); }
    topple(i, d) { this.tell('S', i, r2(d.x), r2(d.z)); }
    _where(must = false) {
        const h = this.a.hero, b = h.body, p = b.position, v = b.velocity, t = now();
        const F = (h.wetT > 1.5 ? FLAG.wet : 0) | (h.mudT > 0 ? FLAG.mud : 0) | (h.burn ? FLAG.burn : 0) | (h.rootT > 0 ? FLAG.root : 0) | (h.blindT > 0 ? FLAG.blind : 0) | (h.held ? FLAG.held : 0);
        const q = [p.x, p.y, p.z, v.x, v.y, v.z, Math.atan2(Math.sin(h.facing), Math.cos(h.facing)), this.a.g.vitals.health].map(r2), key = q.concat(F).map((n, i) => i < 8 ? n.toFixed(1) : n).join();
        if (!must && t - this.sentAt < (key === this.sent ? NET.idle : NET.send)) return;
        this.sentAt = t; this.sent = key;
        this.tell('s', Math.round(t * 1000), ...q, F);
    }

    // ---- what they did -------------------------------------------------------------------------------------------

    _do(x, again = false) {
        const A = this.a, m = A.moves, f = this.rival, hero = A.hero;
        switch (x[0]) {
            case 's': f.hear(x); break;
            case 'v': { const a = x.length > 1 ? fighter(x.slice(1)) : null; if (a?.join() !== this.worn?.join()) { this.worn = a; f.dress(a); } break; }
            case 'c': {
                const [el, motion, stance] = String(x[1]).split('.'), L = FROM.includes(el) && Object.hasOwn(MOVES[el], String(motion)) ? MOVES[el][motion] : null, mv = L && motion === 'up' && stance === 'ride' ? { ...RIDES[el].end, id: x[1] } : L && Object.hasOwn(L, stance) ? L[stance] : null;
                if (!mv || !hero.alive || !f.alive) return;
                f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1));
                if (f.casting) m._release(f);                                   // the last one's wind-up was all but over
                f.rush = null; m.rides.off(f, 'lost');
                const dir = x[4] || x[5] ? new THREE.Vector3(num(x[4], 1), 0, num(x[5], 1)).normalize() : null;
                m.cast(f, mv, hero, { dir, way: x[6] === -1 ? -1 : 1, swing: x.length > 7 ? clean({ w: x[7], s: x[8], l: x[9] }) : null, bend: this.bend = { x: 0, y: 0, on: !!this.led }, wind: Math.max(0, Math.min(1, num(x[3])) - NET.behind / 2) });
                break;
            }
            case 'o': if (!Object.hasOwn(HOLDS, x[1]) || !hero.alive) return; this._drop(); f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1)); f.holding = m.hold(f, HOLDS[x[1]], x[1], hero, this.bend = { x: 0, y: 0, on: !!this.led }); break;
            case 'b': { const B = this.bend; this.led = !!x[3]; if (B) { B.on = this.led; B.x = B.on ? num(x[1], 1) : 0; B.y = B.on ? num(x[2], 1) : 0; } break; }
            case 'q': this._drop(); break;
            case 'G': {
                if (!FROM.includes(x[1]) || !hero.alive || !f.alive) return;
                { const was = m.great.of(f); if (was) m.great.lose(was, 'lost'); }
                this._drop(); if (f.casting) m._release(f); m.rides.off(f, 'lost'); f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1));
                m.great.start(f, x[1], hero, this.bend = { x: 0, y: 0, on: true }, { x: num(x[3], 30), z: num(x[4], 30), fx: num(x[5], 1), fz: num(x[6], 1) || 0.01 });
                break;
            }
            case 'P': { const G = m.great.of(f); if (G) G.told = { x: num(num(x[1], 40) - G.P.x, 12), z: num(num(x[2], 40) - G.P.z, 12) }; break; }
            case 'E': { const G = m.great.of(f); if (G) { if (x.length > 2) m.great.let(G, { x: num(x[1], 40), z: num(x[2], 40) }); else m.great.lose(G, 'lost'); } break; }
            // The two of them met, as the first seat saw it: what is left of theirs, and of ours.
            case 'X': { const G = m.great.of(f), O = m.great.of(hero), k = v => Math.max(0, Math.min(1, num(v))); if (G && O && this.seat) m.great.crash(G, O, { a: k(x[1]), b: k(x[2]) }); break; }
            case 'r': m.rides.off(f, 'lost'); if (FROM.includes(x[1]) && f.alive) { f.power = Math.max(0.5, Math.min(3, num(x[2]) || 1)); m.rides.start(f, x[1], hero); } break;
            case 'h': {
                if (!FROM.includes(x[1])) return;
                const harm = num(x[2], 100);
                if (harm <= 0) return;
                f.c.hp = Math.max(0.5, num(x[3], 100));
                m._grow(hero, x[1], harm / ROUND.toll); A.panel.hurt(f);
                break;
            }
            case 'g': if (HOLDING.includes(x[1])) { this._drop(); m.states.hold(f, x[1], Math.max(0.1, Math.min(4, num(x[2]))), { dir: { x: num(x[3], 1), z: num(x[4], 1) }, by: hero, told: true }); } break;
            case 'f': m.states.free(f, ['thawed', 'shattered', 'melted', 'bent', 'broke free', 'up'].includes(x[1]) ? x[1] : 'up', null, true); break;
            case 'l': m.lose(f); break;
            // They have hold of ours: it goes where their thumb goes, on this screen too.
            case 'T': {
                const at = _a.set(num(x[3], 60), num(x[4], 60), num(x[5], 60)).clone(), wave = !!x[2], q = this._ours(x[1], at, wave);
                if (!q) { if (!again) (this.early ||= []).push({ x, at: now() }); return false; }
                q.dead = false;
                if (wave) { if (!m.waves.includes(q)) { m.waves.push(q); if (q.mesh) m.root.add(q.mesh); } q.x = at.x; q.z = at.z; } else { if (!m.shots.includes(q)) m.shots.push(q); q.p.copy(at); q.was.copy(at); }
                const G = m.take.start(f, q, wave); if (this.goal && now() - this.goal.at < 0.5) G.goal.copy(this.goal.p);
                break;
            }
            case 'm': { const G = m.take.of(f), p = new THREE.Vector3(num(x[1], 60), num(x[2], 60), num(x[3], 60)); this.goal = { p, at: now() }; if (G) G.goal.copy(p); break; }
            case 'L': { this.early = this.early?.filter(q => q.x[0] !== 'T'); const G = m.take.of(f); if (G) { const p = _a.set(num(x[2], 60), num(x[3], 60), num(x[4], 60)); if (G.wave) { G.q.x = p.x; G.q.z = p.z; } else G.q.p.copy(p); m.take.let(G, x[1] === 'lost' ? 'lost' : 'let'); } break; }
            case 'w': {
                const [el, motion, stance] = String(x[1]).split('.'), L = FROM.includes(el) && Object.hasOwn(MOVES[el], String(motion)) ? MOVES[el][motion] : null, mv = L && Object.hasOwn(L, stance) ? L[stance] : null;
                if (!mv || !draws(mv) || !hero.alive || !f.alive) return;
                const a = { x: num(x[3], 40), z: num(x[4], 40) }, b = { x: num(x[5], 40), z: num(x[6], 40) }; if (Math.hypot(b.x - a.x, b.z - a.z) > 3) return;
                m.drawn.piece(f, { ...scale(mv, Math.max(0.5, Math.min(3, num(x[2]) || 1))), el, id: x[1] }, a, b, m.walls.filter(w => w.by === f && !w.line && w.mv.el === el).pop() || null);
                break;
            }
            case 'S': { const i = num(x[1]) | 0, d = new THREE.Vector3(num(x[2], 1), 0, num(x[3], 1)); if (A.topple.posts[i] && d.lengthSq() > 0.1) A.topple.fell(f, i, d.normalize()); break; }
            case 't': {
                // Ours, sent back by them: the nearest of that name, from where they had it.
                const at = _a.set(num(x[2]), num(x[3]), num(x[4])).clone(), s = this._ours(x[1], at);
                if (!s) { if (!again) (this.early ||= []).push({ x, at: now() }); return false; }      // not thrown yet on this screen, the slower of the two: kept till it is (update)
                if (!m.shots.includes(s)) m.shots.push(s);
                s.dead = false; s.p.copy(at); s.was.copy(at); s.wall = null; s.life = Math.max(s.life, 2.2);
                f.told = true; m._turn(s, f); f.told = false;
                s.v.setLength(Math.min(60, Math.hypot(num(x[5]), num(x[6]), num(x[7])) || s.v.length()));
                break;
            }
        }
    }
    // The one of ours they mean: of that name, the nearest to where they had it; or, over already on this screen, the last one of that name.
    _ours(name, at, wave = false) {
        const m = this.a.moves, d = q => wave ? Math.hypot(q.x - at.x, q.z - at.z) : q.p.distanceTo(at); let s = null;
        for (const q of wave ? m.waves : m.shots) if (q.by === this.a.hero && q.mv.name === name && (!s || d(q) < d(s))) s = q;
        s ||= this.gone?.filter(q => q.mv.name === name && !q.p === wave).pop() || null;
        if (s && this.gone) this.gone = this.gone.filter(q => q !== s);
        return s;
    }
    _drop() { const f = this.rival; if (f?.holding) { this.a.moves.letGo(f.holding); f.holding = null; } }

    // ---- every frame ------------------------------------------------------------------------------------------------

    /** Just before physics, after everything else has had its say: they go where they went. */
    before(dt) {
        const f = this.rival;
        if (!f || dt <= 0) return;
        const q = f.place(_q);
        if (!q) return;
        const p = f.body.position, v = f.body.velocity, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, far = Math.hypot(dx, dy, dz), k = Math.min(1 / dt, 14);
        f.body.wakeUp();
        if (far > NET.snap) { p.set(q.x, q.y, q.z); v.set(0, 0, 0); }
        else { v.x = num(dx * k, NET.top); v.z = num(dz * k, NET.top); v.y = Math.abs(dy) < 0.06 && Math.abs(q.vy) < 1 ? v.y : num(dy * k, NET.top); }
        f.c.facing = q.f;
    }
    update(dt) {
        const t = now(), A = this.a;
        if (!this.fighting) {
            // They are ready, and we are still at it: how long there is.
            const left = this.phase === 'pick' && this.theirs && !this.ready ? Math.ceil(this._left(t, this.busy)) : 99, say = left <= DUEL.warn ? Math.max(0, left) : null;
            if (say !== this.warned) { this.warned = say; this.lobby.line(say === null ? null : `They are ready. ${say} s left to choose.`, true); }
            this._claim(t); return;
        }
        const f = this.rival, over = A.over;
        if (this.count > 0) {
            const was = Math.ceil(this.count);
            this.count -= dt;
            if (was !== this.said) { this.said = was; A.panel.say(String(was), null, `Round ${this.round} · ${this.score[this.seat]} : ${this.score[1 - this.seat]}`); A.sound('menu'); }
            if (this.count <= 0) { A.panel.say('Fight!'); A.sound('chime'); this.t0 = t; }
        }
        if (this.owed) { for (const [el, d] of Object.entries(this.owed)) this.tell('h', el, r2(d), r2(A.g.vitals.health)); this.owed = null; }
        if (this.lead) { this.bent(this.lead); if (!this.lead.on) this.lead = null; }
        this._where(); f?.glow(dt, t);
        const G = A.moves.great.of(A.hero); if (G && G.phase === 'led' && t - (this.greatAt || 0) > 0.25) { this.greatAt = t; this.tell('P', r2(G.P.x), r2(G.P.z)); }
        // Ours that have just gone: the other may yet say they turned one.
        this.gone = (this.gone || []).filter(s => t - s.goneAt < NET.recall);
        for (const s of this.mineNow || []) if (!A.moves.shots.includes(s) && !A.moves.waves.includes(s) && !this.gone.includes(s)) { s.goneAt = t; this.gone.push(s); }
        this.mineNow = [...A.moves.shots, ...A.moves.waves].filter(s => s.by.hero);
        this.early = (this.early || []).filter(q => t - q.at < NET.recall && this._do(q.x, true) === false);
        if (f?.holding) { if (f.alive && !f.held && !over && A.hero.alive) A.moves.holding(f.holding, dt); else this._drop(); }
        if (f?.held && f.free && f.held.t > 0.6) A.moves.states.free(f, 'up', null, true);           // that word went missing
        if (!over) {
            const left = DUEL.round - (t - this.t0);
            if (left <= 10 && left > 0 && this.count <= 0 && Math.ceil(left) !== this.ticked) { this.ticked = Math.ceil(left); A.panel.say(String(this.ticked), null, 'then the healthier one wins'); }
            if (left <= 0 && !this.toldTime) { this.toldTime = true; this.link?.send({ k: 'time', round: this.round, hp: Math.round(A.g.vitals.health * 10) / 10 }); }
        }
        this._claim(t);
    }
    // s left to choose: so long since the last change, and no more than so long in all. (`last`: when whoever it is last changed anything.)
    _left(t, last) { return Math.min(Math.max(this.since, last || this.since) + DUEL.pick, this.since + DUEL.dress) - t; }
    // The other one has gone quiet: after a while, say so to the referee, who knows how long it has been.
    _claim(t) {
        if (!this.link || !['fight', 'pick'].includes(this.phase) || t - (this.asked || 0) < 3) return;
        const gone = this.goneAt && t - this.goneAt > DUEL.gone + 1, quiet = this.phase === 'fight' && !this.goneAt && t - this.heard > DUEL.silent + 1, late = this.phase === 'pick' && this.ready && !this.theirs && this._left(t, this.heardAt) < -1;
        if (gone || quiet || late) { this.asked = t; this.link.send({ k: 'claim' }); }
    }
    dispose() { clearTimeout(this.T); this.fighting = false; this.link?.close(); this.link = null; this.unhook(); this.lobby.dispose(); }
}
const _q = {};
