// ============================================================
// Builds scenes/emberwall.json: the Emberwall Marches (world bible).
// Basalt highlands, forges, lava channels; Cindrel, a city built in a
// caldera; the Forge-Queen's hall; the Anvil Vaults (the deep mines that
// broke into old vents). Cindermites at the vents, Shellbacks on the
// highlands, Mudlings by the hot springs.
//   node scripts/scenes/emberwall.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, ridge, smooth, pathDist, exits, town, grow, people, scene } from './lib/region.mjs';

const SEED = 33;
const L = new Land(240, 2, SEED);
const CAL = { x: 10, z: -10, r: 42 };                 // the caldera: a ring of rock, the city in the bowl
const LAVA = [[-120, 70], [-70, 55], [-40, 70], [-10, 95], [20, 120]];      // a lava channel across the south-west
L.shape((x, z) => {
    const d = Math.hypot(x - CAL.x, z - CAL.z);
    const highland = 10 + fbm(x, z, 60, SEED) * 6 + ridge(x, z, 90, SEED + 4) * 8;
    const rim = Math.exp(-((d - CAL.r) ** 2) / (2 * 9 ** 2)) * 16;          // the caldera wall
    const bowl = (1 - smooth(CAL.r - 12, CAL.r, d)) * (highland - 8);        // inside, the floor sinks
    const channel = (1 - smooth(3, 10, pathDist(LAVA, x, z))) * 4;
    return highland + rim - bowl - channel;
});
const S = new Dresser(L, SEED);
// Cindrel on the bowl floor; two gates cut through the rim to the south and east. Its streets run to the gates (and a
// lane west); the forges crowd the plaza's lava-fed pool, the fire they all work from; the Queen's hall heads the
// plaza on the north, over the vents; houses line the streets.
const C = town(L, S, {
    id: 'Cindrel', x: CAL.x, z: CAL.z, r: 26, plazaR: 10, plaza: 'cobble', height: 6, region: 'emberwall', seed: SEED,
    turn: { forge: Math.PI / 2, halcyra: Math.PI / 2, skyreach: 0 }, lanes: [Math.PI], head: -Math.PI / 2, water: { x: CAL.x, z: CAL.z }, street: 'cobble',
    buildings: ['forge_hall', 'cindrel_house', 'cindrel_forge', 'cindrel_house', 'cindrel_house', 'cindrel_forge', 'cindrel_house', 'cindrel_house'],
});
for (const [gx, gz, face] of [[CAL.x, CAL.z + CAL.r, 0], [CAL.x + CAL.r, CAL.z, Math.PI / 2]]) {
    L.flatten(gx, gz, 11, 6.2, 0.7);
    S.add(`Cindrel_Gate_${face ? 'East' : 'South'}`, 'gatehouse', gx, gz, face, { width: 5, height: 8, style: 'basalt', seed: 3 }, 9);
}
// Chimneys and braziers through the city; a lava-fed forge pool in the plaza.
// Each forge and the first houses send up a stack behind them: the city's skyline is its smoke.
C.spots.filter(p => p.role !== 'hall').slice(0, 5).forEach((p, i) => S.add(`Cindrel_Chimney_${i + 1}`, 'chimney', p.x - Math.sin(p.face) * 4.2, p.z - Math.cos(p.face) * 4.2, 0, { height: 6 + i, seed: i }, 1.5));
S.add('Cindrel_ForgePool', 'water', CAL.x, CAL.z, 0, { kind: 'lava', width: 5, depth: 5, round: true, level: 6.15 });
for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; S.add(`Cindrel_Brazier_${i + 1}`, 'brazier', CAL.x + Math.cos(a) * 6, CAL.z + Math.sin(a) * 6, 0, { seed: i }, 1); }
// The Forge-Queen at her hall; workers in the plaza; guards at the gates.
const hall = C.spots[0];
S.add('Vorn', 'npc', hall.x + Math.sin(hall.face) * 8, hall.z + Math.cos(hall.face) * 8, hall.face + Math.PI, { name: 'Forge-Queen Talia Vorn', look: 'vorn', role: 'idle' });
people(S, { id: 'Cindrel', x: CAL.x, z: CAL.z, folk: 'ember_folk', guard: 'ember_guard', n: 6, r: 8, guards: [[CAL.x - 3, CAL.z + CAL.r - 5, 0], [CAL.x + 3, CAL.z + CAL.r - 5, 0], [CAL.x + CAL.r - 5, CAL.z - 3, Math.PI / 2]] });
S.add('Start', 'spawn', CAL.x, CAL.z + CAL.r - 9, Math.PI, { name: 'start' }, 2);
// ---- the lower quarter, inside the south gate: timber, because timber is what the poor can afford ----
const LOW = [[3.4, 15.5, Math.PI / 2], [17, 13.8, -Math.PI / 2], [17.2, 21, -Math.PI / 2]];
LOW.forEach(([x, z, r], i) => S.add(`Lower_House_${i + 1}`, 'timber_house', x, z, r, { kind: 'house', cols: 4, depth: 4, rows: 3, seed: 50 + i, owner: 'civilian' }, 4));
[[13.2, 6.4], [6.6, 18.6], [13.4, 17.4]].forEach(([x, z], i) => S.add(`Lower_Cart_${i + 1}`, 'crate', x, z, i, { size: 1, seed: i + 60, owner: 'civilian' }, 1));
// Under it, three old vents. Water troughs for the forges, and slag stones, stand by them.
const VENTS = [[8.4, 9.6], [12, 13.4], [8.2, 17.6]];
VENTS.forEach(([x, z], i) => S.add(`Vent_${i + 1}`, 'magma_vent', x, z, 0, { radius: 1.1, rate: 0.011, seed: i + 1, hidden: true }, 2));
[[12.6, 9.4], [7.6, 13.5], [12.6, 21]].forEach(([x, z], i) => S.add(`Quench_${i + 1}`, 'basin', x, z, 0, { seed: 70 + i, owner: 'civilian' }, 1));
[[11, 7], [6.8, 7.4], [9.8, 11.6], [10, 15.6], [10.6, 19.6], [6.6, 20.6], [12.8, 11.4]].forEach(([x, z], i) => S.add(`Slag_${i + 1}`, 'rock', x, z, i, { radius: 0.42 + (i % 3) * 0.04, seed: 80 + i }, 1));
// What the forge made of itself: Oruun plate, and no one inside.
S.add('Slagheart', 'creature', CAL.x, CAL.z + 6.5, 0, { species: 'golem', count: 1, spread: 0.5, aggressive: true, elite: true, tier: 'always', hidden: true });
// The Kilnstone, in the court of the Queen's hall: the seal the furnace was built round.
S.add('Kilnstone', 'standing_stone', hall.x + 6.5, hall.z + 9, 0, { height: 3.4, cracked: true, chiselled: true, seed: 12 }, 2);
// The great forge itself, on the other side of the court: an Oruun hearth that has run too hot since the stone split.
S.add('Great_Forge', 'forge', hall.x - 6.5, hall.z + 9, 0, { runs: true }, 3);
S.add('Cael', 'npc', CAL.x + 2, CAL.z + CAL.r - 7, Math.PI, { name: 'Cael', look: 'cael', role: 'idle', showWhen: 'lesson3, !act2.cindrel' });
S.add('Bram', 'npc', CAL.x - 2, CAL.z + CAL.r - 6, Math.PI, { name: 'Bram', look: 'bram', role: 'idle', showWhen: 'lesson3, !act2.cindrel' });
S.add('Zone_Low', 'trigger', CAL.x, 24, 0, { width: 12, depth: 9, height: 6 });
S.add('Zone_Hall', 'trigger', hall.x, hall.z + 9, 0, { width: 12, depth: 7, height: 6 });
// Roads: exits to the gates.
const ends = exits('emberwall', L, S, { banner: 'red', surface: 'dirt', style: 'basalt' });
for (const e of ends) L.road([[e.x, e.z], e.to === 'skyreach' ? [CAL.x + CAL.r + 8, CAL.z] : [CAL.x, CAL.z + CAL.r + 8]], 5, 'dirt');
L.road([[CAL.x, CAL.z + CAL.r + 8], [CAL.x, CAL.z + 12]], 5, 'cobble');
L.road([[CAL.x + CAL.r + 8, CAL.z], [CAL.x + 12, CAL.z]], 5, 'cobble');
// The lava channel, crossed by a basalt bridge where the south road runs.
for (let k = 0; k < LAVA.length - 1; k++) {
    const [ax, az] = LAVA[k], [bx, bz] = LAVA[k + 1];
    S.add(`Lava_Channel_${k + 1}`, 'water', (ax + bx) / 2, (az + bz) / 2, Math.atan2(bx - ax, bz - az), { kind: 'lava', width: 10, depth: Math.hypot(bx - ax, bz - az) + 6, level: Math.min(L.at(ax, az), L.at(bx, bz), L.at((ax + bx) / 2, (az + bz) / 2)) + 0.7 });     // just over its own bed
}
// The Anvil Vaults: the mine mouth in the northern highlands, broken vents pouring cindermites.
const MINE = { x: -60, z: -80 };
L.flatten(MINE.x, MINE.z, 12, null, 0.7);
S.add('Vaults_Gate', 'gatehouse', MINE.x, MINE.z - 4, 0, { width: 4, height: 6, style: 'basalt', seed: 7 }, 8);
S.add('Vaults_Statue', 'statue', MINE.x + 7, MINE.z + 2, 0, { height: 5, style: 'basalt', seed: 2 }, 2);
S.add('Vaults_Vent_1', 'creature', MINE.x - 4, MINE.z + 6, 0, { species: 'cindermite', count: 4, spread: 1, aggressive: true, vent: true });
S.add('Vaults_Vent_2', 'creature', MINE.x + 10, MINE.z + 10, 0, { species: 'cindermite', count: 3, spread: 1, aggressive: true, vent: true });
L.road([[MINE.x, MINE.z + 8], [CAL.x - CAL.r * 0.7, CAL.z - CAL.r * 0.7]], 4, 'ash');
// Hot springs on the eastern highland, where the mudlings wallow.
S.add('Hot_Spring', 'water', 80, 60, 0, { kind: 'water', width: 18, depth: 14, round: true, level: L.at(80, 60) + 0.2 });
L.flatten(80, 60, 14, L.at(80, 60) - 0.5, 0.6);
S.add('Spring_Mudlings', 'creature', 72, 52, 0, { species: 'mudling', count: 2, spread: 3, aggressive: true });
S.add('Highland_Shellbacks', 'creature', 70, -70, 0, { species: 'shellback', count: 2, spread: 6, aggressive: false });
// Growth and stone: ash and basalt everywhere outside the city.
const outside = (x, z) => Math.hypot(x - CAL.x, z - CAL.z) > CAL.r + 8 && !L.busy(x, z, 2);
grow(S, 'Ash', 'ash', { x0: -115, z0: -115, x1: 115, z1: 115 }, { trees: 45, plants: 60, boulders: 45, ok: outside });
L.paint((x, z, h, s, cur) => {
    if (cur !== 0) return null;
    const d = Math.hypot(x - CAL.x, z - CAL.z);
    if (pathDist(LAVA, x, z) < 9) return 'basalt';
    if (d < CAL.r - 10) return 'ash';
    if (s > 0.5) return 'basalt';
    return fbm(x, z, 25, 9) > 0.1 ? 'rock' : 'ash';
});
// ---- Act III: the furnace under the lower quarter ------------------------------------------------------------------
const vent = (i, name) => ({ signal: { obj: `Vent_${i}`, name } });
const forge = v => ({ signal: { obj: 'Great_Forge', name: v } });
const sealed = n => ({ many: { prefix: 'Vent_', signal: 'sealed', min: n } });
const lost = n => ({ many: { prefix: 'Lower_House', signal: 'burned', min: n } });
const script = {
    id: 'Cindrel', speaker: 'Cael', face: 'Cael', when: 'lesson3', flags: {}, voices: ['Guard'],
    reactions: [
        { on: 'combo', match: { kind: 'steam' }, count: 'veils', throttle: 25, lines: [['@Cael That’s it. Water on heat. They lose you in it.']] },
        { on: 'creature', match: { species: 'golem', to: 'set' }, count: 'set', throttle: 10, lines: [['@Cael It’s set! Now, stone!'], ['@Vorn The joints! Break the joints!']] },
    ],
    steps: [
        { id: 'arrive', do: [{ setFlag: { name: 'journey', value: '' } }],
          ends: [{ when: { flag: { name: 'act2.cindrel' } }, next: 'after' }, { when: { time: 0 }, next: 'road' }] },
        { id: 'road', objective: 'Enter Cindrel by the south gate', mark: 'Lower_House_2', until: { signal: { obj: 'Zone_Low', name: 'inside' } } },
        { id: 'city', do: [{ checkpoint: true }, { ash: 0.3 }, { sound: { name: 'alarm', k: 0.8, obj: 'Vent_1' } }, { npc: { id: 'Cael', role: 'follow' } }, { npc: { id: 'Bram', role: 'follow' } },
              { cam: [{ from: [10, 15, 40], to: [10, 11, 30], look: [10, 4, 8], lookTo: [10, 6, -10], secs: 6 }, { from: [15, 3, -14], to: [13, 2.2, -14.5], look: 'Vorn', secs: 3.5 }] }],
          say: ['@Bram It’s a city in a cauldron.', '@Cael Cindrel. Every blade in the Empire starts here.', '@Vorn You at the gate! If you’ve come to buy, come back when the ground’s stopped moving.'],
          until: { talking: false } },
        { id: 'queen', objective: 'Speak with the Forge-Queen at her hall', mark: 'Vorn', until: { signal: { obj: 'Zone_Hall', name: 'inside' } } },
        { id: 'vorn', do: [{ checkpoint: true }],
          say: ['@Vorn Talia Vorn. I run this fire.', '@Vorn My grandmothers built the great forge over a stone they couldn’t move. On Lantern Night the stone split, and the forge has been climbing ever since. I can’t bank it. Nobody can.',
                '@Bram Lantern Night? That’s when ours went.', '@Cael They lean on each other. One lets go, and the rest take the weight. May we see the stone?', '@Vorn You’re the Conduit. The Stonebound wrote. So did Saltmere. Their letters don’t agree.'],
          choices: [
              { label: 'I hold fire now. Let me hold yours.', flag: { name: 'cindrel.offer', value: 'offer' }, say: ['@Vorn Everyone who’s said that to me is a name on that wall.'] },
              { label: 'What did Saltmere say?', flag: { name: 'cindrel.offer', value: 'asked' }, say: ['@Vorn That you came for the wall and stayed for the people. We’ll see.'] },
              { label: 'I’ve burned a village. I know what it costs.', flag: { name: 'cindrel.offer', value: 'honest' }, say: ['@Vorn …That’s the first thing anyone’s said to me this week that I believe.'] },
          ] },
        // The setpiece: three vents under the timber quarter. Water makes a crust; stone on the crust shuts it.
        { id: 'burst', do: [{ sound: { name: 'boom', k: 1, obj: 'Vent_2' } }, { shake: 1 }, { reveal: ['Vent_1', 'Vent_2', 'Vent_3'] }, { ash: 0.7 }, { horizon: { k: 0.8, secs: 4 } },
              { cam: [{ from: [10, 7, -6], to: [10, 5.5, -2], look: [10, 1, 12], secs: 4.5 }] }],
          say: ['@Guard It’s under the lower quarter! It’s come up under the houses!', '@Vorn That’s timber down there. That’s four hundred people.'],
          until: { talking: false } },
        { id: 'vents', do: [{ checkpoint: true }, ...[1, 2, 3].map(i => ({ do: { obj: `Vent_${i}`, action: 'erupt' } })), { learn: ['steam'] }, { protect: 15 },
              { npc: { id: 'Bram', role: 'brigade' } }, { npc: { id: 'Cael', role: 'cast', target: { x: 10, z: 14 } } }],
          say: ['@Cael Water first. It’ll crust. Then put a stone on the crust before it breaks through.', '@Vorn Troughs by the road! Use them!'],
          objective: 'Seal the three vents: water to crust them, then stone', mark: 'Vent_2',
          waiting: [
              { when: { any: [vent(1, 'cooled'), vent(2, 'cooled'), vent(3, 'cooled')] }, say: ['@Cael It’s gone dark! Stone, quickly! Drop one on it, or raise the ground.'] },
              { when: sealed(1), say: ['@Bram One! It worked! It actually worked!'] },
              { when: sealed(2), say: ['@Vorn Guard! Get those roofs wet! If they can stand in it, so can you!'] },
              { when: { many: { prefix: 'Lower_House', signal: 'burning', min: 1 } }, say: ['@Bram A roof’s caught! There’s people in there!'] },
              { when: { time: 75 }, say: ['@Vorn The pressure’s climbing. Shut the worst one first.'] },
          ],
          ends: [{ when: sealed(3), next: 'heart' },
                 { when: { time: 200 }, do: [1, 2, 3].map(i => ({ do: { obj: `Vent_${i}`, action: 'seal' } })), say: ['@Vorn Guard, with me! Drop the gate-stones on it! DROP THEM!'], next: 'heart' }] },
        // The heat, stopped below, goes up the only other way out: the forge itself.
        { id: 'heart', do: [{ checkpoint: true }, { protect: 0 }, { reveal: ['Slagheart'] }, { learn: ['slam'] }, { sound: { name: 'rise', k: 1, obj: 'Slagheart' } }, { shake: 0.9 }, { npc: { id: 'Cael', role: 'follow' } },
              { cam: [{ from: [10, 4, 7], to: [10, 2.6, 3.4], look: [10, 2, -4], secs: 3.4 }] }],
          say: ['@Vorn The forge pool. Something’s standing up in the forge pool.', '@Cael Oruun plate, and no one inside it. Drown the joints and they set. Then hit it with everything the ground will give you.',
                '@Cael And if you’re in the air, bring the ground down with you. You’re strong enough for that now.'],
          objective: 'Break the Slagheart: water sets its joints, stone shatters them', mark: 'Slagheart', fight: ['Slagheart'],
          waiting: [{ when: { time: 22 }, say: ['@Cael When its arms go up, get out of the ring. Or get off the ground.'] },
                    { when: { time: 70 }, say: ['@Vorn Come down on it from above! Jump, and bring the ground with you!'] }],
          until: { signal: { obj: 'Slagheart', name: 'gone' } } },
        // The cause, not the symptom: the forge that made it. Lesson III turned round: a fire that wants to run, held back.
        { id: 'bank', do: [{ checkpoint: true }, { douseAll: { by: 'cael' } }, { npc: { id: 'Cael', role: 'walk', target: { x: hall.x - 3, z: hall.z + 12 } } }, { npc: { id: 'Bram', role: 'follow' } },
              { cam: [{ from: [hall.x - 2, 3.4, hall.z + 17], to: [hall.x - 5, 2.4, hall.z + 14.5], look: 'Great_Forge', secs: 3.2 }] }],
          say: ['@Vorn That’s one. While the forge climbs, it’ll keep making them.', '{cindrel.offer|offer=@Vorn You asked to hold my fire. Nobody’s name has to go on the wall today.|*=@Vorn I said nobody could bank it. I’d like to be wrong.}',
                '@Cael The one on the pass had gone cold, and you kept it warm. This one wants to run. Same hands. Take the heat off it, and keep it where it’s useful.',
                '{lesson3.forge|cracked=@Cael You know what too much feels like now. Don’t let it get there.|*=@Cael You left no mark on the last one. Leave none on this.}'],
          objective: 'Bank the great forge: hold Fire on its heart to draw the heat off, and keep it in the gold band', mark: 'Great_Forge',
          waiting: [{ when: forge('cracked'), say: ['@Vorn It’s got away from you! Again. Take hold of it again!'] },
                    { when: { time: 30 }, say: ['@Cael Draw, let go, draw. It breathes. Breathe with it.'] },
                    { when: { time: 75 }, say: ['@Vorn A little hand on it, often. That’s all my grandmothers ever did.'] }],
          ends: [{ when: { all: [forge('lit'), { not: forge('cracked') }] }, do: [{ setFlag: { name: 'cindrel.forge', value: 'banked' } }, { ledger: { tally: 'care', add: 1 } }, { grant: { el: 'fire', track: 'control', amount: 0.15 } }] },
                 { when: forge('lit'), do: [{ setFlag: { name: 'cindrel.forge', value: 'scarred' } }, { grant: { el: 'fire', track: 'control', amount: 0.1 } }] },
                 { when: { time: 150 }, do: [{ setFlag: { name: 'cindrel.forge', value: 'smothered' } }], say: ['@Vorn Enough! Shut the flues. All of them. Bury it if you have to!'] }] },
        { id: 'quiet', do: [{ horizon: { k: 0, secs: 10 } }, { ash: 0.2 }, { sound: { name: 'resonance', k: 0.6 } }, { learn: ['lava'] }, { npc: { id: 'Cael', role: 'follow' } }],
          say: ['@Bram Is it… is that it? Is it just a forge now?', '{cindrel.forge|smothered=@Vorn It’s a hole full of slag. But it’s a quiet one.|*=@Vorn It’s just a forge now.}',
                '@Vorn You’ve the hands, so have the rest of it. Hold a stone still, keep the fire on it past the glow, and it runs. That’s a forge with no walls. Never do it where you want anything to grow.'],
          objective: 'Look at the Kilnstone, by the Queen’s hall', mark: 'Kilnstone', until: { signal: { obj: 'Kilnstone', name: 'touched' } } },
        { id: 'stone', do: [{ checkpoint: true }, { cam: [{ from: [19.5, 2, -13], to: [18, 1, -14.6], look: 'Kilnstone', lookTo: 'Kilnstone', secs: 4 }] }],
          say: ['@Cael There. Same chisel. Same wedge, cut clean out of the base.', '@Cael Veyra’s he only loosened. But earth from the Watchstone, water from the wall, and now fire. One of each. He isn’t breaking them. He’s collecting them.',
                '@Vorn The night it split, every emberwing off the vents went west. The whole roost, screaming.', '{veyra.after|hunt=@Bram West. That’s us. And you went after them with me. We thought they were hunting.|*=@Bram West. That’s us. They came to us.}', '@Cael They felt it before we did. They were trying to get away from it.',
                '@Vorn You said “he”.', '@Cael Whoever has hands that patient.', '@Vorn A scholar came in spring. Grey coat, quiet voice. He asked leave to study my grandmothers’ stone. I gave it to him. I gave him lunch.', '@Vorn He asked me if the fire ever gets away from me. I took it for manners.', '{camp.answer|0=|*=@Bram …Oh.}'],
          choices: [
              { label: 'What did he say?', flag: { name: 'cindrel.clue', value: 'said' }, say: ['@Vorn That power like mine ought to have a lid on it. I thought he meant the forge.', '@Cael A lid. He used that word?', '@Vorn He did. It bothered you. Why does it bother you?'] },
              { label: 'You couldn’t have known.', flag: { name: 'cindrel.clue', value: 'kind' }, say: ['@Vorn That’s generous. The wall still has room on it.'] },
              { label: 'Cael. You’ve gone quiet.', flag: { name: 'cindrel.clue', value: 'cael' }, say: ['@Cael …I had a teacher who cut his own chisels. It’s nothing. It’s a common enough habit.'] },
          ] },
        // What Cindrel makes of you: its houses, and everything you did getting here.
        { id: 'verdict', ends: [
            { when: { all: [{ not: lost(2) }, { standing: { region: 'emberwall', atLeast: 2 } }] },
              do: [{ setFlag: { name: 'ally.emberwall', value: 'pledged' } }, { ledger: { tally: 'care', add: 2 } }],
              say: ['@Vorn The lower quarter’s standing. {cindrel.forge|banked=I have stood on this rock for thirty years and never seen that forge told no.|scarred=And there’s a crack in the hearth I’ll show my granddaughters. I’ll tell them who put it there, and what it saved.|*=I’ll build another forge. I couldn’t build another quarter.}', '@Vorn Hear it, all of you. When this one calls, the Ember Guard comes. That’s my word, and my word is iron.'] },
            { when: { time: 0 }, do: [{ setFlag: { name: 'ally.emberwall', value: 'sealed' } }],
              say: ['@Vorn The forge is quiet. The lower quarter’s ash. I can’t thank you and bury them in the same breath.', '@Vorn The Switchback’s open to you, going up. Behind you I’m shutting the pass. Don’t knock.'] } ] },
        { id: 'leave', do: [{ setFlag: { name: 'act2.cindrel', value: 'done' } }, { setFlag: { name: 'clue.kilnstone', value: true } }, { setFlag: { name: 'journey', value: 'skyreach' } }, { checkpoint: true }],
          say: ['@Cael Earth. Water. Fire. There’s only one kind left.', '@Bram Which kind?', '@Cael Up.', '@Vorn Vaelmont. Take the east gate and the Switchback. The monks don’t like fire, so mind your manners.'],
          until: { talking: false }, then: { do: [{ hint: 'East, by the Switchback, to the Skyreach Heights. The compass shows the way.' }] } },
        { id: 'after', until: { time: 0 } },
    ],
    card: null,
};
const cindrelDone = { flag: { name: 'act2.cindrel' } };
script.talk = {
    Vorn: [{ when: { flag: { name: 'ally.emberwall', is: 'pledged' } }, say: [['The Guard’s packed. Say where.'], ['Iron remembers what shape you gave it. So do I.']] },
           { when: { flag: { name: 'ally.emberwall', is: 'sealed' } }, say: [['We’re done, you and I.']] },
           { say: [['Talk less. The ground’s listening.']] }],
    Cael: [{ when: cindrelDone, say: [['He’s collecting them. What does anyone build out of locks?']] }, { say: [['Water, then stone. The order matters.']] }],
    Bram: [{ when: cindrelDone, say: [['Dad would lose his mind in this place. Good way. Mostly.']] }, { say: [['I’ve carried more buckets since I met you than in my whole life before.']] }],
};
const out = { ...scene('emberwall', 'Emberwall Marches · Cindrel', L, S, { region: 'emberwall', mood: 'ember', far: 160 }), script };
fs.writeFileSync('scenes/emberwall.json', JSON.stringify(out, null, 1) + '\n');
console.log('emberwall:', S.objects.length, 'objects');
