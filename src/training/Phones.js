// ============================================================
// PHONES — the screen's end of a phone that is a controller (D-065)
// ============================================================
//
// Two rooms, one for each seat, opened the first time somebody looks at Couch.js's first screen with a seat free; each is a
// code to point a camera at (ui/Qr.js) and five letters to type. A phone that comes in is one more hand (input/Pads.js), and
// takes that seat. It is told what to show, so all the choosing is done on it, and nothing of the choosing is known there.
//
//   from the phone   ['hi', v] · ['s', x, y, lx, ly] the stick, and what leads · ['d', button] · ['u', button] · ['m', motion, sub, way, w, s, l] a stroke ·
//                    ['h', motion] kept up · ['h'] let go · ['a', what] something chosen
//   to the phone     ['v', { … }] what to show · ['H', …] how you are doing · ['L', …] what each stroke is now · ['z', secs, k] a shake
// ============================================================
import { PHONE, PAD, SEATS, SPLITS } from '../data/couch.js';
import { NET } from '../data/net.js';
import { native } from '../core/Keep.js';
import { address, newRoom, status } from '../net/Link.js';
import { Peer } from '../net/Peer.js';
import { newHand, turn } from '../input/Pads.js';
import { MOTIONS } from '../data/training.js';
import { clean } from './Swing.js';

