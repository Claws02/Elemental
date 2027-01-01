// ============================================================
// SETS — which move is on which stroke, chosen by whoever plays (D-042)
// ============================================================
//
// A set is what has been changed from the list, and nothing else:
//   { name, mix, home: { tap: 'earth', … }, moves: { 'fire.tap.still': 'split', … } }
//   name    what you call it, or '' (then it goes by its number). It never leaves this device
//   mix     the elements it fights with (data MIXES)
//   home    strokes given to another element than their own
//   moves   a place (element, stroke, how you stand) and the key of the move put there, in MOVES[element][stroke]
//
// One rule holds it together: a move only ever goes on its own stroke (D-036: the way the thumb goes is the way the
// element goes). So a list you made still reads: up rises, sideways sweeps, a circle goes round.
// Pure: qa/unit.mjs tests it alone.
// ============================================================
import { BOT, ELEMENTS, MIXES, MOTIONS, MOVES, SETS, STANCES } from '../data/training.js';
import { elementsOf, homes } from './Motions.js';

const OWN = MOTIONS.filter(m => m !== 'down');
export const NOTHING = Object.freeze({ home: Object.freeze({}), moves: Object.freeze({}) });
export const blank = (mix = 'all', name = '') => ({ name, mix, home: {}, moves: {} });
/** What a set is called. */
export const nameOf = (set, i) => set.name || `Set ${i + 1}`;
export const calls = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, SETS.name).trim();
/** A name nobody has yet: 'Up close', 'Up close 2' … */
export function fresh(name, sets) { let n = 1, s = name; while (sets.some(q => q.name === s)) s = `${calls(name).slice(0, SETS.name - 2).trim()} ${++n}`; return s; }

/** Can `mv` go there? A subtype's is made by holding first (data/subtypes.js); a dive needs a height to come down from: its harm is paid for by getting up there. */
export const fits = (mv, stance) => !mv.sub && (stance === 'air' || !mv.dive);
/** What can go on a stroke, for somebody standing so: its own first, then the new ones, then those of the other ways to stand. */
export function choices(el, motion, stance) {
    const all = Object.entries(MOVES[el][motion]).filter(([, mv]) => !mv.sub && (mv.id.endsWith(`.${stance}`) || fits(mv, stance))), rank = ([k, mv]) => k === stance ? 0 : mv.spare ? 1 : 2;
    return all.sort((a, b) => rank(a) - rank(b)).map(([key, mv]) => ({ key, mv }));
}
/** The move there: what was put there, or the one on the list. */
export function moveAt(set, el, motion, stance) { const L = MOVES[el][motion], k = set?.moves?.[`${el}.${motion}.${stance}`]; return (k && Object.hasOwn(L, k) && fits(L[k], stance) && L[k]) || L[stance]; }
/** Put move `key` there (its own: back as it was). → a new set */
export function put(set, el, motion, stance, key) { const moves = { ...set.moves }, at = `${el}.${motion}.${stance}`; if (key === stance) delete moves[at]; else moves[at] = key; return { ...set, moves }; }

/** Put move `key` on a stroke however you stand, everywhere it can go; null: the stroke back as it was, a move for each way to stand. → a new set */
export function spread(set, el, motion, key) {
    let s = set; for (const st of STANCES) s = put(s, el, motion, st, key && fits(MOVES[el][motion][key], st) ? key : st);
    return s;
}
/** The one move a stroke makes however you stand, or null: it has more than one. */
export function only(set, el, motion) { const all = new Set(STANCES.map(s => moveAt(set, el, motion, s).id)); return all.size === 1 ? moveAt(set, el, motion, 'still') : null; }
/** What can go on a whole stroke: every move of it that needs no height. */
export const whole = (el, motion) => Object.entries(MOVES[el][motion]).filter(([, mv]) => fits(mv, 'still')).map(([key, mv]) => ({ key, mv }));

