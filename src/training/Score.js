// ============================================================
// SCORE — what a battle says while it is on (Battle.js, D-068)
// ============================================================
//
//   at the top, in one line: the time · you, and your place · whoever leads, or is next behind you
//   under it, one line of news at a time: who got whom
//   over everybody's head, beside their name: what you get for bringing them down. In gold, whoever brought you down last
//
// Nothing of it is over the middle of the field. It reads what the referee last said (Battle.S) and keeps nothing of its own.
// ============================================================
import { SHOW } from '../data/battle.js';
import { FRAY, placeOf, standing, worth } from '../net/Fray.js';
import { colourOf } from './Battle.js';
import { el } from './Draw.js';

const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
/** '2:05' */
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const nth = n => NTH[n] || `${n}th`;

export class Score {
    constructor(B) {
        this.B = B; this.root = el('div', 'tr-score'); this.acc = 0; this.news = []; this.newsT = 0;
        this.root.innerHTML = '<div class="tr-tally"><b class="time"></b><span class="you"></span><span class="other"></span></div><div class="tr-news" role="status"></div><div class="tr-downin" role="status"><b></b><span></span></div>';
        const $ = s => this.root.querySelector(s); this.time = $('.time'); this.you = $('.you'); this.other = $('.other'); this.line = $('.tr-news'); this.back = $('.tr-downin');
        B.a.panel.root.append(this.root);
    }
    show(on) { this.root.classList.toggle('on', on); if (!on) { this.news = []; this.newsT = 0; this.line.classList.remove('on'); this.down(0); } }
    /** News that isn't about you: one line, in its turn; what has waited too long is never said. */
    tell(text) { this.news.push(text); if (this.news.length > 2) this.news.shift(); }
    /** You scored. */
    mark() { this.you.classList.remove('up'); void this.you.offsetWidth; this.you.classList.add('up'); }
    /** You are down, and back in `secs`. 0: you are back. */
    down(secs) { this.downT = secs; this.back.classList.toggle('on', secs > 0); }
    update(dt) {
        if (this.downT > 0) { this.downT -= dt; const n = Math.max(1, Math.ceil(this.downT)); if (n !== this.said) { this.said = n; this.back.firstChild.textContent = String(n); this.back.lastChild.textContent = 'and you are back'; } }
        if ((this.newsT -= dt) <= 0) { const q = this.news.shift(); this.line.classList.toggle('on', !!q); if (q) { this.line.textContent = q; this.newsT = SHOW.tell + 0.6; } else this.newsT = 0.2; }
        if ((this.acc += dt) < 0.1) return; this.acc = 0;
        const B = this.B, S = B.S; if (!S) return;
        const left = Math.max(0, Math.min(FRAY.secs, B.left_)), me = S.seats[S.you], all = standing(S), place = placeOf(S, S.you), late = left <= FRAY.last;
        _put(this.time, clock(Math.ceil(left))); this.root.classList.toggle('late', late);
        _put(this.you, `You ${me.score}, ${nth(place)}`); this.you.style.setProperty('--who', colourOf(S.you)[0]);
        const i = all.find(i => i !== S.you), p = S.seats[i]; this.other.hidden = i === undefined; if (p) { _put(this.other, `${B.seatOf(i).name} ${p.score}`); this.other.style.setProperty('--who', colourOf(i)[0]); }
        this._heads(S, left);
    }
    // What each of them is worth to you, on their name; and who is too far off for more than that.
    _heads(S, left) {
        const B = this.B, A = B.a, me = A.hero.body.position, foe = S.seats[S.you].foe, at = [];
        for (const [f, g] of A.panel.tags) {
            if (f.seat === undefined || !S.seats[f.seat]) continue;
            if (!g.num) { g.num = el('em', 'num'); g.el.firstChild.after(g.num); }
            _put(g.num, String(worth(S, S.you, f.seat, left))); const owe = f.seat === foe; if (g.owe !== owe) { g.owe = owe; g.el.classList.toggle('owe', owe); }
            const p = f.body.position, d = Math.hypot(p.x - me.x, p.z - me.z), far = d > SHOW.near && f !== A.target; if (g.far !== far) { g.far = far; g.el.classList.toggle('far', far); }
            const safe = f.safeT > 0; if (g.safe !== safe) { g.safe = safe; g.el.classList.toggle('safe', safe); }
            if (g.el.style.display !== 'none') at.push([d, g, A.screen(f, 1.05)]);
        }
        // Two names in the same place: the nearer one's is read, the other's makes room.
        at.sort((a, b) => a[0] - b[0]); const seen = [];
        for (const [, g, s] of at) { const hid = !!s && seen.some(q => Math.abs(q.x - s.x) < 74 && Math.abs(q.y - s.y) < 26); if (g.hid !== hid) { g.hid = hid; g.el.classList.toggle('hid', hid); } if (s && !hid) seen.push(s); }
    }
    dispose() { this.root.remove(); }
}
const _put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
