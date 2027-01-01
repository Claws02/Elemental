// ============================================================
// BATTLE — up to eight at once, everybody for themselves, and nobody is ever out (D-068)
// ============================================================
//
//   net/Fray.js       the referee: what a fall is worth, who scores, when it is over. Alone, it runs here; with friends, on the server
//   this              a round of it, from "three" to the end: everybody in their places, down and back again, the spring, the ring
//   BattleBoard.js    everything between rounds: alone or with friends, who won, and how it stands between you and each of the others
//   data/battle.js    the ground, the twists, and every number
//
// It is a Tourney (Tourney.js) as far as one fight on several phones goes: who runs whom, and what crosses. What is its own: whoever
// goes down is back in three seconds, so a fighter stays the same one all round; the computer's are shared out among the phones
// (`by`); somebody can come or go in the middle of a round, and the computer gives up its place, or takes theirs, where they stood.
//
// The number over somebody's head is what you get for them (Fray.js worth): the same on every phone, but for the one you owe.
// ============================================================
import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import * as Lights from '../engine/Lights.js';
import { BACK, EDGE, GROUND, MIND, SHOW, SPRING, TALK, TWIST, edgeAt, springAt } from '../data/battle.js';
import { ROUND } from '../data/training.js';
import { PACE } from '../data/cup.js';
import { WHO } from '../data/couch.js';
import { FRAY, Fray, placeOf, standing, worth } from '../net/Fray.js';
import { Link } from '../net/Link.js';
import { Ground } from '../world/Ground.js';
import { anew } from './Boosts.js';
import { BattleBoard } from './BattleBoard.js';
import { Score } from './Score.js';
import { mixOf } from './Motions.js';
import { Tourney } from './Tourney.js';
import { now, num, r2 } from './Wire.js';

const GAME = { name: 'Battle', online: true, cup: true, battle: true }, GOLD = 0xffd070, MINT = 0x8ff0b8, UP = (a, r) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });

export class Battle extends Tourney {
    constructor(arena) {
        super(arena);
        this.twist = 'open'; this.fill = true; this.clock = 0; this.made = 0; this.in = false; this.keys = []; this.wall.tall = 5.4;
        this.spring = new Spring(arena.g.scene); this.score = new Score(this);
        arena.panel.root.classList.add('battle');
    }
    _screens() { return new BattleBoard(this); }
    get game() { return this.S ? GAME : null; }
    get climbing() { return null; }
    get own_() { return TWIST[this.S?.twist] || TWIST.open; }
    get side() { return null; }
    /** s, by the clock this round goes by: alone it stands still while the game does. */
    time() { return this.local ? this.clock : now(); }
    get ms() { return 1000 + this.clock * 1000; }
    /** s of the round still to go. */
    get left_() { return FRAY.secs - this.t; }
    feat() {}

    // ---- in and out ---------------------------------------------------------------------------------------------

    open() { if (this.S) return this.board.show(this._view()); this.a.panel.setup?.close(); this.board.show('home'); }
    /** Alone: seven of the computer's, and the referee is here. */
    alone(skill = this.skill) {
        this._reset(); this.skill = skill; this.clock = 0;
        this.local = new Fray((s, m) => { if (s === 0) this._hear(m); }, null, this.rand);
        this.local.join('', this.ms, 'here'); this.pick(false); this.start();
    }
    join(code) {
        this._reset(); this.code = code; this.board.show('joining');
        this.link = new Link(code, { kind: 'battle', on: m => this._hear(m), lost: (how, why) => this._lost(how, why) });
    }
    send(m) { if (this.local) this.local.message(0, m, this.ms); else this.link?.send(m); }
    start(skill = this.skill) { this.skill = skill; this.send({ k: 'start', skill, twist: this.twist, fill: this.fill }); }
    /** Whoever came last says what is different next. */
    choose(twist) { this.send({ k: 'twist', twist }); }
    leave() { const was = !!this.S || this.fighting; this._reset(); if (was) this.a.start(); this.board.show('home'); }
    exit() { const g = this.a.g; this._reset(); this.board.hide(); if (g.quit) g.quit(); else this.board.show('home'); }
    _reset() { super._reset(); clearTimeout(this.T); this.spring?.show(null); this.score?.show(false); this.keys = []; this.in = false; this.round = 0; this.a.g.cam.play(null); this.a.hero.out = false; }
    _view() { const S = this.S; return !S ? 'home' : S.phase === 'lobby' ? 'lobby' : 'result'; }

