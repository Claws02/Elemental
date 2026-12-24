// ============================================================
// Builds scenes/glass.json: the Glass Expanse (world bible).
// A desert of fused glass and salt round the scar of the ancient sealing;
// Sarn, a caravan city at an oasis; the Matriarch's tents; the Sealed
// Heart at the centre of the scar. Glass-wights guard the scar; Wellspawn
// wander out of it.
//   node scripts/scenes/glass.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, smooth, exits, town, grow, people, scene } from './lib/region.mjs';

const SEED = 66;
const L = new Land(240, 2, SEED);
const SCAR = { x: 40, z: 30, r: 46 };          // the glassed crater
const OASIS = { x: -50, z: -20 };
L.shape((x, z) => {
    const dunes = 5 + Math.sin(x * 0.06 + fbm(x, z, 40, SEED) * 2) * 2.4 + fbm(x, z, 30, SEED + 2) * 2;
    const d = Math.hypot(x - SCAR.x, z - SCAR.z);
    const crater = (1 - smooth(SCAR.r * 0.4, SCAR.r, d)) * -6 + Math.exp(-((d - SCAR.r) ** 2) / 60) * 3;
    const oasis = (1 - smooth(6, 20, Math.hypot(x - OASIS.x, z - OASIS.z))) * -3;
    return dunes + crater + oasis;
});
const S = new Dresser(L, SEED);
// Sarn round the oasis: the water is its plaza. Caravan streets run out from the shore to each road and to the east
// gate where the caravans come in; the Matriarch's tents stand at the head on the south shore, looking out over the water;
// tents for the caravans pitch on the east side by the gate; domed houses line the streets.
const T = town(L, S, {
    id: 'Sarn', x: OASIS.x, z: OASIS.z, r: 32, plazaR: 15, plaza: null, keep: 4, height: L.at(OASIS.x + 28, OASIS.z), region: 'glass', seed: SEED,
    lanes: [0], head: Math.PI / 2, headAt: 23, downwind: { x: OASIS.x + 26, z: OASIS.z + 10 }, street: 'sand',
    buildings: ['sarn_matriarch', 'sarn_house', { type: 'tent', size: 5, colour: 'red' }, 'sarn_house', { type: 'tent', size: 6, colour: 'blue' }, 'sarn_house', { type: 'tent', size: 5, colour: 'ochre' }, 'sarn_house', { type: 'tent', size: 4, colour: 'green' }],
});
// The town's flattening filled the oasis: dig it again.
const pool = L.flatten(OASIS.x, OASIS.z, 14, L.at(OASIS.x, OASIS.z) - 2.5, 0.5);
S.add('Oasis', 'water', OASIS.x, OASIS.z, 0, { kind: 'water', width: 22, depth: 18, round: true, level: pool + 1.7 });
const camp = T.spots[0];
S.add('Yessa', 'npc', camp.x + Math.sin(camp.face) * 9, camp.z + Math.cos(camp.face) * 9, camp.face + Math.PI, { name: 'Matriarch Yessa Keth', look: 'yessa', role: 'idle' });
people(S, { id: 'Sarn', x: OASIS.x, z: OASIS.z, folk: 'glass_folk', guard: 'glass_guard', n: 6, r: 17, guards: [[OASIS.x + 30, OASIS.z - 3, Math.PI / 2], [OASIS.x + 30, OASIS.z + 3, Math.PI / 2]] });
S.add('Start', 'spawn', OASIS.x + 34, OASIS.z, -Math.PI / 2, { name: 'start' }, 2);
grow(S, 'Oasis', 'coast', { x: OASIS.x, z: OASIS.z, r: 16 }, { trees: 12, plants: 18, boulders: 0, ok: (x, z, h) => h > pool + 1.9 });
// Exits and the caravan roads.
const ends = exits('glass', L, S, { banner: 'ochre', surface: 'sand', style: 'stone' });
for (const e of ends) L.road([[e.x, e.z], T.ends[e.to]], 5, 'sand');            // each caravan road arrives on its own street
L.road([[OASIS.x + 30, OASIS.z], [SCAR.x - SCAR.r, SCAR.z]], 4, 'salt');
// The Sealed Heart: Oruun ruins at the scar's centre, ringed by statues that face it.
for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; S.add(`Heart_Statue_${i + 1}`, 'statue', SCAR.x + Math.cos(a) * 14, SCAR.z + Math.sin(a) * 14, Math.atan2(-Math.cos(a), -Math.sin(a)), { height: 7, style: 'stone', seed: i }, 2); }
S.add('Heart_Door', 'sealed_door', SCAR.x, SCAR.z, 0, {}, 3);
S.add('Heart_Arch', 'archway', SCAR.x, SCAR.z + 4, 0, { width: 6, height: 7 }, 3);
for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.2; S.add(`Heart_Pillar_${i + 1}`, 'pillar', SCAR.x + Math.cos(a) * 24, SCAR.z + Math.sin(a) * 24, 0, { height: 3 + (i % 4) * 2, broken: i % 2 === 0, seed: i }, 2); }
// Creatures: wights guard the scar, wellspawn wander out of it.
S.add('Scar_Wights', 'creature', SCAR.x - 18, SCAR.z, 0, { species: 'glasswight', count: 3, spread: 12, aggressive: false });
S.add('Scar_Wellspawn', 'creature', SCAR.x + 20, SCAR.z + 20, 0, { species: 'wellspawn', count: 1, spread: 2, aggressive: true });
S.add('Dune_Wellspawn', 'creature', -10, 70, 0, { species: 'wellspawn', count: 1, spread: 2, aggressive: false });
// Growth: glass in the scar, salt and thornscrub in the dunes.
// ---- Act V: the first stone, and everyone who came to stand round it ----
S.add('Heartstone', 'standing_stone', SCAR.x, SCAR.z + 9, 0, { height: 4.2, cracked: true, chiselled: true, seed: 31 }, 2);
const ORDERS = [['Varn', 'stonebound', 'Varn of the Stonebound', -6, 14], ['Nerys_Scar', 'tidekeeper', 'Nerys of the Tidekeepers', -2.5, 16.5], ['Dace', 'emberward', 'Dace of the Emberwards', 2.5, 16.5], ['Ren', 'galesworn', 'Ren of the Galesworn', 6, 14]];
for (const [id, look, name, dx, dz] of ORDERS) S.add(id, 'npc', SCAR.x + dx, SCAR.z + dz, 0, { name, look, role: 'idle', showWhen: 'act3.halcyra, !act4' });
S.add('Cael', 'npc', SCAR.x + 0.5, SCAR.z + 11.6, 0, { name: 'Cael', look: 'cael', role: 'idle', showWhen: 'act3.halcyra, !act4' });
S.add('Cael_Stone', 'standing_stone', SCAR.x + 2, SCAR.z + 13, 0, { height: 1.6, seed: 5, showWhen: 'act4' }, 1);
S.add('Order_Hotheads', 'creature', SCAR.x, SCAR.z + 20, 0, { species: 'stonebound', count: 3, spread: 6, aggressive: true, elite: false, tier: 'always', hidden: true });
S.add('Heart_Wellspawn', 'creature', SCAR.x, SCAR.z + 5, 0, { species: 'wellspawn', count: 1, spread: 1, aggressive: true, elite: true, tier: 'always', hidden: true });
[[-9, 18], [9, 19], [-4, 21], [5, 23], [0, 18.6], [-11, 12], [11, 11]].forEach(([dx, dz], i) => S.add(`Scar_Stone_${i + 1}`, 'rock', SCAR.x + dx, SCAR.z + dz, i, { radius: 0.42, seed: 90 + i }, 1));
[[-8, 9.5], [8, 9.5]].forEach(([dx, dz], i) => { S.add(`Scar_Pool_${i + 1}`, 'basin', SCAR.x + dx, SCAR.z + dz, 0, { seed: 40 + i }, 1); S.add(`Scar_Fire_${i + 1}`, 'brazier', SCAR.x + dx * 0.8, SCAR.z + dz + 13, 0, { seed: 40 + i }, 1); });
S.add('Zone_Yessa', 'trigger', camp.x + Math.sin(camp.face) * 11, camp.z + Math.cos(camp.face) * 11, 0, { width: 12, depth: 12, height: 8 });
S.add('Zone_Heart', 'trigger', SCAR.x, SCAR.z + 14, 0, { width: 24, depth: 20, height: 12 });
grow(S, 'Scar', 'glass', { x: SCAR.x, z: SCAR.z, r: SCAR.r }, { trees: 18, plants: 40, boulders: 35, ok: (x, z) => Math.hypot(x - SCAR.x, z - SCAR.z) > 18 });
grow(S, 'Dunes', 'glass', { x0: -115, z0: -115, x1: 115, z1: 115 }, { trees: 8, plants: 40, boulders: 20, ok: (x, z) => Math.hypot(x - SCAR.x, z - SCAR.z) > SCAR.r + 6 && Math.hypot(x - OASIS.x, z - OASIS.z) > 36 && !L.busy(x, z, 2) });
L.paint((x, z, h, s, cur) => {
    if (cur !== 0) return null;
    const d = Math.hypot(x - SCAR.x, z - SCAR.z);
    if (d < SCAR.r * 0.85) return 'glass';
    if (Math.hypot(x - OASIS.x, z - OASIS.z) < 15) return 'grass';
    if (fbm(x, z, 30, 7) > 0.35) return 'salt';
    return 'sand';
});
const flag = (name, is) => ({ flag: { name, ...(is ? { is } : {}) } });
const O = ['Varn', 'Nerys_Scar', 'Dace', 'Ren'];
const X = SCAR.x, Z = SCAR.z;
const calm = { signal: { obj: 'Order_Hotheads', name: 'yielded' } };
const script = {
    id: 'Heart', speaker: 'Cael', face: 'Yessa', when: 'act3.halcyra', flags: {},
    steps: [
        { id: 'arrive', do: [{ setFlag: { name: 'journey', value: '' } }], ends: [{ when: flag('act4'), next: 'after' }, { when: { time: 0 }, next: 'desert' }] },
        { id: 'desert', do: [{ cam: [{ from: [-84, 16, -30], to: [-74, 11, -26], look: [-50, 3, -20], lookTo: [20, 6, 16], secs: 7 }] }],
          objective: 'Ask after Cael in Sarn', mark: 'Yessa', until: { signal: { obj: 'Zone_Yessa', name: 'inside' } } },
        { id: 'yessa', do: [{ checkpoint: true }],
          say: ['@Yessa Water first. Then talk.', '@Yessa Your friend came through yesterday, following a grey man. This morning the four Orders came through following you. I have never sold so much water.',
                '{halcyra.fire|saved=@Yessa They’d a broadsheet that says you burned Halcyra. And a clerk’s letter that says you put it out, with forty names on it. They were arguing over which to believe.|*=@Yessa They’d a broadsheet that says you burned Halcyra. Nobody here has told them different.}',
                '@Yessa They are at the Heart. The first stone anyone ever stood up. It has a voice now, and I don’t like what it’s saying.'],
          choices: [
              { label: 'What is it saying?', flag: { name: 'glass.yessa', value: 'asked' }, say: ['@Yessa “Enough.” Over and over. Like a parent.'] },
              { label: 'I’ll bring them back out.', flag: { name: 'glass.yessa', value: 'promise' }, say: ['@Yessa Promises are heavy out here. Carry only the one.'] },
          ] },
        { id: 'cross', objective: 'Cross to the Heart, in the glass crater', mark: 'Heartstone', until: { signal: { obj: 'Zone_Heart', name: 'inside' } } },
        // The four Orders, and Cael between them and you.
        { id: 'orders', do: [{ checkpoint: true }, { cam: [{ from: [X - 11, 4, Z + 26], to: [X - 7, 3, Z + 24], look: [X, 2, Z + 13], secs: 5 }] }],
          say: ['@Cael I told you not to follow.', '@you You told me where, Cael.', '{ally.emberwall|pledged=@Dace I stood in Cindrel’s lower quarter and watched them save it. And I still have to ask. Every seal on the map, and their prints at each one.|*=@Dace That’s the one. Every seal on the map, and that one’s prints at each of them.}',
                '{skyreach.choice|chase=@Ren We carried three monks up the mountain the night you left.|*=@Ren You stood between our monks and the lanterns. I know. And the Windstone still fell silent while you were on the road to it.}',
                '{saltmere.told|shown=@Nerys_Scar I’ve seen the Tidestone. I’m here to listen first. I’m the only one.|honest=@Nerys_Scar You said it bothered you. It’s bothered me since.|*=@Nerys_Scar Five stones now. I stopped sleeping at three.}',
                '{act1.varn|freed=@Varn You let us walk, at the Watchstone. I haven’t forgotten. But it stops here, or we stop it.|asked=@Varn You asked me what the grey man said. I’ve been asking myself since. It still stops here, or we stop it.|*=@Varn I said it at the Watchstone. I’ll say it here. It stops, or we stop it.}', '@Cael Listen to me, all of you. It’s not them. I know who it is. I’ve known since—'],
          choices: [
              { label: 'Look at the base of the stone. He cut it.', flag: { name: 'glass.orders', value: 'show' }, say: ['@Nerys_Scar Chisels. It’s true. It’s the same cut as ours. Varn, look at it.', '@Varn …The Watchstone had the same. I thought it was age.', '{ally.emberwall|pledged=@Dace Then we wait, and we— You three! I said HOLD!|*=@Dace A story and a scratch! Take them!}'] },
              { label: 'You want to stop me? Then stop me.', flag: { name: 'glass.orders', value: 'power' }, do: [{ ledger: { tally: 'excess', add: 1 } }],
                say: ['@Cael No. No, that’s what he WANTS—', '@Varn So be it.'] },
          ] },
        { id: 'stand', do: [{ checkpoint: true }, { reveal: ['Order_Hotheads'] }, ...O.map(id => ({ npc: { id, role: 'cower' } })), { npc: { id: 'Cael', role: 'cast', target: { x: X, z: Z + 20 } } }, { protect: 15 }, { mood: { name: 'dusk', secs: 40 } }],
          say: ['@Cael Don’t kill them. Whatever they do. He’s counting on it.'],
          objective: 'Make them yield', mark: 'Order_Hotheads', fight: ['Order_Hotheads'],
          // Shown the cut, the captains call it off; dared, they let it run.
          waiting: [{ when: { all: [flag('glass.orders', 'show'), { time: 40 }] }, do: [{ do: { obj: 'Order_Hotheads', action: 'yieldAll' } }], say: ['@Varn Down! All of you! Look at the STONE, you fools!'] }],
          ends: [{ when: calm, next: 'enough' }, { when: { signal: { obj: 'Order_Hotheads', name: 'gone' } }, next: 'enough' }, { when: { time: 110 }, do: [{ do: { obj: 'Order_Hotheads', action: 'yieldAll' } }], next: 'enough' }] },
        // All of it, thrown about over a cracked stone. Something answers.
        { id: 'enough', do: [{ do: { obj: 'Heartstone', action: 'wake' } }, { sound: { name: 'resonance', k: 1 } }, { shake: 1 }, { mood: { name: 'night', secs: 8 } }, { hide: ['Order_Hotheads'] }, { reveal: ['Heart_Wellspawn'] },
              { cam: [{ from: [X + 7, 3, Z + 19], to: [X + 5, 2.4, Z + 17], look: 'Heartstone', secs: 3.4 }] }],
          say: ['@Varn Hold! HOLD! The ground—', '@Cael It’s the seal. All that power over an open seal. Get back! Everyone get BACK!'],
          until: { talking: false } },
        { id: 'well', do: [{ checkpoint: true }, { protect: 15 }, { npc: { id: 'Cael', role: 'follow' } }], objective: 'With Cael: beat back what came out of the Heart', mark: 'Heart_Wellspawn', fight: ['Heart_Wellspawn'],
          waiting: [{ when: { time: 14 }, say: ['@Cael It’s all four at once. Give it the opposite of whatever it’s wearing!'] }, { when: { time: 45 }, say: ['@Cael You’re better at this than I ever was. Did I ever say that?'] }],
          ends: [{ when: { all: [{ signal: { obj: 'Heart_Wellspawn', name: 'gone' } }, { time: 5 }] }, next: 'surge' }, { when: { time: 90 }, do: [{ hide: ['Heart_Wellspawn'] }], next: 'surge' }] },
        // The accident. There's no right answer here; there is only which way you were leaning.
        { id: 'surge', do: [{ sound: { name: 'resonance', k: 1 } }, { shake: 0.8 }, { npc: { id: 'Cael', at: { x: X + 1.2, z: Z + 12 }, role: 'idle' } }, { cam: [{ from: [X - 4, 2, Z + 18], to: [X - 2, 1.7, Z + 16], look: 'Cael', secs: 4 }] }],
          say: ['@you Cael. It’s not stopping. It’s in ME. It’s all of it, it’s coming through me—', '@Cael I know. I’m here. Look at me.'],
          choices: [
              { label: 'Hold it. Hold it in. (Control)', flag: { name: 'act4.accident', value: 'control' }, next: 'held' },
              { label: 'Let it go! Get away from me! (Power)', flag: { name: 'act4.accident', value: 'power' }, next: 'loosed' },
          ] },
        { id: 'held', ends: [
            { when: flag('charm', 'worn'), say: ['@Cael The charm’s burning. Take it off. It’s holding a door shut with you behind it!', '@you I can hold it. I can—'], next: 'fall' },
            { when: { time: 0 }, say: ['@Cael That’s it. Quiet. Like the stone. You’ve got it, you’ve—', '@you It’s too much. Cael, it’s too—'], next: 'fall' } ] },
        { id: 'loosed', say: ['@Cael Not towards them! Here! Send it HERE!', '@you No—'], until: { talking: false }, next: 'fall' },
        { id: 'fall', do: [{ sound: { name: 'boom', k: 1 } }, { sound: { name: 'shatter', k: 1 } }, { shake: 1 }, { npc: { id: 'Cael', role: 'down' } }, { do: { obj: 'Heartstone', action: 'sleep' } }, { ash: 0.5 }, { mood: { name: 'dawn', secs: 30 } }, ...O.map(id => ({ npc: { id, role: 'idle' } })),
              { cam: [{ from: [X - 1.5, 5, Z + 15], to: [X, 3, Z + 14.5], look: 'Cael', secs: 6, hold: 1 }] }],
          until: { time: 5 } },
        { id: 'goodbye', do: [{ checkpoint: true }], objective: 'Go to Cael', mark: 'Cael', until: { near: { obj: 'Cael', r: 3.4 } } },
        { id: 'last', do: [{ cam: [{ from: [X + 3.6, 1.6, Z + 14.6], to: [X + 2.8, 1.1, Z + 13.8], look: 'Cael', secs: 14 }] }],
          say: ['@Cael There. Quiet.', '@you Don’t talk. Nerys! Somebody! There’s water, I can—', '@Cael You didn’t hurt anyone.', '@you I hurt YOU.', '@Cael …You didn’t hurt anyone else.', '@Cael You finally did it.', '@you Cael. Cael?'],
          until: { talking: false } },
        { id: 'orders2', do: [{ setFlag: { name: 'act4.cael', value: 'dead' } }],
          say: ['@Varn He stepped into it. I saw. He walked straight into it, so it wouldn’t reach us.', '@Dace …We came here to kill you.', '@Nerys_Scar We came here because somebody told us to. Paid for the paper it was printed on, I shouldn’t wonder.'],
          until: { talking: false } },
        { id: 'satchel', do: [{ setFlag: { name: 'ally.tidekeepers', value: 'given' } }, { setFlag: { name: 'ally.stonebound', value: 'given' } }],
          say: ['@you His satchel. Maps. Every stone, every road, in his hand. He’d worked it out. He’d worked it out weeks ago.', '{act2.camp|hero=@you There’s a page with the forge on it. “Asked if I meant a hero. Told them no. I think I meant yes.”|help=@you There’s a page with the forge on it. “Wants to help. So did the last one. This one listens.”|*=@you There’s a page with the forge on it. “Said nothing at all. Best answer I’ve had in forty years.”}',
                               '@you And letters. “My dear Cael. You were always the best of them. Stop asking. —Thessaly.”',
                               '@Ren Master Thessaly? The scholar? He taught at Vaelmont when I was a boy.', '@you He taught Cael.', '@you There’s a drawing. A round room, under a lake. Four wedges in the floor and a place in the middle for—', '@you For me.'],
          choices: [
              { label: 'I’m going to stop him.', flag: { name: 'act4.vow', value: 'stop' }, say: ['@Varn Then you’ll not go alone. The Orders will come. All that will.'] },
              { label: 'I’m going to ask him why.', flag: { name: 'act4.vow', value: 'why' }, say: ['@Nerys_Scar Ask him loudly. We’ll be standing behind you.'] },
              { label: '(Close his eyes.)', flag: { name: 'act4.vow', value: 'silent' }, say: ['@Varn We’ll raise him a stone. A whole one.'] },
          ] },
        { id: 'leave', do: [{ setFlag: { name: 'act4', value: 'done' } }, { setFlag: { name: 'clue.heart', value: true } }, { setFlag: { name: 'journey', value: 'halcyra' } }, { ash: 0.1 }, { checkpoint: true }, { hint: 'Back to Halcyra. Isolde will be at the east gate.' }], until: { time: 1 } },
        { id: 'after', until: { time: 0 } },
    ],
    card: null,
};
script.talk = {
    Yessa: [{ when: flag('act4'), say: [['We put the stone where he fell. The children bring it water. I haven’t told them to stop.']] }, { say: [['Drink. You can be brave when you’ve drunk.']] }],
    Varn: [{ when: flag('act4.cael'), say: [['I’d have liked to argue with him some more.']] }],
};
const out = { ...scene('glass', 'The Glass Expanse · Sarn', L, S, { region: 'glass', mood: 'glare', far: 190 }), script };
fs.writeFileSync('scenes/glass.json', JSON.stringify(out, null, 1) + '\n');
console.log('glass:', S.objects.length, 'objects');
