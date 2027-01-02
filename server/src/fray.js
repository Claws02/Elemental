// ============================================================
// FRAY — the referee of a battle: up to eight at once, and nobody is ever out (D-068)
// ============================================================
//
//   bring somebody down, and you score the number over their head
//
//   That number is worth(): 1, one more for each they have brought down since they last fell, one more if they won the round
//   before, and one more, for you alone, if they are who brought you down last. In the last half minute it counts double.
//   Whoever goes down is back in a few seconds. A round has a length; the next one's twist is chosen by whoever came last.
//
// Alone, it runs on your own phone (training/Battle.js). With friends it runs on the server, which has this very file
// (server/src/fray.js, where cup.js has a small letter; qa/unit.mjs checks that they are the same), and it knows nothing of either: messages in, messages
// out, like Cup (net/Cup.js). Places nobody took are the computer's. Somebody who comes while a round is on takes the
// computer's place there and then, and the computer takes the place of anyone who goes away.
//
// Each phone decides what hits its own player, so it says when they are down. The computer's fighters are shared out among
// the phones (`run`), and each phone speaks for the ones it runs the same way.
//
//   from a player   { k: 'pick', els, look, name, ready } · { k: 'start', skill, twist, fill } · { k: 'down', n, seat, by, help: [seat, …] }
//                   { k: 'twist', twist } · { k: 'time' } · { k: 'claim' } · { k: 'pass', pass } · { k: 'bye' } · { k: 'here' } · { m: [[seat, target, …], …] }
//   to a player     { k: 'fray', you, … } all of it, whenever any of it changes · { s: from, m: … } what somebody does
// ============================================================
import { CUP, named, passed } from './cup.js';

export const FRAY = {
    seats: 8,
    count: 3, secs: 180, last: 30,          // s: three, two, one · a round · the end of it, when every number counts double
    down: 3,                                // s on the ground before they are back
    most: 5,                                // no run counts for more than this
    help: 30,                               // % of a bar: whoever took that much of somebody else brought down has one for it
    ready: 25,                              // s after a round before anyone may ask for the next without whoever isn't ready
    silent: 10, away: 60,                   // s without a word before the computer plays for them · off the line before it has their place for good
    log: 8,                                 // how many of the last falls are told
};
/** The twists there are (data/battle.js TWISTS says what they do). */
export const TWISTS = ['open', 'glass', 'great', 'single', 'narrow', 'hunted'];
const ELEMENTS = ['fire', 'earth', 'water', 'air'], SKILLS = ['easy', 'normal', 'hard'], ALL = [...Array(FRAY.seats).keys()];
const WANTS = { easy: [0, 0, 1, 1, 0, 1, 2, 0], normal: [1, 0, 1, 2, 1, 0, 1, 2], hard: [2, 1, 2, 1, 2, 1, 2, 2] };

/** What `by` scores for bringing down `seat`, the number over their head. `S`: what the referee last said; `left`: s of the round still to go. */
export function worth(S, by, seat, left = Infinity) {
    const p = S.seats[seat]; if (!p) return 0;
    const n = 1 + Math.min(FRAY.most, p.run_) + (p.crown ? S.twist === 'hunted' ? 3 : 1 : 0) + (by >= 0 && S.seats[by]?.foe === seat ? 1 : 0);
    return left <= FRAY.last ? n * 2 : n;
}
/** Seats, best first: the most, then the fewest falls. Two with the same of both share a place. */
export const standing = S => ALL.filter(i => S.seats[i]).sort((a, b) => _better(S.seats[a], S.seats[b]) || a - b);
const _better = (p, q) => q.score - p.score || p.falls - q.falls;
export const placeOf = (S, i) => 1 + ALL.filter(j => S.seats[j] && _better(S.seats[j], S.seats[i]) < 0).length;

