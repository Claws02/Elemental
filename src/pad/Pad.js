// ============================================================
// PAD — a phone that is only a controller; the fight is on the big screen (pad.html, D-065)
// ============================================================
//
// Knows no rules and shows no fight: thumbs go out, and what to show comes in (the words are listed in training/Phones.js).
// Left thumb walks. Right thumb draws the same strokes as on a phone of your own (Strokes.js). Three buttons: jump, catch
// what they threw, and the great move; the last two lead while the finger stays on them.
//
// Opened by the code on the big screen (?c=ABCDE), or by typing it.
// ============================================================
import { PAD, PHONE, SPLITS } from '../data/couch.js';
import { NET } from '../data/net.js';
import { STEER } from '../data/training.js';
import { seat } from '../net/Link.js';
import { Peer } from '../net/Peer.js';
import { colour, el, glyph, nameOf } from '../training/Draw.js';
import { icon } from '../ui/Icons.js';
import { Strokes } from './Strokes.js';

const root = document.getElementById('pad'), KEEP = 'pad', now = () => performance.now();
const SIGN = { jump: '<path d="M12 20V6M6 12l6-6 6 6"/>', grab: '<path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v6m0-3.500a1.5 1.5 0 0 1 3 0V15c0 4-2.5 6.5-6.5 6.5-3 0-4.5-1.5-6-4L4.5 13.500c-.8-1.5 1-2.5 2-1.300L8 14"/>', great: '<path d="M12 2l2.6 6.3 6.9.5-5.3 4.4 1.7 6.700L12 16.2 6.1 19.900l1.7-6.700L2.5 8.800l6.9-.5z"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>' };
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[k]}</svg>`;
const split = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/>${k === 'side' ? '<path d="M12 5v14"/>' : '<path d="M3 12h18"/>'}</svg>`;

