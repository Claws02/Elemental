// ============================================================
// MASTERY — what you have done well enough to go deeper
// ============================================================
//
// Nothing you can already do is ever locked. Each deed done often enough opens
// something on top of it (data/training.js MASTERY). It is kept on this phone.
// In a duel online everything is open to both, so nobody wins by having played
// longer (Training.open). Pure: qa/unit.mjs tests it alone.
// ============================================================
import { MASTERY } from '../data/training.js';

export class Mastery {
    constructor(saved = {}) { this.n = Object.fromEntries(Object.keys(MASTERY).map(k => [k, Number.isFinite(saved?.[k]) ? Math.max(0, saved[k]) : 0])); }
    open(id) { return this.n[id] >= MASTERY[id].need; }
    /** Done, `k` more. → true if that opened it */
    did(id, k = 1) { if (!MASTERY[id]) return false; const was = this.open(id); this.n[id] = Math.min(MASTERY[id].need, this.n[id] + k); return !was && this.open(id); }
    get list() { return Object.entries(MASTERY).map(([id, q]) => ({ id, ...q, n: this.n[id], open: this.open(id) })); }
}
