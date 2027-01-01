// ============================================================
// BOARD — the tournament's screens: who is in it, whom you meet next, and who won (Tourney.js, D-056)
// ============================================================
//
//   home      which cup, and its rule; your elements, moves and look; how good they are; begin. Or with friends
//             or the climb: how far you have been, and go on or begin (D-058)
//   record    what you have won, cup by cup, and lately (Record.js, D-059)
//   foes      the fourteen, and how you stand with each
//   friends   a name, a room of your own, or somebody's code
//   lobby     the code and a link to it, and who has come; whoever made it begins
//   board     between fights: every duel to come, what each is for, and yours first
//   wait      yours is over, the others' aren't
//   boost     one of three to take with you, before every fight after the first (D-062)
//   over      where you came, what it was worth, a boost to open with it, and one next match (D-057, D-063)
//   boosts    every boost, and what it costs to open
//   gone      the line is closed, and why
//
// It draws what the referee last said (Tourney.S), and says what was touched. Names from other phones are only ever text.
// ============================================================
import { SKILL } from '../data/training.js';
import { CAST, FRIENDS, PLACES } from '../data/cup.js';
import { CLIMB, floorAt } from '../data/climb.js';
import { FIGHTER, USUAL } from '../data/looks.js';
import { BOOSTS } from '../data/boosts.js';
import { CUPS, MEDAL, WARES } from '../data/purse.js';
import { NET } from '../data/net.js';
import { CUP, named } from '../net/Cup.js';
import { address, invite, newRoom, seat, status } from '../net/Link.js';
import { icon } from '../ui/Icons.js';
import { colour, el } from './Draw.js';
import { face, hush } from './Faces.js';
import { btn, elementPicker, press } from './Setup.js';
import { setsRow } from './MySet.js';
import { changed, homeOf } from './Sets.js';
import { elementsOf } from './Motions.js';
import { summary, when } from './Record.js';
import * as Biz from '../ui/Biz.js';

const note = s => el('div', 'note', s);
const OFF = {
    off: 'Playing with friends isn\u2019t set up in this version yet. Alone, it always works.', old: 'Tournaments with friends open soon. Alone, it always works.',
    full: 'That\u2019s all the online play for today. More opens at midnight UTC; alone, it always works.', busy: 'So many are playing today that the servers are full. They open again at midnight UTC; alone, it always works.', down: 'Can\u2019t reach the server. Check the connection and try again.',
};
const GONE = {
    down: OFF.down, none: 'There is no room with that code. Rooms close after 40 minutes.', full: 'That tournament is full, or has begun already.', version: 'One of you has an older version of the game: reload the page.',
    time: 'The room has been open for 40 minutes, and closed. Make another.', elsewhere: 'You joined from somewhere else.', cut: 'The line was closed: something went wrong with it.', kind: 'That code is for another kind of fight: a duel, a tournament or a battle. Ask your friend which.',
};
const STEPS = ['Duel 1', 'Duel 2', 'Last chance', 'Final'];

export class Board {
    constructor(T) {
        this.T = T; this.ui = {}; this.view = null; this.away = false;
        this.root = el('div', 'hud-menu tr-match tr-cup'); this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-label', this.what.title);
        this.root.innerHTML = '<div class="panel"></div>'; this.box = this.root.firstElementChild;
        this.root.onpointerdown = e => e.stopPropagation();
        this.said = el('div', 'tr-line'); this.said.setAttribute('role', 'status');
        document.getElementById('hud').append(this.root, this.said);
        const Q = new URLSearchParams(location.search); this.linked = Q.has(this.kind);
        this.asked = Q.get(this.kind)?.toUpperCase() || ''; if (!FRIENDS || !NET.code.test(this.asked)) this.asked = '';
    }
    /** What its rooms are called on the server, and in words (BattleBoard.js has its own). */
    get kind() { return 'cup'; }
    get what() { return { title: 'Tournament', old: OFF.old, full: GONE.full, says: `Up to ${CUP.seats} of you. The computer fills the places nobody takes, and friends are kept apart while the draw allows it.` }; }
    get shown() { return !!this.view; }
    show(view, why = '') {
        const was = this.view; this.view = view; this.why = why; if (!view) return this.hide();
        if (this.away && was !== view) { this.away = false; const S = this.T.a.panel.setup; S.after = null; S.close(); }
        if (was !== view) this.sure = false; if (was !== view && view === 'over') Biz.mark('finish');
        if (view === 'home' && this.asked && address()) { const c = this.asked; this.asked = ''; Biz.mark('join'); return this.T.join(c); }
        if (this.away) return;
        this.root.classList.add('on'); this._still(); if (was !== view) { this.fresh = null; this.box.classList.remove('again'); } this.draw(); if (was !== view) this.box.scrollTop = 0; setTimeout(() => { if (this.view === view) this.box.classList.add('again'); }, 1700);
    }
    hide() { this.view = null; this.root.classList.remove('on'); hush(); this._still(); }
    // Alone, the arena stands still behind it.
    _still() { this.T.a.g.pause(!!this.view && !this.T.link); }
    line(text, low = false) { this.said.textContent = text || ''; this.said.classList.toggle('on', !!text); this.said.classList.toggle('low', low); }
    /** To My moves (`moves`) or My look (`dress`), and back here. */
    _go(where) { this.away = true; this.root.classList.remove('on'); this.T.stir(); this.T.a.panel.setup[where](() => { this.away = false; if (this.view) { this.root.classList.add('on'); this._still(); this.draw(); } }); }
    // How long there is, when others wait for you.
    tick(t) {
        const S = this.T.S, left = this.view === 'board' && this.T.link && S ? Math.ceil(CUP.wait - (t - this.T.at)) : 99, waits = left < 99 && !this.T.ready && this._mine() && S.seats.some((p, i) => p?.here && p.ready && i !== S.you), say = waits && left <= 15 ? Math.max(0, left) : null;
        if (say !== this.warned) { this.warned = say; this.line(say === null ? null : `The others are ready. ${say} s`, true); }
    }
    _mine() { const S = this.T.S; return S.bouts.find(b => b.seats.includes(S.you)) || null; }

