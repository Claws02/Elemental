// ============================================================
// CUP — the referee of a tournament: eight enter, four reach the final, one is left (D-056)
// ============================================================
//
//   win two duels and you are in the final; lose two and you are out
//
//   stage 1   four duels
//   stage 2   winners against winners (win: straight to the final) · losers against losers (lose: out)
//   stage 3   the last chance: the four with one of each, two duels for the last two places
//   stage 4   the final: all four at once, until one is left
//
// Alone, it runs on your own phone (training/Tourney.js). With friends it runs on the server, which has this very
// file (server/src/cup.js; qa/unit.mjs checks that they are the same), and it knows nothing of either: messages in,
// messages out, like Room (server/src/room.js). Places nobody took are the computer's (data/cup.js CAST), and so is
// the place of anyone who goes away, until they come back.
//
// Each phone decides what hits its own player, so it says when they are down. A computer's fighter is run by one
// phone, the bout's `owner`, which speaks for it the same way. Two of the computer's against each other in a duel
// are not fought anywhere: how good each is decides it, with some luck. A final always is, if anybody is here to see.
//
//   from a player   { k: 'pick', els, look, name, ready } · { k: 'start', skill, rule } · { k: 'down', bout, seat, by } · { k: 'claim' }
//                   { k: 'pass', pass } the host's look for the room ·
//                   { k: 'again' } · { k: 'bye' } · { k: 'here' } · { m: [[seat, target, …], …] }
//   to a player     { k: 'cup', you, … } all of it, whenever any of it changes · { s: from, m: … } what somebody in the bout, or running it, does
// ============================================================

export const CUP = {
    seats: 8, final: 4,
    wait: 30,                   // s between fights before anyone may ask for the next to begin without whoever isn't ready
    gone: 10, silent: 10,       // s off the line, or without a word, before anyone may ask for them to be counted out
    long: 240,                  // s: a fight that has gone on this long is stuck (the ring closes long before)
    cast: '00001111112222',     // how good each of the computer's fighters is (data/cup.js CAST, in this order): 0 .. 2
    odds: 0.2,                  // how much one step better is worth, of two that are not fought
    name: 14,                   // letters
};
const ELEMENTS = ['fire', 'earth', 'water', 'air'], SKILLS = ['easy', 'normal', 'hard'], RULES = ['open', 'single', 'narrow', 'glass', 'great', 'masters'];      // (data/purse.js CUPS)

/** What somebody calls themselves, made safe to show: letters, figures, a space, a dash. */
export const named = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, CUP.name) : '';

/** A host's look for the room (the Host Pass: a name, a colour, something to wear). Only carried: each phone checks the note itself. */
export const passed = p => { if (!p || typeof p.note !== 'string' || p.note.length > 600) return null; const { name = '', theme = '', wear = '' } = p.look || {}, s = v => typeof v === 'string' ? v.slice(0, 40) : ''; return { note: p.note, look: { name: s(name), theme: s(theme), wear: s(wear) } }; };

export class Cup {
    /** `out(seat, message)` sends; `was`: what `keep()` gave; `rand`: for the tests. */
    constructor(out, was = null, rand = Math.random) {
        this.out = out; this.rand = rand;
        Object.assign(this, { phase: 'lobby', stage: 0, skill: 'normal', rule: 'open', since: 0, seats: Array(CUP.seats).fill(null), bouts: [], done: [], n: 0, pass: null }, was || {});
        this.heard = Array(CUP.seats).fill(0);
    }
    keep() { const { phase, stage, skill, rule, since, seats, bouts, done, n, pass } = this; return { phase, stage, skill, rule, since, seats, bouts, done, n, pass }; }

    // ---- who is here -----------------------------------------------------------------------------------------

    /** A person, on the line now. */
    here(s) { const p = this.seats[s]; return !!p && !!p.token && !p.gone && !p.left; }
    get people() { return this.seats.map((_, i) => i).filter(i => this.here(i)); }
    /** Whoever may begin it: the first who is here. */
    get host() { return this.people[0] ?? -1; }
    boutOf(s) { return this.bouts.find(b => b.seats.includes(s)) || null; }

