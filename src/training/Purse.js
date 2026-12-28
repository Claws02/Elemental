// ============================================================
// PURSE — your coins, what you have bought, the cups you have won and who you have beaten (D-057)
// ============================================================
//
// Kept on this device with the rest of the arena (Training.js `keep`). Every number and price is in data/purse.js.
// ============================================================
import { FIGHTER, USUAL } from '../data/looks.js';
import { CUPS, MEDALS, PRIZES, WARES } from '../data/purse.js';

const KEYS = Object.keys(FIGHTER), whole = v => Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0;
/** Of a look, what has to be bought or won. */
export const wares = look => (look || []).map((n, i) => `${KEYS[i]}.${n}`).filter(k => k in WARES || k in PRIZES);

export class Purse {
    /** `was`: what `save()` gave, or anything at all; `keep()`: put it away. */
    constructor(was, keep = () => {}) {
        const w = was && typeof was === 'object' ? was : {}; this.put = keep;
        this.coins = whole(w.coins); this.had = new Set((Array.isArray(w.had) ? w.had : []).filter(k => k in WARES || k in PRIZES));
        this.shelf = Object.fromEntries(Object.keys(CUPS).map(k => [k, Math.min(3, whole(w.shelf?.[k]))]));
        this.foes = Object.fromEntries(Object.entries(w.foes && typeof w.foes === 'object' ? w.foes : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, [whole(v[0]), whole(v[1])]]));
    }
    save() { return { coins: this.coins, had: [...this.had], shelf: this.shelf, foes: this.foes }; }

    has(k) { return this.had.has(k) || !(k in WARES || k in PRIZES); }
    /** What is missing for that look: { coins, prizes: [cup, …], names } */
    lacks(look) { const no = wares(look).filter(k => !this.has(k)); return { keys: no, coins: no.reduce((s, k) => s + (WARES[k] || 0), 0), prizes: no.filter(k => k in PRIZES).map(k => PRIZES[k]) }; }
    buy(look) { const L = this.lacks(look); if (!L.keys.length || L.prizes.length || L.coins > this.coins) return false; this.coins -= L.coins; L.keys.forEach(k => this.had.add(k)); this.put(); return true; }
    /** A look with only what is yours in it. */
    mine(look) { return look && look.map((n, i) => this.has(`${KEYS[i]}.${n}`) ? n : USUAL[i]); }
    /** The next thing within reach: the cheapest you haven't. */
    get next() { return Object.keys(WARES).filter(k => !this.has(k)).sort((a, b) => WARES[a] - WARES[b])[0] || null; }

    pay(n) { this.coins += n; this.put(); }
    /** One more against somebody. → true: the first time you beat them */
    met(name, won) { const f = this.foes[name] ||= [0, 0]; f[won ? 0 : 1]++; this.put(); return won && f[0] === 1; }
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
