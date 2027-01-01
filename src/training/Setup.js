// ============================================================
// SETUP — the arena's screens: the match, your moves, and the options
// ============================================================
//
//   match      you on the left, them on the right, who they are under it (the tournament first: Tourney.js), and Fight. Opened by either side's
//              elements on screen (Panel.js), and first thing when you come in from the title
//   my moves   which move each stroke makes (MySet.js)
//   options    the gear's drawer: how it plays, every move, the sound, and the way out
//
// A choice counts at once and is kept (Training.js `choose`); closing either goes on with the fight.
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { ELEMENTS, MOTIONS, RIDES, OPPONENTS, SKILL, HOLDS, COMBOS, FINISH, STRING, LESSON, MOVES } from '../data/training.js';
import { GEMS, SUBS, SUB_OF } from '../data/subtypes.js';
import { icon } from '../ui/Icons.js';
import { elementFor, elementsOf, homes, mixOf } from './Motions.js';
import { colour, el, glyph, MOTION_NAME, nameOf } from './Draw.js';
import { changed, moveAt } from './Sets.js';
import { MyLook } from './MyLook.js';
import { MySet, setsRow } from './MySet.js';

export const btn = (text, sub, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; if (sub) b.append(el('small', '', sub)); b.onclick = e => { e.stopPropagation(); fn(b); }; return b; };
export const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); return b; };
const label = s => el('div', 'label', s), note = s => el('div', 'note', s);

/**
 * Which elements somebody fights with. A touch on one is that one alone, whatever it was before: one touch to change.
 * All four is one touch too. With Mix on, each touch adds one or takes it away (never the last).
 * `mix` what it is now; `pick(mix)` hears of a change; `ui` keeps whether Mix is on (yours to hold between drawings), `redraw()` draws again.
 * `first`, `last`: buttons to go before and after those two. `idle`: none is chosen (whoever it is has no elements). `home`: whose stroke is whose.
 */
export function elementPicker(mix, pick, { ui = {}, redraw = () => {}, first = [], last = [], idle = false, home = null } = {}) {
    const on = idle ? [] : elementsOf(mix), h = home || homes(mix), box = el('div', 'tr-pick'), tiles = el('div', 'tr-tiles'), more = el('div', 'tr-few');
    ui.mixing ??= on.length === 2 || on.length === 3;
    for (const k of ELEMENTS) {
        const b = btn('', '', () => {
            if (!ui.mixing || idle) return (idle || mix !== k) && pick(k);
            if (!on.includes(k)) pick(mixOf([...on, k])); else if (on.length > 1) pick(mixOf(on.filter(e => e !== k)));
        });
        // Its motions, where each element has its own: which stroke brings it.
        b.innerHTML = `${icon(k)}<b>${ELEMENT[k].name}</b><span>${on.length > 1 && on.includes(k) ? MOTIONS.filter(m => h[m] === k).map(glyph).join('') : ''}</span>`;
        b.dataset.el = k; b.style.setProperty('--rune', colour(k));
        tiles.append(press(b, on.includes(k)));
    }
    more.append(...first, press(btn('All four', '', () => { ui.mixing = false; pick('all'); }), !idle && mix === 'all' && !first.some(b => b.classList.contains('on'))),
        press(btn('Mix', '', () => { ui.mixing = !ui.mixing; if (!ui.mixing && on.length < 4 && on.length > 1) pick(on[0]); else redraw(); }), ui.mixing), ...last);
    box.append(tiles, more);
    return box;
}

