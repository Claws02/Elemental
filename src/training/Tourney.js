// ============================================================
// TOURNEY — the tournament: duels that lead to a final of four (D-056)
// ============================================================
//
//   net/Cup.js     the referee: who meets whom, who is through, who is out. Alone, it runs here; with friends, on the server
//   this           one fight of it, from "three" to who is left: the fighters in their places, the ring that closes, the prize
//   Climb.js       another referee: one life, floor after floor, for as long as you last (D-058). A floor is one more fight here
//   Board.js       everything between fights: who is in it, whom you meet next, the four who are left, the champion
//   data/cup.js    who the computer sends, and every number
//
// A fight is the arena's own (Training.js): two in a duel, four in the final, each for themselves. Whoever is played from
// another phone is a Rival (Wire.js). The computer's fighters are real on one phone, the bout's owner, and Rivals on the
// others: that phone says what hits them. So with nobody else in it, nothing crosses at all, and it can be paused.
//
// Beaten in the final, or out of it, you watch: the camera goes to whoever is still in it.
// ============================================================
import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import { DUEL } from '../data/net.js';
import { BOT, SETS, SKILL, ROUND } from '../data/training.js';
import { CAST, FINAL, GRADE, PACE, PLACES, RING, ringAt } from '../data/cup.js';
import { CLIMB, coinsAt, skillAt } from '../data/climb.js';
import { fighter, fighterLook } from '../data/looks.js';
import { BOOST, BOOSTS } from '../data/boosts.js';
import { COINS, CUPS, FEATS, PAYS } from '../data/purse.js';
import { CUP, named } from '../net/Cup.js';
import { Link } from '../net/Link.js';
import { Ground } from '../world/Ground.js';
import { wear } from './Flask.js';
import { dress } from '../creatures/Creatures.js';
import { CreatureFighter, think } from './Fighters.js';
import { elementsOf, mixOf } from './Motions.js';
import { blank, homeOf, shuffled } from './Sets.js';
import { Board } from './Board.js';
import { Climb, left } from './Climb.js';
import { anew, draw, offer, onFloor } from './Boosts.js';
import { nextUp, Solo } from './Next.js';
import { Rival, Wire, now } from './Wire.js';

const GAME = { name: 'Tournament', online: true, cup: true }, CLIMBING = { ...GAME, name: 'The Climb', climb: true };
const NTH = ['', '1st', '2nd', '3rd', '4th'], GOLD = 0xffd070;

export class Tourney extends Wire {
    constructor(arena) {
        super(arena);
        this.link = this.local = this.S = null; this.skill = arena.set.skill; this.rule = 'open'; this.gains = []; this.feats = new Set(); this.medal = null; this.others = []; this.words = []; this.has = {}; this.offered = null; this.dealt = 0; this.outBy = '';
        this.way = this.left ? 'climb' : 'cup';                  // which of the two the first screen shows
        this.board = this._screens();
        this.wall = new Wall(arena.g.scene);
        this.watch(arena.hero);
    }
    _screens() { return new Board(this); }
    /** From the first screen of it to the last: the arena is the tournament's. */
    get on() { return this.board.shown || this.fighting || !!this.S; }
    get game() { return this.S ? this.climbing ? CLIMBING : GAME : null; }
    /** The climb, and which floor (Climb.js); null in a tournament. */
    get climbing() { return this.S?.climb || null; }
    /** The floor of a climb you can go on with, or 0. */
    get left() { return left(this.a.cups.climb.run); }
    get met_() { return !!this.S || !!this.link; }
    /** Somebody on another phone is in this fight, or watching it. */
    get shared() { return this.fighting && this.others.length > 0; }
    get you() { return this.S?.you ?? 0; }
    /** The one rule this cup has of its own (data/purse.js CUPS). */
    get own_() { return CUPS[this.S?.rule] || CUPS.open; }
    get many() { return (this.bout?.seats.length || 0) > 2; }

    /** What the arena's right-hand corner says: whom you have in front of you, or in the final how many are left. */
    get side() { const b = this.bout; if (!b || !this.fighting) return null; const S = this.S, n = b.seats.length; if (n > 2 || !this.in) return { name: `${n - this.felled.size} left` }; const i = b.seats.find(i => i !== S.you), p = this.seatOf(i); return { name: p.name, mix: mixOf(p.els) }; }

    // ---- in and out ---------------------------------------------------------------------------------------------

