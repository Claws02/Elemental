// ============================================================
// TRAINING ARENA — new controls, tried out where they can't hurt the game
// ============================================================
//
// Loaded for scene "training" only (main.js), as Game.js's `lab`. It sits on
// top of the ordinary game:
//
//   not locked on   the game's own controls, exactly; a touch on an enemy locks on
//                   (unless targeting is off: the crosshair, or the setup)
//   locked on       the camera keeps the target ahead, and a motion anywhere on
//                   the right of the screen casts (Motions.js reads it, Moves.js does it)
//
// What is on trial is in the panel (Panel.js) and data/training.js CHOICES:
// all four elements or one of them; whether how you move changes the move.
// The results of each way are kept, side by side, to choose by.
// docs/TRAINING.md has the questions it is here to answer.
// ============================================================
import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import { EventBus, EV } from '../core/EventBus.js';
import { DRAW, TAKE, TOPPLE, GREAT, HOLDS, MOTION, MOTIONS, STEER, CAST, CAM, OPPONENTS, SKILL, ELEMENTS, CHOICES, ROUND, COMBOS, POWER, BOT, TEMPO, WARN, RIDE, RIDES, MASTERY, SETS, STAGE, BLOW, ROOM } from '../data/training.js';
import { GROUND } from '../data/battle.js';
import { beat, elementFor, elementsOf, readMotion, readStance, nextInString, strokeEnd } from './Motions.js';
import { HeroFighter, CreatureFighter, addDuelists, think } from './Fighters.js';
import { wear } from './Flask.js';
import { redress } from '../art/HeroModel.js';
import { fighter, fighterLook } from '../data/looks.js';
import { npcModel } from '../story/Npc.js';
import { Moves } from './Moves.js';
import { Stage } from './Stage.js';
import { Hands } from './Hands.js';
import { Topple } from './Topple.js';
import { draws } from './Drawn.js';
import { rankOf } from './Power.js';
import { breathe, takes } from './Tempo.js';
import { saved } from './Boosts.js';
import { Panel } from './Panel.js';
import { Coach } from './Coach.js';
import { named } from '../net/Cup.js';
import { Versus } from './Versus.js';
import { Tourney } from './Tourney.js';
import { Battle } from './Battle.js';
import { Couch } from './Couch.js';
import { Purse } from './Purse.js';
import { Record } from './Record.js';
import { Mastery } from './Mastery.js';
import { readSwing, swung, told, usual } from './Swing.js';
import { blank, homeOf, kept as keptSets, moveAt, NOTHING, shuffled } from './Sets.js';
import { GEMS, SPECIAL, SUBS, SUB_OF, pairOf } from '../data/subtypes.js';

export const KEY = 'elemental.training';
const _v = new THREE.Vector3(), _f = new THREE.Vector3();

export const training = g => new Training(g);

export class Training {
    constructor(g) { this.g = g; this.begin(); }
    begin() {
        const g = this.g; this.room = g.battle ? GROUND : ROOM;
        addDuelists();
        const saved = _read();
        this.set = Object.fromEntries(Object.entries(CHOICES).map(([k, all]) => [k, all.includes(saved.set?.[k]) ? saved.set[k] : all[0]]));
        this.results = saved.results || {}; this.cups = { played: +saved.cups?.played || 0, won: +saved.cups?.won || 0, best: +saved.cups?.best || 0, name: named(saved.cups?.name), climb: { best: +saved.cups?.climb?.best || 0, runs: +saved.cups?.climb?.runs || 0, run: saved.cups?.climb?.run || null } };       // tournaments (Tourney.js)
        this.purse = new Purse(saved.purse, () => this.keep());
        this.record = new Record(saved.record, this.cups, () => this.keep());
        this.mastery = new Mastery(saved.mastery);
        Object.assign(this, keptSets(saved.sets, saved.slot, this.set.element));           // this.sets, this.slot: your movesets, and the one you have on
        this.look = this.purse.mine(fighter(saved.look));                      // your fighter (MyLook.js), or null: as the story has them
        this.mine = usual(saved.mine);                        // how fast this thumb usually is (Swing.js)
        this.centre = { x: 0, z: 0 };
        if (this.look) redress(g.player.rig, npcModel(fighterLook(this.look)));
        this.hero = new HeroFighter(g.player, g.vitals);
        this.fighters = [this.hero];
        this.moves = new Moves(g, this);
        this.hands = new Hands(this);
        this.stage = new Stage(this); this.fov = g.cam.baseFov; g.cam.baseFov = STAGE.fov;
        this.topple = new Topple(this);
        this.moves.show();
        Renderer.warm([...this.moves.warm, ...this.stage.materials]);
        this.target = null; this.touch = null; this.holdOn = null; this.last = null; this.queued = null; this.told = false;
        this.over = null; this.round = 0;
        g.vitals.floor = 1;                                   // beaten here is a new round, not a death
        g.vitals.soften = (a, cause, from) => ROUND.toll * (from && !ELEMENTS.includes(cause) && this.hero.guard ? a * this.hero.guard.cut : a); g.vitals.mends = ROUND.toll;
        if (g.glide) g.glide.cold = true;                     // air lets you float down here, and no fire carries you up
        this.panel = new Panel(this);
        this.off = [EventBus.on(EV.HURT, e => { if (this.tally) this.tally.taken += e.amount; })];
        this._key = e => { if (e.code === 'Tab') { e.preventDefault(); this.next(); } };
        addEventListener('keydown', this._key);
        this.start();
        this.duel = this.cup = this.couch = null; this.eye = null;
        const asked = new URLSearchParams(location.search);
        if (asked.has('couch') || g.couch) this.twoPlayers();
        else if (g.battle) { this.cup = new Battle(this); this.cup.open(); }
        else if (asked.has('cup') || g.cup) this.tourney();
        else if (asked.has('join') || g.online) this.online();
        else if (g.choose || g.mine) this.asked = 0.4;                  // from the title: who are you fighting, first, or your movesets (once there is a picture behind it)
    }

    /** What you chose, and what you have earned, on this device. */
    keep() { _write(this); }
    /** s until the hero can make another move. */
    get wait() { const h = this.hero; return h.held ? h.held.secs - h.held.t : h.casting ? h.casting.t + h.casting.rest : h.restT; }
    set wait(t) { const h = this.hero; if (h.casting) h.casting.rest = t; h.restT = t; }
    /** Locked on: the right thumb casts. */
    get on() { return !!this.target; }
    /** Who it is against: one of the setup's, or somebody online (Versus.js). */
    get against() { return this.versus?.game || OPPONENTS[this.trial || this.set.opponent]; }
    /** The one that is on: a tournament (Tourney.js), or a duel with a friend (Versus.js). Each says who it is against, who has won, and what crosses to other phones. */
    get versus() { return this.couch?.on ? this.couch : this.cup?.on ? this.cup : this.duel; }
    /** Two on one screen: a camera each (Game.js draws those, and goes by the middle between them). */
    get views() { return this.couch?.views || null; }
    get heart() { return this.couch?.on ? this.couch.heart : null; }
    lookAll(dt) { this.couch.look(dt); }
    idle(dt) { this.couch?.idle(dt); }
    /** More than one against you. */
    get crowd() { let n = 0; for (const f of this.fighters) if (!f.hero && f.alive) n++; return n > 1; }
    /** Somebody else is in here too: the world can't be paused. */
    get live() { return !!this.versus?.shared; }
    /** In a tournament, or a room with somebody, or waiting for them: between rounds too. */
    get met() { return !!this.versus?.met_; }
    /** The elements they fight with: the ones named, or yours. */
    get theirs() { return this.set.theirs === 'same' ? this.set.element : this.set.theirs; }
    /** The moves you chose (Sets.js). The Lessons teach the list as it is written. */
    get chosen() { return this.against.lessons ? NOTHING : this.sets[this.slot]; }
    /** Which element each of your strokes is. */
    get home() { return homeOf(this.chosen, this.set.element); }
    /** Change the set you have on: `s` is all of it (Sets.js `put`, `give`). */
    choosing(s) { this.sets[this.slot] = s; this.last = null; this.keep(); this._share(); this.panel.refresh(); this.versus?.stir(); }
    /** Your fighter: `a` as data/looks.js keeps it, or null: as they were. */
    dress(a) { this.look = fighter(a); redress(this.g.player.rig, npcModel(fighterLook(this.look))); wear(this.g.player.rig); this.keep(); this.versus?.stir(); }
    /** A new set, and it is on: `s`, or one with nothing in it yet. → false: there are as many as there can be */
    another(s = blank(this.set.element)) { if (this.sets.length >= SETS.most) return false; this.sets.push(s); this.wear(this.sets.length - 1); return true; }
    /** The set you have on, gone; the one beside it is on. There is always one. */
    discard() { if (this.sets.length < 2) return; const i = Math.max(0, this.slot - 1); this.sets.splice(this.slot, 1); this.slot = i; this.wear(i); }
    /** Your moves, on three who stand there and never hit back, till `null`: then it is as it was. */
    trying(on) { this.trial = on ? 'partners' : null; this.start(); this.panel.trying(!!on); }
    /** Another of your sets, and the elements it fights with. (From a board, where nothing is being fought: `quiet`.) */
    wear(i, quiet = false) {
        if (quiet && this.sets[i]) { this.slot = i; this.set.element = this.sets[i].mix; this.last = null; this.keep(); this.panel.refresh(); this.versus?.stir(); return; }
         if (!this.sets[i]) return; this.slot = i; const mix = this.sets[i].mix; if (mix !== this.set.element && !this.live) this.choose('element', mix); else this.choosing(this.sets[i]); }
    // Whoever fights as you do has it at once.
    _share() { if (this.set.theirs === 'same') for (const f of this.fighters) if (!f.hero && f.home) { f.moves = this.chosen; f.home = this.home; } }
    online() { this.cup?.leave(); this.duel ||= new Versus(this); this.duel.open(); }
    /** Two players, one screen (Couch.js). */
    twoPlayers() { if (this.duel?.link) this.duel.leave(); if (this.cup?.on) this.cup.leave(); this.couch ||= new Couch(this); this.couch.open(); }
    /** The tournament: alone at once, or with friends. */
    tourney() { if (this.duel?.link) this.duel.leave(); this.cup ||= new Tourney(this); this.cup.open(); }

