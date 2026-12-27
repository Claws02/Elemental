// A play-test with the bots sent away, and a few words for asking the server and the player's device things.
import { bytes, from, openPlace, root } from './studior.mjs';

export async function begin({ seed = 1, view, touch, store } = {}) {
  const { doc } = await openPlace();
  const { PlaySession, memoryStore } = await from('src/preview/session.ts');
  const faults = [];
  const s = await PlaySession.start(doc, { out: (l) => { if (l.level === 'error' || l.level === 'warn') faults.push(`${l.side} ${l.script}: ${l.text}`); }, store: store ?? memoryStore(), view }, { wasm: bytes(root + '/src/luau-wasm/luau-vm.wasm'), seed, touch });
  const run = (secs) => { for (let i = 0; i < Math.round(secs * 60); i++) s.step(); };
  const ask = (code, side = 'server') => {
    const r = s.eval(code, side);
    try { return JSON.parse(r); } catch { return r; }
  };
  return { s, run, ask, faults };
}
export const PRE = `local S = game.ServerScriptService.Server local Fight, Bots, Body = require(S.Fight), require(S.Bots), require(S.Body) local Config = require(game.ReplicatedStorage.Shared.Config) local J = function(x) return game.HttpService:JSONEncode(x) end `;
export function ledger() {
  let bad = 0, n = 0;
  return { ok(what, yes, more = '') { n++; if (!yes) bad++; console.log(`${yes ? '  ok  ' : '  BAD '} ${what}${more !== '' ? '  (' + more + ')' : ''}`); }, end(faults) { for (const f of new Set(faults)) { bad++; console.log('  FAULT ' + f); } console.log(bad ? `${bad} of ${n} wrong` : `all ${n} right`); process.exit(bad ? 1 : 0); } };
}
