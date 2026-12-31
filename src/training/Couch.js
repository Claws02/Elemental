// ============================================================
// COUCH — two players on one screen (D-064)
// ============================================================
//
// One fight, run once, seen twice. Each of the two is a Wielder in the ring like any other (Fighters.js), with a controller
// for a mind (Hand.js); the hero of the ordinary game stands by, unseen. Training.js asks this the way it asks a duel or a
// tournament who it is against, and Halves.js draws each their own half.
//
//   join     take a controller, choose who you are and what you wield; both ready, and it begins
//   count · fight · after      a round; the first to COUCH.wins of them has the match
//   boost    whoever lost the round takes one of three (data/boosts.js), so the next is closer
//   over     who won, how each of you fought, tonight's score; whoever lost changes one rule, or doesn't, and again
//   pause    any time: go on, split the screen the other way, new fighters, leave
//
// What the arena tells the hero, it tells each of the two here: while this is on, those of its words are these (`_words`).
// ============================================================
import * as Biz from '../ui/Biz.js';
import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import { dress } from '../creatures/Creatures.js';
import { BOOSTS } from '../data/boosts.js';
import { CALLED, COUCH, PAD, SEATS, SPLITS, TWIST, TWISTS } from '../data/couch.js';
import { CAST, ringAt, RING } from '../data/cup.js';
import { fighterLook } from '../data/looks.js';
import { CUPS } from '../data/purse.js';
import { BLOW, BOT, ROUND, SKILL } from '../data/training.js';
import { Pads } from '../input/Pads.js';
import { icon } from '../ui/Icons.js';
import { qrSvg } from '../ui/Qr.js';
import { anew, offer } from './Boosts.js';
import { colour, el, nameOf } from './Draw.js';
import { CreatureFighter, think } from './Fighters.js';
import { wear } from './Flask.js';
import { Halves } from './Halves.js';
import { Hand } from './Hand.js';
import { mixOf } from './Motions.js';
import { padAddress, Phones } from './Phones.js';
import { blank, homeOf } from './Sets.js';
import { Wall } from './Tourney.js';

const GAME = { name: 'Two Players', online: true, couch: true }, KEY = 'elemental.couch', ELS = ['fire', 'earth', 'water', 'air'], OF = { tap: 'fire', up: 'earth', side: 'water', circle: 'air' };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const kbd = t => el('kbd', '', t);

