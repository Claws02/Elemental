// ============================================================
// PEER — a phone and a screen, as close to each other as they can get (D-065)
// ============================================================
//
// They meet in an ordinary duel room (net/Link.js, server/src/room.js): the referee there passes { x: … } on without reading
// it, once both have said they are ready, and neither ever says a round is over. Over that they shake hands for a line of
// their own (WebRTC): on one Wi-Fi it is a few milliseconds long. Until it is there, and whenever it breaks, words go by the server.
//
//   words           arrays, the first of them a string; '$…' are this file's own
//   send(w)         gets there, and in order
//   toss(w)         the newest is all that counts (where a stick is): on their own line it may be lost
// ============================================================
import { PHONE } from '../data/couch.js';
import { Link } from './Link.js';

const now = () => performance.now() / 1000;

export class Peer {
    /** `host`: the screen, which offers the line. `on(w)`: a word. `state(s)`: 'waiting' | 'on' | 'away' | 'trying' | 'gone' (and why). */
    constructor(code, { host = false, on, state, keep = null }) {
        Object.assign(this, { code, host, on, state, ready: false, rtt: null, times: [], heard: now(), parts: {}, closed: false });
        this.link = new Link(code, { keep, on: m => this._room(m), lost: (how, why) => { this.ready = false; if (this.straight) return; this.state(how === 'gone' ? 'gone' : 'trying', why); } });
        this.clock = setInterval(() => this._beat(), PHONE.ping * 1000);
    }
    /** Their own line is up. */
    get straight() { return this.sure?.readyState === 'open'; }
    get up() { return this.straight || (this.ready && this.link.up); }
    send(w) { if (this.straight) this.sure.send(JSON.stringify(w)); else if (this.ready) this.link.send({ x: w }); }
    toss(w) { if (this.fast?.readyState === 'open') { if (this.fast.bufferedAmount < 4000) this.fast.send(JSON.stringify(w)); } else this.send(w); }
    get gap() { return PHONE.stick[this.straight ? 0 : 1]; }
    // The referee's words: get to where it passes ours on, whatever it takes.
    _room(m) {
        if (!m || typeof m !== 'object') return;
        if (Array.isArray(m.x)) return this._word(m.x);
        const pick = () => { this.phase = 'pick'; this.ready = false; this.link.send({ k: 'pick', els: ['fire'], ready: true }); }, again = () => { this.ready = false; this.link.send({ k: 'again' }); };
        if (m.k === 'seat') { this.ready = false; this.phase = m.phase; if (m.phase === 'fight') { if (m.other) this._met(); else this.state('away'); } else if (m.phase === 'pick') pick(); else if (m.phase === 'over' && m.other) again(); else this.state('waiting'); }
        else if (m.k === 'pick') pick(); else if (m.k === 'round') { this.phase = 'fight'; this._met(); }
        else if (m.k === 'score') { if (m.over) { this.phase = 'over'; again(); } else pick(); }
        else if (m.k === 'other') {
            if (m.here) { if (this.phase === 'fight') this._met(); else if (this.phase === 'over') again(); }
            else { this.ready = false; if (m.left) this._unline(); if (!this.straight) this.state('away', m.left ? 'left' : ''); }
        }
    }
    _met() { this.ready = true; this.heard = now(); this.state('on'); if (this.host && !this.straight) this._offer(); }
    _word(w) {
        this.heard = now(); const k = w[0]; if (typeof k !== 'string') return;
        if (k === '$p') return this.toss(['$q', w[1]]);
        if (k === '$q') { const t = now() * 1000 - w[1]; if (t >= 0 && t < 5000) { this.times.push(t); if (this.times.length > 7) this.times.shift(); this.rtt = [...this.times].sort((a, b) => a - b)[this.times.length >> 1]; } return; }
        if (k[0] === '$') return this._hand(w);
        this.on(w);
    }
    // (a line that has gone dead says so only after half a minute: with nothing on it for a while, back to the server)
    _beat() {
        if (this.closed) return; if (this.straight && this.quiet > PHONE.dead && this.ready && this.link.up) { this._unline(); this.times = []; this.tried = now(); }
        if (this.up) this.toss(['$p', Math.round(now() * 10000) / 10]); if (this.host && this.ready && !this.straight && now() - (this.tried || 0) > PHONE.again) this._offer();
    }
    /** s since the last word. */
    get quiet() { return now() - this.heard; }

