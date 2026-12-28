// Reads the place the way StudioR does, and holds every script to Roblox's own type checker with Roblox's whole API typed.
//   node --experimental-transform-types roblox/tests/check.mjs
import { readFileSync } from 'node:fs';
import { bytes, from, openPlace, root } from './studior.mjs';

const { doc, report } = await openPlace();
const { Analysis } = await from('src/scripting/engine.ts');
const { childNames, moduleName, scriptsOf, sourceOf } = await from('src/scripting/project.ts');
const { propsOf, classExists } = await from('src/scene/reflection/index.ts');
let bad = 0;
const say = (s) => { bad++; console.log('  ' + s); };

if (report.notes?.length) console.log('notes:', report.notes);
for (const n of doc.walk()) {
  if (n.id === 'root') continue;
  if (!classExists(n.cls)) { say(`Roblox has no class ${n.cls} (${n.name})`); continue; }
  const known = new Set(propsOf(n.cls).map((p) => p.name));
  for (const k of Object.keys(n.props)) if (!known.has(k)) say(`${n.cls} has no property ${k} (${doc.path(n.id)})`);
}
const a = await Analysis.load(readFileSync(root + '/public/luau/roblox.d.luau', 'utf8'), bytes(root + '/src/luau-wasm/luau-analysis.wasm'));
const scripts = scriptsOf(doc);
for (const s of scripts) a.set(moduleName(doc, s.id), sourceOf(doc, s.id));
a.children(childNames(doc));
for (const s of scripts) for (const d of a.check(moduleName(doc, s.id))) say(`${d.severity} ${doc.path(s.id)}:${d.l0 + 1} ${d.message}`);
// What StudioR sends to Roblox is its own writing of the file, so that has to hold everything too.
const { exportPlace, importPlace } = await from('src/scene/serialization/index.ts');
const { SceneDoc } = await from('src/scene/doc.ts');
const sent = exportPlace(doc, 'rbxl'), back = new SceneDoc();
for (const l of sent.losses) say('lost when StudioR writes it: ' + l);
const again = importPlace(back, sent.bytes, 'again');
if (again.instances !== report.instances) say(`${report.instances} things went out and ${again.instances} came back`);
console.log(bad ? `${bad} problems` : `${[...doc.walk()].length} things and ${scripts.length} scripts: no problems`);
process.exit(bad ? 1 : 0);