    // ---- what the referee says --------------------------------------------------------------------------------------

    _hear(m) {
        if (!m || typeof m !== 'object') return;
        if (Array.isArray(m.m)) { if (this.fighting) for (const w of m.m) this._word(w, m.s); return; }
        if (m.k !== 'fray') return;
        const was = this.S; this.S = m; this.at = this.time() - m.age; this.board.line(null);
        if (was?.phase !== m.phase || was?.n !== m.n) this.ready = false;
        if (!was && this.link) this.pick(false);                                 // who we are, to whoever is here already; and into a round that is on
        if (m.phase === 'fight') { if (!this.fighting || this.round !== m.n) this._fight(); else this._same(); this._news(m.log); return; }
        if (this.fighting && !this.ended) { this._news(m.log); this._ended(); return; }
        if (!this.fighting && !(this.local && m.phase === 'lobby')) this.board.show(this._view());
    }
    /** Everybody else here: they have to be told. */
    _company() { const S = this.S; this.others = this.local ? [] : S.seats.map((_, i) => i).filter(i => i !== S.you && S.seats[i]?.here); }
    // What there is to see of whoever sits there: another one, and they are made anew.
    _key(i) { const p = this.S.seats[i]; return p ? [p.bot ? `c${p.who}` : `p${p.name}`, p.auto && p.by === this.S.you ? 'ours' : p.auto ? 'theirs' : 'own', p.els, p.look].join('|') : ''; }

    // ---- a round ------------------------------------------------------------------------------------------------------

    _fight() {
        const A = this.a, S = this.S, fresh = S.age < FRAY.count;
        clearTimeout(this.T); this.kept ||= { ...A.set };
        this.round = S.n; this.fighting = true; this.ended = false; this.words = []; this.t = 0; this.asked = 0; this.late = false; this.edge = edgeAt(FRAY.secs, FRAY.last, this.own_.ring); this.news = fresh ? 0 : S.log.at(-1)?.i ?? 0; if (fresh && S.log.length === 0) this.news = this.last_ || 0;
        this.bout = { seats: S.seats.map((_, i) => i).filter(i => S.seats[i]), out: [], by: [], watch: [], owner: -1 };
        this.a.g.cam.play(null); this.cheer = null; A.eye = null;
        this.unhook(); this.watch(A.hero); this._company();
        Object.assign(A.set, { element: mixOf(this._els(S.seats[S.you].els)), lock: 'on', hurt: 'on', power: 'rising' });
        this.board.hide(); A.panel.setup.close();
        A.start();
    }
    /** Training.start(), with the ring cleared: everybody in their places, facing in. The same places on every phone. */
    enter() {
        const A = this.a, g = A.g, S = this.S, all = this.bout.seats, n = all.length, R = 20;
        A.hero.side = 'hero'; A.hero.seat = S.you; this.in = !S.seats[S.you].auto;
        all.forEach((i, k) => {
            const a = k / n * 6.283, { x, z } = UP(a, R);
            if (i === S.you && this.in) { this._stand(x, z); return; }
            A.fighters.push(this._make(i, x, z, a + Math.PI));
        });
        this.fresh(); this.keys = S.seats.map((_, i) => this._key(i));
        for (const f of A.fighters) { anew(f, null); this._whole(f); f.safeT = 0; f.will = f.net ? 0 : this.own_.great || 0; if (!(f.hero && !this.in) && S.seats[f.seat].down > 0) this._fall(f, null); }
        this.count = Math.max(0, FRAY.count - (this.time() - this.at)); this.said = 0;
        if (this.in) A.lock(A.nearest(A.hero)); else this._aside();
        this.score.show(true);
        A.panel.hint(this.own_ === TWIST.open ? 'Bring somebody down, and you score the number over their head.' : `${this.own_.name}: ${this.own_.says}`);
    }
    // You, at this place, looking in.
    _stand(x, z) { const g = this.a.g, P = g.player, a = Math.atan2(x, z); P.body.position.set(x, g.world.terrain.height(x, z) + 0.6, z); P.body.velocity.set(0, 0, 0); P.facing = a + Math.PI; g.cam.yaw = a; g.cam.pitch = this.a.view.pitch; }
    // Somebody: ours to run, or played from another phone (or by it).
    _make(i, x, z, facing) { const p = this.S.seats[i]; this.id = `b${++this.made}`; const f = p.auto && p.by === this.S.you ? this._bot(i, x, z, facing) : this._rival(i, x, z, facing); f.took = new Map(); return f; }
    _rival(i, x, z, facing) { const f = super._rival(i, x, z, facing); f.behind = TALK.behind; f.by_ = this.S.seats[i].by; return f; }
    /** Not in it: you are away from it all, and the camera goes with somebody who is. */
    _aside() { const A = this.a; A.letGo(); A.unlock(); A.hero.out = true; this._clean(A.hero); this._stand(0, 52); A.g.vitals.health = ROUND.heroHp; this._eye(); }