    /** The seat somebody would get, or -1: none. */
    place(token) { const back = token ? this.seats.findIndex(p => p?.token === token && !p.left) : -1; return back >= 0 ? back : this.phase === 'lobby' ? this.seats.findIndex(p => !p) : -1; }
    /** Someone comes in, or back with their `token`. → their seat, or -1 */
    join(token, now, fresh) {
        const s = this.place(token); if (s < 0) return -1;
        this.seats[s] ||= { token: fresh, name: '', els: [...ELEMENTS], look: null, ready: false, gone: 0, left: false, wins: 0, losses: 0, place: 0, who: -1 };
        this.at = now; this.seats[s].gone = 0; this.heard[s] = now;
        // Back while others fight, and the computer has their place: they watch, till the next.
        if (this.phase === 'fight') { const b = this.boutOf(s), live = this.bouts.filter(b => b.live && !b.over); if (!(b && !this.seats[s].auto) && !live.some(b => b.watch.includes(s))) live[0]?.watch.push(s); this._owners(); }
        this.tell();
        return s;
    }
    leave(s, now) { const p = this.seats[s]; if (!p || p.gone || p.left) return; this.at = now; p.gone = now || 1; this._owners(); this._begun(now); this.tell(); }

    // ---- what they say -----------------------------------------------------------------------------------------

    /** → true if anything changed that has to be kept */
    message(s, q, now) {
        if (!this.awake) { this.awake = true; this.heard.fill(now); }          // (a server that slept has heard nobody: the silence starts again)
        this.heard[s] = this.at = now;
        const p = this.seats[s];
        if (!q || typeof q !== 'object' || !p) return false;
        if (Array.isArray(q.m)) { const b = this.phase === 'fight' && this.bouts.find(b => !b.over && (b.seats.includes(s) || b.owner === s)); if (b) for (const o of this._in(b)) if (o !== s) this.out(o, { s, m: q.m }); return false; }
        switch (q.k) {
            case 'pick': {
                const els = Array.isArray(q.els) ? ELEMENTS.filter(e => q.els.includes(e)) : []; if (els.length) p.els = els;
                if (Array.isArray(q.look) && q.look.length < 16 && q.look.every(Number.isInteger)) p.look = q.look; else if (q.look === null) p.look = null;
                if (this.phase === 'lobby' && q.name !== undefined) p.name = named(q.name);
                p.ready = !!q.ready;
                this._begun(now); this.tell(); return true;
            }
            case 'start': if (this.phase !== 'lobby' || s !== this.host) return false; this._start(SKILLS.includes(q.skill) ? q.skill : 'normal', now, RULES.includes(q.rule) ? q.rule : 'open'); this.tell(); return true;
            case 'pass': if (s !== this.host) return false; this.pass = passed(q.pass); this.tell(); return true;
            case 'down': return this._down(s, q, now);
            case 'claim': return this._claim(now);
            case 'again': if (this.phase !== 'over') return false; this._again(); this.tell(); return true;
            case 'bye': {
                if (this.phase === 'lobby') this.seats[s] = null; else { p.left = true; p.ready = false; const b = this.boutOf(s); if (this.phase === 'fight' && b && !b.over) this._out(b, s, -1, now); this._owners(); this._begun(now); }
                this.tell(); return true;
            }
        }
        return false;
    }
    /** All of it, to everybody: small, and nothing can be missed. */
    tell() {
        // (`age`: s since this began; no two phones' clocks agree)
        const all = { k: 'cup', age: Math.max(0, Math.round((this.at - this.since) / 100) / 10), phase: this.phase, stage: this.stage, skill: this.skill, rule: this.rule, host: this.host, ...(this.pass ? { pass: this.pass } : {}), bouts: this.bouts, done: this.done,
            seats: this.seats.map((p, i) => p && { name: p.name, els: p.els, look: p.look, ready: p.ready, here: this.here(i), bot: !p.token, auto: !!p.auto, wins: p.wins, losses: p.losses, place: p.place, who: p.who }) };
        for (const s of this.people) this.out(s, { ...all, you: s, token: this.seats[s].token });
    }

    // ---- how it goes ------------------------------------------------------------------------------------------------

