// Every move, thrown at somebody standing there; then what moves do to each other. The server decides all of it, so that is what is asked.
//   node --experimental-transform-types roblox/tests/moves.mjs
import { begin, ledger, PRE } from './lib.mjs';

const { ask, run, faults } = await begin();
const t = ledger();
run(1.2);
ask(PRE + `Config.ROUND.fighters = 0 for _, f in table.clone(Fight.list) do if f.bot then Bots.remove(f) end end
  _G.mk = function(n, z) local m = Body.make(n, "fire", Vector3.new(0, 3.4, z)) m.Parent = workspace.Bots local f = Fight.add(m, n) return f end
  _G.a, _G.b = _G.mk("A", -12), _G.mk("B", 12) return "1"`);
run(0.3);
// Puts the two back, whole, `gap` studs apart, with nothing in the air.
const reset = (gap = 24, more = '') => { ask(PRE + `Fight.clear() local a, b = _G.a, _G.b Fight.place(a, Vector3.new(0, 3.4, -${gap / 2}), Vector3.zero) Fight.place(b, Vector3.new(0, 3.4, ${gap / 2}), Vector3.zero) a.till.shield, b.till.shield = 0, 0 a.used, b.used = "fire", "fire" a.lastAt, b.lastAt = -9, -9 a.great = 0 b.great = 0 ${more} return 1`); run(0.1); };
const cast = (who, stroke, stance, side = 0, swing = 0) => ask(PRE + `local a, b = _G.${who}, _G.${who === 'a' ? 'b' : 'a'} Fight.cast(a, "${stroke}", "${stance}", ${side}, ${swing}, b) return 1`);
const now = () => ask(PRE + `local a, b = _G.a, _G.b local on = function(f, k) return Fight.on(f, k) end return J({ ahp = a.hp, bhp = b.hp, bz = b.pos.Z, bx = b.pos.X, by = b.pos.Y, az = a.pos.Z, breath = a.breath, bbreath = b.breath, great = a.great, frozen = on(b, "frozen"), stun = on(b, "stun"), fell = on(b, "fell"), wet = on(b, "wet"), burn = on(b, "burn"), slow = on(b, "slow"), aburn = on(a, "burn"), walls = #Fight.walls, shots = #Fight.shots, zones = #Fight.zones, ko = b.down, raising = a.raising ~= nil })`);

console.log('Each move on its own');
const near = { 'side.still': 18, 'tap.back': 12, 'circle.back': 7 };
for (const [stroke, stance] of ['tap', 'up', 'side', 'circle'].flatMap((x) => ['still', 'toward', 'back'].map((y) => [x, y]))) {
  if (['up.back', 'side.back'].includes(`${stroke}.${stance}`)) continue;
  reset(near[`${stroke}.${stance}`] ?? 24);
  cast('a', stroke, stance, stroke === 'circle' ? 1 : 0);
  let high = 0;
  for (let i = 0; i < 16; i++) { run(0.1); high = Math.max(high, now().by); }
  const n = now();
  t.ok(`${stroke}.${stance} lands`, n.bhp < 99.5, `takes ${(100 - n.bhp).toFixed(1)}, throws them ${(high - 3.4).toFixed(1)} up`);
}
for (const el of ['fire', 'earth', 'water', 'air']) {
  reset(24, `a.used = "${el}"`);
  cast('a', 'down', 'still');
  run(2.2);
  t.ok(`down.${el} lands`, now().bhp < 99.5, `takes ${(100 - now().bhp).toFixed(1)}`);
}

console.log('How it is swung');
reset(); cast('a', 'tap', 'still', 0, 1); run(1.5); const hard = 100 - now().bhp;
reset(); cast('a', 'tap', 'still', 0, -1); run(1.5); const quick = 100 - now().bhp;
t.ok('a slow stroke hits harder than a flick', hard > quick * 1.3, `${hard.toFixed(1)} against ${quick.toFixed(1)}`);