    // ---- a round ---------------------------------------------------------------------------------------

    /** `on`: the next round of the same fight. What each has gathered toward a great move goes with them. */
    start(on = false) {
        const g = this.g, O = this.against, S = SKILL[this.set.skill], kept = on && !O.passive ? this.fighters.map(f => f.will || 0) : [];
        if (O.lessons) this.set.lock = 'on';
        this.letGo(); this.moves.clear(); this.topple.stand();
        for (const f of this.fighters.slice(1)) if (g.creatures.all.includes(f.c)) g.creatures._remove(f.c);
        this.fighters = [this.hero];
        this.over = null; this.thumb = null; this.g.cam.play(null); this.unlock();
        this.tally = { casts: 0, landed: 0, taken: 0, t: 0 };
        this.round++;
        const b = g.player.body; if (g.player.climb) g.player.letClimb();
        b.position.set(0, g.world.terrain.height(0, ROUND.from) + 0.6, ROUND.from); b.velocity.set(0, 0, 0);
        g.player.facing = Math.PI; g.cam.yaw = 0; g.cam.pitch = this.view.pitch; g.cam.dist = Math.max(g.cam.dist, this.view.dist);
        this.hero.boost = null; this.hero.out = false; this.hero.slowT = 0; this.eye = null; this.leash = this.room.leash;
        g.vitals.health = ROUND.heroHp;
        this.hero.landed = {}; this.hero.grew = 0; this.hero.breath = 1; this.hero.winded = false; this.hero.restT = 0;
        g.vitals.invulnerable = this.set.hurt === 'off';
        for (let i = 0; i < (O.bots || 0); i++) {
            // Your list is theirs, whatever you chose, or the elements you name.
            const mix = this.theirs, els = elementsOf(mix), el = els[(i + this.round) % els.length], own = els.length === 1;
            const a = O.ffa ? (i + 1) / (O.bots + 1) * 6.283 : O.passive || O.bots > 1 ? Math.PI + (i - (O.bots - 1) / 2) * 0.7 : Math.PI, r = O.ffa ? 11 : 6;
            const x = Math.sin(a) * r, z = Math.cos(a) * r, group = g.creatures.spawn({ id: `Bot_${this.round}_${i + 1}`, species: `duelist_${el}`, x, y: g.world.terrain.height(x, z), z, count: 1, spread: 0.01, aggressive: true });
            for (const c of group.members) {
                const f = new CreatureFighter(c, O.passive ? 'Partner' : own ? c.sp.name : BOT.names.all, O.ffa ? c.id : 'bots');
                f.lead = S.lead; f.dmgK = S.dmg; f.moves = this.set.theirs === 'same' ? this.chosen : O.passive ? NOTHING : shuffled(blank(mix), SETS.bots[this.set.skill]); f.home = homeOf(f.moves, mix);
                c.hp = c.maxHp = S.hp / (O.passive ? 1 : ROUND.toll);
                c.mind = think(this, { passive: O.passive });
                this.fighters.push(f);
            }
        }
        for (const [i, it] of (O.creatures || []).entries()) {
            const x = i * 5 - 2, z = -7, group = g.creatures.spawn({ id: `Bot_${this.round}_c${i}`, x, y: g.world.terrain.height(x, z), z, aggressive: true, embers: false, damage: S.dmg, ...it });
            for (const c of group.members) { c.hp = c.maxHp = c.maxHp / ROUND.toll; this.fighters.push(new CreatureFighter(c, c.sp.name, 'bots')); }
        }
        this.fighters.forEach((f, i) => { f.will = kept[i] || 0; });
        if (O.online) { this.versus.enter(); this.panel.refresh(); this.panel.coach(null); this.coach = null; return; }
        this.panel.refresh();
        this.coach = O.lessons ? new Coach(this) : (this.panel.coach(null), null);
        this.panel.say(O.lessons ? 'Lessons' : O.passive ? 'Practice' : `Round ${this.round}`, null);
        if (!O.lessons) this.panel.hint(this.set.lock === 'on' ? 'Tap an enemy to lock on and fight.' : 'Targeting is off: fight with the elements themselves.');
    }
    /** Lessons: strayed `far` m out, or apart, or closer than `near`, you and your partner are back in the middle. */
    together(far, near = 0) {
        const a = this.hero.body.position, f = this.fighters[1], b = f?.body.position;
        if (!b || this.hero.rush || this.hero.held || f.held || (Math.max(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), Math.hypot(a.x - b.x, a.z - b.z)) < far && Math.hypot(a.x - b.x, a.z - b.z) >= near)) return;
        this.moves.clear(); this.letGo();
        for (const [q, z] of [[this.hero, 3], [f, -5]]) { q.body.position.set(0, this.g.world.terrain.height(0, z) + 1, z); q.body.velocity.set(0, 0, 0); this.moves.story._dust(this.moves._foot(q.body.position), 8, 1.6); }
        this.g.cam.yaw = 0;
    }
    _end(won) {
        if (this.over) return;
        this.letGo();
        this.over = { won, t: 0 };
        this._last(won ? this.target || this.fighters.find(f => !f.hero) : this.hero);
        const k = this.set.lock === 'off' ? 'free' : this.set.movement, T = this.tally, r = this.results[k] ||= { played: 0, won: 0, casts: 0, landed: 0, taken: 0 };
        r.played++; r.won += won ? 1 : 0; r.casts += T.casts; r.landed += T.landed; r.taken += Math.round(T.taken);
        this.keep();
        this.panel.say(won ? 'You win' : 'Knocked out', null, `${T.casts ? `${T.landed} of ${T.casts} attacks landed · ` : ''}${Math.round(T.taken)} damage taken · ${Math.round(T.t)} s`, ROUND.again);
    }
    /** The last blow, seen from beside it: slowly round whoever it felled. */
    _last(f) {
        const p = f?.body.position; if (!p) return;
        const y = this.g.cam.yaw + 0.75, at = (a, d, h) => ({ x: p.x + Math.sin(a) * d, y: p.y + h, z: p.z + Math.cos(a) * d }), look = { x: p.x, y: p.y + 0.35, z: p.z };
        this.g.juice.stop('last', p); this.g.cam.play({ from: at(y, 6.4, 2.1), to: at(y + 0.85, 4.2, 0.9), look, secs: 1.9, hold: 0.3 });
    }
    choose(key, value) {
        if (!CHOICES[key].includes(value)) return;
        this.set[key] = value;
        if (key === 'element') this.sets[this.slot] = { ...this.sets[this.slot], mix: value };
        this.keep();
        this.last = null; this.told = false; this.due = null;
        // Online, between rounds: nobody to start again against. The round behind the lobby is over when you leave.
        if (key === 'element' && this.met) { this.versus.stir(); this.panel.refresh(); return; }
        if (key === 'lock' && value === 'off') this.unlock();
        if (key === 'power') { this.hero.landed = {}; this.hero.grew = 0; }
        if (key === 'hurt') this.g.vitals.invulnerable = value === 'off';
        else if (['opponent', 'theirs', 'skill'].includes(key) || (key === 'element' && this.set.theirs === 'same') || (['element', 'movement'].includes(key) && this.coach)) this.start();
        this.panel.refresh();
    }

    // ---- the lock ----------------------------------------------------------------------------------------

    nearest(me, see = false) {
        let best = null, bd = Infinity;
        const p = me.body.position;
        for (const f of this.fighters) {
            if (!this.moves.enemy(me, f) || (see && f.hiddenT > 0)) continue;
            const d = p.distanceTo(f.body.position);
            if (d < bd) { bd = d; best = f; }
        }
        return best;
    }
    lock(f) {
        if (!f || f === this.target || this.hero.out) return;
        const first = !this.target;
        this.letGo();
        this.target = f;
        this.coach?.did('lock');
        if (first) { this.g.intent.release?.({ flick: false, vx: 0, vy: 0, x: 0, y: 0 }); this._howTo(); }
        this.sound('menu');
    }
    _howTo() { if (!this.coach) this.panel.hint('Right thumb: tap, swipe or draw a circle. Hold still till it sparks first, and it is a special move.'); }
    unlock() {
        this.letGo();
        this.target = null; this.touch = null; this.queued = null;
        this.g.player.faceTarget = null;
        this.panel?.trail(null);
    }
    /** The crosshair held: targeting on (touch an enemy to lock on) or off (the game's own controls, whatever you touch). */
    targeting(on = this.set.lock === 'off') {
        if (this.live) return this.panel.hint('Online, you are always locked on.');
        this.choose('lock', on ? 'on' : 'off');
        this.panel.say(on ? 'Targeting on' : 'Targeting off', null, on ? 'tap an enemy, or the crosshair, to lock on' : 'the regular controls, for everything');
    }
    get greatFull() { return GREAT.full; }
    /** The crosshair tapped (or Tab): the nearest, then the next one round. */
    next() {
        if (this.set.lock === 'off') { this.panel.hint('Targeting is off. Hold the crosshair to turn it on.'); return; }
        const all = this.fighters.filter(f => this.moves.enemy(this.hero, f));
        if (!all.length) return;
        if (!this.target) return this.lock(this.nearest(this.hero));
        if (all.length === 1) return;
        const h = this.hero.body.position, way = f => Math.atan2(f.body.position.x - h.x, f.body.position.z - h.z);
        all.sort((a, b) => way(a) - way(b));
        this.lock(all[(all.indexOf(this.target) + 1) % all.length]);
    }
    /** Where on screen, px; null behind the camera. */
    screen(f, up = 0) {
        f.at(_v); _v.y += up;
        _v.project(this.g.cam.cam);
        return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight };
    }
    _under(x, y, px, not = null) {
        let best = null, bd = px;
        for (const f of this.fighters) {
            if (f === not || !this.moves.enemy(this.hero, f)) continue;
            const s = this.screen(f), d = s ? Math.hypot(s.x - x, s.y - y) : Infinity;
            if (d < bd) { bd = d; best = f; }
        }
        return best;
    }

    // ---- the right thumb ------------------------------------------------------------------------------------

    press(x, y, at = performance.now()) {
        if (this.versus?.waiting) return true;
        if (this.over) return this.on;
        if (this.hero.out) return true;                      // beaten, and the others go on: there is nothing for a thumb to do
        if (this.hero.leads) { this.touch = { spent: true }; return true; }
        // Held, a touch is a struggle; and in ice, the motion it makes may be the way out (release).
        if (this.hero.held) { this.moves.states.struggle(this.hero); this.touch = { grip: true, pts: [{ x, y }], far: 0, still: 0 }; return true; }
        // Locked on, what is in the air under the finger is yours, and the finger leads it (Take.js).
        if (this.target && this._take(x, y)) return true;
        // With targeting off, it is caught, and from here on the game's own (Hands.js).
        if (!this.live && !this.target && this.hands.press(x, y)) { this.letGo(); this.touch = null; this.passing = true; return true; }
        if (!this.target) {
            const f = this.set.lock === 'off' || this.g.channel.held ? null : this._under(x, y, CAST.pickPx);
            // A wall in the way: a flick cuts it, a tap is still a tap on whoever is behind it.
            if (!this.g.channel.held && this.hands.pressWall(x, y)) { this.hands.behind = f; return true; }
            if (!f) return false;
            this.lock(f);
            this.touch = { spent: true };
            return true;
        }
        this.letGo();
        const t = performance.now();
        if (this.target) this.moves.chains.begin(this.hero, this.target);
        this.touch = { pts: [{ x, y, t: at }], down: at, t0: t, moved: t, far: 0, still: 0, air: this.stance === 'air', at: this.t };
        // A standing stone under it: rest there, and it is the stone you have hold of (Topple.js).
        const i = this.topple.can(this.hero) ? this.topple.at(x, y) : -1;
        if (i >= 0) this.touch.stone = i;
        return true;
    }
    second() { return true; }                // a stray finger means nothing
    // ---- held till it sparks: the subtypes (data/subtypes.js, D-051) --------------------------------------------------
    //
    // A thumb that comes down and stays still charges what it is about to make. After SPECIAL.holdMs it sparks, and whatever it does then, let go, swipe or
    // circle, is its element's subtype. Moved before that, it leads what a tap makes, as ever; still for SPECIAL.waitMs more, and the element is kept up (not in the lesson about it: there it waits for you).

    /** Breath enough to begin one? */
    get special() { const h = this.hero; return !h.winded && h.breath >= SPECIAL.least; }
    /** How far the thumb that is down has got with it, 0..1; 1: it has sparked. */
    get charging() { const t = this.touch; return !t?.pts ? 0 : t.sub ? 1 : _rests(t) && this.target && !this.over && !this.versus?.waiting && !this.holdOn && t.stone === undefined && this.special ? Math.min(0.99, (performance.now() - t.t0) / SPECIAL.holdMs) : 0; }
    // Over a few frames as well as so many ms: on a slow phone too there is time to begin to lead before it sparks. Without the breath for one (`poor`)
    // there is no spark, and the element is kept up as soon as MOTION.holdMs says.
    _charge(t, now) {
        if (t.sub || t.poor || this.over || this.versus?.waiting || !_rests(t) || this.holdOn || this.hero.held || t.stone !== undefined) return;
        if ((t.rested = (t.rested || 0) + 1) <= MOTION.waits || now - t.t0 < SPECIAL.holdMs) return;
        if (!this.special) { t.poor = true; this.panel.dear(); return; }
        const p = t.pts.at(-1); t.sub = true; t.lit = now; t.shown = 0; t.beat = null; t.pts = [{ x: p.x, y: p.y, t: now }]; t.far = 0; t.rest = null;          // (the stroke begins here)
        this.sound('spark'); this.g.haptics?.impact('LIGHT', 'spark');
    }
    // By the clock on the touches themselves it was quicker than that, and only the phone was slow to hear of it: an ordinary one after all.
    _late(t, at) { if (at - t.down >= SPECIAL.holdMs) return; t.sub = false; t.t0 = performance.now(); t.rested = t.still = 0; }
    /** `way`: every place the thumb passed since the last frame, so a quick circle is still a circle when frames are long. */
    drag(x, y, way = [], at = performance.now()) {
        const t = this.touch;
        if (this.passing) { this.g.intent.drag(x, y); return true; }
        if (this.hands.wallT) return true;
        if (!t) return this.on;
        if (t.spent) return true;
        if (t.ride) { this._thumb(t.ride, x, y); return true; }
        if (t.take) { t.take.x = x; t.take.y = y; return true; }
        if (t.fell) { this._point(t.fell, x, y); return true; }
        if (t.lead) { this._lead(t.lead, x, y); return true; }
        const l = t.pts[t.pts.length - 1], had = t.pts.length;
        // It stopped a moment, and goes on: that was the move, and this leads it.
        if (t.beat && !t.grip && !(t.sub && t.far < MOTION.tapPx) && Math.hypot(x - t.beat.x, y - t.beat.y) > MOTION.restPx) { this._took(t, t.pts, t.beat, x, y); return true; }
        if (t.sub && t.far < MOTION.restPx) this._late(t, way[0]?.timeStamp ?? at);
        if (t.sub && t.far < MOTION.restPx) t.pts[0].t = (way[0]?.timeStamp ?? at) - 16;          // it was only waiting: the stroke's time runs from when it sets off
        for (const e of way) { t.pts.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); t.far = Math.max(t.far, Math.hypot(e.clientX - t.pts[0].x, e.clientY - t.pts[0].y)); }
        t.pts.push({ x, y, t: at });
        if (Math.hypot(x - (t.rest?.x ?? t.pts[0].x), y - (t.rest?.y ?? t.pts[0].y)) > MOTION.restPx) { t.moved = performance.now(); t.still = 0; t.beat = null; t.rest = { x, y }; }
        t.far = Math.max(t.far, Math.hypot(x - t.pts[0].x, y - t.pts[0].y));
        const n = t.grip || t.far < MOTION.corner.from ? 0 : strokeEnd(t.pts, had);
        if (n) { this._took(t, t.pts.slice(0, n), t.pts[n - 1], x, y); return true; }
        if (t.far >= MOTION.tapPx && l) { t.motion = readMotion(t.pts); this.panel.trail(t.pts, t.sub ? SUB_OF[this._elementOf(t.motion)] : this._elementOf(t.motion), this.set.swing === 'on' ? readSwing(t.pts, t.motion, this.mine).w : 0); }
        return true;
    }
    release(r = {}) {
        const t = this.touch;
        this.hands.feeble(r);
        if (this.passing) { this.passing = false; this.touch = null; this.g.intent.release(r); return true; }
        if (this.hands.wallT) { this.hands.releaseWall(r); return true; }
        if (!t) return this.on;
        this.touch = null;
        this.panel.trail(null);
        if (t.spent) return true;
        if (t.ride) { this.moves.rides.off(this.hero, 'let'); return true; }
        if (t.take) { const G = this.moves.take.of(this.hero); if (G) this.moves.take.let(G); return true; }
        if (t.fell) { const h = t.fell; this.topple.let(h); return true; }
        if (t.lead && !this.holdOn) { this._unlead(); return true; }
        if (this.holdOn) { this.letGo(); return true; }
        if (t.sub && t.far < MOTION.restPx) this._late(t, r.t ?? performance.now());
        if (r.x !== undefined) t.pts.push({ x: r.x, y: r.y, t: r.t ?? performance.now() });
        const m = readMotion(t.pts);
        if (t.grip) { this._getOut(m); return true; }
        // A tap right on somebody else: them, instead.
        if (m === 'tap' && !t.sub) { const f = this._under(r.x ?? t.pts[0].x, r.y ?? t.pts[0].y, CAST.switchPx, this.target); if (f) { this.lock(f); return true; } }
        this.motion(m, t.air ? 'air' : this.stance, t.at, { ...this._swing(t.pts, m, t.sub), sub: t.sub });          // begun in the air, it is meant for the air, though the jump may end first
        return true;
    }
    // ---- the thumb that stays down (Steer.js) ------------------------------------------------------------------

    // The stroke `pts` is done: cast it, and from `at` on the thumb leads it.
    _took(t, pts, at, x, y) {
        const m = readMotion(pts);
        if (m === 'tap' && this.set.movement === 'off' && !this.hero.ready) { t.spent = true; return; }
        this._leading(t, at);
        const mv = this.motion(m, t.air ? 'air' : this.stance, t.at, { ...this._swing(pts, m, t.sub), bend: this.bend, sub: t.sub });
        if (mv && draws(mv)) t.lead.drew = true;                // the whole line shows, from the start: it is made of that
        this._lead(t.lead, x, y);
    }
    // How the stroke was made, beside which one it was: { way, swing } for Moves.cast.
    _swing(pts, m, sub) { if (sub && m === 'tap') return { way: 0 };          // (it was held to charge it, not to make it hard)
        if (this.set.swing === 'off') return { way: m === 'tap' ? 0 : _side(pts) }; const g = readSwing(pts, m, this.mine, true); return { way: g.way, swing: g }; }
    // From here on, whatever `t` does leads.
    _leading(t, at) { this._unlead(); this.bend = { x: 0, y: 0, on: true, path: [] }; t.lead = { x: at.x, y: at.y, x0: at.x, y0: at.y, line: [{ x: at.x, y: at.y }] }; if (this.live) this.versus.bent(this.bend); return this.bend; }
    _lead(a, x, y) {
        const B = this.bend, T = STEER.px; if (!B) return;
        // Its middle follows a long reach, so turning back is as quick as setting out.
        const dx = x - a.x, dy = y - a.y, l = Math.hypot(dx, dy); if (l > T) { a.x = x - dx / l * T; a.y = y - dy / l * T; }
        B.x = (x - a.x) / T; B.y = (a.y - y) / T;
        // The whole line of it, in metres: what is drawn follows that, not only which way the thumb leans (Drawn.js).
        const q = a.line.at(-1); if (Math.hypot(x - q.x, y - q.y) > 5 && Math.hypot(x - a.x0, y - a.y0) > DRAW.from) { a.line.push({ x, y }); B.path.push({ x: (x - a.x0) / DRAW.px, y: (a.y0 - y) / DRAW.px }); }
        if (Math.hypot(B.x, B.y) > 0.5) this.coach?.did('steer');
        if (this.moves.drawn.drawing(this.hero)) a.drew = true;
        this.panel.trail(a.drew ? a.line : [{ x: a.x, y: a.y }, { x, y }], this.hero.used);
        if (this.live) this.versus.bent(B);
    }
    _unlead() { const B = this.bend; if (!B) return; B.on = false; B.x = B.y = 0; this.bend = null; this.panel?.trail(null); if (this.live) this.versus.bent(B); }
    // ---- what is not yours, in your hand: a shot of theirs, a standing stone (D-045) -----------------------------

    // The nearest of theirs in the air under the finger: yours. → true if there was one
    _take(x, y) {
        const T = this.moves.take; if (!T.can(this.hero) || this.over) return false;
        let best = null, bd = 1;
        for (const o of T.all(this.hero)) { const s = this._glass(o.p); if (!s) continue; const d = Math.hypot(s.x - x, s.y - y) / (TAKE.pickPx + s.k * (o.wave ? 1.1 : o.q.r)); if (d < bd) { bd = d; best = o; } }
        if (!best) return false;
        this.letGo(); this.queued = null; this.panel.trail(null);
        this.touch = { take: { x, y, x0: x, y0: y } };
        const G = T.start(this.hero, best.q, best.wave); this._leads(true);
        return !!G;
    }
    /** Where p is on the glass, and k px to a metre there. */
    _glass(p) { const cam = this.g.cam.cam; _v.copy(p); const d = _v.distanceTo(cam.position); _v.project(cam); return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, k: innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.max(0.5, d)) }; }
    // What is held goes under the finger.
    _leads(now = false) {
        const a = this.touch?.take, G = a && this.moves.take.of(this.hero); if (!G) return;
        const cam = this.g.cam.cam, o = cam.position, y = Math.min(innerHeight - 4, a.y - TAKE.lift);
        _f.set(a.x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(cam).sub(o).normalize();
        // Over one of them, it is them: from this low an eye a hand's breadth on the glass is five metres of ground.
        if (Math.hypot(a.x - a.x0, a.y - a.y0) > TAKE.onto) a.gone = true;          // (it was in front of them when you took it)
        const on = a.gone && this._under(a.x, a.y, TAKE.onto) || a.gone && this._under(a.x, y, TAKE.onto);
        if (on) { on.at(G.goal); if (this.live) this.versus.leads(G, now); return; }
        // Under the finger, as far off as it was when you took it: up the glass is further, down is nearer. Never into the ground.
        const at = this.moves.take.at(G, _v); a.d ??= at.distanceTo(o);
        const ground = this.g.player.position.y - 0.4, t = Math.min(TAKE.far, Math.max(TAKE.near, a.d + (a.y0 - a.y) * TAKE.deep), _f.y < -0.01 ? (o.y - ground) / -_f.y : TAKE.far);
        G.goal.copy(o).addScaledVector(_f, t); G.goal.y = Math.min(G.goal.y, ground + TAKE.high);
        if (this.live) this.versus.leads(G, now);
    }
    onTake(by, G) {
        if (this.live && !by.net) this.versus.took(G);
        if (!by.hero) { if (!G.back.hero) return; this.panel.say('They took it!', G.q.mv.el, G.q.mv.name); return; }
        const mv = G.q.mv; this.panel.say('Yours!', mv.el, mv.name); this._answered(by); this.coach?.did('take');
        if (!this.took) { this.took = true; if (!this.coach) this.panel.hint('It goes where your thumb goes. Let go, and it flies at them.'); }
    }
    onTakeOver(by, G, how) {
        if (this.live && !by.net) this.versus.tookOff(G, how);
        if (!by.hero) return;
        if (this.touch?.take) this.touch = how === 'let' ? null : { spent: true };
        this.hero.restT = Math.max(this.hero.restT, TEMPO.hold.rest * 0.6);
        if (how === 'spent' && this.hero.breath <= 0) this.spent();
    }
    onDraw(by) { if (by.hero) this.coach?.did('draw'); }
    onPiece(by, mv, a, b) { if (this.live && !by.net) this.versus.piece(mv, a, b, by); }
    // The finger has rested on a standing stone: it has hold of it.
    _grip(t) {
        if (!this.topple.can(this.hero) || this.topple.posts[t.stone].down) { delete t.stone; return; }
        const { x, y } = t.pts.at(-1); this.queued = null; this.panel.trail(null);
        t.fell = Object.assign(this.topple.grip(this.hero, t.stone, this.topple.toward(t.stone, this.target)), { x, y });
        this.panel.say('It\u2019s loose', 'earth', 'drag to point it, let go to bring it down', 1.6);
    }
    // Which way the thumb has gone from where it took hold, on the ground: up is away from you.
    _point(h, x, y) {
        const dx = x - h.x, dy = h.y - y, l = Math.hypot(dx, dy); if (l < TOPPLE.aim) return;
        const cy = this.g.cam.yaw, s = Math.sin(cy), c = Math.cos(cy);
        h.d.set((dx * c - dy * s) / l, 0, (-dx * s - dy * c) / l);
        this.panel.trail([{ x: h.x, y: h.y }, { x, y }], 'earth');
    }
    onTopple(by, i, d) {
        this.panel.trail(null); if (this.live && !by.net) this.versus.topple(i, d, by);
        if (!by.hero) { this.panel.say('A stone is coming down!', 'earth', '', 1.4); return; }
        this.hero.restT = Math.max(this.hero.restT, TEMPO.heavy.rest); this.coach?.did('topple');
    }
    _elementOf(m) { return elementFor(this.home, m, this.hero.used); }

    get stance() { return readStance(this.g.input.moveVector(), this.g.player.grounded ? 0 : this.hero.height); }

    /** The motion `m` was made: what it casts now. `o`: { way, bend, swing } (Moves.cast). (Probes and keys come in here too.) */
    motion(m, meant = this.stance, at = this.t, o = {}) {
        if (!this.target || this.over || this.versus?.waiting) return null;
        if (this.hero.held) { this.moves.states.struggle(this.hero); this._getOut(m); return null; }
        if (!this.hero.ready) { this.queued = { m, meant, at, o, t: CAST.buffer }; return null; }
        let stance, sub = o.sub && SUB_OF[this._elementOf(m)];
        if (sub && !this.special) { this.panel.hint('Catch your breath first. These take more of it.'); this.panel.dear(); return null; }
        if (sub) { stance = sub; this.last = { motion: m, i: -1, t: this.t }; }
        else if (m === 'down' && this.set.movement === 'off') {
            // Where moving doesn't choose, down is the guard, whatever you last used.
            m = this.last?.motion || 'tap'; stance = 'back';
            this.last = { ...(this.last || {}), motion: m, i: -1, t: this.t };
        } else if (this.set.movement === 'on') { stance = meant; this.last = { motion: m }; }
        else { this.last = nextInString(this.last, m, at); stance = this.last.stance; }
        const el = this._elementOf(m);
        const mv = this.moveOf(el, m, stance);
        // Moving never picks the move there, so a rush goes the way you were already dodging.
        let dir = null;
        if (this.set.movement === 'off' && mv.kind === 'rush' && !mv.skates) {
            const s = this.g.input.moveVector(), y = this.g.cam.moveYaw;
            if (Math.hypot(s.x, s.y) > 0.35) dir = _f.set(-s.x * Math.cos(y) + s.y * Math.sin(y), 0, s.x * Math.sin(y) + s.y * Math.cos(y)).normalize().clone();
        }
        this.panel.say(mv.name, mv.sub || el, o.swing ? told(mv, o.swing, m) : '');                     // before the cast: what that sets off has the last word
        const T = takes(swung(mv, o.swing), this.hero, this.moves.M.t);
        this.cast(this.hero, el, m, stance, this.target, { ...o, dir });
        if (T.dear > 1) this.panel.dear();
        if (T.dear >= 2 && !this.told && !this.coach) { this.told = true; this.panel.hint('The same move again takes more breath each time. Change it.'); }
        if (this.last.t !== undefined) this.last.t = this.t + T.wind + T.rest;             // the string's gap is counted from when the next could be made
        this.coach?.did('move', `${m}.${stance}`);
        if (o.swing) this.coach?.swung(o.swing, m, mv);
        return mv;
    }
    // A motion made in the ice: Fire's melts it, Water's bends it off. The others only crack it.
    _getOut(m) { this.moves.states.escape(this.hero, this._elementOf(m)); }
    /** Anyone casts (Fighters.js: the computer Wielders come in here). */
    moveOf(el, motion, stance, f = this.hero) { return moveAt(f.hero ? this.chosen : f.moves, el, motion, stance); }
    cast(by, el, motion, stance, target, o = {}) { const mv = this.moveOf(el, motion, stance, by); this.moves.cast(by, mv, target, o); if (this.live && !by.net) { this.versus.cast(mv.id, o.dir, by.casting?.mv.way ?? 1, o.swing, by, target); if (!by.hero && o.bend?.on) this.versus.bent(o.bend, by); } return mv; }

    // Is what `m` makes now something the thumb goes on drawing? Then a rest after it is only a breath before the line.
    _draws(m, air) {
        const off = this.set.movement === 'off'; if (off && m !== 'down') return false;
        const q = off ? this.last?.motion || 'tap' : m, el = this._elementOf(q);
        return draws(this.moveOf(el, q, off ? 'back' : air ? 'air' : this.stance));
    }
    /** The finger stayed down after motion `m`: its element, kept up. */
    startHold(m) {
        if (!this.target || this.over || (m === 'down' && this.set.movement === 'off') || !this.hero.ready || this.hero.winded) return;
        if (m === 'up') return this.startRide();
        const el = this._elementOf(m);
        this.holdOn = this.moves.hold(this.hero, HOLDS[el], el, this.target, this.touch ? this._leading(this.touch, this.touch.pts?.at(-1) || { x: innerWidth * 0.75, y: innerHeight * 0.5 }) : null);
        this.holdOn.tag = this.onCast(this.hero, HOLDS[el]);
        if (this.live) this.versus.held(this.holdOn);
        this.panel.trail(null);
        this.panel.say(HOLDS[el].name, el);
        this.coach?.did('hold', el);
    }
    // ---- the sign above the crosshair: a great move (Great.js) ------------------------------------------------------

    /** Which it is now: what is in your hands, if it is one of yours; or the one a swipe up is. */
    get greatEl() { const h = this.hero; return this.moves.great.of(h)?.el || (Object.values(this.home).includes(h.used) ? h.used : this.home.up); }
    greatPress(x, y) {
        const h = this.hero; if (this.over || h.out || this.versus?.waiting || h.leads) return false;
        if (!this.target) { const f = this.nearest(h); if (!f) return false; this.lock(f); }
        this.letGo(); this.queued = null;
        const el = this.greatEl, B = { x: 0, y: 0 };
        if (!h.ready || !this.moves.great.start(h, el, this.target, B)) { this.panel.hint((h.will || 0) < 1 ? 'Not yet. Fighting fills it: hit, and be hit.' : 'In a moment.'); return false; }
        this.thumb = { B, x, y, X: 0, Y: 0, room: Math.min(GREAT.thumb, Math.max(30, innerWidth - x - 14)) }; this.touch = null; this.panel.trail(null);
        return true;
    }
    /** As far as the thumb goes from wherever it is, it leads: at the edge of the reach, turning back is at once.
     *  The sign is by the edge of the screen, so to that side the whole reach fits in the room there is. */
    greatDrag(x, y) {
        const T = this.thumb; if (!T) return;
        const B = T.B, R = GREAT.thumb; T.X += x - T.x; T.Y -= y - T.y; T.x = x; T.y = y; B.x = T.X / (T.X > 0 ? T.room : R); B.y = T.Y / R;
        const l = Math.hypot(B.x, B.y); if (l > 1) { B.x /= l; B.y /= l; T.X /= l; T.Y /= l; }
        if (this.live) this.versus.bent({ ...B, on: true });
    }
    greatRelease() { const T = this.thumb; this.thumb = null; const G = this.moves.great.of(this.hero); if (T && G) this.moves.great.let(G); }
    onWill(f) { if (!f.hero) return; this.sound('chime'); this.panel.great(); if (!this.toldGreat && !this.coach) { this.toldGreat = true; this.panel.hint('Your great move is ready. Press its sign, drag to lead it, and let go to bring it down.'); } }
    /** Another third of it. */
    onMark(f) { if (f.hero) { this.sound('menu'); this.panel.great(); } }
    onGreat(by, G) {
        if (this.live && !by.net) this.versus.great(G);
        if (by.hero) { this.tally.casts++; this.panel.say(G.D.name, G.el, 'drag to lead it, let go to bring it down', 1.6); }
        else this.panel.say(G.D.name, G.el, !this.moves.enemy(by, this.hero) ? '' : (this.hero.will || 0) >= 1 ? 'answer it with your own!' : 'run, or strike whoever leads it', 1.6);
    }
    /** It has taken up what lay in its way. */
    onGreatFed(G, F) { if (G.by.hero || G.target === this.hero) this.panel.combo(F.name, [G.el, G.fed === 'ice' ? 'water' : G.fed]); }
    /** Whether this phone says how two of them met: online, the first of the two seats' does, for everybody. */
    judges(a, b) { return !this.live || !this.versus.judge(a.by, b.by).net; }
    onGreatMeet(a, b, r) { if (this.live) this.versus.met(a, b, r); }
    onGreatLet(by, G) { if (this.live && !by.net) this.versus.greatEnd(G); }
    onGreatOver(by, G, how) {
        if (this.live && !by.net) { this.versus.bent({ x: 0, y: 0, on: false }, by); if (how !== 'done') this.versus.greatEnd(null, by); }
        if (!by.hero) return;
        this.thumb = null;
        if (how === 'done') { if (G.spent.size) { this.tally.landed++; this.cup?.feat('great'); } this.coach?.did('great'); } else { this.panel.say(how === 'met' ? 'They met, and yours is gone' : 'Lost hold of it', G.el, G.D.name); }
    }
    // ---- carried by it (Ride.js) ------------------------------------------------------------------------------

    /** What somebody rides: the element in their hands, if it is one of theirs; or the one a swipe up is. */
    rideOf(f) { const H = f.home || this.home, el = f.charge?.el; return el && Object.values(H).includes(el) ? el : H.up; }
    startRide(el = this.rideOf(this.hero)) {
        if (!this.target || this.over || this.versus?.waiting) return null;
        const r = this.moves.rides.start(this.hero, el, this.target);
        if (!r) return null;
        this.queued = null; this.panel.trail(null);
        if (this.touch) { const p = this.touch.pts?.at(-1) || { x: innerWidth * 0.75, y: innerHeight * 0.5 }; this.touch.ride = { x: p.x, y: p.y, armed: true }; }
        
        this.panel.say(RIDES[el].name, el);
        if (!this.rode) { this.rode = true; if (!this.coach) this.panel.hint('Left thumb steers. Right thumb: up, down, or flick aside for a burst. Let go to drop off.'); }
        return r;
    }
    // The thumb that is held down, against where it rested: up and down, and once aside for a burst. Its middle follows a long reach.
    _thumb(a, x, y) {
        const r = this.hero.ride, T = RIDE.thumb;
        if (!r) return;
        a.y = Math.max(y - T, Math.min(y + T, a.y));
        const k = (a.y - y) / T;
        r.lift = Math.abs(k) < RIDE.slack ? 0 : k;
        const s = Math.abs(x - a.x);
        if (a.armed && s > RIDE.aside) { a.armed = false; a.x = x; this.moves.rides.boost(this.hero); } else if (!a.armed) { a.x += (x - a.x) * 0.5; if (s < 12) a.armed = true; }
    }
    /** Is what `id` opens (data MASTERY) there for `f`? Online, for both. */
    open(f, id) { return f.human && !f.skill ? true : f.skill ? f.skill.opens.includes(id.split('.')[0]) : f.net || (f.hero ? this.live || this.mastery.open(id) : SKILL[this.set.skill].opens.includes(id.split('.')[0])); }
    /** The hero did it, `k` more: kept, and said when it opens something. */
    deed(id, k = 1) {
        const was = Math.floor(this.mastery.n[id]), opened = this.mastery.did(id, k);
        if (opened) { const q = MASTERY[id]; this.panel.opened(q); this.sound('chime'); }
        if (opened || Math.floor(this.mastery.n[id]) !== was) this.keep();
    }
    onRide(by, r) { if (this.live && !by.net) this.versus.ride(r, by); }
    onDismount(f, how, r, end) {
        if (this.live && !f.net) this.versus.ride(null, f);
        if (!f.hero) return;
        if (this.touch?.ride) this.touch = { spent: true };
        if (how === 'spent') this.spent(); else if (how === 'knocked') this.panel.say('Knocked off', null, RIDES[r.el].name);
    }
    onEnding(f, el, E) { if (f.hero) this.panel.say(E.name, el); if (this.live && !f.net) this.versus.cast(`${el}.up.ride`, undefined, 1, null, f, f.hero ? this.target : this.nearest(f)); }
    /** What a deed opened has just been used. */
    onEdge(f, id) { if (f.hero) this.panel.combo(MASTERY[id].name, []); }
    letGo() { this._unlead(); const G = this.moves.take.of(this.hero); if (G) this.moves.take.let(G); for (const h of this.topple.holds.filter(h => h.by === this.hero)) this.topple.drop(h); if (this.hero.ride) this.moves.rides.off(this.hero, 'lost'); if (this.holdOn) { this.moves.letGo(this.holdOn); this.holdOn = null; if (this.live) this.versus.held(null); this.hero.restT = TEMPO.hold.rest; } }
    /** The breath has gone out of something held. */
    spent() { this.panel.say('Out of breath', null, 'slower until the ring fills'); this.sound('gust'); }
    /** Whatever is in the hands, by motion or by the game's own controls, is dropped: the hero has been taken hold of. */
    dropAll() {
        this.letGo(); this.queued = null; this.thumb = null; this.panel.trail(null);
        const busy = !['idle', 'done'].includes(this.g.intent.state);
        if (busy) this.g.intent.release({ flick: false, vx: 0, vy: 0, x: 0, y: 0 });
        this.passing = false; this.touch = this.touch || busy ? { spent: true } : null;
        this.g.player.faceTarget = null;
    }

    // ---- what the moves tell ----------------------------------------------------------------------------------

    onCast(by, mv) {
        if (!by.hero || !_hurts(mv)) return null;
        this.tally.casts++;
        return { landed: false };
    }
    onLanded(by) { if (by.hero) this.tally.landed++; }
    onHit(by, to, dmg) { this.panel.hurt(to); if (by.hero && this.holdOn?.tag && !this.holdOn.tag.landed) { this.holdOn.tag.landed = true; this.tally.landed++; } }
    /** A blow that landed: the world stops for it, the camera comes in, the runes answer, and whoever it hit is thrown about by it. */
    onBlow(by, to, dmg, el, o) {
        const k = Math.max(0, Math.min(1, (dmg - BLOW.from) / (BLOW.full - BLOW.from))), p = to.at(_v), mine = by.hero || to.hero, J = this.g.juice;
        to.c?.model.anim?.flinch?.(0.6 + k * 1.1, o.dir ? Math.sin(Math.atan2(o.dir.x, o.dir.z) - to.facing) : 0);
        const lit = SUBS[o.sub]?.glow ?? LIT[el];
        if (to.c) to.c.flashIn = lit;
        if (k <= 0 || o.great) return;
        this.stage.pulse(p, lit, 0.25 + k * 0.75);
        if (!mine) return;
        if (!this.live) J.stop(k > BLOW.hard ? 'hard' : 'blow', p);
        J.shake(0.12 + k * 0.42, p); this.near = Math.max(this.near || 0, by.hero ? k : k * 0.4);
    }
    /** How strong somebody has grown: the setting's, or what this round has made of them (Power.js). Online, as strong as the last move they told us of. */
    rank(by) { return POWER.fixed[this.set.power] ?? (by.net ? POWER.worth.reduce((r, w, i) => (by.power || 1) >= w - 0.01 ? i : r, 0) : rankOf(by.grew || 0)); }
    // Seen on whoever it is: their element goes up round them, and out through the floor.
    onRank(by, el, rank) {
        if (this.set.power !== 'rising' || this.coach) return;
        const p = by.body.position, y = p.y - by.radius;
        this.stage.pulse({ x: p.x, y, z: p.z }, LIT[el], 0.7 + rank * 0.4); this.g.juice.ring({ x: p.x, y: y + 0.05, z: p.z }, LIT[el], 2 + rank, 0.6);
        for (let i = 0; i < 14 + rank * 12; i++) { const a = Math.random() * 6.283, r = 0.5 + Math.random() * 0.5; this.moves.puff(el, { x: p.x + Math.cos(a) * r, y: y + Math.random() * 0.4, z: p.z + Math.sin(a) * r }, { x: Math.cos(a + 1.4) * 1.6, y: 3.5 + Math.random() * 3, z: Math.sin(a + 1.4) * 1.6 }, 1.3); }
        if (by.hero) { this.panel.grown(rank); this.sound('chime'); }
    }
    // Up again, instead of down (data/boosts.js save).
    _saved(f) { const p = f.body.position; this.stage.pulse(p, 0xffd070, 1.2); this.g.juice.ring({ x: p.x, y: p.y - 0.4, z: p.z }, 0xffd070, 5, 0.8); this.sound('chime'); if (f.hero) this.panel.combo('Comeback', []); else this.panel.say(`${f.name} is back up`, null, 'Comeback', 1.6); }
    /** Crystals broke in somebody. */
    onCrack(by, to, n) { if (by.hero) { this.panel.combo(n > 1 ? `${GEMS.name} \u00d7${n}` : GEMS.name, ['crystal']); this.coach?.did('combo', GEMS.name); } }
    onCombo(name, by, to, els) { this.combo = name; if (by.hero) { this.cup?.feat('joined'); if (!this.cup?.ended || !this.cup.fighting) this.panel.combo(name, els); this.coach?.did('combo', name); } }
    /** What `what` was coming down on, or at, `f` was stopped by `name`. */
    onBlock(f, name, what, above) { this.onRead(f); if (this.open(f, 'block')) f.counterT = MASTERY.block.secs; if (f.hero) this.deed('block'); if (f.hero) { this.blocked = { name, what: what?.name, above }; if (above) { this.panel.say('Blocked!', what?.el, what?.name); this.coach?.did('block', name); } } }
    onMeet(f, mv, done) { this.onRead(f); this._answered(f); if (f.hero) { this.panel.say(done ? 'Stopped in the air!' : 'Weakened', mv.el, mv.name); this.coach?.did('meet'); } }
    onHeld(f, kind) { if (this.live && !f.net) this.versus.gripped(f.held, f); if (f.hero) this.panel.gripped(kind); }
    onFree(f, kind, how) { if (this.live && !f.net) this.versus.freed(how, f); if (f.hero) { this.panel.gripped(null); if (kind === 'frozen') this.coach?.did('free', how); } }
    /** A blow was answered, or knocked out of the hands that were making it: breath comes back to whoever did it. */
    onRead(f, how) {
        if (f.net || this.t - (f.readAt ?? -9) < TEMPO.read.gap) return;
        f.readAt = this.t; if (this.moves.great.fill(f, GREAT.full.read)) this.onWill(f);
        breathe(f, -TEMPO.read.back);
        if (f.hero) { this.panel.read(); if (how === 'broke') this.sound('chime'); }
    }
    onLost(f, mv) { if (this.live && !f.net) this.versus.lost(f); this.panel[f.hero ? 'say' : 'lost']?.(f.hero ? 'Knocked out of it' : f, mv.el, mv.name); }
    onTurn(f, s) { if (this.live && !f.net) this.versus.turned(s, f); if (f.hero) { this.panel.say('Sent back!', 'air'); this.cup?.feat('turned'); } }
    /** An enemy's shot answered: `how` in words. */
    _answered(f) { if (this.open(f, 'answer')) f.quickT = MASTERY.answer.secs; if (f.hero) this.deed('answer'); }
    onAnswer(f, how, el) { this.onRead(f); this._answered(f); if (f.hero) { this.coach?.did('answer', how); this.panel.say(how[0].toUpperCase() + how.slice(1) + '!', el); this.sound('chime'); } }
    sound(name) { EventBus.emit(EV.SOUND, { name, k: 1 }); }

    // ---- per frame ---------------------------------------------------------------------------------------------

    before(dt) {
        const r = this.hero.ride;
        if (r) {
            const s = this.g.input.moveVector(), y = this.g.cam.moveYaw, l = Math.max(1, Math.hypot(s.x, s.y));
            r.steer.x = (-s.x * Math.cos(y) + s.y * Math.sin(y)) / l; r.steer.z = (s.x * Math.sin(y) + s.y * Math.cos(y)) / l;
            if (this.target) r.target = this.target;
            if (this.hero.height > 0.6) this.deed(`ride.${r.el}`, dt);
            if (r.t > 1) this.coach?.did('ride');
        }
        this.moves.before(dt); if (this.live) this.versus.before(dt);
    }
    /** What the camera leans toward: some way along to the target. */
    focus() {
        if (this.eye) return null;
        const V = this.moves.great.view();
        if (V) { const p = this.g.player.position, k = this.hero.leads ? 1.15 : 0.8; return _f.set(p.x + (V.at.x - p.x) * k, p.y + 1.6 + (V.at.y - p.y - 1.6) * k, p.z + (V.at.z - p.z) * k); }
        // A stone coming down: some way over to it.
        const F = this.topple.view(this.hero);
        if (F) { const p = this.g.player.position, d = Math.hypot(F.x - p.x, F.z - p.z), k = Math.min(1, 9 / Math.max(1, d)) * F.k; return _f.set(p.x + (F.x - p.x) * k, p.y + 1.6 + 1.6 * F.k, p.z + (F.z - p.z) * k); }
        if (!this.target) return null;
        const p = this.g.player.position, q = this.target.at(_f), d = Math.hypot(q.x - p.x, q.z - p.z), k = Math.min(1, CAM.reach / Math.max(0.1, d));
        return _f.set(p.x + (q.x - p.x) * k, p.y + 1.6 + (q.y - p.y - 1.6) * Math.max(k, 0.7), p.z + (q.z - p.z) * k);
    }
    /** A move that carries the whole body (a dash, a stone ridden, a dive): after the game has said how it stands. */
    carry() {
        const h = this.hero, s = h.posing?.stance, P = this.g.player;
        if (s) P.stance = s;
        if (this.versus?.waiting || h.out) { P.held = true; P.jumpWant = 0; P.push = null; }
        if (h.ride) { P.held = true; P.jumpWant = 0; P.push = null; }
        if (h.leads) { P.held = true; P.jumpWant = 0; P.push = null; }
        if (h.held || h.rootT > 0) { P.held = true; P.jumpWant = 0; P.push = null; if (h.held) P.faceTarget = null; }
    }
    pose() {
        const h = this.hero;
        if (!this.holdOn) return h.posing?.mode ? { pitch: 0, yaw: 0, element: h.posing.el, mode: h.posing.mode, carry: 1 } : null;
        const p = this.g.player.position, q = this.target.at(_v), el = this.holdOn.el;
        const yaw = Math.atan2(q.x - p.x, q.z - p.z) - this.g.player.facing;
        return { pitch: Math.max(-0.8, Math.min(1.2, Math.atan2(q.y - p.y - 1.35, Math.max(0.3, Math.hypot(q.x - p.x, q.z - p.z))))), yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), element: el, mode: { fire: 'jet', water: 'stream', air: 'wind', earth: 'holding' }[el], carry: 0.85 };
    }
    get t() { return this.g.particles.t; }

    // The thumb that is down, frame by frame: what it rests on, charges, keeps up or leads.
    _thumbs(dt) {
        // The thumb resting: a hold. Over a few frames too: one long frame is not a rest.
        const t = this.touch, now = performance.now();
        // Something of theirs comes by where the finger already is.
        if (t?.pts && !t.spent && !t.grip && !t.lead && !t.take && !t.fell && !this.holdOn && this.target && t.far < MOTION.tapPx && now - t.t0 < TAKE.grace) this._take(t.pts[0].x, t.pts[0].y);
        this._leads();
        if (t && t.stone !== undefined && !t.spent && !t.lead && !t.fell && !this.holdOn && t === this.touch && t.far < MOTION.tapPx && now - t.t0 > TOPPLE.holdMs && ++t.still > 3) this._grip(t);
        if (t?.pts && t === this.touch && this.target) this._charge(t, now);
        this.moves.subs.charged = t?.sub && t === this.touch && !t.lead ? [...new Set(Object.values(this.home))].map(e => SUB_OF[e]) : null;
        if (t && t === this.touch && !t.spent && !t.grip && !t.lead && !t.take && !t.fell && t.stone === undefined && !this.holdOn && this.target && this.hero.ready && ++t.still > 3) {
            if (!t.beat && !(t.sub && t.far < MOTION.tapPx) && (t.far < MOTION.tapPx ? now - t.t0 > MOTION.beatMs : now - t.moved > MOTION.pauseMs && beat(t.pts))) t.beat = { ...(t.rest || t.pts[0]) };
            // A thumb that rested may be about to lead: it has a few frames for that, however slow they are.
            if (t.beat) t.waited = (t.waited || 0) + 1;
            if (t.far < MOTION.tapPx ? t.sub ? !this.coach?.step?.spark && ++t.shown > SPECIAL.waits && now - t.lit > SPECIAL.waitMs : t.poor && now - t.t0 > MOTION.holdMs && t.waited > MOTION.waits : now - t.moved > MOTION.restMs) { const m = readMotion(t.pts), p = t.pts.at(-1); if (t.far >= MOTION.tapPx && (t.sub || this._draws(m, t.air))) this._took(t, t.pts, p, p.x, p.y); else this.startHold(m); }
        }
        if (this.holdOn) { breathe(this.hero, (TEMPO.hold.cost + TEMPO.back) * dt); this.moves.holding(this.holdOn, dt); if (this.hero.breath <= 0) { this.letGo(); if (this.touch) this.touch.spent = true; this.spent(); } }
        if (this.queued) { this.queued.t -= dt; if (this.queued.t <= 0) this.queued = null; else if (this.hero.ready) { const { m, meant, at, o } = this.queued; this.queued = null; this.motion(m, meant, at, o); } }
    }
    update(dt) {
        const g = this.g;
        if (this.asked > 0 && (this.asked -= dt) <= 0) this.panel.setup.match();
        this.hands.update(dt);
        this.stage.update(dt);
        this.moves.update(dt); this.topple.update(dt);
        this._thumbs(dt);
        this.coach?.update(dt);
        this.versus?.update(dt);
        if (this.couch?.on && !this.over) for (const f of this.fighters) if (f.back && f.backSaid !== this.round) { f.backSaid = this.round; this._saved(f); }
        // Who is left.
        const O = this.against;
        for (const f of this.fighters) if (O.passive && f.c?.state === 'yield' && f.c.t > 2) { f.c.hp = f.c.maxHp; f.c._to('idle'); }
        if (this.target && !this.target.alive) { this.letGo(); const n = this.over ? null : this.nearest(this.hero); if (n) { this.target = null; this.lock(n); } else if (!O.passive || this.over) this.unlock(); else this.letGo(); }
        if (!this.over) {
            this.tally.t += dt;
            for (const f of this.fighters) if (f.back && f.backSaid !== this.round) { f.backSaid = this.round; this._saved(f); }
            { const k = g.vitals.health <= 1.01 && !g.vitals.invulnerable && saved(this.hero); if (k) g.vitals.health = k * 100; }
            if (g.vitals.health <= 1.01 && !g.vitals.invulnerable) { this.hero.out = true; if (O.online) this.versus.down(); else this._end(false); }
            else if (!O.passive && !O.online && !this.fighters.some(f => this.moves.enemy(this.hero, f))) this._end(true);
            if (!O.passive) g.vitals.since = 0;                      // no healing by waiting, mid-fight
        } else if ((this.over.t += dt) > ROUND.again && !O.online) this.start(true);
        if (!this.over && !O.lessons) for (const f of O.passive ? [this.hero] : this.fighters) if (f.alive && this.moves.great.fill(f, dt / (O.passive ? GREAT.full.idle : GREAT.full.clock))) this.onWill(f);
        if (this.couch?.on) return;                          // (each half has its own camera and its own words)
        this._camera(dt);
        const due = this.set.rings !== 'on' || this.over || this.hero.held ? null : this.moves.due(this.hero);
        if (due && !this.due && this.t - (this.dueAt ?? -9) > WARN.now) { this.dueAt = this.t; this.panel.due(due); this.sound('menu'); }
        this.due = due;
        this.panel.update(dt);
    }
    /** How the camera stands (CAM): { side, pitch, dist, fov, great }, by how the phone is held. */
    get view() {
        const U = CAM.upright, k = Math.max(0, Math.min(1, (U.at[0] - innerWidth / innerHeight) / (U.at[0] - U.at[1]))), v = this._view ||= {}, mix = (a, b) => a + (b - a) * k;
        v.side = mix(CAM.side, U.side); v.pitch = mix(CAM.pitch, U.pitch); v.dist = mix(CAM.dist, U.dist); v.fov = mix(STAGE.fov, U.fov); v.great = mix(1, U.great);
        return v;
    }
    _camera(dt) {
        const f = this.target, cam = this.g.cam, p = this.g.player.position, V = this.moves.great.view(), C = this.view;
        cam.baseFov = C.fov;
        // Watching: round whoever it is, slowly, from further off.
        if (this.eye) { cam.yaw += dt * 0.12; cam.pitch += (C.pitch + 0.12 - cam.pitch) * (1 - Math.exp(-2 * dt)); cam.dist += (C.dist * 1.5 - cam.dist) * (1 - Math.exp(-2 * dt)); return; }
        // Something far bigger than either of them: back, down and wide, or it does not fit on a phone.
        if (V) { cam.dist += (V.cam.dist * C.great * (this.hero.leads ? 1 : 0.88) - cam.dist) * (1 - Math.exp(-2.6 * dt)); }
        if (!f) return;
        const q = f.body.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
        this.g.player.faceTarget = this.hero.held ? null : _aim.copy(q);
        if (d > 1.2) {
            let a = Math.atan2(dx, dz) + C.side - cam.yaw;
            a = Math.atan2(Math.sin(a), Math.cos(a));
            cam.yaw += Math.max(-4.5 * dt, Math.min(4.5 * dt, a * (1 - Math.exp(-CAM.rate * dt))));
        }
        const up = Math.atan2(q.y - p.y - 1, Math.max(2, d)), want = Math.max(-0.12, V ? V.cam.pitch + C.pitch - CAM.pitch : C.pitch - Math.max(0, up) * 0.75);
        cam.pitch += (want - cam.pitch) * (1 - Math.exp(-CAM.rate * dt));
        // In on a blow at once, and slowly out again (CameraRig: in fast, out slow).
        this.near = (this.near || 0) * Math.exp(-3.2 * dt);
        if (!V) { const want = C.dist * (1 - BLOW.near * this.near); cam.dist += (want - cam.dist) * (1 - Math.exp(-(want < cam.dist ? 22 : 2) * dt)); }
    }
    /** What each motion casts now, for the list on screen: [{ motion, el, name }]. */
    list() {
        const sub = !!this.touch?.sub, st = this.set.movement === 'on' ? this.stance : null, next = this.target ? this.moves.chains.next(this.hero, this.target) : null, held = this.hero.charge?.el;
        return MOTIONS.filter(m => st || sub || m !== 'down').map(m => {
            const el = this._elementOf(m), s = sub ? SUB_OF[el] : st || nextInString(this.last, m, this.t).stance;
            const mv = this.moveOf(el, m, s), c = held && _hurts(mv) ? pairOf(COMBOS, held, mv.sub || el) : null;
            return { motion: m, el: mv.sub || el, name: mv.name, combo: next?.motion === m ? next.name : c?.name || '', rank: this.rank(this.hero) };
        });
    }

    dispose() {
        this.duel?.dispose(); this.cup?.dispose(); this.couch?.dispose();
        this.off.forEach(f => f());
        removeEventListener('keydown', this._key);
        this.letGo();
        this.hands.dispose();
        this.moves.dispose(); this.topple.dispose(); this.stage.dispose(); this.g.cam.baseFov = this.fov;
        this.panel.dispose();
        this.g.vitals.soften = null; this.g.vitals.mends = 1; if (this.g.glide) this.g.glide.cold = false;
    }
}
// Down, and not gone anywhere: no stroke yet, and nothing it has hold of.
const _rests = t => !!t.pts && t.far < MOTION.tapPx && !t.spent && !t.grip && !t.lead && !t.take && !t.fell && !t.ride;
const _aim = new THREE.Vector3(), LIT = { fire: 0xff6a24, water: 0x3fc4f4, earth: 0xffb04a, air: 0xa8f4e0 };

// The side a stroke went to: 1 to the right.
const _side = pts => pts.at(-1).x < pts[0].x ? -1 : 1;
const _hurts = mv => !['guard', 'wall', 'heal'].includes(mv.kind) && !mv.hide && !mv.hides && !mv.away && !(mv.kind === 'leap' && !mv.then && !mv.under);

export function _read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function _write(t) { try { localStorage.setItem(KEY, JSON.stringify({ cups: t.cups, purse: t.purse.save(), record: t.record.save(), set: t.versus?.kept ? { ...t.versus.kept, movement: t.set.movement, swing: t.set.swing, list: t.set.list, element: t.sets[t.slot].mix } : t.set, results: t.results, sets: t.sets, slot: t.slot, mastery: t.mastery.n, mine: t.mine, look: t.look })); } catch (e) { /* private mode: this visit only */ } }
