// ============================================================
// CLIMB — the referee of the climb: win and go on, lose and it is over (D-058)
// ============================================================
//
// It speaks to Tourney.js just as the tournament's does (net/Cup.js), so a floor is one more fight there. It says
// { k: 'cup', climb: { floor, hp, … }, … } whenever anything changes, and hears:
//
//   { k: 'pick', els, look, ready }           what you fight with; ready: the floor begins
//   { k: 'down', bout, seat, by, left }       somebody is down; `left`: what you have of your bar
//   { k: 'next' }                             the last fight has been seen to its end: the next floor
//
//   phase   board → fight → won → board … → over
//
// `keep()` is all of it: a climb left, or a page closed, goes on from the floor it was on, with what you had as it began.
// ============================================================
import { CLIMB, floorAt } from '../data/climb.js';
import { CAST } from '../data/cup.js';
import { CUP } from '../net/Cup.js';

const ELEMENTS = ['fire', 'earth', 'water', 'air'];

export class Climb {
    constructor(out, was = null, rand = Math.random) {
        this.out = out; this.rand = rand;
        const w = _sound(was) ? was : {};
        Object.assign(this, { floor: w.floor || 1, hp: w.hp || 100, seen: w.seen || [], who: w.who || null, me: { els: [...ELEMENTS], look: null, ready: false }, phase: 'board', bout: null, done: [], n: 0 });
        // Won, and closed before the next was drawn.
        if (w.phase === 'won') { this.floor++; this.who = null; }
        this._draw();
    }
    keep() { return this.phase === 'over' ? null : { floor: this.floor, hp: this.hp, seen: this.seen, who: this.who, phase: this.phase }; }
    get plan() { return floorAt(this.floor); }

    // Who is on this floor: nobody met lately, and none better than it is time for.
    _draw() {
        const P = this.plan;
        if (this.who?.length !== P.foes) {
            const top = CLIMB.cast.findIndex(n => this.floor <= n), most = top < 0 ? 2 : top, least = this.floor > CLIMB.cast[1] ? 1 : 0;
            const all = CAST.map((_, i) => i).filter(i => +CUP.cast[i] <= most && +CUP.cast[i] >= least && (P.rule !== 'single' || CAST[i].mix !== 'all')), take = [];
            while (take.length < P.foes) { const free = all.filter(i => !take.includes(i)), far = free.filter(i => !this.seen.includes(i)), q = far.length ? far : free.sort((a, b) => this.seen.lastIndexOf(a) - this.seen.lastIndexOf(b)).slice(0, 2); take.push(q[Math.floor(this.rand() * q.length)]); }
            this.who = take; this.seen = [...this.seen, ...take].slice(-CLIMB.fresh);
        }
        this.phase = 'board'; this.me.ready = false;
        this.bout = { id: ++this.n, seats: [0, ...this.who.map((_, i) => i + 1)], out: [], by: [], over: false, won: -1, owner: 0, watch: [], live: true };
    }

    message(_, q) {
        const b = this.bout;
        if (q.k === 'pick') {
            this.me = { els: q.els?.length ? q.els : this.me.els, look: q.look || null, ready: !!q.ready };
            if (this.phase === 'board' && q.ready) this.phase = 'fight';
        } else if (q.k === 'down') {
            if (this.phase !== 'fight' || q.bout !== b.id || !b.seats.includes(q.seat) || b.out.includes(q.seat)) return false;
            b.out.push(q.seat); b.by.push(b.seats.includes(q.by) && q.by !== q.seat ? q.by : -1);
            const left = b.seats.filter(i => !b.out.includes(i));
            if (q.seat === 0) { b.over = true; b.won = b.by.at(-1) > 0 ? b.by.at(-1) : left[0]; this.phase = 'over'; } else if (left.length === 1) { b.over = true; b.won = 0; this.phase = 'won'; this.hp = this.floor % CLIMB.five ? Math.min(100, Math.max(1, Math.round(q.left || 0)) + CLIMB.mend) : 100; }
        } else if (q.k === 'next') { if (this.phase !== 'won') return false; this.floor++; this.who = null; this._draw(); } else return false;
        this.tell(); return true;
    }
    tell() {
        const P = this.plan, seat = o => ({ here: true, ready: false, wins: 0, losses: 0, place: 0, ...o });
        this.out(0, { k: 'cup', climb: { floor: this.floor, hp: this.hp, kind: P.kind }, age: 0, phase: this.phase, stage: 0, skill: 'normal', rule: P.rule, host: 0, you: 0, bouts: [this.bout], done: [],
            seats: [seat({ name: '', els: this.me.els, look: this.me.look, ready: this.me.ready, bot: false, auto: false, who: -1 }), ...this.who.map(w => seat({ name: '', els: ELEMENTS, look: null, bot: true, auto: true, who: w }))] });
    }
}
// What was kept, if it can be believed.
function _sound(w) { return !!w && Number.isInteger(w.floor) && w.floor > 0 && w.floor < 1e4 && w.hp > 0 && w.hp <= 100 && Array.isArray(w.seen) && w.seen.every(i => CAST[i]) && (!w.who || (Array.isArray(w.who) && w.who.every(i => CAST[i]))); }
/** A climb that was left, if there is one to go on with: its floor. */
export const left = was => _sound(was) ? was.floor + (was.phase === 'won' ? 1 : 0) : 0;