const num = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0, BUTTONS = [PAD.jump, PAD.special, PAD.great, PAD.split, PAD.menu];
/** Where the phone goes. From a page that isn't on the web (a file, the app, a page in a frame) that is the website's. */
export function padAddress(code) {
    const web = !native() && /^https?:$/.test(location.protocol) && (location.origin + '/' === NET.web.replace(/Elemental\/$/, '') || /^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(location.hostname));
    const u = new URL('pad.html', web ? location.href : NET.web); u.search = ''; u.searchParams.set('c', code); const s = new URLSearchParams(location.search).get('server'); if (web && s && address() === s) u.searchParams.set('server', s); return u.href;
}
export class Phones {
    constructor(couch) { this.couch = couch; this.lines = SEATS.map((_, i) => ({ i, state: 'off', code: '', peer: null, hand: null, said: '' })); this.state = 'asleep'; this.t = 0; }
    /** Rooms for whoever is still to come. */
    async open() {
        if (this.state !== 'asleep') return; this.state = 'asking'; const s = await status(); if (this.state !== 'asking') return; this.state = s; this.couch.draw(); if (s !== 'open') return;
        for (const L of this.lines) this._room(L);
    }
    async _room(L) {
        L.state = 'opening'; let code; try { code = await newRoom('duel'); } catch (e) { L.state = e.message; this.couch.draw(); return; } if (this.state === 'closed') return;
        const old = L.peer; L.code = code; L.state = 'waiting'; L.since = performance.now() / 1000;
        const peer = L.peer = new Peer(code, { host: true, on: w => this._word(L, w), state: (s, why) => this._state(L, peer, s, why) });
        // Somebody is on the old one: they are told where to go, and it is let go of when they have gone.
        if (old) { old.send(['v', { move: code }]); setTimeout(() => old.close(), 4000); }
        this.couch.draw();
    }
    _state(L, peer, s, why) {
        if (peer !== L.peer) return; L.state = s; if (s === 'on') { L.said = ''; L.list = ''; peer.send(['v', { hello: 1 }]); this.draw(); }
        if (s === 'gone' && this.state === 'open') { if (L.hand) L.hand.here = false; L.peer = null; setTimeout(() => { if (this.state === 'open' && !L.peer) this._room(L); }, 1500); }
        this.couch.draw();
    }
    _word(L, w) {
        const [k, a, b, c, d, e, f] = w; if (k === 'hi') { this._in(L); return; } const h = L.hand; if (!h) { this._in(L); return; }
        if (k === 's') { h.at = { x: num(a), y: num(b) }; h.led = { x: num(c), y: num(d) }; }
        else if ((k === 'd' || k === 'u') && BUTTONS.includes(a)) h.queue.push([a, k === 'd']); else if (k === 'm' && MOTIONS.includes(a)) h.strokes.push({ m: a, sub: !!b, way: c === -1 || c === 1 ? c : 0, swing: a === 'tap' ? null : clean({ w: d, s: e, l: f }) });
        else if (k === 'h') h.hold = MOTIONS.includes(a) && a !== 'down' ? a : null; else if (k === 'a' && typeof a === 'string') h.acts.push(a);
        if (h.queue.length > 24) h.queue.length = 24; if (h.strokes.length > 4) h.strokes.shift(); if (h.acts.length > 6) h.acts.shift();
    }
    _in(L) {
        const C = this.couch, p = C.pads; let h = L.hand;
        if (!h) { h = L.hand = Object.assign(newHand(`phone${L.i}`, 'phone', 'Phone'), { at: { x: 0, y: 0 }, led: { x: 0, y: 0 }, queue: [], strokes: [], acts: [], hold: null, line: L }); h.read = dt => this._read(L, dt); h.shake = R => L.peer?.send(['z', R[0], R[1]]); p.extra.push(h); }
        h.here = true; L.said = ''; if (!C.seats.some(S => S.hand === h)) C.sit(h, L.i); this.draw();
    }
    // Once a frame: what has come since. A button pressed and let go in one frame is still seen, in this one and the next.
    _read(L, dt) {
        const h = L.hand, P = L.peer; h.here = !!P && P.quiet < (P.up ? PHONE.quiet : PHONE.dead); const up = h.here && P.up; h.stick = up ? h.at : { x: 0, y: 0 }; h.lead = up ? h.led : { x: 0, y: 0 }; h.rtt = P?.rtt;
        const now = new Set(h.down), had = new Set(); while (h.queue.length && !had.has(h.queue[0][0])) { const [b, on] = h.queue.shift(); had.add(b); if (on) now.add(b); else now.delete(b); } if (!h.here) now.clear(); turn(h, now); if (h.acts.length && h.here) h.pressed.act = h.acts.shift(); if (!h.here) h.hold = null;
        // The room is getting old: into a new one before the server closes it. On a line of their own that would not be noticed.
        if (P && L.state === 'on' && performance.now() / 1000 - L.since > PHONE.life && !L.moving) { L.moving = true; this._room(L).then(() => { L.moving = false; }); }
        if ((L.t = (L.t || 0) + dt) < PHONE.state || !h.here) return; L.t = 0; this._how(L, h);
    }
    _how(L, h) {
        const C = this.couch, S = C.seats.find(S => S.hand === h), f = S?.f, P = L.peer; if (!f || !['count', 'fight', 'after'].includes(C.view)) return;
        const r = v => Math.round(v * 100); P.toss(['H', r(f.hp), r(f.breath), r(f.will || 0), S.brain.near() || S.brain.grab ? 1 : 0, S.brain.greatEl, f.held ? 1 : 0, C.seats[1 - S.i].f ? r(C.seats[1 - S.i].f.hp) : 0]);
        const list = S.brain.list().map(q => [q.motion, q.el, q.name]), key = JSON.stringify(list); if (key !== L.list) { L.list = key; P.send(['L', ...list]); }
    }
    /** What each phone shows now: sent when it is something else than before. */
    draw() { for (const L of this.lines) { const S = this.couch.seats.find(S => S.hand && S.hand === L.hand); if (!L.peer || !L.hand) continue; const v = this.couch.told_(S, SPLITS), s = JSON.stringify(v); if (s === L.said) continue; L.said = s; L.peer.send(['v', v]); } }
    close() { this.state = 'closed'; for (const L of this.lines) { L.peer?.send(['v', { bye: 1 }]); const p = L.peer; L.peer = null; if (p) setTimeout(() => p.close(), 200); L.hand = null; } this.couch.pads.extra.length = 0; }
}
