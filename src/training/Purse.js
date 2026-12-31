// ============================================================
// PURSE — your coins, what you have bought, the cups you have won and who you have beaten (D-057)
// ============================================================
//
// Kept on this device with the rest of the arena (Training.js `keep`). Every number and price is in data/purse.js.
// ============================================================
import { FIGHTER, USUAL } from '../data/looks.js';
import { BOOSTS } from '../data/boosts.js';
import { CUPS, MEDALS, PRIZES, WARES } from '../data/purse.js';
import { opened, shut } from './Boosts.js';

const KEYS = Object.keys(FIGHTER), whole = v => Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0;
/** Of a look, what has to be bought or won. */
export const wares = look => (look || []).map((n, i) => `${KEYS[i]}.${n}`).filter(k => k in WARES || k in PRIZES);

export class Purse {
    /** `was`: what `save()` gave, or anything at all; `keep()`: put it away. */
    constructor(was, keep = () => {}) {
        const w = was && typeof was === 'object' ? was : {}; this.put = keep;
        this.coins = whole(w.coins); this.had = new Set((Array.isArray(w.had) ? w.had : []).filter(k => k in WARES || k in PRIZES));
        this.boosts = new Set((Array.isArray(w.boosts) ? w.boosts : []).filter(k => BOOSTS[k]?.cost));          // those you have opened (data/boosts.js)
        this.even = typeof w.even === 'string' ? w.even.slice(0, 20) : '';                                      // whoever knocked you out last, till you beat them
        this.shelf = Object.fromEntries(Object.keys(CUPS).map(k => [k, Math.min(3, whole(w.shelf?.[k]))]));
        this.foes = Object.fromEntries(Object.entries(w.foes && typeof w.foes === 'object' ? w.foes : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, [whole(v[0]), whole(v[1])]]));
    }
    save() { return { coins: this.coins, had: [...this.had], boosts: [...this.boosts], even: this.even, shelf: this.shelf, foes: this.foes }; }

    // ---- boosts (D-062) ----
    /** What can turn up for you between fights. */
    get deck() { return opened(this.boosts); }
    /** Those still to be opened, cheapest first. */
    get shut() { return shut(this.boosts); }
    /** Open one: from now on it can turn up. → done */
    openBoost(k) { const c = BOOSTS[k]?.cost; if (!c || this.boosts.has(k) || c > this.coins) return false; this.coins -= c; this.boosts.add(k); this.put(); return true; }
    /** `name` knocked you out. */
    owe(name) { this.even = name || ''; this.put(); }

    has(k) { return this.had.has(k) || !(k in WARES || k in PRIZES); }
    /** What is missing for that look: { coins, prizes: [cup, …], names } */
    lacks(look) { const no = wares(look).filter(k => !this.has(k)); return { keys: no, coins: no.reduce((s, k) => s + (WARES[k] || 0), 0), prizes: no.filter(k => k in PRIZES).map(k => PRIZES[k]) }; }
    buy(look) { const L = this.lacks(look); if (!L.keys.length || L.prizes.length || L.coins > this.coins) return false; this.coins -= L.coins; L.keys.forEach(k => this.had.add(k)); this.put(); return true; }
    /** A look with only what is yours in it. */
    mine(look) { return look && look.map((n, i) => this.has(`${KEYS[i]}.${n}`) ? n : USUAL[i]); }
    /** The next thing within reach: the cheapest you haven't. */
    get next() { return Object.keys(WARES).filter(k => !this.has(k)).sort((a, b) => WARES[a] - WARES[b])[0] || null; }

    pay(n) { this.coins += n; this.put(); }
    /** One more against somebody. → true: the first time you beat them. (Whoever it was that knocked you out last: `even` says so before, and is empty after.) */
    met(name, won) { const f = this.foes[name] ||= [0, 0]; f[won ? 0 : 1]++; if (won && name === this.even) this.even = ''; this.put(); return won && f[0] === 1; }
    get beaten() { return Object.values(this.foes).filter(f => f[0]).length; }
    /** A cup won. → what came with it: { medal: better than before, prize: 'key.n' } */
    won(cup, skill) {
        const m = MEDALS[skill] || 1, medal = m > this.shelf[cup]; if (medal) this.shelf[cup] = m;
        const prize = Object.keys(PRIZES).find(k => PRIZES[k] === cup && !this.had.has(k)) || null; if (prize) this.had.add(prize);
        this.put(); return { medal, prize };
    }
    get cups() { return Object.values(this.shelf).filter(Boolean).length; }
    open(cup) { return this.cups >= (CUPS[cup].after || 0); }
}