export class Setup {
    constructor(t, root) {
        this.t = t;
        this.ui = { you: {}, them: {} };
        this.root = el('div', 'tr-screens');
        this.root.innerHTML = `
            <div class="hud-menu tr-match" role="dialog" aria-label="The match"><div class="panel"></div></div>
            <div class="hud-menu tr-match tr-mine" role="dialog" aria-label="My moves"><div class="panel"></div></div>
            <div class="hud-menu tr-match tr-look" role="dialog" aria-label="My look"><div class="panel"></div></div>
            <div class="hud-menu tr-menu" role="dialog" aria-label="Options"><div class="panel"><h2>Paused</h2><div class="items"></div></div></div>`;
        root.append(this.root);
        [this.matchEl, this.mineEl, this.lookEl, this.menuEl] = this.root.children;
        // Opened from the online lobby (`after`), they go back there.
        const back = () => this.after ? this.close() : this.match();
        this.mine = new MySet(t, this.mineEl.firstElementChild, { btn, press, elementPicker, back });
        this.look = new MyLook(t, this.lookEl.firstElementChild, { btn, press, back });
        for (const m of this.root.children) m.onpointerdown = e => { e.stopPropagation(); if (e.target === m) this.close(); };
        // Escape: out of whatever is open, or into the options. (Before the story's own menu hears of it.)
        this._esc = e => { if (e.code !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); this.shown ? this.close() : this.options(); };
        addEventListener('keydown', this._esc, true);
    }
    get shown() { return [...this.root.children].some(m => m.classList.contains('on')); }
    _show(which) { for (const m of this.root.children) m.classList.toggle('on', m === which); if (which !== this.lookEl) this.look.close(); this.t.g.pause(!!which && !this.t.live && !this.t.versus?.link); }
    close() { const then = this.after; this.after = null; this._show(null); then?.(); }

    // ---- the match ------------------------------------------------------------------------------------------

    /** Online there is nothing here to change: the options instead. */
    match() { if (this.t.live || this.t.met) return this.options(); if (this.t.trial) return this.moves(); this.after = null; this._match(); this._show(this.matchEl); }
    _match() {
        const t = this.t, S = t.set, O = OPPONENTS[S.opponent], again = () => this._match(), then = (k, v) => { t.choose(k, v); again(); };
        const side = (name, sub, body) => { const s = el('section', 'tr-half'), h = el('h3', '', name); h.append(el('small', '', sub)); s.append(h, body); return s; };
        const yours = changed(t.sets[t.slot], S.element), mine = elementsOf(S.element), same = press(btn('Same as you', '', () => { this.ui.them.mixing = false; then('theirs', 'same'); }), !!O.wielders && S.theirs === 'same');
        const mySets = t.sets.length > 1 ? setsRow(t, { btn, press }, () => { this.ui.you = {}; again(); }) : null;
        const you = side('You', mine.length === 1 ? `every stroke is ${ELEMENT[mine[0]].name}` : 'the stroke picks the element',
            elementPicker(S.element, m => then('element', m), { ui: this.ui.you, redraw: again, home: t.home, last: [btn(yours ? `My moves (${yours})` : 'My moves', '', () => this.moves(), 'tr-own'), btn('My look', '', () => this.dress(), 'tr-own')] }));
        // Whoever has no elements of their own: an element chosen here is a duel with somebody who has it.
        const them = side(O.wielders ? 'Them' : O.name, O.wielders ? (t.theirs === 'all' ? 'all four' : elementsOf(t.theirs).map(k => ELEMENT[k].name).join(' and ')) : 'pick an element for a duel instead',
            elementPicker(t.theirs, m => { if (!O.wielders) t.set.opponent = 'duel'; then('theirs', m); }, { ui: this.ui.them, redraw: again, first: [same], idle: !O.wielders }));
        const who = el('div', 'tr-who');
        for (const [k, o] of Object.entries(OPPONENTS)) who.append(press(btn(o.name, '', () => then('opponent', k)), S.opponent === k));
        who.append(btn('A friend', '', () => { this.close(); t.online(); }));
        const cup = btn('Tournament', '', () => { this.close(); t.tourney(); }, 'tr-gocup');
        const foot = el('div', 'tr-foot'), go = btn(O.passive ? 'Start' : 'Fight', '', () => this.close(), 'primary');
        if (t.coach) {
            const at = el('select'); at.setAttribute('aria-label', 'Start at');
            LESSON.chapters.forEach((name, i) => { if (t.coach.steps.some(s => s.chapter === i)) at.append(Object.assign(el('option', '', name), { value: i, selected: t.coach.step?.chapter === i })); });
            at.onchange = () => t.coach.chapter(+at.value);
            const l = el('label', '', 'Start at'); l.append(at); foot.append(l);
        } else if (!O.passive) { const row = el('div', 'seg'); for (const k of ['easy', 'normal', 'hard']) row.append(press(btn(SKILL[k].name, '', () => then('skill', k)), S.skill === k)); foot.append(row); }
        foot.append(go);
        if (mySets) you.firstChild.after(mySets);
        const mid = el('section', 'tr-against'), h = el('h3', '', 'Against'); h.append(el('small', '', O.sub)); const top = el('div', 'tr-againsthead'); top.append(h, cup); mid.append(top, who);
        this.matchEl.firstElementChild.replaceChildren(you, them, mid, foot);
    }

