// ============================================================
// UNIT — the core systems that need no browser: saves, the ledger, the
// scene conditions. Fast; runs in node.
//
// usage: node qa/unit.mjs
// ============================================================

// A localStorage for node.
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };

const { Session, readSlot, writeSlot, listSlots, blankSave, migrate, SAVE_VERSION } = await import('../src/core/SaveGame.js');
const { Ledger } = await import('../src/core/Ledger.js');
const { EventBus, EV } = await import('../src/core/EventBus.js');
const { whenHolds, parseWhen } = await import('../src/scene/when.js');
const { Progression } = await import('../src/core/Progression.js');

const pass = [], fail = [];
const check = (ok, msg) => (ok ? pass : fail).push(msg);

// ---- saves ---------------------------------------------------------------------------
{
    const s = new Session(1, null);
    s.work.progress.flags.met = true;
    s.setState('Barn', 'burned');
    s.checkpoint({ scene: 'veyra', spawn: { x: 1, z: 2, facing: 0 }, step: 'fire' });
    const r = readSlot(1);
    check(r && r.save.world.Barn === 'burned' && r.save.progress.flags.met === true && r.save.checkpoint.step === 'fire', 'a checkpoint writes flags, world state and where to return to the slot');

    s.setState('Barn', 'rebuilt');
    s.work.progress.flags.met = false;
    const cp = s.restore();
    check(s.state('Barn') === 'burned' && s.work.progress.flags.met === true && cp.scene === 'veyra', 'dying goes back to the checkpoint: what happened since is forgotten');

    // A damaged save falls back to its backup.
    s.checkpoint();                                     // a second write: the first becomes .bak
    localStorage.setItem('elemental.save.1', '{not json');
    const rec = readSlot(1);
    check(rec?.recovered === true && rec.save.world.Barn === 'burned', 'a corrupted save recovers from its backup');
    localStorage.setItem('elemental.save.1.bak', '{"version":2}');
    check(readSlot(1) === null, 'a save and backup both damaged: treated as empty (a new game), not a crash');
}
{
    mem.clear();
    localStorage.setItem('elemental.progress', JSON.stringify({ version: 1, els: { earth: { state: 'trained', power: 0.3, control: 0.6 } }, flags: { lesson1: { outcome: 'quiet' } } }));
    const r = readSlot(1);
    check(r?.migrated && r.save.version === SAVE_VERSION && r.save.progress.flags.lesson1.outcome === 'quiet' && r.save.progress.els.earth.control === 0.6, 'the old single save migrates into slot 1');
    check(migrate({ version: 99 }) === null && migrate('x') === null, 'an unknown save version is refused, not guessed');
    const slots = listSlots();
    check(slots.length === 3 && !slots[0].empty && slots[1].empty, `three slots listed (${slots.map(x => (x.empty ? '-' : x.slot)).join(' ')})`);
}
{
    mem.clear();
    const s = new Session(2, null, { persist: false });
    s.checkpoint();
    check(readSlot(2) === null, 'a non-persistent session (sandbox, QA) never writes');
}

// ---- progression lives in the session ---------------------------------------------------------
{
    mem.clear();
    EventBus.reset();
    const s = new Session(1, null);
    const p = new Progression('story', { session: s });
    p.grant('earth', 'control', 0.25, 'test');
    p.flags.caelTrust = 2;
    s.checkpoint();
    const s2 = new Session(1, readSlot(1).save);
    const p2 = new Progression('story', { session: s2 });
    check(p2.control('earth') === 0.25 && p2.flags.caelTrust === 2 && p2.state('water') === 'locked', 'Power, Control and flags survive a save and load');
    const sb = new Progression('sandbox', { session: s2 });
    sb.grant('earth', 'control', -1);
    const p3 = new Progression('story', { session: s2 });
    check(sb.state('water') === 'trained' && sb.power('earth') === 1 && p3.control('earth') === 0.25 && p3.state('water') === 'locked', 'the sandbox neither reads nor writes the story save');
}

// ---- the ledger ---------------------------------------------------------------------------------------
{
    EventBus.reset();
    const s = new Session(0, null, { persist: false });
    const owners = { Barn: 'civilian', Dummy: 'none' };
    const L = new Ledger(s, 'verdant', id => owners[id] || 'none');
    EventBus.emit(EV.FIRE_STARTED, { id: 'Barn', cause: 'player' });
    EventBus.emit(EV.FIRE_STARTED, { id: 'Dummy', cause: 'player' });
    EventBus.emit(EV.FIRE_STARTED, { id: 'Barn', cause: 'environment' });
    check(L.get('harm') === 0.5, `only the player's harm to things someone owns counts (harm ${L.get('harm')})`);
    EventBus.emit(EV.FIRE_OUT, { id: 'Barn', cause: 'player', doused: true });
    check(L.get('care') === 0.5, 'putting it out counts as care');
    for (let i = 0; i < 6; i++) EventBus.emit(EV.PIECE_BROKEN, { id: 'Barn_P0' + i, cause: 'player' });
    check(L.get('harm') === 6.5 && L.get('excess') === 1, `many pieces smashed at once is excess (harm ${L.get('harm')}, excess ${L.get('excess')})`);
    check(L.standingWord() === 'the cause of all this' || L.standingWord() === 'dangerous', `a kingdom you've harmed sees you as ${L.standingWord()}`);
    L.add('care', 20);
    check(L.standingWord() === 'saviour', `…and care can win it back (${L.standingWord()})`);
    check(L.get('harm', 'saltmere') === 0 && L.standing('saltmere') === 2, 'each kingdom keeps its own book; a stranger is "unpredictable"');
    check(L.chaos() > 7, `chaos adds up harm and excess everywhere (${L.chaos()})`);
    EventBus.emit(EV.CREATURE, { cause: 'player', to: 'fled' });
    check(L.get('spared') === 1, 'a creature driven off is counted as spared');
}

// ---- scene conditions -------------------------------------------------------------------------------------
{
    const flags = { 'seal.earth': true, act: 2 }, states = { Barn: 'burned' };
    const ctx = { flag: n => flags[n], state: id => states[id] };
    check(whenHolds('', ctx) && whenHolds('seal.earth', ctx) && !whenHolds('!seal.earth', ctx), 'showWhen: a flag, and its opposite');
    check(whenHolds('act=2, state:Barn=burned', ctx) && !whenHolds('act=3', ctx) && !whenHolds('state:Barn=rebuilt', ctx), 'showWhen: values and remembered world states, all must hold');
    check(parseWhen('good, ba d').some(c => c.bad), 'showWhen: nonsense is reported, not guessed');
}

// ---- Cael's charm -------------------------------------------------------------------------------------
{
    EventBus.reset();
    const s = new Session(3, null, { persist: false });
    const p = new Progression('story', { session: s });
    for (const el of ['fire', 'water', 'air']) p.setState(el, 'wild');
    p.setState('earth', 'trained');
    check(p.has('fire') && p.has('water') && p.has('earth'), 'without the charm, wild elements answer');
    p.flags.charm = 'worn';
    check(!p.has('fire') && !p.has('water') && !p.has('air') && p.has('earth') && p.live('fire') === 'locked' && p.state('fire') === 'wild',
        'the charm stills what is wild; what Cael has trained still answers');
    p.setState('fire', 'trained');
    check(p.has('fire'), 'an element trained under the charm comes back');
    // A surge is the player's: the ledger counts it (the awakening's doesn't).
    const L = new Ledger(s, 'verdant', () => 'civilian');
    EventBus.emit(EV.SURGE, { el: 'earth', cause: 'surge', hurt: ['Mira', 'Tam'] });
    EventBus.emit(EV.FIRE_STARTED, { id: 'Veyra_House_Tam_R0', cause: 'surge' });
    EventBus.emit(EV.FIRE_STARTED, { id: 'Veyra_House_Home_R0', cause: 'awakening' });
    check(L.get('harm') === 2.5, `a surge that hurts people and lights a roof is harm; the awakening's fire isn't (${L.get('harm')})`);
    L.dispose();
    // Abilities: their elements usable, and learned in the story.
    p.flags.charm = 'refused';
    const before = p.can('raise');
    p.flags['learned.raise'] = true;
    p.els.earth.control = 0.2;                       // level 3: raise needs 4
    const unsure = p.can('raise');
    p.els.earth.control = 0.3;                       // level 4
    check(!before && !unsure && p.can('raise') && !p.can('lava'), 'in the story an ability needs learning, and its Control level (raise: Earth Control 4); a combination needs both its elements usable too');
    const sb = new Progression('sandbox');
    check(['raise', 'freeze', 'lava', 'firestorm', 'mud', 'glide'].every(a => sb.can(a)), 'the sandbox knows every ability');
}

// ---- the building list in the schema matches the prefabs -----------------------------------------------
{
    const { PREFABS } = await import('../src/data/prefabs.js');
    const { TYPES } = await import('../src/scene/schema.js');
    const listed = TYPES.prefab.props.prefab.options || TYPES.prefab.props.prefab.values || [];
    const names = Object.keys(PREFABS);
    check(names.every(n => listed.includes(n)) && listed.every(n => names.includes(n)), `every prefab building is in the schema's list, and only those (${names.length})`);
    const bad = names.flatMap(n => PREFABS[n].pieces.filter(p => !TYPES[p.type]).map(p => `${n}:${p.type}`));
    check(bad.length === 0, `every prefab piece is a known type${bad.length ? ': ' + bad.join(', ') : ''}`);
}

// ---- creature tiers: the world fills in as the hero grows -------------------------------------------
{
    const { SPECIES, TIERS, tierFor } = await import('../src/data/creatures.js');
    const story = new Progression('story', { session: null });
    const sandbox = new Progression('sandbox', { session: null });
    const fresh = story.might(), full = sandbox.might();
    story.els.earth.power = 0.6; story.els.earth.control = 0.5; story.els.water.state = 'trained'; story.els.water.power = 0.4;
    const grown = story.might();
    story.flags.charm = 'worn';
    const charmed = story.might();
    const allTiered = Object.entries(SPECIES).every(([, s]) => s.tier >= 1 && s.tier <= 4 && typeof s.young === 'boolean');
    check(tierFor(fresh) === 1 && tierFor(grown) === 2 && tierFor(full) === 4 && charmed === grown && allTiered && TIERS[1] === 0,
        `creature tiers: a new hero faces tier 1, a grown one more, the sandbox everything; the charm doesn't lower it (${JSON.stringify({ fresh: +fresh.toFixed(2), grown: +grown.toFixed(2), full, tiers: [tierFor(fresh), tierFor(grown), tierFor(full)] })})`);
}

// ---- the end of the story: what the epilogue remembers, and New Game+ -----------------------------------
{
    const { epilogue } = await import('../src/ui/Ending.js');
    const { newGamePlus, blankSave } = await import('../src/core/SaveGame.js');
    const save = (flags, led = {}) => { const s = blankSave(2); s.meta.name = 'Rowan'; Object.assign(s.progress.flags, flags); Object.assign(s.ledger, led); return s; };
    const T = (o) => ({ harm: 0, care: 0, excess: 0, spared: 0, killed: 0, ...o }), text = e => e.pages.map(p => p.lines.join(' ')).join(' ');
    const kind = epilogue(save({ 'bram.barn': 'saved', charm: 'worn', 'ally.emberwall': 'pledged', 'skyreach.choice': 'protect', 'ending.thessaly': 'spared', 'ending.choice': 'mend' }, { verdant: T({ care: 9 }) }));
    const hard = epilogue(save({ 'bram.barn': 'burned', charm: 'refused', 'ally.emberwall': 'sealed', 'skyreach.choice': 'chase', 'ending.thessaly': 'left', 'ending.choice': 'break' }, { emberwall: T({ harm: 12, killed: 2 }) }));
    check(kind.kind === 'care' && /barn still stands/.test(text(kind)) && /You wear Cael/.test(text(kind)) && /gave the wedges back/.test(text(kind)) && kind.tally.length === 6
        && hard.kind === 'harm' && /barn went up again/.test(text(hard)) && /pass was shut/.test(text(hard)) && /three who didn/.test(text(hard)) && /You broke it/.test(text(hard)) && !/without killing/.test(text(hard)),
        'the epilogue: barn, charm, Emberwall, the monks, the seal and six kingdoms, told by what you did');
    const met = epilogue(save({ 'camp.answer': 'honest', 'ending.thessaly': 'spared' }));
    check(/his blanket/.test(text(met)) && !/his blanket/.test(text(kind)), 'the blanket comes back if you met him at the Cistern, and not from a save that never did');
    const s = save({ 'learned.glide': true, act4: 'done', charm: 'worn' }, { verdant: T({ care: 9 }) }); s.progress.els = { air: { state: 'trained', power: 0.5, control: 0.6 } };
    const n = newGamePlus(s);
    check(n.meta.name === 'Rowan' && n.meta.slot === 2 && n.progress.els.air.control === 0.6 && n.progress.flags['learned.glide'] && !n.progress.flags.act4 && !n.progress.flags.charm && n.progress.flags.ngplus === 1 && !(n.ledger.verdant?.care), 'New Game+ keeps what you learned and forgets what you did');
}