console.log('What moves do to each other');
reset(); cast('b', 'up', 'back'); run(0.6); t.ok('a wall stands', now().walls === 1);
cast('a', 'tap', 'still'); run(1.2); t.ok('a wall stops a fireball', now().bhp > 99.5);
cast('b', 'side', 'still'); run(1.6); t.ok('your own wall and then water: it is cut and flies at them', now().ahp < 95 && now().walls === 0, `takes ${(100 - now().ahp).toFixed(1)}`);
for (const [stroke, el] of [['tap', 'fire'], ['up', 'earth'], ['circle', 'air']]) { reset(); cast('b', 'up', 'back'); run(0.95); cast('b', stroke, 'still'); run(1.8); t.ok(`wall and ${el}`, now().ahp < 96, `takes ${(100 - now().ahp).toFixed(1)}`); }
reset(); cast('b', 'circle', 'back', 1); run(0.1); cast('a', 'tap', 'still'); run(1.6); t.ok('Deflect sends a fireball back', now().bhp > 99.5 && now().ahp < 97, `they take ${(100 - now().ahp).toFixed(1)}`);
reset(); cast('b', 'side', 'back'); run(0.4); cast('a', 'tap', 'still'); run(1.3); t.ok('Mist puts fire out', now().bhp > 99.5);
reset(34); cast('a', 'tap', 'still'); cast('b', 'tap', 'still'); run(1.6); t.ok('two fireballs meet and are spent', now().bhp > 99.5 && now().ahp > 99.5);
reset(34); cast('a', 'up', 'still'); run(0.25); cast('b', 'tap', 'still'); run(1.8); t.ok('a boulder goes on through a fireball', now().bhp < 97, `takes ${(100 - now().bhp).toFixed(1)}`);
reset(30); cast('a', 'up', 'toward'); run(0.3); ask(PRE + `require(game.ReplicatedStorage.Shared.Drive).push(_G.b.root, Vector3.new(0, 60, 0), 0.1) return 1`); let up = 0; for (let i = 0; i < 24; i++) { run(0.05); up = Math.max(up, now().by); } t.ok('whoever is in the air is over a Fissure', now().bhp > 99.5, `${up.toFixed(1)} up, takes ${(100 - now().bhp).toFixed(1)}`);

console.log('Two elements, one after the other');
const PAIRS = [['side', 'circle', 'Freeze', 'frozen', 16], ['tap', 'circle', 'Firestorm', null, 22], ['up', 'tap', 'Lava', 'zones', 22], ['tap', 'side', 'Steam', 'stun', 16], ['up', 'side', 'Mud', 'slow', 16], ['up', 'circle', 'Sandstorm', null, 22]];
for (const [one, two, name, sign, gap] of PAIRS) {
  reset(gap); cast('a', one, 'still'); run(0.9);
  ask(PRE + `Fight.place(_G.b, Vector3.new(0, 3.4, ${gap / 2}), Vector3.zero) Fight.place(_G.a, Vector3.new(0, 3.4, -${gap / 2}), Vector3.zero) _G.b.till.shield, _G.a.till.shield = 0, 0 _G.a.casts = { { el = require(game.ReplicatedStorage.Shared.Rules).elementOf("${one}", "fire"), t = Fight.now } } return 1`);
  run(0.1); cast('a', two, 'still');
  let got = null, saw = false;
  for (let i = 0; i < 24 && !got; i++) { run(0.1); got = ask(PRE + `local p = _G.a.paired return p and p.pair.name or ""`) || null; const n = now(); if (sign && n[sign]) saw = true; }
  run(0.1); if (sign && now()[sign]) saw = true;
  t.ok(`${one} then ${two} makes ${name}`, got === name && (!sign || saw), got ?? 'nothing');
  if (name === 'Freeze') { const was = now().bhp; ask(PRE + `_G.a.rest = 0 return 1`); cast('a', 'down', 'still'); run(1.6); t.ok('then down: Shatter', was - now().bhp > 9, `takes ${(was - now().bhp).toFixed(1)}`); }
}

console.log('Great moves');
for (const el of ['fire', 'earth', 'water', 'air']) {
  reset(36, `a.used = "${el}" a.great = 100`);
  ask(PRE + `Fight.great(_G.a, _G.b) return 1`); run(0.2);
  const up = now().raising;
  run(2.4); ask(PRE + `Fight.drop(_G.a) return 1`); run(1);
  t.ok(`${el} rises, is led and comes down`, up && now().bhp < 80, `takes ${(100 - now().bhp).toFixed(1)}`);
}
reset(20, 'a.great = 100'); ask(PRE + `Fight.great(_G.a, _G.b) return 1`); run(0.4); cast('b', 'up', 'still'); run(1.2); t.ok('struck hard while leading it, you lose it', !now().raising);
reset(20, 'a.great = 40'); ask(PRE + `Fight.great(_G.a, _G.b) return 1`); run(0.2); t.ok('not before it is whole', !now().raising);

console.log('What nobody can do');
reset(); ask(PRE + `for i = 1, 40 do Fight.cast(_G.a, "tap", "still", 0, 0, _G.b) end return 1`); run(3); t.ok('forty taps at once are two', now().bhp > 80, `takes ${(100 - now().bhp).toFixed(1)}`);
reset(); ask(PRE + `_G.b.till.shield = Fight.now + 5 return 1`); cast('a', 'tap', 'still'); run(1.4); t.ok('nobody is hurt just after coming back', now().bhp > 99.5);
ask(PRE + `Fight.live = false return 1`); reset(); cast('a', 'tap', 'still'); run(1.4); t.ok('or between rounds', now().bhp > 99.5); ask(PRE + `Fight.live = true return 1`);
reset(); ask(PRE + `_G.b.hp = 1 return 1`); cast('a', 'tap', 'still'); run(1.4); t.ok('knocked out at nothing', now().ko); run(3.2); t.ok('and back on their feet, whole', !now().ko && now().bhp > 99);
t.end(faults);