    // ---- the parts --------------------------------------------------------------------------------------------------

    _face(i, big = false) {
        const S = this.T.S, p = this.T.entrant(i), d = el('div', `tr-who1${big ? ' big' : ''}${i === S.you ? ' you' : ''}`), img = el('span', 'pic'), look = p.look || USUAL, src = face(look, () => { if (this.view) { const u = face(look); if (u) img.style.backgroundImage = `url(${u})`; } });
        if (src) img.style.backgroundImage = `url(${src})`;
        const mix = el('span', 'mix'); mix.innerHTML = p.els.map(e => `<i style="color:${colour(e)}">${icon(e)}</i>`).join('');
        const pips = el('span', 'pips'); pips.innerHTML = '<i class="won"></i>'.repeat(p.wins) + '<i class="lost"></i>'.repeat(p.losses); pips.setAttribute('aria-label', `${p.wins} won, ${p.losses} lost`);
        d.append(img, el('b', '', i === S.you ? 'You' : p.name), mix, pips); const has = this.T.has[i] || []; if (has.length) d.append(this._has(has));
        if (!p.bot && i !== S.you) d.append(el('small', '', p.here ? 'friend' : 'away'));
        return d;
    }
    _bout(b) { const S = this.T.S, d = el('div', `tr-bout${b.seats.includes(S.you) ? ' mine' : ''}${b.over ? ' over' : ''}`); b.seats.forEach((i, k) => { if (k) d.append(el('em', '', 'v')); const f = this._face(i); if (b.over && b.won !== i) f.classList.add('out'); d.append(f); }); return d; }
    _group(title, sub, body, cls = '') { const g = el('section', `tr-group ${cls}`), h = el('h3', '', title); if (sub) h.append(el('small', '', sub)); g.append(h, body); return g; }
    _row(...kids) { const d = el('div', 'tr-bouts'); d.append(...kids); return d; }
    _steps() { const S = this.T.S, d = el('div', 'tr-steps'); STEPS.forEach((s, i) => d.append(el('span', i + 1 === S.stage ? 'on' : i + 1 < S.stage ? 'past' : '', s))); return d; }
    /** What you have, and what it opens: a touch goes there. */
    _coins() { const P = this.T.a.purse, n = P.shut.filter(k => BOOSTS[k].cost <= P.coins).length, b = btn(String(P.coins), '', () => this.show('boosts'), 'tr-coins'); b.insertAdjacentHTML('afterbegin', icon('coin')); if (n) b.append(el('em', '', n === 1 ? 'a new boost' : 'new boosts')); b.setAttribute('aria-label', `${P.coins} coins. Open boosts with them`); return b; }
    /** The boosts somebody has, as small signs. */
    _has(keys) { const d = el('span', 'has'); d.innerHTML = keys.map(k => icon(BOOSTS[k].icon)).join(''); d.title = keys.map(k => BOOSTS[k].name).join(', '); d.setAttribute('aria-label', `Boosts: ${d.title}`); return d; }
    /** One boost, on a card. */
    _card(k, fn, more = null, cls = '') { const B = BOOSTS[k], c = fn ? btn('', '', fn, `tr-boost ${cls}`) : el('div', `tr-boost ${cls}`); c.dataset.boost = k; c.innerHTML = icon(B.icon); c.append(el('b', '', B.name), el('span', '', B.says)); if (more) c.append(more); return c; }
    _pic(look, d) { const img = el('span', 'pic'), put = () => { const u = face(look, null); if (u) img.style.backgroundImage = `url(${u})`; }; if (face(look, put)) put(); d.append(img); return d; }
    _head(title, ...more) { const h = el('div', 'tr-cuphead'); h.append(el('h2', '', title), ...more); return h; }
    _leave(text = 'Leave') { return btn(this.sure ? 'Tap again to leave' : text, '', () => { if (this.sure || !this.T.S || ['over', 'lobby'].includes(this.T.S.phase)) return this.T.leave(); this.sure = true; this.draw(); }, 'tr-quiet'); }
    _foot(...kids) { const f = el('div', 'tr-foot'); f.append(...kids.filter(Boolean)); return f; }
    // Your elements, moves and look: a change counts at once.
    _yours() {
        const A = this.T.a, set = A.sets[A.slot], n = changed(set, set.mix), box = el('section', 'tr-group tr-yours'), h = el('h3', '', 'You fight with'), again = () => this.draw();
        const pick = m => { A.sets[A.slot] = { ...A.sets[A.slot], mix: m }; A.set.element = m; A.last = null; A.keep(); A.panel.refresh(); this.T.stir(); again(); };
        h.append(setsRow(A, { btn, press }, () => { this.ui = {}; this.draw(); }, true));
        box.append(h, elementPicker(set.mix, pick, { ui: this.ui, redraw: again, home: homeOf(set, set.mix), last: [btn(n ? `My moves (${n})` : 'My moves', '', () => this._go('moves'), 'tr-own'), btn('My look', '', () => this._go('dress'), 'tr-own')] }));
        return box;
    }