    // Somebody has come, or gone, or is run from another phone now: they go on from where they stand.
    _same() {
        const S = this.S; this._company();
        S.seats.forEach((p, i) => {
            const k = this._key(i), was = this.keys[i]; this.keys[i] = k;
            if (i === S.you) { if (p.auto && this.in) { this.in = false; this._aside(); this._swap(i); } else if (!p.auto && !this.in) { this._off(i); this.in = true; this._return(this.a.hero); } else if (p.auto && k !== was) this._swap(i); return; }
            if (k !== was) this._swap(i); else { const f = this.a.fighters.find(f => f.seat === i); if (f?.net && f.by_ !== p?.by) { f.by_ = p.by; f.path = []; f.lag = null; } }
        });
    }
    _swap(i) {
        const A = this.a, p = this.S.seats[i], r = A.fighters.find(f => f.seat === i && !f.hero); if (!p && !r) return;
        const at = r ? r.body.position : UP(i, 24), down = r?.beaten, hp = r ? r.hp : 1, n = A.fighters.indexOf(r); if (r) this._clean(r);
        if (!p) return this._off(i);
        const f = this._make(i, at.x, at.z, r?.facing || 0); if (r) f.body.position.copy(at); anew(f, null); this._whole(f); f.told_ = null; f.will = 0; f.c.hp = Math.max(0.05, hp) * f.c.maxHp;
        if (r) { A.fighters[n] = f; A.g.creatures._remove(r.c); this._lostSight(r, f); } else { A.fighters.push(f); this.bout.seats.push(i); }
        if (down || p.down > 0) this._fall(f, null);
        A.panel.refresh();
    }
    // Nobody fights from there any more: the place is empty, or yours.
    _off(i) { const A = this.a, r = A.fighters.find(f => f.seat === i && !f.hero); if (!r) return; this._clean(r); A.fighters.splice(A.fighters.indexOf(r), 1); A.g.creatures._remove(r.c); this._lostSight(r, null); A.panel.refresh(); }
    _lostSight(r, f) { const A = this.a; if (A.target === r) { A.letGo(); A.target = null; const q = f || A.nearest(A.hero); if (q) A.lock(q); else A.unlock(); } if (this.eyes === r) this._eye(f); if (A.hero.lastBy === r) A.hero.lastBy = f; }

    // ---- what is done to you, and by whom ---------------------------------------------------------------------------------

    // Nothing reaches whoever has just come back; a twist may double it; and who did how much of it is remembered till they fall.
    watch(f) {
        super.watch(f); const hurt = f.hurt, hp = () => f.hero ? this.a.g.vitals.health : f.hp * 100;
        f.hurt = (amount, el, by) => { if (f.safeT > 0 || this.ended || this.count > 0) return; const was = hp(); hurt.call(f, amount * MIND.harm * (this.own_.harm || 1), el, by); const lost = was - hp(); if (lost > 0.01 && by && by !== f && by.seat !== undefined) { f.took ||= new Map(); f.took.set(by.seat, (f.took.get(by.seat) || 0) + lost); } };
    }
    /** What the computer's `me` sees in `f`, m nearer. */
    price(me, f) { const S = this.S; return S && this.fighting && f.seat !== undefined && me.seat !== undefined ? (worth(S, me.seat, f.seat) - 1) * MIND.price : 0; }
    /** Where the computer's `me` wants to be: in the spring, if they are hurt and it isn't far. */
    lure(me) { const s = this.spring?.at; if (!s || me.hp > SPRING.seek) return null; const p = me.body.position; return Math.hypot(s.x - p.x, s.z - p.z) < SPRING.far ? s : null; }

    // ---- down, and back ---------------------------------------------------------------------------------------------------------

