// ============================================================
// FIGHTERS — anyone in the Training Arena's ring, seen one way
// ============================================================
//
// The hero, a computer Wielder and a creature each become a Fighter, and
// Moves.js casts from any of them at any of them. Nothing in a move knows
// which it is dealing with, so a second player could be one too.
//
// The computer Wielder ("duelist") is a creature like the rest of the bestiary,
// so the game's own elements hurt it as they would anyone. Its species and
// behaviour are added when the arena opens; no other scene has them.
// ============================================================
import { THREE } from '../engine/lib.js';
import { SPECIES } from '../data/creatures.js';
import { BEHAVIOURS } from '../creatures/Behaviours.js';
import { Ground } from '../world/Ground.js';
import { EventBus, EV } from '../core/EventBus.js';
import { elementFor } from './Motions.js';
import { BOT, FIELD, GREAT, MOTIONS, ELEMENTS, MARK, POSES, SKILL, ROUND, TEMPO, wayOf, TOPPLE } from '../data/training.js';
import { draws } from './Drawn.js';
import { moveAt, places } from './Sets.js';
import { breathe, takes } from './Tempo.js';
import { saved } from './Boosts.js';
import { swung } from './Swing.js';
import { mouth, palm, wear } from './Flask.js';
import { SPECIAL, SUB_OF } from '../data/subtypes.js';

const KIND = { fire: 'fire', water: 'water', earth: 'impact', air: 'wind' };
/** No longer in it, whichever way. */
const OUT = ['dead', 'yield', 'flee', 'off', 'held'];
/** The story's own (Field.js) whom nothing knocks down, freezes solid or carries off: their own rules say what stops them (creatures/Behaviours.js, Architect.js). */
const STEADY = ['architect', 'golem', 'sentinel', 'guard'];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _lk = new THREE.Vector3();

class Fighter {
    constructor(id, name, side) { Object.assign(this, { id, name, side, charge: null, posing: null, guard: null, slowT: 0, heldT: 0, hiddenT: 0, rush: null, ride: null,
        held: null, casting: null, restT: 0, breath: 1, winded: false, last: null, wetT: 0, mudT: 0, chill: 0, rootT: 0, blindT: 0 }); }
    /** Can a move be made now? Not while another is, nor right after it, nor held (States.js). */
    get ready() { return !this.leads && !this.casting && !this.rush && !this.ride && !this.held && this.restT <= 0; }
    /** The chest: what moves aim at. */
    at(out = new THREE.Vector3()) { const p = this.body.position; return out.set(p.x, p.y + this.chest, p.z); }
    /** Their own water, at the hip; null for a beast. */
    flask(out) { return mouth(this.rig, out); }
    get height() { return Ground.above(this.body.position) - this.radius; }
    push(dir, k, up = 0) {
        const b = this.body, m = Math.min(1, 80 / b.mass);
        b.wakeUp();
        b.velocity.x += dir.x * k * m; b.velocity.z += dir.z * k * m;
        if (up) b.velocity.y = Math.max(b.velocity.y, up * m);
    }
    tick(dt) {
        this.slowT = Math.max(0, this.slowT - dt);
        this.hiddenT = Math.max(0, this.hiddenT - dt);
        if (!this.held) this.heldT = Math.max(0, this.heldT - dt);
        this.restT = Math.max(0, this.restT - dt);
        this.counterT = Math.max(0, (this.counterT || 0) - dt); this.quickT = Math.max(0, (this.quickT || 0) - dt);
        breathe(this, -TEMPO.back * dt * (this.boost?.breath || 1));
        if (this.charge && (this.charge.t -= dt) <= 0) this.charge = null;
        if (this.posing && (this.posing.t -= dt) <= 0) this.posing = null;
        if (this.guard && (this.guard.t -= dt) <= 0) this.guard = null;
    }
    /** A move of `el` made: it stays in the hands a while, and what was there goes into this move. → the element to combine with, if another */
    charged(el) {
        const was = this.charge;
        this.charge = { el, t: MARK, from: was && was.el !== el ? was.el : null, used: false };
        return this.charge;
    }
    /** Follow through after move `mv`, with the whole body: carried by a rush, or the way it went (HeroModel ENDS). */
    pose(mv) {
        const p = mv.kind === 'rush' && POSES.rush[mv.el];
        this.posing = p ? { t: mv.secs, el: mv.el, stance: p } : { t: POSES.secs, el: mv.el, mode: `${wayOf(mv).join('.')}.end${mv.way < 0 ? '.l' : ''}` };
    }
}