    // ---- a line of their own ------------------------------------------------------------------------------------------
    _line() {
        this._unline(); const C = window.RTCPeerConnection; if (!C) return null; let pc; try { pc = new C({ iceServers: [{ urls: PHONE.ice }] }); } catch (e) { return null; }
        this.pc = pc; pc.onicecandidate = e => { if (e.candidate && pc === this.pc) this._part('i', JSON.stringify(e.candidate)); };
        pc.onconnectionstatechange = () => { if (pc !== this.pc) return; if (['failed', 'closed'].includes(pc.connectionState)) { this._unline(); this.times = []; if (!this.ready) this.state('trying'); } };
        return pc;
    }
    _channel(c) { const which = c.label === 'fast' ? 'fast' : 'sure'; this[which] = c; c.onmessage = e => { try { const w = JSON.parse(e.data); if (Array.isArray(w)) this._word(w); } catch (x) { /* not a word */ } }; c.onopen = () => { if (which === 'sure') { this.offers = 0; this.times = []; this.state('on'); } }; c.onclose = () => { if (this[which] === c) { this[which] = null; this.times = []; } }; }
    async _offer() {
        this.tried = now(); if ((this.offers = (this.offers || 0) + 1) > 5) return; const pc = this._line(); if (!pc) return;
        try { this._channel(pc.createDataChannel('sure')); this._channel(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); if (pc === this.pc) this._part('o', pc.localDescription.sdp); } catch (e) { this._unline(); }
    }
    // The server takes no word longer than 1500: a long one goes in pieces, always by the server.
    _part(k, text) { const n = Math.ceil(text.length / PHONE.piece), id = this.ids = (this.ids || 0) + 1; for (let i = 0; i < n; i++) this.link.send({ x: [`$${k}`, id, i, n, text.slice(i * PHONE.piece, (i + 1) * PHONE.piece)] }); }
    async _hand([k, id, i, n, piece]) {
        if (!(n > 0 && n < 12 && i >= 0 && i < n) || typeof piece !== 'string') return; const P = this.parts[k + id] ||= { got: 0, all: [] }; if (P.all[i] === undefined) { P.all[i] = piece; P.got++; } if (P.got < n) return; delete this.parts[k + id]; const text = P.all.join('');
        try {
            if (k === '$o' && !this.host) { const pc = this._line(); if (!pc) return; pc.ondatachannel = e => this._channel(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: text }); await pc.setLocalDescription(await pc.createAnswer()); this._part('a', pc.localDescription.sdp); await this._late(); }
            else if (k === '$a' && this.host && this.pc) { await this.pc.setRemoteDescription({ type: 'answer', sdp: text }); await this._late(); }
            else if (k === '$i') { const c = JSON.parse(text); if (this.pc?.remoteDescription) await this.pc.addIceCandidate(c); else (this.early ||= []).push(c); }
        } catch (e) { /* then by the server, as before */ }
    }
    async _late() { for (const c of (this.early || []).splice(0)) try { await this.pc.addIceCandidate(c); } catch (e) { /* one way fewer */ } }
    _unline() { const pc = this.pc; this.pc = this.sure = this.fast = null; this.early = []; try { pc?.close(); } catch (e) { /* closed already */ } }
    close() { if (this.closed) return; this.closed = true; clearInterval(this.clock); this._unline(); this.link.close(); }
}
