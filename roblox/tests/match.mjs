// Fights whole rounds without a screen: the server and one player's device, on Roblox's own Luau, with StudioR's stand-in for the engine.
//   node --experimental-transform-types roblox/tests/match.mjs [seconds]
import { bytes, from, openPlace, root } from './studior.mjs';

const secs = Number(process.argv[2] ?? 40);
const { doc } = await openPlace();
const { PlaySession, memoryStore } = await from('src/preview/session.ts');
const seen = new Map(), lines = [];
const s = await PlaySession.start(doc, { out: (l) => { const k = `${l.level} ${l.side} ${l.script}: ${l.text}`; if (!seen.has(k)) lines.push(k + (l.trace && l.level === 'error' ? '\n      ' + l.trace.split('\n').slice(0, 4).join('\n      ') : '')); seen.set(k, (seen.get(k) ?? 0) + 1); }, store: memoryStore() }, { wasm: bytes(root + '/src/luau-wasm/luau-vm.wasm'), seed: 1 });
let slowest = 0;
const t0 = performance.now();
for (let i = 0; i < secs * 60; i++) {
  const t = performance.now();
  s.step();
  if (i > 120) slowest = Math.max(slowest, performance.now() - t);
}
const ms = (performance.now() - t0) / (secs * 60);
for (const l of lines) console.log(`  ${l}  x${seen.get(l.split('\n')[0]) ?? 1}`);
console.log(s.eval(`local o = {} for _, m in workspace.Bots:GetChildren() do table.insert(o, m.Name .. " hp " .. tostring(m:GetAttribute("Hp")) .. " kos " .. tostring(m:GetAttribute("Kos")) .. " power " .. tostring(m:GetAttribute("Power"))) end return table.concat(o, "\\n")`));
console.log(`${secs} s fought, ${ms.toFixed(2)} ms a step, slowest ${slowest.toFixed(0)} ms, memory ${s.memory.toFixed(0)} MB`);
const bad = [...seen.keys()].filter((k) => k.startsWith('error') || k.startsWith('warn')).length;
process.exit(bad ? 1 : 0);