    /** You are beaten: ours to say (Training.update). */
    down() { this._down(this.a.hero); }
    _down(f) {
        if (f.beaten || !this.fighting || this.ended) return;
        const by = f.lastBy?.seat ?? -1, help = [...(f.took || [])].filter(([s, n]) => n >= FRAY.help && s !== by).map(([s]) => s);
        f.backT = FRAY.down; this._fall(f, f.lastBy);
        this.send({ k: 'down', n: this.round, seat: f.seat, by, help });
    }
    // Whatever they were in the middle of is over.
    _clean(f) {
        const A = this.a, m = A.moves; if (f.held) m.states.free(f, 'up', null, true);
        const G = m.great.of(f); if (G) m.great.lose(G, 'lost'); if (f.ride) m.rides.off(f, 'lost'); if (f.net) this._drop(f);
        const T = m.take.of(f); if (T) m.take.let(T, 'lost'); f.burn = f.shove = f.guard = f.charge = null;
    }
    _fall(f, by) {
        const A = this.a, p = f.body.position; if (f.hero) { A.letGo(); A.unlock(); f.out = true; }
        this._clean(f); f.beaten = true; f.grew = 0; f.landed = {}; f.safeT = 0;
        if (f.hero) { this._eye(by && !by.hero ? by : null); this.score.down(FRAY.down); } else { f.c.hp = 0; if (f.c.state !== 'yield') f.c._to('yield'); }
        A.g.juice.ring({ x: p.x, y: p.y - 0.4, z: p.z }, GOLD, 4, 0.8); A.stage.pulse(p, GOLD, 0.8);
        if (this.eyes === f) this._eye(by);
    }
    // Whole again, and nothing remembered.
    _whole(f) { f.beaten = false; f.backT = 0; f.lastBy = null; f.took = new Map(); f.breath = 1; f.winded = false; f.restT = f.wetT = f.mudT = f.chill = f.rootT = f.blindT = f.slowT = f.heldT = 0; f.back = false; if (f.hero) this.a.g.vitals.health = ROUND.heroHp; else f.c.hp = f.c.maxHp; }
    // Ours: as far from everybody as there is room, and not where the ring is closing.
    _return(f) {
        const A = this.a, R = Math.min(33, this.edge - BACK.edge), all = A.fighters.filter(q => q !== f && q.alive), off = Math.random() * 6.283; let best = null, far = -1;
        for (let k = 0; k < BACK.places; k++) { const q = UP(off + k / BACK.places * 6.283, R), d = Math.min(99, ...all.map(o => Math.hypot(o.body.position.x - q.x, o.body.position.z - q.z))); if (d > far) { far = d; best = q; } }
        this._back(f, best.x, best.z); this.say(f, null, 'B', r2(best.x), r2(best.z));
    }
    _back(f, x, z) {
        const A = this.a, y = A.g.world.terrain.height(x, z); this._clean(f); this._whole(f);
        if (f.hero) { f.out = false; this._stand(x, z); A.eye = this.eyes = null; A.g.cam.play(null); this.score.down(0); A.lock(A.nearest(f)); A.sound('chime'); }
        else { f.body.position.set(x, y + f.radius + 0.05, z); f.body.velocity.set(0, 0, 0); f.body.wakeUp(); f.c.facing = Math.atan2(-x, -z); f.c._to('idle'); f.c.wait = 0.8; f.c.foe = null; if (f.net) f.path = []; }
        f.safeT = BACK.safe; if (this.own_.great && !f.net) f.will = this.own_.great;
        for (const r of [2.2, 3.4]) A.g.juice.ring({ x, y: y + 0.05, z }, MINT, r, 0.7); A.stage.pulse({ x, y, z }, MINT, 0.7);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; A.moves.puff('air', { x: x + Math.cos(a) * 0.9, y: y + 0.2, z: z + Math.sin(a) * 0.9 }, { x: 0, y: 5, z: 0 }, 0.9); }
    }
    // Who fell, by whom, and for how much: shown, and the prize taken. Every phone sees the same ones, in the same order.
    _news(log) {
        const A = this.a, S = this.S, me = S.you, who = i => i >= 0 && S.seats[i] ? this.seatOf(i).name : '';
        for (const e of log) {
            if (e.i <= this.news) continue; this.news = this.last_ = e.i;
            const f = A.fighters.find(f => f.seat === e.seat), by = A.fighters.find(f => f.seat === e.by);
            if (f?.net && !f.beaten) this._fall(f, by);
            // Whoever did it takes some of their bar back; and somebody who got even, some of a great move.
            if (by && by.alive && !by.net) { if (by.hero) A.g.vitals.heal(BACK.prize * 100); else by.heal(by.c.maxHp * BACK.prize); if (e.even && A.moves.great.fill(by, BACK.even)) A.onWill(by); }
            if (e.by === me) { A.panel.say(`+${e.pts}`, null, e.even ? `Even with ${who(e.seat)}` : e.ended > 2 ? `You ended ${who(e.seat)}\u2019s run of ${e.ended}` : `${who(e.seat)} is down`, SHOW.tell); A.sound('chime'); A.g.haptics?.impact?.('MEDIUM', 'score'); this.score.mark(me); }
            else if (e.seat === me) A.panel.say(e.by >= 0 ? `${who(e.by)} got you` : 'The ring got you', null, e.by >= 0 ? 'They are worth one more to you now' : '', SHOW.tell);
            else if (e.help.includes(me)) { A.panel.say(`+${this.left_ <= FRAY.last ? 2 : 1}`, null, `You helped bring down ${who(e.seat)}`, SHOW.tell); this.score.mark(me); }
            else this.score.tell(e.by >= 0 ? `${who(e.by)} got ${who(e.seat)}, +${e.pts}` : `The ring got ${who(e.seat)}`);
        }
    }

    // ---- the end of a round ------------------------------------------------------------------------------------------------------------

    _ended() {
        const A = this.a, S = this.S, first = standing(S)[0], won = A.fighters.find(f => f.seat === first), mine = placeOf(S, S.you) === 1, W = S.seats[first];
        this.ended = true; A.letGo(); this.wall.show(Infinity); this.spring.show(null); this.score.down(0);
        for (const f of A.fighters) { this._clean(f); if (f === won && f.beaten) { f.beaten = false; if (!f.hero) f.c._to('idle'); } }
        A.over = { won: mine, t: 0 }; if (won && !(won.hero && !this.in)) {
            A.eye = won.body.position; const p = won.body.position, y = won.facing, at = (q, d, h) => ({ x: p.x + Math.sin(q) * d, y: p.y + h, z: p.z + Math.cos(q) * d });
            A.g.cam.play({ from: at(y - 0.7, 8, 3), to: at(y + 0.5, 3.6, 0.9), look: { x: p.x, y: p.y + 0.5, z: p.z }, secs: SHOW.won - 0.6, hold: 1 }); this.cheer = { p, t: 0, n: 0 };
        }
        const name = this.seatOf(first).name; A.panel.say(mine ? 'You won the round' : `${name} won the round`, null, `with ${W.score}${mine ? '' : `. You have ${S.seats[S.you].score}`}`, SHOW.won); A.sound(mine ? 'chime' : 'menu');
        if (this.in) this._book();
        clearTimeout(this.T); this.T = setTimeout(() => this._after(), SHOW.won * 1000);
    }
    // Kept on this phone: the round, and how it stands with each of them.
    _book() {
        const S = this.S, me = S.you, p = S.seats[me]; if (!p.score && !p.falls && !this.a.tally.casts) return;          // (somebody who never touched it has not played)
        this.a.record.round({ place: placeOf(S, me), score: p.score, run: p.best, foes: this.bout.seats.filter(i => i !== me && S.seats[i]).map(i => ({ name: this.seatOf(i).name, got: S.met[me][i], lost: S.met[i][me], person: !S.seats[i].bot })) });
    }
    _after() {
        this.fighting = false; this.a.eye = this.eyes = null; this.a.hero.out = false; this.cheer = null; this.a.g.cam.play(null); this.score.show(false);
        if (this.S) this.board.show(this._view());
    }

    // ---- what crosses --------------------------------------------------------------------------------------------------------

    // Where somebody stands is only worth saying once: a newer word for it takes the older one's place.
    _say(f, to, x) { if (!this.others.length) return; if (x[0] === 's') { const i = this.words.findLastIndex(w => w[0] === f.seat); if (i >= 0 && this.words[i][2] === 's') { this.words[i] = [f.seat, -1, ...x]; return; } } this.words.push([f.seat, to?.seat ?? -1, ...x]); }
    _flush(t) { if (this.words.length && t - (this.sentAt || 0) < (this.words.some(w => !'sbmP'.includes(w[2])) ? TALK.act : TALK.still)) return; super._flush(t); }
    _word(w, from) {
        if (!Array.isArray(w)) return;
        const [i, j, ...x] = w, f = this.a.fighters.find(f => f.seat === i && f.net); if (!f || this.S.seats[i]?.by !== from) return;
        if (x[0] === 'B') { if (!this.ended) this._back(f, num(x[1], 60), num(x[2], 60)); return; }
        if (f.beaten || this.ended) return;
        this._do(x, f, this.a.fighters.find(f => f.seat === j) || null);
    }
    judge(a, b) { return this._seat(a) < this._seat(b) ? a : b; }

    // ---- every frame ------------------------------------------------------------------------------------------------------------

    update(dt) {
        const t = now(), A = this.a; if (this.local) this.clock += dt;
        this.board.tick(t); this._claim(t);
        if (!this.fighting) { this.wall.update(dt); this.spring.update(dt); return; }
        if (this.count > 0) {
            const was = Math.ceil(this.count); this.count -= dt;
            if (was !== this.said) { this.said = was; A.panel.say(String(was), null, this.S.n > 1 ? `Round ${this.S.n}` : ''); A.sound('menu'); }
            if (this.count <= 0) { A.panel.say('Fight!'); A.sound('chime'); }
        }
        if (!this.ended) this.t = Math.max(0, this.time() - this.at - FRAY.count);
        const left = this.left_; if (left <= FRAY.last && !this.late && !this.ended && this.count <= 0) { this.late = true; A.panel.say(`Last ${FRAY.last} seconds`, null, 'numbers count double, and the ring closes', 1.8); A.sound('gust'); }
        if (left <= 0 && !this.ended && t - this.asked > 0.4) { this.asked = t; this.send({ k: 'time' }); if (!this.fighting || this.ended) return; }
        if (this.others.length) this.tellAll(); this.hearAll(dt, A.over);
        this._edge(dt); this._mend(dt);
        if (!this.ended) for (const f of this.own) {
            if (f.safeT > 0) { f.safeT -= dt; if (f.casting || f.rush || f.leads) f.safeT = 0; }
            if (!f.hero && f.c.state === 'yield' && !f.beaten) this._down(f);
            if (f.beaten && f.backT > 0 && !(f.hero && !this.in) && (f.backT -= dt) <= 0) this._return(f);
        }
        if (this.eyes && !this.eyes.alive && !this.ended) this._eye();
        if (this.cheer) this._cheer(dt);
        this.score.update(dt);
        this._flush(t);
    }
    // Nobody is let out of the ring, and at the end it closes: outside it, you burn.
    _edge(dt) {
        const A = this.a, r = this.edge = edgeAt(this.count > 0 ? FRAY.secs : this.left_, FRAY.last, this.own_.ring); this.wall.show(this.ended ? Infinity : r); this.wall.update(dt); A.leash = Math.min(A.room.leash, r - 3);
        // Thrown, leapt or flown out past the gates: the light holds.
        for (const f of this.own) { const b = f.body, d = Math.hypot(b.position.x, b.position.z); if (d < GROUND.most || (f.hero && !this.in)) continue; const x = b.position.x / d, z = b.position.z / d, v = b.velocity.x * x + b.velocity.z * z; b.position.x = x * GROUND.most; b.position.z = z * GROUND.most; if (v > 0) { b.velocity.x -= v * x; b.velocity.z -= v * z; } }
        if (this.ended || this.count > 0 || (this.tick = (this.tick || 0) + dt) < 0.4) return;
        const k = (this.own_.ring?.harm || EDGE.harm) * this.tick; this.tick = 0;
        for (const f of this.own) {
            const p = f.body.position; if (!f.alive || f.safeT > 0 || (f.hero && !this.in) || Math.hypot(p.x, p.z) < r) continue;
            if (f.hero) { A.g.vitals.hurt(k / ROUND.toll, 'fire'); A.panel.hint('Back inside the light.'); } else { f.c.hp -= k / 100 * f.c.maxHp; f.c.flash = 0.12; if (f.c.hp <= 0) { f.c.hp = 0; f.c._to('yield'); } }
            const at = f.at(new THREE.Vector3()); for (let i = 0; i < 4; i++) A.moves.puff('fire', { x: at.x + (Math.random() - 0.5) * 0.6, y: at.y - 0.6, z: at.z + (Math.random() - 0.5) * 0.6 }, { x: 0, y: 2.4, z: 0 }, 0.8);
        }
    }
    // The spring: whoever stands in it mends.
    _mend(dt) {
        const A = this.a, s = this.ended || this.count > 0 ? null : springAt(this.S.n, this.t, FRAY.secs - FRAY.last); this.spring.show(s); this.spring.update(dt);
        if (!s) return;
        if (s.i !== this.sprung) { this.sprung = s.i; this.score.tell('A spring is open: stand in it to mend'); A.sound('splash'); }
        for (const f of this.own) { const p = f.body.position; if (!f.alive || (f.hero && !this.in) || Math.hypot(p.x - s.x, p.z - s.z) > SPRING.wide) continue; if (f.hero) A.g.vitals.heal(SPRING.heals * dt); else f.heal(f.c.maxHp * SPRING.heals / 100 * dt); }
    }
    // Somebody is late, or gone quiet: ask the referee, who knows how long it has been.
    _claim(t) {
        const S = this.S; if (!this.link || !S || t - (this.claimed || 0) < PACE.claim) return;
        const late = S.phase === 'over' && t - this.at > FRAY.ready + 0.5, quiet = this.fighting && !this.ended && this.rivals.some(f => t - f.heard > FRAY.silent + 2);
        if (late || quiet) { this.claimed = t; this.send({ k: 'claim' }); }
    }
    dispose() { clearTimeout(this.T); super.dispose(); this.spring.dispose(); this.score.dispose(); }
}