    open() { if (this.S) return this.board.show(this._view()); this.a.panel.setup?.close(); this.board.show('home'); }
    /** Alone: seven of the computer's, and the referee is here. `rival`: somebody who has to be in it, and first (Next.js). */
    alone(skill = this.skill, rival = '') {
        this._reset(); this.skill = skill;
        this.local = new Solo((s, m) => { if (s === 0) this._hear(m); }, rival, this.rand);
        this.S = null; this.local.join('', Date.now(), 'here');
        this.pick(false); this.send({ k: 'start', skill, rule: this.rule });
    }
    /** The climb: on from where you left it, or (`fresh`) from the first floor. */
    climb(fresh = false) {
        const C = this.a.cups.climb, was = fresh ? null : C.run; this._reset(); this.way = 'climb';
        this.gains = Array.isArray(was?.gains) ? was.gains : []; this.feats = new Set(Array.isArray(was?.feats) ? was.feats : []); this.medal = null; if (!this.left || fresh) { C.runs++; this.was = C.best; }
        this.was ??= C.best; { const b = was?.boosts, sound = q => Array.isArray(q) ? q.filter(k => Object.hasOwn(BOOSTS, k)) : null; if (b && !fresh) { this.has = { 0: sound(b.has) || [] }; this.offered = sound(b.offer); this.dealt = +b.floor || 0; } }
        this.local = new Climb((s, m) => this._hear(m), was, this.rand);
        this.pick(false);
    }
    /** With friends: a room on the server. */
    join(code) {
        this._reset(); this.code = code; this.board.show('joining');
        this.link = new Link(code, { cup: true, on: m => this._hear(m), lost: (how, why) => this._lost(how, why) });
    }
    send(m) { if (this.local) this.local.message(0, m, Date.now()); else this.link?.send(m); }
    start(skill = this.skill) { this.skill = skill; this.send({ k: 'start', skill, rule: this.rule }); }
    /** What we fight with, and how we look; `ready`: go on. */
    pick(ready) { const A = this.a; this.ready = ready; this.send({ k: 'pick', els: elementsOf(A.sets[A.slot].mix), look: A.look, name: A.cups.name, ready }); }
    /** Something of ours is another than it was: not ready, then. (Training.choosing, dress) */
    stir() { if (this.S && this.S.phase !== 'fight') { this.pick(false); this.board.draw(); } }
    again() { if (this.climbing) this.climb(true); else if (this.local) this.alone(this.skill); else this.send({ k: 'again' }); }
    /** Out of whatever is on, to the tournament's own first screen: never into the arena behind it. */
    leave() { const was = !!this.S || this.fighting, climb = !!this.climbing; this._reset(); if (was) { this.way = climb ? 'climb' : 'cup'; this.a.start(); } this.board.show('home'); }
    /** And from there: back to where you came from, the title or the arena. */
    exit() { const g = this.a.g; this._reset(); this.board.hide(); if (g.quit && (g.cup || this.board.linked)) g.quit(); else this.a.start(); }
    /** The one next match (Next.js). */
    get next() { return this._next ||= nextUp({ rule: this.S.rule, skill: this.S.skill, place: this.S.seats[this.you].place, by: this.outBy }, this.a.purse); }
    go(n = this.next) { if (n.kind === 'climb') return this.climb(); this.rule = n.rule; this.alone(n.skill, n.rival); }

    // ---- boosts, between two fights (data/boosts.js, D-062) --------------------------------------------------------
    //
    // Alone only: with friends, their phones would have to be told how each of your moves has changed.

    // A new round is drawn: one for each of the computer's still in it, and three for you to pick from.
    _deal(S) {
        if (!this.local || S.phase !== 'board') return;
        const n = S.climb ? S.climb.floor : S.stage, r = this.rand; if (this.dealt === n && this.has[1]) return;
        const had = this.dealt === n; this.dealt = n;
        S.seats.forEach((p, i) => {
            if (i === S.you) return;
            if (S.climb) { let q = []; for (let k = onFloor(n); k > 0; k--) q = draw(q, r); this.has[i] = q; } else if (n === 1) this.has[i] = []; else if (!p.place) this.has[i] = draw(this.has[i] || [], r);
        });
        if (had) return;
        const mine = this.has[S.you] ||= [], three = n > 1 && !S.seats[S.you].place ? offer(this.a.purse.deck, mine, r) : []; this.offered = three.length ? three : null;
    }
    /** This one, then. */
    take(k) { if (!this.offered?.includes(k)) return; this.has[this.you].push(k); this.offered = null; if (this.climbing) this._keepClimb(this.S); this.a.sound('chime'); this.board.show(this._view()); }
    _reset() {
        clearTimeout(this.T); this.counted = false; this.link?.close(); this.link = this.local = this.S = null; this.fighting = false; this.count = 0; this.bout = null; this.id = 0; this.others = []; this.words = []; this.wall.show(Infinity); this.a.eye = null; this.ready = false; this.has = {}; this.offered = null; this.dealt = 0; this.outBy = ''; this._next = null; this.watching = false;
        if (this.kept) { const A = this.a; Object.assign(A.set, this.kept, { movement: A.set.movement, swing: A.set.swing, list: A.set.list, element: A.sets[A.slot].mix }); this.kept = null; }
    }
    _lost(how, why) {
        if (how === 'trying') { this.board.line('Lost the line. Trying again…'); return; }
        const was = !!this.S || this.fighting; this.link = null; this._reset(); if (was) this.a.start(); this.board.show('gone', why);
    }

