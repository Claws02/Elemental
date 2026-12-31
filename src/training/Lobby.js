// ============================================================
// LOBBY — what is on screen round an online duel: the code, the picks, the score
// ============================================================
//
//   home      make a room, or type a friend's code
//   lobby     the code, and a link to send; waiting for them
//   pick      one of your sets, its elements and its moves (D-049), and your look: hidden from the other until both are ready
//   over      who won; again, or leave
//   gone      the line is closed, and why
//
// Versus.js does the work; this draws where it is and says what was touched.
// ============================================================
import { DUEL, NET } from '../data/net.js';
import { address, invite, newRoom, seat, status } from '../net/Link.js';
import { btn as key, elementPicker, press } from './Setup.js';
import { setsRow } from './MySet.js';
import { elementsOf } from './Motions.js';
import { changed, homeOf } from './Sets.js';
import * as Biz from '../ui/Biz.js';

const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const OFF = {
    off: 'Online duels aren\u2019t set up in this version yet. Bots don\u2019t mind.', full: 'That\u2019s all the online duels for today. More open at midnight UTC; the bots are always in.', busy: 'So many are playing today that the servers are full. They open again at midnight UTC; the bots are always in.',
    down: 'Can\u2019t reach the duel server. Check the connection and try again.',
};
const GONE = {
    down: OFF.down, none: 'There is no room with that code. Rooms close after 40 minutes.', full: 'There are two in that room already.', version: 'One of you has an older version of the game: both reload the page.',
    time: 'The room has been open for 40 minutes, and closed. Make another.', elsewhere: 'You joined from somewhere else.', cut: 'The line was closed: something went wrong with it.',
};
const WHY = { beaten: '', time: 'Time ran out: more health left wins.', silent: 'The other one stopped answering.', gone: 'The other one lost the line.', late: 'The other one never chose.', left: 'The other one left.' };

