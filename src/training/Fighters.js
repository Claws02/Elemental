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
import { BOT, ELEMENTS, MARK, MOVES, POSES, SKILL, TEMPO } from '../data/training.js';
import { breathe, takes } from './Tempo.js';
import { mouth, palm, wear } from './Flask.js';

const KIND = { fire: 'fire', water: 'water', earth: 'impact', air: 'wind' };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

class Fighter {
    constructor(id, name, side) { Object.assign(this, { id, name, side, charge: null, posing: null, guard: null, slowT: 0, heldT: 0, hiddenT: 0, rush: null, ride: null,
        held: null, casting: null, restT: 0, breath: 1, winded: false, last: null, wetT: 0, mudT: 0, chill: 0, rootT: 0, blindT: 0 }); }
    /** Can a move be made now? Not while another is, nor right after it, nor held (States.js). */
    get ready() { return !this.casting && !this.rush && !this.ride && !this.held && this.restT <= 0; }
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
        breathe(this, -TEMPO.back * dt);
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
    /** Carry a move of `kind` with the whole body. */
    pose(kind, el, secs = POSES.secs) {
        const p = POSES[kind]?.[el] || POSES[kind];
        if (typeof p === 'string') this.posing = { t: secs, el, ...(['dash', 'surf', 'slide', 'slam', 'jet', 'thrust', 'ball'].includes(p) ? { stance: p } : { mode: p }) };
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
    heal(k) { this.vitals.heal(k); }
    tick(dt) { super.tick(dt); if (this.slowT > 0) this.player.mired = Math.max(this.player.mired || 0, 0.1); }
}

export class CreatureFighter extends Fighter {
    constructor(c, name, side) {
        super(c.id, name, side);
        Object.assign(this, { c, body: c.body, radius: c.entry.data.radius, chest: c.sp.person ? 0.85 : 0.1 });
        c.fighter = this;
        wear(this.rig);
        c._flee = () => {};                         // nobody runs from practice (a soaked bird stays to be hit)
    }
    get alive() { return !this.c.gone && this.c.state !== 'dead' && this.c.state !== 'yield'; }
    get hp() { return Math.max(0, this.c.hp / this.c.maxHp); }
    get facing() { return this.c.facing; }
    get rig() { return this.c.model.rig; }
    get cloth() { return this.rig?.cloth; }
    /** What they are about to do: { k: how near, 0..1, el, at: to whom (null: anybody) } or null. A guard going up is no threat. */
    get tell() {
        const c = this.c, q = c.next, mv = this.casting?.mv || (c.state === 'windup' && q ? MOVES[q.el][q.motion][q.stance] : null);
        if (!this.alive || this.held || (mv && ['guard', 'wall', 'heal', 'leap'].includes(mv.kind))) return null;
        const k = c.state === 'windup' ? Math.min(1, c.t / (c.sp.charge?.windup || 0.9)) : this.casting ? 1 - Math.max(0, this.casting.t) / this.casting.of : c.sp.behaviour === 'duelist' ? 0 : c.tell || 0;
        return k > 0 ? { k, el: mv?.el || this.el, at: c.foe || null } : null;
    }
    hand(out) { if (palm(this.rig, out)) return out; const p = this.at(out), f = this.c.facing; p.x += Math.sin(f) * 0.5; p.z += Math.cos(f) * 0.5; return p; }
    face(dir) { this.c.facing = Math.atan2(dir.x, dir.z); }
    act(big) { this.c.model.anim?.[big ? 'lift' : 'throw'](); }
    hurt(amount, el, by) { this.byMove = true; this.c.react(KIND[el], amount, by?.hero ? 'player' : 'environment'); this.byMove = false; }
    heal(k) { this.c.hp = Math.min(this.c.maxHp, this.c.hp + k); }
    tick(dt) { super.tick(dt); if (this.slowT > 0) this.c.mired = 0.1; }
}

// ---- the computer Wielder -----------------------------------------------------------------------

export function addDuelists() {
    for (const el of ELEMENTS) SPECIES[`duelist_${el}`] = {
        tier: 1, young: false, person: BOT.looks[el], name: BOT.names[el], behaviour: 'duelist', element: el,
        hp: 100, radius: 0.42, mass: 70, speed: BOT.speed, sense: 60, reach: 1.2,
        attack: { damage: 0, every: 2 }, charge: { windup: SKILL.normal.windup }, weak: { impact: 1, fire: 1, water: 1, wind: 1 }, fears: [], fleeAt: 0, look: {},
    };
    BEHAVIOURS.duelist = {
        own: true,
        init: c => { c.wait = 1 + Math.random() * 1.5; c.turnT = 0; c.dodge = null; },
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
            if (c.hp <= 0) { c.hp = 0; c.frozen = 0; if (c.ice) c.ice.visible = false; c._to('yield'); EventBus.emit(EV.CREATURE, { id: c.id, species: 'duelist', to: 'yielded', cause }); }
            return null;
        },
        channel: c => c.state === 'windup' ? { pitch: 0.2, yaw: 0, element: c.next?.el || c.sp.element, mode: 'holding' } : c.fighter?.posing?.mode ? { pitch: 0, yaw: 0, element: c.fighter.posing.el, mode: c.fighter.posing.mode } : null,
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
        const me = c.fighter, S = SKILL[arena.set.skill], b = c.body, foe = arena.nearest(me, true);
        c.sp.charge.windup = S.windup; c.foe = foe;
        if (me.held) { _getOut(arena, me, S); return; }
        if (!foe || arena.over) { b.velocity.x *= 0.85; b.velocity.z *= 0.85; return; }
        _v.set(foe.body.position.x - c.pos.x, 0, foe.body.position.z - c.pos.z);
        const d = Math.max(0.01, _v.length()), to = _v.clone().divideScalar(d);
        if (me.rush) { c._face(Math.atan2(to.x, to.z), 12 * dt); return; }
        if (me.casting) { c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        if (me.ride) { _steer(arena, me, foe, to, d, dt); return; }
        // Now and then, up on their element: the one in their hands, or their own (as yours is).
        if (c.state !== 'windup' && me.ready && me.breath > 0.75 && c.wait > 0.2 && d < 16 && Math.random() < S.ride * dt) { if (arena.moves.rides.start(me, arena.rideOf(me), foe)) { c.rideT = 1.4 + Math.random() * 2; c.turnT = 0; return; } }
        // Under their own roof while something falls.
        if (c.cover > 0) { c.cover -= dt; b.velocity.x *= 0.7; b.velocity.z *= 0.7; c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        // Something coming at them: step out of its way, or guard, if they are good enough to.
        const shot = arena.moves.incoming(me);
        if (shot && shot.seen !== c.id) {
            shot.seen = c.id;
            const r = Math.random(), falls = shot.v.y < -6;
            if (falls && me.ready && r < S.guard * 1.6) { if (_cast(arena, me, _covers(me), foe)) c.cover = 1.1; }       // out from under it, or under cover
            else if (r < S.dodge) { const s = Math.random() < 0.5 ? 1 : -1; c.dodge = { t: 0.32, x: falls ? (c.pos.x - shot.p.x || rnd()) : -shot.v.z * s, z: falls ? (c.pos.z - shot.p.z || rnd()) : shot.v.x * s }; const l = Math.hypot(c.dodge.x, c.dodge.z) || 1; c.dodge.x /= l; c.dodge.z /= l; }
            else if (r < S.dodge + S.guard) {
                // In kind, if they have that element, timed as you would have to; or behind a guard.
                const el = shot.look === 'ice' ? 'water' : shot.mv.el, motion = Object.keys(me.home).find(m => me.home[m] === el);
                if (Math.random() < 0.5 && motion) _cast(arena, me, null, foe, { motion, stance: 'still', el }); else if (!me.guard) _cast(arena, me, BOT.guard, foe);
            }
        }
        if (c.dodge && (c.dodge.t -= dt) > 0) { b.velocity.x = c.dodge.x * BOT.dodgeSpeed; b.velocity.z = c.dodge.z * BOT.dodgeSpeed; c._face(Math.atan2(to.x, to.z), 8 * dt); return; }
        // Round the target, at a distance that suits, never out of the ring.
        if ((c.turnT -= dt) <= 0) { c.turnT = 1.2 + Math.random() * 2; c.orbitDir = Math.random() < 0.5 ? 1 : -1; c.like = BOT.range[0] + Math.random() * (BOT.range[1] - BOT.range[0]); }
        if (c.state !== 'windup') {
            _w.set(-to.z * c.orbitDir * 0.7 + to.x * Math.max(-1, Math.min(1, (d - c.like) * 0.4)), 0, to.x * c.orbitDir * 0.7 + to.z * Math.max(-1, Math.min(1, (d - c.like) * 0.4)));
            const o = arena.centre, ox = c.pos.x - o.x, oz = c.pos.z - o.z, out = Math.hypot(ox, oz);
            if (out > BOT.leash) { _w.x -= ox / out * 1.5; _w.z -= oz / out * 1.5; }
            move(_w.normalize(), BOT.speed);
        } else { b.velocity.x *= 0.85; b.velocity.z *= 0.85; }
        c._face(Math.atan2(to.x, to.z), 8 * dt);
        c.wait -= dt;
        if (c.state !== 'windup' && c.wait <= 0 && me.ready && !me.winded && d < 20) { c.next = _pick(me, Math.random() < BOT.careful ? BOT.guard : d < 5 ? BOT.near : BOT.far); c._to('windup'); }
        if (c.state === 'windup' && c.t >= S.windup) {
            _cast(arena, me, null, foe, c.next, S.windup);
            c.wait = S.every * (0.75 + Math.random() * 0.5);
            c._to('circle');
        }
    };
}

// Riding: round the foe, or through them; up out of the way of what comes; off it when they have had enough.
function _steer(arena, me, foe, to, d, dt) {
    const c = me.c, r = me.ride, near = d < 4.5, o = arena.centre, ox = c.pos.x - o.x, oz = c.pos.z - o.z, out = Math.hypot(ox, oz);
    if ((c.turnT -= dt) <= 0) { c.turnT = 0.7 + Math.random(); c.orbitDir = Math.random() < 0.5 ? 1 : -1; c.ram = Math.random() < 0.55; c.lift = Math.random() * 1.6 - 0.5; if (Math.random() < 0.3) arena.moves.rides.boost(me); }
    const into = c.ram ? 1 : near ? -0.4 : 0.35, round = c.ram ? 0.15 : 0.9;
    r.steer.x = to.x * into - to.z * c.orbitDir * round; r.steer.z = to.z * into + to.x * c.orbitDir * round;
    if (out > BOT.leash) { r.steer.x -= ox / out * 1.5; r.steer.z -= oz / out * 1.5; }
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
// One of `list`, in the element that motion is for them: `home` (Motions.js), as yours is.
function _pick(me, list) {
    const [motion, stance] = list[Math.random() * list.length | 0].split('.');
    return { motion, stance, el: me.home[motion] };
}
function _cast(arena, me, list, foe, q = _pick(me, list), shown = 0) {
    // What they have shown already counts toward the move's own wind-up: no less than yours, no more than twice.
    const mv = MOVES[q.el][q.motion][q.stance], wind = Math.max(0, takes({ ...mv }, me).wind - shown);
    const go = () => me.alive && foe.alive && me.ready && arena.cast(me, q.el, q.motion, q.stance, foe, { wind });
    if (q.stance !== 'air' || me.height > 0.5) return go();
    me.body.velocity.y = BOT.hop;                            // up first, as you would
    arena.moves.after(0.3, go);
    return true;
}
const rnd = () => Math.random() - 0.5;
// Of its guards, those that stop what falls.
const _covers = me => BOT.guard.filter(id => { const [m, s] = id.split('.'), mv = MOVES[me.home[m]][m][s]; return ['wall', 'guard'].includes(mv.kind); });