export class Couch {
    constructor(arena) {
        this.a = arena; this.on = false; this.view = null; this.t = 0; this.count = 0; this.rule = 'open'; this.wins = [0, 0]; this.lists = true; this.heart = { x: 0, y: 0, z: 0 };
        const was = read(); this.looks = [...(arena.look ? [{ name: 'You', look: arena.look }] : []), ...CAST];
        this.seats = SEATS.map((S, i) => { const seat = { i, colour: S.colour, hand: null, bot: false, ready: false, pick: Math.min(this.looks.length - 1, Math.max(0, was.seats?.[i]?.pick ?? (i ? 11 : 6))), els: was.seats?.[i]?.els?.filter(e => ELS.includes(e)) || [...ELS], wins: 0, has: [], f: null }; if (!seat.els.length) seat.els = [...ELS]; seat.brain = new Hand(this, seat); return seat; });
        for (const S of this.seats) Object.defineProperty(S, 'name', { get: () => this.looks[S.pick].name });
        if (this.seats[0].pick === this.seats[1].pick) this.seats[1].pick = (this.seats[1].pick + 1) % this.looks.length;
        this.pads = new Pads(); this.halves = new Halves(this); this.wall = new Wall(arena.g.scene); this.T = 0;
        const ring = new THREE.RingGeometry(0.62, 0.74, 40).rotateX(-Math.PI / 2); this.rings = SEATS.map(S => { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: S.hex, transparent: true, opacity: 0.75, depthWrite: false })); m.visible = false; m.renderOrder = 3; arena.g.scene.add(m); return m; });
        this.menu = el('div', 'c2-menu'); this.menu.setAttribute('role', 'dialog'); this.menu.setAttribute('aria-label', 'Two players'); this.menu.onpointerdown = e => e.stopPropagation(); this.halves.root.append(this.menu); this.halves.root.addEventListener('pointerdown', e => e.stopPropagation());
    }
    // ---- what the arena asks (as of Versus.js and Tourney.js) --------------------------------------------------------
    get game() { return this.on ? GAME : null; }
    get met_() { return this.on; }
    get shared() { return false; }
    get waiting() { return this.view !== 'fight' || this.paused; }
    get posing() { return ['join', 'boost', 'over'].includes(this.view); }
    get views() { return this.on ? this.halves.views : null; }
    get need() { return COUCH.wins; }
    get own() { return CUPS[this.rule] || CUPS.open; }
    stir() {} before() {} feat() {} down() {}
    half(S) { return this.halves.all[S.i]; }

    // ---- in and out --------------------------------------------------------------------------------------------------
    open() {
        const A = this.a, g = A.g; if (this.on) return; this.on = true; this.kept = { ...A.set }; Object.assign(A.set, { lock: 'on', hurt: 'on', power: 'rising' });
        this._words(); A.panel.setup?.close(); A.panel.root.style.display = 'none'; document.getElementById('hud').classList.add('couch');
        this.hero = { rig: g.player.rig.root.visible, hit: g.player.body.collisionResponse, juice: g.juice.hero }; g.player.rig.root.visible = false; g.player.body.collisionResponse = false;
        g.juice.hero = { position: this.heart, anim: g.player.anim, rig: g.player.rig }; this.halves.show(true);
        for (const S of this.seats) { S.ready = false; S.wins = 0; S.has = []; } this.show('join'); A.start(); this._awake(true); this.phones = new Phones(this); this.phones.open();
    }
    leave() {
        const A = this.a, g = A.g; if (!this.on) return; this.unpause(); this.on = false; this.view = null; clearTimeout(this.next_); this._awake(false); this.phones?.close();
        for (const k of Object.keys(this.words)) delete A[k];
        g.juice.hero = this.hero.juice; g.player.rig.root.visible = this.hero.rig; g.player.body.collisionResponse = this.hero.hit; A.hero.side = 'hero'; A.hero.out = false;
        this.wall.show(Infinity); this.wall.update(1); for (const r of this.rings) r.visible = false; this.halves.show(false); A.panel.root.style.display = ''; document.getElementById('hud').classList.remove('couch');
        Object.assign(A.set, this.kept); this.kept = null; this.save();
        if (g.quit && (g.couch || new URLSearchParams(location.search).has('couch'))) g.quit(); else A.start();
    }
    save() { try { localStorage.setItem(KEY, JSON.stringify({ seats: this.seats.map(S => ({ pick: S.pick, els: S.els })) })); } catch (e) { /* this visit only */ } }
    // A controller is not a touch: without this the laptop goes to sleep in the middle of a match.
    async _awake(on) { try { if (on) this.lock = await navigator.wakeLock?.request('screen'); else { await this.lock?.release(); this.lock = null; } } catch (e) { /* it may sleep, then */ } }

    // ---- a round -----------------------------------------------------------------------------------------------------
    match() { for (const S of this.seats) { S.wins = 0; S.has = []; S.ready = false; S.sum = { casts: 0, landed: 0, harm: 0, best: 0, bestOf: '', used: new Map(), els: {} }; } this.round = 0; this.lost = null; this.save(); this.go(); }
    go() { this.round++; this.show('count'); this.count = COUCH.count; this.told = 0; this.a.start(); }
    // The elements they have in this match: in the Single, the one they used most in the last.
    els(S) { if (!this.own.one || this.view === 'join') return S.els; const u = S.most || S.els[0]; return [S.els.includes(u) ? u : S.els[0]]; }
    /** Training.start(), with the ring cleared: the two in their places, facing. */
    enter() {
        const A = this.a, g = A.g, H = (x, z) => g.world.terrain.height(x, z), P = g.player, x = this.own.glass || 1;
        P.body.position.set(0, H(0, 24.4) + 0.6, 24.4); A.hero.out = true; A.hero.side = 'none'; g.vitals.invulnerable = true; A.target = null;
        for (const S of this.seats) {
            const side = S.i ? -1 : 1, z = COUCH.apart * side, els = this.els(S), mix = mixOf(els);
            const c = g.creatures.spawn({ id: `Couch_${A.round}_${S.i}`, species: `duelist_${els[0]}`, x: 0, y: H(0, z), z, count: 1, spread: 0.01, aggressive: true }).members[0], f = new CreatureFighter(c, S.name, `seat${S.i}`);
            f.human = true; f.seat = S.i; f.dmgK = x; f.moves = blank(mix); f.home = homeOf(f.moves, mix); f.eye = this.half(S).rig; c.hp = c.maxHp = COUCH.bar / ROUND.toll; c.facing = side > 0 ? Math.PI : 0;
            dress(c, fighterLook(this.looks[S.pick].look)); wear(f.rig); anew(f, S.has); f.will = Math.max(this.own.great || 0, f.boost?.will || 0, this.lost === S.i ? COUCH.head : 0);
            S.f = f; S.brain.reset(f); if (S.bot) { f.skill = { ...SKILL.normal }; f.dmgK = SKILL.normal.dmg * x; const m = think(A); c.mind = (c, dt, move) => { if (this.waiting || !f.alive) { c.body.velocity.x *= 0.8; c.body.velocity.z *= 0.8; return; } m(c, dt, move); }; } else c.mind = (c, dt) => S.brain.mind(c, dt);
            A.fighters.push(f);
        }
        for (const S of this.seats) { const h = this.half(S); h.f = S.f; h.foe = this.seats[1 - S.i].f; h.oh = -1; }
        this.halves.names(); if (!this.posing) this.halves.snap(); this.clock = 0; this.wall.show(Infinity);
    }
    /** The round is over: `i` won it, or null: both down at once. */
    _won(i) {
        const A = this.a; this.won = i; this.lost = i === null ? null : 1 - i; this.t = 0; A.over = { won: false, t: 0 };
        for (const S of this.seats) { S.brain.drop(); const T = S.brain.tally, U = S.sum; for (const k of ['casts', 'landed', 'harm']) U[k] += T[k]; if (T.best > U.best) { U.best = T.best; U.bestOf = T.bestOf; } for (const [k, n] of T.used) U.used.set(k, (U.used.get(k) || 0) + n); for (const [k, n] of Object.entries(T.els || {})) U.els[k] = (U.els[k] || 0) + n; }
        if (i !== null) { this.seats[i].wins++; this.pads.shake(this.seats[1 - i].hand, 'down'); } this.halves.names(); this.show('after'); this.wall.show(Infinity);
        const last = i !== null && this.seats[i].wins >= this.need, p = i !== null && this.seats[1 - i].f.body.position; if (p) { A.g.juice.stop('last', p); A.g.juice.ring({ x: p.x, y: p.y - 0.4, z: p.z }, SEATS[i].hex, 6, 0.9); A.stage.pulse(p, SEATS[i].hex, 1.3); }
        A.sound(last ? 'chime' : 'slam'); this.banner(i === null ? 'Both down' : `${this.seats[i].name} wins${last ? ' the match' : ' the round'}`, i === null ? 'Nobody takes that one' : `${this.seats[0].wins} : ${this.seats[1].wins}`, i === null ? null : SEATS[i].colour);
    }
    _after() {
        if (this.won !== null && this.seats[this.won].wins >= this.need) return this._match();
        if (this.lost === null) return this.go();
        const S = this.seats[this.lost]; this.three = offer(this.a.purse.deck, S.has); if (!this.three.length) return this.go();
        this._stand(); this.show('boost'); if (S.bot) this.next_ = setTimeout(() => this.take(this.three?.[0]), 1500);
    }
    // Between rounds: each in their own place again, and the ring clear.
    _stand() { const A = this.a; A.moves.clear(); for (const S of this.seats) { const z = COUCH.apart * (S.i ? -1 : 1), b = S.f.body; b.position.set(0, A.g.world.terrain.height(0, z) + 0.6, z); b.velocity.set(0, 0, 0); S.f.c.facing = S.i ? Math.PI : 0; S.f.c.hp = S.f.c.maxHp; if (S.i !== this.lost || this.view !== 'after') S.f.c._to('idle'); } }
    take(k) { if (this.view !== 'boost' || !this.three.includes(k)) return; this.seats[this.lost].has.push(k); this.three = null; this.a.sound('chime'); this.go(); }
    _match() {
        this.wins[this.won]++; this.coins = this.seats.reduce((s, S) => s + S.wins, 0) * 10; this.a.purse.pay(this.coins);
        for (const S of this.seats) S.most = Object.entries(S.sum.els).sort((a, b) => b[1] - a[1])[0]?.[0] || S.els[0];
        Biz.mark('finish'); this.rule = 'open'; for (const S of this.seats) S.ready = S.bot; this._stand(); this.show('over'); this.a.sound('chime');
    }

    // ---- every frame ----------------------------------------------------------------------------------------------------
    update(dt) {
        const A = this.a; this.t += dt; if (!this.on) return;
        this.poll(dt); if (!this.on) return;
        if (this.view === 'count') { const was = Math.ceil(this.count); this.count -= dt; if (was !== this.told) { this.told = was; this.banner(String(was), `Round ${this.round}`, null, 1); A.sound('menu'); } if (this.count <= 0) { this.show('fight'); this.banner('Fight!', '', null, 0.9); A.sound('chime'); this.clock = 0; } }
        for (const S of this.seats) if (S.f && !S.bot) S.brain.tick(dt);
        if (this.view === 'fight') { this.clock += dt; this._ring(dt); const down = this.seats.filter(S => S.f.c.state === 'yield'); if (down.length) this._won(down.length > 1 ? null : 1 - down[0].i); }
        else if (this.view === 'after' && this.t > COUCH.after) this._after();
        this.wall.update(dt); this._feet();
        const p = this.seats[0].f?.body.position, q = this.seats[1].f?.body.position; if (p && q) { this.heart.x = (p.x + q.x) / 2; this.heart.z = (p.z + q.z) / 2; this.heart.y = A.g.world.terrain.height(this.heart.x, this.heart.z); }
        this.halves.frame(dt);
    }
    /** After the game has moved everything (Game.js): where each camera stands. */
    look(dt) { this.halves.look(dt); }
    /** While it is paused the game stands still; the controllers and the screen don't. */
    idle(dt) { this.poll(dt); if (!this.on) return; if (this.paused) { this.halves.look(0.0001); Renderer.render(0, this.views); } }
    // The ring closes, as in a tournament: no round goes on for ever.
    _ring(dt) {
        const own = this.own.ring, r = ringAt(this.clock, false, own ? { ...RING, ...own } : RING); this.wall.show(r); if (r === Infinity) { this.warned = false; return; }
        if (!this.warned) { this.warned = true; this.banner('The ring is closing', 'Stay inside the light', null, 1.8); this.a.sound('gust'); }
        this.a.leash = Math.min(BOT.leash, Math.max(1, r - RING.inside)); if ((this.T += dt) < 0.4) return;
        const k = (RING.harm + RING.more * Math.max(0, this.clock - (own?.from || RING.from)[0])) * this.T; this.T = 0;
        for (const S of this.seats) { const f = S.f, p = f.body.position; if (!f.alive || Math.hypot(p.x, p.z) < r) continue; f.c.hp -= k / 100 * f.c.maxHp; f.c.flash = 0.12; if (f.c.hp <= 0) { f.c.hp = 0; f.c._to('yield'); } for (let i = 0; i < 4; i++) this.a.moves.puff('fire', { x: p.x + Math.random() - 0.5, y: p.y - 0.4, z: p.z + Math.random() - 0.5 }, { x: 0, y: 2.4, z: 0 }, 0.8); }
    }
    _feet() { this.seats.forEach((S, i) => { const r = this.rings[i], f = S.f; r.visible = !!f && !this.posing; if (!r.visible) return; const p = f.body.position; r.position.set(p.x, this.a.g.world.terrain.height(p.x, p.z) + 0.05, p.z); }); }

    // ---- what the arena says ------------------------------------------------------------------------------------------------
    said(f, name, e = null, sub = '') { if (name) this.halves.say(f.seat, name, e, sub); }
    banner(text, sub = '', tint = null, secs = COUCH.after) { const m = this.halves.mid; m.style.setProperty('--seat', tint || '#fff3dc'); m.innerHTML = ''; m.append(el('b', '', text), el('span', '', sub)); m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); clearTimeout(this.midT); this.midT = setTimeout(() => m.classList.remove('on'), secs * 1000); }
    _words() {
        const A = this.a, g = A.g, tell = (f, t, e, s) => f?.human && this.said(f, t, e, s), hand = f => this.seats[f?.seat]?.hand, tally = f => this.seats[f?.seat]?.brain.tally;
        this.words = {
            onCast: (by, mv) => { const T = tally(by); if (T) { T.els ||= {}; T.els[mv.el] = (T.els[mv.el] || 0) + 1; } return { landed: false }; },
            onLanded: by => { const T = tally(by); if (T) T.landed++; },
            onHit: (by, to, dmg) => { const T = tally(by); if (T) T.harm += dmg * ROUND.toll; },
            onBlow: (by, to, dmg, e, o) => {
                const k = Math.max(0, Math.min(1, (dmg - BLOW.from) / (BLOW.full - BLOW.from))), p = to.at(new THREE.Vector3()), T = tally(by); to.c?.model.anim?.flinch?.(0.6 + k * 1.1, o.dir ? Math.sin(Math.atan2(o.dir.x, o.dir.z) - to.facing) : 0);
                if (T && dmg > T.best) { T.best = dmg; T.bestOf = o.name || nameOf(e); } if (k <= 0 || o.great) return;
                A.stage.pulse(p, parseInt(colour(e).slice(1), 16), 0.25 + k * 0.75); g.juice.stop(k > BLOW.hard ? 'hard' : 'blow', p); g.juice.shake(0.08 + k * 0.3, p); this.pads.shake(hand(to), k > BLOW.hard ? 'hard' : 'hit');
                if (this.halves.all[by.seat]) this.halves.all[by.seat].near = Math.max(this.halves.all[by.seat].near, k); if (this.halves.all[to.seat]) this.halves.all[to.seat].near = Math.max(this.halves.all[to.seat].near, k * 0.4);
            },
            onWill: f => { tell(f, 'Great move ready', null, `hold ${CALLED[hand(f)?.kind || 'pad'].great}`); A.sound('chime'); this.pads.shake(hand(f), 'full'); }, onMark: () => {},
            onGreat: (by, G) => { tell(by, G.D.name, G.el, 'lead it, and let go'); tell(G.target, G.D.name, G.el, (G.target.will || 0) >= 1 ? 'answer it with your own!' : 'run!'); this.pads.shake(hand(G.target), 'great'); },
            onGreatOver: (by, G, how) => { const S = this.seats[by.seat]; if (S) S.brain.great = null; if (how !== 'done') tell(by, how === 'met' ? 'They met, and yours is gone' : 'Lost hold of it', G.el); },
            onGreatFed: () => {}, onRank: (by, e, rank) => { A.stage.pulse(by.body.position, parseInt(colour(e).slice(1), 16), 0.7 + rank * 0.4); tell(by, 'Stronger', e, 'every blow hits harder'); },
            onCombo: (name, by) => tell(by, name + '!', null, ''), onCrack: () => {}, onTake: by => tell(by, 'Yours!', null, 'lead it, and let go'), onTakeOver: by => { const S = this.seats[by.seat]; if (S) S.brain.grab = null; }, onDraw: () => {}, onPiece: () => {},
            onBlock: (f, name, what, above) => { A.onRead(f); if (above) tell(f, 'Blocked!', what?.el); }, onMeet: (f, mv, done) => { A.onRead(f); tell(f, done ? 'Stopped in the air!' : 'Weakened', mv.el); }, onAnswer: (f, how, e) => { A.onRead(f); f.quickT = Math.max(f.quickT || 0, 0.6); tell(f, `${how[0].toUpperCase()}${how.slice(1)}!`, e); A.sound('chime'); }, onTurn: f => tell(f, 'Sent back!', 'air'),
            onLost: (f, mv) => tell(f, 'Knocked out of it', mv.el), onHeld: () => {}, onFree: () => {}, onRide: () => {}, onEdge: () => {}, onDismount: (f, how) => { const S = this.seats[f.seat]; if (S) S.brain.rode = null; if (how === 'spent') tell(f, 'Out of breath'); else if (how === 'knocked') tell(f, 'Knocked off'); }, onEnding: (f, e, E) => tell(f, E.name, e),
            _saved: f => { A.stage.pulse(f.body.position, 0xffd070, 1.2); A.sound('chime'); this.banner(`${f.name} is back up`, 'Comeback', SEATS[f.seat].colour, 1.6); },
        };
        Object.assign(A, this.words);
    }

    // ---- hands and screens ----------------------------------------------------------------------------------------------------
    poll(dt) {
        const all = this.pads.poll(dt), fight = !this.paused && ['count', 'fight', 'after'].includes(this.view); let stale = false;
        for (const S of this.seats) if (S.hand && !S.hand.here && !S.gone) { S.gone = true; stale = true; if (fight) this.pause(`${S.hand.name} lost`, `Wake it up, or press ${CALLED.pad.menu} on another.`); } else if (S.hand?.here && S.gone) { S.gone = false; stale = true; }
        for (const h of all) {
            const S = this.seats.find(S => S.hand === h); if (h.pressed.act) { this._act(S, h.pressed.act); if (!this.on) return; }
            if (!h.pressed.length && !h.nudge) continue; if (h.kind === 'phone' && !fight && !h.pressed.includes(PAD.split) && !h.pressed.includes(PAD.menu)) continue;
            if (h.pressed.length) this.padded = h.kind !== 'phone';
            if (h.pressed.includes(PAD.split)) { this.split(); continue; }
            if (this.paused) { this._pauseKeys(h, S); continue; }
            if (!S) { if (h.pressed.length) this._sit(h, fight); continue; }
            if (h.pressed.includes(PAD.menu) && fight) { this.pause(); h.pressed = []; continue; }
            if (this.view === 'join') this._joinKeys(S, h); else if (this.view === 'boost') this._boostKeys(S, h); else if (this.view === 'over') this._overKeys(S, h);
            if (!this.on) return;
        }
        if (stale) this.draw();
    }
    split(k) { if (k) this.halves.set(k); else this.halves.next(); this.a.sound('menu'); this.banner(SPLITS[this.halves.split].name, '', null, 0.9); this.draw(); }
    // A new hand takes a free seat, or one whose controller has gone.
    _sit(h, fight) { const S = this.seats.find(S => S.gone) || (this.view === 'join' || fight ? this.seats.find(S => !S.hand && !S.bot) || (this.view === 'join' && this.seats.find(S => S.bot)) : null); if (!S) return; S.hand = h; S.gone = false; S.bot = false; if (this.view === 'join') S.ready = false; this.a.sound('chime'); this.pads.shake(h, 'full'); if (S.f) S.f.c.mind = (c, dt) => S.brain.mind(c, dt); this.halves.names(); this.draw(); h.pressed = []; }
    /** A phone comes in on the code of seat `i`: that seat, if it is free. */
    sit(h, i) { const S = this.seats[i]; if (!S.hand && this.view === 'join') { S.bot = false; S.hand = h; S.ready = false; S.gone = false; this.a.sound('chime'); this.halves.names(); this.draw(); } else this._sit(h, true); }
    // Something chosen on a phone (Phones.js): what its buttons are called in told_.
    _act(S, a) {
        const [k, v] = a.split(':'); if (a === 'split') return this.split(); if (!S) return;
        if (this.paused) { const R = this.rows, i = +v; if (k === 'row' && R[i]) R[i][1](); return; } if (a === 'menu') return this.pause();
        if (this.view === 'join') { if (k === 'el' && ELS.includes(v) && !S.ready) this.wield(S, v); else if (k === 'who' && !S.ready) this.turn(S, +v < 0 ? -1 : 1); else if (a === 'go') this.ready(S); else if (a === 'bot') this.bot(this.seats[1 - S.i]); }
        else if (this.view === 'boost' && k === 'boost' && S.i === this.lost) this.take(v);
        else if (this.view === 'over') { if (a === 'go') this.ready(S); else if (a === 'new') this.again(); else if (k === 'twist' && S.i === this.lost && !S.ready) this.twist(+v < 0 ? -1 : 1); }
    }
    /** What the phone in that seat shows: { n, tint, name, view, title, says, rows: [[what, words, sign, on]] }. */
    told_(S) {
        if (!S) return { view: 'full', title: 'Both places are taken', says: 'Wait for the next match.', rows: [] }; const O = this.seats[1 - S.i], b = { n: S.i + 1, tint: S.colour, name: S.name, view: this.paused ? 'menu' : this.view, split: this.halves.split }, there = O.hand || O.bot;
        if (this.paused) return { ...b, title: this.why[0] || 'Paused', says: this.why[1], rows: this.rows.map(([t], i) => [`row:${i}`, t, '', i === 0]) };
        if (this.view === 'join') return { ...b, title: S.name, says: S.ready ? `Waiting for ${there ? O.name : SEATS[O.i].name}` : 'Choose what you wield', els: S.els, ready: S.ready, rows: [['go', S.ready ? 'Ready' : 'Ready?', '', true], ...(there ? [] : [['bot', 'Play against the computer']])] };
        if (this.view === 'boost') return S.i === this.lost ? { ...b, title: 'Take a boost', rows: this.three.map(k => [`boost:${k}`, BOOSTS[k].name, BOOSTS[k].icon, true, BOOSTS[k].says]) } : { ...b, title: `${S.wins} : ${O.wins}`, says: `${O.name} takes a boost`, rows: [] };
        if (this.view === 'over') return { ...b, title: this.won === S.i ? 'You win' : 'So close', says: `${S.wins} : ${O.wins}`, twist: this.won === S.i ? null : [this.rule === 'open' ? 'The same again' : CUPS[this.rule].name.replace(' Cup', ''), TWIST[this.rule]], rows: [['go', S.ready ? 'Ready' : 'Rematch', '', true], ['new', 'New fighters'], ['menu', 'Menu']] };
        return { ...b, title: '', rows: [] };
    }
    show(view) { this.view = view; this.t = 0; this.draw(); }
    _dress(S) { if (S.f) { dress(S.f.c, fighterLook(this.looks[S.pick].look)); wear(S.f.rig); S.f.name = S.name; } this.draw(); }
    turn(S, d) { const n = this.looks.length, o = this.seats[1 - S.i].pick; do S.pick = (S.pick + d + n) % n; while (S.pick === o); this.a.sound('menu'); this._dress(S); }
    wield(S, e) { S.els = S.els.includes(e) ? S.els.length > 1 ? S.els.filter(q => q !== e) : S.els : ELS.filter(q => q === e || S.els.includes(q)); this.a.sound('menu'); this.draw(); }
    ready(S, on = !S.ready) { S.ready = on; this.a.sound(on ? 'chime' : 'menu'); if (this.seats.every(S => S.ready)) { if (this.view === 'over' && this.own.one) this.save(); this.match(); } else this.draw(); }
    bot(S) { if (S.hand) return; S.bot = !S.bot; S.ready = S.bot; this.a.sound('menu'); if (this.seats.every(S => S.ready)) this.match(); else this.draw(); }
    up(S) { S.hand = null; S.ready = false; this.a.sound('menu'); this.draw(); }
    _joinKeys(S, h) {
        for (const b of h.pressed) {
            if (b === PAD.menu) return this.ready(S);
            if (S.ready) continue;
            const m = PAD.motions[b]; if (OF[m]) this.wield(S, OF[m]); else if (b === PAD.jump) this.turn(S, -1); else if (m === 'down') this.turn(S, 1); else if (b === PAD.great) this.bot(this.seats[1 - S.i]); else if (b === PAD.special) return this.up(S);
        }
        if (!S.ready && (h.nudge === 'left' || h.nudge === 'right')) this.turn(S, h.nudge === 'left' ? -1 : 1);
    }
    // Three cards, left, middle, right: as X, Y and B lie on a controller.
    _boostKeys(S, h) { if (S.i !== this.lost || this.t < 0.35) return; const at = { side: 0, up: 1, tap: 2 }; for (const b of h.pressed) { const i = at[PAD.motions[b]]; if (i !== undefined && this.three[i]) return this.take(this.three[i]); } }
    _overKeys(S, h) {
        // (a moment first, or the last blow of a match answers for you; and leaving is behind Menu, never under a thumb that was throwing fire)
        if (this.t < 1.3) return; const m = h.pressed.map(b => PAD.motions[b]);
        if (h.pressed.includes(PAD.menu)) return this.pause(); if (m.includes('circle')) return this.ready(S); if (m.includes('side')) return this.again();
        if (S.i === this.lost && !S.ready && (h.nudge === 'left' || h.nudge === 'right')) this.twist(h.nudge === 'left' ? -1 : 1);
    }
    twist(d) { this.rule = TWISTS[(TWISTS.indexOf(this.rule) + d + TWISTS.length) % TWISTS.length]; this.a.sound('menu'); this.draw(); }
    /** Back to who you are. */
    again() { this.unpause(); for (const S of this.seats) { S.ready = S.bot; S.wins = 0; S.has = []; } this.rule = 'open'; this.show('join'); this.a.start(); }

    pause(why = '', what = '') { if (this.paused) return; this.paused = true; this.why = [why, what]; this.at = 0; for (const S of this.seats) if (S.f && !S.bot) S.brain.drop(); this.a.g.pause(true); this.a.sound('menu'); this.draw(); }
    unpause() { if (!this.paused) return; this.paused = false; this.a.g.pause(false); this.draw(); }
    get rows() { return [['Go on', () => this.unpause()], [`Split: ${SPLITS[this.halves.split].name.toLowerCase()}`, () => this.split()], [`Buttons on screen: ${this.lists ? 'on' : 'off'}`, () => { this.lists = !this.lists; for (const h of this.halves.all) h.key = null; if (!this.lists) for (const h of this.halves.all) h.$('.c2-moves').innerHTML = ''; this.draw(); }], ...(this.view === 'over' ? [] : [['Start the match again', () => { this.unpause(); this.match(); }]]), ['New fighters', () => this.again()], ['Leave', () => this.leave()]]; }
    _pauseKeys(h, S) {
        if (h.pressed.includes(PAD.menu)) { if (!S) { this._sit(h, true); if (this.seats.some(S => S.gone)) return; } return this.unpause(); }
        if (!S) return; const R = this.rows; if (h.nudge === 'up' || h.nudge === 'down') { this.at = (this.at + (h.nudge === 'up' ? -1 : 1) + R.length) % R.length; this.draw(); }
        const m = h.pressed.map(b => PAD.motions[b]); if (m.includes('tap')) return this.unpause(); if (m.includes('circle')) R[this.at][1]();
    }

    // ---- drawn ------------------------------------------------------------------------------------------------------------------
    draw() {
        if (!this.on) return; const R = this.halves.root, V = this.paused ? 'pause' : this.view; R.dataset.view = V; this.menu.replaceChildren(); this.menu.classList.toggle('on', V === 'pause' || V === 'join' || V === 'over');
        for (const S of this.seats) { const p = this.half(S).panel; p.replaceChildren(...(V === 'join' ? this._join(S) : V === 'boost' ? this._boost(S) : V === 'over' ? this._over(S) : [])); p.classList.toggle('on', !!p.children.length); }
        if (V === 'pause') { const box = el('div', 'c2-pause'); box.append(el('h2', '', this.why[0] || 'Paused')); if (this.why[1]) box.append(el('p', '', this.why[1])); this.rows.forEach(([t, fn], i) => { const b = this._btn(t, fn); b.classList.toggle('at', !!this.padded && i === this.at); box.append(b); }); this.menu.append(box); }
        else if (V === 'join') this.menu.append(this._bar(this._btn('Back', () => this.leave(), 'quiet'), this._btn(SPLITS[this.halves.split].name, () => this.split(), 'split', 'split'), document.fullscreenEnabled && !document.fullscreenElement && this._btn('Full screen', () => document.documentElement.requestFullscreen?.().then(() => this.draw(), () => {}), 'quiet')));
        else if (V === 'over') this.menu.append(this._bar(el('div', 'c2-tonight', `Tonight ${this.wins[0]} : ${this.wins[1]}`), Biz.shareBtn({ title: 'ELEMENTAL \u00b7 Two on one screen', big: `${this.seats[this.won].wins} : ${this.seats[1 - this.won].wins}`, line: 'Who is next?', play: 'two' }, 'c2-btn quiet')));
        this.phones?.draw();
    }
    _bar(...kids) { const d = el('div', 'c2-bar'); d.append(...kids.filter(Boolean)); return d; }
    _btn(text, fn, cls = '', key = '') { const b = el('button', `c2-btn ${cls}`, text); b.type = 'button'; b.onclick = e => { e.stopPropagation(); fn(); b.blur(); }; if (cls === 'split') b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="${this.halves.split === 'side' ? 'M12 5v14' : 'M3 12h18'}"/></svg>`); if (key) b.append(kbd(CALLED[this.seats.find(S => S.hand)?.hand.kind || 'pad'][key])); return b; }
    _keys(S) { return CALLED[S.hand?.kind || 'pad']; }
    _join(S) {
        const K = this._keys(S), out = [], other = this.seats[1 - S.i];
        if (!S.hand && !S.bot) { const d = el('div', 'c2-free'); d.append(el('h2', '', SEATS[S.i].name), el('p', '', this.pads.blocked ? 'This page may not see controllers. Open the game in a tab of its own.' : 'Press any button on a controller')); d.append(el('p', 'dim', 'or Enter, for the keyboard')); d.append(...this._phone(S)); if (other.hand) d.append(this._btn('Play against the computer', () => this.bot(S), 'quiet', '')); out.push(d); return out; }
        const who = el('div', 'c2-pick'), left = this._btn('', () => this.turn(S, -1), 'turn'), right = this._btn('', () => this.turn(S, 1), 'turn'); left.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'; right.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'; left.setAttribute('aria-label', 'Another fighter'); right.setAttribute('aria-label', 'Another fighter');
        who.append(left, el('h2', '', S.name), right); out.push(who); if (S.bot) { out.push(el('p', '', 'The computer plays'), this._btn('Take it back', () => this.bot(S), 'quiet')); return out; }
        const row = el('div', 'c2-els'); for (const [m, e] of Object.entries(OF)) { const b = this._btn('', () => this.wield(S, e), `el ${S.els.includes(e) ? 'on' : ''}`); b.style.setProperty('--rune', colour(e)); b.innerHTML = `${icon(e)}<span>${nameOf(e)}</span>`; b.setAttribute('aria-pressed', S.els.includes(e)); const k = kbd(K[m]); k.dataset.b = m; if (S.hand.kind !== 'phone') b.append(k); row.append(b); }
        const go = this._btn(S.ready ? 'Ready' : 'Ready?', () => this.ready(S), `go ${S.ready ? 'on' : ''}`, ''); if (S.hand.kind !== 'phone') go.append(kbd(K.menu)); out.push(row, go);
        out.push(el('p', 'dim', S.gone ? `${S.hand.name} lost. Wake it up, or press a button on another.` : S.ready ? `Waiting for ${other.hand || other.bot ? other.name : SEATS[other.i].name}` : S.hand.kind === 'phone' ? `Choose on your phone${S.hand.rtt ? ` (${Math.max(1, Math.round(S.hand.rtt))} ms)` : ''}` : `${K.jump} and ${K.down} change who you are`)); return out;
    }
    // …or a phone: its camera on the square, or the five letters at the address under it.
    _phone(S) {
        const P = this.phones, L = P?.lines[S.i]; if (!P || P.state === 'closed') return []; const no = { down: 'Phones: can\u2019t reach the server from here', full: 'Phones: no more rooms today', busy: 'Phones: the servers are full today', off: '' }[P.state] ?? { down: 'Phones: can\u2019t reach the server from here', full: 'Phones: no more rooms today', busy: 'Phones: the servers are full today' }[L.state]; if (no !== undefined) return no ? [el('p', 'dim', no)] : [];
        if (!L.code) return [el('p', 'dim', 'or your phone: one moment\u2026')]; const url = padAddress(L.code), d = el('div', 'c2-qr'), t = el('div'); if (L.qr !== url) { L.qr = url; L.svg = qrSvg(url); } d.innerHTML = L.svg; t.append(el('p', '', 'or point your phone at this'), el('b', 'code', L.code), el('p', 'dim', new URL(url).host + new URL(url).pathname)); d.append(t); return [d];
    }
    _boost(S) {
        const mine = S.i === this.lost, L = this.seats[this.lost], K = this._keys(S), out = [];
        if (!mine) { out.push(el('h2', '', `${S.wins} : ${L.wins}`), el('p', '', `${L.name} lost that one, and takes a boost`)); if (S.has.length) out.push(this._has(S)); return out; }
        out.push(el('h2', '', 'Take a boost')); const row = el('div', 'c2-three'); this.three.forEach((k, i) => { const B = BOOSTS[k], b = this._btn('', () => this.take(k), 'card'); b.innerHTML = icon(B.icon); b.append(el('b', '', B.name), el('span', '', B.says)); const m = ['side', 'up', 'tap'][i]; if (S.hand?.kind !== 'phone') { const q = kbd(K[m]); q.dataset.b = m; b.append(q); } row.append(b); }); out.push(row); if (S.has.length) out.push(this._has(S)); return out;
    }
    _has(S) { const d = el('div', 'c2-got'); for (const k of S.has) { const q = el('span'); q.innerHTML = icon(BOOSTS[k].icon); q.append(BOOSTS[k].name); d.append(q); } return d; }
    _over(S) {
        const W = this.won === S.i, U = S.sum, K = this._keys(S), fav = [...U.used].sort((a, b) => b[1] - a[1])[0], out = [el('h2', W ? 'won' : '', W ? `${S.name} wins` : 'So close'), el('p', 'score', `${S.wins} : ${this.seats[1 - S.i].wins}`)]; if (!W && this.seats[this.won].wins - S.wins > 1) out[0].textContent = 'Next time';
        const L = el('dl', 'c2-sum'), row = (k, v) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); L.append(d); }; if (U.casts) { row('Landed', `${U.landed} of ${U.casts}`); if (U.bestOf) row('Hardest blow', U.bestOf); if (fav) row('Favourite', `${fav[0]} \u00d7${fav[1]}`); row('Different moves', String(U.used.size)); } out.push(L);
        if (!W && !S.bot) { const T = el('div', 'c2-twist'), l = this._btn('', () => this.twist(-1), 'turn'), r = this._btn('', () => this.twist(1), 'turn'), t = el('div'); l.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'; r.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'; l.setAttribute('aria-label', 'Another rule'); r.setAttribute('aria-label', 'Another rule'); t.append(el('small', '', 'You choose the next match'), el('b', '', this.rule === 'open' ? 'The same again' : CUPS[this.rule].name.replace(' Cup', '')), el('span', '', TWIST[this.rule])); T.append(l, t, r); out.push(T); }
        const go = this._btn(S.ready ? 'Ready' : 'Rematch', () => this.ready(S), `go ${S.ready ? 'on' : ''}`); if (S.hand && S.hand.kind !== 'phone') { const q = kbd(K.circle); q.dataset.b = 'circle'; go.append(q); } if (!S.bot) out.push(go);
        const ways = this._bar(this._btn('New fighters', () => this.again(), 'quiet'), this._btn('Leave', () => this.leave(), 'quiet')); if (S.hand && S.hand.kind !== 'phone') { const a = kbd(K.side), b = kbd(K.menu); a.dataset.b = 'side'; ways.children[0].append(a); ways.children[1].append(b); } if (!S.bot) out.push(ways); return out;
    }
    dispose() { if (this.on) { clearTimeout(this.next_); this._awake(false); for (const k of Object.keys(this.words)) delete this.a[k]; } this.on = false; clearTimeout(this.midT); this.phones?.close(); this.pads.dispose(); this.halves.dispose(); this.wall.dispose(); for (const r of this.rings) { r.parent?.remove(r); r.material.dispose(); } this.rings[0].geometry.dispose(); document.getElementById('hud').classList.remove('couch'); }
}
