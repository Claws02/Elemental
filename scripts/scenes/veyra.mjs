// ============================================================
// Builds scenes/veyra.json, the prologue. Run from the repo root:
//   node scripts/scenes/veyra.mjs
// The scene is data like any other (the editor opens it); this script is how
// it was laid out, kept so a layout change is a code review, not a hand edit.
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, ridge, smooth, exits, grow } from './lib/region.mjs';
const PI = Math.PI, H = PI / 2;
// ---- the land: a village on a flat shelf in a ring of mountains, the valley opening east to the Reach ----
const SEED = 11, FLOOR = 0;          // the village at ground level 0, as it always was
const L = new Land(240, 2, SEED);
L.shape((x, z) => {
    const d = Math.hypot(x, z), east = smooth(10, 60, x) * (1 - smooth(14, 40, Math.abs(z)));   // the way out
    const hills = FLOOR + fbm(x, z, 40, SEED) * 2;
    const peaks = smooth(45, 110, d) * (28 + ridge(x, z, 60, SEED + 2) * 18) * (1 - east * 0.85);
    return hills + peaks;
});
L.flatten(0, 0, 44, FLOOR, 0.75);
const S = new Dresser(L, SEED);
const o = S.objects;
const add = (id, type, x, z, rotY = 0, p = {}) => { S.add(id, type, x, z, rotY, p, type === 'tree' ? 3 : 6); };
const rect = (x, z, w, d, surface) => L.paint((px, pz) => Math.abs(px - x) <= w / 2 && Math.abs(pz - z) <= d / 2 ? surface : null);
// ---- ground and square ----
add('Spawn', 'spawn', 4, 13, -H, { name: 'start' });
rect(0, 0, 14, 12, 'cobble');
rect(12, 5, 12, 3, 'dirt');
rect(0, -12, 3, 12, 'dirt');
rect(0, 18, 4, 14, 'dirt');
rect(19, -9, 12, 12, 'dirt');
add('StandingStone', 'standing_stone', 0, -2, 0, { height: 3.2, cracked: false, chiselled: true, seed: 4 });
add('Well', 'basin', 4.5, 2.5, 0, { seed: 3, owner: 'civilian' });
add('Trough', 'basin', -6, -12, 0, { seed: 5, owner: 'civilian' });
// ---- the houses and barns (they burn) ----
const house = (id, x, z, r, kind, cols, depth, seed) => add(id, 'timber_house', x, z, r, { kind, cols, depth, rows: kind === 'barn' ? 3 : 3, seed, owner: 'civilian' });
house('Veyra_House_Mira', -10.5, -4.5, H, 'house', 5, 4, 11);
house('Veyra_House_Wynn', -10.5, 5, H, 'house', 5, 4, 12);
house('Veyra_House_Home', 10, 8, -H, 'house', 5, 4, 13);
house('Veyra_House_Tam', 10, -3.5, -H, 'house', 4, 4, 14);
house('Veyra_Barn_Holloway', -3, -15.5, 0, 'barn', 7, 5, 15);
house('Veyra_Barn_North', 7.5, -15.5, 0, 'barn', 6, 5, 16);
add('Forge', 'prefab', -15, 13, H, { prefab: 'smithy', style: 'prefab', seed: 3 });
// ---- things that burn between them ----
let n = 0;
const hay = (x, z) => add(`Veyra_Hay_${String(++n).padStart(2, '0')}`, 'hay', x, z, 0, { seed: n, owner: 'civilian' });
[[-1.5, -11.5], [-0.6, -11.8], [-5.5, -10.5], [3.5, -11.8], [4.4, -11.2], [11.5, -11.5], [-7.5, 0.5], [7.5, 3.5]].forEach(([x, z]) => hay(x, z));
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) hay(15.5 + i * 2.2, -12.5 + j * 2.6);
[[6.5, -6], [-6.5, 4], [-3, 8]].forEach(([x, z], i) => add(`Veyra_Cart_${i + 1}`, 'crate', x, z, i * 0.4, { size: 1.1, seed: 20 + i, owner: 'civilian' }));
add('Stall_Bread', 'stall', -5, -4.5, H, { width: 2.4, awning: 'ochre', seed: 1 });
add('Stall_Apples', 'stall', 5, -5, -H, { width: 2.2, awning: 'red', seed: 2 });
// ---- the festival: strings of lanterns round the square, dark until Mira's hoop is up ----
[[0, -7.6, 0, 11], [-7.4, -0.5, H, 8], [7.2, -1.2, H, 8], [0, 6.4, 0, 11]].forEach(([x, z, r, length], i) => add(`Festoon_${i + 1}`, 'festoon', x, z, r, { length, height: 3.5, lit: false, seed: 40 + i }));
// ---- the wall Cael raises, mid-fight, across the south road (it stays: people hang washing on it) ----
[[-5.2, 9.4, 1.8], [-3.1, 10.3, 2.2], [-0.9, 10.8, 2.6], [1.4, 10.7, 2.4], [3.6, 10, 2]].forEach(([x, z, size], i) => add(`Rampart_${i + 1}`, 'boulder', x, z, i * 1.3, { kind: 'crag', size, seed: 60 + i, hidden: true }));
// ---- stones small enough for untrained hands ----
[[2.5, 5.5, 0.35], [-2.5, 6, 0.4], [-4, -8, 0.38], [6, -9, 0.42], [3.5, -3, 0.36], [-3, 1.5, 0.4]].forEach(([x, z, r], i) => add(`Veyra_Stone_${i + 1}`, 'rock', x, z, i, { radius: r, seed: 300 + i * 11 }));
// ---- trees, fences ----
[[-22, -10, 'oak'], [-20, 4, 'pine'], [-18, 20, 'oak'], [22, 12, 'oak'], [24, -2, 'pine'], [-8, 22, 'oak'], [14, 20, 'pine'], [-24, -22, 'pine'], [4, -24, 'oak']]
  .forEach(([x, z, kind], i) => add(`Tree_${i + 1}`, 'tree', x, z, i, { height: kind === 'pine' ? 6.5 : 5.2, kind, seed: i + 7 }));
