// ============================================================
// MY SET — the screen where you put your own moves on your strokes (Sets.js, D-042)
// ============================================================
//
// Every stroke is a row and every way to stand a column, so it reads as it plays: what is in the box is what
// that swipe does. Touch a box, and what else it could be is beside it, each with what it does; touch one of
// those and it is there. The stroke's own name gives it to another of your elements.
// A choice counts at once and is kept.
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { MOTIONS, SETS, STANCES, STRING } from '../data/training.js';
import { icon } from '../ui/Icons.js';
import { elementsOf } from './Motions.js';
import { blank, changed, choices, give, homeOf, moveAt, put, says, surprise } from './Sets.js';
import { heft } from './Tempo.js';
import { colour, el, glyph, MOTION_NAME } from './Draw.js';

const HEFT = { light: 'Quick', mid: 'Medium', heavy: 'Heavy' };
/** What each column is called, with `Moving changes the move` on, and off (then it is the string: Motions.js). */
export const WAYS = { on: { still: 'Standing', toward: 'Toward them', back: 'Backing off', air: 'In the air' }, off: { [STRING.order[0]]: 'First', [STRING.order[1]]: 'Again', [STRING.order[2]]: 'And again', back: 'Then swipe down' } };

/** Which of your sets you have on, each with its elements. `then()`: another was chosen. */
export function setsRow(t, { btn, press }, then) {
    const which = el('div', 'seg');
    for (let i = 0; i < SETS.n; i++) { const b = press(btn(`Set ${i + 1}`, '', () => { t.wear(i); then(); }), t.slot === i), s = el('span', 'tr-mix'); s.innerHTML = elementsOf(t.sets[i].mix).map(k => `<i style="color:${colour(k)}">${icon(k)}</i>`).join(''); b.append(s); which.append(b); }
    return which;
}

export class MySet {
    /** `ui`: { btn, press } of Setup.js. `back()`: leave. */
    constructor(t, box, { btn, press, back }) { Object.assign(this, { t, box, btn, press, back }); this.at = { m: 'tap', s: 'still' }; this.down = null; }
    get set() { return this.t.sets[this.t.slot]; }
    _put(s) { this.t.choosing(s); this.draw(); }
    draw() {
        const { t, btn, press, at } = this, set = this.set, mix = t.set.element, els = elementsOf(mix), h = homeOf(set, mix), n = changed(set, mix);
        if (!els.includes(this.down)) this.down = els[0];
        const of = m => m === 'down' ? this.down : h[m], ways = WAYS[t.set.movement === 'on' ? 'on' : 'off'];
        // ---- which set, and all of it at once
        const head = el('div', 'tr-sethead'), which = setsRow(t, { btn, press }, () => this.draw());
        const undo = btn('Undo all', '', () => this._put(blank(mix))); undo.disabled = !n;
        head.append(btn('Back', '', this.back, 'tr-back'), which, btn('Surprise me', '', () => this._put(surprise(set))), undo);
        // ---- the strokes
        const grid = el('div', 'tr-grid'); grid.append(el('span'));
        for (const s of Object.keys(ways)) grid.append(el('span', 'tr-way', ways[s]));
        for (const m of MOTIONS.filter(m => t.set.movement === 'on' || m !== 'down')) {
            const k = of(m), name = btn('', '', () => { this.at = { m, s: null }; this.draw(); }, 'tr-stroke');
            name.innerHTML = `${glyph(m)}${icon(k)}`; name.setAttribute('aria-label', `${MOTION_NAME[m]}: ${ELEMENT[k].name}. Change the element`);
            name.style.setProperty('--rune', colour(k)); name.disabled = els.length === 1; name.dataset.m = m;
            grid.append(press(name, at.m === m && !at.s));
            for (const s of Object.keys(ways)) {
                const mv = moveAt(set, k, m, s), b = btn(mv.name, '', () => { this.at = { m, s }; this.draw(); }, 'tr-cell' + (mv.id === `${k}.${m}.${s}` ? '' : ' mine'));
                b.style.setProperty('--rune', colour(k)); b.dataset.at = `${m}.${s}`; b.setAttribute('aria-label', `${MOTION_NAME[m]}, ${ways[s]}: ${mv.name}`);
                grid.append(press(b, at.m === m && at.s === s));
            }
        }
        // ---- what it could be
        const side = el('div', 'tr-could'), k = of(at.m), h3 = el('h3');
        h3.innerHTML = `${glyph(at.m)}<span>${MOTION_NAME[at.m]}${at.s ? `, ${ways[at.s].toLowerCase()}` : ''}</span>`; side.append(h3);
        const list = el('div', 'tr-opts');
        if (at.s) {
            const now = moveAt(set, k, at.m, at.s);
            for (const { key, mv } of choices(k, at.m, at.s)) {
                const b = btn('', '', () => this._put(put(set, k, at.m, at.s, key)), 'tr-one'), top = el('b', '', mv.name);
                if (mv.spare) top.append(el('em', '', 'new')); else if (key === at.s) top.append(el('em', 'was', 'usual'));
                b.append(top, el('i', '', HEFT[heft(mv)]), el('small', '', says(mv)));
                b.dataset.key = key; b.style.setProperty('--rune', colour(k)); list.append(press(b, mv === now));
            }
        } else for (const e of els) {
            const b = btn('', '', () => { if (at.m === 'down') { this.down = e; this.draw(); } else this._put(give(set, mix, at.m, e)); }, 'tr-one tr-whose');
            b.innerHTML = `${icon(e)}<b>${ELEMENT[e].name}</b>`; b.dataset.key = e; b.style.setProperty('--rune', colour(e)); list.append(press(b, k === e));
        }
        if (!at.s) list.append(el('div', 'note', at.m === 'down' ? 'Swiping down is always the element you used last. Pick one to see and change its moves.' : 'Pick the element this stroke brings. If one would be left without a stroke, they trade.'));
        side.append(list);
        const top = this.box.querySelector('.tr-opts')?.scrollTop || 0, same = this.was === `${at.m}.${at.s}.${k}`; this.was = `${at.m}.${at.s}.${k}`;
        this.box.replaceChildren(head, ...(t.coach && !t.met ? [el('div', 'note tr-aside', 'The Lessons teach the usual moves. Your set is back when they are over.')] : []), grid, side);
        if (same) list.scrollTop = top;
    }
}