export class Lobby {
    constructor(versus) {
        this.v = versus;
        this.root = el('div', 'hud-menu tr-lobby');
        this.root.innerHTML = '<div class="panel"><h2>Online duel</h2><div class="items"></div></div>';
        this.root.onpointerdown = e => e.stopPropagation();
        this.said = el('div', 'tr-line'); this.said.setAttribute('role', 'status');
        document.getElementById('hud').append(this.root, this.said);
        this.items = this.root.querySelector('.items');
        this.ui = {}; this.away = false;
        this.asked = new URLSearchParams(location.search).get('join')?.toUpperCase() || '';
        if (!NET.code.test(this.asked)) this.asked = '';
    }
    show(view, why = '') {
        this.view = view; this.why = why;
        // In My moves or My look: a friend coming in, or the line coming back, doesn't take that away. Anything else does.
        if (this.away && !['lobby', 'pick'].includes(view)) this._back();
        if (!view) return this.hide();
        this.root.classList.toggle('on', !this.away); this.draw(); if (view === 'home') this._look();
    }
    hide() { this.view = null; this.root.classList.remove('on'); }
    /** To My moves (`moves`) or My look (`dress`), and back here. Whoever goes there isn't ready. */
    _go(where) {
        this.away = true; this.root.classList.remove('on');
        this.v.stir();
        this.v.a.panel.setup[where](() => { this.away = false; if (this.view) { this.root.classList.add('on'); this.draw(); } });
    }
    _back() { this.away = false; const S = this.v.a.panel.setup; S.after = null; S.close(); }
    /** A word over the fight, or null. */
    line(text, low = false) { this.said.textContent = text || ''; this.said.classList.toggle('on', !!text); this.said.classList.toggle('low', low); }
    // A link with a code goes straight in: its room is there already, and a phone still busy loading may be slow to ask. Otherwise: is it open today?
    async _look() {
        if (this.asked && address()) { const c = this.asked; this.asked = ''; Biz.mark('join'); return this.v.join(c); }
        this.state = this.state === 'open' ? 'open' : null;
        const s = await status();
        if (this.view !== 'home') return;
        this.state = s;
        this.draw();
    }
    draw() {
        if (!this.view) return;
        const V = this.v, note = s => el('div', 'note', s), big = s => el('div', 'big', s), label = s => el('div', 'label', s);
        const btn = (text, sub, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; if (sub) b.append(el('small', '', sub)); b.onclick = e => { e.stopPropagation(); fn(b); }; return b; };
        const close = btn('Back to the arena', '', () => V.link ? V.leave() : this.hide());
        // Your moves and your look, from here.
        const mine = () => { const n = changed(V.a.sets[V.a.slot], V.a.set.element), row = el('div', 'tr-few'); row.append(key(n ? `My moves (${n})` : 'My moves', '', () => this._go('moves'), 'tr-own'), key('My look', '', () => this._go('dress'), 'tr-own')); return row; };
        const score = `${V.score[V.seat]} : ${V.score[1 - V.seat]}`;
        const views = {
            home: () => {
                if (!this.state) return [note('Looking for the server…'), close];
                if (this.state !== 'open') return [note(OFF[this.state]), ...(this.state === 'down' ? [btn('Try again', '', () => this.show('home'))] : []), close];
                const code = Object.assign(el('input', 'code'), { maxLength: 5, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
                code.setAttribute('aria-label', 'Your friend\u2019s code');
                const go = btn('Join', '', () => { if (NET.code.test(code.value)) { Biz.mark('join'); V.join(code.value); } else why.textContent = 'Five letters and numbers, without vowels, 0, 1 or L.'; }), why = note('');
                code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
                code.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); };
                const was = seat();
                return [...(was ? [btn(`Back into ${was.code}`, 'the room you were in', () => V.join(was.code), 'primary')] : []), btn('Make a room', 'and send a friend the code', async b => { b.disabled = true; try { const c = await newRoom(); Biz.mark('room'); if (this.view === 'home') V.join(c); } catch (e) { this.state = e.message; this.draw(); } }, 'primary'), label('Or a friend\u2019s code'), code, go, why, close];
            },
            joining: () => [note('Going in…'), close],
            lobby: () => {
                const link = invite('join', V.code);
                return [...(this.why === 'left' ? [note('They left. The room is still open.')] : []), label('Your room'), big(V.code), btn('Send the link', 'they open it, and they\u2019re in', async b => {
                    try { if (navigator.share) await navigator.share({ title: 'Elemental: a duel', url: link }); else { await navigator.clipboard.writeText(link); b.firstChild.textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') b.firstChild.textContent = link; }
                }, 'primary'), note('Waiting for the other one… Meanwhile:'), mine(), close];
            },
            pick: () => {
                const A = V.a, L = V.last && !V.last.over && V.score.some(Boolean) ? V.last : null;
                return [...(V.score.some(Boolean) || V.last && !V.last.over ? [big(score)] : [note(`Best of three: first to ${DUEL.wins}.`)]), ...(L && WHY[L.why] ? [note(WHY[L.why])] : []),
                    setsRow(A, { btn: key, press }, () => { this.ui = {}; this.draw(); }), elementPicker(A.set.element, m => { A.choose('element', m); this.draw(); }, { ui: this.ui, redraw: () => this.draw(), home: homeOf(A.sets[A.slot], A.set.element) }), mine(),
                    btn(V.ready ? 'Ready: tap to change' : 'Ready', '', () => { V.pick(elementsOf(A.set.element), !V.ready); this.draw(); }, V.ready ? 'on' : 'primary'),
                    note(!V.other ? 'They have lost the line. Waiting for them…' : V.theirs ? 'They are ready.' : 'They are choosing. You see each other\u2019s choices when the round begins.'), btn('Leave', '', () => V.leave())];
            },
            over: () => [big(score), label(V.score[V.seat] > V.score[1 - V.seat] ? 'You win the duel' : 'They win the duel'), ...(WHY[V.last?.why] ? [note(WHY[V.last.why])] : []),
                ...(V.other ? [btn('Again', 'another best of three', () => V.again(), 'primary')] : [note('They have gone.')]), Biz.shareBtn({ title: 'ELEMENTAL \u00b7 Online duel', big: V.score[V.seat] > V.score[1 - V.seat] ? `I won ${score}` : `Beaten, ${score}`, line: 'Fight me next?', play: 'duel' }), btn('Leave', '', () => V.leave())],
            gone: () => [note(GONE[this.why] || GONE.down), btn('Try again', '', () => this.show('home'), 'primary'), close],
        };
        this.items.replaceChildren(...views[this.view]().filter(Boolean));
        Biz.dressRoom({ box: this.root.querySelector('.panel'), at: ['lobby', 'pick'].includes(this.view) ? this.items : null, room: V.code, host: V.seat === 0, pass: V.link ? V.pass : null, send: p => V.link?.send({ k: 'pass', pass: p }) });
    }
    dispose() { this.root.remove(); this.said.remove(); }
}