export class Fray {
    /** `out(seat, message)` sends; `was`: what `keep()` gave; `rand`: for the tests. */
    constructor(out, was = null, rand = Math.random) {
        this.out = out; this.rand = rand;
        Object.assign(this, { phase: 'lobby', n: 0, skill: 'normal', twist: 'open', fill: true, since: 0, seats: Array(FRAY.seats).fill(null), met: [], log: [], logs: 0, offer: [], picker: -1, next: 'open', pass: null }, was || {});
        this.heard = Array(FRAY.seats).fill(0);
    }
    keep() { const { phase, n, skill, twist, fill, since, seats, met, log, logs, offer, picker, next, pass } = this; return { phase, n, skill, twist, fill, since, seats, met, log, logs, offer, picker, next, pass }; }

    // ---- who is here -----------------------------------------------------------------------------------------

    here(s) { const p = this.seats[s]; return !!p && !!p.token && !p.gone; }
    get people() { return ALL.filter(i => this.here(i)); }
    get host() { return this.people[0] ?? -1; }
    /** s of this round still to go. */
    left(now) { return FRAY.count + FRAY.secs - (now - this.since) / 1000; }

    /** The seat somebody would get, or -1: none. A free one, or the computer's: whichever of them has done least. */
    place(token) {
        const back = token ? this.seats.findIndex(p => p?.token === token) : -1; if (back >= 0) return back;
        const free = this.seats.findIndex(p => !p); if (free >= 0) return free;
        return ALL.filter(i => !this.seats[i].token).sort((a, b) => this.seats[a].score - this.seats[b].score)[0] ?? -1;
    }
    /** Someone comes in, or back with their `token`. → their seat, or -1 */
    join(token, now, fresh) {
        const s = this.place(token); if (s < 0) return -1;
        this.at = now; this._tick(now);
        if (!this.seats[s]?.token) { this.seats[s] = { ..._blank(), token: fresh, auto: this.phase === 'fight', by: -1 }; this._forget(s); }
        this.seats[s].gone = 0; this.heard[s] = now;
        this._runs(); this.tell();
        return s;
    }
    leave(s, now) { const p = this.seats[s]; if (!p?.token || p.gone) return; this.at = now; p.gone = now || 1; if (this.phase === 'fight') p.auto = true; this._runs(); this._tick(now); this._begun(now); this.tell(); }
    // Nobody has a score to settle with whoever sits there from now on.
    _forget(s) { for (const p of this.seats) if (p?.foe === s) p.foe = -1; for (let i = 0; i < FRAY.seats; i++) if (this.met[i]) this.met[i][s] = this.met[s][i] = 0; }

    // ---- what they say -----------------------------------------------------------------------------------------