    // ---- what the referee says --------------------------------------------------------------------------------------

    _hear(m) {
        if (!m || typeof m !== 'object') return;
        if (Array.isArray(m.m)) { if (this.fighting) for (const w of m.m) this._word(w, m.s); return; }
        if (m.k !== 'cup') return;
        const was = this.S; this.S = m; this.at = now() - m.age; this.board.line(null);
        this._deal(m);
        if (m.climb) this._keepClimb(m);
        if (was?.phase !== m.phase || was?.stage !== m.stage) this.ready = false;
        if (!was && this.link && m.phase === 'lobby') this.pick(false);          // who we are, to whoever is here already
        const mine = m.phase === 'fight' ? m.bouts.find(b => b.live && b.seats.includes(m.you) && !m.seats[m.you].auto) || m.bouts.find(b => b.live && b.watch.includes(m.you)) : null;
        // The one we are in: who has gone down since, and whether it is over (then it may be among those done already).
        const same = this.fighting && [...m.bouts, ...m.done].find(b => b.id === this.id);
        if (same) { this._downs(same); this.bout = { ...this.bout, ...same, owner: same.owner ?? this.bout.owner }; this._company(); if (same.won >= 0 && !this.ended) this._ended(same); return; }
        if (mine && mine.won < 0 && mine.id !== this.id) {
            // Here again after the page was loaded anew: that fight went on without us, and is lost. Watch the rest of it.
            if (!was && m.age > 6 && mine.seats.includes(m.you) && !mine.out.includes(m.you)) { this.id = mine.id; this.send({ k: 'down', bout: mine.id, seat: m.you, by: -1 }); this.board.show('wait'); return; }
            this._fight(mine); return;
        }
        if (!this.fighting) this.board.show(this._view());
    }
    // Every step of a climb is put away: whatever happens to the page, it goes on from there.
    _keepClimb(m) { const C = this.a.cups.climb, k = this.local.keep(); if (m.phase === 'board') C.best = Math.max(C.best, m.climb.floor); C.run = k && { ...k, gains: this.gains, feats: [...this.feats], boosts: { has: this.has[0] || [], offer: this.offered, floor: this.dealt } }; this.a.keep(); }
    // Which screen it is, when nothing is being fought here.
    _view() { const S = this.S; return !S ? 'home' : S.phase === 'fight' ? 'wait' : S.phase === 'board' && this.offered ? 'boost' : S.phase === 'board' && this.local && S.seats[S.you].place && !this.watching ? 'over' : S.phase; }
    /** Who else is in this fight, on another phone: they have to be told. */
    _company() {
        const S = this.S, b = this.bout; if (!b) return;
        this.others = this.local ? [] : [...new Set([...b.seats.filter(i => !S.seats[i].auto), ...(b.watch || [])])].filter(i => i !== S.you && S.seats[i]?.here);
        // The computer's fighters were run by somebody who has gone, and are ours now: from where they stand.
        if (b.owner === S.you) for (const f of this.rivals) if (S.seats[f.seat].auto && f.alive && !f.beaten) this._adopt(f);
    }

    // ---- a fight ----------------------------------------------------------------------------------------------------

