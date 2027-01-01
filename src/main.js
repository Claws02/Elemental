// ============================================================
// ELEMENTAL — the game page: the title, the save slots, and the loop
// between scenes
// ============================================================
//
//   title        a live scene (ui/TitleScene.js) behind: Continue (the newest save) or Begin Journey · Arena (Battle, Tournament,
//                Online Duel, Training: nothing saved) · Two Players; small under them: Saved games · Controls (ui/Guide.js) · Privacy
//   play(scene)  fetch scenes/<id>.json and start it (src/Game.js)
//   dying        back to the last checkpoint: the session drops what happened
//                since, the scene starts again at the checkpoint's place and step
//   an exit      the next scene, arriving at the exit's named start point
//
//   ?bench=arena  a minute in the Training Arena: frame times, then what each part of the picture costs (src/debug/BenchArena.js)
//   ?bench       the benchmark: a fixed run through Thornwick, fps measured (src/debug/Bench.js)
//   ?play=<id>   one of the arena's games, straight from a link (WAYS below; play/<id>/ is the page that gets shared); anything else: the title
//   ?scene=<id>  straight into a scene on a save that is never written
//                (development and the QA tests; lesson → lesson1; courtyard has every element and something of everything)
//
// Scenes are data (docs/SCENES.md); nothing here knows what is in them.
// ============================================================

import { startGame } from './Game.js';
import { Session, readSlot, listSlots, deleteSlot, blankSave, newGamePlus } from './core/SaveGame.js';
import { FIGHTER, USUAL, fighter, fighterLook } from './data/looks.js';
import { Purse } from './training/Purse.js';
import { battles, summary } from './training/Record.js';
import { kept, nameOf } from './training/Sets.js';
import { NAMES } from './data/world.js';
import { restore } from './core/Keep.js';
import { listen } from './core/Faults.js';
import { startTitle } from './ui/TitleScene.js';
import { guide } from './ui/Guide.js';
import { showEnding } from './ui/Ending.js';
import * as Biz from './ui/Biz.js';
import { SITE } from './site.js';

const ALIAS = { lesson: 'lesson1' };
const NEW_GAME_SCENE = 'veyra';          // the prologue: the night of the fire

let game = null, session = null, backdrop = null, used = false;       // used: the canvas has had a WebGL context
const cache = new Map();