add('Fence_Field_1', 'b_fence', 19, -2.5, 0, { length: 12, height: 1.1, seed: 1 });
add('Fence_Field_2', 'b_fence', 12.5, -9, H, { length: 12, height: 1.1, seed: 2 });
// ---- people ----
add('Bram', 'npc', -11.5, 10.5, H, { name: 'Bram', look: 'youth', role: 'idle' });
add('Hollis', 'npc', -13.5, 12, H, { name: 'Hollis', look: 'smith', role: 'idle' });
add('Mira', 'npc', -7.5, -4.5, H, { name: 'Mira', look: 'baker', role: 'idle' });
add('Wynn', 'npc', 1.6, -3.8, -0.6, { name: 'Elder Wynn', look: 'elder', role: 'idle' });
add('Tam', 'npc', 15, -6, -H, { name: 'Tam', look: 'villager', role: 'idle' });
add('Cael', 'npc', 0, 22, PI, { name: 'Cael', look: 'cael', role: 'idle', hidden: true });
// The village, getting ready: they carry, they gossip, they get in the way.
[['Edda', -2, 3, '-2,3; 3,6; -4,5.5', 'baker'], ['Old_Per', 2.5, -6, '2.5,-6; -2,-7; 6,-7.5', 'elder'], ['Nan', 6, 4.6, '6,4.6; -4,4.4; 2,8', 'villager'], ['Corin', -4, -9, '-4,-9; 3,-9.5; -1,-6', 'youth']]
  .forEach(([id, x, z, route, look]) => add(id, 'npc', x, z, 0, { name: id.replace('_', ' '), look, role: 'patrol', route }));
// ---- the flock (arrives at dusk) ----
// They come for you, not the thatch: the fire is yours (embers off). A first fight: any hit kills one, and they hit softly.
add('Flock', 'creature', 15, 15, 0, { species: 'emberwing', count: 4, spread: 5, aggressive: true, elite: false, embers: false, fragile: true, damage: 0.3, tier: 'always', hidden: true });
// The last two, that come in low over the south road once Cael is there.
add('Flock_Last', 'creature', 2, 25, 0, { species: 'emberwing', count: 2, spread: 3, aggressive: true, elite: false, embers: false, fragile: true, damage: 0.3, tier: 'always', hidden: true });
// ---- where the evening goes ----
add('Zone_Table', 'trigger', -3.6, -3.6, 0, { width: 5, depth: 5, height: 3 });
add('Zone_Forge', 'trigger', -11, 11, 0, { width: 6, depth: 6, height: 3 });
add('Zone_Stone', 'trigger', 0, -1, 0, { width: 4.5, depth: 4.5, height: 3 });
add('Zone_Road', 'trigger', 60, 2, 0, { width: 6, depth: 24, height: 6 });