class PadApp {
    constructor() {
        this.v = null; this.at = { x: 0, y: 0 }; this.led = { x: 0, y: 0 }; this.sent = ''; this.sentT = 0; this.list = [];
        this._build(); const c = (new URLSearchParams(location.search).get('c') || '').toUpperCase(); if (NET.code.test(c)) this.join(c); else if (seat(KEEP)) this.join(seat(KEEP).code); else this.ask();
        const f = () => { this.frame(); requestAnimationFrame(f); }; requestAnimationFrame(f);
        for (const t of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('.p-page, input')) e.preventDefault(); }, { passive: false });
        const wake = () => this._awake(); addEventListener('pointerup', wake); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); else this._loose(); }); addEventListener('blur', () => this._loose());
    }

    // ---- the line -----------------------------------------------------------------------------------------------------------
    join(code) {
        const was = this.peer; this.code = code; this.said = false; const peer = this.peer = new Peer(code, { keep: KEEP, on: w => peer === this.peer && this.word(w), state: (s, why) => peer === this.peer && this.state(s, why) }); was?.close();
        try { const u = new URL(location.href); u.searchParams.set('c', code); history.replaceState(null, '', u); } catch (e) { /* then it is typed again */ }
        if (!this.v) this.page('Joining\u2026', 'Finding the big screen.');
    }
    state(s, why) {
        if (s === 'on') { this.peer.send(['hi', 1]); this.sent = ''; return; }
        if (s === 'waiting') return this.v ? 0 : this.page('Joining\u2026', 'Waiting for the big screen.');
        this._loose(); this.v = null;
        if (s === 'gone') { this.peer = null; return this.ask(why === 'full' ? 'Someone else has that place. Use the other code.' : why === 'none' || why === 'time' ? 'That code is no longer good. Use the one on the big screen now.' : why === 'elsewhere' ? 'This controller is open in another tab.' : 'The line to the big screen dropped.'); }
        this.page(s === 'away' ? 'The big screen has gone' : 'Coming back\u2026', s === 'away' ? 'Open Two Players there again.' : 'The line dropped for a moment.');
    }
    word(w) {
        const [k, a] = w; if (k === 'v') return this.show(a); if (k === 'H') return this.how(w); if (k === 'L') { this.list = w.slice(1); return this._list(); }
        if (k === 'z' && Number.isFinite(a)) try { navigator.vibrate?.(Math.min(500, a * 1000)); } catch (e) { /* no buzz */ }
    }
    say(...w) { this.peer?.send(w); }

    // ---- what to show ---------------------------------------------------------------------------------------------------------
    show(v) {
        if (!v || typeof v !== 'object') return; if (typeof v.move === 'string' && NET.code.test(v.move)) return this.join(v.move); if (v.hello) return this.peer.send(['hi', 1]); if (v.bye) { this.v = null; this._loose(); return this.page('Good fight', 'Open Two Players on the big screen to play again.'); }
        const was = this.v; this.v = v; if (/^#[0-9a-f]{6}$/i.test(v.tint)) document.documentElement.style.setProperty('--seat', v.tint); this.who.firstChild.textContent = String(v.name || 'Player'); if (v.split) this.cut.innerHTML = split(v.split) + '<span>Split</span>', this.cut.setAttribute('aria-label', `Split: ${SPLITS[v.split]?.name}`);
        const play = ['count', 'fight', 'after'].includes(v.view); if (play) { root.dataset.view = 'play'; this._size(); return; } if (was && root.dataset.view === 'play') this._loose();
        const out = []; if (v.view === 'join') out.push(this._who(v)); else out.push(el('h1', '', String(v.title || ''))); if (v.view !== 'join' && v.says) out.push(el('p', '', String(v.says)));
        if (v.els) { const d = el('div', 'p-els'); for (const e of ['fire', 'earth', 'water', 'air']) { const b = this._btn('', `el:${e}`, v.els.includes(e) ? 'on' : ''); b.className = v.els.includes(e) ? 'on' : ''; b.disabled = !!v.ready; b.style.setProperty('--rune', colour(e)); b.innerHTML = icon(e) + `<span>${nameOf(e)}</span>`; b.setAttribute('aria-pressed', String(v.els.includes(e))); d.append(b); } out.push(d); }
        if (v.twist) { const d = el('div', 'p-who2'), t = el('div'); t.append(el('b', '', String(v.twist[0])), el('p', '', String(v.twist[1]))); d.append(this._arrow('left', 'twist:-1'), t, this._arrow('right', 'twist:1')); out.push(el('p', '', 'You choose the next match'), d); }
        const cards = (v.rows || []).filter(r => r[4]), rest = (v.rows || []).filter(r => !r[4]);
        if (cards.length) { const d = el('div', 'p-cards'); for (const [a, t, i, , says] of cards) { const b = this._btn('', a); b.className = ''; b.innerHTML = icon(i); b.append(el('b', '', String(t)), el('span', '', String(says))); d.append(b); } out.push(d); }
        if (rest.length) { const d = el('div', 'p-row'); for (const [a, t, , main] of rest) d.append(this._btn(String(t), a, `${main ? 'main' : ''} ${v.ready && main ? 'on' : ''}`)); out.push(d); }
        if (v.view === 'join') out.push(el('p', '', String(v.says || ''))); this._page(out);
    }
    _who(v) { const d = el('div', 'p-who2'), t = el('div'); t.append(el('h1', '', String(v.name))); if (v.ready) { d.append(t); return d; } d.append(this._arrow('left', 'who:-1'), t, this._arrow('right', 'who:1')); return d; }
    _arrow(k, a) { const b = this._btn('', a); b.className = ''; b.innerHTML = svg(k); b.setAttribute('aria-label', k === 'left' ? 'Before' : 'Next'); return b; }
    _btn(t, a, cls = '') { const b = el('button', `p-btn ${cls}`, t); b.type = 'button'; b.onclick = () => { this.say('a', a); this._full(); try { navigator.vibrate?.(12); } catch (e) { /* no buzz */ } }; return b; }
    _page(kids) { root.dataset.view = 'page'; this.sheet.replaceChildren(...kids); }
    page(title, says) { this._page([el('h1', '', title), el('p', '', says)]); }
    /** The code, typed. */
    ask(why = '') {
        const i = el('input', 'p-code'), go = el('button', 'p-btn main', 'Join'), f = el('form', 'p-row'); Object.assign(i, { maxLength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'CODE' }); i.setAttribute('aria-label', 'The code on the big screen'); f.append(i, go);
        const p = el('p', '', why || 'Open Two Players on the big screen, then point your camera at the square there, or type the five letters under it.'); f.onsubmit = e => { e.preventDefault(); const c = i.value.trim().toUpperCase(); if (NET.code.test(c)) { i.blur(); this.v = null; this.join(c); } else p.textContent = 'Five letters and numbers, as they stand on the big screen.'; };
        this._page([el('h1', '', 'This phone is a controller'), p, f]);
    }
    how([, hp, breath, will, near, great, held, foe]) {
        this.hp.style.transform = `scaleX(${hp / 100})`; this.breath.style.transform = `scaleX(${breath / 100})`; this.will.style.transform = `scaleY(${will / 100})`; this.great.classList.toggle('lit', will >= 100); this.grab.classList.toggle('lit', !!near);
        const t = held ? 'Caught! Draw anything to break out' : ''; if (this.hint.textContent !== t) this.hint.textContent = t; this.foe = foe;
    }
    _list() { this.moves.replaceChildren(...this.list.map(([m, e, n]) => { const d = el('div'); d.style.setProperty('--rune', colour(e)); d.innerHTML = glyph(m); d.append(el('span', '', String(n))); return d; })); }

    // ---- thumbs ------------------------------------------------------------------------------------------------------------------
    _build() {
        const top = el('div', 'p-top'); this.who = el('div', 'p-who', ''); this.who.append(document.createTextNode('Controller'), this.line = el('small')); const bars = el('div', 'p-bars'); this.hp = el('b'); this.breath = el('b'); for (const b of [this.hp, this.breath]) { const i = el('i'); i.append(b); bars.append(i); }
        this.cut = el('button'); this.cut.innerHTML = split('side') + '<span>Split</span>'; this.cut.onclick = () => this.say('a', 'split'); const menu = el('button'); menu.innerHTML = svg('menu'); menu.setAttribute('aria-label', 'Menu'); menu.onclick = () => { if (root.dataset.view === 'play') { this.say('d', PAD.menu); this.say('u', PAD.menu); } else this.say('a', 'menu'); }; top.append(this.who, bars, this.cut, menu);
        this.sheet = el('section', 'p-page'); const play = el('section', 'p-play'); this.stick = el('div', 'p-stick'); this.base = el('div', 'p-base'); this.knob = el('div', 'p-knob'); this.base.append(this.knob); this.stick.append(this.base);
        this.area = el('div', 'p-strokes'); this.canvas = document.createElement('canvas'); this.moves = el('div', 'p-list'); this.hint = el('div', 'p-hint'); this.area.append(this.moves, this.canvas, this.hint);
        const side = el('div', 'p-side'), b = (cls, sign, t, sub) => { const q = el('button', cls); q.type = 'button'; q.innerHTML = `${cls === 'p-great' ? '<i></i>' : ''}${svg(sign)}<span>${t}</span>${sub ? `<small>${sub}</small>` : ''}`; side.append(q); return q; };
        this.jump = b('p-jump', 'jump', 'Jump'); this.grab = b('p-grab', 'grab', 'Catch'); this.great = b('p-great', 'great', 'Great', 'hold, lead'); this.will = this.great.querySelector('i'); play.append(this.stick, this.area, side); root.append(top, this.sheet, play);
        this._walk(); this._draw(); this._hold(this.jump, PAD.jump, false); this._hold(this.grab, PAD.special, true); this._hold(this.great, PAD.great, true); addEventListener('resize', () => this._size());
    }
    _on(el, h) {
        let id = null; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* it goes on without */ } e.preventDefault(); h.down(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) h.move(q); });
        const end = e => { if (e && e.pointerId !== id || id === null) return; id = null; h.up(e); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end); (this.ends ||= []).push(() => end());
    }
    // The stick stands where the thumb came down.
    _walk() {
        const R = 56; let a = null; const set = (x, y) => { this.at = { x, y }; this.knob.style.transform = `translate(${x * R}px, ${-y * R}px)`; };
        this._on(this.stick, { down: e => { const r = this.stick.getBoundingClientRect(); a = { x: e.clientX, y: e.clientY }; this.base.style.left = `${a.x - r.left}px`; this.base.style.top = `${a.y - r.top}px`; this.stick.classList.add('on'); set(0, 0); }, move: e => { let x = (e.clientX - a.x) / R, y = (a.y - e.clientY) / R; const l = Math.hypot(x, y); if (l > 1) { a.x += (x - x / l) * R; a.y -= (y - y / l) * R; x /= l; y /= l; const r = this.stick.getBoundingClientRect(); this.base.style.left = `${a.x - r.left}px`; this.base.style.top = `${a.y - r.top}px`; } set(x, y); }, up: () => { set(0, 0); this.stick.classList.remove('on'); this.base.style.left = this.base.style.top = ''; } });
    }
    _draw() {
        this.path = null; const S = this.strokes = new Strokes({
            do: (m, { sub, way, swing }) => { this.say('m', m, sub ? 1 : 0, way, ...(swing ? [swing.w, swing.s, swing.l].map(q => Math.round(q * 100) / 100) : [])); }, spark: () => { try { navigator.vibrate?.(18); } catch (e) { /* no buzz */ } }, hold: m => this.say('h', m), off: () => this.say('h'),
            lead: (x, y) => { this.led = { x, y }; }, trail: (p, lit) => { this.path = p && [...p]; this.lit = lit; this.area.classList.toggle('busy', !!p); this.dirty = true; } });
        this._on(this.area, { down: e => S.down(e.clientX, e.clientY, now()), move: e => S.move(e.clientX, e.clientY, e.timeStamp || now()), up: e => S.up(e && e.type === 'pointerup' ? e.clientX : null, e?.clientY, now(), !e || e.type !== 'pointerup') });
    }
    // Down is down; and for two of them the finger leads while it is.
    _hold(b, n, leads) { let a = null; this._on(b, { down: e => { a = { x: e.clientX, y: e.clientY }; b.classList.add('down'); this.say('d', n); }, move: e => { if (!leads) return; let x = (e.clientX - a.x) / STEER.px, y = (a.y - e.clientY) / STEER.px; const l = Math.max(1, Math.hypot(x, y)); this.led = { x: x / l, y: y / l }; }, up: () => { b.classList.remove('down'); if (leads) this.led = { x: 0, y: 0 }; this.say('u', n); } }); }
    // The page went away, or the line did: nothing stays pressed.
    _loose() { for (const f of this.ends || []) f(); this.led = { x: 0, y: 0 }; }

    // ---- every frame ---------------------------------------------------------------------------------------------------------------
    frame() {
        const t = now(); this.strokes.tick(t); if (this.dirty) { this.dirty = false; this._ink(); } const P = this.peer; if (!P) { this.line.textContent = ''; return; }
        if (root.dataset.view === 'play' && P.up && t - this.sentT >= P.gap * 1000 - 2) { const w = [this.at.x, this.at.y, this.led.x, this.led.y].map(q => Math.round(q * 100) / 100), s = w.join(); if (s !== this.sent || t - this.sentT > PHONE.beat * 250) { this.sent = s; this.sentT = t; P.toss(['s', ...w]); } }
        if (t - (this.lineT || 0) > 700) { this.lineT = t; this.line.textContent = P.rtt && P.up ? `${Math.max(1, Math.round(P.rtt))} ms${P.straight ? '' : ' by the server'}` : ''; if (P.up && P.quiet > PHONE.quiet && this.v) { this._loose(); this.v = null; this.page('Coming back\u2026', 'The big screen has gone quiet.'); } }
    }
    _size() { const r = this.area.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); if (r.width) { this.canvas.width = r.width * k; this.canvas.height = r.height * k; this.k = k; } }
    _ink() { const c = this.canvas.getContext('2d'), p = this.path, r = this.area.getBoundingClientRect(); c.setTransform(this.k || 1, 0, 0, this.k || 1, 0, 0); c.clearRect(0, 0, r.width, r.height); if (!p?.length) return; c.strokeStyle = c.fillStyle = this.lit ? '#ffe08a' : getComputedStyle(document.documentElement).getPropertyValue('--seat'); c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q.x - r.left, q.y - r.top)); c.stroke(); const z = p.at(-1); c.beginPath(); c.arc(z.x - r.left, z.y - r.top, this.lit ? 16 : 10, 0, 7); c.fill(); }
    async _awake() { if (this.lock || document.hidden) return; try { this.lock = await navigator.wakeLock?.request('screen'); this.lock?.addEventListener('release', () => { this.lock = null; }); } catch (e) { this.lock = null; } }
    // The whole of the phone, lying down, where it lets us. (An iPhone doesn't: it works as it is.)
    async _full() { if (this.asked || document.fullscreenElement) return; this.asked = true; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch (e) { /* as it is */ } }
}
globalThis.PAD_APP = new PadApp();