/** Which element each stroke is, with these elements: { tap, up, side, circle }. Nobody chosen is ever left without one. */
export function homeOf(set, mix) {
    const base = homes(mix), els = elementsOf(mix), out = { ...base };
    for (const m of OWN) if (els.includes(set?.home?.[m])) out[m] = set.home[m];
    return els.every(e => OWN.some(m => out[m] === e)) ? out : base;
}
/** Give stroke `m` to `el`. Whoever had it, and has no other, gets one of `el`'s for it. → a new set */
export function give(set, mix, m, el) {
    const h = homeOf(set, mix), was = h[m];
    if (was === el || m === 'down') return set;
    const only = OWN.filter(q => h[q] === was).length === 1, mine = OWN.find(q => h[q] === el);
    h[m] = el; if (only) h[mine] = was;
    const own = homes(mix);
    return { ...set, home: Object.fromEntries(OWN.filter(q => h[q] !== own[q]).map(q => [q, h[q]])) };
}
/** How many places have been changed, for these elements. */
export const changed = (set, mix) => Object.keys(set.moves).filter(k => elementsOf(mix).includes(k.split('.')[0])).length + (OWN.some(m => homeOf(set, mix)[m] !== homes(mix)[m]) ? 1 : 0);
/** Surprise me: every stroke dealt again from all it can be, no move twice; stepping back still looks after you, where it did. */
export function surprise(set, r = Math.random) {
    const moves = {}, h = homeOf(set, set.mix);
    for (const el of elementsOf(set.mix)) for (const m of MOTIONS) {
        if (m !== 'down' && h[m] !== el) continue;
        const left = Object.entries(MOVES[el][m]);
        for (const s of ['back', 'still', 'toward', 'air']) {
            const safe = s === 'back' && role(MOVES[el][m].back) === 'guard', can = left.filter(([, mv]) => fits(mv, s) && (!safe || role(mv) === 'guard')), got = can[Math.min(can.length - 1, r() * can.length | 0)];
            left.splice(left.indexOf(got), 1);
            if (got[0] !== s) moves[`${el}.${m}.${s}`] = got[0];
        }
    }
    return { ...set, moves };
}
/** Ready made, to start from: { key: [name, what it is like] } */
export const STARTS = { usual: ['The usual', 'the list as it is written'], near: ['Up close', 'moves that want to be near'], far: ['From afar', 'moves that reach'], guard: ['Hard to hit', 'more that looks after you'], any: ['Surprise me', 'every stroke dealt again'] };
/** One of those, with this set's elements and strokes. → a new set */
export function begin(set, key, r = Math.random) {
    if (key === 'any') return surprise(set, r);
    const moves = {}; if (key === 'usual') return { ...set, home: {}, moves };
    for (const el of elementsOf(set.mix)) for (const m of MOTIONS) {
        const used = new Set();
        // Backing off goes on looking after you; and for the careful, so does standing still.
        for (const s of STANCES) {
            const own = MOVES[el][m][s], job = key === 'guard' ? (s === 'toward' ? null : 'guard') : s === 'back' ? null : key, all = choices(el, m, s).filter(c => role(c.mv) === job && !used.has(c.key));
            const got = !job || role(own) === job || !all.length ? s : (all.find(c => c.mv.spare) || all[0]).key; used.add(got); if (got !== s) moves[`${el}.${m}.${s}`] = got;
        }
    }
    return { ...set, moves };
}
/** A bot's own: about `k` of the places changed, each to something new that does the same job. */
export function shuffled(set, k, r = Math.random) {
    const moves = {};
    for (const el of elementsOf(set.mix)) for (const m of MOTIONS) for (const s of STANCES) {
        if (r() > k) continue;
        const job = role(MOVES[el][m][s]), all = choices(el, m, s).filter(c => c.mv.spare && role(c.mv) === job);
        if (all.length) moves[`${el}.${m}.${s}`] = all[Math.min(all.length - 1, r() * all.length | 0)].key;
    }
    return { ...set, moves };
}