/** A seat's colour, and the lettering that reads on it. */
export const colourOf = i => WHO[i % WHO.length];

/** Light that comes up out of the floor: a round of it on the ground, and a thin column you can see from across the ring. */
class Spring {
    constructor(scene) {
        this.u = { uT: { value: 0 }, uK: { value: 0 } }; this.at = null;
        const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), d = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), make = fragmentShader => new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vQ; varying vec3 vW; void main() { vQ = vec2(atan(position.x, position.z), uv.y); vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader });
        this.column = new THREE.Mesh(g, make('varying vec2 vQ; uniform float uT, uK; void main() { float y = vQ.y, s = sin(vQ.x * 9.0 + uT * 1.1) * sin(vQ.x * 4.0 - uT * 0.7), r = smoothstep(0.0, 0.5, fract(y * 3.0 - uT * 0.55 + s * 0.08)) * smoothstep(1.0, 0.5, fract(y * 3.0 - uT * 0.55 + s * 0.08)); gl_FragColor = vec4(vec3(0.42, 1.0, 0.66) * (0.16 + 0.22 * r + 0.12 * s) * pow(1.0 - y, 1.6) * uK, 1.0); }'));
        this.pool = new THREE.Mesh(d, make('varying vec3 vW; uniform float uT, uK; void main() { float r = length(vW.xz), w = sin(r * 15.0 - uT * 3.2) * 0.5 + 0.5; gl_FragColor = vec4(mix(vec3(0.3, 0.95, 0.6), vec3(0.9, 1.0, 0.85), smoothstep(0.9, 1.0, r)) * (0.16 + 0.24 * w * r + 0.8 * smoothstep(0.93, 0.98, r)) * smoothstep(1.0, 0.985, r) * uK, 1.0); }'));
        this.scene = scene; for (const m of [this.column, this.pool]) { m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); } this.column.name = 'Spring';
        Renderer.warm([this.column.material, this.pool.material]);
    }
    /** `s`: data/battle.js springAt, or null. */
    show(s) { this.at = s; }
    update(dt) {
        const s = this.at; this.u.uT.value += dt; this.u.uK.value += ((s ? 1 : 0) - this.u.uK.value) * (1 - Math.exp(-4 * dt)); const on = this.u.uK.value > 0.02;
        if (s) { const y = Ground.height(s.x, s.z); this.column.position.set(s.x, y, s.z); this.column.scale.set(SPRING.wide, 13, SPRING.wide); this.pool.position.set(s.x, y + 0.06, s.z); this.pool.scale.setScalar(SPRING.wide); Lights.hold(this, { x: s.x, y: y + 1.6, z: s.z }, MINT, 16, 11); }
        this.column.visible = this.pool.visible = on;
    }
    dispose() { for (const m of [this.column, this.pool]) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
