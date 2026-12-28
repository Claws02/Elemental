// Six bots of one skill (1 to 3) fight for a while: how long a life lasts, and what each move is worth. For choosing numbers in Config, not a pass or fail.
//   node --experimental-transform-types roblox/tests/balance.mjs [skill] [seconds] [seed]
import { begin, PRE } from './lib.mjs';
const [skill, secs, seed] = [Number(process.argv[2] ?? 2), Number(process.argv[3] ?? 120), Number(process.argv[4] ?? 1)];
const { ask, run, faults } = await begin({ seed });
run(1.5);
ask(PRE + `for _, f in Fight.list do if f.bot then Bots.level(f, ${skill}) f.kos, f.falls = 0, 0 end end _G.n = {} local was = Fight.onEarn Fight.onEarn = function(f, what, el) local k = what .. "." .. (el or "") _G.n[k] = (_G.n[k] or 0) + 1 was(f, what, el) end return 1`);
ask(`_G.h = {} require(game.ReplicatedStorage.Shared.Net).Fx.OnClientEvent:Connect(function(l) for _, e in l do local k = if e.e == "hit" then e.name or "?" elseif e.e == "pair" or e.e == "finish" or e.e == "broke" or e.e == "ungreat" or e.e == "turned" then "(" .. e.e .. (if e.e == "ungreat" and e.broken then " lost" else "") .. ")" elseif e.e == "wind" then "~" .. e.mv else nil if k then local r = _G.h[k] or { 0, 0 } r[1] += 1 r[2] += e.n or 0 _G.h[k] = r end end end) return 1`, 'client');
let live = 0, winded = 0, n = 0;
for (let i = 0; i < secs; i++) { run(1); const r = ask(PRE + `local w, k = 0, 0 for _, f in Fight.list do if f.bot then k += 1 if f.winded then w += 1 end end end return J({ w, k, Fight.live and 1 or 0 })`); winded += r[0]; n += r[1]; live += r[2]; }
const kos = ask(PRE + `local o = {} for _, f in Fight.list do if f.bot then table.insert(o, f.name .. " " .. f.kos .. "/" .. f.falls) end end return J(o)`);
const c = ask(`return game.HttpService:JSONEncode(_G.n)`), h = ask(`return game.HttpService:JSONEncode(_G.h)`, 'client');
console.log(`skill ${skill}, seed ${seed}: ${live} s fought, ${c['ko.'] ?? 0} knocked out, a life lasts ${((live * 6) / (c['ko.'] ?? 1)).toFixed(0)} s, out of breath ${((100 * winded) / n).toFixed(0)}%, ${kos}`);
console.log(Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', '));
console.log(Object.entries(h).filter(([k]) => !k.startsWith('~')).sort((a, b) => b[1][1] - a[1][1]).map(([k, v]) => `${k} ${v[0]}x${v[1] ? ' avg ' + (v[1] / v[0]).toFixed(1) : ''}`).join(' | '));
console.log('made: ' + Object.entries(h).filter(([k]) => k.startsWith('~')).map(([k, v]) => `${k.slice(1)} ${v[0]}`).join(', '));
for (const f of new Set(faults)) console.log('  FAULT ' + f);
process.exit(faults.length ? 1 : 0);
