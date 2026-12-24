// ============================================================
// Builds scenes/halcyra.json: Halcyra, the imperial capital (world bible).
// A white city round the Mirror Lake; the palace on its island, joined to
// the shore by four marble bridges; villas on the shore; the Lantern Office,
// where the High Lantern keeps his records. Lantern Sentinels stand at the
// bridgeheads. Every kingdom's road ends here.
//   node scripts/scenes/halcyra.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, smooth, exits, grow, people, scene, span, town, edgePoint, LINKS } from './lib/region.mjs';

const SEED = 77;
const L = new Land(240, 2, SEED);
const ISLE = 20, SHORE = 60, TOP = 8, LEVEL = 6.5;         // island radius, shore radius, ground height, lake level (a quay's height below: climbable from the water)
L.shape((x, z) => {
    const d = Math.hypot(x, z);
    const land = TOP + fbm(x, z, 60, SEED) * 2.5 * smooth(SHORE + 8, SHORE + 40, d);
    const isle = 1 - smooth(ISLE, ISLE + 6, d), shore = smooth(SHORE - 6, SHORE + 2, d);
    return land * Math.max(isle, shore);                     // the lake bed at 0 between
});
const S = new Dresser(L, SEED);
S.add('Mirror_Lake', 'water', 0, 0, 0, { kind: 'water', width: SHORE * 2 + 4, depth: SHORE * 2 + 4, round: true, level: LEVEL, colour: 0x5a90b0 });
// The island: the palace facing south, fountains, banners, Ilvane before it.
L.flatten(0, 0, ISLE, TOP, 0.9); L.paintCircle(0, 0, ISLE, 'cobble');
S.add('Imperial_Palace', 'prefab', 0, -3, 0, { prefab: 'imperial_palace', style: 'prefab', seed: 1, owner: 'empire' }, 12);
for (const [x, z] of [[-8, 11], [8, 11]]) S.add(`Palace_Fountain_${x < 0 ? 'W' : 'E'}`, 'fountain', x, z, 0, { radius: 2, style: 'marble', seed: 3 }, 2);
S.add('Ilvane', 'npc', 0, 9, 0, { name: 'Empress Ilvane IV', look: 'ilvane', role: 'idle' });
for (const [x, z, f] of [[-3, 6, 0], [3, 6, 0], [-11, -12, Math.PI], [11, -12, Math.PI]]) S.add(`Palace_Guard_${S.objects.length}`, 'npc', x, z, f, { name: 'Imperial Guard', look: 'imperial_guard', role: 'idle' });
// Four marble bridges from the island to the shore, lamps along each.
const DIRS = [['South', 0, 1], ['North', 0, -1], ['East', 1, 0], ['West', -1, 0]];
for (const [name, dx, dz] of DIRS) {
    L.flatten(dx * (SHORE + 4), dz * (SHORE + 4), 7, TOP, 0.8);
    for (const t of [-1, 1]) {
        const side = [dz * 3, -dx * 3];
        S.add(`Bridge_${name}_Lamp_${t > 0 ? 'Shore' : 'Isle'}`, 'lamp', dx * (t > 0 ? SHORE + 3 : ISLE - 2) + side[0], dz * (t > 0 ? SHORE + 3 : ISLE - 2) + side[1], 0, { height: 3.6 }, 1);
    }
    // A Lantern Sentinel at each bridgehead: it binds only those who start trouble.
    S.add(`Bridge_${name}_Sentinel`, 'creature', dx * (SHORE + 6) - dz * 4, dz * (SHORE + 6) + dx * 4, 0, { species: 'sentinel', count: 1, spread: 1, aggressive: false });
}
// The shore city, in quarters, each where its reason puts it:
//   the villa quarter   the west and north-west shore, on the Verdant road: old families, marble, tile
//   the Lantern Office  the north-east, between the two northern roads: it watches who comes down from the Marches
//   the market          on the south road, where Saltmere's traders (and anyone arriving) come in
//   the Eastern District on the Glass road: caravan hands, plaster and timber, the city's poor; the only quarter
//                        that burns. Act III's "some other Wielder tore up the eastern district" happens here.
const villas = [];
for (const a of [Math.PI * 0.62, Math.PI * 0.86, Math.PI * 1.14, Math.PI * 1.38, Math.PI * 1.62]) villas.push({ x: Math.cos(a) * (SHORE + 17), z: Math.sin(a) * (SHORE + 17), a });
const OFFICE = { x: Math.cos(-Math.PI / 4) * (SHORE + 18), z: Math.sin(-Math.PI / 4) * (SHORE + 18) };
villas.forEach((v, i) => {
    L.flatten(v.x, v.z, 8, TOP, 0.75); L.paintCircle(v.x, v.z, 6, 'cobble');
    S.add(`Halcyra_Villa_${i + 1}`, 'prefab', v.x, v.z, Math.atan2(-v.x, -v.z), { prefab: 'halcyra_villa', style: 'prefab', seed: i + 4 }, 7);
    S.add(`Halcyra_Villa_${i + 1}_Lamp`, 'lamp', v.x * 0.86, v.z * 0.86, 0, { height: 3.2 }, 1);
});
L.flatten(OFFICE.x, OFFICE.z, 13, TOP, 0.8); L.paintCircle(OFFICE.x, OFFICE.z, 11, 'cobble');
const of = Math.atan2(-OFFICE.x, -OFFICE.z), ox = Math.sin(of), oz = Math.cos(of), px = oz, pz = -ox;
S.add('Lantern_Office', 'prefab', OFFICE.x, OFFICE.z, of, { prefab: 'halcyra_villa', style: 'basalt', seed: 9, owner: 'empire', landmark: true }, 8);
for (const t of [-1, 1]) {
    S.add(`Lantern_Office_Tower_${t > 0 ? 'R' : 'L'}`, 'tower', OFFICE.x + px * 6.5 * t, OFFICE.z + pz * 6.5 * t, 0, { height: 12, radius: 1.6, style: 'basalt', top: 'lantern', seed: 5 }, 2);
    S.add(`Lantern_Office_Banner_${t > 0 ? 'R' : 'L'}`, 'banner', OFFICE.x + ox * 6 + px * 3 * t, OFFICE.z + oz * 6 + pz * 3 * t, 0, { height: 6, colour: 'gold' }, 1);
}
S.add('Corvane', 'npc', OFFICE.x + ox * 7, OFFICE.z + oz * 7, of, { name: 'High Lantern Corvane', look: 'corvane', role: 'idle' });
S.add('Office_Sentinel', 'creature', OFFICE.x + ox * 9 + px * 5, OFFICE.z + oz * 9 + pz * 5, 0, { species: 'sentinel', count: 1, spread: 1, aggressive: false });
// The lakeside promenade: folk walk the shore, fountains at the quarters.
for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; S.add(`Promenade_Fountain_${q + 1}`, 'fountain', Math.cos(a) * (SHORE + 6), Math.sin(a) * (SHORE + 6), 0, { radius: 2.4, style: 'marble', seed: q }, 2); }
for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4, route = [0, 0.25, 0.5, 0.25].map(k => { const b = a + k; return `${(Math.cos(b) * (SHORE + 6)).toFixed(1)},${(Math.sin(b) * (SHORE + 6)).toFixed(1)}`; }).join('; ');
    S.add(`Halcyra_Folk_${i + 1}`, 'npc', Math.cos(a) * (SHORE + 6), Math.sin(a) * (SHORE + 6), a, { name: '', look: 'halcyra_folk', role: 'patrol', route });
}
people(S, { id: 'Isle', x: 0, z: 12, folk: 'halcyra_folk', guard: 'imperial_guard', n: 3, r: 5, guards: [] });
S.add('Start', 'spawn', 0, SHORE + 12, Math.PI, { name: 'start' }, 2);
// The market on the south road, the Eastern District on the east (scripts/scenes/lib/region.mjs town: streets, doors to them).
// Both between the shore road and the walls (WALL).
const WALL = 100, MARKET = { x: 0, z: SHORE + 23 }, EAST = { x: SHORE + 23, z: 0 }, inside = (x, z) => Math.hypot(x, z) > SHORE + 9 && Math.hypot(x, z) < WALL - 4;
const M = town(L, S, { id: 'Halcyra_Market', x: MARKET.x, z: MARKET.z, r: 17, plazaR: 7, height: TOP, keep: 5, seed: 3, ok: inside, lanes: [Math.PI / 2, -Math.PI / 2, 0, Math.PI], street: 'cobble',
    buildings: ['house', { type: 'prefab', prefab: 'house', style: 'plaster' }, 'house', { type: 'prefab', prefab: 'house', style: 'plaster' }] });
