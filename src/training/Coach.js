// ============================================================
// COACH — learning the moves by doing them, one at a time
// ============================================================
//
// The Lessons in the Training Arena, for whichever element is chosen, or all
// four: every move on its list, then what it is to be hit and how to stop it.
// Built from the lists themselves (data/training.js MOVES, HOLDS, COMBOS,
// THROUGH, LESSON), so a new move is taught as soon as it exists.
//
// A step says what to do and draws the stroke on screen; doing it goes on to
// the next. What needs something coming at you, your partner throws. The arena
// tells it what happened: did('lock'|'move'|'hold'|'combo'|'block'|'meet'|
// 'answer'|'free'|'swing', what). Any step can be skipped.
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { COMBOS, FINISH, HOLDS, LESSON, MOTIONS, MOVES, RIDES, STATE, STRING, SWING, THROUGH } from '../data/training.js';

import { elementFor, elementsOf, homes } from './Motions.js';
import { leans } from './Swing.js';
import { GEMS, SUBS, SUB_OF, pairOf } from '../data/subtypes.js';

const up1 = s => s[0].toUpperCase() + s.slice(1);

/** Every step for `element` ('all', one, or a few: 'fire+air'). `moving`: does how you move change the move? Pure: qa/unit.mjs reads it. */
/** How to get out of the ice with these elements, in a few words, and the motion to show. */
export function wayOut(mix) {
    const els = elementsOf(mix), h = homes(mix), of = e => els.includes(e) ? MOTIONS.filter(m => h[m] === e) : [], S = LESSON.stroke;
    const say = (e, does) => { const m = of(e); return !m.length ? '' : m.length === 4 ? `Any motion ${does}s it off` : `${up1(S[m[0]])} to ${does} it off`; };
    return { text: [say('fire', 'melt'), say('water', 'throw')].filter(Boolean).join(' \u00b7 ') || 'Tap, tap, tap: it cracks sooner', draw: of('fire')[0] || of('water')[0] };
}
export function lessons(element = 'all', moving = true, swing = true) {
    const els = elementsOf(element), many = els.length > 1, home = homes(element), of = m => elementFor(home, m, home.circle), S = LESSON.stroke, steps = [], say = m => ELEMENT[of(m)].name;
    const add = (chapter, o) => steps.push({ chapter, ...o });
    // How a move of each stance is asked for: with the left thumb, or without it.
    const how = (m, stance) => {
        const s = S[m];
        if (stance === 'still') return { text: moving ? `Stand, or go sideways: ${s}.` : `${up1(s)}.` };
        if (!moving) return stance === 'back' ? { text: `${up1(s)}, then swipe down.` } : { text: `${up1(s)}, ${STRING.order.indexOf(stance) + 1} times running.` };
        return { toward: { text: `Push the stick toward them and ${s}.`, stick: 'up' }, back: { text: `Pull the stick back and ${s}.`, stick: 'down' }, air: { text: `Jump, and ${s} before you land.`, jump: true } }[stance];
    };
    add(0, { title: 'Lock on', text: 'Tap your partner.', need: ['lock'] });
    for (const [i, stance] of ['still', 'toward', 'back', 'air'].entries()) {
        for (const m of MOTIONS) {
            if (m === 'down' && !moving) continue;                        // there, it is the guard
            const mv = MOVES[of(m)][m][stance], h = how(m, stance);
            add(i && i + 1, { title: many ? `${say(m)}: ${mv.name}` : mv.name, el: of(m), draw: m, stick: h.stick, jump: h.jump, text: `${h.text} ${many && m === 'down' && !i ? 'Down is whichever element you used last. ' : ''}${mv.hide ? 'Nobody sees you in it.' : mv.away ? 'Low, under what comes, and clear of it.' : LESSON.does[mv.kind]}`, need: ['move', `${m}.${stance}`] });
        }
        const hm = els.length === 4 ? 'side' : 'tap';
        if (!i) add(0, { title: 'Lead it', el: of('side'), draw: 'side', then: 'up', text: `${up1(S.side)}, and with your thumb still down, drag: it goes where you lead it. Any move, any way.`, need: ['steer'] });
        if (!i) add(0, { title: `Keep it going: ${HOLDS[of(hm)].name}`, el: of(hm), draw: hm, hold: true, text: `${up1(S[hm])}, and keep your thumb down. It uses your breath: the ring round the crosshair. Drag to aim it.`, need: ['hold'] });
        // The same strokes, made with more or less of a hand (Swing.js).
        if (!i && swing) {
            const k = MOVES[of('up')].up.still.kind, h = MOVES[of('circle')].circle.still;
            add(1, { title: 'Put weight in it', el: of('up'), draw: 'up', pace: 'slow', text: `${up1(S.up)} slowly, as if it were heavy. It takes longer to make, and it hits harder. Any move does.`, need: ['swing', 'hard'] });
            add(1, { title: 'Quick and light', el: of('up'), draw: 'up', pace: 'fast', text: `Now ${S.up} with a flick. It is out sooner, uses less breath, and hurts less.`, need: ['swing', 'quick'] });
            add(1, { title: 'How big', el: of('circle'), draw: 'wide', text: `Draw a wide circle: ${h.name} is as wide as you draw it, and thinner. A small circle is tight, and stronger.`, need: ['swing', 'wide'] });
            add(1, { title: k === 'bolt' ? 'Round the side' : 'Throw them that way', el: of('up'), draw: 'leant', text: k === 'bolt' ? 'Lean your swipe up well over to one side. It goes out that way, and comes in at them from there.' : 'Lean your swipe up well over to one side. It throws them that way.', need: ['swing', 'aside'] });
            add(1, { title: 'Over the top', el: of('side'), draw: 'rise', text: `${up1(S.side)}, rising as you go. It goes over what stands between you, and comes down on them.`, need: ['swing', 'high'] });
            add(1, { title: 'Down low', el: of('side'), draw: 'fall', text: `${up1(S.side)}, falling as you go. It comes in at their legs, and slows them. They can jump it.`, need: ['swing', 'low'] });
        }
    }
    add(4, { title: many ? 'Ride your element' : `Ride: ${RIDES[els[0]].name}`, el: of('up'), draw: 'up', ride: true, text: `${up1(S.up)} and keep your thumb down. ${many ? 'Whatever is in your hands carries you. ' : ''}Left thumb steers, right thumb goes up and down. Let go to drop off.`, need: ['ride'] });
    // What comes at you.
    const pick = T => T[element] || T[els.find(e => T[e] && of(T[e][0]) === e)], [bm, bf] = pick(LESSON.block), [mm, mf] = pick(LESSON.meet), [am, af] = pick(LESSON.answer), B = MOVES[of(bm)][bm].back, foe = id => { const [e, m, s] = id.split('.'); return { ...MOVES[e][m][s] }; };
    add(5, { title: 'From above', el: of(bm), draw: bm, stick: moving ? 'down' : null, foe: foe(bf), text: `${foe(bf).name} is coming. ${how(bm, 'back').text} ${B.kind === 'wall' ? `${B.name} bends over you.` : `${B.name} takes it.`}`, need: ['block'] });
    add(5, { title: 'Meet it', el: of(mm), draw: mm, foe: foe(mf), text: `Something is falling on you: ${S[mm]} while it falls, and yours goes up to it.`, need: ['meet'] });
    add(5, { title: of(am) === 'air' ? 'Blow it back' : { fire: 'Take the fire in', earth: 'Catch it', water: 'Lead it round' }[of(am)], el: of(am), draw: am, foe: foe(af), text: `As it reaches you, ${S[am]}.`, need: ['answer'] });
    add(5, { title: 'Frozen', el: 'water', ice: true, draw: wayOut(element).draw, text: `Held in ice. ${wayOut(element).text}.`, need: ['free'] });
    // Two things made into one.
    for (const [a, b, k] of Object.values(LESSON.walls).flat().filter(([a, b, k]) => `${of(a)}+${of(b)}` === k)) add(6, { title: THROUGH[k].name, el: of(b), draw: a, then: b, stick: moving ? 'down' : null, text: moving ? `Stick back: ${S[a]}, and a wall stands. Let go of the stick, face it, and ${S[b]}.` : `${up1(S[a])}, swipe down, and a wall stands. Now ${S[b]}.`, need: ['combo', THROUGH[k].name] });
    const made = new Set();
    for (const [a, b] of LESSON.combos) { const c = COMBOS[[of(a), of(b)].sort().join('+')]; if (!c || made.has(c)) continue; made.add(c); add(6, { title: `${say(a)} and ${say(b)}: ${c.name}`, draw: a, then: b, text: `${up1(S[a])}, then ${S[b]}.`, need: ['combo', c.name] }); }
    // Moves that go on from one another, and a pair ended.
    for (const [a, b, name, text] of LESSON.chains) {
        if (!moving && b === 'down') continue;
        const push = a === 'up' && of('up') === 'earth';                  // a boulder throws nobody up; the ground breaking under them does
        add(6, { title: name, el: of(b), draw: a, then: a === b ? 'back' : b, stick: push ? 'up' : null, text: `${push ? `Stick toward them: ${S[a]}` : up1(S[a])}, then ${a === b ? 'swipe back the other way' : S[b]}. ${text}`, need: ['combo', name] });
    }
    const first = [...made][0];
    if (first && moving) { const [a, b] = LESSON.combos.find(([a, b]) => COMBOS[[of(a), of(b)].sort().join('+')] === first); add(6, { title: `End it: ${FINISH[first.name].name}`, el: of(b), before: a, draw: b, then: 'down', text: `${up1(S[a])}, ${S[b]}, then ${S.down}. Every pair ends its own way.`, need: ['combo', FINISH[first.name].name] }); }
    // What else the thumb can take hold of (D-045).
    const wall = LESSON.draws.map(id => id.split('.')).find(([e, m]) => of(m) === e);
    if (wall) { const [e, m, s] = wall, h = how(m, s), mv = MOVES[e][m][s]; add(7, { title: 'Draw it', el: e, draw: m, then: 'around', stick: h.stick, text: `${h.text} Keep your thumb down and draw: ${mv.freeze ? 'the ice' : e === 'air' ? 'the wind' : e === 'fire' ? 'the fire' : 'the wall'} goes on along your line, round them if you like.`, need: ['draw'] }); }
    add(7, { title: 'Take theirs', el: of(am), foe: { ...foe(af), n: 1 }, take: true, text: 'Put your thumb on what they throw while it is in the air. It is yours: lead it, and let go to send it at them.', need: ['take'] });
    if (els.includes('earth')) add(7, { title: 'Bring down a stone', el: 'earth', text: 'Rest your thumb on one of the standing stones until it shakes. Drag to point it, and let go. It lies there for the rest of the round.', need: ['topple'] });
    add(7, { title: 'Your great move', el: of('up'), great: true, text: 'In a fight, hitting and being hit fills the sign above the crosshair. It is full now. Press it, drag to lead what rises, and let go to bring it down.', need: ['great'] });
    // What each of them becomes, on the sign beside Jump: the same strokes (data/subtypes.js).
    MOTIONS.forEach((m, i) => { const e = of(m), sub = SUB_OF[e], mv = MOVES[e][m][sub]; add(8, { title: `${SUBS[sub].name}: ${mv.name}`, el: sub, sign: true, draw: m, text: `${m === 'tap' ? 'Tap the glowing button beside Jump, then tap anywhere.' : `Start on the glowing button, and ${S[m]}.`} ${i && !many ? mv.says : SUBS[sub].says}`, need: ['move', `${m}.${sub}`] }); });
    { const e = of('tap'), c = pairOf(COMBOS, e, SUB_OF[e]); add(8, { title: `${ELEMENT[e].name} and ${SUBS[SUB_OF[e]].name}: ${c.name}`, el: SUB_OF[e], sign: 'then', draw: 'tap', then: 'tap', text: 'Tap them. Then tap the glowing button, and tap them again. Any two that are not the same make something.', need: ['combo', c.name] }); }
    if (els.includes('earth')) { const m = MOTIONS.find(q => of(q) === 'earth'); add(8, { title: GEMS.name, el: 'crystal', sign: true, draw: m, then: 'tap', text: `Start on the glowing button, and ${S[m]}: crystals stick in them. Now hit them with ${many ? 'any other element' : 'plain stone'}.`, need: ['combo', GEMS.name] }); }
    return steps;
}

