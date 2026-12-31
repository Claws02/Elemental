// ============================================================
// ENDING — the epilogue, the credits, and where to go from there
// ============================================================
//
//   epilogue(save)      → { title, pages: [{ h, lines }], tally: [[kingdom, word]], final }
//                         what became of everyone, from what the save remembers:
//                         the ledger of six kingdoms, Bram's barn, the charm,
//                         who stood with you, what you did about the Seal
//   showEnding(o)       the roll on screen, then three ways on
//
// epilogue() is a pure function of the save (qa/unit.mjs reads it), so a line
// can only be there because of something the player did.
// ============================================================

import { NAMES } from '../data/world.js';
import { REGIONS } from '../core/Ledger.js';
import * as Biz from './Biz.js';
import { audio } from '../audio/AudioSystem.js';

const PLACE = { verdant: 'The Verdant Reach', saltmere: 'Saltmere', emberwall: 'The Emberwall', skyreach: 'Skyreach', glass: 'The Glass Expanse', capital: 'Halcyra' };

const _t = (save, r) => ({ harm: 0, care: 0, excess: 0, spared: 0, killed: 0, ...(save.ledger?.[r] || {}) });
const _word = t => {
    const good = t.care + t.spared * 0.5, bad = t.harm + t.excess;
    return !good && !bad ? 'passed through' : good >= bad * 2 + 2 ? 'mended' : good > bad ? 'more mended than broken' : bad >= good * 2 + 4 ? 'broken' : bad > good ? 'more broken than mended' : 'as you found it';
};

/** @param {object} save  the session's working copy (core/SaveGame.js) */
export function epilogue(save) {
    const f = save.progress?.flags || {}, T = {}, sum = { harm: 0, care: 0, excess: 0, spared: 0, killed: 0 };
    for (const r of REGIONS) { T[r] = _t(save, r); for (const k in sum) sum[k] += T[r][k]; }
    const care = sum.care + sum.spared * 0.5, harm = sum.harm + sum.excess;
    const kind = care >= harm ? 'care' : 'harm';
    const seal = f['ending.choice'] || 'break';
    const pages = [];
    const page = (h, ...lines) => pages.push({ h, lines: lines.filter(Boolean) });

    page('Veyra',
        f['bram.barn'] === 'burned' ? 'Bram’s barn went up again in spring, on the same stones. There is one black beam in it. Bram wouldn’t have it out.' : 'Bram’s barn still stands. There is a new lantern over the door, on an iron hoop.',
        f['veyra.fire'] === 'ruin' ? 'Half the square is new timber. People still count the houses when they cross it.' : f['veyra.fire'] === 'none' ? 'The village stands as it stood, and the children play at being you.' : 'The burned roofs are thatched again, a paler yellow than the rest.',
        'At Lantern Night they light the first one from the Standing Stone. It has been warm ever since.');
    page('The Verdant Reach', _word(T.verdant).includes('broken') ? 'Thornwick bars its doors when the ground shakes. It never used to have bars.'
        : f['thornwick.mill'] === 'loud' ? 'Hobb had his wheel back by spring, as Maren said he might. Pell built the new dock two planks wider than the old one, out of spite.'
        : f['thornwick.mill'] === 'burned' ? 'The river is up to the bridge’s knees. The hillside over the throat is coming back green, from the bottom up.'
        : 'The river is up to the bridge’s knees, and Hobb’s wheel hasn’t stopped since. He complains about the noise. Nobody believes him.',
        'Doran still minds the stone on the bank. He looks at its foot every morning now.',
        f['act1.varn'] === 'asked' || f['ally.stonebound'] ? 'The Stonebound have taken down their gates. They say they’re watching. They say it more kindly.' : null);
    page('Saltmere', _word(T.saltmere).includes('broken') ? 'Nerys keeps a list of what the sea took, and another of what you did.' : 'Oriel counts the tides again, and now and then they come when she says.');
    page('The Emberwall', f['ally.emberwall'] === 'pledged' ? 'Talia Vorn put the Ember Guard to digging out the lower quarter, and dug with them.' : 'The pass was shut for a year. When it opened, nobody made a speech.',
        T.emberwall.harm > 4 ? 'There are names on the forge wall. You know some of them.' : 'The great forge burns lower than it did, and nobody is sorry.');
    page('Skyreach', f['skyreach.choice'] === 'chase' ? 'The monks rang the bell for three who didn’t come down from the temple stair. Senn sent you no letter.' : 'Every monk on the stair that night lived to be old, and bored their pupils with it.',
        'Kestrel has flown the whole way round the peaks without touching a rope. She says it was to win a bet.');
    page('The Glass Expanse', 'At the Scar the four orders put up one stone between them, after arguing a season about the wording.',
        'It says: CAEL. HE CAME BACK FOR US.', f['act4.accident'] === 'power' ? 'You go once a year. You haven’t yet stayed long.' : 'You go once a year, and tell him how it’s going.');
    page('Halcyra', f['ending.thessaly'] === 'spared' ? 'Master Thessaly was asked, by people from every village whose stone was cut, to explain it to them one at a time. It is expected to take the rest of his life.' : 'Nobody went down for Master Thessaly until morning. There was a silver coin on the floor, face up. There was a face on it.',
        f['camp.answer'] && f['ending.thessaly'] === 'spared' ? 'A parcel came for Bram, with no letter in it. It was his blanket. It had been washed, and mended.' : null,
        'High Lantern Corvane resigned an office he had never quite been running. Isolde Marr has it now. The window is open and the posters are down.');
    page('The seal', seal === 'mend' ? 'You gave the wedges back, one at a time, to the stones they were cut from. It took two years, and you walked it.' : 'You broke it. The wind has opinions now, and the rivers wander. In every kingdom there are children who can hum a pebble off the ground, and somebody to teach them.');
    page('You', f.charm === 'worn' ? 'You wear Cael’s charm. It hasn’t had anything to quiet for a long time.' : f.charm === 'refused' ? 'You never did put Cael’s charm on. You keep it in your pocket, and it’s worn smooth.' : null,
        kind === 'care' ? 'When people tell it, they start with what you put out, not what you lit.' : 'When people tell it, they start with what you broke. You don’t correct them. You go and help build it.',
        sum.killed ? null : 'And you did it all without killing anything. That part, nobody believes.');
    return { title: seal === 'mend' ? 'What Was Taken, Given Back' : 'No More Lanterns', kind, sum, pages: pages.filter(p => p.lines.length), tally: REGIONS.map(r => [PLACE[r] || NAMES[r] || r, _word(T[r])]),
        final: kind === 'care' ? '“You want to save everyone.”' : '“Nothing. That’s what makes you dangerous.”' };
}

