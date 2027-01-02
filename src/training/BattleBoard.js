// ============================================================
// BATTLE BOARD — a battle's screens: who is in it, and how it stands between you and each of them (Battle.js, D-068)
// ============================================================
//
//   home      how it goes, in a line; your moveset; how good the computer's are; begin. Or with friends
//   friends   a name, a room of your own, or somebody's code (Board.js)
//   lobby     the code and a link to it, and who has come; whoever made it says what is different, and begins
//   result    where you came · all eight · you and whoever got you most · what is different next, chosen by whoever came last · go again
//   gone      the line is closed, and why (Board.js)
//
// The result is the next round's first screen: nothing on it has to be closed, and one touch begins.
// ============================================================
import { SKILL } from '../data/training.js';
import { TWIST } from '../data/battle.js';
import { FRAY, placeOf, standing, TWISTS } from '../net/Fray.js';
import { named } from '../net/Cup.js';
import { invite } from '../net/Link.js';
import * as Biz from '../ui/Biz.js';
import { Board } from './Board.js';
import { el } from './Draw.js';
import { setsRow } from './MySet.js';
import { battles } from './Record.js';
import { btn, press } from './Setup.js';
import { nth } from './Score.js';
import { colourOf } from './Battle.js';

const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

export class BattleBoard extends Board {
    get kind() { return 'battle'; }
    get what() { return { title: 'Battle', share: 'Elemental: a battle', old: 'Battles with friends open soon. Alone, it always works.', full: 'That battle is full: eight are in it.', says: `Up to ${FRAY.seats} of you. The computer fills the places nobody takes, and anybody can come in later, in the middle of a round too.` }; }
    _skills() { const T = this.T, seg = el('div', 'seg'); for (const k of ['easy', 'normal', 'hard']) seg.append(press(btn(SKILL[k].name, '', () => { T.skill = k; this.draw(); }), T.skill === k)); return seg; }
    _home() {
        const T = this.T, R = T.a.record, says = battles(R.battle), owed = R.owed.find(q => q.lost > q.got), past = el('small', 'tr-past', says);
        return [this._head('Battle', past), el('p', 'tr-rule', 'Up to eight at once, everybody for themselves. Bring somebody down, and you score the number over their head. Nobody is ever out.'),
            owed && el('p', 'tr-next', `${owed.name} has got you ${times(owed.lost)}, and you ${owed.got ? `got ${owed.name} ${times(owed.got)}` : `never got ${owed.name}`}.`),
            this._yours(), this._foot(btn('Back', '', () => T.exit(), 'tr-quiet'), this._skills(), btn('With friends', '', () => this.show('friends')), btn('Begin', '', () => T.alone(), 'primary'))];
    }
    /** What is different in a round: one of these. `fn(k)`: a touch chooses; without it, they are only shown. */
    _twists(keys, on, fn) {
        const d = el('div', 'tr-twists'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'What is different in the round');
        for (const k of keys) { const b = press(btn(TWIST[k].name, TWIST[k].says, () => fn(k)), k === on); b.dataset.twist = k; d.append(b); } return d;
    }
    _lobby(S, T) {
        const places = el('div', 'tr-places'), host = S.host === S.you, n = S.seats.filter(Boolean).length;
        for (const [i, p] of S.seats.entries()) { const d = el('div', `tr-place${p ? '' : ' free'}${i === S.you ? ' you' : ''}`); if (p) d.style.setProperty('--who', colourOf(i)[0]); d.append(el('b', '', p ? i === S.you ? named(p.name) ? `${named(p.name)} (you)` : 'You' : named(p.name) || `Player ${i + 1}` : T.fill || !host ? 'the computer' : 'empty')); places.append(d); }
        const fill = press(btn('Computer fighters', '', () => { T.fill = !T.fill; this.draw(); }), T.fill); fill.setAttribute('aria-label', 'Computer fighters fill the empty places');
        return [this._head('Your room'), this._code(), this._group('Who is in', n > 1 ? `${n} of you. More can come in at any time` : 'you can begin, and they can come in later', places), host && this._twists(TWISTS, T.twist, k => { T.twist = k; this.draw(); }), this._yours(),
            this._foot(this._leave(), host ? this._skills() : el('div', 'note', 'Whoever made the room begins.'), host && n > 1 && fill, host && btn('Begin', '', () => T.start(), 'primary'))];
    }
    _code() {
        const link = invite('battle', this.T.code), top = el('div', 'tr-codeline');
        top.append(el('span', 'big', this.T.code), btn('Send the link', '', async b => { try { if (navigator.share) await navigator.share({ title: this.what.share, url: link }); else { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = link; } })); return top;
    }
    // Between you and one of them: whoever got you most, this round; or whom you got most.
    _between(S, T) {
        const me = S.you, all = S.seats.map((p, i) => i).filter(i => i !== me && S.seats[i]), most = f => all.reduce((a, b) => f(b) > f(a) ? b : a, all[0]), by = most(i => S.met[i][me] * 10 - S.met[me][i]), of = most(i => S.met[me][i]), got = all.length && S.met[by][me], i = got ? by : of, box = el('div', 'tr-nextup tr-between');
        if (!all.length || (!got && !S.met[me][of])) return null;
        const p = T.seatOf(i), [mine, theirs] = [S.met[me][i], S.met[i][me]], E = T.a.record.even[named(p.name)], t = el('div'); this._pic(p.look, box);
        t.append(el('b', '', theirs ? `${p.name} got you ${times(theirs)}` : `You got ${p.name} ${times(mine)}`), el('span', '', theirs ? mine ? `You got ${p.name} ${times(mine)}.` : `You haven\u2019t got ${p.name} yet.` : `${p.name} never got you.`), ...(E && E[0] + E[1] > mine + theirs ? [el('small', '', `Since you first met: you ${E[0]}, ${p.name} ${E[1]}`)] : []));
        box.append(t); return box;
    }
    _result(S, T) {
        const me = S.seats[S.you], place = placeOf(S, S.you), tie = S.seats.some((p, i) => p && i !== S.you && placeOf(S, i) === place), rows = el('div', 'tr-ranks'), choose = S.picker === S.you, who = S.seats[S.picker] && T.seatOf(S.picker).name;
        for (const i of standing(S)) {
            const p = S.seats[i], d = el('div', `tr-rank${i === S.you ? ' you' : ''}`), n = placeOf(S, i); d.style.setProperty('--who', colourOf(i)[0]);
            d.append(el('i', '', String(n)), el('b', '', i === S.you ? 'You' : T.seatOf(i).name), el('span', '', i === S.you ? p.best > 1 ? `${p.best} in a row at best` : '' : `you ${S.met[S.you][i]}, them ${S.met[i][S.you]}`), el('em', '', String(p.score))); rows.append(d);
        }
        const right = el('div', 'tr-after'), others = S.seats.filter((p, i) => p?.here && i !== S.you), next = el('section', 'tr-group'), h = el('h3', '', 'Next round'), said = choose ? others.length ? 'you came last of you all, so you choose' : 'you choose' : `${who} came last, and chooses`;
        h.append(el('small', '', said)); next.append(h, this._twists(choose ? S.offer : [S.next], S.next, k => choose && T.choose(k)));
        right.append(...[this._between(S, T), next, setsRow(T.a, { btn, press }, () => this.draw(), true)].filter(Boolean));
        this.go = T.ready ? btn('Waiting for the others\u2026', '', () => { T.pick(false); this.draw(); }, 'on') : btn('Go again', '', () => { T.pick(true); if (this.view === 'result') this.draw(); }, 'primary'); this.goes = null;
        const head = this._head(place === 1 ? tie ? 'You share first place' : 'You won' : `${nth(place)} of ${standing(S).length}`, el('small', 'tr-past', `${me.score} ${me.score === 1 ? 'point' : 'points'}, ${me.falls ? `down ${times(me.falls)}` : 'never down'}`), T.link && el('small', 'tr-past tr-room', `Room ${T.code}`));
        return [head, rows, right, this._foot(this._leave(), btn('My moves', '', () => this._go('moves'), 'tr-own'), Biz.shareBtn({ title: 'ELEMENTAL \u00b7 Battle', big: place === 1 ? `Won with ${me.score}` : `${nth(place)} with ${me.score}`, line: 'Come and take it from me.', play: 'battle' }, 'tr-quiet2'), this.go)];
    }
    _head(title, ...more) { return super._head(title, ...more.filter(Boolean)); }
    /** Between two rounds with friends: how long till the next one begins without whoever isn't ready. */
    tick(t) {
        const T = this.T, S = T.S; if (this.view !== 'result' || !T.link || !S || !this.go?.isConnected) return;
        const left = Math.max(0, Math.ceil(FRAY.ready - (t - T.at))); if (left === this.goes) return; this.goes = left;
        this.go.textContent = T.ready ? left ? `Waiting for the others, ${left} s` : 'Beginning\u2026' : left ? `Go again, ${left} s` : 'Go again';
    }
}
