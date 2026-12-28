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
//   over      the champion, where you came, and what it was worth (D-057)
//   gone      the line is closed, and why
//
// It draws what the referee last said (Tourney.S), and says what was touched. Names from other phones are only ever text.
// ============================================================
import { SKILL } from '../data/training.js';
import { CAST, FRIENDS, PLACES } from '../data/cup.js';
import { CLIMB, floorAt } from '../data/climb.js';
import { FIGHTER, USUAL } from '../data/looks.js';
import { CUPS, MEDAL, WARES } from '../data/purse.js';
import { NET } from '../data/net.js';
import { CUP, named } from '../net/Cup.js';
import { address, newRoom, seat, status } from '../net/Link.js';
import { icon } from '../ui/Icons.js';
import { colour, el } from './Draw.js';
import { face, hush } from './Faces.js';
import { btn, elementPicker, press } from './Setup.js';
import { setsRow } from './MySet.js';
import { changed, homeOf } from './Sets.js';
import { elementsOf } from './Motions.js';
import { summary, when } from './Record.js';

const note = s => el('div', 'note', s);
const OFF = {
    off: 'Playing with friends isn\u2019t set up in this version yet. Alone, it always works.', old: 'Tournaments with friends open soon. Alone, it always works.',
    full: 'That\u2019s all the online play for today. More opens at midnight UTC; alone, it always works.', down: 'Can\u2019t reach the server. Check the connection and try again.',
};
const GONE = {
    down: OFF.down, none: 'There is no room with that code. Rooms close after 40 minutes.', full: 'That tournament is full, or has begun already.', version: 'One of you has an older version of the game: reload the page.',
    time: 'The room has been open for 40 minutes, and closed. Make another.', elsewhere: 'You joined from somewhere else.', cut: 'The line was closed: something went wrong with it.', kind: 'That is the code of a duel, not of a tournament. Join it from Online Duel.',
};
const STEPS = ['Duel 1', 'Duel 2', 'Last chance', 'Final'];

export class Board {
    constructor(T) {
        this.T = T; this.ui = {}; this.view = null; this.away = false;
        this.root = el('div', 'hud-menu tr-match tr-cup'); this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-label', 'Tournament');
        this.root.innerHTML = '<div class="panel"></div>'; this.box = this.root.firstElementChild;
        this.root.onpointerdown = e => e.stopPropagation();
        this.said = el('div', 'tr-line'); this.said.setAttribute('role', 'status');
        document.getElementById('hud').append(this.root, this.said);
        this.asked = new URLSearchParams(location.search).get('cup')?.toUpperCase() || ''; if (!FRIENDS || !NET.code.test(this.asked)) this.asked = '';
    }
    get shown() { return !!this.view; }
    show(view, why = '') {
        const was = this.view; this.view = view; this.why = why; if (!view) return this.hide();
        if (this.away && was !== view) { this.away = false; const S = this.T.a.panel.setup; S.after = null; S.close(); }
        if (was !== view) this.sure = false;
        if (view === 'home' && this.asked && address()) { const c = this.asked; this.asked = ''; return this.T.join(c); }
        if (this.away) return;
        this.root.classList.add('on'); this._still(); this.draw(); if (was !== view) this.box.scrollTop = 0;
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
        d.append(img, el('b', '', i === S.you ? 'You' : p.name), mix, pips);
        if (!p.bot && i !== S.you) d.append(el('small', '', p.here ? 'friend' : 'away'));
        return d;
    }
    _bout(b) { const S = this.T.S, d = el('div', `tr-bout${b.seats.includes(S.you) ? ' mine' : ''}${b.over ? ' over' : ''}`); b.seats.forEach((i, k) => { if (k) d.append(el('em', '', 'v')); const f = this._face(i); if (b.over && b.won !== i) f.classList.add('out'); d.append(f); }); return d; }
    _group(title, sub, body, cls = '') { const g = el('section', `tr-group ${cls}`), h = el('h3', '', title); if (sub) h.append(el('small', '', sub)); g.append(h, body); return g; }
    _row(...kids) { const d = el('div', 'tr-bouts'); d.append(...kids); return d; }
    _steps() { const S = this.T.S, d = el('div', 'tr-steps'); STEPS.forEach((s, i) => d.append(el('span', i + 1 === S.stage ? 'on' : i + 1 < S.stage ? 'past' : '', s))); return d; }
    /** What you have to spend. A touch goes to where you spend it. */
    _coins() { const b = btn(String(this.T.a.purse.coins), '', () => this._go('dress'), 'tr-coins'); b.insertAdjacentHTML('afterbegin', icon('coin')); b.setAttribute('aria-label', `${this.T.a.purse.coins} coins. Spend them on your look`); return b; }
    _pic(look, d) { const img = el('span', 'pic'), put = () => { const u = face(look, null); if (u) img.style.backgroundImage = `url(${u})`; }; if (face(look, put)) put(); d.append(img); return d; }
    _head(title, ...more) { const h = el('div', 'tr-cuphead'); h.append(el('h2', '', title), ...more); return h; }
    _leave(text = 'Leave') { return btn(this.sure ? 'Tap again to leave' : text, '', () => { if (this.sure || !this.T.S || ['over', 'lobby'].includes(this.T.S.phase)) return this.T.leave(); this.sure = true; this.draw(); }, 'tr-quiet'); }
    _foot(...kids) { const f = el('div', 'tr-foot'); f.append(...kids.filter(Boolean)); return f; }
    // Your elements, moves and look: a change counts at once.
    _yours() {
        const A = this.T.a, set = A.sets[A.slot], n = changed(set, set.mix), box = el('section', 'tr-group tr-yours'), h = el('h3', '', 'You fight with'), again = () => this.draw();
        const pick = m => { A.sets[A.slot] = { ...A.sets[A.slot], mix: m }; A.set.element = m; A.last = null; A.keep(); A.panel.refresh(); this.T.stir(); again(); };
        box.append(h, elementPicker(set.mix, pick, { ui: this.ui, redraw: again, home: homeOf(set, set.mix), last: [btn(n ? `My moves (${n})` : 'My moves', '', () => this._go('moves'), 'tr-own'), btn('My look', '', () => this._go('dress'), 'tr-own')] }));
        return box;
    }