    _start(skill, now, rule = 'open') {
        this.skill = skill; this.rule = rule; this.stage = 0; this.done = []; this.n = 0;
        // Who fills the empty places: some of each, and never the same one twice.
        const free = [...CUP.cast].map((g, i) => i), take = g => { const all = free.filter(i => +CUP.cast[i] === g), pick = (all.length ? all : free)[Math.floor(this.rand() * (all.length || free.length))]; free.splice(free.indexOf(pick), 1); return pick; };
        let k = 0; const wants = rule === 'masters' ? [2, 2, 2, 2, 1, 1, 1, 1] : [0, 1, 2, 1, 0, 1, 2, 1];
        for (let i = 0; i < CUP.seats; i++) {
            this.seats[i] ||= { token: '', name: '', els: [...ELEMENTS], look: null, gone: 0, left: false };
            Object.assign(this.seats[i], { ready: false, wins: 0, losses: 0, place: 0, auto: false }); this.seats[i].who = take(this.seats[i].token ? 1 : wants[k++]);
        }
        this._board(now);
    }
    _again() {
        this.phase = 'lobby'; this.stage = 0; this.bouts = []; this.done = [];
        this.seats = this.seats.map((p, i) => this.here(i) ? { ...p, ready: false, wins: 0, losses: 0, place: 0, auto: false } : null);
    }
    /** Whoever is still in it. */
    get left() { return this.seats.map((_, i) => i).filter(i => this.seats[i] && !this.seats[i].place && this.seats[i].losses < 2); }
    // The next fights are drawn, and everybody sees them; they begin when all are ready (_begun).
    _board(now) {
        this.stage++; this.phase = 'board'; this.since = now;
        for (const p of this.seats) { p.ready = false; p.auto = false; }
        const P = this.seats, at = (w, l) => this.left.filter(i => P[i].wins === w && P[i].losses === l);
        const pools = this.stage === 1 ? [this.left] : this.stage === 2 ? [at(1, 0), at(0, 1)] : this.stage === 3 ? [at(1, 1)] : null;
        this.bouts = pools ? pools.flatMap(q => this._pairs(q)).map(seats => ({ seats })) : [{ seats: this.left }];
        for (const b of this.bouts) Object.assign(b, { id: ++this.n, out: [], by: [], over: false, won: -1, owner: -1, watch: [], live: false });
        // Nobody of ours is in any of them: decided now, and on to the next.
        if (this.stage < 4 && !this.bouts.some(b => b.seats.some(i => this._person(i)))) { this._auto(); this._toss(); this._next(now); }
    }
    _person(i) { const p = this.seats[i]; return !!p.token && !p.left; }
    // Two by two: nobody meets somebody they have met, and friends are kept apart while the draw allows it. In the first duels, a person meets one of the gentler ones.
    _pairs(pool) {
        const met = (a, b) => this.done.some(d => d.seats.includes(a) && d.seats.includes(b)), grade = i => +CUP.cast[this.seats[i].who] || 0;
        let best = null, least = Infinity;
        for (let n = 0; n < 40; n++) {
            const q = pool.slice(); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
            const pairs = []; while (q.length > 1) pairs.push([q.pop(), q.pop()]);
            const cost = pairs.reduce((s, [a, b]) => { const x = this._person(a), y = this._person(b); return s + (met(a, b) ? 10 : 0) + (x && y ? 4 : 0) + (this.stage === 1 && x !== y ? grade(x ? b : a) : 0); }, 0);
            if (cost < least) { least = cost; best = pairs; }
        }
        return best;
    }
    // All who fight next are ready, or nobody of them is here.
    _begun(now, must = false) {
        if (this.phase !== 'board') return;
        const who = this.bouts.flatMap(b => b.seats), wait = this.stage === 4 && !who.some(i => this.here(i)) ? this.people : who.filter(i => this.here(i));
        if (!this.people.length || (!must && !wait.every(i => this.seats[i].ready))) return;
        this._auto();
        this.phase = 'fight'; this.since = now;
        this._toss();
        const live = this.bouts.filter(b => b.live), people = b => b.seats.filter(i => !this.seats[i].auto).length;
        for (const s of this.people) if (!live.some(b => b.seats.includes(s))) live.slice().sort((a, b) => people(b) - people(a))[0]?.watch.push(s);
        for (const s of this.people) this.heard[s] = now;
        this._owners();
        if (this.bouts.every(b => b.over)) this._next(now);
    }
    // Who is played by the computer in the fights that begin now.
    _auto() { for (const i of this.bouts.flatMap(b => b.seats)) this.seats[i].auto = !this.here(i); }
    // Two of the computer's: by how good they are, and luck.
    _toss() {
        for (const b of this.bouts) {
            b.live = b.seats.some(i => !this.seats[i].auto) || (this.stage === 4 && this.people.length > 0);
            if (b.live || b.over) continue;
            const g = i => +CUP.cast[this.seats[i].who] || 0, q = b.seats.slice();
            while (q.length > 1) { const [x, y] = [q[0], q[1]], lost = this.rand() < 0.5 + CUP.odds * (g(x) - g(y)) ? 1 : 0; b.out.push(q.splice(lost, 1)[0]); b.by.push(q[0]); }
            b.over = true; b.won = q[0];
        }
    }
    // The computer's fighters in a bout are run by the first person in it who is here, or watching it.
    _owners() { if (this.phase === 'fight') for (const b of this.bouts) if (b.live && !b.over && !(b.owner >= 0 && this.here(b.owner))) b.owner = [...b.seats.filter(i => !this.seats[i].auto), ...b.watch].find(i => this.here(i)) ?? -1; }
    /** Everybody on the line who is in a bout, or watching it. */
    _in(b) { return [...new Set([...b.seats.filter(i => !this.seats[i].auto), ...b.watch])].filter(i => this.here(i)); }

