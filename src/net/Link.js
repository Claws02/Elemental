// ============================================================
// LINK — the line to the online duel's server: a room's code, a socket, and coming back when it drops
// ============================================================
//
// Knows nothing of the game: messages in (`on`), messages out (`send`), and
// what became of the line (`lost`: 'trying' | 'gone', and why).
// The server is data/net.js NET.url. For the tests, ?server= may name one on
// this machine, and only on this machine: a link must not send anyone elsewhere.
// ============================================================
import { NET } from '../data/net.js';

export function address() {
    const s = new URLSearchParams(location.search).get('server');
    return s && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(s) ? s : NET.url;
}
/** Is there room today? → 'open' | 'full' | 'off' (not set up) | 'down' */
export async function status() {
    if (!address()) return 'off';
    try { const r = await fetch(address() + '/status', { cache: 'no-store', signal: AbortSignal.timeout(20000) }); return r.ok ? (await r.json()).open ? 'open' : 'full' : 'down'; } catch (e) { return 'down'; }
}
/** A new room → its code. Throws 'full' or 'down'. */
export async function newRoom() {
    let r; try { r = await fetch(address() + '/new', { method: 'POST', signal: AbortSignal.timeout(20000) }); } catch (e) { throw new Error('down'); }
    const m = await r.json().catch(() => ({}));
    if (m.full) throw new Error('full');
    if (!NET.code.test(m.code || '')) throw new Error('down');
    return m.code;
}

// Why the server closed the line for good. Any other close, an ordinary one too, is a line that dropped: we say goodbye ourselves.
const FINAL = { 1007: 'cut', 1008: 'cut', 4001: 'time', 4002: 'elsewhere', 4004: 'none', 4009: 'full', 4010: 'version' };

// Your seat, kept for this tab, so a page reloaded in the middle of a duel gets it back.
const KEY = 'elemental.duel';
const _keep = v => { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch (e) { /* no storage: no coming back after a reload */ } };
/** The room this tab was last in, if it never said goodbye: { code, token } */
export function seat() { try { const s = JSON.parse(sessionStorage.getItem(KEY)); return NET.code.test(s?.code || '') ? s : null; } catch (e) { return null; } }

export class Link {
    constructor(code, { on, lost }) { Object.assign(this, { code, on, lost, token: seat()?.code === code ? seat().token : '', tries: 0, done: false }); this._open(); }
    get up() { return this.ws?.readyState === 1; }
    _open() {
        const ws = this.ws = new WebSocket(`${address().replace(/^http/, 'ws')}/room/${this.code}?v=${NET.v}${this.token ? `&t=${encodeURIComponent(this.token)}` : ''}`);
        ws.onmessage = e => {
            if (ws !== this.ws || this.done) return;
            let m; try { m = JSON.parse(e.data); } catch (_) { return; }
            if (m?.k === 'seat') { this.token = m.token; this.tries = 0; _keep({ code: this.code, token: m.token }); }
            this.on(m);
        };
        ws.onclose = e => {
            if (ws !== this.ws || this.done) return;
            const why = FINAL[e.code];
            // Never been in, or tried enough: that's that.
            if (why || !this.token && this.tries >= 2 || this.tries >= NET.again.length) { this.done = true; if (why) _keep(null); this.lost('gone', why || 'down'); return; }
            this.lost('trying');
            this.t = setTimeout(() => this._open(), NET.again[this.tries++] * 1000);
        };
    }
    send(m) { if (this.up) this.ws.send(JSON.stringify(m)); }
    close() { if (this.done) return; _keep(null); this.send({ k: 'bye' }); this.done = true; clearTimeout(this.t); this.ws.close(1000); }
}
