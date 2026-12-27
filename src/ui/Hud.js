// ============================================================
// HUD — as little as possible (§36: "avoid a giant HUD")
// ============================================================
//
//   top left     one small ring per element the hero has: outer arc Power, inner arc Control, both filling toward
//                the next level. The one in use glows; a wild one crackles. Health is a thread under them, there
//                only while you're hurt
//   top centre   the compass, a shallow arc: the objective, companions and the way on, as pips. What to do, under it
//   the finger   the hold ring: fills while a hold charges, cut in its element's pattern with the element's glyph in
//                its hole (D-020), and over it a drawing of what it's about to do
//   bottom       the stick and the jump button, glass, lit by the element in hand; dialogue on a dark pane
//   the edges    letterbox bars while the camera is the story's; reddening when you're nearly gone
//   the drawer   the pause menu, from the right
//
// Everything is told to it or heard on EventBus; it decides nothing. The frame-rate readout shows only with
// `?debug` or `?bench` (docs/AUDIT_2026-12.md C1).
// ============================================================

import { THREE } from '../engine/lib.js';
import { EventBus, EV } from '../core/EventBus.js';
import { COMBAT } from '../data/combat.js';
import { ELEMENT } from '../art/Palette.js';
import { CUES, ringPattern } from '../data/cues.js';
import { WHAT } from '../data/growth.js';
import { Settings } from '../core/Settings.js';
import { icon } from './Icons.js';
import { guide } from './Guide.js';

const CPS = 42;                 // letters a second as a line types itself out
const ARC = 13;                 // how far the compass bows, px, from its middle to its ends
const hex = c => '#' + c.toString(16).padStart(6, '0');
// A speaker's own colour, on their badge.
const VOICE = { Cael: '#b9c8d4', Bram: '#ffb978', Mira: '#f2c1a0', 'Elder Wynn': '#c9b6e6', Hollis: '#d49a6a', Tam: '#a8d08a', Thessaly: '#d4dbe2', 'Master Thessaly': '#d4dbe2', Oriel: '#8fd4e8', Nerys: '#6fb8d8', 'Talia Vorn': '#ff8a5a', Kestrel: '#bfeedd', 'Abbess-Prince Senn': '#dfe8f4', 'Isolde Marr': '#ffd68a', Corvane: '#e0b0b0', 'Yessa Keth': '#f0d49a' };

