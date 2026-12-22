// ============================================================
// Builds scenes/training.json: the Training Arena (src/training/), where new
// controls are tried before the game takes them (docs/TRAINING.md).
//   a ring 48 m across, clear and flat, for fighting in
//   west    a pond with stepping ground round it          (water)
//   east    a yard of loose stones, a refilling pile      (earth)
//   north   timber to break and burn: a house, a barricade, crates, hay, oil
//   south   braziers and basins, straw men, a wind ring   (fire, air)
//   corners ruins of three heights, to climb and leap from
// A rim of hills keeps everyone in.
//   node scripts/scenes/training.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, smooth } from './lib/land.mjs';

const RING = 24, FLOOR = 3;
const L = new Land(150, 2, 23);
L.shape((x, z) => {
    const d = Math.hypot(x, z);
    return FLOOR + smooth(RING + 4, 50, d) * fbm(x, z, 26, 23) * 0.7 + smooth(52, 70, d) * (10 + fbm(x, z, 18, 5) * 4)
        - (1 - smooth(5, 11.5, Math.hypot(x + 39, z))) * 3.2;
});
L.flatten(0, 0, 32, FLOOR, 0.85);
L.flatten(0, -39, 13, FLOOR, 0.8);
L.paint((x, z, h, s) => { const d = Math.hypot(x, z); return d < RING ? (Math.abs(d - RING + 2) < 1.2 ? 'dirt' : 'cobble') : Math.hypot(x + 39, z) < 13 ? 'sand' : s > 0.6 ? 'rock' : Math.hypot(x - 38, z) < 11 ? 'dirt' : null; });

const S = new Dresser(L, 23);
S.add('Spawn', 'spawn', 0, 5, Math.PI, { name: 'start' }, 3);
S.add('Pond', 'water', -39, 0, 0, { width: 20, depth: 20, round: true, level: 2.35 }, 12);
S.add('Stone_Pile', 'rock_pile', 31, 0, 0, { count: 6, radius: 0.45, seed: 3 }, 3);
for (let i = 0; i < 10; i++) S.add(`Stone_${i + 1}`, 'rock', 37 + Math.cos(i * 2.4) * (2 + i * 0.6), Math.sin(i * 2.4) * (2 + i * 0.6), 0, { radius: 0.32 + (i % 5) * 0.09, seed: 40 + i }, 1);
S.add('House', 'timber_house', 0, -42, 0, { kind: 'house', cols: 5, depth: 4, rows: 3, seed: 6, owner: 'none' }, 7);
S.add('Barricade', 'barricade', -10, -34, 0, { cols: 5, rows: 3, posts: true, regenAfter: 30 }, 4);
for (let i = 0; i < 5; i++) S.add(`Crate_${i + 1}`, 'crate', 9 + (i % 3) * 1.3, -33 - (i / 3 | 0) * 1.4, i * 0.3, { size: 0.9, seed: i }, 1);
for (let i = 0; i < 3; i++) S.add(`Oil_${i + 1}`, 'barrel', 16 + i * 2.2, -36, 0, { seed: i }, 1);
for (let i = 0; i < 4; i++) S.add(`Hay_${i + 1}`, 'hay', -18 + i * 1.6, -38, i, { seed: i }, 1);
for (const s of [-1, 1]) {
    S.add(`Brazier_${s > 0 ? 'E' : 'W'}`, 'brazier', s * 5, 28, 0, { seed: 2 }, 1);
    S.add(`Basin_${s > 0 ? 'E' : 'W'}`, 'basin', s * 10, 28, 0, { seed: 4 }, 1);
}
for (let i = 0; i < 4; i++) S.add(`Straw_${i + 1}`, 'dummy', -4.5 + i * 3, 37, Math.PI, { practice: true, seed: i }, 1);
for (const [i, a] of [0.78, 2.36, 3.93, 5.5].entries()) {
    const x = Math.cos(a) * 34, z = Math.sin(a) * 34, h = [1.1, 1.8, 3][i % 3];
    S.add(`Ruin_${i + 1}`, 'ruin_wall', x, z, Math.atan2(-x, -z), { length: 7, height: h, seed: 60 + i, runes: true }, 4);
    S.add(`Pillar_${i + 1}`, 'pillar', Math.cos(a) * (RING + 2), Math.sin(a) * (RING + 2), 0, { height: 5, broken: i % 2 === 1, seed: i }, 1);
    S.add(`Banner_${i + 1}`, 'banner', Math.cos(a + 0.785) * (RING + 1.5), Math.sin(a + 0.785) * (RING + 1.5), 0, { height: 5, colour: ['green', 'red', 'green', 'red'][i] }, 1);
}
S.scatter('Tree', 26, { x: 0, z: 0, r: 64 }, (i, x, z, r) => ['tree', { kind: r() < 0.6 ? 'pine' : 'oak', height: 5 + r() * 3, seed: i + 80 }, 2.5], (x, z) => Math.hypot(x, z) > 48);
S.scatter('Crag', 8, { x: 0, z: 0, r: 60 }, (i, x, z, r) => ['boulder', { kind: 'mossy', size: 1.5 + r() * 2, seed: i }, 3], (x, z) => Math.hypot(x, z) > 46);

const scene = {
    format: 1, id: 'training', name: 'Training Arena',
    settings: { profile: 'sandbox', resetProgress: false, resetAfter: 0, region: 'verdant', persistent: false, mood: 'day', terrain: L.terrain(), view: { far: 130 } },
    objects: S.objects, wires: [],
};
fs.writeFileSync('scenes/training.json', JSON.stringify(scene, null, 1) + '\n');
console.log('training:', S.objects.length, 'objects');