    // ---- the screens -------------------------------------------------------------------------------------------------------

    draw() {
        if (!this.view || this.away) return;
        const at = this.box.scrollTop, T = this.T, V = this[`_${this.view}`]; this.box.dataset.view = this.view;
        this.box.replaceChildren(...V.call(this, T.S, T).filter(Boolean)); this.box.scrollTop = at;
    }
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
        return [this._homeHead(), el('p', 'tr-rule', 'One life. Win, and you go up a floor, where they are a little better. What you lose of your health stays lost, but every win gives some back. How far can you get?'),
            el('p', 'tr-next', at > 1 ? `You are on floor ${at}, with ${Math.round(C.run.hp)} of your 100 health left.` : 'Every fifth floor has more than one of them. Win it, and you are whole again.'),
            this._yours(), this._foot(btn('Back', '', () => T.leave(), 'tr-quiet'), over, btn(at > 1 ? `Go on: floor ${at}` : 'Begin', '', () => T.climb(), 'primary'))];
    }
    _home() {
        if (this.T.way === 'climb') return this._climbHome();
        const T = this.T, seg = el('div', 'seg'), back = btn('Back', '', () => T.leave(), 'tr-quiet');
        for (const k of ['easy', 'normal', 'hard']) seg.append(press(btn(SKILL[k].name, '', () => { T.skill = k; this.draw(); }), T.skill === k));
        const P = T.a.purse, was = CUPS[T.rule], shut = !P.open(T.rule), cups = this._cups();
        const how = el('p', 'tr-rule', shut ? `Opens when you have won ${was.after} other cups. You have ${P.cups}.` : was.says);
        return [this._homeHead(), cups, how, this._yours(), this._foot(back, seg, FRIENDS && btn('With friends', '', () => this.show('friends')), Object.assign(btn('Begin', '', () => T.alone(), 'primary'), { disabled: shut }))];
    }
    _record(S, T) {
        const A = T.a, C = A.cups, R = A.record, P = A.purse, tiles = el('div', 'tr-tiles'), cups = el('div', 'tr-cups'), fought = Object.values(P.foes).reduce(([w, l], [a, b]) => [w + a, l + b], [0, 0]), of = (w, l) => w + l ? `${Math.round(w / (w + l) * 100)}% of ${w + l}` : 'none yet';
        const tile = (n, what, sub) => { const d = el('div', 'tr-tile'); d.append(el('b', '', String(n)), el('span', '', what), el('small', '', sub)); tiles.append(d); };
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
        if (!this.state) { if (!this.looking) { this.looking = true; status(true).then(s => { this.looking = false; this.state = s; if (this.view === 'friends') this.draw(); }); } return [head, note('Looking for the server…'), this._foot(back)]; }
        if (this.state !== 'open') { const s = this.state; this.state = null; return [head, el('p', 'tr-rule', OFF[s] || OFF.down), this._foot(back, s === 'down' && btn('Try again', '', () => this.draw(), 'primary'))]; }
        const name = Object.assign(el('input', 'code tr-name'), { maxLength: CUP.name, placeholder: 'Your name', value: C.name, autocomplete: 'off', spellcheck: false }); name.setAttribute('aria-label', 'Your name'); name.onkeydown = e => e.stopPropagation();
        name.oninput = () => { C.name = named(name.value); T.a.keep(); };
        const code = Object.assign(el('input', 'code'), { maxLength: 5, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), why = note(''); code.setAttribute('aria-label', 'Your friend\u2019s code');
        const go = btn('Join', '', () => { if (NET.code.test(code.value)) T.join(code.value); else why.textContent = 'Five letters and numbers, without vowels, 0, 1 or L.'; });
        code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }; code.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); };
        const was = seat('cup'), make = btn('Make a room', '', async () => { make.disabled = true; try { const c = await newRoom('cup'); if (this.view === 'friends') T.join(c); } catch (e) { this.state = e.message; this.draw(); } }, 'primary');
        const left = el('section', 'tr-group'), right = el('section', 'tr-group'); left.append(el('h3', '', 'You'), name, make); right.append(el('h3', '', 'A friend\u2019s code'), code, go, why);
        const two = el('div', 'tr-two'); two.append(left, right);
        return [head, el('p', 'tr-rule', `Up to ${CUP.seats} of you. The computer fills the places nobody takes, and friends are kept apart while the draw allows it.`), was && btn(`Back into ${was.code}`, 'the room you were in', () => T.join(was.code), 'primary'), two, this._foot(back)];
    }
    _joining() { return [this._head('With friends'), note('Going in…'), this._foot(btn('Back', '', () => this.T.leave() || this.show('home'), 'tr-quiet'))]; }
    _gone() { return [this._head('With friends'), el('p', 'tr-rule', GONE[this.why] || GONE.down), this._foot(btn('Back', '', () => this.show('home'), 'tr-quiet'), btn('Try again', '', () => { this.state = null; this.show('friends'); }, 'primary'))]; }
    _lobby(S, T) {
        const link = `${location.origin}${location.pathname}?scene=training&cup=${T.code}`, places = el('div', 'tr-places'), host = S.host === S.you, n = S.seats.filter(Boolean).length;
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
        const n = S.climb.floor, by = S.bouts[0].won, was = T.was, who = el('div', 'tr-faces'), foe = T.entrant(by) || T.entrant(1); who.append(this._face(by > 0 ? by : 1, true));
        return [this._head(`You reached floor ${n}`, el('small', 'tr-past', n > was ? was > 1 ? `The furthest yet. Before: floor ${was}` : 'The furthest yet' : `Best so far: floor ${T.a.cups.climb.best}`), this._coins()), this._group(`${foe.name} stopped you`, foe.cast.says, who, 'final'), this._worth(), this._foot(this._leave(), btn('My moves', '', () => this._go('moves'), 'tr-own'), btn('Climb again', '', () => T.again(), 'primary'))];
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
        return [this._head('Tournament', this._steps()), ...G, el('p', 'tr-next', says), this._foot(this._leave(), own, !mine && T.local && btn('Enter again', '', () => T.alone()), need ? go : note('The others are about to fight.'))];
    }
    /** How you stand with them, once you have met. */
    _past(name) { const [w, l] = this.T.a.purse.foes[name] || [0, 0]; return w + l ? ` You have won ${w} of ${w + l} against them.` : ''; }
    _wait(S) {
        const live = S.bouts.filter(b => b.live);
        return [this._head('Tournament', this._steps()), this._group('Still fighting', 'the next duels are drawn when they are done', this._row(...live.map(b => this._bout(b)))), this._foot(this._leave())];
    }
    _over(S, T) {
        if (S.climb) return this._climbOver(S, T);
        const by = n => S.seats.findIndex(p => p.place === n), me = S.seats[S.you], stand = el('div', 'tr-stand');
        for (const n of [2, 1, 3, 4]) { const d = this._face(by(n), true); d.dataset.n = n; d.prepend(el('strong', '', PLACES[n])); stand.append(d); }
        const again = T.local || S.host === S.you ? btn(T.local ? 'Again' : 'Another one', '', () => T.again(), 'primary') : note('Whoever made the room can begin another.');
        const ladder = T.local && me.place === 1 && S.skill !== 'hard' ? btn(`Again, on ${SKILL[S.skill === 'easy' ? 'normal' : 'hard'].name.toLowerCase()}`, '', () => T.alone(S.skill === 'easy' ? 'normal' : 'hard')) : null;
        const M = T.medal, cup = CUPS[S.rule] || CUPS.open, won = me.place === 1 ? M?.medal ? `The ${cup.name} is yours, in ${MEDAL[T.a.purse.shelf[S.rule]]}${M.prize ? ', and the crown' : ''}` : `You won the ${cup.name}` : `You came ${PLACES[me.place].toLowerCase()} in the ${cup.name}`;
        return [this._head(won, this._coins()), stand, this._worth(), this._foot(this._leave(), ladder, again)];
    }
    // What it was worth, line by line, and what is within reach.
    _worth() {
        const T = this.T, P = T.a.purse, all = T.gains.reduce((s, g) => s + g.coins, 0); if (!all) return null;
        const box = el('section', 'tr-group tr-worth'), h = el('h3', '', 'Coins'), list = el('div', 'tr-gains'), next = P.next; h.append(el('small', '', `${all} from this one`));
        for (const g of T.gains) { const r = el('div', 'tr-gain'); r.append(el('span', '', g.n > 1 ? `${g.what} \u00d7${g.n}` : g.what), el('b', '', `+${g.coins}`)); list.append(r); }
        box.append(h, list); if (next) { const [k, n] = next.split('.'), F = FIGHTER[k], name = F.says ? F.says[n].toLowerCase() : `new ${F.name.toLowerCase()} colour`, off = WARES[next] - P.coins; box.append(note(off > 0 ? `${off} more for the ${name}.` : `Enough for the ${name}, in My look.`)); }
        return box;
    }
    dispose() { hush(); this.root.remove(); this.said.remove(); }
}
const mineOr = (S, i) => S.bouts[0].seats.includes(i);