export class Hud {
    constructor(root) {
        this.root = root;
        root.innerHTML = `
            <div class="hud-element" id="hud-element"><span class="rune"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path/></svg></span><span class="label"></span></div>
            <div class="hud-health" id="hud-health" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100"><i></i></div>
            <div class="hud-rings" id="hud-rings" aria-label="Your elements"></div>
            <div class="hud-threats" id="hud-threats" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <div class="hud-levelup" id="hud-levelup" role="status"><b></b><span></span></div>
            <div class="hud-hint" id="hud-hint">
                <div><b>Bottom-left thumb</b> move</div>
                <div><b>Touch a rock</b> grab · <b>flick</b> throw</div>
                <div><b>Hold still</b> on fire or wood · <b>touch water</b> stream</div>
            </div>
            <div class="hud-log" id="hud-log"></div>
            <div class="hud-debug" id="hud-debug"></div>
            <div class="hud-compass" id="hud-compass" aria-hidden="true"><div class="ticks"></div><div class="pips"></div><div class="mark"><i></i><span></span></div><div class="centre"></div></div>
            <div class="hud-gauge" id="hud-gauge" aria-hidden="true"><span class="label"></span><div class="track"><div class="band"></div><div class="fill"></div><div class="needle"></div></div><div class="hold"><i></i></div></div>
            <div class="hud-objective" id="hud-objective"><span class="text"></span><span class="bar"><i></i></span></div>
            <div class="hud-say" id="hud-say" role="status"><b class="who"></b><span class="line"></span><i class="more"></i></div>
            <div class="hud-card" id="hud-card"></div>
            <div class="hold-ring" id="hold-ring"><div class="arc"></div><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path/></svg><div class="verb"></div></div>
            <div class="stick-base" id="stick-base"><div class="stick-knob" id="stick-knob"></div></div>
            <div class="hud-choices" id="hud-choices"></div>
            <div class="hud-tip" id="hud-tip"></div>
            <button class="hud-charm" id="hud-charm" type="button" aria-label="Cael's charm"></button>
            <button class="hud-gear" id="hud-gear" type="button" aria-label="Settings and pause"><svg viewBox="0 0 24 24"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg></button>
            <div class="hud-menu" id="hud-menu" role="dialog" aria-label="Paused"><div class="panel"><h2>Elemental</h2><div class="items"></div></div></div>
            <button class="hud-jump" id="hud-jump" type="button" aria-label="Jump"><svg viewBox="0 0 24 24"><path d="M12 5l-6 7h4v6h4v-6h4z"/></svg></button>
            <div class="hud-vignette" id="hud-vignette"></div>
            <div class="hud-bars" id="hud-bars" aria-hidden="true"><i></i><i></i></div>
            <div class="hud-died" id="hud-died"><span></span></div>`;
        this.el = id => root.querySelector('#' + id);
        this.setElement('earth');
        this.stick({ active: false });
        this._onResize = () => { if (this.el('stick-base').style.opacity !== '1') this.stick({ active: false }); };
        addEventListener('resize', this._onResize);
        this.onLink = null;          // set to catch the card's buttons instead of following them (the editor's Play mode)
        this.fps = 60; this._acc = 0; this._frames = 0;
        this.debug = /[?&](debug|bench)(=|&|$)/.test(location.search);
        this.el('hud-debug').hidden = !this.debug;
        this.skipLine = false;
        EventBus.on(EV.SURGE, e => {
            if (e.cause !== 'surge') return;
            const what = { fire: 'Fire', earth: 'Earth', water: 'Water', air: 'Air' }[e.el];
            this.log(`${what} · it got away from you${e.hurt.length ? ' · someone was hurt' : ''}`);
        });
// A touch on the pane: first the whole line, then the next.
        this.el('hud-say').addEventListener('pointerdown', e => { e.stopPropagation(); if (this._typing()) this._typed = this._line.length; else this.skipLine = true; });
        EventBus.on(EV.CINEMATIC, e => { this.el('hud-bars').classList.toggle('on', !!e.on); this.root.classList.toggle('cinema', !!e.on); });
        // A level gained: a banner says what it is and what it does (data/growth.js WHAT). Game slows time a beat.
        EventBus.on(EV.GROWTH, e => {
            const name = { earth: 'Earth', fire: 'Fire', water: 'Water', air: 'Air' }[e.el];
            const el = this.el('hud-levelup');
            el.style.setProperty('--rune', '#' + ELEMENT[e.el].rune.toString(16).padStart(6, '0'));
            el.querySelector('b').textContent = `${name} · ${e.track === 'power' ? 'Power' : 'Control'} ${e.level}`;
            el.querySelector('span').textContent = WHAT[e.el]?.[e.track] || '';
            el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
            this._pulse(e.el);
            clearTimeout(this._levelT); this._levelT = setTimeout(() => el.classList.remove('on'), 4200);
        });

        EventBus.on(EV.OBJECT_THROWN, () => this.el('hud-hint').classList.add('gone'));
        EventBus.on(EV.CHECKPOINT, () => { if (this._shown) this.log('Checkpoint'); this._shown = true; });
        EventBus.on(EV.STRUCTURE_STATE, e => {
            if (/_W\d$/.test(e.id)) return;             // one wall of a building: the building speaks for itself
            if (e.cause === 'rebuilt') { this._onFire.delete(e.id); this.log(`${e.id.includes('Props') ? 'Obstacles' : 'Barricade'} · reset`); return; }
            const who = e.cause === 'player' ? 'by you' : '';
            this.log(`${e.name || 'Barricade'} · ${e.to} ${who}`.trim());
        });
        // Fire is logged once per structure it takes hold of, not per plank.
        this._onFire = new Set();
        EventBus.on(EV.FIRE_STARTED, e => {
            const key = e.id.replace(/(_W\d+)?(_P\d+|_R\d+)$/, '');
            if (key === e.id || this._onFire.has(key)) return;
            this._onFire.add(key);
            const what = key.includes('Barricade') ? 'Barricade' : key.replace(/_\d+$/, '').replace(/^.*_/, '');
            this.log(`${what} · on fire${e.cause === 'player' ? ' by you' : ''}`);
        });
    }