    /** → true if anything changed that has to be kept */
    message(s, q, now) {
        if (!this.awake) { this.awake = true; this.heard.fill(now); }          // (a server that slept has heard nobody: the silence starts again)
        this.heard[s] = this.at = now;
        const p = this.seats[s]; if (!q || typeof q !== 'object' || !p) return false;
        // Time is up, whoever notices it first. And somebody we had given up on speaks again: their place is theirs.
        let some = this._tick(now); const so = () => { if (some) this.tell(); return some; };
        if (Array.isArray(q.m)) {
            if (this.phase === 'fight') { if (p.auto && p.seen) { p.auto = false; this._runs(); some = true; } for (const o of this.people) if (o !== s) this.out(o, { s, m: q.m }); }
            return so();
        }
        switch (q.k) {
            case 'pick': {
                const first = !p.seen, els = Array.isArray(q.els) ? ELEMENTS.filter(e => q.els.includes(e)) : [];
                // (not in the middle of a round, but for somebody who has just come: everybody has to see the same fighter)
                if (first || this.phase !== 'fight') {
                    if (els.length) p.els = els;
                    if (Array.isArray(q.look) && q.look.length < 16 && q.look.every(Number.isInteger)) p.look = q.look; else if (q.look === null) p.look = null;
                    if (q.name !== undefined) p.name = named(q.name);
                }
                p.seen = true; p.ready = !!q.ready; if (this.phase === 'fight' && p.auto) { p.auto = false; p.until = 0; this._runs(); }
                this._begun(now); this.tell(); return true;
            }
            case 'start': if (this.phase !== 'lobby' || s !== this.host) return so(); this.skill = SKILLS.includes(q.skill) ? q.skill : 'normal'; this.next = TWISTS.includes(q.twist) ? q.twist : 'open'; this.fill = q.fill !== false; this._start(now); this.tell(); return true;
            case 'twist': if (this.phase !== 'over' || s !== this.picker || !this.offer.includes(q.twist)) return so(); this.next = q.twist; this.tell(); return true;
            case 'down': if (!this._down(s, q, now)) return so(); this.tell(); return true;
            case 'pass': if (s !== this.host) return so(); this.pass = passed(q.pass); this.tell(); return true;
            case 'time': return so();
            case 'claim': some = this._claim(now) || some; return so();
            case 'bye': this._gone(s, now); this.tell(); return true;
        }
        if (this.phase === 'fight' && p.auto && p.seen && q.k === 'here') { p.auto = false; this._runs(); some = true; }
        return so();
    }
    /** All of it, to everybody: small, and nothing can be missed. */
    tell() {
        // (`age`: s since this began; no two phones' clocks agree)
        const age = Math.max(0, Math.round((this.at - this.since) / 100) / 10);
        const all = { k: 'fray', age, phase: this.phase, n: this.n, skill: this.skill, twist: this.twist, next: this.next, offer: this.offer, picker: this.picker, host: this.host, met: this.met, log: this.log, ...(this.pass ? { pass: this.pass } : {}),
            seats: this.seats.map((p, i) => p && { name: p.name, els: p.els, look: p.look, ready: p.ready, here: this.here(i), bot: !p.token, auto: !!p.auto || !p.token, by: p.by, who: p.who, score: p.score, falls: p.falls, run_: p.run_, best: p.best, foe: p.foe, crown: p.crown, won: p.won, down: this.phase === 'fight' ? Math.max(0, Math.round((p.until - this.at) / 100) / 10) : 0 }) };
        for (const s of this.people) this.out(s, { ...all, you: s, token: this.seats[s].token });
    }

    // ---- how it goes ------------------------------------------------------------------------------------------------