async function loadScene(id) {
    if (cache.has(id)) return cache.get(id);
    const res = await fetch(`scenes/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`no scene "${id}" (scenes/${id}.json: ${res.status})`);
    const data = await res.json();
    cache.set(id, data);
    return data;
}

// A stopped game has let its WebGL context go, so each start gets a new canvas.
function freshCanvas() {
    const old = document.getElementById('game');
    const c = document.createElement('canvas');
    c.id = 'game';
    old.replaceWith(c);
    return c;
}

const nextCanvas = () => { const c = used ? freshCanvas() : document.getElementById('game'); used = true; return c; };

async function play(id, opts = {}) {
    const data = await loadScene(id);
    // The Training Arena brings its own controls on top of the game's (src/training/); no other scene loads them.
    if (id === 'training' || id === 'battle') { const { training } = await import('./training/Training.js'); opts = { ...opts, lab: g => training(Object.assign(g, { online: !!opts.online, choose: !!opts.choose, cup: !!opts.cup, couch: !!opts.couch, mine: !!opts.moves, battle: id === 'battle' })) }; }
    // A chapter with something to fight has the arena's moves in its fights (src/training/Field.js).
    else if (data.settings?.profile === 'story' && data.objects.some(o => o.type === 'creature')) { const { field } = await import('./training/Field.js'); opts = { ...opts, lab: field }; }
    if (game) { game.stop(); game = null; }
    if (backdrop) { backdrop.stop(); backdrop = null; }
    document.getElementById('title').classList.remove('on');
    const canvas = nextCanvas();
    game = startGame({
        canvas, hudEl: document.getElementById('hud'), data, session, ...opts,
        onDeath: () => backToCheckpoint(),
        onTravel: (to, at) => play(to, { fresh: true, at }).catch(fail),
        onEnding: save => {
            window.__EL_END = showEnding({
                save,
                onTitle: titled ? () => { if (game) { game.stop(); game = null; } title(); } : null,
                onNewGamePlus: () => { session = new Session(session.slot, newGamePlus(session.work), { persist: session.persist }); play(NEW_GAME_SCENE, { fresh: true }).catch(fail); },
                onFreeRoam: () => play('halcyra', { fresh: false }).catch(fail),
            });
        },
        // Return to Title (the pause menu). A test scene (?scene=) has no title to go back to; somebody sent a duel's link has never seen it.
        onQuit: titled ? () => { if (game) { game.stop(); game = null; } title(); } : id === 'training' || id === 'battle' ? () => { location.href = location.pathname; } : null,
    });
    // QA handle: the tests drive the game through this, never through private state.
    window.__EL = { ...game.api, mode: id, restart: backToCheckpoint };
    document.body.classList.add('ready');
    Biz.mark('first');
}

function backToCheckpoint() {
    const cp = session.restore();
    if (!cp) return play(session.work.meta.scene || NEW_GAME_SCENE, { fresh: true });
    return play(cp.scene, { fresh: false, spawnAt: cp.spawn || null, at: cp.at || 'start', step: cp.step || null }).catch(fail);
}

function fail(e) {
    console.error(e);
    document.getElementById('boot-error').textContent = 'Elemental failed to start: ' + e.message;
}

// ---- the title screen -------------------------------------------------------------------------

let titled = false;            // this page began at the title
/** Your fighter in the arena, if you have made one (training/MyLook.js). */
const arenaSaved = () => { try { return JSON.parse(localStorage.getItem('elemental.training')); } catch (e) { return null; } }, arenaLook = () => arenaSaved()?.look || null;
/** The moveset you have on in the arena, for the title, if it has anything of yours in it. */
const moveset = () => { const t = arenaSaved(), q = kept(t?.sets, t?.slot), s = q.sets[q.slot]; return q.sets.length > 1 || s.name || Object.keys(s.moves).length ? `${nameOf(s, q.slot)} is on, of ${q.sets.length}` : ''; };
/** Who stands on the title: whoever you last played, or your fighter. */
function lastLook() {
    const s = listSlots().filter(s => !s.empty).sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''))[0];
    const c = s && readSlot(s.slot)?.save?.custom?.look;
    return c?.tunic !== undefined ? c : fighter(arenaLook());
}

const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;

function title() {
    titled = true;
    delete window.__EL;
    if (!backdrop) try { backdrop = startTitle(nextCanvas(), lastLook()); } catch (e) { console.warn('[title] no scene behind the menu', e); }
    const t = document.getElementById('title'), menu = document.getElementById('title-menu');
    t.classList.add('on');
    document.querySelector('.title-dev').hidden = !/[?&](dev|debug)\b/.test(location.search);          // (for whoever builds it)
    const slots = listSlots();
    const saved = slots.filter(s => !s.empty).sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
    const btn = (label, sub, fn, cls = '') => {
        const b = document.createElement('button');
        b.className = cls;
        b.textContent = label;
        if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
        b.onclick = fn;
        return b;
    };
    const when = s => s.savedAt ? new Date(s.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
    const begin = slot => creator(slot);
    // Who you are: a name and a look. Nothing else; the rest is what you do. You see them as you choose, before the stone (TitleScene.js), and a finger turns them.
    const creator = slot => {
        t.classList.add('busy', 'making');
        const keys = Object.keys(FIGHTER), hex = c => '#' + c.toString(16).padStart(6, '0');
        const purse = new Purse(arenaSaved()?.purse); let now = purse.mine(fighter(arenaLook())) || USUAL.slice();
        const show = () => backdrop?.dress(now), leave = () => { t.classList.remove('making'); backdrop?.making(false); };
        const name = Object.assign(document.createElement('input'), { id: 'creator-name', className: 'creator-name', value: 'Ash', maxLength: 16, placeholder: 'Your name' });
        name.setAttribute('aria-label', 'Your name');
        const list = Object.assign(document.createElement('div'), { className: 'creator-list' });
        const draw = () => {
            const top = list.scrollTop;
            list.replaceChildren(...keys.flatMap((k, i) => {
                const F = FIGHTER[k], row = Object.assign(document.createElement('div'), { className: F.says ? 'tr-kinds' : 'swatches' });
                row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', F.name);
                F.of.forEach((v, n) => {
                    if (!purse.has(`${k}.${n}`)) return;          // bought or won in the tournament (data/purse.js)
                    const b = btn(F.says ? F.says[n] : '', '', () => { now = now.map((q, j) => j === i ? n : q); show(); draw(); });
                    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(now[i] === n)); b.dataset.wear = `${k}.${n}`;
                    if (!F.says) { b.style.background = hex(v); b.setAttribute('aria-label', `${F.name} ${n + 1}`); }
                    row.append(b);
                });
                return [Object.assign(document.createElement('span'), { className: 'creator-label', textContent: F.name }), row];
            }));
            list.scrollTop = top;
        };
        const foot = Object.assign(document.createElement('div'), { className: 'creator-foot' });
        foot.append(btn('Back', '', () => { leave(); main(); }), btn('Surprise me', '', () => { now = keys.map(k => { const all = FIGHTER[k].of.map((_, n) => n).filter(n => purse.has(`${k}.${n}`)); return all[Math.floor(Math.random() * all.length)]; }); show(); draw(); }), btn('Begin', '', () => {
            const save = blankSave(slot);
            save.custom = { name: name.value.trim() || 'Ash', look: fighterLook(now), fighter: now };
            save.meta.name = save.custom.name;
            session = new Session(slot, save);
            leave();
            play(NEW_GAME_SCENE, { fresh: true }).catch(fail);
        }, 'primary'));
        menu.replaceChildren(name, list, foot);
        draw(); show(); backdrop?.making(true);
    };
    // They turn under a finger, anywhere that isn't a button.
    let at = null;
    t.onpointerdown = e => { if (t.classList.contains('making') && !e.target.closest('.lockup')) { at = e.clientX; t.setPointerCapture(e.pointerId); } };
    t.onpointermove = e => { if (at !== null) { backdrop?.turn(e.clientX - at); at = e.clientX; } };
    t.onpointerup = t.onpointercancel = () => { if (at !== null) { at = null; backdrop?.turn(null); } };
    const resume = s => {
        const r = readSlot(s.slot);
        session = new Session(s.slot, r.save);
        const cp = r.save.checkpoint;
        play(cp?.scene || r.save.meta.scene || NEW_GAME_SCENE, { fresh: !cp, spawnAt: cp?.spawn || null, at: cp?.at || 'start', step: cp?.step || null }).catch(fail);
    };
    // One page of the title at a time. The first has one thing to press and two ways round it (D-066); the rest is one tap behind.
    const page = (...rows) => { t.classList.add('busy'); menu.replaceChildren(...rows); menu.parentNode.scrollTop = 0; };
    const ways = (...rows) => { const d = document.createElement('div'); d.className = 'ways'; d.append(...rows); return d; };
    const head = (text, to = main) => { const d = document.createElement('div'); d.className = 'head'; d.append(btn('Back', '', to), Object.assign(document.createElement('h2'), { textContent: text })); return d; };
    const fight = (way, where = 'training') => () => { session = new Session(0, null, { persist: false }); play(where, way).catch(fail); };
    const links = document.querySelector('.title-links'), policy = links.querySelector('a');
    const where = s => NAMES[s.scene] || s.scene || '';
    const main = () => {
        t.classList.remove('busy');
        const last = saved[0];
        // On a phone there is no room for two: there it is the controller, for whoever has it open on a bigger screen (pad.html).
        const two = phone() ? btn('Two Players', 'This phone is a controller', () => { location.href = 'pad.html'; }) : btn('Two Players', 'On this screen', fight({ couch: true }));
        menu.replaceChildren(last ? btn('Continue', `${where(last)} · ${when(last)}${last.recovered ? ' · recovered from backup' : ''}`, () => resume(last), 'primary') : btn('Begin Journey', 'The story, from the start', () => begin(1), 'primary'),
            ways(btn('Arena', 'Battle, tournament, online', arena), two));
        links.replaceChildren(...(last ? [btn('Saved games', '', saves)] : []), btn('Controls', '', () => page(head('Controls'), guide())), policy);
    };
    // Every fight that isn't the story.
    const arena = () => page(head('Arena'), btn('Battle', battles(arenaSaved()?.record?.battle) || 'Eight at once, everybody for themselves', fight({}, 'battle'), 'primary'),
        btn('Tournament', summary(arenaSaved()?.cups) || 'To a final of four, or as high as you can climb', fight({ cup: true })),
        btn('Online Duel', 'Somebody else, best of three', fight({ online: true })), btn('Training', 'Learn the moves, or fight one opponent', fight({ choose: true })), btn('My Movesets', moveset() || 'Put your own moves on your strokes', fight({ moves: true })));
    // The journeys there are, and a new one: into the first slot that is free, or in the place of one they choose.
    const saves = () => { const free = slots.find(s => s.empty); page(head('Saved games'), ...saved.map(s => btn(where(s), `Slot ${s.slot} · ${when(s)}`, () => resume(s))), btn('New journey', free ? 'From the start, in a slot of its own' : 'Replaces one of these', () => (free ? begin(free.slot) : replace()))); };
    const replace = () => page(head('Replace which one?', saves), ...saved.map(s => btn(where(s), `Slot ${s.slot} · ${when(s)}`, () => page(head(where(s), replace), Object.assign(document.createElement('p'), { className: 'confirm', textContent: `Start over in slot ${s.slot}? The save there will be replaced.` }),
        btn('Start over', '', () => { deleteSlot(s.slot); begin(s.slot); }, 'primary')))));
    main();
}

listen();
await Biz.arrived();                      // saves brought from the game's old address
await restore();                          // in the app: saves the phone has cleared come back before anything reads them

const search0 = location.search, query = new URLSearchParams(search0);
/** What a link can open: play/<id>/ (scripts/site.pages.mjs). */
const WAYS = { battle: {}, arena: { choose: true }, tournament: { cup: true }, duel: { online: true }, two: { couch: true }, moves: { moves: true } };
const param = query.get('scene');
if (query.get('bench') === 'arena') {
    // The Training Arena's own (src/debug/BenchArena.js): what a duel costs this device, and which part of it.
    session = new Session(0, null, { persist: false });
    play('training').then(() => import('./debug/BenchArena.js')).then(({ runArenaBench }) => runArenaBench(window.__EL, { secs: +query.get('secs') || undefined })).catch(fail);
} else if (query.has('bench')) {
    // The benchmark (src/debug/Bench.js): a fixed run through Thornwick, measured.
    session = new Session(0, null, { persist: false });
    play('verdant').then(() => import('./debug/Bench.js')).then(({ runBench }) => setTimeout(() => runBench(window.__EL), 1500)).catch(fail);
} else if (param && /^[\w-]+$/.test(param)) {
    session = new Session(0, null, { persist: false });
    play(ALIAS[param] || param).catch(fail);
} else if (SITE.on.links && Object.hasOwn(WAYS, query.get('play') || '')) {
    const id = query.get('play'), clean = new URL(location.href); clean.searchParams.delete('play'); clean.searchParams.delete('from'); history.replaceState(null, '', clean);      // (loaded again, or left: the title)
    if (id === 'two' && phone()) location.replace('pad.html');
    else { titled = true; session = new Session(0, null, { persist: false }); play(id === 'battle' ? id : 'training', WAYS[id]).catch(fail); }
} else {
    title();
}
Biz.boot(search0);