// ---- the sound language's numbers (data/sound.js; D-018) -------------------------------
{
    const { impactVoice, falloff, SOUND, HAPTICS } = await import('../src/data/sound.js');
    const pebble = impactVoice(0.2, 14), rock = impactVoice(1, 14), boulder = impactVoice(8, 14), soft = impactVoice(8, 3);
    check(boulder.hi < rock.hi && rock.hi < pebble.hi && boulder.lo <= rock.lo,
        `a heavier thing lands lower (thud start ${[pebble, rock, boulder].map(v => Math.round(v.hi)).join(' > ')} Hz)`);
    check(boulder.loud > rock.loud && soft.loud < boulder.loud && [pebble, rock, boulder, soft].every(v => v.loud > 0 && v.loud <= 1),
        `loudness grows with mass and speed and stays within 0..1 (${[pebble, rock, boulder, soft].map(v => v.loud.toFixed(2)).join(', ')})`);
    check(falloff(0) === 1 && falloff(SOUND.falloff.near) === 1 && falloff(SOUND.falloff.far) === 0 && falloff(20) > falloff(30) && falloff(30) > 0,
        'a sound fades with distance from the hero and is silent past the far edge');
    check(['LIGHT', 'MEDIUM', 'HEAVY'].every(k => HAPTICS.ms[k] > 0) && HAPTICS.ms.LIGHT < HAPTICS.ms.HEAVY,
        'haptic pulses: light is shorter than heavy');
}

