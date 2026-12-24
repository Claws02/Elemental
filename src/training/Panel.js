// ============================================================
// PANEL — what the Training Arena shows, and what can be set there
// ============================================================
//
//   the crosshair    above Jump: tapped, the next enemy; held, targeting off (or on again)
//   the list         what each motion casts at this moment (it changes as you move)
//   the trail        the thumb's stroke, in the colour of what it will cast
//   over each enemy  their name and health; a ring round the one locked
//   the setup        a drawer (the pause menu's look): what is on trial, and who against
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { ELEMENTS, MOTIONS, STANCES, MOVES, RIDES, OPPONENTS, SKILL, HOLDS, COMBOS, FINISH, STRING, LESSON, WARN } from '../data/training.js';
import { wayOut } from './Coach.js';
import { elementFor, elementsOf, homes, mixOf } from './Motions.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const colour = el => el === 'combo' ? '#ffe08a' : el ? hex(ELEMENT[el].rune) : '#f4ecdc';
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const GLYPH = {
    tap: '<circle cx="12" cy="12" r="4" fill="currentColor"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    side: '<path d="M4 12h16M8 7l-5 5 5 5M16 7l5 5-5 5"/>', circle: '<path d="M18.5 7.5A8 8 0 1 0 20 12M20 4v4h-4"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
};
const glyph = m => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[m]}</svg>`;
const STROKE = { tap: 'M60 60h.1', up: 'M60 105L62 15', side: 'M15 60h90', circle: 'M95 60a35 35 0 1 1 -6-20', down: 'M60 15L62 105', back: 'M105 60h-90', leant: 'M42 105L98 26', rise: 'M14 86L104 40', fall: 'M14 38L104 84', wide: 'M114 60a54 54 0 1 1 -9-30' };
const DRAWS = { back: 'side', leant: 'up', rise: 'side', fall: 'side', wide: 'circle' };
const MOTION_NAME = { tap: 'Tap', up: 'Swipe up', side: 'Swipe sideways', circle: 'Circle', down: 'Swipe down' };

/**
 * All four, or any few. From all, a touch picks that one alone; after that each touch adds one or takes it away (never the last).
 * `pick(mix)` hears of it.
 */
export function elementPicker(mix, pick) {
    const on = elementsOf(mix), all = mix === 'all', row = el('div', 'seg tr-els');
    const btn = (name, lit, fn, k) => { const b = el('button', lit ? 'on' : '', name); b.type = 'button'; b.setAttribute('aria-pressed', String(lit)); if (k) { b.dataset.el = k; b.style.setProperty('--rune', colour(k)); } b.onclick = e => { e.stopPropagation(); fn(); }; row.append(b); };
    btn('All four', all, () => pick('all'));
    for (const k of ELEMENTS) btn(ELEMENT[k].name, !all && on.includes(k), () => pick(all ? k : on.includes(k) ? on.length > 1 ? mixOf(on.filter(e => e !== k)) : mix : mixOf([...on, k])), k);
    const h = homes(mix), box = el('div'), say = on.map(k => `${ELEMENT[k].name}: ${MOTIONS.filter(m => h[m] === k).map(m => MOTION_NAME[m].toLowerCase()).join(', ')}`).join('. ');
    box.append(row, el('div', 'note', on.length === 1 ? `Every motion is ${ELEMENT[on[0]].name}: twenty moves.` : `${say}. Swipe down: the one you used last.`));
    return box;
}
const LOCK_HOLD = 350;            // ms
const PIPS = ['', 'II', 'III'];

export class Panel {
    constructor(t) {
        this.t = t;
        const root = this.root = el('div', 'tr');
        root.innerHTML = `
            <svg class="tr-trail" aria-hidden="true"><polyline/></svg>
            <div class="tr-veil" aria-hidden="true"></div>
            <div class="tr-tags"></div>
            <div class="tr-now" aria-hidden="true"></div>
            <div class="tr-list" aria-hidden="true"></div>
            <div class="tr-combo" role="status"><b></b><span></span></div>
            <div class="tr-coach" role="status"><small></small><b></b><span></span><button type="button">Skip</button></div>
            <svg class="tr-show" viewBox="0 0 120 120" aria-hidden="true"></svg>
            <div class="tr-held" role="status"><b></b><span></span><div><i></i></div></div>
            <div class="tr-hint"></div>
            <div class="tr-say" role="status"><b></b><span></span></div>
            <button class="tr-setup" type="button" aria-label="Training setup">Setup</button>
            <button class="tr-lock" type="button" aria-label="Next enemy. Hold to turn targeting on or off"><svg class="breath" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27.5" pathLength="100"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><path class="no" d="M4 4l16 16"/></svg></button>
            <div class="hud-menu tr-menu"><div class="panel"><h2>Training</h2><div class="items"></div></div></div>`;
        document.getElementById('hud').append(root);
        document.getElementById('hud-hint').classList.add('gone');           // the game's own opening tips: not these controls
        const $ = this.$ = s => root.querySelector(s);
        this.line = $('.tr-trail polyline');
        this.tags = new Map();
        // Tapped, on to the next enemy; held, targeting goes off (or on again). Timed by the touches' own clock, and
        // waiting for a frame to pass: on a slow phone a quick tap must not turn into a hold because a timer ran first.
        const lock = $('.tr-lock');
        lock.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); lock.classList.add('down'); this.held = false; this.downAt = e.timeStamp; this.holdT = setTimeout(() => requestAnimationFrame(() => { this.holdT = setTimeout(() => { if (lock.classList.contains('down')) hold(); }, 0); }), LOCK_HOLD); };
        const hold = () => { this.held = true; t.targeting(); };
        const up = (tap, at = 0) => { if (!lock.classList.contains('down')) return; lock.classList.remove('down'); clearTimeout(this.holdT); if (!tap || this.held) return; if (at - this.downAt > LOCK_HOLD) hold(); else t.next(); };
        lock.onpointerup = e => up(true, e.timeStamp);
        lock.onpointercancel = lock.onpointerleave = () => up(false);
        $('.tr-setup').onpointerdown = e => { e.preventDefault(); e.stopPropagation(); this.open(); };
        $('.tr-coach button').onpointerdown = e => { e.preventDefault(); e.stopPropagation(); t.coach?.skip(); };
        const menu = $('.tr-menu');
        menu.onpointerdown = e => { e.stopPropagation(); if (e.target === menu) this.close(); };
        this.acc = 0;
    }

    // ---- the drawer -----------------------------------------------------------------------------------------

    open() { this._render(); this.$('.tr-menu').classList.add('on'); this.t.g.pause(!this.t.live); }
    close() { this.$('.tr-menu').classList.remove('on'); this.t.g.pause(false); }
    _render() {
        const t = this.t, S = t.set, items = this.$('.tr-menu .items');
        const btn = (text, sub, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; if (sub) b.append(el('small', '', sub)); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
        const seg = (key, all) => { const row = el('div', 'seg'); for (const [k, name] of all) { const b = btn(name, '', () => { t.choose(key, k); this._render(); }, S[key] === k ? 'on' : ''); b.setAttribute('aria-pressed', String(S[key] === k)); row.append(b); } return row; };
        const label = s => el('div', 'label', s), note = s => el('div', 'note', s);
        const onOff = [['on', 'Yes'], ['off', 'No']];
        const pct = r => r ? `${r.won} of ${r.played} rounds won · ${r.casts ? `${Math.round(100 * r.landed / r.casts)}% of attacks landed · ` : ''}${Math.round(r.taken / Math.max(1, r.played))} damage taken a round` : 'no rounds yet';
        const names = ELEMENTS.map(k => [k, ELEMENT[k].name]);
        const opp = el('div', 'tr-opp');
        for (const [k, o] of Object.entries(OPPONENTS)) opp.append(btn(o.name, o.sub, () => { t.choose('opponent', k); this._render(); }, S.opponent === k ? 'primary' : ''));
        const chapters = el('div', 'seg');
        LESSON.chapters.forEach((name, i) => { if (t.coach?.steps.some(s => s.chapter === i)) chapters.append(btn(name, '', () => { t.coach.chapter(i); this.close(); }, t.coach.step?.chapter === i ? 'on' : '')); });
        const at = items.parentElement.scrollTop;
        // Online: only what is yours alone to change, and the way out.
        if (t.live) { items.replaceChildren(btn('Back to the duel', 'it goes on meanwhile', () => this.close(), 'primary'), label('Does moving change the move?'), seg('movement', onOff), label('Does how you swing change the move?'), seg('swing', onOff), label('Show the moves on screen?'), seg('list', onOff), label('Warning rings, for beginners'), seg('rings', [['off', 'Off'], ['on', 'On']]), btn('Leave the duel', 'the other wins it', () => { this.close(); t.versus.leave(); }), label('Your moves'), this._moves()); return; }
        items.replaceChildren(
            btn('Fight', 'close this', () => this.close(), 'primary'),
            btn('Start the round again', '', () => { t.start(); this.close(); }),
            label('Targeting'), seg('lock', [['on', 'On'], ['off', 'Off']]),
            note(S.lock === 'on' ? 'Tap an enemy to lock on and fight with motions. Nobody locked: the regular controls. Tap the crosshair for the next enemy; hold it to turn this off and on.' : 'The regular controls for everything, fights too, as in the story.'),
            label('Does moving change the move?'), seg('movement', onOff),
            note(S.movement === 'on' ? 'Toward them attacks, back defends, in the air hits from above. Moving sideways never changes it.' : 'Dodge as you like: your left thumb never changes the move. Same motion again: the next move of its string. Swipe down: guard.'),
            label('Does how you swing change the move?'), seg('swing', onOff),
            note(S.swing === 'on' ? 'A flick is quick and light, a slow stroke is hard. A long one reaches, a short one is close. Lean it, and it goes round that way; sideways, rising goes over and falling goes low.' : 'Every stroke of a kind makes the same move, however you draw it.'),
            label('Your elements: one, or any few'), elementPicker(S.element, mix => { t.choose('element', mix); this._render(); }),
            btn('Duel somebody online', 'best of three, with a code', () => { this.close(); t.online(); }),
            label('Against'), opp,
            ...(t.coach ? [label('Go to a lesson'), chapters] : []),
            ...(OPPONENTS[S.opponent].wielders ? [label('Their moves'), seg('theirs', [['same', 'Same as yours'], ['each', 'One each'], ...names])] : []),
            label('How good they are'), seg('skill', ['easy', 'normal', 'hard'].map(k => [k, SKILL[k].name])),
            label('Power'), seg('power', [['rising', 'Grows'], ['one', 'I'], ['two', 'II'], ['three', 'III']]),
            label('Can you be hurt?'), seg('hurt', onOff),
            label('Show the moves on screen?'), seg('list', onOff),
            label('Warning rings, for beginners'), seg('rings', [['off', 'Off'], ['on', 'On']]),
            note(S.rings === 'on' ? 'A ring closes on whoever is about to strike, and one on you when it is time to answer.' : 'Read their body, and the element in their hands: each kind of move has a wind-up of its own.'),
            label('What you have learned'), this._learned(),
            label('How each way is going'), note(`Moving changes the move: ${pct(t.results.on)}`), note(`Moving never does: ${pct(t.results.off)}`), note(`Targeting off: ${pct(t.results.free)}`),
            btn('Clear these', '', () => { t.forget(); this._render(); }),
            label(S.element === 'all' ? 'Every move' : `Every ${elementsOf(S.element).map(e => ELEMENT[e].name).join(' and ')} move`), this._moves());
        items.parentElement.scrollTop = at;
    }
    _learned() {
        const box = el('div', 'tr-move tr-learned');
        for (const q of this.t.mastery.list) { const p = el('p'); p.append(el('span', '', q.open ? q.then : `${q.how}: ${Math.floor(q.n)} of ${q.need}${q.unit ? ' ' + q.unit : ''}`), el('b', '', q.open ? q.name : '…')); if (q.el) p.style.setProperty('--rune', colour(q.el)); box.append(p); }
        return box;
    }
    _moves() {
        const S = this.t.set, on = S.movement === 'on', box = el('div', 'tr-moves'), els = elementsOf(S.element), home = homes(S.element);
        // Down is any of theirs: with a few elements, one list for each.
        for (const [m, k] of MOTIONS.filter(m => on || m !== 'down').flatMap(m => m === 'down' ? els.map(e => [m, e]) : [[m, elementFor(home, m)]])) {
            const row = el('div', 'tr-move');
            row.style.setProperty('--rune', colour(k));
            row.innerHTML = `<h3>${glyph(m)} ${MOTION_NAME[m]}${m === 'down' && els.length > 1 ? `, after ${ELEMENT[k].name}` : ''}</h3>`;
            const ways = on ? { still: 'Standing or sideways', toward: 'Toward them', back: 'Back', air: 'In the air' } : { [STRING.order[0]]: 'First', [STRING.order[1]]: 'Again', [STRING.order[2]]: 'And again', back: 'Then swipe down' };
            for (const s of Object.keys(ways)) { const p = el('p'); p.append(el('span', '', ways[s]), el('b', '', MOVES[k][m][s].name)); row.append(p); }
            if (els.length > 1 && m !== 'down') { const p = el('p'); p.append(el('span', '', 'Keep holding'), el('b', '', m === 'up' ? RIDES[k].name : HOLDS[k].name)); row.append(p); }
            box.append(row);
        }
        if (els.length === 1) box.append(el('div', 'note', `Swipe up and keep holding: ${RIDES[els[0]].name}. Keep holding after any other motion: ${HOLDS[els[0]].name}.`));
        else { const c = el('div', 'tr-move'); c.append(el('h3', '', 'Two elements: any move, then a hit with another')); for (const [k, o] of Object.entries(COMBOS)) if (k.split('+').every(e => els.includes(e))) { const p = el('p'); p.append(el('span', '', k.split('+').map(e => ELEMENT[e].name).join(' + ')), el('b', '', on ? `${o.name}, then down: ${FINISH[o.name].name}` : o.name)); c.append(p); } box.append(c); }
        const c = el('div', 'tr-move'); c.append(el('h3', '', 'One after another'));
        for (const [a, b, name] of LESSON.chains) if (on || b !== 'down') { const p = el('p'); p.append(el('span', '', `${MOTION_NAME[a]}, then ${a === b ? 'the other way' : MOTION_NAME[b].toLowerCase()}`), el('b', '', name)); c.append(p); }
        box.append(c, el('div', 'note', 'After any stroke, keep your thumb down and drag: across, it bends; up, it lifts or hurries; down, it slows, stops and comes back.'));
        return box;
    }

    // ---- on screen ---------------------------------------------------------------------------------------------

    say(text, el, sub = '', secs = 1.1) {
        const s = this.$('.tr-say');
        s.style.setProperty('--rune', colour(el));
        s.querySelector('b').textContent = text; s.querySelector('span').textContent = sub;
        s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
        clearTimeout(this.sayT);
        this.sayT = setTimeout(() => s.classList.remove('on'), secs * 1000);
    }
    /** An element has grown in your hands. */
    grown(el, rank) { this.hint(`${ELEMENT[el].name} ${PIPS[rank]}: it hits harder and reaches wider for the rest of the round.`); }
    /** Something done well has opened something deeper. */
    opened(q) { this.combo(`New: ${q.name}`, []); this.hint(q.then); }
    /** Two elements met: its own banner, which no move's name can write over. */
    combo(name, els) {
        const c = this.$('.tr-combo');
        c.querySelector('b').textContent = name + '!';
        c.querySelector('span').replaceChildren(...els.flatMap((e, i) => { const s = el('i', '', ELEMENT[e].name); s.style.color = colour(e); return i ? [' + ', s] : [s]; }));
        this.$('.tr-say').classList.remove('on');
        c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
        clearTimeout(this.comboT);
        this.comboT = setTimeout(() => c.classList.remove('on'), 1700);
    }
    /** A lesson's step: what to do, and the stroke drawn where the thumb would. */
    coach(s) {
        const c = this.$('.tr-coach'), show = this.$('.tr-show');
        c.classList.toggle('on', !!s); c.classList.remove('done');
        show.innerHTML = '';
        if (!s) return;
        c.querySelector('small').textContent = `${s.part} · ${s.n} of ${s.of}`; c.querySelector('b').textContent = s.title; c.querySelector('span').textContent = s.text;
        const draw = (m, cls) => `<path class="${cls}" pathLength="100" style="stroke:${colour(this.t._elementOf(DRAWS[m] || m))}" d="${STROKE[m]}"/>`;
        const all = [s.before, s.draw, s.then].filter(Boolean), cls = [['one'], ['first', 'second'], ['turn', 'turn b', 'turn c']][all.length - 1];
        show.innerHTML = all.map((m, i) => draw(m, cls[i])).join('');
        show.dataset.pace = s.pace || '';
        document.getElementById('hud').dataset.trStick = s.stick || '';
    }
    coachDone() { this.$('.tr-coach').classList.add('done'); this.$('.tr-show').innerHTML = ''; }
    /** The Lessons: now is the moment. */
    cue(on) { if (this.now !== on) { this.now = on; this.$('.tr-coach').classList.toggle('now', on); } }
    /** Taken hold of, or (null) let go: what has you, and how to get out. */
    gripped(kind) {
        const h = this.$('.tr-held'), T = { frozen: ['Frozen', wayOut(this.t.set.element).text.replace(' \u00b7 ', '\n')], clay: ['Baked in clay', 'Tap to break it'] }[kind];
        this.heldKind = kind; h.classList.toggle('on', !!T);
        if (T) { h.querySelector('b').textContent = T[0]; h.querySelector('span').textContent = T[1]; h.style.setProperty('--rune', kind === 'frozen' ? '#bfeaff' : '#e0a070'); }
    }
    /** Time to answer: a ring of what is coming, closing on you. */
    due(el) {
        const s = this.t.screen(this.t.hero), n = this.$('.tr-now');
        if (!s) return;
        n.style.left = `${s.x.toFixed(0)}px`; n.style.top = `${s.y.toFixed(0)}px`; n.style.setProperty('--rune', colour(el));
        n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
    }
    /** The breath ring: more of it gone than usual, or some come back. */
    dear() { this._ring('dear'); }
    read() { this._ring('read'); }
    _ring(k) { const l = this.$('.tr-lock'); l.classList.remove('dear', 'read'); void l.offsetWidth; l.classList.add(k); }
    /** A line at the foot of the screen, clear of the fight. */
    hint(text) { const h = this.$('.tr-hint'); h.textContent = text; h.classList.add('on'); clearTimeout(this.hintT); clearTimeout(this.comboT); delete document.getElementById('hud').dataset.trStick; this.hintT = setTimeout(() => h.classList.remove('on'), 5000); }
    /** `w`: how hard it is being made, -1..1: the line is as heavy. */
    trail(pts, el = null, w = 0) {
        if (!pts) { this.line.setAttribute('points', ''); return; }
        this.line.style.strokeWidth = (7 + (w > 0 ? 9 : 3.5) * w).toFixed(1);
        this.line.setAttribute('points', pts.map(p => `${p.x | 0},${p.y | 0}`).join(' '));
        this.line.style.stroke = colour(el);
    }
    /** A bot knocked out of what it was making. */
    lost(f) { const g = this.tags.get(f); if (g) { g.el.classList.remove('lost'); void g.el.offsetWidth; g.el.classList.add('lost'); } }
    hurt(f) { const g = this.tags.get(f); if (g) { g.el.classList.remove('hit'); void g.el.offsetWidth; g.el.classList.add('hit'); } }
    refresh() {
        for (const g of this.tags.values()) { g.el.remove(); g.ring.remove(); g.tell.remove(); }
        this.tags.clear();
        for (const f of this.t.fighters) {
            if (f.hero) continue;
            const e = el('div', 'tr-tag'), name = el('span', '', f.name), bar = el('i'), wrap = el('div', 'bar');
            if (f.el) e.style.setProperty('--rune', colour(f.el));
            wrap.append(bar); e.append(name, wrap);
            const ring = el('div', 'tr-ring');
            const tell = el('div', 'tr-tell');
            this.$('.tr-tags').append(e, ring, tell);
            this.tags.set(f, { el: e, bar, ring, tell, hp: -1 });
        }
        this.listKey = null;
    }
    update(dt) {
        const t = this.t, me = t.hero;
        // Your breath, round the crosshair; what is over your eyes; how much longer you are held.
        const lock = this.$('.tr-lock'), veil = me.held?.kind === 'frozen' ? 'ice' : me.blindT > 0 ? (me.blindOf === 'earth' ? 'sand' : 'steam') : '';
        this.$('.breath circle').style.strokeDasharray = `${(me.breath * 100).toFixed(1)} 200`;
        lock.classList.toggle('winded', me.winded);
        if (this.veil !== veil) { this.veil = veil; this.$('.tr-veil').dataset.of = veil; }
        this.$('.tr-list').classList.toggle('wait', !me.ready);
        if (me.held && this.heldKind) this.$('.tr-held i').style.width = `${Math.max(0, 100 * (1 - me.held.t / me.held.secs)).toFixed(0)}%`;
        for (const [f, g] of this.tags) {
            const s = f.c && !f.c.gone && f.alive ? t.screen(f, f.c.sp.person ? 1.05 : f.radius + 0.5) : null, on = !!s && s.x > -20 && s.x < innerWidth + 20 && s.y < innerHeight;
            g.el.style.display = on ? '' : 'none';
            if (on) {
                g.el.style.transform = `translate(${s.x.toFixed(1)}px, ${Math.max(18, s.y).toFixed(1)}px) translate(-50%, -100%)`;
                if (Math.abs(f.hp - g.hp) > 0.004) { g.hp = f.hp; g.bar.style.width = (f.hp * 100).toFixed(0) + '%'; }
            }
            // About to strike you: a ring of their element closes on them, and it is shut when the blow leaves.
            const w = t.set.rings === 'on' ? f.tell : null, q = w && w.k > WARN.least && (!w.at || w.at === me) ? t.screen(f) : null;
            g.tell.style.display = q ? '' : 'none';
            if (q) { g.tell.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -50%) scale(${(WARN.from + (1 - WARN.from) * w.k).toFixed(2)})`; g.tell.style.opacity = (0.4 + 0.6 * w.k).toFixed(2); if (g.of !== w.el) { g.of = w.el; g.tell.style.setProperty('--rune', w.el ? colour(w.el) : '#ff9a5a'); } }
            const c = f === t.target && f.alive ? t.screen(f) : null;
            g.ring.style.display = c ? '' : 'none';
            if (c) g.ring.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
        this.$('.tr-lock').classList.toggle('on', t.on);
        this.$('.tr-lock').classList.toggle('off', t.set.lock === 'off');
        this.$('.tr-lock').setAttribute('aria-pressed', String(t.set.lock === 'on'));
        if ((this.acc += dt) < 0.08) return;
        this.acc = 0;
        const list = t.set.list === 'on' && t.on ? t.list() : [], key = list.map(q => q.name + q.combo + q.rank).join();
        if (key === this.listKey) return;
        this.listKey = key;
        this.$('.tr-list').innerHTML = list.map(q => `<p style="--rune:${colour(q.el)}">${q.name}${q.rank ? `<i>${PIPS[q.rank]}</i>` : ''}${q.combo ? `<em>${q.combo}</em>` : ''}${glyph(q.motion)}</p>`).join('');
    }
    dispose() { clearTimeout(this.sayT); clearTimeout(this.hintT); clearTimeout(this.comboT); delete document.getElementById('hud').dataset.trStick; clearTimeout(this.holdT); this.root.remove(); }
}