    _fight(bout) {
        const A = this.a, S = this.S;
        this.kept ||= { ...A.set };
        this.bout = bout; this.id = bout.id; this.fighting = true; this.ended = false; this.told = new Set(); this.felled = new Set(); this.words = []; this.t = 0; this.t0 = null;
        this.unhook(); this.watch(A.hero);                       // (whoever was beaten before is let go of)
        this._company();
        Object.assign(A.set, { element: mixOf(this._els(S.seats[S.you].els)), lock: 'on', hurt: 'on', power: 'rising' });
        this.board.hide(); A.panel.setup.close();
        A.start();
    }
    seatOf(i) {
        const p = this.S.seats[i];
        if (p.bot) { const c = CAST[p.who]; return { ...p, cast: c, name: c.name, els: this._els(elementsOf(c.mix)), look: c.look }; }
        return { ...p, els: this._els(p.els), name: named(p.name) || `Player ${i + 1}`, look: p.look && fighter(p.look) };
    }
    // One element each, in the cup that says so: the first of theirs, or the one you lead with.
    _els(els) { return this.own_.one ? els.slice(0, 1) : els; }
    /** Everybody in a tournament, as they are shown: { name, els, look, wins, losses, … } (Board.js) */
    entrant(i) { return this.S.seats[i] ? this.seatOf(i) : null; }
    _skill(who, bot) {
        const S = this.climbing ? skillAt(this.climbing.floor) : SKILL[this.S.skill], c = bot ? CAST[who] : {}, G = GRADE[bot ? +CUP.cast[who] : 1], w = G.wits, X = this.own_.glass || 1, pair = this.climbing?.kind === 'pair', k = (v, q = 1) => Math.min(0.95, v * w * q);
        return { ...S, every: S.every * G.every * (c.every ?? 1), dodge: k(S.dodge, c.dodge), guard: k(S.guard, c.guard), special: Math.min(0.8, S.special * (c.special ?? 1)), ride: S.ride * (c.ride ?? 1), out: k(S.out), chain: k(S.chain), take: k(S.take), dmg: S.dmg * G.harm * (c.harm ?? 1) * X * (pair ? CLIMB.pair.dmg : 1), hp: S.hp * G.hp / X * (pair ? CLIMB.pair.hp : 1), like: c.like || BOT.range };
    }
    // Somebody of the computer's, real on this phone.
    _bot(i, x, z, facing) {
        const A = this.a, p = this.seatOf(i), mix = mixOf(p.els), S = this._skill(p.who, p.bot), g = A.g;
        const c = g.creatures.spawn({ id: `Cup_${this.id}_${i}`, species: `duelist_${p.els[0]}`, x, y: g.world.terrain.height(x, z), z, count: 1, spread: 0.01, aggressive: true }).members[0];
        const f = new CreatureFighter(c, p.name, this.climbing?.kind === 'pair' ? 'bots' : `seat${i}`);          // (two after you are on one side)
        f.seat = i; f.skill = S; f.lead = S.lead; f.dmgK = S.dmg; f.moves = shuffled(blank(mix), S.sets ?? SETS.bots[this.S.skill]); f.home = homeOf(f.moves, mix); f.range = S.like;
        c.facing = facing; c.like = (S.like[0] + S.like[1]) / 2; c.hp = c.maxHp = S.hp / ROUND.toll; c.mind = this._mind(think(A));
        if (p.look) { dress(c, fighterLook(p.look)); wear(f.rig); }
        this.watch(f);
        return f;
    }
    // They stand still till it begins, and somebody who has won stands still too.
    _mind(m) { return (c, dt, move) => { if (this.waiting || this.ended) { c.body.velocity.x *= 0.8; c.body.velocity.z *= 0.8; return; } m(c, dt, move); }; }
    _rival(i, x, z, facing) {
        const A = this.a, p = this.seatOf(i), g = A.g;
        const c = g.creatures.spawn({ id: `Cup_${this.id}_${i}`, species: `duelist_${p.els[0]}`, x, y: g.world.terrain.height(x, z), z, count: 1, spread: 0.01, aggressive: true }).members[0];
        const f = new Rival(c, p.els, p.name, `seat${i}`);
        f.seat = i; c.facing = facing; c.hp = c.maxHp = 100;
        if (p.auto) { f.skill = this._skill(p.who, p.bot); f.dmgK = f.skill.dmg; }
        if (p.look) f.dress(p.look);
        return f;
    }
    // A Rival who is ours to run from now on.
    _adopt(r) {
        const A = this.a, p = r.body.position, hp = r.hp, held = r.held; if (held) A.moves.states.free(r, 'up', null, true);
        const f = this._bot(r.seat, p.x, p.z, r.facing); f.body.position.copy(p); f.c.hp = f.c.maxHp * hp; f.told_ = null; f.will = 0;
        A.fighters[A.fighters.indexOf(r)] = f; if (A.target === r) { A.target = null; A.lock(f); } if (A.eye === r.body.position) A.eye = f.body.position;
        A.moves.great.lose(A.moves.great.of(r), 'lost'); this._drop(r); A.g.creatures._remove(r.c); A.panel.refresh();
    }
    /** Training.start(), with the ring cleared: everybody in their places, facing in. The same places on every phone. */
    enter() {
        const A = this.a, g = A.g, S = this.S, b = this.bout, n = b.seats.length, R = n > 2 ? FINAL.apart : DUEL.apart, H = (x, z) => g.world.terrain.height(x, z), P = g.player;
        A.hero.side = 'hero'; A.hero.seat = S.you;
        let foe = null;
        b.seats.forEach((i, k) => {
            const a = k / n * 6.283, x = Math.sin(a) * R, z = Math.cos(a) * R;
            if (i === S.you && !S.seats[i].auto) {
                P.body.position.set(x, H(x, z) + 0.6, z); P.facing = a + Math.PI; g.cam.yaw = Math.atan2(Math.sin(a), Math.cos(a)); g.cam.pitch = A.view.pitch;
                return;
            }
            const f = S.seats[i].auto && b.owner === S.you ? this._bot(i, x, z, a + Math.PI) : this._rival(i, x, z, a + Math.PI);
            A.fighters.push(f); if (b.out.includes(i)) this._kneel(f);
        });
        this.in = b.seats.includes(S.you) && !S.seats[S.you].auto;
        this.fresh();
        for (const f of A.fighters) anew(f, this.local ? this.has[f.seat] : null);
        for (const f of A.fighters) { const p = S.seats[f.seat]; f.will = f.net ? 0 : Math.max(this.own_.great || 0, n > 2 && p?.losses === 0 ? FINAL.head : 0, f.boost?.will || 0); f.lastBy = null; f.beaten = f.beaten || false; }
        this.wall.show(Infinity); this.low = 1; if (this.climbing) this.a.g.vitals.health = this.climbing.hp; this.began = this.a.g.vitals.health; if (S.stage === 1) { this.counted = false; this.gains = []; this.feats = new Set(); this.medal = null; }
        if (this.in) {
            const at = b.seats.indexOf(S.you); foe = A.fighters.find(f => f.seat === b.seats[(at + (n >> 1)) % n]);          // across from you
            A.lock(foe);
        } else {
            // Watching: you stand by the stones, and the camera goes to them.
            P.body.position.set(0, H(0, 24.4) + 0.6, 24.4); P.facing = Math.PI; A.hero.out = true; g.vitals.health = ROUND.heroHp; this._eye();
        }
        this.count = PACE.count; this.said = 0;
        A.panel.hint(this.climbing?.kind === 'pair' ? 'Both of them are after you. Tap one to turn on them.' : this.in ? n > 2 ? 'Everyone for themselves. Tap somebody to turn on them. The last one standing wins.' : 'The last one standing wins.' : 'You are watching.');
    }
    /** Whoever the camera follows: whoever beat you, or somebody still in it. */
    _eye(f = null) { const A = this.a, all = A.fighters.filter(q => !q.hero && q.alive); const on = f?.alive && !f.hero ? f : all[0]; this.eyes = on || null; A.eye = on ? on.body.position : null; }