// ---- the second cue for each element: shape as well as colour (data/cues.js; D-020) ----
{
    const { CUES, ringDuty, ringPattern } = await import('../src/data/cues.js');
    const { ELEMENT } = await import('../src/art/Palette.js');
    const keys = ['earth', 'fire', 'water', 'air'];
    const pairs = keys.flatMap((a, i) => keys.slice(i + 1).map(b => [a, b]));
    const apart = pairs.every(([a, b]) => CUES[a].glyph !== CUES[b].glyph && CUES[a].segments !== CUES[b].segments && Math.abs(ringDuty(a) - ringDuty(b)) >= 0.15);
    check(apart && keys.every(k => /^M/.test(CUES[k].glyph) && ringPattern(k).length > 0),
        `every element has its own glyph and ring cut, and no two rings are lit within 15% of each other (${keys.map(k => `${k} ${CUES[k].segments}x${ringDuty(k).toFixed(2)}`).join(', ')})`);
    // Why: Earth's and Fire's rune colours lose their hue difference for a deuteranope (Machado 2009, full
    // severity) and part with lightness alone; OKLab distance, normal vision vs deutan.
    const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map(lin);
    const mul = (M, v) => M.map(r => Math.max(0, r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
    const DEUT = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
    const oklab = v => {
        const [l, m, q] = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]].map(r => Math.cbrt(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
        return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * q, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q];
    };
    const d = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    const E = rgb(ELEMENT.earth.rune), F = rgb(ELEMENT.fire.rune);
    const seen = d(oklab(E), oklab(F)), deutSeen = d(oklab(mul(DEUT, E)), oklab(mul(DEUT, F)));
    check(CUES.earth.glyph !== CUES.fire.glyph && deutSeen < seen,
        `Earth and Fire differ in shape, since their colours close from ${seen.toFixed(3)} to ${deutSeen.toFixed(3)} apart (OKLab) for a deuteranope`);
}

// ---- feel tuning moved into data (data/feel.js): decided values stay decided ----------
{
    const F = await import('../src/data/feel.js');
    const AA = await import('../src/input/AimAssist.js');
    const PC = await import('../src/player/PlayerController.js');
    check(Math.abs(F.ASSIST.bend - 10 * Math.PI / 180) < 1e-9 && AA.ASSIST === F.ASSIST && PC.JUMP === F.JUMP && PC.CLIMB === F.CLIMB,
        'aim assist still bends within 10° (D-008), and the modules read the same tuning objects as data/feel.js');
    check(F.MOVE.walk < F.MOVE.run && F.MOVE.decel >= F.MOVE.accel && F.CAMERA.minDist < F.CAMERA.maxDist && F.TOUCH.ringAfter > 0 && F.GESTURE.flickSpeed > 0,
        `feel tuning is sane (walk ${F.MOVE.walk} < run ${F.MOVE.run} m/s, stops at least as sharply as it starts, ring after ${F.TOUCH.ringAfter} s)`);
}

// ---- the Training Arena: what a thumb drew, and the table of moves ----------
{
    const T = await import('../src/data/training.js');
    const { readMotion, readStance, nextInString, strokeEnd, beat, elementFor } = await import('../src/training/Motions.js');
    const line = (dx, dy, n = 8) => Array.from({ length: n + 1 }, (_, i) => ({ x: 600 + dx * i / n, y: 200 + dy * i / n }));
    const ring = (r, dir, turns = 1, n = 16) => Array.from({ length: n + 1 }, (_, i) => ({ x: 600 + Math.cos(dir * i / n * turns * 6.283) * r, y: 200 + Math.sin(dir * i / n * turns * 6.283) * r }));
    const bow = Array.from({ length: 9 }, (_, i) => ({ x: 560 + i * 14, y: 200 - Math.sin(i / 8 * Math.PI) * 18 }));          // a thumb's sideways swipe is an arc
    const read = { tap: readMotion([{ x: 600, y: 200 }, { x: 606, y: 203 }]), up: readMotion(line(18, -90)), down: readMotion(line(-10, 80)), left: readMotion(line(-90, 20)), right: readMotion(line(90, -25)), bow: readMotion(bow),
        circle: readMotion(ring(40, 1)), back: readMotion(ring(30, -1)), open: readMotion(ring(45, 1, 0.85)) };
    check(JSON.stringify(read) === JSON.stringify({ tap: 'tap', up: 'up', down: 'down', left: 'side', right: 'side', bow: 'side', circle: 'circle', back: 'circle', open: 'circle' }), `the arena reads a thumb: taps, strokes, a bowed swipe, circles either way and not quite closed (${Object.values(read)})`);
    check(readStance({ x: 0, y: 1 }, 0) === 'toward' && readStance({ x: 0, y: -1 }, 0) === 'back' && readStance({ x: 1, y: 0.3 }, 0) === 'still' && readStance({ x: 0.7, y: 0.7 }, 0) === 'still' && readStance({ x: 0, y: 1 }, 2) === 'air',
        'toward, back and in the air are stances; sideways and slantwise are not');
    let l = null; const s = []; for (let i = 0; i < 4; i++) { l = nextInString(l, 'tap', i * 0.5); s.push(l.stance); }
    check(s.join() === 'still,toward,air,still' && nextInString(l, 'up', 2).stance === 'still' && nextInString(l, 'tap', 60).stance === 'still', `the same motion again is the next of its string; another motion, or a wait, starts over (${s})`);
    const all = T.ELEMENTS.flatMap(e => T.MOTIONS.flatMap(m => T.STANCES.map(k => T.MOVES[e][m][k])));
    check(all.length === 80 && all.every(m => m?.name && m.kind) && new Set(all.map(m => m.name)).size === 80 && Object.keys(T.COMBOS).filter(k => k.split('+').every(e => T.ELEMENTS.includes(e))).length === 6, `eighty moves, no two the same name, and six combinations (${new Set(all.map(m => m.name)).size})`);
    // The thumb that stays down: where the stroke ended, and what comes after leads it.
    const then = (a, dx, dy, n = 8) => { const e = a[a.length - 1]; return a.concat(Array.from({ length: n }, (_, i) => ({ x: e.x + dx * (i + 1) / n, y: e.y + dy * (i + 1) / n }))); };
    const wrong = [];
    for (const [k, a, dx, dy] of [['up', line(6, -90), 60, 0], ['up', line(0, -90), 0, 70], ['side', line(90, 5), 0, -60], ['down', line(3, 90), -60, 0], ['side', bow, 5, -50], ['side', bow, -60, 0]]) { const p = then(a, dx, dy), n = strokeEnd(p); if (!n || readMotion(p.slice(0, n)) !== k || Math.hypot(p[n - 1].x - a.at(-1).x, p[n - 1].y - a.at(-1).y) > 24) wrong.push([k, dx, dy, n]); }
    // No part of a stroke or a circle, of any size, either way, drawn fast or slow, looks like the end of one.
    const never = [line(5, -120), line(130, 12), bow, ...[22, 30, 45, 60, 90, 140].flatMap(q => [1, -1].flatMap(d => [10, 16, 40].map(n => ring(q, d, 0.92, n)))),
        ...[[60, 30], [30, 60], [75, 40], [45, 28], [90, 42]].flatMap(([a, b]) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap(k => [1, -1].flatMap(d => [20, 40].map(n => Array.from({ length: n + 1 }, (_, i) => ({ x: 600 + Math.cos(d * i / n * 5.9 + k * 0.785) * a, y: 200 + Math.sin(d * i / n * 5.9 + k * 0.785) * b })))))),
    ].filter(p => p.some((_, i) => (e => e && readMotion(p.slice(0, e)) !== 'circle')(strokeEnd(p.slice(0, i + 1)))));
    check(!wrong.length && !never.length && strokeEnd(then(ring(45, 1, 1.0, 24), 0, 80)) > 0, `a corner ends a stroke, and a circle never looks like one (${JSON.stringify(wrong)}, ${never.length})`);
    check(beat(line(0, -80)) && !beat(ring(45, 1, 0.5)) && beat(ring(45, 1, 0.95)) && !beat(line(3, 3)), 'a stroke that stops a moment is one; half a circle is not');
    const H = { tap: 'fire', up: 'earth', side: 'water', circle: 'air' };
    check(elementFor(H, 'down', 'water') === 'water' && elementFor(H, 'down', null) === 'fire' && elementFor({ ...H, side: 'fire' }, 'down', 'water') === 'fire' && elementFor(H, 'up', 'water') === 'earth', 'a swipe down is the element used last, if it is still one of yours');
    check(all.every(m => { const w = T.wayOf(m); return m.id === `${m.id.split('.')[0]}.${w.join('.')}`; }) && Object.values(T.COMBOS).every(c => T.FINISH[c.name]?.name) && new Set(Object.values(T.COMBOS).map(c => c.name)).size === Object.keys(T.COMBOS).length && new Set(Object.values(T.FINISH).map(f => f.name)).size === 8, 'every move knows which way it goes, and every pair has a name of its own and an end');
}

// ---- the arena: the moves you choose (D-042) ------------------------------------------------
{
    const T = await import('../src/data/training.js'), S = await import('../src/training/Sets.js'), { homes } = await import('../src/training/Motions.js'), { takes } = await import('../src/training/Tempo.js'), { swung } = await import('../src/training/Swing.js'), { scale } = await import('../src/training/Power.js');
    const js = JSON.stringify, each = T.ELEMENTS.flatMap(e => T.MOTIONS.flatMap(m => Object.entries(T.MOVES[e][m]).map(([k, v]) => ({ e, m, k, v })))), spare = each.filter(q => q.v.spare), of4 = each.filter(q => !q.v.sub);
    check(of4.length === 127 && spare.length === 47 && new Set(each.map(q => q.v.name)).size === each.length && T.ELEMENTS.every(e => T.MOTIONS.every(m => [7, 8].includes(Object.keys(T.MOVES[e][m]).length))) && each.every(q => q.v.id === `${q.e}.${q.m}.${q.k}` && T.wayOf(q.v)[0] === q.m && T.STANCES.includes(T.wayOf(q.v)[1])),
        `forty-seven more moves, at least two for every stroke of every element, and no two of the hundred and twenty-seven the same name (${of4.length})`);
    const harm = v => (v.dmg || 0) * (v.splits ? v.splits.n * v.splits.share : v.returns || v.both ? 2 : v.ring || v.row ? 1 : v.kind === 'rain' ? 1 : v.n || 1) + (v.sticks?.dmg || 0) + (v.leash?.snap || 0) || v.mine?.dmg || (v.dps || 0) * v.secs || 0;
    const wild = spare.filter(({ v }) => v.name !== 'Vanish' && (harm(v) < 5 || harm(v) > 26)), long = spare.filter(({ v }) => !v.says || v.says.length > 60);
    check(!wild.length && !long.length, `none of them is worth much more or less than the others, and each says what it does in a line (${js([wild.map(q => [q.v.name, harm(q.v)]), long.map(q => q.v.name)])})`);
    check(scale(T.MOVES.fire.circle.trap, 1.5).mine.dmg === 27 && swung(T.MOVES.fire.circle.trap, { w: 1, s: 0, l: 0 }).mine.dmg > 18 && T.MOVES.fire.circle.trap.mine.dmg === 18, 'what lies in a trap grows as the rest does');
    // One scale (D-046): what a move does when it lands, fire that clings included, against what it takes to make. qa/balance.js holds it to that in the arena.
    const { heft } = await import('../src/training/Tempo.js'), worth = v => harm({ ...v, dmg: v.dmg || v.then?.dmg || v.under?.dmg }) + 3 * (v.burn || v.then?.burn || v.under?.burn || v.mine?.burn || 0), of = { light: [], mid: [], heavy: [] };
    for (const { v } of of4) if (S.role(v) !== 'guard' && !v.curtain && !v.mine && !v.roots && !v.eye && v.kind !== 'rain' && worth(v)) of[heft(v)].push([v.name, worth(v)]);
    const mids = Object.fromEntries(Object.entries(of).map(([k, l]) => [k, l.map(q => q[1]).sort((a, b) => a - b)[l.length >> 1]])), off = Object.entries({ light: [8, 18.5], mid: [8, 28], heavy: [10, 32] }).flatMap(([k, [lo, hi]]) => of[k].filter(q => q[1] < lo || q[1] > hi));
    check(mids.light < mids.mid - 3 && mids.mid < mids.heavy - 5 && !off.length, `the longer a move takes, the more it does (${js(mids)}; off the scale: ${js(off)})`);
    // Every place, everything it can be.
    let n = 0; const odd = [];
    for (const e of T.ELEMENTS) for (const m of T.MOTIONS) for (const s of T.STANCES) { const c = S.choices(e, m, s); n += c.length; if (c[0].key !== s || c.some(q => q.mv.dive && s !== 'air')) odd.push([e, m, s]); for (const q of c) { const w = S.put(S.blank(), e, m, s, q.key); if (S.moveAt(w, e, m, s) !== q.mv || S.changed(w, 'all') !== (q.key === s ? 0 : 1) || js(S.tidy(JSON.parse(js(w)))) !== js(w)) odd.push([e, m, s, q.key]); } }
    const dives = T.ELEMENTS.flatMap(e => T.MOTIONS.flatMap(m => Object.values(T.MOVES[e][m]).filter(v => v.dive)));
    check(!odd.length && n === 508 - dives.length * 3 && dives.length > 0, `any place takes any move of its stroke, its own first, keeps it, and gives it back; a dive only from the air (${n}, ${js(odd.slice(0, 4))})`);
    const junk = S.tidy({ mix: 'lava', home: { tap: 'mud', up: 'water', down: 'fire' }, moves: { 'fire.tap.still': 'constructor', 'fire.tap.back': 'lob', 'x.y.z': 'split', 'earth.down.still': 'air', 'air.tap.air': 'needle', 'fire.up.still': 3 } });
    check(js(junk) === js({ name: '', mix: 'all', home: { up: 'water' }, moves: { 'air.tap.air': 'needle' } }) && js(S.tidy(null)) === js(S.blank()) && S.moveAt(null, 'fire', 'tap', 'still').name === 'Fireball', `an old or broken save is what is left of it, and nothing worse (${js(junk)})`);
    // Whose stroke is whose.
    const bad = [];
    for (const mix of T.MIXES) for (const m of ['tap', 'up', 'side', 'circle']) for (const e of mix === 'all' ? T.ELEMENTS : mix.split('+')) { const w = S.give(S.blank(mix), mix, m, e), h = S.homeOf(w, mix), els = mix === 'all' ? T.ELEMENTS : mix.split('+'); if (h[m] !== e || !els.every(q => Object.values(h).includes(q)) || Object.values(h).some(q => !els.includes(q))) bad.push([mix, m, e, h]); }
    const sw = S.give(S.blank(), 'all', 'tap', 'air'), again = S.give(sw, 'all', 'tap', 'fire');
    check(!bad.length && js(S.homeOf(sw, 'all')) === js({ ...homes('all'), tap: 'air', circle: 'fire' }) && js(again.home) === '{}' && js(S.homeOf(sw, 'fire')) === js(homes('fire')), `any stroke can be any of your elements, and none is ever left without one (${js([S.homeOf(sw, 'all'), bad[0] || ''])})`);
    // Dealt: no move twice in a stroke, a guard still where there was one; and a bot's, which knows what each is for.
    const twice = [], lost = [];
    for (let i = 0; i < 200; i++) { const w = S.surprise(S.blank(T.MIXES[i % T.MIXES.length])); if (js(S.tidy(w)) !== js(w)) lost.push(w); for (const m of T.MOTIONS) for (const e of T.ELEMENTS) { const L = T.STANCES.map(s => S.moveAt(w, e, m, s)); if (new Set(L).size < 4) twice.push(L.map(q => q.name)); if (S.role(T.MOVES[e][m].back) === 'guard' && S.role(L[2]) !== 'guard') lost.push(L[2].name); } }
    check(!twice.length && !lost.length && Object.keys(S.surprise(S.blank()).moves).length > 8, `Surprise me deals every stroke again, nothing twice, and stepping back still guards (${js([twice[0] || '', lost[0] || ''])})`);
    const own = T.ELEMENTS.flatMap(e => ['near', 'far', 'guard'].map(j => [e, j, S.places(S.NOTHING, j, () => e)]));
    const trap = S.put(S.blank(), 'fire', 'tap', 'still', 'toward'), b = S.shuffled(S.blank(), 1);
    check(own.every(([, j, p]) => js([...p].sort()) === js([...T.BOT[j]].sort())) && S.places(trap, 'near', () => 'fire').includes('tap.still') && !S.places(trap, 'far', () => 'fire').includes('tap.still') && Object.keys(b.moves).length > 20 && Object.entries(b.moves).every(([at, k]) => { const [e, m, s] = at.split('.'); return T.MOVES[e][m][k].spare && S.role(T.MOVES[e][m][k]) === S.role(T.MOVES[e][m][s]); }) && !Object.keys(S.shuffled(S.blank(), 0).moves).length,
        `a bot plays the usual list as it did, and knows what a changed one is for (${Object.keys(b.moves).length})`);
    check(spare.every(({ v }) => { const t = takes(v); return t.wind > 0 && t.breath > 0; }), 'the new ones take time and breath too');
}

// ---- the arena: what each element becomes (D-050) -------------------------------------------
{
    const T = await import('../src/data/training.js'), B = await import('../src/data/subtypes.js'), S = await import('../src/training/Sets.js'), { takes, heft } = await import('../src/training/Tempo.js'), { lessons } = await import('../src/training/Coach.js');
    const subs = T.ELEMENTS.flatMap(e => T.MOTIONS.map(m => ({ e, m, v: T.MOVES[e][m][B.SUB_OF[e]] })));
    check(subs.length === 20 && subs.every(({ e, m, v }) => v?.sub === B.SUB_OF[e] && B.SUBS[v.sub].of === e && v.el === e && v.id === `${e}.${m}.${v.sub}` && T.wayOf(v)[0] === m && v.says && v.says.length <= 60) && Object.keys(B.SUBS).length === 4,
        'four subtypes, one of each element, and one move of each for every stroke, that goes the way of its stroke');
    check(subs.every(({ v }) => Math.abs(takes(v).breath - T.TEMPO[heft(v)].breath * B.SPECIAL.breath) < 1e-9 && takes(v).breath >= B.SPECIAL.least) && B.SPECIAL.breath >= 1.5 && B.SPECIAL.breath * T.TEMPO.heavy.breath < 0.6, `they take more breath than anything of their weight, and never all of it (${T.TEMPO.mid.breath} becomes ${(B.SPECIAL.breath * T.TEMPO.mid.breath).toFixed(2)})`);
    // They are made by holding first: none is on offer for a stroke, and no save can put one there.
    check(T.ELEMENTS.every(e => T.MOTIONS.every(m => T.STANCES.every(s => S.choices(e, m, s).every(c => !c.mv.sub)))) && !Object.keys(S.tidy({ moves: { 'air.tap.still': 'lightning' } }).moves).length && S.moveAt(null, 'air', 'tap', 'lightning').name === 'Lightning Bolt', 'they are made by holding first, and never take the place of a move');
    // Any two that are not the same make something, whichever came first; the four and what they become.
    const all8 = [...T.ELEMENTS, ...Object.keys(B.SUBS)], none = all8.flatMap(a => all8.filter(b => b !== a).filter(b => !B.pairOf(T.COMBOS, a, b) || B.pairOf(T.COMBOS, a, b) !== B.pairOf(T.COMBOS, b, a) || !T.FINISH[B.pairOf(T.COMBOS, a, b).name]).map(b => `${a}+${b}`));
    check(!none.length && all8.every(a => !B.pairOf(T.COMBOS, a, a)) && B.pairOf(T.COMBOS, 'lava', 'water').name === 'Steam' && B.pairOf(T.COMBOS, 'water', 'lightning').name === 'Live Water' && Object.keys(T.COMBOS).length === 18, `any two of the eight make something, either way round, with an end to it; eighteen of them (${none})`);
    // …so somebody with one element has a pair as well.
    const taught = T.MIXES.filter(mix => { const L = lessons(mix, true).filter(s => s.spark); return L.filter(s => s.need[0] === 'move').length === 5 && L.some(s => s.need[0] === 'combo') && L.every(s => s.title && s.text && !/undefined/.test(s.title + s.text)); });
    check(taught.length === T.MIXES.length, 'the lessons teach the spark, all five strokes after it, and a pair, whatever you fight with');
}

// ---- the arena: what a move takes, and what the lessons teach ----------------------------
{
    const T = await import('../src/data/training.js'), { takes, breathe, heft, made } = await import('../src/training/Tempo.js'), { lessons } = await import('../src/training/Coach.js');
    const all = T.ELEMENTS.flatMap(e => T.MOTIONS.flatMap(m => T.STANCES.map(k => ({ ...T.MOVES[e][m][k], el: e }))));
    const slow = all.every(m => { const t = takes(m); return t.wind > 0 && t.rest >= 0.4 && t.breath > 0; }), bolt = takes(all.find(m => m.kind === 'bolt')), wave = takes(all.find(m => m.kind === 'wave' && !m.heft));
    check(slow && wave.wind > bolt.wind && wave.rest > bolt.rest && wave.breath > bolt.breath && all.every(m => T.TEMPO[heft(m)]), 'every one of the eighty moves takes time and breath, and heavy ones more');
    // The same move as fast as it goes, for a minute; then different ones.
    const minute = pick => { const f = { breath: 1, winded: false, last: null }; let t = 0, n = 0; while (t < 60) { const mv = pick(n++), k = takes(mv, f, t), d = k.wind + k.rest; breathe(f, k.breath); f.last = made(mv, f, t); breathe(f, -T.TEMPO.back * d); t += d; } return n / 60; };
    const one = { id: 'a', kind: 'bolt' }, two = [{ id: 'a', kind: 'bolt', el: 'fire' }, { id: 'b', kind: 'lash', el: 'water' }], same = minute(() => one), mixed = minute(n => two[n % 2]);
    const row = n => { const f = { breath: 1, last: null }; let k; for (let i = 0; i <= n; i++) { k = takes(one, f, i * 0.6); f.last = made(one, f, i * 0.6); } return k.dear; };
    check(row(0) === 1 && row(1) === T.TEMPO.again.cost && row(2) > row(1) && row(9) === T.TEMPO.again.most && takes(two[1], { last: made(two[0], {}, 0) }, 0.6).dear < 1 && takes(one, { last: made(one, {}, 0) }, 9).dear === 1, `the same move again costs more each time (${[0, 1, 2, 3, 9].map(row).join(', ')}), another element less, and it is forgotten after a while`);
    check(same < 1.4 && same < mixed, `nobody can spam: one light move over and over ${same.toFixed(2)} a second, two in turn ${mixed.toFixed(2)}`);
    for (const el of T.MIXES) for (const moving of [true, false]) {
        const L = lessons(el, moving), taught = new Set(L.filter(s => s.need[0] === 'move' && !s.spark).map(s => s.need[1])), kinds = new Set(L.map(s => s.need[0]));
        check(taught.size === (moving ? 20 : 16) && ['lock', 'steer', 'hold', 'ride', 'block', 'meet', 'answer', 'free'].every(k => kinds.has(k)) && L.every(s => s.title && s.text && !/undefined/.test(s.title + s.text)) && (moving || !L.some(s => s.stick)), `the lessons for ${el}${moving ? '' : ', without moving'}: every move, and what to do when hit (${L.length} steps)`);
    }
    const falls = all.filter(m => m.kind === 'rain' || m.dive || m.then?.dive), up = T.ABOVE.from / T.ABOVE.speed;
    check(falls.length === 11 && up > T.TEMPO.mid.wind + T.TEMPO.light.rest, `eleven moves come from above, and there is time to answer (${up.toFixed(2)} s in the air)`);
}

// ---- the arena: how a stroke was made, and what that does to the move (D-038) -------------
{
    const T = await import('../src/data/training.js'), { readSwing, swung, usual, clean, told, curve } = await import('../src/training/Swing.js'), { takes } = await import('../src/training/Tempo.js');
    // A straight stroke of `len` px at `deg` (0: right, 90: up), taking `ms`; a circle `d` px across.
    const line = (len, deg, ms, n = 12) => Array.from({ length: n + 1 }, (_, i) => ({ x: 600 + Math.cos(deg / 57.3) * len * i / n, y: 250 - Math.sin(deg / 57.3) * len * i / n, t: 1000 + ms * i / n }));
    const ring = (d, ms, way = 1, n = 28) => Array.from({ length: n + 1 }, (_, i) => ({ x: 600 + Math.cos(i / n * 6.283 * way) * d / 2, y: 200 + Math.sin(i / n * 6.283 * way) * d / 2, t: 1000 + ms * i / n }));
    const rd = (p, m, mine) => readSwing(p, m, mine || usual()), zero = g => g.w === 0 && g.s === 0 && g.l === 0, js = JSON.stringify;
    const plain = [rd(line(120, 90, 110), 'up'), rd(line(100, 84, 120), 'up'), rd(line(150, 97, 170), 'up'), rd(line(130, 4, 120), 'side'), rd(line(110, 176, 90), 'side'), rd(ring(90, 330), 'circle'), rd([{ x: 1, y: 1, t: 0 }, { x: 1, y: 1, t: 90 }], 'tap')];
    check(plain.every(zero), `an ordinary stroke makes the move as it is written (${js(plain.find(g => !zero(g)) || 'all of them')})`);
    const slow = rd(line(120, 90, 420), 'up'), fast = rd(line(130, 90, 38), 'up'), press = rd([{ x: 1, y: 1, t: 0 }, { x: 1, y: 1, t: 335 }], 'tap');
    check(slow.w > 0.9 && fast.w < -0.9 && press.w === 1, `slow is hard, a flick is quick, a tap pressed longer is hard (${[slow.w, fast.w, press.w].map(v => v.toFixed(2))})`);
    const waits = line(120, 90, 110).map((p, i) => ({ ...p, t: i ? p.t + 700 : p.t }));
    check(rd([...waits, { ...waits.at(-1), t: waits.at(-1).t + 400 }], 'up').w === 0, 'a thumb that waits before it goes, or rests after, was not slow');
    const lean = [rd(line(130, 55, 120), 'up').l, rd(line(130, 125, 120), 'up').l, rd(line(130, 38, 120), 'side').l, rd(line(130, -38, 120), 'side').l, rd(line(130, 142, 120), 'side').l];
    check(lean[0] > 0.7 && lean[1] < -0.7 && lean[2] > 0.7 && lean[3] < -0.7 && lean[4] > 0.7, `leaned, it says which way; sideways, whether it rose or fell, to either side (${lean.map(v => v.toFixed(2))})`);
    const cw = rd(ring(90, 330), 'circle'), ccw = rd(ring(90, 330, -1), 'circle'), wide = rd(ring(210, 800), 'circle'), tight = rd(ring(36, 130), 'circle');
    check(cw.way === 1 && ccw.way === -1 && wide.s === 1 && tight.s === -1 && rd(line(300, 90, 270), 'up').s === 1 && rd(line(44, 90, 40), 'up').s === -1, `a circle's way round and its width; a stroke's length (${js([cw, ccw, wide, tight].map(g => [g.way, g.s]))})`);
    // It learns whose thumb it is, and no further than its bounds.
    const mine = usual(), brisk = line(150, 90, 80); const before = rd(brisk, 'up', mine).w; for (let i = 0; i < 60; i++) readSwing(brisk, 'up', mine, true); const after = rd(brisk, 'up', mine).w; for (let i = 0; i < 400; i++) readSwing(line(150, 90, 12), 'up', mine, true);
    check(before < 0 && after === 0 && mine.line === T.SWING.bounds.line[1] && usual({ line: 'x', round: -4 }).round === T.SWING.usual.round, `a fast thumb's ordinary stroke becomes ordinary (${before.toFixed(2)}, ${after}), within bounds; a spoiled save starts again`);
    // What it does to all eighty: harder is slower and dearer, quicker lighter and cheaper, and neither wins by much over a string of them.
    const all = T.ELEMENTS.flatMap(e => T.MOTIONS.flatMap(m => T.STANCES.map(k => T.MOVES[e][m][k]))), harm = m => m.dmg || m.dps || m.then?.dmg || m.under?.dmg || 0, rate = m => { const t = takes(m); return harm(m) / (t.wind + t.rest); };
    const odd = all.filter(m => { const h = swung(m, { w: 1 }), q = swung(m, { w: -1 }), a = takes(m), b = takes(h), c = takes(q); return !(b.wind > a.wind && b.breath > a.breath && c.wind < a.wind && c.breath < a.breath && (!harm(m) || (harm(h) > harm(m) && harm(q) < harm(m)))); }), k = all.filter(harm).flatMap(m => [1, -1].map(w => rate(swung(m, { w })) / rate(m)));
    check(!odd.length && Math.min(...k) > 0.88 && Math.max(...k) < 1.12, `hard and quick, for all eighty: a trade, never simply better (harm a second against the plain move: ${Math.min(...k).toFixed(2)} to ${Math.max(...k).toFixed(2)})${odd.length ? ' ODD: ' + odd.map(m => m.name) : ''}`);
    const same = all.every(m => swung(m, { w: 0, s: 0, l: 0 }) === m), bad = js(clean({ w: 'x', s: 9, l: -Infinity }));
    check(same && bad === '{"w":0,"s":1,"l":0}' && all.every(m => { const o = swung(m, { w: 1, s: -1, l: 1 }); return Object.values(o).every(v => typeof v !== 'number' || Number.isFinite(v)) && !('undefined' in o); }), `nothing read, nothing changed; what comes over the wire is kept in bounds (${bad})`);
    check(told(T.MOVES.earth.up.still, { w: 1, s: 1, l: 1 }, 'up') === 'hard, far, from the right' && told(T.MOVES.water.side.still, { w: -1, s: 0, l: -1 }, 'side') === 'quick, low' && told(T.MOVES.fire.up.back, { w: 0, s: 0, l: 1 }, 'up') === '' && curve(0) === 0 && curve(1) === 0 && Math.abs(curve(2 / 3) - 1) < 1e-9, 'and it is said in a word or two, only where it did something');
}

// ---- the arena: what doing a thing well opens ---------------------------------------------
{
    const T = await import('../src/data/training.js'), { Mastery } = await import('../src/training/Mastery.js');
    const m = new Mastery(), need = T.MASTERY.block.need; let opened = 0;
    for (let i = 0; i < need + 3; i++) if (m.did('block')) opened++;
    check(opened === 1 && m.open('block') && !m.open('answer') && m.n.block === need && !m.did('nothing'), `five blocks open the Counter, once (${JSON.stringify(m.n)})`);
    const kept = new Mastery(JSON.parse(JSON.stringify(m.n))), bad = new Mastery({ block: 'x', answer: -4, what: 9 });
    check(kept.open('block') && bad.n.block === 0 && bad.n.answer === 0 && !('what' in bad.n), 'it is kept, and a spoiled save starts again rather than breaking');
    check(T.ELEMENTS.every(e => T.RIDES[e].end.dmg > 0 && T.RIDES[e].end.el === e && T.MASTERY[`ride.${e}`].name === T.RIDES[e].end.name) && new Set(T.ELEMENTS.map(e => T.RIDES[e].stance)).size === 4, 'every element has its own ride, and its own way to end it');
}

// ---- the arena: one move against another, and how a move grows -------------------------
{
    const T = await import('../src/data/training.js'), { meet, makes } = await import('../src/training/Clash.js'), { rankOf, scale } = await import('../src/training/Power.js');
    const f = (el, force) => ({ el, force }), M = (a, b) => meet(a, b);
    const even = M(f('fire', 10), f('fire', 10)), wf = M(f('water', 10), f('fire', 10)), fi = M(f('fire', 10), f('ice', 10)), big = M(f('air', 40), f('earth', 5));
    check(!even.a && !even.b && wf.a > 0 && !wf.b && fi.a > 0 && !fi.b && big.a > 0 && !big.b, 'two moves meet: like stops like, water puts out fire, fire melts ice, and enough force beats any element');
    const kinds = [...T.ELEMENTS, 'ice']; let sound = true;
    for (const a of kinds) for (const b of kinds) for (const k of [0.2, 0.8, 1, 1.3, 6]) {
        const r = M(f(a, 10 * k), f(b, 10)), q = M(f(b, 10), f(a, 10 * k));
        if (r.a !== q.b || r.b !== q.a || (r.a && r.b) || Math.max(r.a, r.b) > 1 || (r.a && r.a < T.CLASH.least) || (r.b && r.b < T.CLASH.least)) sound = false;
        if (makes(a, b) !== makes(b, a)) sound = false;
    }
    check(sound, 'whoever is named first, the same one wins; never both, and the winner keeps between the least and all of itself');
    const at = T.POWER.at;
    check([0, at[1] - 1, at[1], at[2], 1e4].map(rankOf).join() === '0,0,1,2,2', `an element's rank follows the damage it has landed (${at})`);
    const mv = T.MOVES.fire.tap.still, was = JSON.stringify(mv), up = scale(mv, 1.5);
    check(up.dmg === mv.dmg * 1.5 && up.r > mv.r && up.r < mv.r * 1.5 && JSON.stringify(mv) === was && scale(mv, 1) !== mv, 'a stronger move hurts by its power and grows by the root of it; the list itself never changes');
}

// ---- mixing elements, and the online duel's referee ---------------------------------------
{
    const T = await import('../src/data/training.js'), { elementsOf, homes, mixOf } = await import('../src/training/Motions.js');
    {   // What another phone says it looks like is only ever one of what there is.
        const { FIGHTER, USUAL, fighter, fighterLook } = await import('../src/data/looks.js'), keys = Object.keys(FIGHTER), js = JSON.stringify;
        const odd = [null, 'x', {}, 7].map(fighter), bad = fighter([99, -1, 1.5, '2', null, NaN, 3, {}, Infinity]), short = fighter([1]);
        check(odd.every(q => q === null) && js(bad) === js(USUAL.map((n, i) => i === 6 ? 3 : n)) && js(short) === js([1, ...USUAL.slice(1)]) && fighter([...USUAL, 4, 4]).length === keys.length, `a look that comes from outside is only ever made of what there is (${js([bad, short])})`);
        const all = keys.flatMap((k, i) => FIGHTER[k].of.map((v, n) => fighterLook(USUAL.map((u, j) => j === i ? n : u))));
        check(all.every(l => l.scale === 1 && l.conduit && ['skin', 'hair', 'tunic', 'cloak', 'cloakIn', 'trim'].every(k => Number.isInteger(l[k]))) && keys.every(k => !FIGHTER[k].says || FIGHTER[k].says.length === FIGHTER[k].of.length), `whatever they wear, everybody is the same size (${all.length} choices)`);
    }
    const { DUEL, NET } = await import('../src/data/net.js'), { RULES, isCode, newCode } = await import('../server/src/rules.js'), { Room, Meter } = await import('../server/src/room.js');
    check(T.MIXES.length === 15 && new Set(T.MIXES).size === 15 && T.MIXES.every(m => mixOf(elementsOf(m)) === m), 'all four elements, or any of them: fifteen choices');
    check(JSON.stringify(homes('all')) === JSON.stringify(T.HOME) && T.MIXES.every(m => { const h = homes(m), els = elementsOf(m); return Object.keys(T.HOME).every(k => els.includes(h[k]) && (!els.includes(T.HOME[k]) || h[k] === T.HOME[k])) && els.every(e => Object.values(h).filter(x => x === e).length >= Math.floor(4 / els.length)); }), 'each element keeps its own motion, and those left over are shared out evenly');
    check(NET.v === RULES.v && ['wins', 'round', 'silent', 'gone', 'pick'].every(k => DUEL[k] === RULES[k]) && Array.from({ length: 200 }, () => newCode()).every(c => isCode(c) && NET.code.test(c)), 'the game and the server have the same rules and the same codes');

    // A room, by a clock we move.
    const room = () => { const sent = [[], []], r = new Room((s, m) => sent[s].push(m)); r.join('', 1000, 'a'); r.join('', 1000, 'b'); return { r, sent, last: (s, k) => sent[s].filter(m => m.k === k).pop(), start: now => { r.message(0, { k: 'pick', els: ['fire'], ready: true }, now); r.message(1, { k: 'pick', els: ['air', 'water', 'plasma'], ready: true }, now); } }; };
    const q = room();
    q.r.message(0, { k: 'pick', els: ['fire'], ready: true }, 2000);
    const hidden = !JSON.stringify(q.sent[1]).includes('fire'); q.start(2000);
    check(q.r.join('', 2000, 'c') === -1 && hidden && q.last(0, 'round').els[1].join() === 'water,air', 'two to a room; picks are hidden until both are ready, and only real elements count');
    q.r.message(0, { k: 'down', round: 1 }, 3000); q.r.message(0, { k: 'down', round: 1 }, 3001); q.start(4000);
    q.r.message(1, { k: 'time', round: 2, hp: 50 }, 5000); const early = q.r.phase; q.r.message(1, { k: 'time', round: 2, hp: 50 }, 4000 + RULES.round * 1000); q.r.message(0, { k: 'time', round: 2, hp: 50 }, 4000 + RULES.round * 1000);
    check(early === 'fight' && q.r.score.join() === '0,1' && q.last(0, 'score').won === null && q.last(0, 'score').why === 'time', 'a defeat counts once; time can\u2019t be called early; level on health is a draw, played again');
    const g = room(); g.start(2000);
    g.r.message(0, { k: 'claim' }, 5000); const soon = g.r.phase; g.r.message(1, { x: ['l'] }, 9000); g.r.message(0, { k: 'claim' }, 11000); const alive = g.r.phase; g.r.message(0, { k: 'claim' }, 9000 + RULES.silent * 1000);
    check(soon === 'fight' && alive === 'fight' && g.r.score.join() === '1,0' && g.last(1, 'score').why === 'silent', 'a round can be claimed only once the other has truly gone quiet');
    g.r.leave(1, 30000); g.r.message(0, { k: 'claim' }, 31000); const waits = g.r.phase, home = g.r.join('b', 32000, 'x'); g.r.leave(1, 40000); g.r.message(0, { k: 'claim' }, 40000 + RULES.gone * 1000);
    check(waits === 'pick' && home === 1 && g.r.phase === 'over' && g.last(0, 'score').why === 'gone', 'a dropped line is waited for, and its owner gets the same seat; after that the match is over');
    const kept = new Room(() => {}, JSON.parse(JSON.stringify(q.r.keep())));
    check(kept.score.join() === '0,1' && kept.join('a', 1, 'z') === 0, 'a room that slept goes on where it was');
    const mt = new Meter({ perSec: 40, burst: 90 }); let n = 0; while (mt.take(1000)) n++;
    check(n === 90 && mt.take(1100) && !new Meter({ perSec: 1, burst: 0 }).take(1), 'whoever floods the line is cut off');
}

// ---- the picture a phone can hold (src/engine/Pace.js), on phones made up for it: `gpu` ms to draw at 1.5x, shown on a 60 Hz screen's beat
{
    const { Pace } = await import('../src/engine/Pace.js'), FX = [1, 0.94, 0.9, 0.8], B = 1 / 60;
    const phone = (gpu, { snap = false, lock = false, secs = 120, P = new Pace({ ratio: 1.5, min: 0.85, max: 2 }) } = {}) => {
        const b = lock ? 1 / 30 : B, out = { P, sharp: 0, changes: 0 }; let t = 0, n = 0, late = 0, debt = 0;
        while (t < secs) {
            const w = 0.004 + (typeof gpu === 'function' ? gpu(t) : gpu) / 1000 * (P.ratio / 1.5) ** 2 * FX[P.level]; let f;
            if (snap) f = Math.ceil(w / b - 1e-6) * b; else { debt += Math.max(b, w); f = Math.max(1, Math.round(debt / b)) * b; debt -= f; }
            const changed = P.frame(f);
            if (t > 20) { n++; late += f; out.sharp += P.ratio; if (changed) out.changes++; }
            t += f;
        }
        return Object.assign(out, { fps: n / late, sharp: out.sharp / n });
    };
    const all = [false, true].flatMap(snap => [6, 9, 12, 15, 20, 28, 38].map(g => ({ g, snap, ...phone(g, { snap }) })));
    const said = all.map(q => `${q.g}${q.snap ? 's' : ''}: ${q.fps.toFixed(0)} at ${q.sharp.toFixed(2)}`).join(', ');
    check(all.every(q => q.fps > 58), `strong phone or weak, it settles at 60, not somewhere under it (ms to draw: fps at sharpness; ${said})`);
    check(all[0].sharp > 1.95 && all.every((q, i) => !i || q.snap !== all[i - 1].snap || q.sharp <= all[i - 1].sharp + 0.05) && all.every(q => q.changes < 25), `as sharp as each can hold, without hunting for it (changes in 100 s: ${all.map(q => q.changes).join(' ')})`);
    const low = phone(8, { lock: true, secs: 50 });
    check(low.P.ratio >= 1.5 && low.P.level === 0, `held at 30 by Low Power Mode, it keeps the good picture (${low.P.ratio}, rung ${low.P.level})`);
    const P = new Pace({ ratio: 1.5, min: 0.85, max: 2 }), calm = phone(9, { P, secs: 40 }).P.ratio; phone(30, { P, secs: 15 }); const busy = P.ratio; phone(9, { P, secs: 60 });
    check(busy < 1.3 && P.ratio >= calm - 0.1 && P.level === 0, `a heavy fight makes it plainer, and a calm minute gives it back (${calm}, ${busy}, ${P.ratio})`);
    const H = new Pace({ ratio: 1.5, min: 0.85, max: 2 }); for (let i = 0; i < 200; i++) H.frame(i === 50 ? 1.2 : B);
    check(H.ratio >= 1.5 && H.level === 0, 'one long stop, loading, is no reason to draw less');
}

// ---- a line that reads the save (the story's lines, and what people say when tapped) ---------------------
{
    const { fill } = await import('../src/story/fill.js');
    const from = { prog: { flags: { barn: 'burned' }, level: () => 3, state: () => 'wild' }, counters: { n: 2 }, session: { work: { custom: { name: 'Ash' } } } };
    const said = ['{name}, {barn|burned=it’s ash|*=it stands}.', '{never|a=x|*=nobody}', '{n|0=none|*=# times}', '{earth.control}{fire.state}', '{barn|saved=thanks}'].map(l => fill(l, from));
    check(said.join('/') === 'Ash, it’s ash./nobody/2 times/3wild/', `a line says the words for what the save holds; a variant left out says nothing (${said.join('/')})`);
}

// ---- the music: every bar full, every strong beat in its chord; every instrument in tune, and silent at neither end ---------
{
    const { PIECES, STINGS, PIECE_BY_MOOD, PIECE_BY_SCENE } = await import('../src/data/music.js'), { read, semis, tone, barsOf, write, beat } = await import('../src/audio/Compose.js'), { INSTRUMENTS, parts, bake } = await import('../src/audio/Instruments.js');
    const bad = []; let bars = 0;
    for (const [id, p] of Object.entries(PIECES)) for (const [k, S] of Object.entries(p.sections)) {
        S.tune.split('|').forEach((b, i) => { bars++; if (Math.abs(read(b).length_ - p.beats) > 1e-6) bad.push(`${id} ${k} bar ${i + 1}: ${read(b).length_} beats`); });
        if (S.tune.split('|').length !== S.chords.length) bad.push(`${id} ${k}: ${S.chords.length} chords`);
        for (const n of read(S.tune)) { const bar = Math.floor(n.at / p.beats + 1e-6), of = [0, 1, 2].map(i => (tone(p.scale, S.chords[bar], i) % 12 + 12) % 12); if (Math.abs(n.at - bar * p.beats) < 1e-6 && !of.includes((semis(p.scale, n.step, n.oct, n.alt) % 12 + 12) % 12)) bad.push(`${id} ${k} bar ${bar + 1} opens outside its chord`); }
    }
    check(bars > 100 && !bad.length, `twelve pieces, ${bars} bars: each is full, and opens on a note of its chord ${bad.slice(0, 4).join('; ')}`);
    const names = Object.keys(PIECES), lost = [...Object.values(PIECE_BY_MOOD), ...Object.values(PIECE_BY_SCENE)].filter(n => !PIECES[n]);
    check(names.length === 12 && !lost.length && Object.keys(STINGS).length >= 3, `every place has one of them (${names.join()}) ${lost.join()}`);
    const off = []; let most = 0;
    for (const { name, hz } of parts(Object.keys(INSTRUMENTS))) {
        const R = 32000, a = bake(name, hz, R), top = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0), dc = a.reduce((m, x) => m + x, 0) / a.length;
        if (!(top > 0.02 && top <= 1.0001) || Math.abs(dc) > 0.02 || a.some(x => !isFinite(x))) off.push(`${name} ${hz}: top ${top.toFixed(2)}, off centre ${dc.toFixed(3)}`);
        if (!hz) continue;
        // Where the strength of its own note lies, in fine steps to either side: many players a little apart have a middle.
        const n = Math.min(a.length, R * 2); let all = 0, mid = 0;
        for (let c = -60; c <= 60; c += 6) { const w = 2 * Math.cos(2 * Math.PI * hz * 2 ** (c / 1200) / R); let p = 0, q = 0; for (let i = 0; i < n; i++) { const x = a[i] * (0.5 - 0.5 * Math.cos(6.28319 * i / n)) + w * p - q; q = p; p = x; } const e = p * p + q * q - w * p * q; all += e; mid += e * c; }
        const cents = mid / all; most = Math.max(most, Math.abs(cents)); if (!(Math.abs(cents) < 12)) off.push(`${name} ${hz}: ${cents.toFixed(0)} cents out`);
    }
    check(!off.length, `fifteen instruments, made here, in tune (at most ${most.toFixed(0)} hundredths of a semitone out) ${off.slice(0, 4).join('; ')}`);
}