const HOUSES = { many: { prefix: 'Veyra_House', signal: 'burning', max: 0 } };
const BARNS = { many: { prefix: 'Veyra_Barn', signal: 'burning', max: 0 } };
const FOLK = ['Edda', 'Old_Per', 'Nan', 'Corin'];
const all = (ids, role) => ids.map(id => ({ npc: { id, role } }));
const go = (id, x, z) => ({ npc: { id, role: 'walk', target: { x, z } } });
const light = on => [1, 2, 3, 4].map(i => ({ do: { obj: `Festoon_${i}`, action: on ? 'light' : 'out' } }));
const flockGone = { all: [{ signal: { obj: 'Flock', name: 'gone' } }, { signal: { obj: 'Flock_Last', name: 'gone' } }] };

// ---- The Night the Lanterns Lit: golden hour → twilight → ember night → dawn, one evening without a cut ----------
const script = {
  id: 'Prologue', speaker: 'Bram', face: 'Bram', flags: {},
  reactions: [
    { on: 'playerFire', count: 'fires', throttle: 14, lines: [['@Wynn Fire from their hands. Gods keep us.'], ['@Mira Stop! You\'re making it worse!'], ['@Bram Put it down! Whatever you\'re doing, put it down!']] },
    { on: 'creature', match: { species: 'emberwing', to: 'dead' }, count: 'birds' },
    { on: 'creature', match: { species: 'emberwing', to: 'fled' }, count: 'birds' },
    { on: 'creature', match: { species: 'emberwing', to: 'disabled' }, count: 'birds' },
  ],
  steps: [
    // ---- 1. Golden hour: the ash on the wind ----
    { id: 'festival', mark: 'Bram', objective: 'Find Bram at the forge',
      do: [{ mood: { name: 'golden', secs: 0 } }, ...['earth', 'fire', 'water', 'air'].map(el => ({ setElement: { el, state: 'locked' } })), { ash: 0.16 }, { horizon: { k: 0.12, secs: 0 } },
           { cam: [{ from: [-30, 13, 24], to: [-15, 9, 17], look: [4, 2, 0], lookTo: [22, 9, -2], secs: 7 },
                   { from: [-9, 3.4, 3], to: [-3, 2.6, 4.5], look: [0, 2.4, -4], lookTo: 'Mira', secs: 5 },
                   { from: [-7, 3, 16], to: [-8.6, 2.2, 13], look: 'Hollis', lookTo: 'Bram', secs: 4 }] }],
      say: ['@Mira Is that snow?', '@Hollis In harvest month? It\'s ash. Somebody\'s chimney.', '@Wynn Or stubble fires, over the ridge. It\'ll blow through.', '@Hollis Lantern Night, Mira! Nobody looks at the ground!'],
      waiting: [{ when: { time: 17 }, do: [{ hint: 'Bottom-left thumb: walk. Drag anywhere else: look around.' }] }],
      until: { signal: { obj: 'Zone_Forge', name: 'entered' } } },
    { id: 'bram',
      say: ['@Bram There you are. Careful, it\'s still warm.', '@Bram The hoop for the big lantern. Dad finished it about a minute ago, so naturally we\'re late.',
            '@Bram Mira has the candles laid out on her table in the square. Carry it down to her? I\'ve got no skin left on my hands.', '@Bram Then lanterns. Then dancing. Don\'t pretend you won\'t.'],
      choices: [
        { label: 'I\'ll be there.', flag: { name: 'veyra.tone', value: 'earnest' }, say: ['@Bram Good. Save me the first bread off Mira\'s cart.'] },
        { label: 'Only if you dance first.', flag: { name: 'veyra.tone', value: 'teasing' }, say: ['@Bram Deal. You\'ll regret it.'] },
      ] },
    { id: 'carry', objective: 'Carry the lantern hoop to Mira\'s table in the square', mark: 'Stall_Bread',
      do: [{ carry: 'hoop' }, { sound: { name: 'grab', k: 1, obj: 'Bram' } }, { ash: 0.24 }],
      waiting: [
        { when: { near: { obj: 'Nan', r: 4 } }, say: ['@Nan Mind the hoop! Oh, it\'s lovely. Is it lovely, Per?'] },
        { when: { near: { obj: 'Old_Per', r: 4 } }, say: ['@Old_Per I\'ve seen sixty of those go up. That\'s the straightest.'] },
        { when: { near: { obj: 'Edda', r: 4 } }, say: ['@Edda Ash in my hair, ash in the dough. Whose chimney IS that?'] },
      ],
      until: { signal: { obj: 'Zone_Table', name: 'entered' } } },
    { id: 'hung',
      do: [{ carry: null }, { sound: { name: 'bell', k: 0.7, obj: 'Mira' } }, ...light(true), { mood: { name: 'twilight', secs: 26 } }, { horizon: { k: 0.35, secs: 14 } }, { npc: { id: 'Tam', role: 'walk', target: { x: 3.5, z: -3.4 } } },
           { cam: [{ from: [-1, 1.7, 1.5], to: [1.5, 2, 3], look: 'Mira', lookTo: [-2, 3.2, -7.6], secs: 5 }] }],
      say: ['@Mira Look at that. Now it\'s a festival.', '@Mira If anything burns tonight, let it be my bread and not my roof.'],
      until: { talking: false } },
    { id: 'tam',
      do: [{ npc: { id: 'Tam', role: 'idle' } }, { horizon: { k: 0.75, secs: 5 } }, { ash: 0.4 }, { sound: { name: 'boom', k: 0.18 } }, { cam: [{ from: [-6, 5, 3], to: [-4, 5.4, 2.6], look: [40, 14, -4], lookTo: [80, 24, -2], secs: 6 }] }],
      say: ['@Tam Smoke. Over the East Ridge.', '@Tam It\'s not woodsmoke. It smells like sulfur.', '@Hollis Dry lightning.', '@Tam There\'s no cloud, Hollis.',
            '@Wynn Then we\'ll light ours before the wind turns. To the stone, all of you. Quick, now.'],
      until: { talking: false } },
    // ---- 2. Twilight: the stone answers ----
    { id: 'gather', objective: 'Join the others at the standing stone', mark: 'StandingStone',
      do: [{ checkpoint: true }, { do: { obj: 'StandingStone', action: 'forget' } }, go('Bram', -1.9, 0.2), go('Hollis', -3.6, 0.6), go('Mira', -3.2, -2.4), go('Tam', 2.6, -0.6), go('Edda', -1.6, 2.4), go('Old_Per', 3.2, 0.8), go('Nan', 1.8, 2.6), go('Corin', -3, 2.4)],
      until: { signal: { obj: 'Zone_Stone', name: 'entered' } } },
    { id: 'luck',
      do: [go('Bram', -0.9, -0.9), { cam: [{ from: [4.5, 2.6, 4], to: [3, 2.2, 3.4], look: [0, 1.8, -2], secs: 6 }] }],
      say: ['@Wynn Older than the valley, this stone. Every hand on it once, before the flame. For luck.', '@Wynn Bram. You\'re loudest. You first.', '@Bram …Nothing. Every year, nothing.', '@Wynn That\'s what luck feels like. Now you.'],
      until: { talking: false } },
    { id: 'touch', objective: 'Put your hand on the stone', mark: 'StandingStone', do: [go('Bram', -2.3, 0.4), { do: { obj: 'StandingStone', action: 'forget' } }],
      until: { signal: { obj: 'StandingStone', name: 'touched' } } },
    { id: 'wynn',
      do: [{ do: { obj: 'StandingStone', action: 'wake' } }, { sound: { name: 'resonance', k: 1 } }, { shake: 0.35 }, { cam: [{ from: [2.6, 1.9, 3.4], to: [1, 1.5, 0.9], look: [0, 1.5, -2], lookTo: [0, 1.7, -2], secs: 5.5, hold: 0.6 }] }],
      say: ['@Bram …Is it meant to do that?', '@Wynn Sixty years I\'ve kept this stone. It hums on harvest nights, a little.', '@Wynn It has never once answered a hand.',
            '@Wynn My grandmother had a verse. The stone wakes for the one who carries all four. I thought it was about the weather.'],
      choices: [
        { label: 'What does it mean?', flag: { name: 'veyra.stone', value: 'asked' }, say: ['@Wynn I don\'t know. Take your hand away. Slowly.'] },
        { label: 'It was nothing. The light on it.', flag: { name: 'veyra.stone', value: 'dismissed' }, say: ['@Wynn The light\'s never done it before.'] },
        { label: 'I don\'t want to let go.', flag: { name: 'veyra.stone', value: 'drawn' }, say: ['@Wynn Let go. Let go of it now.'] },
      ] },
    // The resonance wakes the seal, the seal opens a hair, and what was hunting over the ridge hears it.
    { id: 'fracture',
      do: [{ do: { obj: 'StandingStone', action: 'crack' } }, { sound: { name: 'crack', k: 1, obj: 'StandingStone' } }, { shake: 0.7 }, { horizon: { k: 1, secs: 2 } }, { mood: { name: 'embernight', secs: 9 } }, { ash: 0.8 },
           { cam: [{ from: [1.4, 1.2, 0.6], to: [1.2, 1.6, 0.9], look: [0, 1.2, -2], secs: 1.6 }, { from: [-3, 2, 1], to: [-4, 1.6, 0.4], look: [14, 9, 8], lookTo: 'Flock', secs: 3.2 }] },
           { sound: { name: 'shriek', k: 1 } }, { reveal: ['Flock'] }],
      say: ['@Wynn It\'s cracked. It\'s cracked, what did you—', '@Tam Above us! EMBERWINGS!'],
      until: { talking: false } },
    // ---- 3. Ember night: first flame, first choice ----
    { id: 'dive',
      // Nothing answers yet, so no way to fight back: they can hurt, not kill (until Cael comes).
      do: [{ checkpoint: true }, { reveal: ['Flock'] }, { protect: 35 }, { ignite: { prefix: 'Veyra_Barn_Holloway_R0,Veyra_Cart_1' } }, { sound: { name: 'alarm', k: 0.8, obj: 'Hollis' } },
           ...all(['Hollis', 'Tam', 'Corin'], 'brigade'), ...all(['Mira', 'Wynn', 'Bram', 'Edda', 'Old_Per', 'Nan'], 'cower')],
      say: ['@Bram The barn! They\'ve lit the barn!'],
      objective: 'Get away from them', fight: ['Flock'],          // the flock is the point: no truce for it
      until: { time: 6 } },
    { id: 'awaken',
      // Fire and water answer, by instinct; earth and air only flash in the stone. The first time you turn Fire on the
      // birds, the wild jet spills onto your own roof (flameSpill). If you never do, it catches anyway after 25 s.
      do: [{ reveal: ['Flock'] }, { do: { obj: 'StandingStone', action: 'wake' } }, ...['fire', 'water'].map(el => ({ setElement: { el, state: 'wild' } })),
           { setFlag: { name: 'charm', value: 'none' } }, { sound: { name: 'ignite', k: 1 } }, { shake: 0.4 }, { protect: 35 },
           { flameSpill: { target: 'Veyra_House_Home', radius: 18, after: 25 } }, { npc: { id: 'Bram', role: 'brigade' } },
           { hint: 'Something answers you. Touch a bird and hold: fire from your hands. Touch the well and drag: water.' }, { checkpoint: true }],
      say: ['@Bram Your hands. Look at your HANDS!'],
      objective: 'Drive them off. Save what you can.', fight: ['Flock'],
      waiting: [
        { when: { signal: { obj: 'Veyra_House_Home', name: 'burning' } }, say: ['@Tam Your roof! The fire, it came off you!', '@Hollis Buckets! To the well!'] },
        { when: { many: { prefix: 'Veyra_', type: 'timber_house', signal: 'burning', min: 3 } }, say: ['@Bram It\'s spreading! The roofs!'] },
        { when: { ledger: { tally: 'harm', min: 3 } }, say: ['@Mira It came out of you! The fire came out of you!'] },
        { when: { ledger: { tally: 'care', min: 2 } }, say: ['@Hollis Keep it coming! Whatever you are, keep it coming!'] },
      ],
      ends: [
        { when: { all: [{ count: { name: 'birds', min: 3 } }, { time: 6 }] }, next: 'rampart' },
        { when: { all: [{ signal: { obj: 'Flock', name: 'gone' } }, { time: 6 }] }, next: 'rampart' },
        { when: { time: 70 }, next: 'rampart' },
      ] },
    // Mid-fight: the last of them come in low and burning over the south road, and the road stands up to meet them.
    { id: 'rampart',
      do: [{ reveal: ['Cael', 'Flock_Last'] }, { npc: { id: 'Cael', at: { x: 0.4, z: 7.6 }, role: 'cast', target: { x: 0, z: 20 } } },
           { reveal: [1, 2, 3, 4, 5].map(i => `Rampart_${i}`) }, { sound: { name: 'slam', k: 1, obj: 'Rampart_3' } }, { shake: 0.9 },
           { cam: [{ from: [-7.5, 2, 3.4], to: [-6, 1.8, 2.6], look: [0, 2, 10], lookTo: 'Cael', secs: 3.6 }] }, { checkpoint: true }],
      say: ['@Cael Down! Behind the stone!', '@Cael Water on their wings. They can\'t carry it. I\'ll hold the road.'],
      objective: 'Drive off the last of them, and put out the fires', fight: ['Flock', 'Flock_Last'],
      waiting: [
        { when: { time: 9 }, do: [{ sound: { name: 'slam', k: 0.6, obj: 'Rampart_3' } }, { shake: 0.4 }], say: ['@Cael Good. Again.'] },
        { when: { time: 15 }, do: [{ npc: { id: 'Cael', role: 'idle' } }, { do: { obj: 'Flock_Last', action: 'release' } }] },
        { when: { all: [flockGone, { not: { all: [HOUSES, BARNS] } }] }, say: ['@Tam That\'s the last of them!', '@Hollis The roofs! Get water on the roofs!'] },
      ],
      ends: [
        { when: { all: [flockGone, HOUSES, BARNS, { time: 6 }] }, next: 'cael' },
        { when: { time: 90 }, next: 'cael' },
      ] },
    // ---- 4. Dawn ash: the quiet seal, and the road east ----
    { id: 'cael',
      do: [{ hide: ['Flock', 'Flock_Last'] }, { protect: 0 }, { douseAll: { by: 'cael' } }, { mood: { name: 'dawn', secs: 40 } }, { ash: 0.35 }, { horizon: { k: 0.15, secs: 30 } }, { checkpoint: true },
           ...all(['Cael', 'Hollis', 'Tam', 'Bram', 'Mira', 'Wynn', ...FOLK], 'idle')],
      say: ['@Cael Enough.', '@Cael Stand still. Breathe. It answers you, so it stops when you do.'],
      mark: 'Cael',
      until: { talking: false } },
    // Wynn tells Cael what the stone did; he answers what you said to her.
    // (and why he is here at all: he walks from stone to stone, and Veyra's was the next one.)
    { id: 'witness', say: ['@Wynn And who are you, to stand my road on its end?', '@Cael Cael. I walk the old stones and write down how they are. Yours was next. I saw the smoke from the ridge.',
            '@Wynn Then write this down. It answered their hand. Before any of this. I saw it.', '@Cael Did it.'],
      ends: [
        { when: { flag: { name: 'veyra.stone', is: 'asked' } }, say: ['@Cael You asked her what it meant. Good. Keep asking.'] },
        { when: { flag: { name: 'veyra.stone', is: 'drawn' } }, say: ['@Cael You didn\'t want to let go. Nor would I.'] },
        { when: { time: 0 }, say: ['@Cael You told her it was nothing. It wasn\'t.'] } ] },
    { id: 'damage', ends: [
      { when: { many: { prefix: 'Veyra_', type: 'timber_house', signal: 'burned', min: 3 } }, say: ['@Wynn Half the village. In one night.', '@Mira My ovens. My house.'], do: [{ setFlag: { name: 'veyra.fire', value: 'ruin' } }] },
      { when: { many: { prefix: 'Veyra_', type: 'timber_house', signal: 'burned', min: 1 } }, say: ['@Wynn We lost some. We kept more.'], do: [{ setFlag: { name: 'veyra.fire', value: 'some' } }] },
      { when: { time: 0 }, say: ['@Wynn Not one roof lost. I don\'t know how.'], do: [{ setFlag: { name: 'veyra.fire', value: 'none' } }] } ] },
    { id: 'barn', ends: [
      { when: { signal: { obj: 'Veyra_Barn_Holloway', name: 'burned' } }, say: ['@Bram The barn\'s gone. Dad\'s forge is standing. That\'s something.'], do: [{ setFlag: { name: 'bram.barn', value: 'burned' } }] },
      { when: { time: 0 }, say: ['@Bram You kept it off our barn. I saw you.'], do: [{ setFlag: { name: 'bram.barn', value: 'saved' } }] } ] },
    { id: 'blame', ends: [
      { when: { ledger: { tally: 'harm', min: 4 } }, say: ['@Mira I saw it come out of you. I saw it.'], do: [{ setFlag: { name: 'veyra.blame', value: 'you' } }] },
      { when: { ledger: { tally: 'care', min: 2 } }, say: ['@Tam It started on your roof. I saw that.', '@Tam I saw you at the well after, too.'], do: [{ setFlag: { name: 'veyra.blame', value: 'forgiven' } }] },
      { when: { time: 0 }, say: ['@Hollis Birds. Fire. A stone that breaks. I don\'t know what I saw tonight.'], do: [{ setFlag: { name: 'veyra.blame', value: 'unsure' } }] } ] },
    // The stone takes back what it spilled. Canon (docs/PROGRESSION.md): Water goes dormant, Air never got out, Fire stays wild.
    { id: 'seal',
      do: [go('Cael', 1.3, -0.6), { sound: { name: 'resonance', k: 0.7 } }, { shake: 0.2 }, { cam: [{ from: [3.4, 1.8, 3], to: [2, 1.4, 1.2], look: [0, 1.6, -2], secs: 6 }] }],
      say: ['@Cael Look at the stone. Not at me.', '@Cael It\'s calling back what it spilled. The water in you has gone quiet already. The wind never got out.', '@Cael They\'ll wake again, each in its own place.', '@Cael The fire it can\'t reach. The fire\'s yours now.'],
      until: { talking: false },
      then: { do: [{ do: { obj: 'StandingStone', action: 'sleep' } }, { setElement: { el: 'water', state: 'locked' } }, { setElement: { el: 'air', state: 'locked' } }] } },
    // First where you're going, and why; then the lesson; only then the charm, which is about both.
    { id: 'choice', say: ['@Cael You can\'t stay in the village. It will come out of you again, and they\'ve had one night of it.', '@Cael I\'m going east. Walk with me, and I\'ll teach you to hold it.'],
      choices: [
        { label: 'Help clear the ashes first.', flag: { name: 'veyra.after', value: 'help' }, do: [{ ledger: { tally: 'care', add: 2 } }], say: ['@Cael Good. Then we go.'] },
        { label: 'Find the birds that did this.', flag: { name: 'veyra.after', value: 'hunt' }, say: ['@Cael They\'re long gone. And something drove them off their roost before they ever saw you.'] },
        { label: '(Say nothing.)', flag: { name: 'veyra.after', value: 'silent' }, say: ['@Cael Then walk and don\'t talk. Silence is fine.'] },
      ] },
    { id: 'offer',
      say: ['@Cael Fire is the loudest thing in you. So I\'ll teach you something quieter first. Earth. It waits for you to finish thinking.'],
      do: [{ setElement: { el: 'earth', state: 'trained' } }],
      until: { talking: false } },
    { id: 'charm',
      do: [{ sound: { name: 'charm', k: 1, obj: 'StandingStone' } }],
      say: ['@Cael Here. Old silver, older than me. I\'ll set it against the stone. Hear that hum? Now listen.', '@Cael …Nothing. It damps the noise.',
            '@Cael Wear it, and what\'s wild in you goes still. What I teach you will still answer.', '@Cael Or don\'t. But what\'s in you won\'t wait until you\'re ready.'],
      choices: [
        { label: 'Put it on.', flag: { name: 'charm', value: 'worn' }, say: ['@Cael It isn\'t a cage. It\'s a quiet room.'] },
        { label: 'Not yet.', flag: { name: 'charm', value: 'refused' }, say: ['@Cael Then keep it close. The day you want it, put it on.'] },
      ] },
    { id: 'wedge',
      do: [{ cam: [{ from: [2.2, 1.1, 0.8], to: [1.1, 0.5, -0.5], look: [0, 0.9, -2], lookTo: [0.1, 0.35, -2], secs: 6, hold: 1 }] }],
      say: ['@Cael One more thing, before the light\'s up. Down here, at the base.', '@Cael It wasn\'t cracked by age, or by the birds. Those are chisel marks.', '@Cael Someone cut a clean wedge out of its foot. There\'s moss in the cut. Since spring, I\'d say.',
            '@you Then it wasn\'t me.', '@Cael It was waiting for a hand. Yours is the one it woke for.', '@you Who cuts a piece out of a stone?', '@Cael Someone who knew exactly what it was for. There\'s another like it at the Oruun Gate. Let\'s go and ask that one.'],
      until: { talking: false },
      then: { do: [{ setFlag: { name: 'clue.veyra', value: true } }, { setFlag: { name: 'prologue', value: 'done' } }, { ash: 0.08 }, { npc: { id: 'Cael', role: 'lead', route: '3,4; 8,5; 18,5; 34,5; 60,2; 86,1; 104,0' } }, { reveal: ['Exit_gate'] }], next: 'road' } },
    // Dawn: out of the valley on foot, Cael leading the way. The east road leads to the Oruun Gate (scenes/gate.json).
    { id: 'road', objective: 'Follow Cael up the east road', mark: 'Cael', until: { signal: { obj: 'Zone_Road', name: 'entered' } } },
  ],
  card: null,
};
// ---- the road east out of the valley (open once the prologue is told) ----
const ends = exits('veyra', L, S, { banner: 'green', surface: 'dirt' });
for (const e of ends) L.road([[e.x, e.z], [60, 2], [30, 5], [18, 5]], 4, 'dirt');
// The way out is there all along, but the exit itself opens only at dawn, when the night is told (revealed then, and remembered).
for (const it of o) if (/^Exit_/.test(it.id)) it.hidden = true;
grow(S, 'Valley', 'meadow', { x0: -115, z0: -115, x1: 115, z1: 115 }, { trees: 70, plants: 90, boulders: 25, ok: (x, z, h, sl) => Math.hypot(x, z) > 34 && sl < 0.7 && !L.busy(x, z, 2) });
L.paint((x, z, h, sl, cur) => cur !== 0 ? null : sl > 0.65 ? 'rock' : h > 26 ? 'snow' : h > 16 && fbm(x, z, 12, 5) > 0 ? 'rock' : null);
const veyra = {
  format: 1, id: 'veyra', name: 'Prologue · The Veyra Fire',
  settings: { profile: 'story', resetProgress: true, resetAfter: 0, region: 'verdant', persistent: true, mood: 'golden', terrain: L.terrain(), view: { far: 150 } },
  objects: o, wires: [], script,
};
fs.writeFileSync('scenes/veyra.json', JSON.stringify(veyra, null, 1) + '\n');
// Lesson I, played on its own (?scene=lesson): it no longer starts the story over. In the story it's played in the Oruun Gate.
const L1 = JSON.parse(fs.readFileSync('scenes/lesson1.json', 'utf8'));
L1.settings.resetProgress = false;
// …and leads on into the world: the end card's first button, and (once it's done) a way out by the spawn.
const into = { label: 'Into the Verdant Reach', travel: { scene: 'verdant', at: 'from_gate' } };
L1.script.card.buttons = [into, ...L1.script.card.buttons.filter(b => !b.travel)];
L1.objects = L1.objects.filter(it => it.id !== 'Exit_verdant');
L1.objects.push({ id: 'Exit_verdant', type: 'exit', x: 0, y: 0, z: 26, rotY: 0, to: 'verdant', at: 'from_gate', label: 'Verdant Reach', width: 6, depth: 2, height: 4, showWhen: 'lesson1' });
fs.writeFileSync('scenes/lesson1.json', JSON.stringify(L1, null, 1) + '\n');