const CREDITS = [['Elemental', ['A game by CLAW']], ['Story, design, code, models, sound', ['Made from nothing but numbers: every stone, wave, ember and bell here is computed as you play']],
    ['Built with', ['three.js', 'cannon-es', 'Capacitor']], ['For', ['Everyone who was told to be careful with it']]];

const SPEED = 34;            // px a second; a hand on the screen moves it along faster

/**
 * @param {object} o
 * @param {object} o.save
 * @param {Function|null} o.onTitle  back to the title (none: a test scene has no title)
 * @param {Function} o.onNewGamePlus
 * @param {Function} o.onFreeRoam
 */
export function showEnding({ save, onTitle, onNewGamePlus, onFreeRoam }) {
    audio.setTune('ending');
    const E = epilogue(save), el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
    const root = el('div', '', 'credits'), roll = el('div', '', 'roll'), ends = el('div', '', 'ends');
    root.id = 'credits';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Epilogue and credits');
    roll.append(el('h1', E.title));
    for (const p of E.pages) roll.append(el('h2', p.h), ...p.lines.map(l => el('p', l)));
    roll.append(el('h2', 'How you left them'));
    const t = el('div', '', 'tally');
    for (const [k, w] of E.tally) t.append(el('span', k), el('b', w), el('i'));
    roll.append(t, el('p', E.final));
    for (const [h, lines] of CREDITS) roll.append(el('h2', h), ...lines.map(l => el('p', l)));
    roll.append(el('h1', 'The End'));
    const go = (label, fn) => { const b = el('button', label); b.onclick = () => { stop(); fn(); }; ends.append(b); };
    if (onTitle) go('Return to Title', onTitle);
    go('New Game+', onNewGamePlus);
    go('Free Roam', onFreeRoam);
    Biz.mark('finish'); const share = Biz.shareBtn({ title: 'ELEMENTAL', big: `\u201c${E.title}\u201d`, line: 'I finished the story. The world remembers everything you break.' }); if (share) ends.append(share);
    root.append(roll, ends);
    document.body.append(root);
    let y = 0, last = performance.now(), fast = false, raf = 0, on = true;
    const step = now => {
        if (!on) return;
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        const end = roll.offsetHeight + innerHeight * 0.42;                 // stops with "The End" in the upper half
        if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) { root.style.overflowY = 'auto'; roll.style.top = '40px'; roll.style.transform = 'translate(-50%, 0)'; roll.style.paddingBottom = '140px'; return; }
        y = Math.min(end, y + SPEED * (fast ? 7 : 1) * dt);
        roll.style.transform = `translate(-50%, ${-y}px)`;
        raf = requestAnimationFrame(step);
    };
    const hold = v => () => { fast = v; };
    root.addEventListener('pointerdown', hold(true)); addEventListener('pointerup', hold(false));
    requestAnimationFrame(() => { root.classList.add('on'); last = performance.now(); raf = requestAnimationFrame(step); });
    function stop() { on = false; cancelAnimationFrame(raf); root.remove(); }
    return { stop, epilogue: E };
}
