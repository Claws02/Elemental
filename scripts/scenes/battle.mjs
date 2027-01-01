// ============================================================
// Builds scenes/battle.json: the ground eight people fight on at once (src/training/Battle.js, D-068; its numbers: src/data/battle.js GROUND)
//   a laid floor 80 m across, a bowl: flat in the middle, and a terrace round the back that looks down on it
//   nothing on it: the stones that stand inside, the gates and the fires are Stage.js's, and can be brought down
//   banners at the edge, hills and trees behind: the same country as the Training Arena
//   node scripts/scenes/battle.mjs
// ============================================================
import fs from 'fs';
import { Land, Dresser, fbm, smooth } from './lib/land.mjs';
import { GROUND as G } from '../../src/data/battle.js';

const FLOOR = 3, L = new Land(192, 2.4, 31), up = d => smooth(G.rise.from, G.rise.to, d) * G.rise.h;
L.shape((x, z) => { const d = Math.hypot(x, z); return FLOOR + up(d) + smooth(50, 64, d) * fbm(x, z, 26, 31) * 0.8 + smooth(60, 86, d) * (13 + fbm(x, z, 20, 7) * 6); });
L.paint((x, z, h, s) => { const d = Math.hypot(x, z); return d < G.floor + 1 ? 'cobble' : d < G.floor + 4.5 ? 'dirt' : s > 0.6 ? 'rock' : null; });

const S = new Dresser(L, 31);
S.add('Spawn', 'spawn', 0, 20, Math.PI, { name: 'start' }, 3);
for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.26; S.add(`Banner_${i + 1}`, 'banner', Math.cos(a) * 43, Math.sin(a) * 43, 0, { height: 6, colour: ['green', 'red'][i % 2] }, 1); }
S.scatter('Tree', 26, { x: 0, z: 0, r: 82 }, (i, x, z, r) => ['tree', { kind: r() < 0.65 ? 'pine' : 'oak', height: 6 + r() * 4, seed: i + 180 }, 2.5], (x, z) => Math.hypot(x, z) > 60);
S.scatter('Crag', 9, { x: 0, z: 0, r: 76 }, (i, x, z, r) => ['boulder', { kind: 'mossy', size: 2 + r() * 2.5, seed: i }, 3], (x, z) => Math.hypot(x, z) > 56);

const scene = {
    format: 1, id: 'battle', name: 'The Battle Ring',
    settings: { profile: 'sandbox', resetProgress: false, resetAfter: 0, region: 'verdant', persistent: false, mood: 'day', terrain: L.terrain(), view: { far: 170 } },
    objects: S.objects, wires: [],
};
fs.writeFileSync('scenes/battle.json', JSON.stringify(scene, null, 1) + '\n');
console.log('battle:', S.objects.length, 'objects');