    _down(s, q, now) {
        const b = this.phase === 'fight' && this.bouts.find(b => b.id === q.bout); if (!b || b.over || !b.seats.includes(q.seat)) return false;
        if (this.seats[q.seat].auto ? b.owner !== s : q.seat !== s) return false;               // each says it of their own
        this._out(b, q.seat, b.seats.includes(q.by) && q.by !== q.seat ? q.by : -1, now); this.tell(); return true;
    }
    _out(b, seat, by, now) {
        if (b.over || b.out.includes(seat)) return;
        b.out.push(seat); b.by.push(by);
        const left = b.seats.filter(i => !b.out.includes(i)); if (left.length > 1) return;
        b.over = true; b.won = left[0];
        if (this.bouts.every(b => b.over)) this._next(now);
    }
    // Everything that was being fought is: what it comes to.
    _next(now) {
        const P = this.seats;
        for (const b of this.bouts) this.done.push({ id: b.id, stage: this.stage, seats: b.seats, won: b.won, out: b.out, by: b.by, live: b.live });
        if (this.stage === 4) { const b = this.bouts[0]; [b.won, ...b.out.slice().reverse()].forEach((i, n) => { P[i].place = n + 1; }); this.phase = 'over'; this.since = now; return; }
        for (const b of this.bouts) { P[b.won].wins++; P[b.out[0]].losses++; }
        const out = P.map((_, i) => i).filter(i => P[i].losses === 2 && !P[i].place);
        out.forEach(i => { P[i].place = this.stage === 2 ? 7 : 5; });
        this._board(now);
    }
    // Somebody asks: is it time to go on without whoever is missing?
    _claim(now) {
        if (this.phase === 'board') { if (now - this.since < CUP.wait * 1000) return false; this._begun(now, true); this.tell(); return true; }
        if (this.phase !== 'fight') return false;
        let any = false;
        for (const b of this.bouts.filter(b => b.live && !b.over)) {
            const quiet = i => { const p = this.seats[i]; return p.left || (p.gone ? now - p.gone > CUP.gone * 1000 : now - Math.max(this.heard[i], this.since) > CUP.silent * 1000); };
            for (const i of b.seats) if (!b.over && !this.seats[i].auto && !b.out.includes(i) && quiet(i)) { this._out(b, i, -1, now); any = true; }
            if (this.phase !== 'fight') break;
            // Whoever runs the computer's fighters says nothing any more: somebody else does.
            if (!b.over && b.owner >= 0 && quiet(b.owner)) { const o = this._in(b).find(i => i !== b.owner && !quiet(i)); if (o !== undefined) { b.owner = o; any = true; } }
            if (!b.over && now - this.since > CUP.long * 1000) { for (const i of b.seats.filter(i => !b.out.includes(i)).slice(1)) this._out(b, i, -1, now); any = true; }
            if (this.phase !== 'fight') break;
        }
        if (any) { this._owners(); this.tell(); }
        return any;
    }
}