    // ---- who goes down --------------------------------------------------------------------------------------------------

    /** You are beaten: ours to say (Training.update). */
    down() { this._down(this.a.hero); }
    _down(f) {
        if (this.told.has(f.seat) || !this.fighting) return;
        this.told.add(f.seat);
        const A = this.a, by = f.lastBy; if (f.hero) { A.letGo(); A.unlock(); f.out = true; }
        this.send({ k: 'down', bout: this.id, seat: f.seat, by: by?.seat ?? -1, ...(this.climbing && { left: A.g.vitals.health }) });
    }
    _kneel(f) { f.beaten = true; f.c.hp = 0; if (f.c.state !== 'yield') f.c._to('yield'); }
    // The referee has it that these are out: seen here now, and the prize to whoever did it.
    _downs(b) {
        const A = this.a, all = b.out || [], n = b.seats.length;
        all.forEach((i, k) => {
            if (this.felled.has(i)) return;
            this.felled.add(i);
            const f = A.fighters.find(f => f.seat === i), by = A.fighters.find(f => f.seat === b.by?.[k]), place = n - k; if (!f) return;
            if (!f.hero) this._kneel(f);
            A.panel.lost(f); A.panel.sides();
            if (n < 3 || (this.climbing && f.hero)) return;
            // The final goes on without them.
            const p = f.body.position; A.g.juice.ring({ x: p.x, y: p.y - 0.4, z: p.z }, GOLD, 5, 0.9); A.stage.pulse(p, GOLD, 1); A.sound('slam');
            if (by?.hero && !this.climbing) { this._gain('Brought down in the final', COINS.down); if (A.purse.even === f.name) { this._even(f.name); A.purse.owe(''); } }
            if (f.hero && this.local) this.outBy = by && !by.hero ? by.name : '';
            if (by && by.alive && !by.net) { if (by.hero) A.g.vitals.heal(FINAL.prize * 100); else by.heal(by.c.maxHp * FINAL.prize); }
            if (k >= n - 2) return;                                         // that was the last: _ended says so
            if (f.hero) { A.panel.say(`You are out: ${NTH[place]}`, null, by ? `${by.name} got you` : 'the ring closed', 2.4); this._out = setTimeout(() => { if (this.fighting && !this.ended) this._eye(by); }, 1700); A._last(f); }
            else A.panel.say(by?.hero ? `You beat ${f.name}!` : `${f.name} is out`, null, by?.hero ? 'and take back some health' : `${n - k - 1} left`, 1.8);
            if (this.eyes === f) this._eye(by);
        });
    }
    _ended(b) {
        const A = this.a, S = this.S, won = A.fighters.find(f => f.seat === b.won), mine = b.won === S.you, final = b.seats.length > 2, lost = A.fighters.find(f => f.seat === b.out.at(-1));
        this.ended = true; A.letGo(); A.over = { won: mine, t: 0 }; this.wall.show(Infinity); clearTimeout(this._out);
        if (this.in && !mine) A.hero.out = true;
        if (this.climbing) { this._climbed(b, mine, mine ? lost : A.hero); clearTimeout(this.T); this.T = setTimeout(() => this._after(), PACE.after * 1000); return; }
        if (final) {
            const p = won?.body.position;
            if (p) { const y = A.g.cam.yaw, at = (q, d, h) => ({ x: p.x + Math.sin(q) * d, y: p.y + h, z: p.z + Math.cos(q) * d }), look = { x: p.x, y: p.y + 0.5, z: p.z }; A.g.cam.play({ from: at(won.facing - 0.7, 8, 3), to: at(won.facing + 0.5, 3.6, 0.9), look, secs: PACE.won - 0.8, hold: 1 }); this.cheer = { p, t: 0, n: 0 }; }
            A.panel.say(mine ? 'Champion!' : `${won?.name || 'They'} won it`, null, mine ? 'you won the tournament' : 'the tournament is over', PACE.won);
            A.sound(mine ? 'chime' : 'menu');
            if (this.in) { this._count(); A.record.fight(mine); this._prize(S.seats[S.you].place, S); }
        } else {
            A._last(mine ? lost : this.in ? A.hero : lost);
            if (this.in) this._duelled(mine, lost, S);
            const p = S.seats[S.you], through = p.wins >= 2 && !p.place;
            A.panel.say(this.in ? mine ? 'You win' : 'Beaten' : `${won?.name || 'They'} won`, null, !this.in ? '' : mine ? through ? 'you are in the final!' : 'one more, and you are in the final' : p.losses < 2 ? 'win the next one, and you are still in it' : 'you are out', PACE.after);
            if (this.in && !mine && p.losses === 2) { this._count(); this._prize(p.place, S); }
        }
        clearTimeout(this.T); this.T = setTimeout(() => this._after(), (final ? PACE.won : PACE.after) * 1000);
    }
    // ---- what it was worth (data/purse.js, D-057) ----------------------------------------------------------------------
    /** So many coins, at once, and a line of what for: read when it is over (Board.js). */
    _gain(what, coins) { const n = Math.max(5, Math.round(coins * PAYS[this.S.skill] / 5) * 5), g = this.gains.find(g => g.what === what); this.a.purse.pay(n); if (g) { g.n++; g.coins += n; } else this.gains.push({ what, n: 1, coins: n }); }
    /** Something done well: once a tournament each. */
    feat(id) { if (!this.fighting || !this.in || this.ended || this.feats?.has(id)) return; this.feats.add(id); this._gain(FEATS[id].name, FEATS[id].coins); }
    _duelled(won, foe, S) {
        this.a.record.fight(won, S.seats[this.bout.seats.find(i => i !== S.you)].bot ? '' : S.seats[this.bout.seats.find(i => i !== S.you)].name);
        const P = this.a.purse, them = CAST[S.seats[this.bout.seats.find(i => i !== S.you)].who], who = S.seats[this.bout.seats.find(i => i !== S.you)], left = this.a.g.vitals.health / 100;
        this.ended = false;                                       // (feats count while it lasts, and this is its last moment)
        if (won && who.bot && P.even === them.name) this._even(them.name); if (!won && who.bot) this.outBy = them.name;
        if (won) {
            this._gain('Duels won', COINS.duel); if (who.bot && P.met(them.name, true)) this._gain(`First win over ${them.name}`, COINS.first);
            if (left >= FEATS.whole.share) this.feat('whole'); if (left > 0 && left <= FEATS.hair.share) this.feat('hair'); if (this.t < FEATS.quick.secs) this.feat('quick');
            if (who.bot && +CUP.cast[who.who] === 2) this.feat('upset');
            if (S.seats[S.you].wins === 2) this._gain('Reached the final', COINS.final);
        } else if (who.bot) P.met(them.name, false);
        this.ended = true;
    }
    // A floor of the climb: what it pays, and how much of your bar comes back.
    _climbed(b, mine, at) {
        const A = this.a, P = A.purse, S = this.S, n = this.climbing.floor, left = A.g.vitals.health; A._last(at); A.record.fight(mine);
        b.out.forEach((i, k) => { if (!i || b.by[k] !== 0) return; const name = this.seatOf(i).name; if (P.even === name) this._even(name); if (P.met(name, true)) this._gain('First win over a rival', COINS.first); });
        if (!mine) { if (b.won > 0) { const name = this.seatOf(b.won).name; P.met(name, false); this.outBy = name; P.owe(name); } A.panel.say('Beaten', null, `you reached floor ${n}`, PACE.after); A.record.climb(n); this._keepClimb(S); return; }
        this.ended = false;                                       // (feats count while it lasts)
        if (this.began - left <= (1 - FEATS.whole.share) * 100) this.feat('whole'); if (left > 0 && left <= FEATS.hair.share * 100) this.feat('hair'); if (this.t < FEATS.quick.secs) this.feat('quick'); if (b.seats.some(i => i && +CUP.cast[S.seats[i].who] === 2)) this.feat('upset');
        this.ended = true;
        this._gain('Floors won', coinsAt(n, this.was)); this._keepClimb(S);
        A.panel.say(`Floor ${n} won`, null, n % CLIMB.five === 0 ? 'and you are whole again' : S.climb.hp > Math.round(left) ? `${S.climb.hp - Math.round(left)} health back` : '', PACE.after); A.sound('chime');
    }
    _even(name) { this._gain(`Even with ${name}`, BOOST.even); this.evened = name; }
    _prize(place, S) { if (!place) return; if (place > 1 && this.outBy) this.a.purse.owe(this.outBy); this._gain(place === 1 ? 'Champion' : `Came ${PLACES[place].toLowerCase()}`, COINS.place[place]); this.medal = place === 1 && this.local ? this.a.purse.won(S.rule, S.skill) : null; }
    // Kept on this phone: how many, and the best of them. Once a tournament, whichever fight it ends with for you.
    _count() { const C = this.a.cups, at = this.S.seats[this.S.you].place; if (!at || this.counted) return; this.counted = true; C.played++; if (at === 1) C.won++; C.best = C.best ? Math.min(C.best, at) : at; this.a.record.tournament({ cup: this.S.rule, skill: this.S.skill, place: at, friends: !!this.link }); }
    _after() {
        this.fighting = false; this.a.eye = null; this.eyes = null; this.a.hero.out = false; this.cheer = null; this.a.g.cam.play(null);
        if (this.climbing && this.S.phase === 'won') { this.send({ k: 'next' }); return; }
        if (this.S) { const S = this.S; this._hear({ ...S, age: now() - this.at }); }
    }

