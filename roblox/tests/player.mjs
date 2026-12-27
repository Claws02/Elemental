// One person's first two minutes, by thumb: the lessons at the old stone, into the ring, a great move, the menu, the end of a round, coming
// back another day, and what a changed game could try. Strokes are drawn on the glass, as a hand would, and everything after that is the game's.
//   node --experimental-transform-types roblox/tests/player.mjs
import { from } from './studior.mjs';
import { begin, ledger, PRE } from './lib.mjs';

const { memoryStore } = await from('src/preview/session.ts');
const W = 844, H = 390, store = memoryStore();
const view = { size: () => [W, H], ray: () => ({ o: [0, 10, 0], d: [0, 0, -1] }), project: () => [W / 2, H / 2, 20, true], gui: () => [0, 0, W, H], camera: () => [0, 10, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1] };
const t = ledger();
let g = await begin({ view, touch: true, store });
const mine = (k) => g.ask(PRE + `local f = Fight.of(game.Players:GetPlayers()[1]) return J({ v = ${k} })`).v;
const gui = (code) => g.ask(`local gui = game.Players.LocalPlayer.PlayerGui.Elemental ${code}`, 'client');
const says = (text) => gui(`for _, x in gui:GetDescendants() do if x:IsA("TextLabel") and x.Text:find("${text}", 1, true) then local p, on = x, true while p and p ~= gui do if p:IsA("GuiObject") and not p.Visible then on = false end p = p.Parent end if on then return "yes" end end end return "no"`) === 'yes';
const press = (text) => gui(`for _, x in gui:GetDescendants() do if x:IsA("TextButton") and x.Text == "${text}" then return x.Text end end return "none"`);
const draw = (points, hold = 0) => {
  const at = ([x, y]) => ({ type: 'Touch', x: 620 + x, y: 200 + y });
  g.s.input({ ...at(points[0]), state: 'Begin' });
  for (const p of points.slice(1)) { g.run(1 / 60); g.s.input({ ...at(p), state: 'Change' }); }
  g.run(hold || 1 / 60);
  g.s.input({ ...at(points.at(-1)), state: 'End' });
};
const line = (x, y) => Array.from({ length: 9 }, (_, i) => [(x * i) / 8, (y * i) / 8]);
const ring = Array.from({ length: 21 }, (_, i) => [Math.sin((i / 20) * 6.3) * 48, -Math.cos((i / 20) * 6.3) * 48]);

console.log('The first minute');
g.run(3);
t.ok('somebody new starts before the old stone', mine('f.pos.Z') > 110 && !mine('Fight.inRing(f)'));
t.ok('and is shown the first stroke', says('Tap to throw fire'));
draw([[0, 0], [0, 0]]); g.run(1.6); t.ok('a tap throws fire, and on it goes', says('Swipe up to raise'), mine('f.lastMove'));
draw(line(0, -110)); g.run(1.6); t.ok('up is earth', says('Swipe across for water'), mine('f.lastMove'));
draw(line(120, 0)); g.run(1.6); t.ok('across is water', says('Now a circle'), mine('f.lastMove'));
draw(ring); g.run(3); t.ok('round is air, and the two react', says('Freeze! Now swipe down'), mine('f.lastMove'));
draw(line(0, 110)); g.run(2.5); t.ok('down finishes it, and the lessons end', says('First to') || mine('Fight.inRing(f)'), mine('f.lastMove'));
t.ok('it is kept that they are done', g.ask(`return tostring(game.Players:GetPlayers()[1]:GetAttribute("Taught"))`) === true);

const calm = (v) => g.ask(PRE + `for _, f in Fight.list do if f.bot then f.bot.nextAt = ${v ? '1e9' : '0'} end end return 1`);
console.log('In the ring');
g.run(3);
t.ok('five bots make up the six', g.ask(PRE + `local n = 0 for _, f in Fight.list do if f.bot then n += 1 end end return n`) === 5);
let hit = false;
for (let i = 0; i < 14; i++) { draw([[0, 0], [0, 0]]); g.run(0.7); if (i % 3 === 2) { draw(line(0, -110)); g.run(1); } hit ||= mine('f.gain') > 20; }
t.ok('a new player lands blows', hit, `power ${mine('f.power')}, health ${Math.round(mine('f.hp'))}`);
calm(true);
g.ask(PRE + `Fight.clear() local f = Fight.of(game.Players:GetPlayers()[1]) f.great = 100 f.hp = 100 f.till.shield = Fight.now + 20 Fight.place(f, Vector3.new(0, 4, 30)) f.great = 100 f.till.shield = Fight.now + 20 return 1`);
calm(true); g.run(0.5);
g.s.input({ type: 'Keyboard', key: 'G', state: 'Begin' }); g.run(1.2);
t.ok('a great move is raised and held', mine('f.raising ~= nil'), `held "${g.ask(PRE + `local f = Fight.of(game.Players:GetPlayers()[1]) return tostring(f.till.frozen and f.till.frozen - Fight.now) .. " " .. tostring(f.great)`)}"`);
g.s.input({ type: 'Keyboard', key: 'G', state: 'End' }); g.run(1.5);
t.ok('and let go', !mine('f.raising ~= nil'));

console.log('What a changed game could send');
g.ask(`local C = game.ReplicatedStorage:WaitForChild("Lines") local cast for _, x in C:GetChildren() do if x.Name == "Cast" then cast = x end end
  cast:FireServer() cast:FireServer({}, {}, {}, {}, {}) cast:FireServer("tap", "still", 0/0, math.huge, -1) cast:FireServer("tap", "up") cast:FireServer(string.rep("a", 9000)) cast:FireServer("great", "still", 0, 0, 1e300)
  C.Lead:FireServer("x", {}) C.Lead:FireServer(1e9, 0/0) return 1`, 'client');
g.run(0.5);
t.ok('nonsense is dropped', g.faults.length === 0 && Math.abs(mine('f.lead.x')) <= 1);
g.ask(PRE + `local f = Fight.of(game.Players:GetPlayers()[1]) f.breath = 100 f.great = 0 return 1`);
g.ask(`local cast = game.ReplicatedStorage.Lines.Cast for i = 1, 300 do cast:FireServer("tap", "still", 0, 1, 0) end return 1`, 'client');
g.run(1); t.ok('three hundred taps are a few', mine('#Fight.shots') < 6, `${mine('#Fight.shots')} in the air`);

console.log('A round ends');
g.ask(PRE + `local f = Fight.of(game.Players:GetPlayers()[1]) f.kos = Config.ROUND.first return 1`);
g.run(1.6); t.ok('ten knock-outs win it, and it is said', says('You win the round'), says('to the next rank') ? 'with the rank' : 'no rank shown');
g.run(10); t.ok('and the next begins by itself', mine('f.kos') === 0 && mine('Fight.live') && !says('You win the round'));
const kept = g.ask(`local k = require(game.ServerScriptService.Server.Save).of(game.Players:GetPlayers()[1]) return game.HttpService:JSONEncode(k)`);
t.ok('a win and what was earned are kept', kept.wins === 1 && kept.xp > 40, JSON.stringify(kept));

console.log('Another day');
const faults = [...g.faults];
g.ask(`require(game.ServerScriptService.Server.Save).write(game.Players:GetPlayers()[1]) return 1`); g.run(0.5);
g = await begin({ view, touch: true, store }); g.run(3);
t.ok('they start in the ring, with no lessons', mine('Fight.inRing(f)') && !says('Tap to throw fire'));
t.ok('with their win', g.ask(`return game.Players:GetPlayers()[1].leaderstats.Wins.Value`) === 1);
t.end([...faults, ...g.faults]);