for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; S.add(`Halcyra_Market_Stall_${i + 1}`, 'stall', MARKET.x + Math.cos(a) * 4.5, MARKET.z + Math.sin(a) * 4.5, -a + Math.PI / 2, { width: 2.4, awning: ['red', 'ochre', 'blue'][i % 3], seed: i + 20 }, 2); }
const E = town(L, S, { id: 'East_District', x: EAST.x, z: EAST.z, r: 18, plazaR: 5, plaza: 'dirt', height: TOP, keep: 5, seed: 5, ok: inside, lanes: [0, Math.PI, Math.PI / 2, -Math.PI / 2],
    buildings: [{ type: 'prefab', prefab: 'house', style: 'plaster' }, 'cottage', { type: 'prefab', prefab: 'house', style: 'timber' }, 'cottage', { type: 'prefab', prefab: 'house', style: 'plaster' }, 'cottage', 'shed', 'cottage', { type: 'prefab', prefab: 'house', style: 'timber' }] });
S.add('East_District_Well', 'basin', EAST.x, EAST.z, 0, { seed: 9, owner: 'civilian' }, 2);
people(S, { id: 'East_District', x: EAST.x, z: EAST.z, folk: 'halcyra_folk', guard: 'imperial_guard', n: 4, r: 4, guards: [] });
// The walls: whitestone round the city, a gatehouse where each kingdom's road comes in.
// ---- Act V: Isolde Marr of the Lantern Office, the posters, and the night the East District burned ----
S.add('Isolde', 'npc', 38, -72, Math.PI, { name: 'Isolde Marr', look: 'isolde', role: 'idle', showWhen: 'act3, !act3.halcyra' });
S.add('Isolde_Gate', 'npc', EAST.x + 14, EAST.z + 1.5, Math.PI / 2, { name: 'Isolde Marr', look: 'isolde', role: 'idle', showWhen: 'act4, !ended' });
S.add('Isolde_Free', 'npc', 3.5, 13, 0, { name: 'High Lantern Marr', look: 'isolde', role: 'idle', showWhen: 'ended' });
S.add('Zone_Isolde', 'trigger', 38, -72, 0, { width: 14, depth: 12, height: 8 });
S.add('Zone_Office', 'trigger', OFFICE.x + ox * 11, OFFICE.z + oz * 11, of, { width: 14, depth: 9, height: 8 });
S.add('Zone_East', 'trigger', EAST.x, EAST.z, 0, { width: 24, depth: 24, height: 8 });
S.add('Zone_Return', 'trigger', EAST.x + 13, EAST.z, 0, { width: 14, depth: 12, height: 8 });
S.add('Zone_Palace', 'trigger', 0, 10, 0, { width: 14, depth: 8, height: 8 });
[[EAST.x - 5, EAST.z + 4], [EAST.x + 5, EAST.z - 4], [EAST.x + 1, EAST.z + 6]].forEach(([x, z], i) => { S.add(`East_Trough_${i + 1}`, 'basin', x, z, 0, { seed: 30 + i, owner: 'civilian' }, 1); S.add(`East_Hay_${i + 1}`, 'hay', x + 3.4, z + 1.2, i, { seed: 30 + i, owner: 'civilian' }, 1); });
const gates = [];
for (const [side, along] of LINKS.halcyra) {
    const e = edgePoint(side, along, 16), heads = [[0, SHORE + 4], [0, -SHORE - 4], [SHORE + 4, 0], [-SHORE - 4, 0]];
    const h = heads.reduce((b, p) => Math.hypot(p[0] - e.x, p[1] - e.z) < Math.hypot(b[0] - e.x, b[1] - e.z) ? p : b);
    let best = null;
    for (let t = 0; t <= 1; t += 0.002) { const x = e.x + (h[0] - e.x) * t, z = e.z + (h[1] - e.z) * t; if (!best || Math.abs(Math.hypot(x, z) - WALL) < best.d) best = { x, z, d: Math.abs(Math.hypot(x, z) - WALL), f: Math.atan2(e.x - h[0], e.z - h[1]) }; }
    gates.push(best);
    L.flatten(best.x, best.z, 7, null, 0.7);
    S.add(`City_Gate_${side}${along ? (along < 0 ? 'a' : 'b') : ''}`, 'gatehouse', best.x, best.z, best.f, { width: 6, height: 9, style: 'whitestone', seed: 11 }, 6);
}
for (let i = 0, n = 52; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2, x = Math.cos(a) * WALL, z = Math.sin(a) * WALL;
    if (gates.some(g => Math.hypot(g.x - x, g.z - z) < 9) || Math.abs(x) > 116 || Math.abs(z) > 116) continue;
    S.add(`City_Wall_${String(i + 1).padStart(2, '0')}`, 'town_wall', x, z, -a - Math.PI / 2, { length: WALL * Math.PI * 2 / n + 0.4, height: 6, style: 'whitestone', seed: i }, 3);
}
// Roads: each exit to its nearest bridgehead.
const ends = exits('halcyra', L, S, { banner: 'gold', surface: 'cobble', style: 'marble' });
const heads = DIRS.map(([, dx, dz]) => [dx * (SHORE + 4), dz * (SHORE + 4)]);
for (const e of ends) {
    const h = heads.reduce((b, p) => Math.hypot(p[0] - e.x, p[1] - e.z) < Math.hypot(b[0] - e.x, b[1] - e.z) ? p : b);
    L.road([[e.x, e.z], h], 5, 'cobble');
}
// The shore ring road.
const ring = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * (SHORE + 6), Math.sin(a) * (SHORE + 6)]; });
L.road(ring, 4, 'cobble');
// The bridges last, so each end sits on the ground the roads left: island rim to the shore.
for (const [name, dx, dz] of DIRS) span(L, S, `Bridge_${name}`, [dx * (ISLE - 1), dz * (ISLE - 1)], [dx * (SHORE + 2), dz * (SHORE + 2)], { width: 5, rise: 1.6, style: 'marble', seed: name.length });
// Growth: cypress and gardens round the lake, the open country beyond.
grow(S, 'Garden', 'lake', { x0: -115, z0: -115, x1: 115, z1: 115 }, { trees: 50, plants: 70, boulders: 8, ok: (x, z, h, s) => Math.hypot(x, z) > SHORE + 2 && Math.hypot(x, z) < WALL - 3 && s < 0.6 && !L.busy(x, z, 2) && !villas.some(v => Math.hypot(v.x - x, v.z - z) < 8) && Math.hypot(OFFICE.x - x, OFFICE.z - z) > 13 });
grow(S, 'Isle', 'lake', { x: 0, z: 0, r: ISLE - 1 }, { trees: 6, plants: 10, boulders: 0, ok: (x, z) => Math.abs(x) > 12 || z > 14 });
L.paint((x, z, h, s, cur) => {
    if (cur !== 0) return null;
    const d = Math.hypot(x, z);
    if (d > ISLE && d < SHORE + 1) return h < LEVEL + 0.5 ? 'sand' : 'grass';
    return fbm(x, z, 25, 3) > 0.45 ? 'moss' : null;
});
const burning = max => ({ many: { prefix: 'East_', signal: 'burning', max } });
const flag = (name, is) => ({ flag: { name, ...(is ? { is } : {}) } });
const script = {
    id: 'Halcyra', speaker: 'Isolde', face: 'Isolde', when: 'act3', flags: {},
    reactions: [{ on: 'combo', match: { kind: 'wave' }, count: 'waves', throttle: 20, lines: [['@Isolde Again! Bring the whole lake if you have to!']] }],
    steps: [
        { id: 'arrive', ends: [
            { when: flag('ended'), next: 'free' },
            { when: flag('act4'), next: 'return' },
            { when: flag('act3.halcyra'), next: 'gone' },
            { when: { time: 0 }, next: 'gates' } ] },
        // ---- first time: the likeness on every corner ----
        { id: 'gates', do: [{ setFlag: { name: 'journey', value: '' } }, { mood: { name: 'dusk', secs: 0 } }, { cam: [{ from: [70, 26, -100], to: [52, 22, -88], look: [0, 14, 0], secs: 7 }] }],
          say: ['@you Halcyra. That’s my face. That’s my face on the gate.'],
          objective: 'Find Isolde Marr, inside the north gate', mark: 'Isolde', until: { signal: { obj: 'Zone_Isolde', name: 'inside' } } },
        { id: 'isolde', do: [{ checkpoint: true }],
          say: ['@Isolde Don’t stop walking. Look at the lamp. Lovely lamp.', '@Isolde Isolde Marr, Lantern Office, third desk. The Abbess wrote. I’m the one who’s meant to have you arrested.',
                '@Isolde There’s a likeness on every corner, and the order for it came down with the High Lantern’s seal. I file his seals. I’ve never seen him use that one.'],
          choices: [
              { label: 'Why would you help me?', flag: { name: 'halcyra.isolde', value: 'wary' }, say: ['@Isolde Because I read things before I file them. It’s ruined my career.'] },
              { label: 'I’m looking for a man named Cael.', flag: { name: 'halcyra.isolde', value: 'cael' }, say: ['@Isolde Grey hair, sad eyes, walks like he’s late? He was at the records hall two days ago. He asked for the tutors’ rolls, forty years of them, and went out white as paper.'] },
              { label: 'Is the nose really that bad?', flag: { name: 'halcyra.isolde', value: 'joke' }, say: ['@Isolde It’s a very fair nose. Keep it pointed at the lamp.'] },
          ] },
        { id: 'walk', do: [{ npc: { id: 'Isolde', role: 'lead', route: '46,-60; 47,-47' } }], say: ['@Isolde You want to know who’s signing for him? So do I. He’s at the Office now. Come and look him in the face.'],
          objective: 'Go with Isolde to the Lantern Office', mark: 'Corvane', until: { signal: { obj: 'Zone_Office', name: 'inside' } } },
        // The red herring: a cold man, who has been robbed.
        { id: 'corvane', do: [{ checkpoint: true }, { cam: [{ from: [44, 3, -40], to: [45.4, 2.4, -42], look: 'Corvane', secs: 4 }] }],
          say: ['@Corvane So. The Conduit walks in by the front door. Clerk Marr, you’re dismissed.', '@Isolde I’m on my lunch.',
                '@Corvane Five seals broken in one season, and you at every one. If I were you I would be sitting very still.'],
          choices: [
              { label: 'Your silver paid for it. Coins with no face.', flag: { name: 'halcyra.corvane', value: 'accuse' },
                say: ['@Corvane Blanks? From MY mint? …I stopped that run in spring. Two chests never came back.', '@Isolde Who signed for them, High Lantern?', '@Corvane …I did. It says I did.'] },
              { label: 'Someone’s using your seal.', flag: { name: 'halcyra.corvane', value: 'warn' },
                say: ['@Corvane Nobody touches my seal but me and—', '@Corvane …And the tutor. When I was a boy in this building. He taught half the Office its letters.', '@Isolde Which tutor?'] },
          ] },
        { id: 'smoke', do: [{ sound: { name: 'alarm', k: 1 } }, { horizon: { k: 0.6, secs: 4 } }, { ignite: { prefix: 'East_Hay,East_District_04', dry: true } }, { ash: 0.4 },
              { cam: [{ from: [58, 13, -30], to: [62, 11, -24], look: [83, 3, 0], secs: 4 }] }],
          say: ['@Isolde That’s smoke. That’s the East District!', '@Corvane How convenient that you should be standing here.', '@Isolde That’s an alibi, you beautiful idiot. RUN!'],
          until: { talking: false } },
        // The East District burns: water, and a lot of it.
        { id: 'fire', do: [{ checkpoint: true }, { npc: { id: 'Isolde', role: 'follow' } }, { mood: { name: 'embernight', secs: 12 } }, { hint: 'Tidal Wave: draw a stream, put a second finger on the water, and sweep both. It takes a street of fire at once.' }],
          objective: 'Put out the East District', mark: 'East_District_Well',
          waiting: [{ when: { signal: { obj: 'Zone_East', name: 'entered' } }, say: ['@Isolde Oil. Can you smell it? Somebody poured this.'] },
                    { when: { all: [{ signal: { obj: 'Zone_East', name: 'inside' } }, { time: 30 }] }, say: ['@Isolde There are troughs by every wall! Use all of it!'] }],
          ends: [{ when: { all: [burning(0), { time: 8 }, { signal: { obj: 'Zone_East', name: 'inside' } }] }, do: [{ setFlag: { name: 'halcyra.fire', value: 'saved' } }, { ledger: { tally: 'care', add: 3 } }], next: 'blamed' },
                 { when: { time: 130 }, do: [{ douseAll: { by: 'environment' } }, { setFlag: { name: 'halcyra.fire', value: 'lost' } }], next: 'blamed' }] },
        { id: 'blamed', do: [{ checkpoint: true }, { ash: 0.15 }, { horizon: { k: 0, secs: 10 } }, { mood: { name: 'dusk', secs: 16 } }],
          ends: [
            { when: flag('halcyra.fire', 'saved'), say: ['@Isolde They’re going to say you did it. The broadsheet was already printed. I found it in the outbox, dated tomorrow.', '@Isolde But there are forty people in this street who just watched you put it out. I’m going to write down every name.'] },
            { when: { time: 0 }, say: ['@Isolde They’re going to say you did it. The broadsheet was already printed. I found it in the outbox, dated tomorrow.', '@Isolde We were too slow. All right. All right. Then we’re not slow again.'] } ] },
        { id: 'friend',
          say: ['@Isolde I pulled the rolls Cael asked for. The tutors to this Office. One name’s been cut out of every page. With a very sharp chisel.',
                '@Isolde I asked Corvane, through the door. He says they never called him anything but Master.', '@Isolde And Cael signed out a rider’s pass. East gate, for the Glass Expanse. The Heart. The first stone.',
                '@you He went after the man in grey. Alone.', '@Isolde Then don’t you be. Here. My lantern. It opens the east road, and it means you’ve a friend at the third desk.'],
          choices: [
              { label: 'You’ll lose your post for this.', flag: { name: 'ally.isolde', value: 'friend' }, say: ['@Isolde I’ve got a better one. I’m the clerk who was right.'] },
              { label: 'Thank you, Isolde.', flag: { name: 'ally.isolde', value: 'friend' }, say: ['@Isolde Come back and say it again. That’s the condition.'] },
          ] },
        { id: 'leave', do: [{ setFlag: { name: 'act3.halcyra', value: 'done' } }, { setFlag: { name: 'journey', value: 'glass' } }, { checkpoint: true }, { hint: 'Out by the east gate to the Glass Expanse. The compass shows the way.' }], next: 'gone', until: { time: 1 } },
        // Halcyra waits (and isn't told out) until you come back from the desert.
        { id: 'gone', do: [{ checkpoint: true }], until: { flag: { name: 'act4' } }, next: 'return' },
        // ---- back, without him ----
        { id: 'return', do: [{ setFlag: { name: 'journey', value: '' } }, { mood: { name: 'night', secs: 0 } }, { ash: 0.2 }], objective: 'Find Isolde inside the east gate', mark: 'Isolde_Gate', until: { signal: { obj: 'Zone_Return', name: 'inside' } } },
        { id: 'news', do: [{ checkpoint: true }],
          say: ['@Isolde_Gate You came b— where’s Cael?', '@Isolde_Gate …Oh.', '@Isolde_Gate Oh, I’m so sorry.', '@you Thessaly. The name they cut out. Master Thessaly.',
                '@Isolde_Gate The tutor. He taught Corvane his letters. He taught half the Office. He’s got rooms under the palace. He’s had them forty years. Nobody ever asked what for.', '@Isolde_Gate The Great Rotunda. It’s older than the lake.'],
          until: { talking: false } },
        { id: 'palace', do: [{ npc: { id: 'Isolde_Gate', role: 'follow' } }], objective: 'Cross the east bridge to the palace', mark: 'Ilvane', until: { signal: { obj: 'Zone_Palace', name: 'inside' } } },
        { id: 'empress', do: [{ checkpoint: true }],
          say: ['@Ilvane Let them through.', '@Ilvane I have heard five accounts of you from five kingdoms, Conduit. No two agree. {skyreach.choice|chase=Four of them say you stayed until it was over. The Abbess says you ran.|*=But every one of them says you stayed until it was over.}',
                '@Ilvane He taught me to read. He told me the world was a house on fire, and kindness was locking the doors.', '@Ilvane There’s a stair behind the throne. I’ve sent for everyone who’d come.'],
          choices: [
              { label: 'I’m ready.', flag: { name: 'halcyra.stair', value: 'ready' }, say: ['@Isolde_Gate I’m not. Let’s go.'] },
              { label: 'I’m not ready.', flag: { name: 'halcyra.stair', value: 'afraid' }, say: ['@Isolde_Gate Good. Nobody who’s ready should be allowed down there.'] },
          ] },
        { id: 'down', do: [{ sound: { name: 'resonance', k: 0.8 } }], until: { talking: false }, then: { do: [{ travel: { scene: 'rotunda', at: 'start' } }] }, next: 'below' },
        { id: 'below', until: { flag: { name: 'ended' } }, next: 'free' },
        // ---- after the end: the Empire's yours to walk ----
        { id: 'free', do: [{ mood: { name: 'golden', secs: 0 } }, { hint: 'The story’s told. Every road is open, and everyone remembers.' }], until: { time: 2 } },
    ],
    card: null,
};
script.talk = {
    Isolde: [{ say: [['Lamp. Look at the lamp.']] }],
    Isolde_Gate: [{ say: [['He’d want you to have eaten something. I’ve got half a bun.']] }],
    Isolde_Free: [{ say: [['High Lantern Marr. I keep looking behind me to see who they mean.'], ['The first thing I did was open the window. The second was find out who’d painted your nose.']] }],
    Corvane: [{ when: flag('ended'), say: [['I signed what I was handed for twenty years. I am learning to read again.']] }, { when: flag('act4'), say: [['He taught me my letters. I have been going over what else he taught me.']] }, { when: flag('act3.halcyra'), say: [['Two chests. My seal. Under my nose.', 'I don’t like you. I find I like being used rather less.']] }],
    Ilvane: [{ when: flag('ended'), say: [['No more lanterns, then. We shall have to learn to see in the dark, like everyone else.']] }],
};
const out = { ...scene('halcyra', 'Halcyra · the Mirror Lake', L, S, { region: 'capital', mood: 'day', far: 180 }), script };
fs.writeFileSync('scenes/halcyra.json', JSON.stringify(out, null, 1) + '\n');
console.log('halcyra:', S.objects.length, 'objects');
