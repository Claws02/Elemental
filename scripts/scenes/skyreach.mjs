// ============================================================
// Builds scenes/skyreach.json: Skyreach Heights (world bible).
// Mountain terraces, monasteries, wind-bridges; Vaelmont, a monastery-city
// on the peaks; the Abbess-Prince's temple; stones that have begun to float;
// the Windless Stair. Gale-kites in the wind, Frostmaws on the high paths.
//   node scripts/scenes/skyreach.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, ridge, smooth, pathDist, exits, town, grow, people, scene, span } from './lib/region.mjs';

const SEED = 55;
const L = new Land(240, 2, SEED);
const PEAK = { x: 30, z: -40 };                 // Vaelmont's plateau
const CHASM = [[-120, 10], [-60, 0], [-10, 20], [40, 40], [120, 30]];
L.shape((x, z) => {
    const d = Math.hypot(x - PEAK.x, z - PEAK.z);
    const massif = 34 * (1 - smooth(0, 120, d)) + ridge(x, z, 70, SEED) * 14 + fbm(x, z, 40, SEED + 1) * 4;
    // Terraces: the slopes stepped into fields, as the monks farm them.
    const terraced = Math.floor(massif / 3.2) * 3.2 + (massif % 3.2) * 0.25;
    const t = smooth(30, 70, d) * (1 - smooth(90, 110, d));
    const h = massif * (1 - t) + terraced * t;
    const chasm = (1 - smooth(4, 13, pathDist(CHASM, x, z))) * 18;
    return h + 6 - chasm;
});
const S = new Dresser(L, SEED);
// Vaelmont: the abbey and the monks' cells on the summit plateau. Every road up the mountain ends at one pilgrim way
// from the south; the abbey heads the plaza on the north, its back to the peak; two lanes run along the plateau's
// edge, west and east, where the cells are cut; the towers stand by the plaza; the glider launch stays open.
const V = town(L, S, {
    id: 'Vaelmont', x: PEAK.x, z: PEAK.z, r: 24, plazaR: 9, plaza: 'cobble', region: 'skyreach', seed: SEED, street: 'cobble',
    turn: { emberwall: Math.PI / 2, halcyra: Math.PI / 2, glass: Math.PI / 2 }, lanes: [Math.PI, 0.05], head: -Math.PI / 2,
    clear: [[[PEAK.x + 18, PEAK.z - 6], [PEAK.x + 40, PEAK.z - 6]]], clearW: 8,
    buildings: ['vaelmont_temple', 'vaelmont_cell', 'vaelmont_cell', { type: 'tower', height: 14, radius: 2, style: 'whitestone', top: 'cone' }, 'vaelmont_cell', 'vaelmont_cell', { type: 'tower', height: 11, radius: 1.8, style: 'whitestone', top: 'cone' }],
});
// Prayer banners line the pilgrim way up into the plaza.
for (let i = 0; i < 6; i++) S.add(`Vaelmont_Banner_${i + 1}`, 'banner', PEAK.x + (i % 2 ? 3.4 : -3.4), PEAK.z + 11 + Math.floor(i / 2) * 5, 0, { height: 6, colour: i % 2 ? 'sky' : 'white', seed: i }, 1);
S.add('Vaelmont_Statue', 'statue', PEAK.x, PEAK.z, Math.PI, { height: 6, style: 'whitestone', seed: 4 }, 2);
const temple = V.spots[0];
S.add('Senn', 'npc', temple.x + Math.sin(temple.face) * 9, temple.z + Math.cos(temple.face) * 9, temple.face + Math.PI, { name: 'Abbess-Prince Senn', look: 'senn', role: 'idle' });
people(S, { id: 'Vaelmont', x: PEAK.x, z: PEAK.z + 2, folk: 'sky_folk', guard: 'sky_guard', n: 5, r: 7, guards: [[PEAK.x - 3, PEAK.z + 22, 0], [PEAK.x + 3, PEAK.z + 22, 0]] });
// Kestrel at the glider launch on the plateau's edge.
L.flatten(PEAK.x + 30, PEAK.z - 6, 7, null, 0.7);
S.add('Glider_Launch', 'dock', PEAK.x + 34, PEAK.z - 6, Math.PI / 2, { length: 8, width: 3, height: 1, seed: 2 });
S.add('Kestrel', 'npc', PEAK.x + 30, PEAK.z - 3, Math.PI / 2, { name: 'Kestrel', look: 'kestrel', role: 'idle' });
S.add('Start', 'spawn', PEAK.x, PEAK.z + 30, Math.PI, { name: 'start' }, 2);
// Roads down the mountain to the exits; the wind-bridge over the chasm.
const ends = exits('skyreach', L, S, { banner: 'sky', surface: 'cobble', style: 'whitestone' });
const crossing = { x: -10, z: 20 };
const nA = [crossing.x, crossing.z - 16], nB = [crossing.x, crossing.z + 16];
for (const e of ends) L.road(e.to === 'emberwall' ? [[e.x, e.z], [-50, -20], [PEAK.x - 20, PEAK.z + 10], [PEAK.x, PEAK.z + 24]] : [[e.x, e.z], [nB[0], nB[1] + 6], [nA[0], nA[1] - 6], [PEAK.x - 10, PEAK.z + 20], [PEAK.x, PEAK.z + 24]], 4, 'dirt');
span(L, S, 'Wind_Bridge', nA, nB, { width: 2.4, rise: 1.2, style: 'rope', seed: 6 });        // after the roads: its ends on the chasm's lips
// The Windless Stair: whitestone flights up a cliff on the west flank, ending at a sealed door.
const STAIR = { x: -70, z: -60 };
L.flatten(STAIR.x, STAIR.z, 9, null, 0.7);
const base = L.at(STAIR.x, STAIR.z);
for (let i = 0; i < 4; i++) S.add(`Stair_${i + 1}`, 'b_stairs', STAIR.x, STAIR.z - 2 - i * 3.2, 0, { width: 2.4, rise: 2.5, style: 'stone', y: i * 2.5 }, 0);
S.add('Stair_Landing', 'b_floor', STAIR.x, STAIR.z - 15, 0, { width: 5, depth: 4, style: 'stone', y: 10 }, 0);
for (const sx of [-2, 2]) S.add(`Stair_Pier_${sx > 0 ? 'R' : 'L'}`, 'pillar', STAIR.x + sx, STAIR.z - 15.5, 0, { height: 10, broken: false, seed: 3 }, 0);
S.add('Stair_Door', 'sealed_door', STAIR.x, STAIR.z - 16.6, 0, { y: 10.1 }, 0);
S.add('Stair_Statue_L', 'statue', STAIR.x - 3, STAIR.z + 2, 0, { height: 5, style: 'whitestone', seed: 1 }, 1);
S.add('Stair_Statue_R', 'statue', STAIR.x + 3, STAIR.z + 2, 0, { height: 5, style: 'whitestone', seed: 2 }, 1);
// Stones that have begun to float: boulders hanging in the air over the chasm.
for (let i = 0; i < 9; i++) { const [x, z] = [-90 + i * 22, 14 + Math.sin(i * 1.7) * 10]; S.add(`Floating_Stone_${i + 1}`, 'boulder', x, z, i, { kind: 'crag', size: 2 + (i % 3), seed: i + 10, y: 10 + (i % 4) * 4 }, 0); }
// Creatures: kites on the wind, frostmaws on the high snow.
S.add('Wind_Kites', 'creature', -20, 30, 0, { species: 'galekite', count: 3, spread: 12, aggressive: true });
S.add('Snow_Frostmaw', 'creature', 70, -80, 0, { species: 'frostmaw', count: 1, spread: 2, aggressive: true });
S.add('Pass_Frostmaw', 'creature', -60, -30, 0, { species: 'frostmaw', count: 1, spread: 2, aggressive: false });
// Growth: alpine everywhere outside the city.
// ---- Act IV: the Windstone by the launch, the rings Kestrel hung out over the drop, and who comes up the stair ----
S.add('Windstone', 'standing_stone', PEAK.x + 29, PEAK.z - 10, 0, { height: 3.6, cracked: true, chiselled: true, seed: 21 }, 2);
// Launch at 47 m, falling away east: three rings on the way down, a brazier's heat under the second.
// Their heights sit on the line a glide flies off the end of the dock (qa/skyreach.js flies it).
[[76, -46, 10.8], [87, -42, 13], [97, -34, 15.3]].forEach(([x, z, y], i) => S.add(`Ring_${i + 1}`, 'wind_ring', x, z, [Math.PI / 2, Math.PI / 2 - 0.35, Math.PI / 2 - 0.7][i], { radius: 2.6, y, hidden: true }, 0));
[[73, -46], [82, -44.4], [92.5, -38.5]].forEach(([x, z], i) => S.add(`Updraft_${i + 1}`, 'brazier', x, z, 0, { seed: i + 4 }, 1));
[[53, -41], [55.5, -49], [58, -39.5]].forEach(([x, z], i) => S.add(`Wind_Dummy_${i + 1}`, 'dummy', x, z, i, { seed: i + 3 }, 1));
S.add('Practice_Pool', 'basin', PEAK.x + 26, PEAK.z - 3, 0, { seed: 8 }, 1);
S.add('Grey', 'npc', PEAK.x - 6, PEAK.z + 4, 0, { name: 'The grey cloak', look: 'thessaly', role: 'idle', hidden: true });
S.add('Silver_Sentinels', 'creature', PEAK.x, PEAK.z + 7, 0, { species: 'sentinel', count: 2, spread: 5, aggressive: true, tier: 'always', hidden: true });
S.add('Silver_Kites', 'creature', PEAK.x + 4, PEAK.z + 2, 0, { species: 'galekite', count: 3, spread: 6, aggressive: true, tier: 'always', hidden: true });
[[27, -44], [33.5, -45], [25.5, -36]].forEach(([x, z], i) => S.add(`Monk_${i + 1}`, 'npc', x, z, 0, { name: ['Brother Ansel', 'Sister Wren', 'Old Tobit'][i], look: 'sky_folk', role: 'idle' }));
S.add('Cael', 'npc', -100, 2.5, Math.PI / 2, { name: 'Cael', look: 'cael', role: 'idle', showWhen: 'act2.cindrel, !act3' });
S.add('Bram', 'npc', -101, -2.5, Math.PI / 2, { name: 'Bram', look: 'bram', role: 'idle', showWhen: 'act2.cindrel, !act3' });
S.add('Bram_Stays', 'npc', 25, -46, 0, { name: 'Bram', look: 'bram', role: 'idle', showWhen: 'act3, !ended' });
S.add('Zone_Vael', 'trigger', PEAK.x, PEAK.z + 21, 0, { width: 14, depth: 12, height: 8 });
S.add('Zone_Temple', 'trigger', PEAK.x, temple.z + 9, 0, { width: 9, depth: 6, height: 6 });
S.add('Zone_Launch', 'trigger', PEAK.x + 30, PEAK.z - 5, 0, { width: 10, depth: 9, height: 6 });
S.add('Zone_Stair', 'trigger', STAIR.x, STAIR.z + 3, 0, { width: 12, depth: 9, height: 8 });
grow(S, 'Alpine', 'alpine', { x0: -115, z0: -115, x1: 115, z1: 115 }, { trees: 60, plants: 70, boulders: 30, ok: (x, z, h, s) => s < 0.7 && Math.hypot(x - PEAK.x, z - PEAK.z) > 34 && !L.busy(x, z, 2) });
L.paint((x, z, h, s, cur) => {
    if (cur !== 0) return null;
    if (h > 38) return 'snow';
    if (s > 0.6) return 'rock';
    if (pathDist(CHASM, x, z) < 12) return 'rock';
    return h > 30 && fbm(x, z, 15, 2) > 0 ? 'snow' : null;
});
const ring = i => ({ signal: { obj: `Ring_${i}`, name: 'passed' } });
const gone = { all: [{ signal: { obj: 'Silver_Sentinels', name: 'gone' } }, { signal: { obj: 'Silver_Kites', name: 'gone' } }] };
const MONKS = ['Monk_1', 'Monk_2', 'Monk_3', 'Senn'];
const script = {
    id: 'Vaelmont', speaker: 'Cael', face: 'Cael', when: 'act2.cindrel', flags: {},
    reactions: [
        { on: 'playerFire', count: 'fires', throttle: 30, lines: [['@Kestrel Careful with that. Everything up here is rope.']] },
        { on: 'combo', match: { kind: 'cyclone' }, count: 'whirls' },
        { on: 'playerIce', count: 'ice' },
        { on: 'moved', match: { kind: 'vault' }, count: 'vaults' },
    ],
    steps: [
        { id: 'arrive', do: [{ setFlag: { name: 'journey', value: '' } }],
          ends: [{ when: { flag: { name: 'act3' } }, next: 'after' }, { when: { time: 0 }, next: 'climb' }] },
        { id: 'climb', do: [{ npc: { id: 'Cael', role: 'lead', route: '-80,-4; -50,-20; -20,-26; 10,-30; 24,-18; 30,-14' } }, { npc: { id: 'Bram', role: 'follow' } }, { cam: [{ from: [-60, 40, 40], to: [-30, 34, 24], look: [30, 20, -40], secs: 7 }] }],
          say: ['@Bram I don’t like that I can see the tops of birds.', '@Cael Vaelmont. They’ve prayed to the wind here for a thousand years.', '@Bram Does it answer?', '@Cael It did. Listen.', '@Bram …I don’t hear anything.', '@Cael No.'],
          objective: 'Follow Cael up to Vaelmont', mark: 'Cael', until: { signal: { obj: 'Zone_Vael', name: 'inside' } } },
        { id: 'temple', do: [{ checkpoint: true }], objective: 'Speak with the Abbess-Prince at the temple', mark: 'Senn', until: { signal: { obj: 'Zone_Temple', name: 'inside' } } },
        { id: 'senn',
          say: ['@Senn The wind stopped nine days ago. We rang the bells to call it, and the bells didn’t carry.', '@Cael Nine days. That’s Saltmere. The wall let go of its share, and it landed here.',
                '@Senn You are the one who carries all four. Three of them are loud in you. The last is holding its breath.', '@Cael There’s a Windstone.', '@Senn There is a Windstone with a piece cut out of it. A scholar came in spring to hear the bells. He wept. I took it for piety.', '@Cael …It might have been.'],
          choices: [
              { label: 'I can wake it. I think.', flag: { name: 'skyreach.senn', value: 'willing' }, say: ['@Senn “I think” is the most honest prayer there is.'] },
              { label: 'Every stone I touch gets worse first.', flag: { name: 'skyreach.senn', value: 'wary' }, say: ['@Senn So does every wound, when you clean it. Go and clean this one.'] },
          ] },
        { id: 'launch', do: [{ npc: { id: 'Cael', role: 'follow' } }], objective: 'Go to the glider launch, east of the plaza', mark: 'Kestrel', until: { signal: { obj: 'Zone_Launch', name: 'inside' } } },
        { id: 'kestrel', do: [{ checkpoint: true }],
          say: ['@Kestrel You’re the Conduit? You’re shorter than the posters.', '@Cael Posters?', '@Kestrel From the capital. It’s a good likeness. Bad nose.', '@Kestrel I fly these peaks. Flew. Nine days of dead air, and I’ve been sitting on a dock like a duck.', '@Kestrel So go on. Touch the stone. If it kills us, at least there’ll be a breeze.'],
          objective: 'Touch the Windstone', mark: 'Windstone', until: { signal: { obj: 'Windstone', name: 'touched' } } },
        // Lesson IV: air.
        { id: 'air', do: [{ do: { obj: 'Windstone', action: 'wake' } }, { sound: { name: 'resonance', k: 1 } }, { sound: { name: 'gust', k: 1 } }, { shake: 0.4 }, { setElement: { el: 'air', state: 'trained' } }, { learn: ['glide', 'vault'] },
              { reveal: ['Ring_1', 'Ring_2', 'Ring_3'] }, { cam: [{ from: [62, 3, -52], to: [66, 6, -53], look: 'Windstone', lookTo: [90, 14, -40], secs: 6 }] }],
          say: ['@Kestrel There it is. Oh, there it IS.', '@Cael Air is the last lesson, and the hardest for people like us. Earth you hold. Water you lead. Fire you keep. Air you let go of.', '@Cael I was never any good at it.', '@Kestrel What he means is: jump off the dock. Jump again in the air, and hold on.'],
          until: { talking: false } },
        { id: 'rings', do: [{ checkpoint: true }], objective: 'Glide from the dock through the three rings', mark: 'Ring_1',
          waiting: [
              { when: ring(1), say: ['@Kestrel Yes! Now over the brazier. The hot air’ll carry you.'] },
              { when: ring(2), say: ['@Bram They’re FLYING. Cael! They’re—', '@Cael I can see, Bram.'] },
              { when: { time: 45 }, say: ['@Kestrel Missed one? Walk back up. Everyone walks back up.'] },
          ],
          ends: [{ when: { all: [ring(1), ring(2), ring(3)] }, say: ['@Kestrel Three for three. It took me a month and an ankle.'], do: [{ setFlag: { name: 'skyreach.rings', value: 'flown' } }, { grant: { el: 'air', track: 'control', amount: 0.15 } }] },
                 { when: { time: 110 }, say: ['@Kestrel Close enough! Nobody’s ever flown it clean the first day.'], do: [{ grant: { el: 'air', track: 'control', amount: 0.1 } }] }] },
        { id: 'whirl', do: [{ learn: ['cyclone'] }, { checkpoint: true }],
          say: ['@Kestrel Come back up to the dock. One more. The monks don’t teach it, so naturally I will.', '@Kestrel Wind doesn’t only push. Turn it, and it takes hold.'],
          objective: 'Turn a cyclone on the straw men by the dock', mark: 'Wind_Dummy_1', until: { any: [{ count: { name: 'whirls', min: 1 } }, { time: 75 }] },
          then: { say: ['@Kestrel Ha! There’s straw in my teeth.'] } },
        { id: 'frost', do: [{ learn: ['freeze', 'spear'] }],
          say: ['@Kestrel And this one’ll save your neck. Water doesn’t stay water up here. Take some from the basin, and while you’ve got it, put the wind through it.', '@Bram That’s ice. You made ice. Do you know what we’d have given for ice in Veyra?'],
          objective: 'Draw water from the basin by the dock and freeze it', mark: 'Practice_Pool', until: { any: [{ count: { name: 'ice', min: 1 } }, { time: 60 }] } },
        // The bell. And the choice.
        { id: 'bell', do: [{ checkpoint: true }, { sound: { name: 'bell', k: 1 } }, { mood: { name: 'twilight', secs: 14 } }, { reveal: ['Silver_Sentinels', 'Silver_Kites', 'Grey'] }, ...MONKS.map(id => ({ npc: { id, role: 'cower' } })), { npc: { id: 'Bram', role: 'cower' } },
              { cam: [{ from: [42, 6, -30], to: [38, 4, -32], look: [30, 1, -34], secs: 3 }, { from: [18, 2.4, -28], to: [19, 2, -30], look: 'Grey', secs: 3 }] }],
          say: ['@Senn The temple bell. That’s the temple bell!', '@Kestrel Those are Lantern Sentinels. What are Lantern Sentinels doing up HERE?', '@Cael There. In the grey. He’s going for the old stair.', '@Cael That’s him. That’s the hand. If he reaches the door we’ve lost him.'],
          choices: [
              { label: 'The monks first.', flag: { name: 'skyreach.choice', value: 'protect' },
                say: ['@Cael You want to save everyone.', '@you What’s wrong with that?', '@Cael Nothing. That’s what makes you dangerous.', '@Cael I’m going after him.', '@you Cael—', '@Cael Look after them.'] },
              { label: 'Go. We end this now.', flag: { name: 'skyreach.choice', value: 'chase' },
                say: ['@Cael …No. One of us has to stay with them.', '@you You said we’d lose him!', '@Cael I did. And you didn’t even look at them. Go, then. I’ll hold the plaza.'], next: 'chase' },
          ], next: 'protect' },
        { id: 'protect', do: [{ npc: { id: 'Cael', role: 'walk', target: { x: 8, z: -30 } } }, { npc: { id: 'Grey', role: 'walk', target: { x: -20, z: -30 } } }],
          objective: 'Protect the monks', mark: 'Silver_Sentinels', fight: ['Silver_Sentinels', 'Silver_Kites'],
          waiting: [{ when: { time: 6 }, do: [{ hide: ['Grey', 'Cael'] }] }, { when: { time: 9 }, say: ['@Kestrel The kites are riding YOUR wind! Turn it on them. Pull them out of the sky!'] }, { when: { time: 30 }, say: ['@Kestrel Water dulls their lanterns! Get their lights out!'] }],
          ends: [{ when: { all: [gone, { time: 6 }] }, next: 'kept' }, { when: { time: 120 }, do: [{ hide: ['Silver_Sentinels', 'Silver_Kites'] }], next: 'kept' }] },
        { id: 'kept', do: [{ hide: ['Cael', 'Grey'] }, { ledger: { tally: 'care', add: 3 } }, { setFlag: { name: 'ally.skyreach', value: 'given' } }, ...MONKS.map(id => ({ npc: { id, role: 'idle' } })), { npc: { id: 'Bram', role: 'idle' } }],
          say: ['@Senn Every one of them. You kept every one of them.', '@Kestrel I went over the stair twice. There’s no grey cloak and there’s no Cael. The door’s shut. This was on the step.',
                '{act1.chisel|asked=@you “You asked me at the Watchstone if I knew the hand. I did. He’s gone to the capital, by a road he taught me. Don’t follow. C.”|grey=@you “You said it first, at the Watchstone. A man in grey. He’s gone to the capital, by a road he taught me. Don’t follow. C.”|*=@you “You never asked me whose hand it was, and I let you not ask. He’s gone to the capital, by a road he taught me. Don’t follow. C.”}', '@Bram Taught it to him? What does that mean, taught it to him?'],
          until: { talking: false }, next: 'part' },
        { id: 'chase', do: [{ npc: { id: 'Grey', role: 'walk', target: { x: -40, z: -34 } } }, { npc: { id: 'Cael', role: 'cast', target: { x: 30, z: -34 } } }], fight: ['Silver_Kites'],
          objective: 'Chase the grey cloak down to the old stair', mark: 'Zone_Stair',
          waiting: [{ when: { time: 14 }, do: [{ hide: ['Grey'] }] }],
          until: { any: [{ signal: { obj: 'Zone_Stair', name: 'inside' } }, { time: 150 }] } },
        { id: 'lost', do: [{ hide: ['Grey', 'Silver_Sentinels', 'Silver_Kites', 'Cael', 'Monk_1', 'Monk_2', 'Monk_3'] }, { ledger: { tally: 'harm', add: 3 } }, { setFlag: { name: 'ally.skyreach', value: 'refused' } }, { sound: { name: 'bell', k: 0.5 } }],
          say: ['@you The door’s shut. There’s nobody. There’s a coin on the step. Silver. No face on it.', '@Bram You were gone a long time.', '@Bram Three of them didn’t get to the temple. Cael had two sentinels on him and he couldn’t…',
                '@Bram He’s gone. He left this. “It’s my teacher’s hand. I know the road he’ll take, because he taught it to me. Don’t follow. C.”', '@Bram He wouldn’t look at me.'],
          until: { talking: false }, next: 'part' },
        { id: 'part', do: [{ mood: { name: 'dusk', secs: 20 } }],
          say: ['{skyreach.choice|chase=@Bram I’m staying. There are three places to dig, and I’ve got hands. You didn’t look back. I kept thinking you’d look back.|*=@Bram I’m staying. They need hands, and I’ve got hands. And you walk faster when you’re not waiting for me.}',
                '{bram.joined|sent=@Bram You tried to send me home, once. At the Cistern. You were nearly right.|hug=@Bram I came all this way for one person. Turns out there’s more of them.|*=@Bram I said I’d come as far as I was useful. This is it. This is where.}'],
          choices: [
              { label: 'I’ll come back for you.', flag: { name: 'bram.stay', value: 'promise' }, say: ['@Bram You’d better. I haven’t danced since Lantern Night.'] },
              { label: 'They’re lucky to have you.', flag: { name: 'bram.stay', value: 'lucky' }, say: ['@Bram They’ve not tried my bread yet.'] },
              { label: 'I don’t know how to do this without him.', flag: { name: 'bram.stay', value: 'honest' }, say: ['@Bram You’ve been doing it without him for weeks. You just hadn’t looked.'] },
          ] },
        { id: 'leave', do: [{ setFlag: { name: 'act3', value: 'done' } }, { setFlag: { name: 'clue.windstone', value: true } }, { setFlag: { name: 'journey', value: 'halcyra' } }, { learn: ['firestorm'] }, { checkpoint: true }],
          say: ['@Kestrel Before you go. Never put wind through a fire. It doesn’t get bigger, it gets everywhere. …You’re going to, aren’t you. Then do it a long way from my rope.', '@Senn The capital road is open. I have written to a clerk in the Lantern Office. Isolde Marr. She answers her letters, which in Halcyra is a kind of heroism.'],
          until: { talking: false }, then: { do: [{ hint: 'South over the Wind Bridge, and down to Halcyra. The compass shows the way.' }] } },
        { id: 'after', until: { time: 0 } },
    ],
    card: null,
};
script.talk = {
    Senn: [{ when: { flag: { name: 'skyreach.choice', is: 'protect' } }, say: [['They ask me what you said when you came running. I tell them you didn’t say anything. They like that better.']] },
           { when: { flag: { name: 'skyreach.choice', is: 'chase' } }, say: [['We buried them facing the wind.', 'I am not angry. I would like you to go.']] }, { say: [['Breathe out. No. Further.']] }],
    Kestrel: [{ when: { flag: { name: 'act3' } }, say: [['Race you to Halcyra. I’ll give you a day’s start.{skyreach.rings|flown= You’ll want it even less than you did a week ago.|*=}'], ['If you ever need something dropped on somebody from a great height, you know where I live.']] }, { say: [['Off the dock. It’s only frightening until it’s wonderful.']] }],
    Bram_Stays: [{ say: [['They’ve given me a bell. A small one. I’m told I’ve got to earn the rope.'], ['Any word? …No. All right.']] }],
};
const out = { ...scene('skyreach', 'Skyreach Heights · Vaelmont', L, S, { region: 'skyreach', mood: 'peaks', far: 190 }), script };
fs.writeFileSync('scenes/skyreach.json', JSON.stringify(out, null, 1) + '\n');
console.log('skyreach:', S.objects.length, 'objects');