    // ---- what crosses --------------------------------------------------------------------------------------------------------

    _seat(f) { return f.seat ?? -1; }
    _say(f, to, x) { if (this.others.length) this.words.push([f.seat, to?.seat ?? -1, ...x]); }
    // In as few words as may be: all of them at once, some twenty times a second at most.
    _flush(t) {
        if (!this.words.length) { if (this.link && t - (this.sentAt || 0) > PACE.ping) { this.sentAt = t; this.send({ k: 'here' }); } return; }
        if (t - (this.sentAt || 0) < PACE.flush) return;
        this.sentAt = t;
        while (this.words.length) { const m = []; let n = 20; while (this.words.length && (!m.length || n + JSON.stringify(this.words[0]).length < 1300)) { const w = this.words.shift(); n += JSON.stringify(w).length + 1; m.push(w); } this.send({ m }); }
    }
    // One word, said by the phone at seat `from`: of itself, or of the computer's fighters if it runs them.
    _word(w, from) {
        if (!Array.isArray(w)) return;
        const [i, j, ...x] = w, S = this.S, f = this.a.fighters.find(f => f.seat === i && f.net); if (!f || f.beaten || !(i === from ? !S.seats[i].auto : S.seats[i]?.auto && this.bout.owner === from)) return;
        this._do(x, f, this.a.fighters.find(f => f.seat === j) || null);
    }

