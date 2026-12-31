// ============================================================
// BIZ — where the game meets the code it shares with CLAW's other games (src/biz)
// ============================================================
//
//   boot(search)      once, when the first screen is up: sharing, private player counts, saves moving house, the Host Pass
//   mark(what)        a number for the counts: 'first' (you began to play) 'finish' (a match, a tournament, the story) 'room' 'join' 'share'
//   shareBtn(r, cls)  a Share button for a result: { title, big, line, play: 'arena' | 'tournament' | 'duel' | 'two' }, or null when sharing is off
//   dressRoom(o)      an online room in the look its host chose, and the host's panel. Nothing at all while SITE.on.pass is off
//
// None of it is needed to play. It is loaded once the game is on screen, and if it can't be, only it is missing.
// ============================================================
import { SITE } from '../site.js';
import { homeLink, playLink } from '../biz/address.js';

let count = null, share = null, room = null; const early = [];
export const mark = what => { if (count) count.mark(what); else if (early.length < 40) early.push(what); };
function said(text) { document.querySelector('.biz-said')?.remove(); const d = document.createElement('div'); d.className = 'biz-said'; d.setAttribute('role', 'status'); d.textContent = text; document.body.append(d); setTimeout(() => d.remove(), 2600); }
async function _share() {
    if (!SITE.on.share) return null;
    if (!share) { const S = await import('../biz/share.js'); S.setup({ say: said, look: { back: '#17110d', ink: '#f4ecdc', bright: '#ffb347', font: 'Nunito, system-ui, sans-serif', head: 'Nunito, system-ui, sans-serif' }, onShared: () => mark('share') }); share = S; }
    return share;
}
export function shareBtn(r, cls = '') {
    if (!SITE.on.share || !share) return null;
    return share.button({ line: 'Can you beat that?', ...r, link: r.play && SITE.on.links ? playLink(r.play, 'share') : homeLink('share') }, { cls: `share-btn ${cls}` });
}
let drawn = null;       // a room drawn before the Host Pass had loaded gets it as soon as it has
export function dressRoom(o) { drawn = o; if (room) room.dressRoom(o); }

export function boot(search) {
    const go = async () => {
        try { await _share(); } catch (e) { /* no Share buttons, and nothing else missing */ }
        try { if (SITE.on.counts && SITE.counts) { const C = await import('../biz/count.js'); C.start(search); count = C; early.splice(0).forEach(C.mark); } else { count = { mark() {} }; early.length = 0; } } catch (e) { /* not counted */ }
        try { if (SITE.on.pass && (await import('../biz/pass.js')).on()) { room = await import('./PassRoom.js'); if (drawn?.box?.isConnected) room.dressRoom(drawn); } } catch (e) { /* rooms work without it */ }
        try { if (SITE.on.move) (await import('../biz/handoff.js')).leave(); } catch (e) { /* the old address stays the game */ }
    };
    if (globalThis.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1200);
}
/** Saves brought from the game's old address go in place before anything reads them (src/biz/handoff.js; off until SITE.on.move). */
export async function arrived() { if (/[#&]save=/.test(location.hash)) try { await (await import('../biz/handoff.js')).arrive(); } catch (e) { /* nothing came */ } }
