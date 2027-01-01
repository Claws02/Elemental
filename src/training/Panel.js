// ============================================================
// PANEL — what the Training Arena shows, and what can be set there
// ============================================================
//
//   the crosshair    above Jump: tapped, the next enemy; held, targeting off (or on again)
//   the list         what each motion casts at this moment (it changes as you move)
//   the trail        the thumb's stroke, in the colour of what it will cast
//   over each enemy  their name and health; a ring round the one locked
//   top left, right  your elements, and who you are against: either opens the match (Setup.js); the gear, its drawer
// ============================================================
import { THREE } from '../engine/lib.js';
import { ELEMENTS, GREAT, OPPONENTS, WARN } from '../data/training.js';
import { BOOSTS } from '../data/boosts.js';
import { WHO } from '../data/couch.js';
import { SUB_OF } from '../data/subtypes.js';
import { icon } from '../ui/Icons.js';
import { wayOut } from './Coach.js';
import { elementsOf } from './Motions.js';
import { Setup } from './Setup.js';
import { colour, el, glyph, nameOf } from './Draw.js';

const STROKE = { around: 'M78 88C108 74 104 22 62 20C34 19 24 40 30 58', tap: 'M60 60h.1', up: 'M60 105L62 15', side: 'M15 60h90', circle: 'M95 60a35 35 0 1 1 -6-20', down: 'M60 15L62 105', back: 'M105 60h-90', leant: 'M42 105L98 26', rise: 'M14 86L104 40', fall: 'M14 38L104 84', wide: 'M114 60a54 54 0 1 1 -9-30' };
const DRAWS = { back: 'side', leant: 'up', rise: 'side', fall: 'side', wide: 'circle' };

const LOCK_HOLD = 350;            // ms
const PIPS = ['', 'II', 'III'];

