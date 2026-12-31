// ============================================================
// RECORD — what you have won, and lately: the tournament's own page of you (D-059)
// ============================================================
//
// Counted where a fight ends (Tourney.js, Versus.js) and shown in three places: a line on the title (main.js), a button on
// the tournament's first screen, and the page behind it (Board.js). Kept on this device with the rest of the arena.
// How many tournaments, and how far up the climb, are in `cups`, as they were before there was a page; who you have beaten
// is in the purse (Purse.js). Here is what neither knew.
// ============================================================
import { CUPS } from '../data/purse.js';
import { named } from '../net/Cup.js';

const whole = v => Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0, pair = v => [whole(v?.[0]), whole(v?.[1])], LAST = 12, FRIENDS = 24;
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export class Record {
    /** `was`: what `save()` gave, or anything at all; `cups`: { played, won, … }; `keep()`: put it away. */
    constructor(was, cups, keep = () => {}) {
        const w = was && typeof was === 'object' ? was : {}; this.put = keep; this.cups = cups;
        this.finals = Math.max(whole(w.finals), cups.won); this.cupRun = whole(w.cupRun); this.run = whole(w.run); this.streak = Math.max(whole(w.streak), this.run); this.online = pair(w.online);
        this.by = Object.fromEntries(Object.keys(CUPS).map(k => [k, whole(w.by?.[k])]));
        this.friends = Object.fromEntries(Object.entries(w.friends && typeof w.friends === 'object' ? w.friends : {}).filter(([k, v]) => named(k) === k && k && Array.isArray(v)).slice(0, FRIENDS).map(([k, v]) => [k, pair(v)]));
        this.last = (Array.isArray(w.last) ? w.last : []).filter(q => q && typeof q === 'object' && /^\d{4}-\d\d-\d\d$/.test(q.day) && (q.floor > 0 || (CUPS[q.cup] && q.place > 0 && q.place < 9))).slice(0, LAST);
    }
    save() { const { finals, run, streak, cupRun, online, by, friends, last } = this; return { finals, run, streak, cupRun, online, by, friends, last }; }

    /** A fight over: a duel, a floor, a final. `friend`: their name, if it was between the two of you. */
    fight(won, friend = '') {
        this.run = won ? this.run + 1 : 0; this.streak = Math.max(this.streak, this.run);
        const k = named(friend); if (k) { if (!Object.hasOwn(this.friends, k) && Object.keys(this.friends).length >= FRIENDS) delete this.friends[Object.keys(this.friends)[0]]; (this.friends[k] ||= [0, 0])[won ? 0 : 1]++; }
        this.put();
    }
    /** A tournament over, for you. */
    tournament({ cup, skill, place, friends = false }) { if (place < 5) this.finals++; this.cupRun = place === 1 ? this.cupRun + 1 : 0; if (place === 1) this.by[cup] = (this.by[cup] || 0) + 1; this._add({ cup, skill, place, ...(friends && { friends }) }); }
    /** A climb over. */
    climb(floor) { this._add({ floor }); }
    /** An online duel over, best of three. */
    duel(won) { this.online[won ? 0 : 1]++; this.put(); }
    _add(q) { this.last = [{ ...q, day: day() }, ...this.last].slice(0, LAST); this.put(); }
}

/** When, in a word. */
export function when(d, now = new Date()) {
    if (d === day(now)) return 'today'; if (d === day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'yesterday';
    const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
/** All of it in a line, or '' if there is nothing yet. `cups`: { played, won, climb: { best } } */
export function summary(cups) {
    const played = whole(cups?.played), won = whole(cups?.won), floor = whole(cups?.climb?.best), out = [];
    if (played) out.push(`${won} of ${played} won`); if (floor > 1) out.push(`floor ${floor}`); return out.join(' \u00b7 ');
}