export class HeroFighter extends Fighter {
    constructor(player, vitals) {
        super('hero', 'You', 'hero');
        Object.assign(this, { player, vitals, body: player.body, radius: player.radius, chest: 0.85, hero: true });
        wear(this.rig);
    }
    get alive() { return !this.vitals.dead && !this.out; }
    get hp() { return this.vitals.health / 100; }
    get facing() { return this.player.facing; }
    get rig() { return this.player.rig; }
    get cloth() { return this.rig.cloth; }
    hand(out) { return palm(this.rig, out) || this.player.handPoint(out); }
    face(dir) { this.player.facing = Math.atan2(dir.x, dir.z); }
    act(big) { this.player.anim[big ? 'lift' : 'throw'](); }
    hurt(amount, el, by) { this.vitals.hurt(amount, el, by?.id); }
    heal(k) { this.vitals.heal(k * ROUND.toll); }
    tick(dt) { super.tick(dt); this.player.light = this.boost; if (this.slowT > 0) this.player.mired = Math.max(this.player.mired || 0, 0.1); }
}

export class CreatureFighter extends Fighter {
    constructor(c, name, side) {
        super(c.id, name, side);
        Object.assign(this, { c, body: c.body, radius: c.entry.data.radius, chest: c.sp.person ? 0.85 : 0.1 });
        c.fighter = this;
        this.wild = side === 'wild';
        this.steady = this.wild && STEADY.includes(c.sp.behaviour);
        this.boss = this.wild && c.sp.hp > 150;
        if (this.wild) return;
        wear(this.rig);
        c._flee = () => {};                         // nobody runs from practice (a soaked bird stays to be hit)
    }
    get alive() { return !this.c.gone && !OUT.includes(this.c.state); }
    get hp() { return Math.max(0, this.c.hp / this.c.maxHp); }
    get facing() { return this.c.facing; }
    get rig() { return this.c.model.rig; }
    get cloth() { return this.rig?.cloth; }
    /** What they are about to do: { k: how near, 0..1, el, at: to whom (null: anybody) } or null. A guard going up is no threat. */
    get tell() {
        const c = this.c, mv = this.casting?.mv;
        if (!this.alive || this.held || (mv && ['guard', 'wall', 'heal', 'leap'].includes(mv.kind))) return null;
        const k = this.casting ? 1 - Math.max(0, this.casting.t) / this.casting.of : c.sp.behaviour === 'duelist' ? 0 : c.tell || 0;
        return k > 0 ? { k, el: mv?.el || this.el, at: c.foe || null } : null;
    }
    hand(out) { if (palm(this.rig, out)) return out; const p = this.at(out), f = this.c.facing; p.x += Math.sin(f) * 0.5; p.z += Math.cos(f) * 0.5; return p; }
    face(dir) { this.c.facing = Math.atan2(dir.x, dir.z); }
    act(big) { this.c.model.anim?.[big ? 'lift' : 'throw'](); }
    hurt(amount, el, by) { this.byMove = true; this.c.react(KIND[el], this.boss ? amount * FIELD.boss : amount, by?.hero ? 'player' : 'environment'); this.byMove = false; }
    heal(k) { this.c.hp = Math.min(this.c.maxHp, this.c.hp + k); }
    tick(dt) {
        super.tick(dt);
        if (this.slowT > 0) this.c.mired = 0.1;
        // Never under the ground, as with you (PlayerController): a dive's landing can press them through the height field, and they fell out of the fight.
        const b = this.body;
        if (Ground.terrain && !this.c.gone && Ground.above(b.position) < -0.4) { b.position.y = Ground.height(b.position.x, b.position.z) + this.radius + 0.05; b.velocity.set(0, 0, 0); }
    }
}