export class Coach {
    constructor(arena) { this.arena = arena; this.i = 0; this.rest = 0; this.foeT = 1.2; this.steps = lessons(arena.set.element, arena.set.movement === 'on', arena.set.swing === 'on'); this.show(); }
    get step() { return this.steps[this.i]; }
    show() { const s = this.step; this.foeT = 1.4; this.arena.panel.coach(s ? { ...s, n: this.i + 1, of: this.steps.length, part: LESSON.chapters[s.chapter] } : null); }
    did(kind, what) {
        const s = this.step;
        // Without moving, the way to a guard is through a blow, which may meet the thing first: as good.
        if (kind === 'meet' && s?.need[0] === 'block' && this.arena.set.movement === 'off') kind = 'block';
        if (!s || this.rest > 0 || s.need[0] !== kind || (s.need[1] && s.need[1] !== what)) return;
        this.rest = 0.9;
        this.arena.panel.coachDone();
        this.arena.sound('chime');
    }
    /** A stroke was made like `g` (Swing.js), for the move `mv`. */
    swung(g, m, mv) {
        const L = SWING.words.least, l = Math.abs(g.l) > L && leans(mv, m);
        for (const [is, what] of [[g.w > L, 'hard'], [g.w < -L, 'quick'], [m === 'circle' && g.s > L, 'wide'], [l && m === 'up', 'aside'], [l && m === 'side' && g.l > 0, 'high'], [l && m === 'side' && g.l < 0, 'low']]) if (is) this.did('swing', what);
    }
    /** On to the next without doing it; or to the first of a chapter. */
    skip() { this.rest = 0; this._to(this.i + 1); }
    chapter(n) { const i = this.steps.findIndex(s => s.chapter === n); this.rest = 0; this._to(this.arena.target ? Math.max(1, i) : i); }
    _to(i) { this.i = Math.max(0, i); this.arena.moves.tidy(this.arena.hero); this.arena.together(14); this.show(); if (!this.step) this.arena.panel.say('That\u2019s all of them', null, 'top right, tap Lessons and pick a duel', 4); }
    update(dt) {
        const A = this.arena, s = this.step;
        A.g.vitals.health = Math.max(A.g.vitals.health, 60);                 // nobody is beaten in a lesson
        if (this.rest > 0) { A.panel.cue(false); if ((this.rest -= dt) <= 0) this._to(this.i + 1); return; }
        const you = A.hero, p = A.fighters[1];
        if (s?.great && !you.leads && (you.will || 0) < 1) { you.will = 1; A.panel.great(); }
        A.together(22);
        // The moment to do it.
        A.panel.cue(!!s?.foe && !!(['answer', 'take'].includes(s.need[0]) ? A.moves.incoming(you) : s.need[0] === 'block' ? A.moves.shots.find(q => q.by === p && q.v.y < -5) : A.moves.above.over(you)));
        if (!s || !p?.alive || !(s.foe || s.ice) || (this.foeT -= dt) > 0 || you.held) return;
        this.foeT = LESSON.every;
        if (s.ice) { you.heldT = 0; A.moves.states.hold(you, 'frozen', STATE.frozen.most, { by: p }); return; }
        A.together(12, 6);                                                 // no further than a slow shot carries, nor so close there is no time
        if (this.arena.moves.take.of(you)) return;
        p.dmgK = LESSON.dmg; p.casting = null; p.restT = 0; p.breath = 1; p.heldT = 1;
        if (!p.held) A.moves.cast(p, { ...s.foe, fells: 0, speed: Math.min(s.foe.speed || 99, LESSON.slow), fall: LESSON.fall, follow: you }, you);
    }
}
