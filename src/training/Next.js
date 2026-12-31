// ============================================================
// NEXT — one thing worth playing next, once a tournament or a climb is over (D-063)
// ============================================================
//
// Whoever has just finished is shown one next match, by name, with the reason for it, and one button into it:
//
//   beaten       whoever knocked you out: they are in the next one, and yours first
//   won          a cup you haven't won yet at this difficulty; then the same cup for a better medal; then the climb
//   a climb      the floor you nearly had
//
// Pure: qa/unit.mjs tests it alone. Solo is the tournament's referee (net/Cup.js) with somebody who has to be in it.
// ============================================================
import { CAST } from '../data/cup.js';
import { CUPS, MEDAL, MEDALS } from '../data/purse.js';
import { SKILL } from '../data/training.js';
import { Cup } from '../net/Cup.js';

const HARDER = { easy: 'normal', normal: 'hard' };

/** → { kind, button, title, says, rule, skill, rival } what the button starts. `P`: the Purse; `by`: who knocked you out, by name, or ''. */
export function nextUp({ rule = 'open', skill = 'normal', place = 0, by = '' }, P) {
    const cup = CUPS[rule] || CUPS.open;
    if (place !== 1) {
        if (by) return { kind: 'even', rule, skill, rival: by, button: `Take on ${by}`, title: `${by} knocked you out`, says: `They are in the next one, and you meet them first. Beat them, and you are even.` };
        return { kind: 'again', rule, skill, rival: '', button: 'Try again', title: `The ${cup.name} is still there`, says: 'A new draw, and other boosts.' };
    }
    const want = MEDALS[skill], left = Object.keys(CUPS).filter(k => P.open(k) && k !== rule && P.shelf[k] < want), fresh = left.find(k => CUPS[k].after && !P.shelf[k]) || left[0];
    if (fresh) return { kind: 'cup', rule: fresh, skill, rival: '', button: `Play the ${CUPS[fresh].name}`, title: CUPS[fresh].after && !P.shelf[fresh] ? `The ${CUPS[fresh].name} is open to you` : `The ${CUPS[fresh].name}`, says: CUPS[fresh].says };
    const up = HARDER[skill]; if (up) return { kind: 'harder', rule, skill: up, rival: '', button: `Play it on ${SKILL[up].name.toLowerCase()}`, title: `The ${cup.name}, for ${MEDAL[MEDALS[up]]}`, says: 'The same cup, against better fighters.' };
    return { kind: 'climb', rule, skill, rival: '', button: 'Start the climb', title: 'Every cup is yours, in gold', says: 'So how far up the climb can you get?' };
}

/** The tournament alone, with `rival` in it and across from you in the first duel. */
export class Solo extends Cup {
    constructor(out, rival = '', rand = Math.random) { super(out, null, rand); this.rival = CAST.findIndex(c => c.name === rival); }
    _pairs(pool) {
        const you = this.seats.findIndex(p => p?.token), r = this.rival, all = super._pairs(pool); if (this.stage !== 1 || r < 0 || you < 0) return all;
        let at = this.seats.findIndex(p => p.who === r && !p.token);
        if (at < 0) { at = this.seats.findIndex((p, i) => i !== you && !p.token); this.seats[at].who = r; }          // in somebody's place
        const mine = all.find(q => q.includes(you)), them = all.find(q => q.includes(at)); if (mine === them) return all;
        const foe = mine.find(i => i !== you); mine[mine.indexOf(foe)] = at; them[them.indexOf(at)] = foe;
        return all;
    }
}
