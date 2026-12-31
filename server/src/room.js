// ============================================================
// ROOM — two players, one duel: the referee
// ============================================================
//
// Knows nothing of sockets or of Cloudflare: worker.js and node.mjs feed it
// messages and send what it answers. It keeps the picks hidden until both are
// ready, says when a round begins, keeps the score, and passes everything
// else ({ x: … }) straight to the other player without reading it.
//
// Each phone decides what hits its own player, so a player reports their own
// defeat. That is fair between friends; it does not stop a cheater.
//
//   from a player   { k: 'pick', els, ready } · { k: 'down', round } · { k: 'time', round, hp } · { k: 'claim' } · { k: 'again' } · { k: 'pass', pass } · { k: 'bye' } · { x: … }
//   to a player     { k: 'seat', … } · { k: 'other', here } · { k: 'ready', seat, ready } · { k: 'round', … } · { k: 'score', … } · { k: 'pick' } · { k: 'pass', pass } · { x: … }
// ============================================================
import { passed } from './cup.js';
import { RULES } from './rules.js';

const ELEMENTS = ['fire', 'earth', 'water', 'air'];
const other = s => 1 - s;

export class Room {
    /** `was`: what `keep()` gave, to go on from. `out(seat, message)` sends. */
    constructor(out, was = null) {
        this.out = out;
        Object.assign(this, { phase: 'lobby', round: 0, score: [0, 0], since: 0, seats: [null, null], pass: null }, was || {});
        // When each was last heard, in ms. Not kept: after a sleep, the silence starts again.
        this.heard = [0, 0];
    }
    keep() { const { phase, round, score, since, seats, pass } = this; return { phase, round, score, since, seats, pass }; }
    both(m) { this.out(0, m); this.out(1, m); }

    /** The seat somebody would get, or -1: full. */
    place(token) { const back = token ? this.seats.findIndex(q => q?.token === token) : -1; return back >= 0 ? back : this.seats.findIndex(q => !q); }
    /** Someone comes in, or comes back with their `token`. → their seat, or -1: full. */
    join(token, now, fresh) {
        let s = token ? this.seats.findIndex(q => q?.token === token) : -1;
        if (s < 0) { s = this.seats.findIndex(q => !q); if (s < 0) return -1; this.seats[s] = { token: fresh, els: null, ready: false }; }
        const me = this.seats[s];
        me.gone = 0; this.heard[s] = now;
        const o = this.seats[other(s)];
        this.out(s, { k: 'seat', v: RULES.v, seat: s, token: me.token, other: !!o && !o.gone, phase: this.phase, round: this.round, score: this.score, els: this.phase === 'fight' ? this.seats.map(q => q.els) : null });
        if (this.pass) this.out(s, { k: 'pass', pass: this.pass });
        this.out(other(s), { k: 'other', here: true });
        if (this.phase === 'lobby' && o) this._pick(now);
        else if (this.phase === 'pick' && o?.ready) this.out(s, { k: 'ready', seat: other(s), ready: true });
        return s;
    }
    leave(s, now) { const me = this.seats[s]; if (!me || me.gone) return; me.gone = now; this.out(other(s), { k: 'other', here: false }); }

    /** → true if anything changed that has to be kept */
    message(s, m, now) {
        this.heard[s] = now;
        if (!m || typeof m !== 'object' || !this.seats[s]) return false;
        if ('x' in m) { if (this.phase === 'fight') this.out(other(s), { x: m.x }); return false; }
        const me = this.seats[s];
        switch (m.k) {
            case 'pick': {
                if (this.phase !== 'pick' || !Array.isArray(m.els)) return false;
                const els = ELEMENTS.filter(e => m.els.includes(e));
                if (!els.length) return false;
                me.els = els; me.ready = !!m.ready;
                this.out(other(s), { k: 'ready', seat: s, ready: me.ready });
                if (this.seats.every(q => q?.ready && !q.gone)) this._round(now);
                return true;
            }
            case 'down': if (this.phase !== 'fight' || m.round !== this.round) return false; this._won(other(s), 'beaten', now); return true;
            case 'time': {
                if (this.phase !== 'fight' || m.round !== this.round || now - this.since < (RULES.round - 5) * 1000) return false;
                me.hp = Math.max(0, Math.min(100, Number(m.hp) || 0));
                const o = this.seats[other(s)];
                if (o.hp == null) return true;
                this._won(me.hp === o.hp ? null : me.hp > o.hp ? s : other(s), 'time', now);
                return true;
            }
            case 'claim': return this._claim(s, now);
            case 'pass': if (s !== 0) return false; this.pass = passed(m.pass); this.both({ k: 'pass', pass: this.pass }); return true;      // whoever made the room
            case 'again': if (this.phase !== 'over') return false; this.score = [0, 0]; this.round = 0; this._pick(now); return true;
            case 'bye': { if (this.phase !== 'over' && this.phase !== 'lobby') this._over(other(s), 'left'); this.seats[s] = null; this.out(other(s), { k: 'other', here: false, left: true }); return true; }
        }
        return false;
    }

    // The other one has stopped answering, or never chooses.
    _claim(s, now) {
        const o = this.seats[other(s)];
        if (!o || !['pick', 'fight'].includes(this.phase)) return false;
        if (o.gone) { if (now - o.gone < RULES.gone * 1000) return false; this._over(s, 'gone'); return true; }
        if (this.phase === 'pick') { if (o.ready || !this.seats[s].ready || now - this.since < RULES.pick * 1000) return false; this._over(s, 'late'); return true; }
        if (now - Math.max(this.heard[other(s)], this.since) < RULES.silent * 1000) return false;
        this._won(s, 'silent', now);
        return true;
    }
    _pick(now) { this.phase = 'pick'; this.since = now; for (const q of this.seats) if (q) q.ready = false; this.both({ k: 'pick', round: this.round + 1, score: this.score }); }
    _round(now) {
        this.phase = 'fight'; this.round++; this.since = now;
        for (const q of this.seats) q.hp = null;
        this.both({ k: 'round', round: this.round, els: this.seats.map(q => q.els), score: this.score });
    }
    _won(s, why, now) {
        if (s !== null) this.score[s]++;
        const over = s !== null && this.score[s] >= RULES.wins;
        this.both({ k: 'score', won: s, why, score: this.score, over });
        if (over) this.phase = 'over'; else { this.phase = 'pick'; this.since = now; for (const q of this.seats) if (q) q.ready = false; }
    }
    _over(s, why) { this.phase = 'over'; this.score[s] = RULES.wins; this.both({ k: 'score', won: s, why, score: this.score, over: true }); }
}

/** One player's allowance: → false when they have sent too much, too fast. */
export class Meter {
    constructor({ perSec, burst }) { this.rate = perSec; this.most = this.left = burst; this.at = 0; }
    take(now) { this.left = Math.min(this.most, this.left + (now - (this.at || now)) / 1000 * this.rate); this.at = now; return --this.left >= 0; }
}
