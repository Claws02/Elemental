// ============================================================
// MY SET — the screen where you make your own movesets, and keep them (Sets.js, D-042, D-069)
// ============================================================
//
//   along the top   every set you have, by name: touch one and it is on. New makes another
//   on the left     the five strokes, and what each does. Touch one, and on the right is what else it could be: touch that, and the
//                   stroke does it, however you stand. Fine tune: a move of its own for each way to stand
//   on the right    what you touched; or, before that, the set itself: its name, its elements, a list ready made to start from, and Try it
//
// So a whole set of your own is five choices, or one. A choice counts at once and is kept: there is nothing to save, and it says so.
// The sets you have are on every screen before a fight, online too (setsRow).
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { MOTIONS, SETS, STRING } from '../data/training.js';
import { icon } from '../ui/Icons.js';
import { elementsOf } from './Motions.js';
import { begin, blank, calls, changed, choices, fresh, give, homeOf, moveAt, nameOf, only, put, says, spread, STARTS, whole } from './Sets.js';
import { heft } from './Tempo.js';
import { colour, el, glyph, MOTION_NAME } from './Draw.js';

const HEFT = { light: 'Quick', mid: 'Medium', heavy: 'Heavy' };
/** What each column is called, with `Moving changes the move` on, and off (then it is the string: Motions.js). */
export const WAYS = { on: { still: 'Standing', toward: 'Toward them', back: 'Backing off', air: 'In the air' }, off: { [STRING.order[0]]: 'First', [STRING.order[1]]: 'Again', [STRING.order[2]]: 'And again', back: 'Then swipe down' } };

/** Your sets, in a row: each by its name, with its elements. A touch puts one on. `then(i)`: after that; `quiet`: nothing is being fought behind this (Training.wear). */
export function setsRow(t, { btn, press }, then, quiet = false) {
    const which = el('div', 'tr-sets'); which.setAttribute('role', 'group'); which.setAttribute('aria-label', 'My movesets');
    t.sets.forEach((q, i) => {
        const b = press(btn('', '', () => { const same = t.slot === i; if (!same) t.wear(i, quiet); then(i, same); }, 'tr-setof'), t.slot === i), s = el('span', 'tr-mix');
        s.innerHTML = elementsOf(q.mix).map(k => `<i style="color:${colour(k)}">${icon(k)}</i>`).join(''); b.append(el('b', '', nameOf(q, i)), s); b.dataset.set = i; which.append(b);
    });
    const on = which.children[t.slot]; requestAnimationFrame(() => { if (on.isConnected && which.scrollWidth > which.clientWidth) which.scrollLeft = on.offsetLeft - which.offsetLeft - 40; });
    return which;
}

