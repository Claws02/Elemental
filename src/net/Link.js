// ============================================================
// LINK — the line to the online duel's server: a room's code, a socket, and coming back when it drops
// ============================================================
//
// Knows nothing of the game: messages in (`on`), messages out (`send`), and
// what became of the line (`lost`: 'trying' | 'gone', and why).
// The server is data/net.js NET.url. For the tests, ?server= may name one on
// this machine, and only on this machine: a link must not send anyone elsewhere.
// ============================================================
import { native } from '../core/Keep.js';
import { NET } from '../data/net.js';

/** What to send a friend. The app's own address means nothing outside it, so from there it is the website's: they play in the browser. */
export const invite = (what, code) => `${native() ? NET.web : location.origin + location.pathname}?scene=${what === 'battle' ? 'battle' : 'training'}&${what}=${code}`;
export function address() {
    const s = new URLSearchParams(location.search).get('server');
    return s && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(s) ? s : NET.url;
}
/** Is there room today? → 'open' | 'full' | 'busy' | 'off' (not set up) | 'down' | 'old' (`kind`, 'cup' or 'battle': the server there doesn't have those yet) */
export async function status(kind = '') {
    if (!address()) return 'off';
    try { const r = await fetch(address() + '/status', { cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (!r.ok) return 'down'; const m = await r.json(); return kind && !m[kind] ? 'old' : m.open ? 'open' : 'full'; } catch (e) { return away(); }
}
/** No answer we may read. If something is there all the same, it is Cloudflare saying that the whole account's day is used up (error 1027): 'busy'. */
async function away() { try { await fetch(address() + '/status', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(8000) }); return 'busy'; } catch (e) { return 'down'; } }
/** A new room → its code. `kind`: 'duel', a tournament's ('cup') or a battle's ('battle'). Throws 'full', 'busy' or 'down'. */
export async function newRoom(kind = 'duel') {
    let r; try { r = await fetch(address() + (kind === 'duel' ? '/new' : `/new?${kind}=1`), { method: 'POST', signal: AbortSignal.timeout(20000) }); } catch (e) { throw new Error(await away()); }
    const m = await r.json().catch(() => ({}));
    if (m.full) throw new Error('full');
    if (!NET.code.test(m.code || '')) throw new Error('down');
    return m.code;
}

// Why the server closed the line for good. Any other close, an ordinary one too, is a line that dropped: we say goodbye ourselves.
const FINAL = { 1007: 'cut', 1008: 'cut', 4001: 'time', 4002: 'elsewhere', 4004: 'none', 4009: 'full', 4010: 'version', 4011: 'kind' };

// Your seat, kept for this tab, so a page reloaded in the middle of a duel gets it back.
const KEY = kind => `elemental.${kind}`;
const _keep = (v, kind) => { try { if (v) sessionStorage.setItem(KEY(kind), JSON.stringify(v)); else sessionStorage.removeItem(KEY(kind)); } catch (e) { /* no storage: no coming back after a reload */ } };
/** The room this tab was last in, if it never said goodbye: { code, token } */
export function seat(kind = 'duel') { try { const s = JSON.parse(sessionStorage.getItem(KEY(kind))); return NET.code.test(s?.code || '') ? s : null; } catch (e) { return null; } }

export class Link {
    /** `keep`: the name its seat is kept under in this tab; null: not kept (a screen has two of these at once: Peer.js). */
    constructor(code, { on, lost, cup = false, kind = cup ? 'cup' : 'duel', keep = kind }) { const was = keep && seat(keep); Object.assign(this, { code, on, lost, kind, keep, token: was?.code === code ? was.token : '', tries: 0, done: false }); this._open(); }
    get up() { return this.ws?.readyState === 1; }
    // (only our own: somebody may be in the next room already)
    _forget() { if (this.keep && seat(this.keep)?.code === this.code) _keep(null, this.keep); }
    _open() {
        const ws = this.ws = new WebSocket(`${address().replace(/^http/, 'ws')}/room/${this.code}?v=${NET.v}${this.kind === 'duel' ? '' : `&${this.kind}=1`}${this.token ? `&t=${encodeURIComponent(this.token)}` : ''}`);
        ws.onmessage = e => {
            if (ws !== this.ws || this.done) return;
            let m; try { m = JSON.parse(e.data); } catch (_) { return; }
            if (m?.token) { this.token = m.token; this.tries = 0; this.keep && _keep({ code: this.code, token: m.token }, this.keep); }
            this.on(m);
        };
        ws.onclose = e => {
            if (ws !== this.ws || this.done) return;
            const why = FINAL[e.code];
            // Never been in, or tried enough: that's that.
            if (why || !this.token && this.tries >= 2 || this.tries >= NET.again.length) { this.done = true; if (why) this._forget(); this.lost('gone', why || 'down'); return; }
            this.lost('trying');
            this.t = setTimeout(() => this._open(), NET.again[this.tries++] * 1000);
        };
    }
    send(m) { if (this.up) this.ws.send(JSON.stringify(m)); }
    close() { if (this.done) return; this._forget(); this.send({ k: 'bye' }); this.done = true; clearTimeout(this.t); this.ws.close(1000); }
}
