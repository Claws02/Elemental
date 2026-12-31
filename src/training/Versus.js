// ============================================================
// VERSUS — a duel with somebody on another phone, best of three
// ============================================================
//
// Both phones run the whole fight, and tell each other what theirs does: Wire.js has all of that, and the rule that
// keeps it honest. Here is what is a duel's own: the room, the picks, the rounds and the score.
//
//   to the referee (server/src/room.js)   pick · down · time · claim · again · bye
//   to the other phone, { x: [kind, …] }  Wire.js
//
// Lobby.js is what is on screen round about it; net/Link.js the line.
// ============================================================
import * as Biz from '../ui/Biz.js';
import { DUEL } from '../data/net.js';
import { Link } from '../net/Link.js';
import { Lobby } from './Lobby.js';
import { elementsOf, mixOf } from './Motions.js';
import { FROM, Rival, Wire, now } from './Wire.js';

export const ONLINE = { name: 'Online', online: true };
export class Versus extends Wire {
    constructor(arena) {
        super(arena);
        this.link = null; this.seat = 0; this.score = [0, 0]; this.els = null; this.other = false;
        this.lobby = new Lobby(this);
        this.watch(arena.hero);
    }
    get game() { return this.fighting ? ONLINE : null; }
    /** In a room: between rounds too. */
    get met_() { return !!this.link; }
    /** There is somebody at the other end: no pausing. */
    get shared() { return this.fighting; }
    _seat(f) { return f.hero ? this.seat : 1 - this.seat; }
    _say(f, to, x) { this.link?.send({ x }); }

    // ---- the room -------------------------------------------------------------------------------------------

    open() { this.lobby.show(this.link ? this.view : 'home'); }
    join(code) {
        this.link?.close();
        this.other = false; this.score = [0, 0]; this.pass = null;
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
            case 'pass': this.pass = m.pass; this.lobby.draw(); break;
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
        this.phase = 'fight'; this.fighting = true; this.toldDown = this.toldTime = false; this.t0 = now(); this.heard = now(); this.goneAt = this.other ? 0 : now(); this.asked = 0;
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
        A.fighters.push(this.rival); this.fresh();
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
        if (m.over) Biz.mark('finish');
        if (m.over) A.record.duel(this.score[this.seat] > this.score[1 - this.seat]);
        if (this.fighting) {
            A.letGo(); A.over ||= { won, t: 0 };
            if (m.won !== null && m.why === 'beaten') A._last(won ? this.rival : A.hero);
            if (m.won !== null) { if (won) { if (m.why === 'beaten') this.rival?.c._to('yield'); } else A.hero.out = true; }
            A.panel.say(m.won === null ? 'A draw' : won ? 'You win the round' : 'They win the round', null, `${this.score[this.seat]} : ${this.score[1 - this.seat]}`, DUEL.after);
            clearTimeout(this.T); this.T = setTimeout(() => { this.fighting = false; if (this.link) this.lobby.show(this.phase); }, DUEL.after * 1000);
        } else this.lobby.show(this.phase);
    }

    /** Our look; bare, if we have made none: they see a Wielder of our element's order. */
    dressed() { this.say(this.me, null, 'v', ...(this.a.look || [])); }
    _worn(f, a) { if (a?.join() !== this.worn?.join()) { this.worn = a; f.dress(a); } }

    // ---- every frame ------------------------------------------------------------------------------------------------

    update(dt) {
        const t = now(), A = this.a;
        if (!this.fighting) {
            // They are ready, and we are still at it: how long there is.
            const left = this.phase === 'pick' && this.theirs && !this.ready ? Math.ceil(this._left(t, this.busy)) : 99, say = left <= DUEL.warn ? Math.max(0, left) : null;
            if (say !== this.warned) { this.warned = say; this.lobby.line(say === null ? null : `They are ready. ${say} s left to choose.`, true); }
            this._claim(t); return;
        }
        const over = A.over;
        if (this.count > 0) {
            const was = Math.ceil(this.count);
            this.count -= dt;
            if (was !== this.said) { this.said = was; A.panel.say(String(was), null, `Round ${this.round} · ${this.score[this.seat]} : ${this.score[1 - this.seat]}`); A.sound('menu'); }
            if (this.count <= 0) { A.panel.say('Fight!'); A.sound('chime'); this.t0 = t; }
        }
        this.tellAll(); this.hearAll(dt, over);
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