export class MySet {
    /** `ui`: { btn, press, elementPicker } of Setup.js. `back()`: leave. */
    constructor(t, box, { btn, press, elementPicker, back }) { Object.assign(this, { t, box, btn, press, elementPicker, back }); this.at = null; this.down = null; this.fine = false; this.ui = {}; this.sure = false; }
    get set() { return this.t.sets[this.t.slot]; }
    _put(s) { this.t.choosing(s); this.sure = false; this.draw(); this._kept(); }
    // It has been kept: a word, each time.
    _kept() { const k = this.box.querySelector('.tr-kept'); if (k) { k.classList.remove('now'); void k.offsetWidth; k.classList.add('now'); } }
    /** Another set of your own, with nothing changed in it yet. */
    fresh(copy = null) { const t = this.t; if (!t.another(copy ? { ...structuredClone(copy), name: fresh(nameOf(copy, t.slot), t.sets) } : blank(t.set.element))) return; this.at = null; this.ui = {}; this.sure = false; this.draw(); this.box.querySelector('.tr-sets').lastChild.scrollIntoView({ inline: 'end', block: 'nearest' }); }
    draw() {
        const { t, btn, press } = this, set = this.set, mix = t.set.element, els = elementsOf(mix), h = homeOf(set, mix);
        if (!els.includes(this.down)) this.down = els[0];
        const of = m => m === 'down' ? this.down : h[m], ways = WAYS[t.set.movement === 'on' ? 'on' : 'off'], strokes = MOTIONS.filter(m => t.set.movement === 'on' || m !== 'down');
        if (this.at && !strokes.includes(this.at.m)) this.at = null; if (this.at?.s && !this.fine) this.at = { m: this.at.m, s: null };
        const at = this.at;
        // ---- every set there is
        const head = el('div', 'tr-sethead'), more = btn('New', '', () => this.fresh(), 'tr-new'), fine = press(btn('Fine tune', '', () => { this.fine = !this.fine; if (at) this.at = { m: at.m, s: this.fine ? 'still' : null }; this.draw(); }, 'tr-fine'), this.fine);
        more.disabled = t.sets.length >= SETS.most; more.setAttribute('aria-label', more.disabled ? `New: ${SETS.most} is as many as there can be` : 'New moveset');
        head.append(btn('Back', '', () => { this.at = null; this.back(); }, 'tr-back'), setsRow(t, { btn, press }, () => { this.at = null; this.ui = {}; this.sure = false; this.draw(); }), more, fine);
        // ---- the strokes
        const grid = el('div', `tr-grid${this.fine ? '' : ' plain'}`);
        if (this.fine) { grid.append(el('span')); for (const s of Object.keys(ways)) grid.append(el('span', 'tr-way', ways[s])); }
        for (const m of strokes) {
            const k = of(m), name = btn('', '', () => { this.at = { m, s: null }; this.draw(); }, 'tr-stroke');
            name.innerHTML = `${glyph(m)}${icon(k)}`; name.setAttribute('aria-label', `${MOTION_NAME[m]}: ${ELEMENT[k].name}. Change all of it`);
            name.style.setProperty('--rune', colour(k)); name.dataset.m = m;
            grid.append(press(name, at?.m === m && !at.s));
            if (!this.fine) {
                const one = only(set, k, m), b = btn('', '', () => { this.at = { m, s: null }; this.draw(); }, 'tr-all' + (Object.keys(ways).some(s => set.moves[`${k}.${m}.${s}`]) ? ' mine' : ''));
                b.append(el('b', '', moveAt(set, k, m, 'still').name), el('small', '', one ? says(one) : Object.keys(ways).filter(s => s !== 'still').map(s => moveAt(set, k, m, s).name).join(', ')));
                b.style.setProperty('--rune', colour(k)); b.dataset.all = m; b.setAttribute('aria-label', `${MOTION_NAME[m]}: ${b.textContent}`); grid.append(press(b, at?.m === m)); continue;
            }
            for (const s of Object.keys(ways)) {
                const mv = moveAt(set, k, m, s), b = btn(mv.name, '', () => { this.at = { m, s }; this.draw(); }, 'tr-cell' + (mv.id === `${k}.${m}.${s}` ? '' : ' mine'));
                b.style.setProperty('--rune', colour(k)); b.dataset.at = `${m}.${s}`; b.setAttribute('aria-label', `${MOTION_NAME[m]}, ${ways[s]}: ${mv.name}`);
                grid.append(press(b, at?.m === m && at.s === s));
            }
        }
        // ---- what you touched
        const side = el('div', 'tr-could'), list = el('div', 'tr-opts');
        side.append(...(at ? this._stroke(at, of(at.m), els, ways, list) : this._whole(set, mix, list)), list);
        const k = at && `${at.m}.${at.s}.${of(at.m)}`, top = this.box.querySelector('.tr-opts')?.scrollTop || 0, same = this.was === k; this.was = k;
        this.box.replaceChildren(head, ...(t.coach && !t.met ? [el('div', 'note tr-aside', 'The Lessons teach the usual moves. Your set is back when they are over.')] : []), grid, side);
        if (same) list.scrollTop = top; else list.querySelector('.tr-one.on')?.scrollIntoView({ block: 'nearest' });
    }
    // One stroke, or one way to make it: what it could be.
    _stroke({ m, s }, k, els, ways, list) {
        const { t, btn, press } = this, set = this.set, h3 = el('h3'), out = [h3], now = s ? moveAt(set, k, m, s) : only(set, k, m), own = !s && !Object.keys(ways).some(w => set.moves[`${k}.${m}.${w}`]);
        h3.innerHTML = `${glyph(m)}<span>${MOTION_NAME[m]}${s ? `, ${ways[s].toLowerCase()}` : ''}</span>`; h3.append(btn('Done', '', () => { this.at = null; this.draw(); }, 'tr-done'));
        // Whose stroke it is. (Down is always the element you used last: here, whose moves you see.)
        if (!s && els.length > 1) {
            const who = el('div', 'tr-whose'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', m === 'down' ? 'After which element' : 'Its element');
            for (const e of els) { const b = btn('', '', () => { if (m === 'down') { this.down = e; this.draw(); } else this._put(give(set, t.set.element, m, e)); }); b.innerHTML = icon(e); b.setAttribute('aria-label', ELEMENT[e].name); b.dataset.key = e; b.style.setProperty('--rune', colour(e)); who.append(press(b, k === e)); }
            out.push(who); if (m === 'down') out.push(el('div', 'note', 'Swiping down is always the element you used last.'));
        }
        const row = (key, mv, name, small, em, on) => { const b = btn('', '', () => this._put(s ? put(set, k, m, s, key) : spread(set, k, m, key)), 'tr-one'), top = el('b', '', name); if (em) top.append(el('em', em === 'new' ? '' : 'was', em)); b.append(top, el('i', '', mv ? HEFT[heft(mv)] : ''), el('small', '', small)); b.dataset.key = key ?? 'own'; b.style.setProperty('--rune', colour(k)); list.append(press(b, on)); };
        if (!s) row(null, null, 'One for each way you stand', Object.keys(ways).map(w => moveAt(blank(), k, m, w).name).join(', '), 'usual', own);
        for (const { key, mv } of s ? choices(k, m, s) : whole(k, m)) row(key, mv, mv.name, says(mv), mv.spare ? 'new' : key === s ? 'usual' : '', mv === now);
        return out;
    }
    // The set itself.
    _whole(set, mix, list) {
        const { t, btn } = this, h3 = el('h3'), name = Object.assign(el('input', 'tr-setname'), { maxLength: SETS.name, value: set.name, placeholder: nameOf(set, t.slot), autocomplete: 'off', spellcheck: false });
        h3.append(el('span', '', 'This moveset'), el('small', 'tr-kept', 'Saved on this device'));
        name.setAttribute('aria-label', 'Its name'); name.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') name.blur(); };
        name.oninput = () => { const q = t.sets[t.slot] = { ...this.set, name: calls(name.value) }; t.keep(); this.box.querySelector('.tr-sets').children[t.slot].firstChild.textContent = nameOf(q, t.slot); this._kept(); };
        const els = this.elementPicker(mix, m => { t.choose('element', m); this.draw(); this._kept(); }, { ui: this.ui, redraw: () => this.draw(), home: homeOf(set, mix) });
        const row = (...b) => { const d = el('div', 'tr-few'); d.append(...b.filter(Boolean)); return d; }, starts = el('div', 'tr-starts'), off = b => Object.assign(b, { disabled: true }), n = changed(set, mix);
        for (const [k, [what, like]] of Object.entries(STARTS)) { const b = btn(what, like, () => { const q = begin(this.set, k); this._put(k === 'usual' || q.name ? q : { ...q, name: fresh(what, t.sets) }); }); b.dataset.start = k; starts.append(k === 'usual' && !n ? off(b) : b); }
        const copy = btn('Copy', '', () => this.fresh(set)), gone = btn(this.sure ? 'Tap again to delete' : 'Delete', '', () => { if (!this.sure) { this.sure = true; return this.draw(); } this.sure = false; this.ui = {}; t.discard(); this.draw(); }, 'tr-quiet');
        if (t.sets.length >= SETS.most) off(copy); if (t.sets.length < 2) off(gone);
        list.append(name, els, el('div', 'label', 'Fill it for me'), starts, row(!t.met && !t.cup?.on && btn('Try it', '', () => this.try_(), 'tr-own'), copy, gone));
        return [h3];
    }
    /** On three who stand there; and back here from a button over the fight (Panel.js). */
    try_() { const S = this.t.panel.setup; S.after = null; S.close(); this.t.trying(true); }
}