// ---- the tournament (D-056): eight enter, four reach the final, one is left
{
    const { Cup, CUP, named } = await import('../src/net/Cup.js'), { CAST, GRADE, RING, ringAt } = await import('../src/data/cup.js'), { fighter } = await import('../src/data/looks.js'), { elementsOf } = await import('../src/training/Motions.js');
    check(CAST.length === CUP.cast.length && new Set(CAST.map(c => c.name)).size === CAST.length && CAST.every(c => fighter(c.look) && elementsOf(c.mix).length && c.says && named(c.name) === c.name) && [...CUP.cast].every(g => GRADE[+g]), `${CAST.length} of the computer's fighters, each with a name, a look, elements and a line`);
    { const fs = await import('node:fs'), at = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'); check(at('../src/net/Cup.js') === at('../server/src/cup.js'), 'the server\u2019s referee is the phone\u2019s, letter for letter'); }
    let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bad = new Set(); let finals = 0, both = 0;
    for (let n = 0; n < 300; n++) {
        const people = 1 + n % 3; let S, t = 1000, g = 0; const c = new Cup((s, m) => { if (s === 0) S = m; }, null, rand);
        for (let i = 0; i < people; i++) c.join('', t, 'p' + i);
        c.message(0, { k: 'pick', els: ['fire'], ready: false }, t); c.message(0, { k: 'start', skill: 'normal' }, t);
        while (S.phase !== 'over' && g++ < 80) {
            t += 1000;
            if (S.phase === 'board') { for (let i = 0; i < people && S.phase === 'board'; i++) c.message(i, { k: 'pick', ready: true }, t); continue; }
            const b = S.bouts.find(b => b.live && !b.over), left = b.seats.filter(i => !b.out.includes(i)), i = left[rand() * left.length | 0];
            c.message(S.seats[i].auto ? b.owner : i, { k: 'down', bout: b.id, seat: i, by: left.find(q => q !== i) }, t);
        }
        const f = S.done.find(d => d.stage === 4), pairs = S.done.filter(d => d.stage < 4).map(d => [...d.seats].sort().join());
        if (S.phase !== 'over') bad.add('stuck'); else if (f?.seats.length !== 4 || !f.seats.every(i => S.seats[i].wins >= 2)) bad.add('final'); if (S.seats.map(p => p.place).sort().join() !== '1,2,3,4,5,5,7,7') bad.add('places');
        if (new Set(pairs).size !== pairs.length) bad.add('met twice'); if (f?.seats.includes(0)) finals++; if (people > 1 && f?.seats.includes(0) && f.seats.includes(1)) both++;
    }
    check(!bad.size && finals > 100 && both > 40, `300 tournaments of one to three people: four in every final, a place for all, nobody met twice before it ${[...bad].join()} (${finals} finals with the first of them in it, ${both} with two)`);
    let S; const c = new Cup((s, m) => { if (s === 0) S = m; }, null, rand); c.join('', 1000, 'a'); c.message(0, { k: 'start', skill: 'normal' }, 1000); c.message(0, { k: 'pick', ready: true }, 1000);
    const b = S.bouts.find(b => b.seats.includes(0)); c.message(0, { k: 'down', bout: b.id + 99, seat: 0, by: -1 }, 2000); c.message(0, { k: 'down', bout: b.id, seat: 9, by: -1 }, 2000); c.message(0, { k: 'down', bout: b.id, seat: '0', by: {} }, 2000); c.message(0, null, 2000); c.message(0, { k: 'start', skill: 'x' }, 2000);
    check(S.phase === 'fight' && !b.out.length, 'what makes no sense to the referee changes nothing');
    const kept = JSON.parse(JSON.stringify(c.keep())); let S2; const d = new Cup((s, m) => { if (s === 0) S2 = m; }, kept, rand); d.join('a', 3000, 'z'); d.message(0, { k: 'down', bout: b.id, seat: 0, by: b.seats.find(i => i) }, 3000);
    check(S2 && S2.seats[0].losses === 1, 'put away and taken out again, it goes on from where it was');
    const rs = Array.from({ length: 120 }, (_, t) => ringAt(t, true)); check(rs[RING.from[1] - 1] === Infinity && rs.slice(1).every((r, i) => r <= rs[i]) && rs.at(-1) === 0, 'the ring only ever closes, and to nothing in the end');
}

// ---- what a tournament is worth (D-057): coins, wares, cups, rivals
{
    const { CUPS, FEATS, MEDALS, PAYS, PRIZES, WARES } = await import('../src/data/purse.js'), { FIGHTER, USUAL } = await import('../src/data/looks.js'), { Purse } = await import('../src/training/Purse.js'), { CAST, RING, ringAt } = await import('../src/data/cup.js'), KEYS = Object.keys(FIGHTER);
    const there = k => { const [q, n] = k.split('.'); return FIGHTER[q]?.of[n] !== undefined && (!FIGHTER[q].says || FIGHTER[q].says[n]); }, all = [...Object.keys(WARES), ...Object.keys(PRIZES)];
    check(all.every(there) && Object.values(PRIZES).every(c => CUPS[c]) && KEYS.every(k => !FIGHTER[k].says || FIGHTER[k].says.length === FIGHTER[k].of.length) && !all.some(k => k in WARES && k in PRIZES), `${all.length} things to earn, each of them there to wear`);
    const old = { skin: 7, style: 8, hair: 8, face: 5, head: 5, cut: 4, tunic: 8, cloak: 8, trim: 5 };
    check(KEYS.every(k => FIGHTER[k].of.every((_, n) => n < old[k] ? !all.includes(`${k}.${n}`) : all.includes(`${k}.${n}`))), 'everything there was to wear before is still free; what is new is earned');
    let puts = 0; const p = new Purse({ coins: 100, had: ['head.5', 'nonsense', 'head.1'], shelf: { open: 9 }, foes: { Rook: [1, 'x'] } }, () => puts++), look = USUAL.slice(); look[KEYS.indexOf('tunic')] = 8; look[KEYS.indexOf('cloak')] = 8;
    const L = p.lacks(look), no = p.buy(look); p.pay(30); const yes = p.buy(look), again = p.buy(look);
    check(p.had.has('head.5') && !p.had.has('head.1') && p.shelf.open === 3 && L.coins === 120 && !no && yes && p.coins === 10 && !again && p.mine(look).join() === look.join() && puts === 2, `a purse holds what it should: bought once, only with enough (${JSON.stringify([L.coins, no, yes, p.coins, again])})`);
    const crown = USUAL.slice(); crown[KEYS.indexOf('head')] = 10; p.pay(9999); const can = p.buy(crown), won = p.won('masters', 'easy'), more = p.won('masters', 'hard'), less = p.won('masters', 'normal');
    check(!can && won.prize === 'head.10' && p.has('head.10') && more.medal && !more.prize && !less.medal && p.shelf.masters === 3, 'the crown can\u2019t be bought, only won; a medal only ever gets better');
    const q = new Purse(null); check(q.coins === 0 && !q.open('masters') && q.open('glass') && q.met('Rook', false) === false && q.met('Rook', true) === true && q.met('Rook', true) === false && q.beaten === 1, 'the first win over somebody counts once');
    check(Object.keys(PAYS).join() === Object.keys(MEDALS).join() && PAYS.easy < PAYS.normal && PAYS.normal < PAYS.hard && Object.values(FEATS).every(f => f.name && f.coins >= 10) && WARES['tunic.8'] <= 60, 'harder pays more, and the first thing is within reach of one tournament');
    const N = { ...RING, ...CUPS.narrow.ring }, rs = Array.from({ length: 120 }, (_, t) => ringAt(t, true, N)); check(rs[1] < 23 && rs[40] === N.to && rs.at(-1) === 0, 'the Narrow Cup\u2019s ring closes from the start, and to nothing in the end');
    const { Cup, CUP } = await import('../src/net/Cup.js'); let S, four = true; for (let n = 0; n < 50; n++) { const c = new Cup((s, m) => { if (s === 0) S = m; }); c.join('', 1, 'a'); c.message(0, { k: 'start', skill: 'normal', rule: 'masters' }, 1); four &&= S.rule === 'masters' && S.seats.filter(p => p.bot && CUP.cast[p.who] === '2').length === 4; }
    check(four && CAST.length === 14, 'the best four are always in the Masters\u2019 Cup');
}

// ---- the app's second copy of the saves (core/Keep.js, D-060)
{
    const G = globalThis, was = { ls: Object.getOwnPropertyDescriptor(G, 'localStorage'), doc: G.document, cap: G.Capacitor, every: G.setInterval }, box = new Map(), phone = new Map([['elemental.save.1', 'one'], ['other', 'x']]); let sets = 0;
    const ls = { get length() { return box.size; }, key: i => [...box.keys()][i] ?? null, getItem: k => box.has(k) ? box.get(k) : null, setItem: (k, v) => void box.set(k, String(v)), removeItem: k => void box.delete(k) };
    Object.defineProperty(G, 'localStorage', { value: ls, configurable: true, writable: true }); G.document = { addEventListener() {}, hidden: false }; G.setInterval = () => 0;
    const { restore, mirror } = await import('../src/core/Keep.js');
    G.Capacitor = undefined; check(await restore() === 0 && !box.size, 'in a browser there is no second copy');
    G.Capacitor = { isNativePlatform: () => true, Plugins: { Preferences: { keys: async () => ({ keys: [...phone.keys()] }), get: async ({ key }) => ({ value: phone.get(key) ?? null }), set: async ({ key, value }) => { sets++; phone.set(key, value); }, remove: async ({ key }) => void phone.delete(key) } } };
    box.set('elemental.settings', 's'); const back = await restore(); check(back === 1 && box.get('elemental.save.1') === 'one' && !box.has('other') && phone.get('elemental.settings') === 's' && sets === 1, `in the app, what has gone comes back, what is new is copied, and nothing else is touched (${back}, ${sets})`);
    box.set('elemental.save.1', 'two'); box.set('elemental.save.2', 'x'); await Promise.all([mirror(), mirror()]); check(phone.get('elemental.save.1') === 'two' && sets === 3, 'a change is copied, once');
    box.delete('elemental.save.2'); await mirror(); check(!phone.has('elemental.save.2') && phone.get('other') === 'x', 'a save somebody deletes is gone from both');
    box.clear(); await mirror(); check(box.get('elemental.save.1') === 'two' && box.get('elemental.settings') === 's' && phone.size === 3, 'everything gone at once is the phone, not somebody: it is put back');
    G.Capacitor = was.cap; G.document = was.doc; G.setInterval = was.every; if (was.ls) Object.defineProperty(G, 'localStorage', was.ls); else delete G.localStorage;
}

// ---- what you have won (D-059)
{
    const { Record, summary, when } = await import('../src/training/Record.js'); let puts = 0; const cups = { played: 4, won: 1, climb: { best: 7 } }, r = new Record(null, cups, () => puts++);
    check(r.finals === 1 && summary(cups) === '1 of 4 won \u00b7 floor 7' && summary(null) === '' && summary({ played: 0, climb: { best: 1 } }) === '', 'what was won before there was a record is in it, in a line');
    for (const w of [1, 1, 1, 0, 1]) r.fight(!!w); r.fight(true, '<b>Ann</b>'); r.fight(false, 'Ann'); r.tournament({ cup: 'glass', skill: 'hard', place: 1 }); r.tournament({ cup: 'open', skill: 'easy', place: 7, friends: true }); r.climb(12); r.duel(true); r.duel(false);
    const s = new Record(JSON.parse(JSON.stringify(r.save())), cups);
    check(s.streak === 3 && s.run === 0 && s.finals === 2 && s.by.glass === 1 && s.online.join() === '1,1' && Object.keys(s.friends).join() === 'bAnnb,Ann' && s.last.map(q => q.floor || q.place).join() === '12,7,1' && s.last[1].friends && puts === 12, `counted, put away and taken out again (${JSON.stringify(s.save()).slice(0, 200)})`);
    for (let i = 0; i < 40; i++) { r.climb(i + 2); r.fight(true, `P${i}`); } check(r.last.length === 12 && Object.keys(r.friends).length === 24 && r.last[0].floor === 41, 'the list of late ones and of friends stays short');
    const junk = new Record({ finals: 'x', streak: -3, online: 7, by: { open: 'a', nope: 4 }, friends: { '<i>': [1, 2], Bo: 'x', ['__proto__x']: [1, 1] }, last: [null, { floor: 3 }, { cup: 'nope', place: 1, day: '2026-12-28' }, { floor: 4, day: '2026-12-28' }] }, { won: 0 }); check(junk.finals === 0 && junk.streak === 0 && junk.online.join() === '0,0' && !junk.friends['<i>'] && junk.last.length === 1 && !('nope' in junk.by), 'what makes no sense in it is left out');
    const now = new Date(2026, 0, 1, 9); check(when('2026-01-01', now) === 'today' && when('2025-12-31', now) === 'yesterday' && /30/.test(when('2025-12-30', now)), 'and when it was, in a word');
}

// ---- the climb (D-058): every floor harder than the last, and nothing lost by closing the page
{
    const { CLIMB, coinsAt, floorAt, skillAt } = await import('../src/data/climb.js'), { Climb, left } = await import('../src/training/Climb.js'), { SKILL } = await import('../src/data/training.js'), { CAST } = await import('../src/data/cup.js'), { CUP } = await import('../src/net/Cup.js'), { CUPS } = await import('../src/data/purse.js');
    const S = Array.from({ length: 80 }, (_, i) => skillAt(i + 1)), up = k => S.every((s, i) => !i || s[k] >= S[i - 1][k] - 1e-9), step = Math.max(...S.slice(1).flatMap((s, i) => [s.hp / S[i].hp, s.dmg / S[i].dmg, S[i].every / s.every]));
    check(['hp', 'dmg', 'dodge', 'guard', 'chain', 'special', 'take'].every(up) && S.every((s, i) => !i || s.every <= S[i - 1].every) && step < 1.12 && S[79].hp > S[40].hp * 1.3 && S[0].hp === SKILL.easy.hp && S[20].hp === SKILL.hard.hp, `each floor is a little harder than the last, for ever, and by no more than ${((step - 1) * 100).toFixed(0)}% in anything`);
    const kinds = Array.from({ length: 40 }, (_, i) => floorAt(i + 1)), pays = Array.from({ length: 40 }, (_, i) => coinsAt(i + 1));
    check(kinds.every(k => CUPS[k.rule] && k.name && k.foes <= 3) && new Set(kinds.map(k => k.rule)).size === 5 && kinds[4].kind === 'four' && kinds[9].kind === 'pair' && pays.every(c => c >= 10 && c <= 100) && coinsAt(4, 4) === coinsAt(4) + CLIMB.coins.best, 'every third floor has a rule, every fifth is more than one of them, and further than ever pays more');
    let M, near = 9, strong = true; const c = new Climb((_, m) => { M = m; }), met = []; c.message(0, { k: 'pick', ready: false });
    for (let n = 1; n <= 60; n++) {
        const who = M.seats.slice(1).map(p => p.who); if (n < 4) strong &&= who.every(w => CUP.cast[w] === '0'); if (n < 13) strong &&= who.every(w => CUP.cast[w] < 2); if (who.length === 1 && n > 13) { const k = met.flat().reverse().indexOf(who[0]); if (k >= 0) near = Math.min(near, k); } met.push(who);
        if (M.climb.floor !== n || M.phase !== 'board' || new Set(who).size !== who.length) strong = false;
        c.message(0, { k: 'pick', ready: true }); who.forEach((_, k) => c.message(0, { k: 'down', bout: M.bouts[0].id, seat: k + 1, by: 0, left: 20 })); if (M.climb.hp !== (n % 5 ? 50 : 100)) strong = false; c.message(0, { k: 'next' });
    }
    check(strong && near >= 5, `sixty floors: the gentlest first, the best only later, nobody again before five others (${near}), and health as it should be`);
    const was = JSON.parse(JSON.stringify(c.keep())), foe = M.seats[1].who; let N; const d = new Climb((_, m) => { N = m; }, was); d.message(0, { k: 'pick', ready: true }); const same = N.climb.floor === 61 && N.seats[1].who === foe && left(was) === 61;
    d.message(0, { k: 'down', bout: 99, seat: 0, by: 1 }); const deaf = N.phase === 'fight'; d.message(0, { k: 'down', bout: N.bouts[0].id, seat: 0, by: 1 }); check(same && deaf && N.phase === 'over' && N.bouts[0].won === 1 && d.keep() === null, 'left, it goes on against the same one; lost, it is over, and nothing is kept to go on with');
    const junk = [null, 5, {}, { floor: -1, hp: 5, seen: [] }, { floor: 3, hp: 400, seen: [] }, { floor: 3, hp: 50, seen: [99] }].every(w => { const q = new Climb(() => {}, w); return q.floor === 1 && left(w) === 0; }); check(junk && CAST.length === 14, 'what was kept badly starts a new one');
}

// ---- the boosts and what comes next (D-062, D-063)
{
    const { BOOSTS, FREE } = await import('../src/data/boosts.js'), { gather, boosted, harm, saved, anew, offer, onFloor, opened, shut } = await import('../src/training/Boosts.js'), { nextUp, Solo } = await import('../src/training/Next.js'), { CUPS } = await import('../src/data/purse.js'), { CAST } = await import('../src/data/cup.js');
    const all = Object.keys(BOOSTS); check(all.length >= 15 && FREE.length >= 6 && all.every(k => BOOSTS[k].name && BOOSTS[k].says && BOOSTS[k].icon && (FREE.includes(k) || BOOSTS[k].cost > 0)), `${all.length} boosts, each with a name, words, a drawing and a price or none (${FREE.length} from the start)`);
    const mv = { kind: 'bolt', el: 'fire', dmg: 10, n: 1 }; check(boosted(null, mv) === mv && gather([]) === null && gather(['nonsense']) === null, 'nobody without a boost is touched by them');
    const two = boosted(gather(['twin']), mv); check(two.n === 2 && two.dmg * 2 > 10 && two.dmg * 2 < 20 && mv.n === 1, `twin shots: one more of it, worth more than one and less than two (${(two.dmg * 2).toFixed(1)} for 10)`);
    const f = {}, g = {}; anew(f, all); anew(g, []); f.hp = 1; g.hp = 1; const first = harm(f, g, 10), then = harm(f, g, 10), life = saved(f); check(first >= then && then >= 10 && life > 0 && saved(f) === 0 && saved(g) === 0, 'the first blow counts once, and nobody comes back twice in a fight');
    let i = 0; const three = offer(all, ['twin'], () => (i += 0.37) % 1); check(three.length === 3 && new Set(three).size === 3 && !three.includes('twin') && offer(all, all).length === 0 && onFloor(1) === 0 && onFloor(30) > onFloor(5), 'three different ones to pick from, never one you have; the climb gives its own more as it goes up');
    const had = new Set(shut(new Set()).slice(0, 1)); check(opened(had).length === FREE.length + 1 && shut(had).length === all.length - FREE.length - 1 && BOOSTS[[...had][0]].cost === Math.min(...all.filter(k => BOOSTS[k].cost).map(k => BOOSTS[k].cost)), 'the cheapest one is the next to open');
    const P = { open: () => true, shelf: Object.fromEntries(Object.keys(CUPS).map(k => [k, 0])) }, no = nextUp({ place: 3, by: CAST[4].name }, P), won = nextUp({ rule: 'open', place: 1 }, P); P.shelf = Object.fromEntries(Object.keys(CUPS).map(k => [k, 3])); const done = nextUp({ rule: 'open', skill: 'hard', place: 1 }, P);
    check(no.rival === CAST[4].name && won.rule !== 'open' && CUPS[won.rule] && done.kind === 'climb', 'beaten: whoever did it; won: a cup you have not; everything won: the climb');
    let ok = true; for (let n = 0; n < 40; n++) { let M; const c = new Solo((s, m) => { if (s === 0) M = m; }, CAST[7].name); c.join('', 0, 'me'); c.message(0, { k: 'start', skill: 'easy', rule: 'open' }, 0); const b = M?.bouts?.find(b => b.seats.includes(0)), foe = b?.seats.find(q => q !== 0); if (!b || M.seats[foe].who !== 7 || new Set(M.seats.slice(1).map(p => p.who)).size !== 7) ok = false; }
    check(ok === true, `whoever knocked you out is across from you in the first duel`);
}

// ---- two players on one screen (D-064, D-065)
{
    const { dead, turn, nudge, newHand } = await import('../src/input/Pads.js'), { PAD, KEYS, CALLED, TWISTS, TWIST, SEATS, SPLITS } = await import('../src/data/couch.js'), { CUPS } = await import('../src/data/purse.js'), { MOTIONS } = await import('../src/data/training.js');
    const rim = dead(0.7, 0.7), rest = dead(0.1, -0.1); check(rest.x === 0 && rest.y === 0 && Math.abs(Math.hypot(rim.x, rim.y) - 1) < 1e-9 && dead(0.3, 0).x < 0.3, 'a stick that rests is still, and all the way over is all the way');
    const h = newHand('a', 'pad', 'A'); turn(h, new Set([1, 2])); const a = h.pressed.join(); turn(h, new Set([2])); check(a === '1,2' && !h.pressed.length && h.released.join() === '1', 'a button is pressed once and let go once');
    h.stick = { x: 1, y: 0 }; const n1 = nudge(h, 0.016), n2 = nudge(h, 0.016); let more = 0; for (let t = 0; t < 1; t += 0.016) if (nudge(h, 0.016)) more++; check(n1 === 'right' && n2 === null && more > 2 && more < 6, 'a push of the stick is one step in a menu, and more if it is held there');
    const used = [...Object.keys(PAD.motions).map(Number), PAD.jump, PAD.special, PAD.great, PAD.split, PAD.menu, PAD.up, PAD.down, PAD.left, PAD.right]; check(new Set(used).size === used.length && MOTIONS.every(m => Object.values(PAD.motions).includes(m)) && Object.values(CALLED).every(c => MOTIONS.every(m => c[m]) && c.jump && c.special && c.great && c.split && c.menu) && Object.values(KEYS).every(b => used.includes(b)), 'every stroke has a button of its own, and every button a name on a controller, a keyboard and a phone');
    check(TWISTS.every(k => CUPS[k] && TWIST[k]) && SEATS.length === 2 && Object.keys(SPLITS).length === 2, 'the loser chooses among rules there are');
    const { createHash } = await import('node:crypto'), { qr } = await import('../src/ui/Qr.js'); const url = 'https://claws02.github.io/Elemental/pad.html?c=BCDFG', g = qr(url), S = g.length, eye = (r, c) => g[r][c] && g[r + 3][c + 3] && !g[r + 1][c + 1] && g[r + 6][c + 6]; let long = false; try { qr('x'.repeat(400)); } catch (e) { long = true; }
    // (the picture itself was read back with a camera's own reader, for 57 lengths, when it was written: this is that one)
    const print = createHash('sha1').update(g.map(r => r.map(Number).join('')).join()).digest('hex').slice(0, 12);
    check(S === 33 && eye(0, 0) && eye(0, S - 7) && eye(S - 7, 0) && g[6].slice(8, S - 8).every((on, i) => on === (i % 2 === 0)) && g[S - 8][8] && print === '419050d86509' && long && g.every(r => r.every(c => typeof c === 'boolean')), `the code for a phone's camera is a proper square (${S} across), and too long a link is refused`);
    const { Strokes } = await import('../src/pad/Strokes.js'); const said = [], out = { do: (m, o) => said.push([m, o.sub]), spark: () => said.push('spark'), hold: m => said.push(['hold', m]), off: () => said.push('off'), lead: (x, y) => said.push(['lead', Math.round(x), Math.round(y)]), trail: () => {}, grab: on => said.push(on ? 'grab' : 'let') }, T = new Strokes(out);
    const draw = (dx, dy, t0) => { T.down(200, 200, t0); for (let i = 1; i <= 8; i++) T.move(200 + dx * i / 8, 200 + dy * i / 8, t0 + i * 12); T.up(200 + dx, 200 + dy, t0 + 100); }; draw(0, -90, 0); draw(90, 0, 1000); draw(0, 90, 2000); T.down(200, 200, 3000); T.up(200, 200, 3050); const four = said.filter(Array.isArray).filter(q => q[0] !== 'lead').map(q => q[0]).join(); said.length = 0;
    T.down(200, 200, 5000); T.tick(5400); T.move(200, 170, 5420); T.move(200, 140, 5440); T.move(200, 110, 5460); T.up(200, 105, 5480); check(four === 'up,side,down,tap' && said[0] === 'spark' && said.some(q => q[0] === 'up' && q[1] === true), `a thumb on a phone that is a controller says its strokes (${four}), and one that was held first`);
    // Something of theirs in the air: a thumb that rests takes it, leads, lets go; one that is quick is a stroke; and one that came too late is only resting.
    const told = f => { said.length = 0; f(); return said.map(q => Array.isArray(q) ? q[0] : q).join(); }; T.near = 1; const quick = told(() => { T.down(200, 200, 7000); T.tick(7100); T.move(200, 150, 7110); T.move(200, 110, 7130); T.up(200, 100, 7140); }), tap = told(() => { T.down(200, 200, 7500); T.tick(7600); T.up(200, 200, 7610); });
    const caught = told(() => { T.down(200, 200, 8000); T.tick(8100); T.tick(8180); T.near = 2; T.tick(8300); T.move(260, 200, 8320); T.tick(9500); T.up(260, 200, 9600); }); T.near = 1; const late = told(() => { T.down(200, 200, 10000); T.tick(10180); T.near = 0; T.tick(10300); T.tick(10800); T.tick(10820); T.move(200, 150, 10840); T.move(200, 105, 10860); T.up(200, 100, 10870); }); T.near = 0;
    check(quick === 'up' && tap === 'tap' && caught === 'grab,spark,lead,let,lead' && late === 'grab,spark,let,lead,spark,up', `a thumb that rests takes their shot, with no button (${[quick, tap, caught, late].join(' | ')})`);
}

// ---- movesets: as many as you like, by name, and quick to make (D-069) ---------------------------
{
    const T = await import('../src/data/training.js'), S = await import('../src/training/Sets.js'), js = JSON.stringify;
    // One choice for a whole stroke, and back.
    const bad = []; for (const e of T.ELEMENTS) for (const m of T.MOTIONS) { const w = S.whole(e, m); if (w.length < 5 || w.some(q => q.mv.dive || q.mv.sub)) bad.push([e, m, w.length]); for (const q of w) { const s = S.spread(S.blank(), e, m, q.key); if (S.only(s, e, m) !== q.mv || js(S.tidy(JSON.parse(js(s)))) !== js(s) || js(S.spread(s, e, m, null)) !== js(S.blank())) bad.push([e, m, q.key]); } }
    check(!bad.length && S.only(S.blank(), 'fire', 'tap') === null, `one touch puts a move on a stroke however you stand, and one takes it off (${js(bad.slice(0, 3))})`);
    // Ready made: each is what it says it is.
    const jobs = (s, els) => { const n = { near: 0, far: 0, guard: 0 }; for (const e of els) for (const m of T.MOTIONS) for (const st of T.STANCES) n[S.role(S.moveAt(s, e, m, st))]++; return n; }, all = T.ELEMENTS, u = jobs(S.blank(), all), n = jobs(S.begin(S.blank(), 'near'), all), f = jobs(S.begin(S.blank(), 'far'), all), g = jobs(S.begin(S.blank(), 'guard'), all), lost = [];
    for (const mix of T.MIXES) for (const k of Object.keys(S.STARTS)) { const s = S.begin(S.blank(mix, 'x'), k); if (js(S.tidy(JSON.parse(js(s)))) !== js(s) || s.name !== 'x' || s.mix !== mix) lost.push([mix, k]); }
    check(!lost.length && n.near > u.near * 1.4 && f.far > u.far * 1.2 && g.guard > u.guard * 1.4 && !S.changed(S.begin(S.begin(S.blank(), 'near'), 'usual'), 'all'), `a set ready made is what it says: near ${u.near} to ${n.near}, far ${u.far} to ${f.far}, careful ${u.guard} to ${g.guard} (${js(lost.slice(0, 2))})`);
    // Kept: what you made, by name, in the old three places or any other; and what never was is not.
    const old = S.kept([{ mix: 'all', home: {}, moves: {} }, { mix: 'fire', home: {}, moves: {} }, { mix: 'all', home: {}, moves: { 'fire.tap.still': 'split' } }], 2), none = S.kept(undefined, undefined, 'air'), many = S.kept(Array.from({ length: 12 }, (_, i) => S.blank('all', `N${i}`)), 3), odd = S.kept('x', 7), on = S.kept([S.blank(), S.blank('all', 'B')], 0);
    check(old.sets.length === 2 && old.slot === 1 && old.sets[1].moves['fire.tap.still'] === 'split' && none.sets[0].mix === 'air' && none.slot === 0 && many.sets.length === T.SETS.most && many.slot === 3 && odd.sets.length === 1 && on.sets.length === 2 && on.slot === 0, `the three sets you had are still yours, and the one you had on is on (${js([old.slot, old.sets.length, many.sets.length])})`);
    check(S.calls('  <b>My  best\u202e\n set, ever </b>') === 'bMy best set,' && S.nameOf(S.blank(), 2) === 'Set 3' && S.fresh('Up close', [S.blank('all', 'Up close'), S.blank('all', 'Up close 2')]) === 'Up close 3' && S.fresh('ABCDEFGHIJKLMN', [S.blank('all', 'ABCDEFGHIJKLMN')]).length <= T.SETS.name, `a name is a few plain letters, and no two made for you are the same (${S.calls('  <b>My  best\u202e\n set, ever </b>')})`);
}

// ---- a battle of eight: its referee, its spring and its ring (D-068) -------------------------------
{
    const { Fray, FRAY, TWISTS, worth, standing, placeOf } = await import('../src/net/Fray.js'), { TWIST, GROUND, EDGE, SPRING, springAt, edgeAt } = await import('../src/data/battle.js'), { Record, battles } = await import('../src/training/Record.js'), { CUP } = await import('../src/net/Cup.js'), fs = await import('node:fs'), js = JSON.stringify, at = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    check(at('../src/net/Fray.js').replace('./Cup.js', './cup.js') === at('../server/src/fray.js'), 'the server\u2019s referee of a battle is the phone\u2019s');
    check(js(Object.keys(TWIST)) === js(TWISTS), 'every twist the referee knows has its words, and the other way round');
    let seed = 7; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, no = []; let rounds = 0, held = 0, big = 0;
    for (let g = 0; g < 120; g++) {
        const people = 1 + g % 8, S = []; let t = 1000; const c = new Fray((s, m) => { if (m.k) { S[s] = m; big = Math.max(big, js(m).length); } }, null, rand);
        for (let p = 0; p < people; p++) { c.join('', t, `t${p}`); c.message(p, { k: 'pick', name: `P${p}`, ready: false }, t); }
        c.message(0, { k: 'start', skill: 'normal', twist: 'open' }, t);
        for (let r = 0; r < 3; r++) {
            rounds++; let lead = -1; const t0 = t; t += 3500; let sum = 0;
            while (S[0].phase === 'fight') {
                t += 500 + rand() * 6000; const seat = Math.floor(rand() * 8), by = Math.floor(rand() * 8), was = S[0], left = c.left(t), up = t >= c.seats[seat].until, pts = by === seat ? 0 : worth(was, by, seat, left), fell = was.seats[seat].falls;
                c.message(was.seats[seat].by, { k: 'down', n: was.n, seat, by: by === seat ? -1 : by, help: [] }, t); if (S[0].phase === 'fight' && up) { sum += pts; if (S[0].seats[seat].falls !== fell + 1) no.push('not counted'); } if (S[0].phase === 'fight' && S[0].seats.reduce((a, p) => a + p.score, 0) !== sum) no.push('sum');
                if (left < 30 && lead < 0) lead = standing(S[0])[0]; if (S[0].phase === 'fight' && S[0].seats.some(p => p.by < 0 || !S[0].seats[p.by].here)) no.push('nobody runs one'); if (t - t0 > 2e5) { c.message(0, { k: 'here' }, t); if (S[0].phase === 'fight') { no.push('never ends'); break; } }
            }
            if (standing(S[0])[0] === lead) held++; const E = S[0]; if (E.offer.length !== 3 || E.offer.includes(E.twist) || !E.seats[E.picker].here || E.seats.some((p, i) => p.crown !== (placeOf(E, i) === 1)) || (people > 1 && E.picker === standing(E)[0])) no.push('end');
            c.message(E.picker, { k: 'twist', twist: E.offer[1] }, t); for (let p = 0; p < people; p++) c.message(p, { k: 'pick', ready: true }, t); if (S[0].phase !== 'fight' || S[0].twist !== E.offer[1]) no.push('next');
        }
    }
    check(!no.length && held < rounds * 0.75 && big < 2600, `${rounds} rounds for one to eight: every fall is worth the number over their head, one of who is here runs each of the computer's, whoever came last chooses, and who leads half a minute before the end wins ${held} (${big} letters at most; ${js([...new Set(no)])})`);
    // What a fall is worth, step by step; and that it can't be had twice, by somebody else's word, or for nothing.
    let S; const c = new Fray((s, m) => { if (s === 0) S = m; }, null, rand); c.join('', 1000, 'a'); c.message(0, { k: 'pick' }, 1000); c.message(0, { k: 'start', skill: 'easy', twist: 'open' }, 1000); const d = (seat, by, t, more = {}) => c.message(0, { k: 'down', n: S.n, seat, by, ...more }, t), sc = i => S.seats[i].score;
    d(1, 0, 2000); const early = sc(0); d(1, 0, 5000); const one = sc(0); d(1, 0, 5100); const twice = sc(0); d(2, 0, 6000); d(3, 0, 7000); d(0, 4, 8000, { help: [5, 4, 0, 5, 99] }); const end = [sc(4), sc(5), S.seats[0].foe, S.seats[0].run_, S.seats[0].best]; d(4, 0, 12000); const even = [sc(0), S.log.at(-1).even, S.seats[0].foe]; d(0, 0, 16000); const self = [S.log.at(-1).by, S.seats[0].falls]; d(6, 0, 1000 + (FRAY.count + FRAY.secs - 20) * 1000); const late = sc(0) - even[0], wrong = c.message(0, { k: 'down', n: 9, seat: 7, by: 0 }, 99000);
    check(early === 0 && one === 1 && twice === 1 && js(end) === js([4, 1, 4, 0, 3]) && js(even) === js([6, true, -1]) && js(self) === js([-1, 2]) && late === 2 && !wrong, `one each, more for a run, more for getting even, double at the end; never twice, and nothing for yourself (${js([early, one, twice, end, even, self, late])})`);
    // In and out in the middle of it: a place of the computer's is theirs, and the computer's again after; kept and woken, it goes on.
    let A, B; const e = new Fray((s, m) => { if (!m.k) return; if (s === 0) A = m; else B = m; }, null, rand); e.join('', 1000, 'a'); e.message(0, { k: 'pick', name: 'Ann' }, 1000); e.message(0, { k: 'start', skill: 'normal' }, 1000); e.message(0, { k: 'down', n: 1, seat: 5, by: 3 }, 9000);
    const seat = e.join('', 10000, 'b'), before = [A.seats[seat].bot, A.seats[seat].auto, A.seats[seat].by]; e.message(seat, { k: 'pick', name: 'Bo', els: ['fire'] }, 10100); const inn = [A.seats[seat].auto, A.seats[seat].by === seat, A.seats[seat].els.join(), A.seats.filter(p => p.by === 0).length, A.seats.filter(p => p.by === seat).length], woke = new Fray((s, m) => { if (s === 0) A = m; }, JSON.parse(js(e.keep())), rand); woke.message(seat, { k: 'bye' }, 11000);
    check(seat > 0 && js(before) === js([false, true, 0]) && inn[0] === false && inn[1] && inn[2] === 'fire' && inn[3] === 7 && inn[4] === 1 && A.seats[seat].bot && A.seats.every(p => p.by === 0) && A.phase === 'fight', `somebody can come into the middle of a round and go again; whoever runs the computer's goes on with them till it is over (${js([seat, before, inn])})`);
    { const full = new Fray(() => {}, null, rand); for (let i = 0; i < 8; i++) full.join('', 1, `f${i}`); check(full.join('', 1, 'x') === -1 && full.people.length === 8, 'eight, and no more'); }
    { let Q; const s = new Fray((i, m) => { if (m.k) Q = m; }, null, rand); s.join('', 1000, 'a'); s.join('', 1000, 'b'); s.message(0, { k: 'pick' }, 1000); s.message(1, { k: 'pick' }, 1000); s.message(0, { k: 'start', fill: false }, 1000); const two = Q.seats.filter(Boolean).length; s.message(0, { k: 'here' }, 13000); s.message(0, { k: 'claim' }, 13100); const quiet = Q.seats[1].auto && Q.seats[1].by === 0; s.message(1, { m: [[1, -1, 'q']] }, 14000); const load = [0, 1].map(i => { let Z; const q = new Fray((s, m) => { if (m.k) Z = m; }, null, rand); q.join('', 1, 'a'); q.join('', 1, 'b'); q.message(0, { k: 'pick' }, 1); q.message(1, { k: 'pick' }, 1); q.message(0, { k: 'start' }, 1); return Z.seats.filter(p => p.by === i).length; }); check(js(load) === '[4,4]' && two === 2 && quiet && !Q.seats[1].auto && Q.seats[1].by === 1, `the computer\u2019s are shared out evenly, or there are none; whoever goes quiet is played for till they speak again`); }
    // The spring: on the floor, inside the ring, never twice running in one place, and never while the ring closes.
    const on = []; for (let n = 1; n < 40; n++) { let last = null; for (let t = 0; t < FRAY.secs; t += 0.5) { const s = springAt(n, t, FRAY.secs - FRAY.last); if (!s) { continue; } if (Math.hypot(s.x, s.z) + SPRING.wide > GROUND.floor - 8 || t > FRAY.secs - FRAY.last) on.push('out'); if (last && last.i !== s.i && last.at === s.at) on.push('same'); last = s; } if (!last) on.push('none'); }
    check(!on.length && springAt(1, 5, 150) === null && edgeAt(180, 30) === EDGE.r && edgeAt(0, 30) === EDGE.to && edgeAt(15, 30) < EDGE.r && edgeAt(100, 30, TWIST.narrow.ring) === 22 && EDGE.r < GROUND.ride + 4, `a spring is somewhere else each time, inside the ring; the ring closes in the last half minute (${js([...new Set(on)])})`);
    // Your record of them.
    let puts = 0; const R = new Record(null, { played: 0, won: 0 }, () => puts++); for (let i = 0; i < 60; i++) R.round({ place: i % 2 + 1, score: i, run: 3, foes: [{ name: 'Ann', got: 1, lost: 2, person: true }, { name: `Foe ${i}`, got: 1, lost: 0, person: false }, { name: '', got: 3, lost: 3, person: true }] });
    const R2 = new Record(JSON.parse(js(R.save())), { played: 0, won: 0 }), junk = new Record({ battle: { played: 'x', won: -3 }, even: { '<b>': [1, 1], Ok: 'no', Bo: [2, 'x', 1] } }, { played: 0, won: 0 });
    check(js(R2.even.Ann) === js([60, 120, 1]) && Object.keys(R2.even).length <= 40 && R2.owed[0].name === 'Ann' && R2.battle.played === 60 && R2.battle.won === 30 && R2.battle.best === 59 && battles(R2.battle) === '30 of 60 won \u00b7 best 59' && battles(undefined) === '' && js(junk.even) === js({ Bo: [2, 0, 1] }) && puts === 60, `how it stands between you and each of them is kept, people before the computer's (${js([R2.owed[0], battles(R2.battle), junk.even])})`);
}

// ---- nothing left out of CI: every browser probe is in a group (.github/workflows/ci.yml), and of a split one, every part
{
    const fs = await import('node:fs'), at = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    const runs = at('../.github/workflows/ci.yml').split('\n').map(l => l.match(/^ +probes: (.+)$/)?.[1]).filter(Boolean).flatMap(l => l.split(' '));
    const parts = n => runs.filter(r => r.startsWith(n + ':')).flatMap(r => r.slice(n.length + 1).split(','));
    const NOT = ['playthrough', 'bench', 'thin', 'gallerysheet', 'modelsheet'];            // the long one (by hand), and what is no probe
    const probes = fs.readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).filter(f => !NOT.includes(f));
    const want = { training: Array.from({ length: Math.max(...[...at('training.js').matchAll(/if \(want\((\d+)\)/g)].map(m => +m[1])) }, (_, i) => String(i + 1)), ...Object.fromEntries(['tourney', 'couch', 'pad', 'fray'].map(n => [n, [...new Set([...at(`${n}.js`).matchAll(/if \(want\('(\w+)'\)/g)].map(m => m[1]))]])), stories: at('stories.js').match(/const ALL = \[(.+?)\]/)[1].replace(/[' ]/g, '').split(',') };
    const missing = probes.filter(p => !runs.some(r => r.split(':')[0] === p));
    for (const [p, all] of Object.entries(want)) if (!runs.includes(p)) missing.push(...all.filter(x => !parts(p).includes(x)).map(x => `${p}:${x}`));
    for (const r of new Set(parts('world').map(x => +x.split('/')[1]))) for (let i = 1; i <= r; i++) if (!parts('world').includes(`${i}/${r}`)) missing.push(`world:${i}/${r}`);
    check(probes.length > 30 && want.training.length > 15 && !missing.length, `CI runs every probe (${probes.length}) and every part of the split ones${missing.length ? '; missing: ' + missing.join(' ') : ''}`);
}

console.log(pass.map(p => '  ok   ' + p).join('\n'));
if (fail.length) { console.log(fail.map(p => '  FAIL ' + p).join('\n')); console.log('UNIT FAIL'); process.exit(1); }
console.log('UNIT PASS');