// ---- the computer Wielder -----------------------------------------------------------------------

export function addDuelists() {
    for (const el of ELEMENTS) SPECIES[`duelist_${el}`] = {
        tier: 1, young: false, person: BOT.looks[el], name: BOT.names[el], behaviour: 'duelist', element: el,
        hp: 100, radius: 0.42, mass: 70, speed: BOT.speed, sense: 60, reach: 1.2,
        attack: { damage: 0, every: 2 }, weak: { impact: 1, fire: 1, water: 1, wind: 1 }, fears: [], fleeAt: 0, look: {},
    };
    BEHAVIOURS.duelist = {
        own: true,
        init: c => { c.wait = 1 + Math.random() * 1.5; c.turnT = 0; c.dodge = null; c.orbitDir = 1; c.like = (BOT.range[0] + BOT.range[1]) / 2; },      // `like`: from the start, or one who rides first has nowhere to stand after
        hold: (c, dt) => {
            if (c.state !== 'yield') return false;
            c.body.velocity.x *= 0.8; c.body.velocity.z *= 0.8;
            return true;
        },
        update: (c, dt, move) => c.mind?.(c, dt, move),
        // Beaten, they kneel: a Wielder yields, never dies (D-014).
        react: (c, kind, amount, cause) => {
            if (c.state === 'yield' || amount <= 0.01) return null;
            if (!c.fighter?.byMove) amount *= BOT.regular;            // the game's own elements, at full growth, are made for walls and golems
            c.hp -= amount; c.flash = 0.15;
            c.engaged = true;
            if (cause === 'player') { c.hitBy = 'player'; EventBus.emit(EV.CREATURE_HIT, { id: c.id, kind, dmg: amount }); }
            if (amount > 6) c.model.anim.flinch();
            if (c.hp <= 0 && c.fighter) { const k = saved(c.fighter); if (k) c.hp = c.maxHp * k; }
            if (c.hp <= 0) { c.hp = 0; c.frozen = 0; if (c.ice) c.ice.visible = false; c._to('yield'); EventBus.emit(EV.CREATURE, { id: c.id, species: 'duelist', to: 'yielded', cause }); }
            return null;
        },
        channel: c => c.fighter?.posing?.mode ? { pitch: 0, yaw: 0, element: c.fighter.posing.el, mode: c.fighter.posing.mode } : null,
        stance: c => c.fighter?.posing?.stance || null,
        pose: c => { if (c.state === 'yield') { c.model.root.position.y -= 0.32; c.model.root.rotation.x = 0.25; } },
    };
}