/** What a move is for: 'guard' (it looks after you), 'near' (you have to be close) or 'far'. How a bot knows what to do with a list it didn't choose. */
export function role(mv) {
    if (['guard', 'wall', 'heal'].includes(mv.kind) || mv.hide || mv.hides || mv.away || mv.mirror || (mv.kind === 'leap' && !mv.then && !mv.under)) return 'guard';
    return ['rush', 'burst'].includes(mv.kind) || mv.mine || (mv.kind === 'cone' && mv.len < 9) || (mv.kind === 'sweep' && mv.reach < 7) || (mv.kind === 'leap' && (mv.then?.dive || mv.under)) ? 'near' : 'far';
}
/** Of a bot's list for that (BOT.near, far, guard), the places that still do it; and any others that do now. `el(m)`: whose stroke it is. */
export function places(set, job, el) {
    return MOTIONS.flatMap(m => STANCES.map(s => `${m}.${s}`)).filter(id => { const [m, s] = id.split('.'), e = el(m), mv = moveAt(set, e, m, s); return mv === MOVES[e][m][s] ? BOT[job].includes(id) : role(mv) === job; });
}

/** From the save: whatever is still possible of it, and nothing else. */
export function tidy(raw) {
    const out = blank(MIXES.includes(raw?.mix) ? raw.mix : 'all', calls(raw?.name));
    for (const m of OWN) if (ELEMENTS.includes(raw?.home?.[m])) out.home[m] = raw.home[m];
    for (const [at, key] of Object.entries(raw?.moves || {})) {
        const [el, m, s] = at.split('.');
        if (ELEMENTS.includes(el) && MOTIONS.includes(m) && STANCES.includes(s) && typeof key === 'string' && key !== s && Object.hasOwn(MOVES[el][m], key) && fits(MOVES[el][m][key], s)) out.moves[at] = key;
    }
    return out;
}

/** All of them, from the save, and which is on. One with nothing of its own in it, and no name, was never made: it isn't kept. → { sets, slot } */
export function kept(raw, slot, mix = 'all') {
    const all = (Array.isArray(raw) ? raw : []).slice(0, SETS.most).map(tidy), on = all[slot] || all[0], sets = all.filter(s => s === on || s.name || s.mix !== 'all' || Object.keys(s.moves).length || Object.keys(s.home).length);
    if (!sets.length) sets.push(blank(mix)); return { sets, slot: Math.max(0, sets.indexOf(on)) };
}

const DOES = { bolt: 'Flies at them', lash: 'Strikes at once', sweep: 'Swings across them', rush: 'Carries you in', burst: 'All round you', cone: 'Everything in front of you', wave: 'Runs along the ground', pillar: 'Comes up under them', rain: 'Falls on them', zone: 'Stays there a while', wall: 'Stops what comes', guard: 'Takes the blows for you', leap: 'Throws you clear', heal: 'Mends you' };
const ALSO = [['away', 'gets you out from under'], ['hide', 'hides you'], ['turns', 'sends shots back'], ['orbit', 'stones go round you'], ['thorns', 'burns who comes close'], ['freeze', 'freezes'], ['chill', 'chills'], ['seek', 'finds them'], ['pierce', 'goes through'], ['blast', 'bursts'], ['pull', 'drags them in'], ['fells', 'knocks them down'], ['lifts', 'lifts them'], ['slow', 'slows them'], ['past', 'and past them'], ['arc', 'up and over'], ['up', 'throws them up'], ['burn', 'burns']];
/** What it does, in one short line. */
export function says(mv) {
    if (mv.says) return mv.says;
    const t = { ...mv, ...mv.then, ...mv.under }, also = ALSO.filter(([k]) => !((k === 'up' && mv.kind === 'leap') || (k === 'arc' && mv.kind === 'sweep')) && t[k]).slice(0, 2).map(q => q[1]);
    return [mv.kind === 'leap' && mv.then ? (mv.go > 0 ? 'Leaps in and strikes' : 'Leaps back and strikes') : DOES[mv.kind], ...also].join(', ');
}
