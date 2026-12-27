// The strokes are read as the web game reads them: 600 drawn by a shaky hand, given to both.
//   node --experimental-transform-types roblox/tests/strokes.mjs
import { begin, ledger } from './lib.mjs';
import { readMotion } from '../../src/training/Motions.js';

const { ask, faults } = await begin();
const t = ledger();
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, shake = (k) => (rnd() - 0.5) * k;
const drawn = [];
for (let i = 0; i < 600; i++) {
  const kind = ['tap', 'line', 'circle', 'oval', 'scrawl'][i % 5], n = 3 + Math.floor(rnd() * 26), a = rnd() * 7, l = kind === 'tap' ? rnd() * 26 : 30 + rnd() * 160, w = rnd() * 12, p = [];
  let x = 0, y = 0;
  for (let j = 0; j < n; j++) {
    const u = j / (n - 1), b = a + u * (4 + rnd() * 0.1 + (i % 7) * 0.45);
    if (kind === 'circle' || kind === 'oval') { x = Math.cos(b) * l * 0.4; y = Math.sin(b) * l * (kind === 'oval' ? 0.2 : 0.4); } else if (kind === 'scrawl') { x += shake(50); y += shake(50); } else { x = Math.cos(a) * l * u; y = Math.sin(a) * l * u; }
    p.push({ x: x + shake(w), y: y + shake(w) });
  }
  drawn.push(p);
}
const theirs = ask(`local S = require(game.ReplicatedStorage.Shared.Strokes) local o = {} for _, p in game.HttpService:JSONDecode([==[${JSON.stringify(drawn)}]==]) do table.insert(o, S.read(p, 1)) end return game.HttpService:JSONEncode(o)`);
const ours = drawn.map((p) => readMotion(p)), wrong = ours.filter((m, i) => m !== theirs[i]).length, n = {};
for (const m of ours) n[m] = (n[m] ?? 0) + 1;
t.ok('every stroke is read alike', wrong === 0, `${wrong} of 600 not; ${JSON.stringify(n)}`);
t.end(faults);