/** Give Wielder `c` a mind: `arena` is Training.js (its fighters, moves and settings). */
export function think(arena, { passive = false } = {}) {
    if (passive) return (c, dt, move) => {
        if (c.fighter.held) return;
        const h = arena.hero.body.position, far = Math.hypot(h.x - c.pos.x, h.z - c.pos.z);
        // Knocked away, they walk back to where you can reach them.
        if (far > BOT.partner) c.back = true; else if (far < BOT.partner - 2) c.back = false;
        if (c.back) move(_w.set(h.x - c.pos.x, 0, h.z - c.pos.z).normalize(), BOT.speed);
        else { c.body.velocity.x *= 0.85; c.body.velocity.z *= 0.85; }
        c._face(Math.atan2(h.x - c.pos.x, h.z - c.pos.z), 3 * dt);
        if ((c.mendT = (c.mendT || 0) + dt) > 1) { c.mendT = 0; c.hp = Math.min(c.maxHp, c.hp + 3); }      // game time: by the clock on the wall, a slow phone's partner mended faster than it could be hurt
    };
    return (c, dt, move) => {
        if (c.lead) _lead(c, dt);
        const me = c.fighter, S = skillOf(arena, me), b = c.body, foe = _foe(arena, c, me, dt);
        c.foe = foe;
        // Whole, they keep it a while, whatever else they are doing, and then it comes at their first free moment. (A chance for each second they stood free let a busy one sit on it half a round.)
        if (S.great && (me.will || 0) >= 1) c.keeps = (c.keeps ?? S.great[0] + Math.random() * (S.great[1] - S.great[0])) - dt; else c.keeps = null;
        if (me.held) { _getOut(arena, me, S); return; }
        // Nobody to be seen, but something that burns in their shape: that will be them.
        const ghost = !foe && !arena.over && arena.moves.tricks.decoy(me);
        if (ghost) { _w.set(ghost.x - c.pos.x, 0, ghost.z - c.pos.z).normalize(); c._face(Math.atan2(_w.x, _w.z), 8 * dt); move(_w, BOT.speed); return; }
        if (!foe || arena.over) { b.velocity.x *= 0.85; b.velocity.z *= 0.85; return; }
        _v.set(foe.body.position.x - c.pos.x, 0, foe.body.position.z - c.pos.z);
        const d = Math.max(0.01, _v.length()), to = _v.clone().divideScalar(d);
        if (me.rush) { c._face(Math.atan2(to.x, to.z), 12 * dt); return; }
        if (me.casting) { c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        // Yours, in their hand: round out to one side, and then let go. Or a stone they have loosened.
        if (c.grab) { if (_grab(arena, c, foe, to, dt)) { c._face(Math.atan2(to.x, to.z), 8 * dt); b.velocity.x *= 0.85; b.velocity.z *= 0.85; return; } c.grab = null; }
        if (c.push) { const h = c.push; if (!arena.topple.holds.includes(h)) c.push = null; else { b.velocity.x *= 0.8; b.velocity.z *= 0.8; if (h.t > 0.8) { c.push = null; h.d.copy(arena.topple.toward(h.i, foe)); arena.topple.let(h); } return; } }
        if (S.topple && !on_(arena, me) && Math.random() < S.topple * dt && arena.topple.can(me)) { const i = _stone(arena, me, foe); if (i >= 0) { c.push = arena.topple.grip(me, i, arena.topple.toward(i, foe)); return; } }
        // A great move: theirs, led as your thumb would lead it; or yours, and they run from it.
        const G = arena.moves.great, on = G.against(me);
        if (me.leads) { _great(G, c, foe, S, dt); c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        if (arena.g.battle && !me.ride && !(c.cover > 0) && _caught(arena, c, to, dt, move)) { c._face(Math.atan2(to.x, to.z), 8 * dt); c.wait -= dt; return; }
        // Not at somebody thrown out past the stones, where none can be led: it would be thrown away.
        if (c.keeps !== null && c.keeps <= 0 && d < 20 && Math.hypot(foe.body.position.x, foe.body.position.z) < arena.room.great && me.ready && G.ready(me)) { c.thumb = { x: 0, y: 0, let: 2 + Math.random() * 2.2 }; if (G.start(me, _el(me, MOTIONS[Math.random() * 4 | 0]), foe, c.thumb)) { c.keeps = null; return; } }
        if (on) {
            const x = c.pos.x - on.P.x, z = c.pos.z - on.P.z, l = Math.hypot(x, z) || 1;
            if (l < 7) { const s = c.orbitDir, o = arena.centre, ox = c.pos.x - o.x, oz = c.pos.z - o.z, out = Math.hypot(ox, oz); _w.set(x / l - z / l * s * 0.7, 0, z / l + x / l * s * 0.7); if (out > arena.leash - 3) { _w.x -= ox / out * 1.6; _w.z -= oz / out * 1.6; } move(_w.normalize(), BOT.speed * (1 + 0.45 * S.aim)); c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        }
        if (me.ride) { _steer(arena, me, foe, to, d, dt); return; }
        // Now and then, up on their element: the one in their hands, or their own (as yours is).
        if (me.ready && me.breath > 0.75 && c.wait > 0.2 && d < 16 && Math.random() < S.ride * dt) { if (arena.moves.rides.start(me, arena.rideOf(me), foe)) { c.rideT = 1.4 + Math.random() * 2; c.turnT = 0; return; } }
        // Under their own roof while something falls.
        if (c.cover > 0) { c.cover -= dt; b.velocity.x *= 0.7; b.velocity.z *= 0.7; c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        // (Among eight, something is always falling: under it once, and then on.)
        c.hid = Math.max(0, (c.hid || 0) - dt);
        // Something coming at them: step out of its way, or guard, if they are good enough to.
        const shot = arena.moves.incoming(me);
        if (shot && shot.seen !== c.id) {
            shot.seen = c.id;
            const r = Math.random(), falls = shot.v.y < -6;
            if (Math.random() < S.take && arena.moves.take.can(me)) { c.grab = { G: arena.moves.take.start(me, shot, false), t: 0, secs: 0.6 + Math.random() * 0.7, s: Math.random() < 0.5 ? 1 : -1 }; return; }
            if (falls && me.ready && !(c.hid > 0) && r < S.guard * 1.6) { if (_cover(arena, me, foe)) { c.cover = 1.1; if (arena.g.battle) c.hid = 4; } }       // out from under it, or under cover
            else if (r < S.dodge) { const s = Math.random() < 0.5 ? 1 : -1; c.dodge = { t: 0.32, x: falls ? (c.pos.x - shot.p.x || rnd()) : -shot.v.z * s, z: falls ? (c.pos.z - shot.p.z || rnd()) : shot.v.x * s }; const l = Math.hypot(c.dodge.x, c.dodge.z) || 1; c.dodge.x /= l; c.dodge.z /= l; }
            else if (r < S.dodge + S.guard) {
                // In kind, if they have that element, timed as you would have to; or behind a guard.
                const el = shot.look === 'ice' ? 'water' : shot.mv.el, motion = MOTIONS.find(m => _el(me, m) === el);
                if (Math.random() < 0.5 && motion) _cast(arena, me, null, foe, { motion, stance: 'still', el }); else if (!me.guard) _cast(arena, me, 'guard', foe);
            }
        }
        if (c.dodge && (c.dodge.t -= dt) > 0) { b.velocity.x = c.dodge.x * BOT.dodgeSpeed; b.velocity.z = c.dodge.z * BOT.dodgeSpeed; c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        // Round the target, at a distance that suits, never out of the ring.
        if ((c.turnT -= dt) <= 0) { c.turnT = 1.2 + Math.random() * 2; c.orbitDir = Math.random() < 0.5 ? 1 : -1; { const R = me.range || BOT.range; c.like = R[0] + Math.random() * (R[1] - R[0]); } }
        _w.set(-to.z * c.orbitDir * 0.7 + to.x * Math.max(-1, Math.min(1, (d - c.like) * 0.4)), 0, to.x * c.orbitDir * 0.7 + to.z * Math.max(-1, Math.min(1, (d - c.like) * 0.4)));
        // Hurt, and there is somewhere to mend: there first, and round in it, fighting all the while (Battle.js).
        const L = arena.cup?.lure?.(me); if (L) { const x = L.x - c.pos.x, z = L.z - c.pos.z, l = Math.hypot(x, z); if (l > 1.6) _w.set(x / l, 0, z / l).addScaledVector(_lk.set(-z / l, 0, x / l), (l > 3 ? 0.3 : 1.4) * c.orbitDir); }
        const o = arena.centre, ox = c.pos.x - o.x, oz = c.pos.z - o.z, out = Math.hypot(ox, oz);
        if (out > arena.leash) { _w.x -= ox / out * 1.5; _w.z -= oz / out * 1.5; }
        move(_w.normalize(), BOT.speed);
        c._face(Math.atan2(to.x, to.z), 8 * dt);
        c.wait -= dt;
        // What the last one set up, if they are good enough to see it: straight on to it.
        const next = arena.moves.chains.next(me, foe);
        if (next?.name !== c.saw) { c.saw = next?.name; c.go = !!next && Math.random() < S.chain; }
        if (c.go && next && me.ready && !me.winded && d < 14) { c.go = false; const stance = next.motion === 'down' && d < 4.5 && Math.random() < 0.5 ? 'toward' : 'still'; if (_cast(arena, me, null, foe, { motion: next.motion, stance, el: _el(me, next.motion) }, S.windup, next.motion === 'side' ? -me.sided.way : 0)) { c.wait = S.every * (0.75 + Math.random() * 0.5); return; } }
        if (c.wait <= 0 && me.ready && !me.winded && d < 20 && _cast(arena, me, Math.random() < BOT.careful ? 'guard' : d < 5 ? 'near' : 'far', foe, undefined, S.windup)) c.wait = S.every * (0.75 + Math.random() * 0.5);
    };
}

// Against something, and getting nowhere: off it and round it, whichever way is shorter to them; still nowhere, another way, and at last over it.
// (In the battle: the duels' ring has nothing in the middle.) True while they are on their way out.
function _caught(arena, c, to, dt, move) {
    const q = c.stood ||= { x: c.pos.x, z: c.pos.z, t: 0, n: 0 }, going = c.way?.t > 0;
    if (Math.hypot(c.pos.x - q.x, c.pos.z - q.z) > 0.6) { q.x = c.pos.x; q.z = c.pos.z; q.t = q.n = 0; }
    else if (!going && (q.t += dt) > 0.4) {
        q.t = 0; let p = null, near = 3.5; for (const o of arena.topple.posts) { const l = Math.hypot(o.x - c.pos.x, o.z - c.pos.z); if (!o.down && l < near) { near = l; p = o; } }
        const a = p ? Math.atan2(c.pos.x - p.x, c.pos.z - p.z) : Math.atan2(to.x, to.z), side = Math.sin(a + 1.571) * to.x + Math.cos(a + 1.571) * to.z > 0 || (!p && Math.random() < 0.5) ? 1 : -1, w = a + side * (p ? 1.1 : 1.7) + q.n * 2.4;
        if (++q.n > 2) c.body.velocity.y = Math.max(c.body.velocity.y, BOT.hop); c.way = { x: Math.sin(w), z: Math.cos(w), t: 0.6 };
    }
    if (!(c.way?.t > 0)) return false;
    c.way.t -= dt; _w.set(c.way.x, 0, c.way.z); move(_w, BOT.speed); return true;
}
// Whom to go for. With several to choose from: whoever is near, but not whoever two others are at already, rather whoever struck them last, and not somebody else every moment.
function _foe(arena, c, me, dt) {
    const near = arena.nearest(me, true); c.foeT = (c.foeT || 0) - dt;
    const all = near && me.side !== 'bots' ? arena.fighters.filter(f => arena.moves.enemy(me, f) && !(f.hiddenT > 0)) : []; if (all.length < 2) return near;
    if (c.foeT > 0 && all.includes(c.foe)) return c.foe;
    c.foeT = BOT.minds * (0.7 + Math.random() * 0.6);
    const cost = f => me.body.position.distanceTo(f.body.position) + BOT.crowded * arena.fighters.filter(q => q !== me && q.c?.foe === f && q.alive).length - (f === me.lastBy ? BOT.grudge : 0) - (f === c.foe ? 2 : 0) - (arena.cup?.price?.(me, f) || 0);
    return all.reduce((a, f) => cost(f) < cost(a) ? f : a);
}
/** How good a computer's fighter is: their own (a tournament's), or the setting's. */
const skillOf = (arena, f) => f.skill || SKILL[arena.set.skill];
const on_ = (arena, me) => arena.moves.great.against(me) || me.leads || me.ride;
// One that would reach whoever it is for, the nearest to them.
function _stone(arena, me, foe) {
    const q = foe.body.position; let best = -1, bd = TOPPLE.rolls[0] + 9;
    for (const [i, p] of arena.topple.posts.entries()) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!p.down && d < bd) { bd = d; best = i; } }
    return best;
}
// What they took out of the air: out to one side of them, over your head's height, and then it goes.
function _grab(arena, c, foe, to, dt) {
    const g = c.grab, G = arena.moves.take.of(c.fighter); if (!G || G !== g.G) return false;
    g.t += dt; const u = Math.min(1, g.t / 0.35), p = c.pos;
    G.goal.set(p.x + to.x * (1.2 + u) - to.z * g.s * 2.2 * u, p.y + 0.9 + 0.8 * u, p.z + to.z * (1.2 + u) + to.x * g.s * 2.2 * u);
    if (g.t > g.secs) { arena.moves.take.let(G); return false; }
    return true;
}
// A line to draw on with: out from the end of their wall, and round in front of you.
const _curl = () => { const s = Math.random() < 0.5 ? -1 : 1, out = 2 + Math.random() * 2, far = 4 + Math.random() * 3; return Array.from({ length: 14 }, (_, i) => { const a = i / 13 * 2.6; return { x: s * Math.sin(a) * out, y: far * (1 - Math.cos(a)) / 1.85 + 0.2 }; }); };

// Its thumb: after where they are and are going, as well as they can; and off, once it is over them.
function _great(great, c, foe, S, dt) {
    const G = great.of(c.fighter); if (!G) return;
    const B = c.thumb, p = foe.body.position, v = foe.body.velocity, x = p.x + v.x * 0.35 * S.aim - G.C.x, z = p.z + v.z * 0.35 * S.aim - G.C.z, k = Math.min(1, dt * (1.5 + 5 * S.aim)), of = 1 / GREAT.reach, lim = q => Math.max(-1, Math.min(1, q));
    B.x += (lim((x * G.side.x + z * G.side.z) * of) - B.x) * k; B.y += (lim((x * G.f.x + z * G.f.z) * of) - B.y) * k;
    if (G.phase === 'led' && G.t > B.let && (Math.hypot(p.x - G.P.x, p.z - G.P.z) < 2.6 || G.t > B.let + 1.8)) great.let(G);
}

// Riding: round the foe, or through them; up out of the way of what comes; off it when they have had enough.
function _steer(arena, me, foe, to, d, dt) {
    const c = me.c, r = me.ride, near = d < 4.5, o = arena.centre, ox = c.pos.x - o.x, oz = c.pos.z - o.z, out = Math.hypot(ox, oz);
    if ((c.turnT -= dt) <= 0) { c.turnT = 0.7 + Math.random(); c.orbitDir = Math.random() < 0.5 ? 1 : -1; c.ram = Math.random() < 0.55; c.lift = Math.random() * 1.6 - 0.5; if (Math.random() < 0.3) arena.moves.rides.boost(me); }
    const into = c.ram ? 1 : near ? -0.4 : 0.35, round = c.ram ? 0.15 : 0.9;
    r.steer.x = to.x * into - to.z * c.orbitDir * round; r.steer.z = to.z * into + to.x * c.orbitDir * round;
    if (out > arena.leash) { r.steer.x -= ox / out * 1.5; r.steer.z -= oz / out * 1.5; }
    const l = Math.max(1, Math.hypot(r.steer.x, r.steer.z)); r.steer.x /= l; r.steer.z /= l;
    r.lift = arena.moves.incoming(me) ? 1 : c.ram && r.el !== 'water' && r.el !== 'fire' ? -0.5 : Math.max(-1, Math.min(1, c.lift));
    if (r.t > c.rideT) arena.moves.rides.off(me, 'let');
}
// In the ice, with Fire or Water of their own: out of it, if they are good enough to think of it, after as long as anybody needs to.
function _getOut(arena, me, S) {
    const h = me.held, el = ['fire', 'water'].filter(e => Object.values(me.home).includes(e));
    if (h.kind !== 'frozen' || !el.length) return;
    h.plan ??= Math.random() < S.out ? 0.35 + S.windup + Math.random() * 0.4 : Infinity;
    if (h.t > h.plan) arena.moves.states.escape(me, el[Math.random() * el.length | 0]);
}
// Something that does that `job` ('near', 'far', 'guard'), in the element its motion is for them: their list may be one you made (Sets.js).
function _pick(me, job) {
    const list = places(me.moves, job, m => _el(me, m)), all = list.length ? list : BOT[job], [motion, stance] = all[Math.random() * all.length | 0].split('.');
    return { motion, stance, el: _el(me, motion) };
}
function _cast(arena, me, job, foe, q = _pick(me, job), least = 0, way = 0) {
    // With breath to spare, now and then what their element becomes: the same stroke.
    if (job && job !== 'guard' && me.breath > SPECIAL.least + 0.3 && Math.random() < skillOf(arena, me).special) q = { ...q, stance: SUB_OF[q.el] };
    // Made as yours is, in plain sight from the start, and never quicker than `least` s: what you see is the move itself, and it can be knocked out of their hands.
    const up = q.stance === 'air' && me.height <= 0.5, S = skillOf(arena, me), swing = _swing(S.swing), wind = Math.max(least, takes(swung(moveAt(me.moves, q.el, q.motion, q.stance), swing), me).wind, up ? BOT.rise : 0);
    if (!me.alive || !foe.alive || !me.ready) return false;
    // Now and then it is led, as yours can be: wide, and in at the end.
    const drawn = draws(moveAt(me.moves, q.el, q.motion, q.stance)) && Math.random() < S.bend * 1.4;
    const bend = drawn ? { x: 0, y: 0, on: false, path: _curl() } : Math.random() < S.bend && q.stance !== 'back' ? { x: 0, y: 0, on: true } : null;
    if (bend && !drawn) me.c.lead = { B: bend, t: -wind, x: (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.45), y: Math.random() * 0.5 - 0.1 };
    arena.cast(me, q.el, q.motion, q.stance, foe, { wind, bend, way, swing });
    const made = me.casting;
    if (up) arena.moves.after(wind - BOT.rise, () => { if (made && me.casting === made) me.body.velocity.y = BOT.hop; });       // up as it is ready to go
    return true;
}
// How a bot made its stroke: the better they are, the less often it is only the ordinary one.
const _swing = k => { const one = () => Math.random() < k ? (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6) : 0; return k > 0 ? { w: one(), s: one(), l: one() } : null; };
// A bot's thumb: aside for a moment once it has gone, then let go.
function _lead(c, dt) { const L = c.lead; if ((L.t += dt) < 0.06) return; const on = L.t < BOT.lead; Object.assign(L.B, { on, x: on ? L.x : 0, y: on ? L.y : 0 }); if (!on) c.lead = null; }
// The element a motion is for them, as it is for you.
const _el = (me, m) => elementFor(me.home, m, me.used);
const rnd = () => Math.random() - 0.5;
// Of its guards, those that stop what falls.
function _cover(arena, me, foe) {
    const all = places(me.moves, 'guard', m => _el(me, m)).map(id => id.split('.')).filter(([m, s]) => ['wall', 'guard'].includes(moveAt(me.moves, _el(me, m), m, s).kind));
    if (!all.length) return false;
    const [motion, stance] = all[Math.random() * all.length | 0];
    return _cast(arena, me, null, foe, { motion, stance, el: _el(me, motion) });
}