export class Panel {
    constructor(t) {
        this.t = t;
        const root = this.root = el('div', 'tr');
        root.innerHTML = `
            <svg class="tr-trail" aria-hidden="true"><polyline/></svg>
            <div class="tr-charge" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" pathLength="100"/></svg></div>
            <div class="tr-veil" aria-hidden="true"></div>
            <div class="tr-tags"></div>
            <div class="tr-now" aria-hidden="true"></div>
            ${'<div class="tr-take" aria-hidden="true" style="display:none"></div>'.repeat(3)}
            <div class="tr-list" aria-hidden="true"></div>
            <div class="tr-combo" role="status"><b></b><span></span></div>
            <div class="tr-coach" role="status"><small></small><b></b><span></span><button type="button">Skip</button></div>
            <svg class="tr-show" viewBox="0 0 120 120" aria-hidden="true"></svg>
            <div class="tr-held" role="status"><b></b><span></span><div><i></i></div></div>
            <div class="tr-hint"></div>
            <div class="tr-say" role="status"><b></b><span></span></div>
            <button class="tr-side tr-you" type="button"></button>
            <button class="tr-side tr-them" type="button"></button>
            <div class="tr-mineboosts"></div>
            <button class="tr-untry" type="button">Back to my moves</button>
            <button class="tr-gear" type="button" aria-label="Pause and options"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button>
            <button class="tr-great" type="button"><svg class="full" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27.5" pathLength="100"/><path d="M30 0v5M55.98 45l-4.33-2.5M4.02 45l4.33-2.5"/></svg><span></span></button>
            <button class="tr-lock" type="button" aria-label="Next enemy. Hold to turn targeting on or off"><svg class="breath" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27.5" pathLength="100"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><path class="no" d="M4 4l16 16"/></svg></button>`;
        const hud = document.getElementById('hud');
        hud.append(root);
        // In the story (Field.js) this is laid over the game's own screen, and only shows in a fight; the arena has the screen to itself.
        const field = this.field = !!t.field;
        root.classList.toggle('field', field);
        if (!field) {
            hud.classList.add('arena');                                       // the story's own rings, compass and menu step aside
            document.getElementById('hud-hint').classList.add('gone');       // the game's own opening tips: not these controls
        }
        const $ = this.$ = s => root.querySelector(s);
        this.line = $('.tr-trail polyline');
        this.tags = new Map();
        // Tapped, on to the next enemy; held, targeting goes off (or on again). Timed by the touches' own clock, and
        // waiting for a frame to pass: on a slow phone a quick tap must not turn into a hold because a timer ran first.
        const lock = $('.tr-lock');
        lock.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); lock.classList.add('down'); this.held = false; this.downAt = e.timeStamp; this.holdT = setTimeout(() => requestAnimationFrame(() => { this.holdT = setTimeout(() => { if (lock.classList.contains('down')) hold(); }, 0); }), LOCK_HOLD); };
        const hold = () => { this.held = true; t.targeting(); };
        const up = (tap, at = 0) => { if (!lock.classList.contains('down')) return; lock.classList.remove('down'); clearTimeout(this.holdT); if (!tap || this.held) return; if (at - this.downAt > LOCK_HOLD) hold(); else t.next(); };
        lock.onpointerup = e => up(true, e.timeStamp);
        lock.onpointercancel = lock.onpointerleave = () => up(false);
        // The sign of a great move: pressed, it rises, and from there the finger leads it wherever it goes on the screen.
        const G = $('.tr-great');
        G.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (t.greatPress(e.clientX, e.clientY)) { this.leads = e.pointerId; try { G.setPointerCapture(e.pointerId); } catch (x) { /* a probe's finger */ } } };
        G.onpointermove = e => { if (e.pointerId === this.leads) { e.preventDefault(); e.stopPropagation(); t.greatDrag(e.clientX, e.clientY); } };
        G.onpointerup = G.onpointercancel = e => { if (e.pointerId !== this.leads) return; e.stopPropagation(); this.leads = null; t.greatRelease(); };
        if (!field) {
            this.setup = new Setup(t, root);
            // On the way up, and only if the finger stayed: a stroke that starts on one is still not a tap on it.
            for (const [b, fn] of [['.tr-untry', () => this.setup.moves()], ['.tr-you', () => this.setup.match()], ['.tr-them', () => this.setup.match()], ['.tr-gear', () => this.setup.options()]]) { $(b).onpointerdown = e => e.stopPropagation(); $(b).onclick = e => { e.stopPropagation(); fn(); }; }
        } else for (const b of root.querySelectorAll('.tr-side, .tr-gear, .tr-coach, .tr-untry')) b.style.display = 'none';
        $('.tr-coach button').onpointerdown = e => { e.preventDefault(); e.stopPropagation(); t.coach?.skip(); };
        this.acc = 0;
    }

    // ---- on screen ---------------------------------------------------------------------------------------------

    say(text, el, sub = '', secs = 1.1) {
        const s = this.$('.tr-say');
        s.style.setProperty('--rune', colour(el));
        s.querySelector('b').textContent = text; s.querySelector('span').textContent = sub;
        if (secs > 2) this.$('.tr-combo').classList.remove('on');          // how it ended, and nothing over it
        s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
        clearTimeout(this.sayT);
        this.sayT = setTimeout(() => s.classList.remove('on'), secs * 1000);
    }
    /** Trying a set of your own: the way back to it. */
    trying(on) { this.$('.tr-untry').classList.toggle('on', on); if (on) this.hint('Your moves, on three who never hit back.'); }
    /** You have grown stronger. */
    grown(rank) { this.hint(`Stronger: ${PIPS[rank]}. Everything you do hits harder and reaches wider until the round ends.`); }
    /** Something done well has opened something deeper. */
    opened(q) { this.combo(`New: ${q.name}`, []); this.hint(q.then); }
    /** Two elements met: its own banner, which no move's name can write over. */
    combo(name, els) {
        const c = this.$('.tr-combo');
        c.querySelector('b').textContent = name + '!';
        c.querySelector('span').replaceChildren(...els.flatMap((e, i) => { const s = el('i', '', nameOf(e)); s.style.color = colour(e); return i ? [' + ', s] : [s]; }));
        this.$('.tr-say').classList.remove('on');
        c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
        clearTimeout(this.comboT);
        this.comboT = setTimeout(() => c.classList.remove('on'), 1700);
    }
    /** A lesson's step: what to do, and the stroke drawn where the thumb would. */
    coach(s) {
        const c = this.$('.tr-coach'), show = this.$('.tr-show');
        c.classList.toggle('on', !!s); c.classList.remove('done');
        show.innerHTML = '';
        if (!s) return;
        c.querySelector('small').textContent = `${s.part} · ${s.n} of ${s.of}`; c.querySelector('b').textContent = s.title; c.querySelector('span').textContent = s.text;
        const draw = (m, cls) => `<path class="${cls}" pathLength="100" style="stroke:${colour(s.spark ? s.el : this.t._elementOf(DRAWS[m] || m))}" d="${STROKE[m]}"/>`;
        const all = [s.before, s.draw, s.then].filter(Boolean), cls = [['one'], ['first', 'second'], ['turn', 'turn b', 'turn c']][all.length - 1];
        // Held first: a ring where the thumb comes down, before the stroke it is for.
        const held = s.spark === 'then' ? s.then : s.spark && s.draw, at = held && /M\s*([\d.]+)[\s,]+([\d.]+)/.exec(STROKE[held]);
        show.innerHTML = all.map((m, i) => draw(m, cls[i])).join('') + (at ? `<circle class="hold${s.then ? ' two' : ''}${s.spark === 'then' ? ' b' : ''}" cx="${at[1]}" cy="${at[2]}" r="25" pathLength="100" style="stroke:${colour(s.el)}"/>` : '');
        show.dataset.pace = s.pace || ''; show.dataset.held = s.spark ? '1' : '';
        document.getElementById('hud').dataset.trStick = s.stick || '';
    }
    coachDone() { this.$('.tr-coach').classList.add('done'); this.$('.tr-show').innerHTML = ''; }
    /** The Lessons: now is the moment. */
    cue(on) { if (this.now !== on) { this.now = on; this.$('.tr-coach').classList.toggle('now', on); } }
    /** Taken hold of, or (null) let go: what has you, and how to get out. */
    gripped(kind) {
        const h = this.$('.tr-held'), T = { frozen: ['Frozen', wayOut(this.t.set.element).text.replace(' \u00b7 ', '\n')], clay: ['Baked in clay', 'Tap to break it'] }[kind];
        this.heldKind = kind; h.classList.toggle('on', !!T);
        if (T) { h.querySelector('b').textContent = T[0]; h.querySelector('span').textContent = T[1]; h.style.setProperty('--rune', kind === 'frozen' ? '#bfeaff' : '#e0a070'); }
    }
    /** Time to answer: a ring of what is coming, closing on you. */
    due(el) {
        const s = this.t.screen(this.t.hero), n = this.$('.tr-now');
        if (!s) return;
        n.style.left = `${s.x.toFixed(0)}px`; n.style.top = `${s.y.toFixed(0)}px`; n.style.setProperty('--rune', colour(el));
        n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
    }
    /** The breath ring: more of it gone than usual, or some come back. */
    dear() { this._ring('dear'); }
    read() { this._ring('read'); }
    /** The sign is whole. */
    great() { const g = this.$('.tr-great'); g.classList.remove('now'); void g.offsetWidth; g.classList.add('now'); }
    _ring(k) { const l = this.$('.tr-lock'); l.classList.remove('dear', 'read'); void l.offsetWidth; l.classList.add(k); }
    /** A line at the foot of the screen, clear of the fight. */
    hint(text) { const h = this.$('.tr-hint'); h.textContent = text; h.classList.add('on'); clearTimeout(this.hintT); clearTimeout(this.comboT); delete document.getElementById('hud').dataset.trStick; this.hintT = setTimeout(() => h.classList.remove('on'), 5000); }
    /** `w`: how hard it is being made, -1..1: the line is as heavy. */
    trail(pts, el = null, w = 0) {
        if (!pts) { this.line.setAttribute('points', ''); return; }
        this.line.style.strokeWidth = (7 + (w > 0 ? 9 : 3.5) * w).toFixed(1);
        this.line.setAttribute('points', pts.map(p => `${p.x | 0},${p.y | 0}`).join(' '));
        this.line.style.stroke = colour(el);
    }
    /** A bot knocked out of what it was making. */
    lost(f) { const g = this.tags.get(f); if (g) { g.el.classList.remove('lost'); void g.el.offsetWidth; g.el.classList.add('lost'); } }
    hurt(f) { const g = this.tags.get(f); if (g) { g.el.classList.remove('hit'); void g.el.offsetWidth; g.el.classList.add('hit'); } }
    /** The two sides, top left and top right: who has which elements. */
    sides() {
        const t = this.t, O = t.against, row = mix => { const on = mix ? elementsOf(mix) : []; return ELEMENTS.map(k => `<i class="${on.includes(k) ? 'on' : ''}" style="--rune:${colour(k)}">${icon(k)}</i>`).join(''); };
        const says = mix => elementsOf(mix).join(', '), you = this.$('.tr-you'), them = this.$('.tr-them'), mine = t.set.element, theirs = O.wielders ? t.theirs : null;
        you.innerHTML = `<b>You</b>${row(mine)}`; you.setAttribute('aria-label', `You: ${says(mine)}. Change the match`);
        them.innerHTML = `<b></b>${theirs ? row(theirs) : ''}`; them.firstChild.textContent = theirs ? 'Them' : O.name; them.setAttribute('aria-label', `Against: ${O.name}${theirs ? `, ${says(theirs)}` : ''}. Change the match`);
        // In a tournament: whom you have in front of you, or how many are left.
        { const has = t.hero.boost?.keys || [], d = this.$('.tr-mineboosts'); d.innerHTML = has.map(k => icon(BOOSTS[k].icon)).join(''); d.setAttribute('aria-label', has.length ? `Your boosts: ${has.map(k => BOOSTS[k].name).join(', ')}` : ''); }
        const C = O.cup && t.cup.side; if (C) { them.innerHTML = `<b></b>${C.mix ? row(C.mix) : ''}`; them.firstChild.textContent = C.name; them.setAttribute('aria-label', `Against: ${C.name}. Options`); you.setAttribute('aria-label', `You: ${says(mine)}. Options`); }
    }
    refresh() {
        if (!this.field) this.sides();
        for (const g of this.tags.values()) { g.el.remove(); g.ring.remove(); g.tell.remove(); g.edge.remove(); }
        this.tags.clear();
        for (const f of this.t.fighters) {
            if (f.hero) continue;
            const e = el('div', 'tr-tag'), name = el('span', '', f.net ? f.name.split(':')[0] : f.name), bar = el('i'), wrap = el('div', 'bar');
            if (f.el) e.style.setProperty('--rune', colour(f.el));
            // Somebody you fight, not a creature: their name on a block of their own colour.
            if (!f.wild && f.c?.sp.person) { const [c, ink] = WHO[(f.seat ?? 2) % WHO.length]; e.classList.add('who'); e.style.setProperty('--who', c); e.style.setProperty('--ink', ink); }
            wrap.append(bar); e.append(name, wrap);
            const ring = el('div', 'tr-ring');
            const tell = el('div', 'tr-tell'), edge = el('div', 'tr-edge');
            for (const q of [e, ring, tell, edge]) q.style.display = 'none';           // till it is known where they are
            this.$('.tr-tags').append(e, ring, tell, edge);
            this.tags.set(f, { el: e, bar, ring, tell, edge, hp: -1 });
        }
        this.listKey = null;
    }
    update(dt) {
        const t = this.t, me = t.hero;
        // Your breath, round the crosshair; what is over your eyes; how much longer you are held.
        const lock = this.$('.tr-lock'), veil = me.held?.kind === 'frozen' ? 'ice' : me.blindT > 0 ? (me.blindOf === 'earth' ? 'sand' : 'steam') : '';
        this.$('.breath circle').style.strokeDasharray = `${(me.breath * 100).toFixed(1)} 200`;
        lock.classList.toggle('winded', me.winded);
        // How strong each has grown: on your button, and by their name.
        const mine = t.rank(me); if (mine !== this.mine) { this.mine = mine; this.$('.tr-you').dataset.rank = PIPS[mine]; }
        if (this.veil !== veil) { this.veil = veil; this.$('.tr-veil').dataset.of = veil; }
        this.$('.tr-list').classList.toggle('wait', !me.ready);
        if (me.held && this.heldKind) this.$('.tr-held i').style.width = `${Math.max(0, 100 * (1 - me.held.t / me.held.secs)).toFixed(0)}%`;
        for (const [f, g] of this.tags) {
            const s = f.c && !f.c.gone && f.alive ? t.screen(f, f.c.sp.person ? 1.05 : f.radius + 0.5) : null, on = !!s && s.x > -20 && s.x < innerWidth + 20 && s.y < innerHeight;
            g.el.style.display = on ? '' : 'none';
            if (on) {
                g.el.style.transform = `translate(${s.x.toFixed(1)}px, ${Math.max(18, s.y).toFixed(1)}px) translate(-50%, -100%)`;
                const k = t.rank(f); if (k !== g.rank) { g.rank = k; g.el.dataset.rank = PIPS[k]; }
                if (Math.abs(f.hp - g.hp) > 0.004) { g.hp = f.hp; g.bar.style.width = (f.hp * 100).toFixed(0) + '%'; }
            }
            // About to strike you: a ring of their element closes on them, and it is shut when the blow leaves.
            const w = t.set.rings === 'on' ? f.tell : null, q = w && w.k > WARN.least && (!w.at || w.at === me) ? t.screen(f) : null;
            g.tell.style.display = q ? '' : 'none';
            if (q) { g.tell.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -50%) scale(${(WARN.from + (1 - WARN.from) * w.k).toFixed(2)})`; g.tell.style.opacity = (0.4 + 0.6 * w.k).toFixed(2); if (g.of !== w.el) { g.of = w.el; g.tell.style.setProperty('--rune', w.el ? colour(w.el) : '#ff9a5a'); } }
            this._edge(f, g, !on);
            const c = f === t.target && f.alive ? t.screen(f) : null;
            g.ring.style.display = c ? '' : 'none';
            if (c) g.ring.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
        this._takes();
        this.$('.tr-lock').classList.toggle('on', t.on);
        this.$('.tr-lock').classList.toggle('off', t.set.lock === 'off');
        this.$('.tr-lock').setAttribute('aria-pressed', String(t.set.lock === 'on'));
        const G = this.$('.tr-great'), will = me.will || 0, up = me.leads, on = t.on && !t.over && (will > 0.01 || up), ge = on ? t.greatEl : null;
        G.classList.toggle('on', on); G.classList.toggle('ready', will >= 1 && !up); G.classList.toggle('up', !!up);
        if (on) {
            if (this.ge !== ge) { this.ge = ge; G.style.setProperty('--rune', colour(ge)); G.querySelector('span').innerHTML = icon(ge); G.setAttribute('aria-label', `${GREAT[ge].name}. Press, drag to lead it, let go`); }
            const k = up && t.moves.great.of(me) ? Math.max(0, 1 - t.moves.great.of(me).t / (GREAT.rise + GREAT.most)) : will; if (Math.abs(k - (this.gk ?? -1)) > 0.004) { this.gk = k; G.querySelector('circle').style.strokeDasharray = `${(k * 100).toFixed(1)} 200`; }
        }
        this._charges();
        if ((this.acc += dt) < 0.08) return;
        this.acc = 0;
        const list = t.set.list === 'on' && t.on ? t.list() : [], key = list.map(q => q.name + q.combo + q.rank).join();
        if (key === this.listKey) return;
        this.listKey = key;
        this.$('.tr-list').classList.toggle('special', !!t.touch?.sub);
        this.$('.tr-list').innerHTML = list.map(q => `<p style="--rune:${colour(q.el)}">${q.name}${q.rank ? `<i>${PIPS[q.rank]}</i>` : ''}${q.combo ? `<em>${q.combo}</em>` : ''}${glyph(q.motion)}</p>`).join('');
    }
    // One of several, out of sight, about to strike you: an arrow at the edge of the glass, that way (as in the story, D-032). Behind you is down.
    _edge(f, g, out) {
        const t = this.t, w = out && t.crowd && !t.hero.out && !t.over ? f.tell : null, on = !!w && w.k > 0.15 && (!w.at || w.at === t.hero), e = g.edge.style;
        if (!on) { if (e.display !== 'none') e.display = 'none'; return; }
        const p = t.hero.body.position, q = f.body.position, y = t.g.cam.yaw, dx = q.x - p.x, dz = q.z - p.z, r = dx * Math.cos(y) - dz * Math.sin(y), a = -dx * Math.sin(y) - dz * Math.cos(y), l = Math.hypot(r, a) || 1;
        e.display = ''; e.setProperty('--rune', colour(w.el)); e.opacity = (0.45 + 0.55 * w.k).toFixed(2);
        e.transform = `translate(${(innerWidth / 2 + r / l * (innerWidth / 2 - 40)).toFixed(0)}px, ${(innerHeight / 2 - a / l * (innerHeight / 2 - 40)).toFixed(0)}px) translate(-50%, -50%) rotate(${Math.atan2(r, a).toFixed(2)}rad)`;
    }
    // Round the thumb: a ring that fills while it is held still, and lights up when the move has turned into its special one.
    _charges() {
        const t = this.t, k = t.charging, q = t.touch?.pts?.at(-1), c = this.$('.tr-charge'), lit = k >= 1, on = !!q && !t.touch.lead && k > 0.42;      // (a tap is over before it shows)
        c.classList.toggle('on', on); if (!on) { c.classList.remove('lit'); return; }
        c.style.transform = `translate(${q.x.toFixed(0)}px, ${q.y.toFixed(0)}px)`; c.querySelector('circle').style.strokeDasharray = `${(k * 100).toFixed(0)} 200`;
        if (lit && !c.classList.contains('lit')) { c.classList.add('lit'); this.acc = 1; const els = [...new Set(Object.values(t.home))]; c.classList.toggle('all', els.length > 1); c.style.setProperty('--rune', els.length > 1 ? '#ffe08a' : colour(SUB_OF[els[0]])); }
    }
    // A ring round what of theirs is in the air, near enough: put your thumb there, and it is yours.
    _takes() {
        const t = this.t, on = t.on && t.set.rings === 'on' && !t.over && t.moves.take.can(t.hero), p = t.hero.body.position;
        // Yours already: one ring, whole, on what you hold. Thrown together, one ring for all of them.
        const G = t.moves.take.of(t.hero), had = new Set();
        const all = G ? [{ q: G.q, p: t.moves.take.at(G, new THREE.Vector3()) }] : on ? t.moves.take.all(t.hero).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)).filter(o => { const k = o.q.mv.tale || o.q; return !had.has(k) && had.add(k); }).slice(0, 3) : [];
        this.takes ||= [...this.root.querySelectorAll('.tr-take')];
        this.takes.forEach((e, i) => { const o = all[i], s = o && t._glass(o.p), was = e.style.display; e.style.display = s ? '' : 'none'; if (!s) return; e.classList.toggle('held', !!G); e.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`; const el = o.q.look === 'ice' ? 'water' : o.q.mv.el; if (e.dataset.el !== el || was) { e.dataset.el = el; e.style.setProperty('--rune', colour(el)); } });
    }
    dispose() { clearTimeout(this.sayT); clearTimeout(this.hintT); clearTimeout(this.comboT); delete document.getElementById('hud').dataset.trStick; clearTimeout(this.holdT); this.setup?.dispose(); document.getElementById('hud').classList.remove('arena'); this.root.remove(); }
}