    // ---- every frame ------------------------------------------------------------------------------------------------------------

    update(dt) {
        const t = now(), A = this.a; this.board.tick(t);
        this._claim(t);
        if (!this.fighting) { this.wall.update(dt); return; }
        if (this.count > 0) {
            const was = Math.ceil(this.count); this.count -= dt;
            if (was !== this.said) { this.said = was; A.panel.say(String(was), null, this.climbing ? `Floor ${this.climbing.floor}` : this.many ? 'The final' : this.S.stage === 3 ? 'Last chance: win, and you are in the final' : `Duel ${this.S.stage}`); A.sound('menu'); }
            if (this.count <= 0) { A.panel.say('Fight!'); A.sound('chime'); this.t = 0; }
        } else if (!this.ended) this.t += dt;
        if (this.others.length) this.tellAll(); this.hearAll(dt, A.over);
        this._ring(dt);
        if (!this.ended && this.count <= 0) for (const f of this.own) if (!f.hero && f.c.state === 'yield') this._down(f);
        if (this.eyes && !this.eyes.alive && !this.ended) this._eye();
        if (this.cheer) this._cheer(dt);
        this._flush(t);
    }
    // The ring closes. Whoever of ours is outside it burns.
    _ring(dt) {
        const A = this.a, own = this.own_.ring, r = this.ended || this.count > 0 ? Infinity : ringAt(this.t, this.many, own ? { ...RING, ...own } : RING); this.wall.show(r); this.wall.update(dt);
        if (r === Infinity) { this.warned = false; return; }
        if (!this.warned) { this.warned = true; A.panel.hint('The ring is closing. Stay inside the light.'); A.sound('gust'); }
        A.leash = Math.min(BOT.leash, Math.max(1, r - RING.inside));
        if ((this.tick = (this.tick || 0) + dt) < 0.4) return;
        const secs = this.tick, k = (RING.harm + RING.more * Math.max(0, this.t - RING.from[this.many ? 1 : 0])) * secs; this.tick = 0;
        for (const f of this.own) {
            const p = f.body.position; if (!f.alive || Math.hypot(p.x, p.z) < r) continue;
            // `k` is of the bar itself, whatever a blow's harm is worth of it (ROUND.toll).
            if (f.hero) { A.g.vitals.hurt(k / ROUND.toll, 'fire'); A.panel.gripped(null); } else { f.c.hp -= k / 100 * f.c.maxHp; f.c.flash = 0.12; if (f.c.hp <= 0) { f.c.hp = 0; f.c._to('yield'); } }
            const at = f.at(new THREE.Vector3()); for (let i = 0; i < 4; i++) A.moves.puff('fire', { x: at.x + (Math.random() - 0.5) * 0.6, y: at.y - 0.6, z: at.z + (Math.random() - 0.5) * 0.6 }, { x: 0, y: 2.4, z: 0 }, 0.8);
        }
    }
    // For whoever won it all: the runes answer again and again, and light goes up round them.
    _cheer(dt) {
        const C = this.cheer, A = this.a, p = C.p; C.t += dt; if (C.t < C.n * 0.55) return; C.n++;
        const col = [GOLD, 0xff8a3c, 0x7fe0ff, 0xb8ffd0][C.n % 4]; A.stage.pulse(p, col, 1.2); A.g.juice.ring({ x: p.x, y: Ground.height(p.x, p.z) + 0.06, z: p.z }, col, 7, 0.9);
        const el = C.n % 2 ? 'fire' : 'water'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 3.4; A.moves.puff(el, { x: p.x + Math.cos(a) * r, y: p.y - 0.3, z: p.z + Math.sin(a) * r }, { x: Math.cos(a) * 0.6, y: 6 + Math.random() * 3, z: Math.sin(a) * 0.6 }, 0.9); }
    }
    // Somebody is late, or gone quiet: ask the referee, who knows how long it has been.
    _claim(t) {
        const S = this.S; if (!this.link || !S || t - (this.asked || 0) < PACE.claim) return;
        const age = t - this.at, late = S.phase === 'board' && age > CUP.wait + 1;
        if (late || (S.phase === 'fight' && age > CUP.silent + 2)) { this.asked = t; this.send({ k: 'claim' }); }
    }
    dispose() { clearTimeout(this._out); this._reset(); this.unhook(); this.board.dispose(); this.wall.dispose(); }
}

