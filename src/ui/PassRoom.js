// ============================================================
// PASS ROOM — the Host Pass in an online room: a name, a colour and something to wear, for everybody in it (looks only: biz/pass.js)
// ============================================================
//
// Loaded only while SITE.on.pass, and never in the app. The host's phone sends { note, look } to the room; the server carries it without
// reading it; every phone checks the note itself before it shows anything. A server from before this ignores it, and the room is a plain one.
// ============================================================
import * as Pass from '../biz/pass.js';
import * as P from '../biz/passroom.js';

let look = null, heard = '', panel = null, of = '', turn = 0, last = null;
/** `box`: what is coloured · `at`: where the name and the host's panel go, or null on screens that have no place for them · `pass`: what the room was told */
export function dressRoom(o) {
    last = o; const { box, at, room, host, pass, send } = o, key = pass ? room + JSON.stringify(pass) : '';
    if (key !== heard) { heard = key; look = null; const mine = ++turn; if (pass) P.seen(pass, room).then(l => { if (mine === turn && l) { look = l; paint(last); } }); }
    if (of !== (host && room || '')) { of = host && room || ''; panel = of ? P.panel({ room, changed: send, cls: { box: 'tr-group', head: 'label', go: 'primary', quiet: '', field: 'code' } }) : null; }
    if (at && panel) at.append(panel);
    paint(o);
}
function paint({ box, at }) {
    P.dress(box, look); box.querySelector('.room-name')?.remove(); if (look?.name && at) { const t = document.createElement('p'); t.className = 'room-name'; P.greet(t, look); at.prepend(t); }
    for (const d of box.querySelectorAll('.tr-place:not(.free) b')) { d.querySelector('.biz-wear')?.remove(); const w = look && Pass.wearing(look.wear); if (w) { w.style.cssText = 'width:26px;height:26px;vertical-align:-6px;margin-right:6px;overflow:visible'; d.prepend(w); } }
}