    // A round begins: empty places filled, everything counted from nothing, but who won the last one and who owes whom.
    _start(now) {
        this.n++; this.phase = 'fight'; this.since = now; this.twist = this.next; this.log = []; this.offer = []; this.picker = -1;
        for (const i of ALL) { const p = this.seats[i]; if (p?.token && p.gone && now - p.gone > FRAY.away * 1000) { this.seats[i] = null; this._forget(i); } }
        const free = [...CUP.cast].map((g, i) => i).filter(i => !this.seats.some(p => p && !p.token && p.who === i));
        const take = g => { const all = free.filter(i => +CUP.cast[i] === g), from = all.length ? all : free, pick = from[Math.floor(this.rand() * from.length)]; free.splice(free.indexOf(pick), 1); return pick; };
        const fill = this.fill || this.people.length < 2;
        for (const i of ALL) { if (!this.seats[i] && fill) this.seats[i] = { ..._blank(), who: take(WANTS[this.skill][i]) }; else if (this.seats[i] && !this.seats[i].token && !fill) { this.seats[i] = null; this._forget(i); } }
        this.met = ALL.map(() => Array(FRAY.seats).fill(0));
        for (const [i, p] of this.seats.entries()) if (p) Object.assign(p, { ready: false, score: 0, falls: 0, run_: 0, best: 0, until: 0, by: -1, auto: !p.token || !!p.gone });
        for (const s of this.people) this.heard[s] = now;
        this._runs();
    }
    // The computer's fighters, shared out among whoever is here: each to whoever runs the fewest. Whoever runs one already goes on.
    _runs() {
        if (this.phase !== 'fight') return;
        const can = this.people.filter(s => this.seats[s].seen), all = can.length ? can : this.people, load = Object.fromEntries(all.map(s => [s, 0]));
        for (const i of ALL) { const p = this.seats[i]; if (!p) continue; if (p.token && !p.auto) p.by = i; else if (p.by !== i && p.by in load) load[p.by]++; else p.by = -1; }
        for (const i of ALL) { const p = this.seats[i]; if (!p || (p.token && !p.auto) || p.by >= 0 || !all.length) continue; const s = all.slice().sort((a, b) => load[a] - load[b] || a - b)[0]; p.by = s; load[s]++; }
    }
    _down(s, q, now) {
        const p = this.seats[q.seat]; if (this.phase !== 'fight' || q.n !== this.n || !p || p.by !== s || now < p.until) return false;
        if (now - this.since < FRAY.count * 1000) return false;
        const by = q.by !== q.seat && this.seats[q.by] ? q.by : -1, left = this.left(now), twice = left <= FRAY.last ? 2 : 1, pts = by >= 0 ? worth(this, by, q.seat, left) : 0, even = by >= 0 && this.seats[by].foe === q.seat;
        const help = Array.isArray(q.help) ? [...new Set(q.help)].filter(i => i !== by && i !== q.seat && this.seats[i]).slice(0, 3) : [];
        p.falls++; p.until = now + (FRAY.down - 0.5) * 1000; const ended = p.run_; p.run_ = 0;
        if (by >= 0) { const b = this.seats[by]; b.score += pts; b.run_++; b.best = Math.max(b.best, b.run_); this.met[by][q.seat]++; if (even) b.foe = -1; p.foe = by; }
        for (const i of help) this.seats[i].score += twice;
        this.log = [...this.log, { i: ++this.logs, seat: q.seat, by, pts, even, help, ended }].slice(-FRAY.log);
        return true;
    }
    // Is the round over? → true if that has just been noticed
    _tick(now) {
        if (this.phase !== 'fight' || this.left(now) > 0.3) return false;
        this.phase = 'over'; this.since = now;
        const order = standing(this), won = order.filter(i => placeOf(this, i) === 1);
        for (const i of order) { const p = this.seats[i]; p.crown = won.includes(i); if (p.crown) p.won++; p.ready = false; p.until = 0; }
        // Whoever came last, of those who are here, says what is different in the next one.
        this.picker = order.filter(i => this.here(i)).at(-1) ?? -1;
        const rest = TWISTS.filter(t => t !== this.twist), three = []; while (three.length < 3) three.push(rest.splice(Math.floor(this.rand() * rest.length), 1)[0]);
        this.offer = three; this.next = three[0];
        return true;
    }
    // Everybody who is here is ready: the next one.
    _begun(now, must = false) { const all = this.people; if (this.phase !== 'over' || !all.length || (!must && !all.every(s => this.seats[s].ready))) return false; this._start(now); return true; }
    // Somebody asks: is it time to go on without whoever is missing?
    _claim(now) {
        if (this.phase === 'over') return now - this.since >= FRAY.ready * 1000 && this._begun(now, true);
        if (this.phase !== 'fight') return false;
        let any = false;
        for (const s of this.people) { const p = this.seats[s]; if (!p.auto && now - Math.max(this.heard[s], this.since) > FRAY.silent * 1000) { p.auto = true; any = true; for (const q of this.seats) if (q && q.by === s) q.by = -1; } }
        if (any) this._runs();
        return any;
    }
    // Gone for good: in a round the computer goes on from where they were, by another name.
    _gone(s, now) {
        if (this.phase === 'fight') { const p = this.seats[s], used = this.seats.map(q => q && !q.token ? q.who : -1), free = [...CUP.cast].map((g, i) => i).filter(i => !used.includes(i)); Object.assign(p, { token: '', name: '', look: null, els: [...ELEMENTS], auto: true, seen: false, who: free[Math.floor(this.rand() * free.length)], by: -1 }); this._forget(s); this._runs(); }
        else { this.seats[s] = null; this._forget(s); if (this.picker === s) this.picker = standing(this).filter(i => this.here(i)).at(-1) ?? -1; }
        this._begun(now);
    }
}
const _blank = () => ({ token: '', name: '', els: [...ELEMENTS], look: null, ready: false, gone: 0, seen: false, auto: true, by: -1, who: -1, score: 0, falls: 0, run_: 0, best: 0, foe: -1, crown: false, won: 0, until: 0 });