    /** Your own moves on your strokes. (Not in the middle of an online duel: the other side is fighting.) */
    moves(after = this.t.g.mine && this.t.g.quit && !this.t.met ? () => this.t.g.quit() : null) { if (this.t.live) return; if (this.t.trial) this.t.trying(false); this.after = after; this.mine.draw(); this._show(this.mineEl); }
    /** Your own fighter. `after`: what to do when they are done, if not back to the match. */
    dress(after = null) { if (this.t.live) return; this.after = after; this._show(this.lookEl); this.look.open(); }

    // ---- the options ----------------------------------------------------------------------------------------

    options() { this.page = ''; this._options(); this.menuEl.firstElementChild.scrollTop = 0; this._show(this.menuEl); }
    _options() {
        const t = this.t, S = t.set, live = t.live, cup = !!t.cup?.S, hud = t.g.hud, box = this.menuEl.firstElementChild, items = box.lastElementChild, at = box.scrollTop;
        const flip = (key, name, sub) => { const b = btn(name, sub, () => { t.choose(key, S[key] === 'on' ? 'off' : 'on'); this._options(); }, 'tr-switch'); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(S[key] === 'on')); return b; };
        box.firstElementChild.textContent = this.page === 'moves' ? 'Moves' : cup ? t.cup.game.name : live ? 'Online duel' : 'Paused';
        if (this.page === 'moves') items.replaceChildren(btn('Back', '', () => { this.page = ''; this._options(); box.scrollTop = 0; }), ...(live || cup ? [] : [btn('Change my moves', '', () => this.moves(), 'primary')]), this._moves(), label('What you have learned'), this._learned(), note(this._tally()));
        else {
            const power = el('div', 'seg four');
            for (const [k, name] of [['rising', 'Grows'], ['one', 'I'], ['two', 'II'], ['three', 'III']]) power.append(press(btn(name, '', () => { t.choose('power', k); this._options(); }), S.power === k));
            items.replaceChildren(
                btn(live ? 'Back to the fight' : 'Resume', live ? 'it goes on meanwhile' : '', () => this.close(), 'primary'),
                ...(live || cup ? [] : [btn('Start the round again', '', () => { t.start(); this.close(); })]),
                btn('Every move', '', () => { this.page = 'moves'; this._options(); box.scrollTop = 0; }),
                label('How it plays'),
                flip('list', 'Show my moves on screen', ''),
                flip('movement', 'Moving changes the move', 'step in to attack, back to defend'),
                flip('swing', 'How I swing changes the move', 'slow is hard, a flick is quick'),
                flip('rings', 'Warning rings', 'when a blow is about to land'),
                ...(live || cup ? [] : [flip('hurt', 'I can be hurt', ''), flip('lock', 'Lock on to enemies', 'off: the story\u2019s own controls'), label('How strong moves get'), power]),
                label('The rest'),
                ...(live ? [] : [btn('Sound and graphics', '', () => { this.close(); hud.menuOpen(); })]),
                ...(cup ? [btn(t.cup.climbing ? 'Leave the climb' : t.g.battle ? 'Leave the battle' : 'Leave the tournament', live ? 'the computer takes your place' : t.cup.climbing ? 'it waits for you on this floor' : 'and start another whenever you like', () => { this.close(); t.cup.leave(); })] : live ? [btn('Leave the duel', 'the other wins it', () => { this.close(); t.versus.leave(); })] : hud.quit ? [btn('Leave the arena', 'back to the title', () => { this.close(); hud.quit(); })] : []));
        }
        box.scrollTop = at;
    }
    _tally() {
        const r = Object.values(this.t.results).reduce((a, q) => ({ won: a.won + q.won, played: a.played + q.played, casts: a.casts + q.casts, landed: a.landed + q.landed }), { won: 0, played: 0, casts: 0, landed: 0 });
        return r.played ? `So far: ${r.won} of ${r.played} rounds won${r.casts ? `, ${Math.round(100 * r.landed / r.casts)}% of your attacks landed` : ''}.` : 'No rounds fought yet.';
    }
    _learned() {
        const box = el('div', 'tr-move tr-learned');
        for (const q of this.t.mastery.list) { const p = el('p'); p.append(el('span', '', q.open ? q.then : `${q.how}: ${Math.floor(q.n)} of ${q.need}${q.unit ? ' ' + q.unit : ''}`), el('b', '', q.open ? q.name : '…')); if (q.el) p.style.setProperty('--rune', colour(q.el)); box.append(p); }
        return box;
    }
    _moves() {
        const S = this.t.set, on = S.movement === 'on', box = el('div', 'tr-moves'), els = elementsOf(S.element), home = this.t.home;
        // Down is any of theirs: with a few elements, one list for each.
        for (const [m, k] of MOTIONS.filter(m => on || m !== 'down').flatMap(m => m === 'down' ? els.map(e => [m, e]) : [[m, elementFor(home, m)]])) {
            const row = el('div', 'tr-move');
            row.style.setProperty('--rune', colour(k));
            row.innerHTML = `<h3>${glyph(m)} ${MOTION_NAME[m]}${m === 'down' && els.length > 1 ? `, after ${ELEMENT[k].name}` : ''}</h3>`;
            const ways = on ? { still: 'Standing or sideways', toward: 'Toward them', back: 'Back', air: 'In the air' } : { [STRING.order[0]]: 'First', [STRING.order[1]]: 'Again', [STRING.order[2]]: 'And again', back: 'Then swipe down' };
            for (const s of Object.keys(ways)) { const p = el('p'); p.append(el('span', '', ways[s]), el('b', '', moveAt(this.t.chosen, k, m, s).name)); row.append(p); }
            if (els.length > 1 && m !== 'down') { const p = el('p'); p.append(el('span', '', 'Keep holding'), el('b', '', m === 'up' ? RIDES[k].name : HOLDS[k].name)); row.append(p); }
            const sub = SUB_OF[k], p = el('p', 'special'); p.style.setProperty('--rune', colour(sub)); p.innerHTML = `<span>${icon(sub)} After the spark: ${SUBS[sub].name}</span>`; p.append(el('b', '', MOVES[k][m][sub].name)); row.append(p);
            box.append(row);
        }
        if (els.length === 1) box.append(el('div', 'note', `Swipe up and keep holding: ${RIDES[els[0]].name}. Keep holding after any other motion: ${HOLDS[els[0]].name}.`));
        // What makes something together: the elements you have and what each turns into, two at a time.
        { const have = [...els, ...els.map(e => SUB_OF[e])], c = el('div', 'tr-move'); c.append(el('h3', '', els.length > 1 ? 'Any two that differ: hit with one, then with the other' : `${ELEMENT[els[0]].name} and ${SUBS[SUB_OF[els[0]]].name}: hit with one, then with the other`));
            for (const [k, o] of Object.entries(COMBOS)) if (k.split('+').every(e => have.includes(e))) { const p = el('p'); p.append(el('span', '', k.split('+').map(nameOf).join(' + ')), el('b', '', on ? `${o.name}, then down: ${FINISH[o.name].name}` : o.name)); c.append(p); }
            if (have.includes('crystal')) { const p = el('p'); p.append(el('span', '', 'Crystal, then anything else'), el('b', '', GEMS.name)); c.append(p); }
            box.append(c); }
        const c = el('div', 'tr-move'); c.append(el('h3', '', 'One after another'));
        for (const [a, b, name] of LESSON.chains) if (on || b !== 'down') { const p = el('p'); p.append(el('span', '', `${MOTION_NAME[a]}, then ${a === b ? 'the other way' : MOTION_NAME[b].toLowerCase()}`), el('b', '', name)); c.append(p); }
        box.append(c, el('div', 'note', 'After any stroke, keep your thumb down and drag: across, it bends; up, it lifts or hurries; down, it slows, stops and comes back.'));
        return box;
    }

    dispose() { this.look.close(); removeEventListener('keydown', this._esc, true); this.root.remove(); }
}