/** The wall of light that closes the ring in: a thin curtain, brightest at its foot, and nothing at all till it is needed. */
export class Wall {
    constructor(scene) {
        const g = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0);
        this.u = { uT: { value: 0 }, uR: { value: 1 }, uK: { value: 0 } };
        this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'varying vec2 vQ; varying vec3 vW; uniform float uR; void main() { vQ = vec2(atan(position.x, position.z) * uR, uv.y); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vW; uniform float uT, uK, uR;
                void main() {
                    // Never a sheet across your eyes: it thins where the camera is close, or looks in through it from outside.
                    vec2 e = cameraPosition.xz; float near = smoothstep(1.5, 6.0, distance(cameraPosition, vW)) * (1.0 - 0.8 * step(uR, length(e)) * step(uR * uR, dot(e, vW.xz)));
                    float y = vQ.y, s = sin(vQ.x * 2.1 + uT * 1.7) * 0.5 + sin(vQ.x * 5.3 - uT * 2.6 + y * 4.0) * 0.3 + sin(vQ.x * 11.0 + uT * 4.0) * 0.2;
                    float tongue = smoothstep(0.75 + s * 0.22, 0.0, y), foot = smoothstep(0.09, 0.0, y);
                    vec3 c = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.82, 0.45), foot + tongue * tongue * 0.5);
                    gl_FragColor = vec4(c * (tongue * (0.34 + 0.16 * s) + foot * 1.1) * uK * near, 1.0);
                }` });
        this.mesh = new THREE.Mesh(g, this.mat); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'ClosingRing';
        this.scene = scene; scene.add(this.mesh); this.r = Infinity; Renderer.warm([this.mat]);
    }
    show(r) { this.r = r; }
    update(dt) {
        const on = this.r !== Infinity && this.r > 0.2; this.u.uK.value += ((on ? 1 : 0) - this.u.uK.value) * (1 - Math.exp(-3 * dt)); this.u.uT.value += dt;
        this.mesh.visible = this.u.uK.value > 0.02; if (!this.mesh.visible) return;
        if (on) { this.u.uR.value = this.r; this.mesh.scale.set(this.r, this.tall || 3.2, this.r); this.mesh.position.set(0, Ground.height(0, 0) - 0.15, 0); }
    }
    dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