    setElement(key) {
        if (this._element === key) return;
        this._element = key;
        const e = ELEMENT[key];
        this.root.style.setProperty('--rune', hex(e.rune));          // the stick, the jump button and the badge take its colour
        const box = this.el('hud-element');
        box.querySelector('.label').textContent = e.name;
        box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');       // its name, for a moment
        this.root.querySelectorAll('.hud-rings .ring').forEach(r => r.classList.toggle('active', r.dataset.el === key));
        Hud.glyph(box.querySelector('.glyph'), key);
    }

    /** Draw an element's glyph into an <svg class="glyph"> (D-020: shape, not only colour). */
    static glyph(svg, key) {
        const c = CUES[key];
        if (!svg || !c) return;
        svg.dataset.el = key;
        svg.classList.toggle('stroke', !!c.stroke);
        svg.querySelector('path').setAttribute('d', c.glyph);
    }

    stick(s) {
        const base = this.el('stick-base'), knob = this.el('stick-knob');
        // At rest the stick waits, faint, in the move zone's corner, so the
        // player can see where moving lives.
        if (!s.active) {
            base.style.opacity = 0.35;
            base.style.left = '96px';
            base.style.top = (innerHeight - 110) + 'px';
            knob.style.transform = 'translate(0, 0)';
            return;
        }
        base.style.opacity = 1;
        base.style.left = s.ox + 'px';
        base.style.top = s.oy + 'px';
        knob.style.transform = `translate(${s.x * 60}px, ${-s.y * 60}px)`;
    }

    /** The hold ring at the finger: { x, y, progress, element, verb } or null. */
    ring(r) {
        const el = this.el('hold-ring');
        if (!r) { if (this._ringOn) { el.style.opacity = 0; this._ringOn = false; } return; }
        this._ringOn = true;
        el.style.setProperty('--rune', hex(ELEMENT[r.element].rune));
        el.style.opacity = 1;
        el.style.left = r.x + 'px';
        el.style.top = r.y + 'px';
        const arc = el.querySelector('.arc');
        arc.style.background = `conic-gradient(var(--rune) ${r.progress * 360}deg, rgba(20,16,12,.28) 0)`;
        if (el.dataset.el !== r.element) {
            // The ring's cut pattern and the glyph in its hole say which element, for eyes that can't split amber from orange.
            el.dataset.el = r.element;
            arc.style.setProperty('--pattern', ringPattern(r.element));
            Hud.glyph(el.querySelector('.glyph'), r.element);
        }
        if (this._verb !== r.verb) { this._verb = r.verb; el.querySelector('.verb').innerHTML = icon(r.verb || 'touch'); }
        el.classList.toggle('full', r.progress >= 1);
    }

    /** Hide the free-play hint (a lesson has its own objectives). */
    story() { this.el('hud-hint').classList.add('gone'); }

    /** A line of dialogue: who is speaking, and the words, typing themselves out. `null` clears it. */
    say(who, line) {
        const el = this.el('hud-say');
        EventBus.emit(EV.SAY, { who: who || null, line, cps: CPS });
        if (!who) { el.classList.remove('on'); this._line = null; return; }
        const badge = el.querySelector('.who');
        badge.textContent = who;
        badge.style.setProperty('--voice', VOICE[who] || '#9fd0b0');
        this._line = line; this._typed = 0; this._shownTo = -1;
        // The whole line is there from the start (screen readers, tests); what isn't said yet is only unseen.
        const span = el.querySelector('.line');
        span.replaceChildren(document.createTextNode(''), Object.assign(document.createElement('span'), { className: 'ahead', textContent: line }));
        el.classList.add('on');
    }
    _typing() { return !!this._line && this._typed < this._line.length; }
    _type(dt) {
        if (!this._line) return;
        this._typed = Math.min(this._line.length, this._typed + dt * CPS);
        const n = this._typed | 0;
        if (n === this._shownTo) return;
        this._shownTo = n;
        const span = this.el('hud-say').querySelector('.line');
        span.firstChild.data = this._line.slice(0, n); span.lastChild.textContent = this._line.slice(n);
        this.el('hud-say').classList.toggle('told', !this._typing());
    }