    // ---- the screens -------------------------------------------------------------------------------------------------------

    draw() {
        if (!this.view || this.away) return;
        const at = this.box.scrollTop, T = this.T, V = this[`_${this.view}`]; this.box.dataset.view = this.view;
        this.box.replaceChildren(...V.call(this, T.S, T).filter(Boolean)); if (T.link) this._dress(T); else if (this.dressed) { this.dressed = false; Biz.dressRoom({ box: this.box, at: null }); } this.box.scrollTop = at;
    }
    /** The room in its host's look (ui/PassRoom.js; nothing while the Host Pass is off). */
    _dress(T) { this.dressed = true; Biz.dressRoom({ box: this.box, at: this.view === 'lobby' ? this.box : null, room: T.code, host: !!T.S && T.S.host === T.S.you, pass: T.S?.pass || null, send: p => T.send({ k: 'pass', pass: p }) }); }
    /** Which cup: a touch chooses. */
    _cups() {
        const T = this.T, P = T.a.purse, cups = el('div', 'tr-cups'); cups.setAttribute('role', 'group'); cups.setAttribute('aria-label', 'Cups');
        for (const [k, c] of Object.entries(CUPS)) {
            const b = press(btn(c.name, '', () => { T.rule = k; this.draw(); }, `tr-cupof m${P.shelf[k]}`), T.rule === k); b.insertAdjacentHTML('afterbegin', icon(P.open(k) ? 'cup' : 'lock'));
            b.setAttribute('aria-label', `${c.name}${P.shelf[k] ? `, won: ${MEDAL[P.shelf[k]]}` : ''}`); cups.append(b);
        }
        return cups;
    }
    /** The tournament, or the climb. */
    _ways() {
        const T = this.T, d = el('div', 'tr-ways'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'What to play');
        for (const [k, name] of [['cup', 'Tournament'], ['climb', 'The Climb']]) d.append(press(btn(name, '', () => { T.way = k; this.sure = false; this.draw(); }), T.way === k));
        return d;
    }
    _homeHead() { const h = el('div', 'tr-cuphead'); h.append(this._ways(), this._mark(), this._coins()); return h; }
    /** What you have won, on a button to the rest of it. */
    _mark() { const s = summary(this.T.a.cups), b = btn(s || 'Your record', '', () => this.show('record'), 'tr-mark'); b.insertAdjacentHTML('afterbegin', icon('cup')); b.setAttribute('aria-label', s ? `Your record: ${s}` : 'Your record'); return b; }
    // Their pictures, all of them, one a frame: so whoever comes next has a face at once.
    _all() { for (const c of CAST) face(c.look); }
    _climbHome() {
        this._all(); const T = this.T, C = T.a.cups.climb, at = T.left;
        const over = at > 1 && btn(this.sure ? 'Tap again to start over' : 'Start over', '', () => { if (this.sure) return T.climb(true); this.sure = true; this.draw(); });
        return [this._homeHead(), el('p', 'tr-rule', 'One life. Win, take a boost, and go up a floor, where they are a little better. What you lose of your health stays lost, but every win gives some back. How far can you get?'),
            el('p', 'tr-next', at > 1 ? `You are on floor ${at}, with ${Math.round(C.run.hp)} of your 100 health left.` : 'Every fifth floor has more than one of them. Win it, and you are whole again.'),
            this._yours(), this._foot(btn('Back', '', () => T.exit(), 'tr-quiet'), over, btn(at > 1 ? `Go on: floor ${at}` : 'Begin', '', () => T.climb(), 'primary'))];
    }
    _home() {
        if (this.T.way === 'climb') return this._climbHome();
        const T = this.T, seg = el('div', 'seg'), back = btn('Back', '', () => T.exit(), 'tr-quiet');
        for (const k of ['easy', 'normal', 'hard']) seg.append(press(btn(SKILL[k].name, '', () => { T.skill = k; this.draw(); }), T.skill === k));
        const P = T.a.purse, was = CUPS[T.rule], shut = !P.open(T.rule), cups = this._cups();
        const how = el('p', 'tr-rule', shut ? `Opens when you have won ${was.after} other cups. You have ${P.cups}.` : `${was.says} Before each fight after the first, you take a boost.`);
        // Whoever knocked you out last is waiting for you.
        if (P.even && !shut) { const c = CAST.find(c => c.name === P.even); if (c) return [this._homeHead(), cups, this._waits(c, T.rule === 'open' ? c.says : was.says), this._yours(), this._foot(back, seg, FRIENDS && btn('With friends', '', () => this.show('friends')), btn('Begin', '', () => T.alone(), 'primary'))]; }
        return [this._homeHead(), cups, how, this._yours(), this._foot(back, seg, FRIENDS && btn('With friends', '', () => this.show('friends')), Object.assign(btn('Begin', '', () => T.alone(), 'primary'), { disabled: shut }))];
    }
    /** Whoever knocked you out last: one touch, and you meet them first. */
    _waits(c, says) { const d = this._pic(c.look, el('div', 'tr-waits')), t = el('div'); t.append(el('b', '', `${c.name} knocked you out`), el('span', '', says)); d.append(t, btn('Get even', '', () => this.T.alone(this.T.skill, c.name), 'tr-own')); return d; }
    _record(S, T) {
        const A = T.a, C = A.cups, R = A.record, P = A.purse, tiles = el('div', 'tr-sums'), cups = el('div', 'tr-cups'), fought = Object.values(P.foes).reduce(([w, l], [a, b]) => [w + a, l + b], [0, 0]), of = (w, l) => w + l ? `${Math.round(w / (w + l) * 100)}% of ${w + l}` : 'none yet';
        const tile = (n, what, sub) => { const d = el('div', 'tr-sum'); d.append(el('b', '', String(n)), el('span', '', what), el('small', '', sub)); tiles.append(d); };
        tile(C.won, C.won === 1 ? 'tournament won' : 'tournaments won', C.played ? `of ${C.played}, ${R.finals} in the final` : 'none played yet');
        tile(C.climb.best, 'highest floor', C.climb.runs ? `${C.climb.runs} ${C.climb.runs === 1 ? 'climb' : 'climbs'}` : 'not climbed yet');
        tile(fought[0], 'wins over rivals', of(...fought)); tile(R.streak, 'fights won in a row', R.run ? `${R.run} now` : 'at best');
        if (R.online[0] + R.online[1]) tile(R.online[0], R.online[0] === 1 ? 'online duel won' : 'online duels won', of(...R.online));
        for (const [k, c] of Object.entries(CUPS)) { const m = P.shelf[k], d = el('div', `tr-cupof m${m}`); d.innerHTML = icon('cup'); d.append(el('span', '', c.name.replace(' Cup', '')), el('small', '', R.by[k] > 1 ? `${MEDAL[m] || 'won'} \u00d7${R.by[k]}` : m ? MEDAL[m] : 'not yet')); cups.append(d); }
        const last = el('div', 'tr-last'); for (const q of R.last.slice(0, 8)) { const d = el('div', `tr-lastof${q.place === 1 ? ' won' : ''}`); d.append(el('b', '', q.floor ? `Floor ${q.floor}` : PLACES[q.place]), el('span', '', q.floor ? 'The Climb' : `${CUPS[q.cup].name}, ${q.friends ? 'with friends' : (SKILL[q.skill] || SKILL.normal).name.toLowerCase()}`), el('small', '', when(q.day))); last.append(d); }
        const friends = Object.entries(R.friends).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]), them = el('div', 'tr-last'); for (const [name, [w, l]] of friends) { const d = el('div', 'tr-lastof'); d.append(el('b', '', name), el('span', '', `${w} won, ${l} lost`)); them.append(d); }
        return [this._head('Your record', this._coins()), tiles, this._group('Cups', 'your best medal in each', cups), R.last.length ? this._group('Lately', '', last) : null, friends.length ? this._group('Against friends', 'duels in a tournament', them) : null, note('Kept on this device, in this browser.'), this._foot(btn('Back', '', () => this.show('home'), 'tr-quiet'), btn(`Rivals ${P.beaten}/${CAST.length}`, '', () => this.show('foes')))];
    }
    _foes(S, T) {
        const P = T.a.purse, grid = el('div', 'tr-foes');
        for (const c of CAST) {
            const [w, l] = P.foes[c.name] || [0, 0], d = this._pic(c.look, el('div', `tr-who1${w ? '' : ' unmet'}`)), mix = el('span', 'mix'); mix.innerHTML = elementsOf(c.mix).map(e => `<i style="color:${colour(e)}">${icon(e)}</i>`).join('');
            d.append(el('b', '', c.name), mix, el('small', '', w || l ? `${w} won, ${l} lost` : 'not met')); grid.append(d);
        }
        return [this._head('Rivals', this._coins()), el('p', 'tr-rule', P.beaten === CAST.length ? 'You have beaten every one of them.' : 'The first time you beat somebody is worth something.'), grid, this._foot(btn('Back', '', () => this.show('record'), 'tr-quiet'))];
    }
    _friends() {
        const T = this.T, C = T.a.cups, back = btn('Back', '', () => this.show('home'), 'tr-quiet'), head = this._head('With friends');
        if (!this.state) { if (!this.looking) { this.looking = true; status(this.kind).then(s => { this.looking = false; this.state = s; if (this.view === 'friends') this.draw(); }); } return [head, note('Looking for the server…'), this._foot(back)]; }
        if (this.state !== 'open') { const s = this.state; this.state = null; return [head, el('p', 'tr-rule', s === 'old' ? this.what.old : OFF[s] || OFF.down), this._foot(back, s === 'down' && btn('Try again', '', () => this.draw(), 'primary'))]; }
        const name = Object.assign(el('input', 'code tr-name'), { maxLength: CUP.name, placeholder: 'Your name', value: C.name, autocomplete: 'off', spellcheck: false }); name.setAttribute('aria-label', 'Your name'); name.onkeydown = e => e.stopPropagation();
        name.oninput = () => { C.name = named(name.value); T.a.keep(); };
        const code = Object.assign(el('input', 'code'), { maxLength: 5, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), why = note(''); code.setAttribute('aria-label', 'Your friend\u2019s code');
        const go = btn('Join', '', () => { if (NET.code.test(code.value)) { Biz.mark('join'); T.join(code.value); } else why.textContent = 'Five letters and numbers, without vowels, 0, 1 or L.'; });
        code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }; code.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); };
        const was = seat(this.kind), make = btn('Make a room', '', async () => { make.disabled = true; try { const c = await newRoom(this.kind); Biz.mark('room'); if (this.view === 'friends') T.join(c); } catch (e) { this.state = e.message; this.draw(); } }, 'primary');
        const left = el('section', 'tr-group'), right = el('section', 'tr-group'); left.append(el('h3', '', 'You'), name, make); right.append(el('h3', '', 'A friend\u2019s code'), code, go, why);
        const two = el('div', 'tr-two'); two.append(left, right);
        return [head, el('p', 'tr-rule', this.what.says), was && btn(`Back into ${was.code}`, 'the room you were in', () => T.join(was.code), 'primary'), two, this._foot(back)];
    }
    _joining() { return [this._head('With friends'), note('Going in…'), this._foot(btn('Back', '', () => this.T.leave(), 'tr-quiet'))]; }
    _gone() { return [this._head('With friends'), el('p', 'tr-rule', this.why === 'full' ? this.what.full : GONE[this.why] || GONE.down), this._foot(btn('Back', '', () => this.show('home'), 'tr-quiet'), btn('Try again', '', () => { this.state = null; this.show('friends'); }, 'primary'))]; }
    _lobby(S, T) {
        const link = invite('cup', T.code), places = el('div', 'tr-places'), host = S.host === S.you, n = S.seats.filter(Boolean).length;
        for (const [i, p] of S.seats.entries()) { const d = el('div', `tr-place${p ? '' : ' free'}${i === S.you ? ' you' : ''}`); d.append(el('b', '', p ? i === S.you ? named(p.name) ? `${named(p.name)} (you)` : 'You' : named(p.name) || `Player ${i + 1}` : 'the computer')); places.append(d); }
        const seg = el('div', 'seg'); for (const k of ['easy', 'normal', 'hard']) seg.append(press(btn(SKILL[k].name, '', () => { T.skill = k; this.draw(); }), T.skill === k));
        const send = btn('Send the link', '', async b => { try { if (navigator.share) await navigator.share({ title: 'Elemental: a tournament', url: link }); else { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = link; } });
        const top = el('div', 'tr-codeline'); top.append(el('span', 'big', T.code), send);
        const shut = !T.a.purse.open(T.rule);
        return [this._head('Your room'), top, this._group('Who is in', n > 1 ? `${n} of you` : 'waiting for the others', places), host && this._cups(), host && el('p', 'tr-rule', shut ? 'You have to open that cup alone first.' : CUPS[T.rule].says), this._yours(), this._foot(this._leave(), host ? seg : note('Whoever made the room begins.'), host && Object.assign(btn('Begin', '', () => T.start(), 'primary'), { disabled: shut }))];
    }
    // ---- between two floors ----
    _five(n) {
        const d = el('div', 'tr-steps'), from = n - (n - 1) % CLIMB.five;
        for (let i = from; i < from + CLIMB.five; i++) { const F = floorAt(i); d.append(el('span', i === n ? 'on' : i < n ? 'past' : '', F.kind === 'duel' ? String(i) : `${i} \u00b7 ${F.kind === 'rule' ? F.name.split(' ')[0] : F.name}`)); }
        return d;
    }
    _bar(hp) { const d = el('div', 'tr-hp'), b = el('i'), f = el('b'); f.style.width = `${hp}%`; b.append(f); d.append(el('span', '', 'Your health'), b, el('span', '', String(Math.round(hp)))); return d; }
    _climbBoard(S, T) {
        const n = S.climb.floor, F = floorAt(n), foes = S.seats.map((_, i) => i).filter(i => i), who = el('div', 'tr-faces'), first = T.entrant(foes[0]); who.append(...foes.map(i => this._face(i, true))); this._all();
        const says = foes.length === 1 ? `${first.name}: ${first.cast.says}${this._past(first.name)}` : `${foes.map(i => T.entrant(i).name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Win this one, and you are whole again.`;
        const leave = btn('Leave', '', () => T.leave(), 'tr-quiet'); leave.setAttribute('aria-label', 'Leave. The climb waits for you');
        return [this._head(`Floor ${n}`, this._five(n), this._coins()), this._group(F.name, F.says, who, 'final'), this._bar(S.climb.hp), el('p', 'tr-next', says), this._foot(leave, btn('My moves', '', () => this._go('moves'), 'tr-own'), btn(foes.length === 1 ? `Fight ${first.name}` : 'Fight them', '', () => T.pick(true), 'primary'))];
    }
    _climbOver(S, T) {
        const n = S.climb.floor, C = T.a.cups.climb, by = S.bouts[0].won, foe = T.entrant(by) || T.entrant(1), was = T.was, far = n > was, who = el('div', 'tr-stand one'), d = this._face(by > 0 ? by : 1, true); d.prepend(el('strong', '', 'Stopped you')); who.append(d);
        const says = far ? was > 1 ? `The furthest you have ever been. Before: floor ${was}.` : 'The furthest you have ever been.' : n === C.best ? 'As far as your best.' : `Your best is floor ${C.best}.`;
        const next = { title: far ? `Can you see floor ${n + 1}?` : `Floor ${C.best} is your best`, says: `${foe.name} stopped you with ${(T.has[by > 0 ? by : 1] || []).map(k => BOOSTS[k].name).join(' and ') || 'nothing but skill'}. Other boosts, other floors.`, button: 'Climb again' };
        return this._end(`Floor ${n}`, says, who, next, () => T.again(), btn('My moves', '', () => this._go('moves'), 'tr-own'));
    }
    _board(S, T) {
        if (S.climb) return this._climbBoard(S, T);
        const mine = this._mine(), me = S.seats[S.you], final = S.stage === 4, first = b => b === mine ? 0 : 1, bouts = S.bouts.slice().sort((a, b) => first(a) - first(b)), G = [], at = (w, l) => bouts.filter(b => S.seats[b.seats[0]].wins === w && S.seats[b.seats[0]].losses === l);
        const rows = list => this._row(...list.map(b => this._bout(b)));
        if (S.stage === 1) G.push(this._group('The first duels', 'everybody needs two wins', rows(bouts)));
        if (S.stage === 2) { const w = ['Won one', 'win again, and you are in the final', at(1, 0)], l = ['Lost one', 'lose again, and you are out', at(0, 1)]; for (const [t, s, q] of (l[2].includes(mine) ? [l, w] : [w, l])) G.push(this._group(t, s, rows(q), t === 'Won one' ? 'good' : 'risk')); }
        const list = (f, big) => { const d = el('div', 'tr-faces'); d.append(...S.seats.map((p, i) => i).filter(f).map(i => this._face(i, big))); return d; };
        if (S.stage === 3) G.push(this._group('Last chance', 'one each. The two who win are in the final', rows(bouts), 'risk'), this._group('In the final already', '', list(i => S.seats[i].wins === 2), 'good'));
        if (final) G.push(this._group('The final', 'four at once. The last one standing wins', list(i => mineOr(S, i), true), 'final'));
        if (S.stage > 2) G.push(this._group('Out', '', list(i => S.seats[i].place > 0), 'gone'));
        // What comes next, for you.
        const foe = mine && !final ? T.entrant(mine.seats.find(i => i !== S.you)) : null;
        const took = T.gains.reduce((s, g) => s + g.coins, 0), says = final ? mine ? me.losses ? 'Bring somebody down, and you take back a quarter of your health.' : 'You won both your duels: your great move starts a third full.' : `You came ${PLACES[me.place].toLowerCase()}, and take ${took} coins home. You can watch the final.` : foe ? foe.cast && foe.bot ? `${foe.name}: ${foe.cast.says}${this._past(foe.name)}` : `${foe.name} is a friend of yours.` : me.place ? `You came ${PLACES[me.place].toLowerCase()}, and take ${took} coins home.` : 'You are in the final. Rest, or watch the last duels.';
        const go = T.ready ? btn('Waiting for the others…', '', () => { T.pick(false); this.draw(); }, 'on') : btn(final ? mine ? 'Enter the final' : 'Watch the final' : foe ? `Fight ${foe.name}` : 'Watch', '', () => { T.pick(true); if (this.view === 'board') this.draw(); }, 'primary');
        const need = mine || (final && !S.seats.some((p, i) => p.here && S.bouts[0].seats.includes(i)));
        const own = mine ? btn('My moves', '', () => this._go('moves'), 'tr-own') : null;
        return [this._head('Tournament', this._steps()), ...G, el('p', 'tr-next', says), this._foot(this._leave(), own, !mine && T.local && me.place && btn('Back', '', () => { T.watching = false; this.show(T._view()); }), need ? go : note('The others are about to fight.'))];
    }
    /** How you stand with them, once you have met. */
    _past(name) { const [w, l] = this.T.a.purse.foes[name] || [0, 0]; return w + l ? ` You have won ${w} of ${w + l} against them.` : ''; }
    _wait(S) {
        const live = S.bouts.filter(b => b.live);
        return [this._head('Tournament', this._steps()), this._group('Still fighting', 'the next duels are drawn when they are done', this._row(...live.map(b => this._bout(b)))), this._foot(this._leave())];
    }
    _over(S, T) {
        if (S.climb) return this._climbOver(S, T);
        const me = S.seats[S.you], done = S.phase === 'over', cup = CUPS[S.rule] || CUPS.open, stand = el('div', `tr-stand${done ? '' : ' one'}`), M = T.medal, run = T.a.record.cupRun;
        if (done) for (const n of [2, 1, 3, 4]) { const d = this._face(S.seats.findIndex(p => p.place === n), true); d.dataset.n = n; d.prepend(el('strong', '', PLACES[n])); stand.append(d); }
        else { const i = S.seats.findIndex((p, i) => p && T.entrant(i)?.name === T.outBy), d = this._face(i > 0 ? i : S.you, true); d.prepend(el('strong', '', i > 0 ? 'Knocked you out' : PLACES[me.place])); stand.append(d); }
        const head = me.place === 1 ? 'Champion' : done ? `${PLACES[me.place]} place` : 'You are out';
        const says = me.place === 1 ? `${M?.medal ? `The ${cup.name} is yours, in ${MEDAL[T.a.purse.shelf[S.rule]]}${M.prize ? ', and the crown' : ''}` : `You won the ${cup.name}`}${run > 1 && T.local ? `. ${run} tournaments in a row` : ''}` : `You came ${PLACES[me.place].toLowerCase()} of eight in the ${cup.name}`;
        if (!T.local) {          // with friends, whoever made the room begins the next
            const mine = S.host === S.you; return [this._ended(head, says), stand, this._worth(), this._foot(this._leave('Done'), this._share(S, T), mine ? btn('Another one', '', () => T.again(), 'primary') : note('Whoever made the room can begin another.'))];
        }
        const n = T.next, watch = !done && btn(S.stage === 4 ? 'Watch the final' : 'Watch the rest', '', () => { T.watching = true; T.pick(true); if (this.view === 'over') this.show(T._view()); }, 'tr-quiet2');
        return this._end(head, says, stand, n, () => T.go(n), watch || (n.kind !== 'again' && btn('Same again', '', () => T.again(), 'tr-quiet2')));
    }
    // How it ends, a step at a time: where you came · what it was worth, and what that opens · one thing to play next.
    _ended(head, says) { const h = el('div', 'tr-ended'); h.append(el('h2', '', head), el('p', '', says)); return h; }
    _end(head, says, who, next, go, also) {
        const box = el('section', 'tr-nextup'), t = el('div'); t.append(el('small', '', 'Next'), el('b', '', next.title), el('span', '', next.says));
        const c = next.rival && CAST.find(c => c.name === next.rival); if (c) this._pic(c.look, box); box.append(t, btn(next.button, '', go, 'primary'));
        return [this._ended(head, says), who, this._worth(), box, this._foot(btn('Done', '', () => this.T.leave(), 'tr-quiet'), this._share(this.T.S, this.T), also)];
    }
    _share(S, T) {
        if (S.climb) return Biz.shareBtn({ title: 'ELEMENTAL \u00b7 The Climb', big: `Floor ${S.climb.floor}`, line: 'How far can you get?', play: 'tournament' }, 'tr-quiet2');
        const p = S.seats[S.you].place, cup = (CUPS[S.rule] || CUPS.open).name; return Biz.shareBtn({ title: `ELEMENTAL \u00b7 ${cup}`, big: p === 1 ? 'Champion' : `${PLACES[p]} of eight`, line: 'Think you can win it?', play: 'tournament' }, 'tr-quiet2');
    }
    // What it was worth, in one line, and the boost it opens or is on the way to.
    _worth() {
        const T = this.T, P = T.a.purse, all = T.gains.reduce((s, g) => s + g.coins, 0), box = el('section', 'tr-worth'), sum = el('div', 'tr-sumup'), best = T.gains.slice().sort((a, b) => b.coins - a.coins), k = this.fresh && P.boosts.has(this.fresh) ? this.fresh : P.shut[0];
        sum.innerHTML = icon('coin'); sum.append(el('b', '', `+${all}`), el('span', '', best.length ? best.slice(0, 3).map(g => g.n > 1 ? `${g.what} \u00d7${g.n}` : g.what).join(', ') + (best.length > 3 ? ` and ${best.length - 3} more` : '') : 'Nothing this time')); sum.title = best.map(g => `${g.what}: ${g.coins}`).join('\n');
        box.append(sum); if (!T.local) return all ? box : null;
        if (!k) { box.append(note('Every boost is open. Coins buy looks, in My look.')); return box; }
        const have = P.boosts.has(k), cost = BOOSTS[k].cost, off = cost - P.coins, act = el('i', 'act');
        if (have) act.textContent = 'Open. It can turn up from now on'; else if (off <= 0) { act.innerHTML = icon('coin'); act.append(`Open for ${cost}`); } else { act.textContent = `${off} more coins`; act.style.setProperty('--got', `${Math.round(P.coins / cost * 100)}%`); act.classList.add('till'); }
        box.append(this._card(k, !have && off <= 0 ? () => { if (P.openBoost(k)) { this.fresh = k; T.a.sound('chime'); this.draw(); } } : null, act, have ? 'open' : off <= 0 ? 'can' : 'shut'));
        return box;
    }
    // ---- boosts (data/boosts.js) ----
    /** One of three, for the rest of it. One touch takes it, and goes on. */
    _boost(S, T) {
        const three = el('div', 'tr-three'), mine = T.has[S.you] || [], what = S.climb ? 'climb' : 'tournament'; three.append(...T.offered.map(k => this._card(k, () => T.take(k))));
        const won = S.climb ? `Floor ${S.climb.floor - 1} is behind you.` : `${S.seats[S.you].wins === S.stage - 1 ? 'Well fought.' : 'Still in it.'} They each take one too.`;
        return [this._head('Take a boost', el('small', 'tr-past', `${won} It lasts for this ${what}.`)), three, mine.length ? this._mineHas(mine) : null, this._foot(this._leave())];
    }
    _mineHas(keys) { const d = el('div', 'tr-got'); d.append(el('span', '', 'You have'), ...keys.map(k => { const q = el('span', 'one'); q.innerHTML = icon(BOOSTS[k].icon); q.append(BOOSTS[k].name); return q; })); return d; }
    _boosts(S, T) {
        const P = T.a.purse, all = Object.keys(BOOSTS), grid = el('div', 'tr-deck'), sum = `${P.deck.length} of ${all.length} open`;
        for (const k of [...P.shut, ...P.deck]) {
            const cost = BOOSTS[k].cost, have = !cost || P.boosts.has(k), off = cost - P.coins, act = have ? null : el('i', 'act');
            if (act) { if (off <= 0) { act.innerHTML = icon('coin'); act.append(`Open for ${cost}`); } else act.textContent = `${cost} coins, ${off} more to go`; }
            grid.append(this._card(k, !have && off <= 0 ? () => { if (P.openBoost(k)) { this.fresh = k; T.a.sound('chime'); this.draw(); } } : null, act, have ? 'open' : off <= 0 ? 'can' : 'shut'));
        }
        const coins = el('span', 'tr-coins', String(P.coins)); coins.insertAdjacentHTML('afterbegin', icon('coin'));
        return [this._head('Boosts', el('small', 'tr-past', sum), coins), el('p', 'tr-rule', 'You are offered three open ones between fights. The more you open, the more ways a tournament can go.'), grid, this._foot(btn('Back', '', () => this.show(T.S ? T._view() : 'home'), 'tr-quiet'), btn('Spend on my look', '', () => this._go('dress'), 'tr-own'))];
    }
    dispose() { hush(); this.root.remove(); this.said.remove(); }
}
const mineOr = (S, i) => S.bouts[0].seats.includes(i);