    /**
     * The compass strip: the half of the horizon you face (`heading`, radians clockwise from north), its letters
     * sliding as you turn; and the objective, a diamond at its bearing with how far it is (pinned to an edge,
     * pointing, when it's behind you). `mark` = { bearing, dist } or null.
     */
    /** A gauge (the forge's heat): { label, value, lo, hi, progress } or null. The band is where to hold it; `progress`, how long it's been held there. */
    gauge(g) {
        const el = this.el('hud-gauge');
        el.classList.toggle('on', !!g);
        if (!g) return;
        el.querySelector('.label').textContent = g.label;
        el.querySelector('.band').style.cssText = `left:${g.lo * 100}%;width:${(g.hi - g.lo) * 100}%`;
        const v = Math.max(0, Math.min(1, g.value));
        el.querySelector('.fill').style.width = (v * 100).toFixed(1) + '%';
        el.querySelector('.needle').style.left = (v * 100).toFixed(1) + '%';
        el.classList.toggle('in', v >= g.lo && v <= g.hi);
        el.classList.toggle('over', v > g.hi);
        el.querySelector('.hold i').style.width = (Math.min(1, g.progress || 0) * 100).toFixed(0) + '%';
    }

    /** `pips`: more to show on it: [{ bearing, kind: 'friend'|'way' }]. */
    compass(heading, mark = null, pips = []) {
        const el = this.el('hud-compass');
        if (!this._ticks) {
            const box = el.querySelector('.ticks');
            this._ticks = [];
            for (let d = 0; d < 360; d += 15) {
                const t = document.createElement('b'), name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W', 45: 'NE', 135: 'SE', 225: 'SW', 315: 'NW' }[d];
                t.className = name ? (name.length === 1 ? 'card' : 'inter') : 'tick';
                t.textContent = name || '';
                box.appendChild(t);
                this._ticks.push({ t, a: d * Math.PI / 180 });
            }
        }
        const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), HALF = Math.PI / 2;
        const h = Math.round(heading * 180 / Math.PI), m = (mark ? `${Math.round(mark.bearing * 90)}:${Math.round(mark.dist)}` : '-') + pips.map(p => p.kind + Math.round(p.bearing * 60)).join();
        if (h === this._h && m === this._m) return;
        this._h = h; this._m = m;
        for (const { t, a } of this._ticks) {
            const r = wrap(a - heading);
            t.style.display = Math.abs(r) > HALF ? 'none' : '';
            t.style.left = (50 + r / HALF * 50).toFixed(2) + '%';
            t.style.marginTop = ((r / HALF) ** 2 * ARC).toFixed(1) + 'px';
        }
        const row = el.querySelector('.pips');
        while (row.children.length < pips.length) row.append(document.createElement('i'));
        [...row.children].forEach((d, i) => {
            const p = pips[i], r = p && wrap(p.bearing - heading);
            d.style.display = p && Math.abs(r) < HALF ? '' : 'none';
            if (!p) return;
            d.className = p.kind; d.style.left = (50 + r / HALF * 50).toFixed(2) + '%'; d.style.marginTop = ((r / HALF) ** 2 * ARC).toFixed(1) + 'px';
        });
        const mk = el.querySelector('.mark');
        mk.style.display = mark ? '' : 'none';
        if (!mark) return;
        const r = wrap(mark.bearing - heading), edge = Math.abs(r) > HALF;
        mk.style.marginTop = (Math.min(1, Math.abs(r / HALF)) ** 2 * ARC).toFixed(1) + 'px';
        mk.style.left = (50 + Math.max(-1, Math.min(1, r / HALF)) * 50).toFixed(2) + '%';
        mk.classList.toggle('behind', edge);
        mk.classList.toggle('left', edge && r < 0);
        mk.querySelector('span').textContent = mark.dist < 1000 ? `${Math.round(mark.dist)} m` : '';
    }

    /** The current objective, with an optional 0..1 progress bar. `null` clears it. */
    objective(text, progress = null) {
        const el = this.el('hud-objective');
        el.classList.toggle('on', !!text);
        if (!text) return;
        el.querySelector('.text').textContent = text;
        el.querySelector('.bar').style.display = progress === null ? 'none' : '';
        if (progress !== null) el.querySelector('.bar i').style.width = (progress * 100).toFixed(0) + '%';
    }

    /** The end-of-lesson card. */
    card({ title, lines, buttons }) {
        const el = this.el('hud-card');
        el.innerHTML = `<h2></h2>${lines.map(() => '<p></p>').join('')}<div class="btns">${buttons.map(() => '<a></a>').join('')}</div>`;
        el.querySelector('h2').textContent = title;
        el.querySelectorAll('p').forEach((p, i) => { p.textContent = lines[i]; });
        el.querySelectorAll('a').forEach((a, i) => {
            a.textContent = buttons[i].label;
            a.href = buttons[i].href;
            a.addEventListener('click', e => {
                if (buttons[i].go) { e.preventDefault(); this.el('hud-card').classList.remove('on'); buttons[i].go(); return; }      // a road on into the world
                if (this.onLink) { e.preventDefault(); this.onLink(buttons[i].href); }
            });
        });
        el.classList.add('on');
    }

    /** A choice: short replies as buttons; `null` clears them. */
    choices(labels, pick) {
        const el = this.el('hud-choices');
        el.replaceChildren();
        el.classList.toggle('on', !!labels);
        if (!labels) return;
        labels.forEach((l, i) => {
            const b = document.createElement('button');
            b.textContent = l;
            b.addEventListener('pointerdown', e => { e.stopPropagation(); pick(i); });
            el.append(b);
        });
    }

    /** Cael's charm, in your pocket: a small button while it can still be put on. `null` hides it. */
    /** The jump button (bottom-right): pressing it jumps. Fires on the touch going down, not up, so it feels immediate. */
    jump(onJump) {
        const el = this.el('hud-jump');
        el.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); onJump(); };
        el.onpointerup = el.onpointercancel = el.onpointerleave = () => el.classList.remove('down');
    }

    charm(onWear) {
        const el = this.el('hud-charm');
        el.classList.toggle('on', !!onWear);
        el.onpointerdown = onWear ? e => { e.stopPropagation(); onWear(); } : null;
    }

    /** A one-line tip for a few seconds (the prologue teaching a gesture). */
    hint(text) {
        const el = this.el('hud-tip');
        el.textContent = text;
        el.classList.add('on');
        clearTimeout(this._tipT);
        this._tipT = setTimeout(() => el.classList.remove('on'), 6000);
    }

    /**
     * The element rings: one per element the hero has (not locked), the outer arc Power and the inner arc Control, each
     * filling toward its next level, round the element's mark; the number is the Power level. `els` is Progression's.
     */
    rings(els) {
        const key = Object.entries(els).map(([k, e]) => `${k}${e.state}${Math.round(e.power * 200)}:${Math.round(e.control * 200)}`).join('|');
        if (key === this._ringsKey) return;
        this._ringsKey = key;
        const arc = (r, v) => { const L = 2 * Math.PI * r, f = v >= 1 ? 1 : (v * 10) % 1; return `<circle r="${r}" cx="18" cy="18" stroke-dasharray="${(f * L).toFixed(1)} ${L.toFixed(1)}"/>`; };
        // Wild: a jagged crack round the outside.
        const jag = 'M' + Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 17.6 : 14.8; return `${(18 + Math.cos(a) * r).toFixed(1)} ${(18 + Math.sin(a) * r).toFixed(1)}`; }).join('L');
        this.el('hud-rings').innerHTML = ['earth', 'water', 'fire', 'air'].filter(k => els[k] && els[k].state !== 'locked').map(k => {
            const e = els[k], lv = Math.floor(Math.min(e.power, 0.999) * 10) + 1;
            return `<div class="ring ${e.state}${k === this._element ? ' active' : ''}" data-el="${k}" style="--rune:${hex(ELEMENT[k].rune)}" title="${ELEMENT[k].name}: Power ${lv}, Control ${Math.floor(Math.min(e.control, 0.999) * 10) + 1}">`
                + `<svg viewBox="0 0 36 36"><circle class="bg" r="15" cx="18" cy="18"/><circle class="bg" r="11.4" cx="18" cy="18"/><g class="p">${arc(15, e.power)}</g><g class="c">${arc(11.4, e.control)}</g>${e.state === 'wild' ? `<path class="jag" d="${jag}"/>` : ''}</svg>${icon(k)}<span>${lv}</span></div>`;
        }).join('');
    }
    _pulse(el) { const r = this.root.querySelector(`.hud-rings .ring[data-el="${el}"]`); if (r) { r.classList.remove('up'); void r.offsetWidth; r.classList.add('up'); } }

    /**
     * The settings button (top right) opens the drawer and pauses the game: Resume; Save Checkpoint (here and now); aim
     * assist (input/AimAssist.js); volume, music and graphics (core/Settings.js); the controls, drawn (Guide.js); back to the title.
     * `o`: { assist, pause(bool), save() → true when written, quit() or null (no title to go back to), knows(ability) }.
     */
    menu(o) {
        const gear = this.el('hud-gear'), box = this.el('hud-menu'), items = box.querySelector('.items');
        const btn = (text, sub, fn, cls = '') => {
            const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text;
            if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
            b.onclick = e => { e.stopPropagation(); fn(b); };
            return b;
        };
        const el = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
        const seg = (all, now, pick) => { const row = el('div', 'seg'); for (const [k, name] of all) row.append(btn(name, '', () => { pick(k); render(); }, now === k ? 'on' : '')); return row; };
        const slider = (key, name) => {
            const s = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: Math.round(Settings.get(key) * 100), className: 'slider' });
            s.setAttribute('aria-label', name); s.style.setProperty('--v', s.value + '%');
            s.oninput = () => { Settings.set(key, s.value / 100); s.style.setProperty('--v', s.value + '%'); };
            return s;
        };
        const AIM = { off: 'exactly where you flick', assist: 'a throw that\u2019s close bends onto its target', lock: 'a ring on the target in front; flick roughly toward it' };
        const GFX = { auto: 'trades sharpness for a steady frame rate', high: 'everything, always', battery: 'draws less, runs cooler' };
        const render = () => {
            const vol = slider('volume', 'Audio volume'), music = slider('music', 'Music');
            items.replaceChildren(
                btn('Resume', '', close, 'primary'),
                btn('Save Checkpoint', 'here, now', b => { const ok = o.save(); b.querySelector('small').textContent = ok ? 'saved' : 'not saved (a test scene)'; }),
                el('div', 'label', 'Aim assist'),
                seg([['off', 'Off'], ['assist', 'Assist'], ['lock', 'Lock']], o.assist.mode, m => o.assist.setMode(m)),
                el('div', 'note', AIM[o.assist.mode]),
                el('div', 'label', 'Audio volume'), vol,
                el('div', 'label', 'Music'), music,
                el('div', 'label', 'Graphics quality'),
                seg([['auto', 'Auto'], ['high', 'High'], ['battery', 'Battery']], Settings.get('quality'), q => Settings.set('quality', q)),
                el('div', 'note', GFX[Settings.get('quality')]),
                btn('Controls Visual Guide', '', () => items.replaceChildren(btn('Back', '', render, 'primary'), guide(o.knows))),
                ...(o.quit ? [btn('Return to Title', 'saves first', () => { o.save(); close(); o.quit(); })] : []));
        };
        const open = () => { render(); box.classList.add('on'); o.pause(true); };
        const close = () => { box.classList.remove('on'); o.pause(false); };
        gear.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); box.classList.contains('on') ? close() : open(); };
        box.onpointerdown = e => { e.stopPropagation(); if (e.target === box) close(); };          // the menu is not the world: no orbit, no grab
        this.menuOpen = open; this.menuClose = close; this.quit = o.quit;
        // At a desk, Escape opens and closes it.
        removeEventListener('keydown', this._esc || (() => {}));
        this._esc = e => { if (e.code === 'Escape') { e.preventDefault(); box.classList.contains('on') ? close() : open(); } };
        addEventListener('keydown', this._esc);
    }

    /** The health bar: 0..1. Flashes when it drops. */
    health(frac) {
        const f = Math.max(0, Math.min(1, frac));
        if (Math.abs(f - (this._hp ?? -1)) < 0.002) return;
        const el = this.el('hud-health');
        if (this._hp !== undefined && f < this._hp - 0.001) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
        this._hp = f;
        el.querySelector('i').style.width = (f * 100).toFixed(1) + '%';
        el.classList.toggle('low', f < 0.3);
        el.classList.toggle('well', f > 0.995);
        el.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    }

    /** Health, shown only as the screen's edges reddening: 0 well … 1 nearly gone. */
    vitals(danger) {
        const v = Math.max(0, Math.min(1, (danger - 0.25) / 0.75));
        if (Math.abs(v - (this._danger ?? -1)) < 0.01) return;
        this._danger = v;
        this.el('hud-vignette').style.opacity = v.toFixed(2);
    }

    /** The screen goes dark before the checkpoint comes back. */
    died(cause) {
        const words = { fire: 'The fire took you.', fall: 'You fell.', fell: 'You fell.', blast: 'The blast took you.', 'wild-fire': 'Your own fire took you.', lava: 'The lava took you.' };
        const el = this.el('hud-died');
        el.querySelector('span').textContent = words[cause] || 'You fell.';
        el.classList.add('on');
    }

    dispose() { removeEventListener('resize', this._onResize); removeEventListener('keydown', this._esc || (() => {})); this.root.innerHTML = ''; }

    log(text) {
        const line = document.createElement('div');
        line.textContent = text;
        const log = this.el('hud-log');
        log.appendChild(line);
        setTimeout(() => line.classList.add('fade'), 2600);
        setTimeout(() => line.remove(), 3400);
        while (log.children.length > 3) log.firstChild.remove();
    }

    /**
     * A blow coming from out of view: a mark at the screen's edge toward each creature winding up
     * (Creatures.threats()), brighter as it nears. In view, the creature's own glow says it.
     */
    threats(list, camera) {
        const marks = (this._threatEls ||= [...this.root.querySelectorAll('#hud-threats i')]);
        const W = innerWidth, H = innerHeight, m = COMBAT.threat.inset, v = (this._tv ||= new THREE.Vector3());
        let n = 0;
        for (const t of list || []) {
            if (n >= marks.length) break;
            v.set(t.x, t.y, t.z).applyMatrix4(camera.matrixWorldInverse);
            const behind = v.z > 0;
            v.applyMatrix4(camera.projectionMatrix);
            if (!behind && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) continue;          // on screen: its glow is enough
            let x = behind ? -v.x : v.x, y = behind ? -v.y : v.y;
            if (behind && Math.hypot(x, y) < 1e-3) y = -1;                            // dead behind: below
            const k = 1 / Math.max(Math.abs(x), Math.abs(y));
            x *= k; y *= k;                                                           // onto the square's edge
            const px = (x + 1) / 2 * (W - 2 * m) + m, py = (1 - y) / 2 * (H - 2 * m) + m;
            const el = marks[n++];
            el.style.transform = `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px) rotate(${Math.atan2(-y, x).toFixed(3)}rad)`;
            el.style.opacity = (0.35 + 0.65 * Math.min(1, t.tell)).toFixed(2);
            el.classList.add('on');
        }
        for (let i = n; i < marks.length; i++) marks[i].classList.remove('on');
        this.threatsShown = n;
    }

    update(dt, info) {
        this._type(dt);
        this._acc += dt; this._frames++;
        if (this._acc >= 0.5) { this.fps = this._frames / this._acc; this._acc = 0; this._frames = 0; }
        else return;
        if (!this.debug) return;
        const p = info.physics;
        this.el('hud-debug').textContent =
            `${this.fps.toFixed(0)} fps · ${info.calls} calls · ${(info.tris / 1000).toFixed(1)}k tris\n` +
            (info.perf ? `${info.perf.frame.toFixed(1)} ms: logic ${info.perf.update.toFixed(1)} · physics ${info.perf.physics.toFixed(1)} · draw ${info.perf.render.toFixed(1)} · ${info.ratio}× q${info.level}\n` : '') +
            `bodies ${p.total} · awake ${p.awake} · debris ${p.debris}\n` +
            (info.barricade ? `barricade ${info.barricade.state} ${info.barricade.broken}/${info.barricade.total}` : 'no barricade') +
            (info.fire ? `\nfire ${info.fire.burning} burning · ${info.fire.burned} burned · particles ${info.fx.flame + info.fx.smoke}` : '');
    }
}
