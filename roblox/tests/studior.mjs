// Where StudioR is: a clone of github.com/Claws02/StudioR beside this repository, or wherever STUDIOR says.
import { register } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const here = import.meta.dirname;
export const place = resolve(here, '../Elemental.rbxlx');
export const root = [process.env.STUDIOR, resolve(here, '../../../StudioR'), resolve(here, '../../../studior'), resolve(here, '../../../claws02/studior')].find((p) => p && existsSync(p + '/src/luau-wasm/luau-vm.wasm'));
if (!root) { console.error('StudioR was not found. Clone github.com/Claws02/StudioR beside this repository, or set STUDIOR to where it is.'); process.exit(2); }
register('./hooks.mjs', import.meta.url, { data: { root, real: process.env.PHYSICS === 'rapier' } });
export const from = (p) => import(root + '/' + p);
export const bytes = (p) => new Uint8Array(readFileSync(p));
export async function openPlace() {
  const { SceneDoc } = await from('src/scene/doc.ts');
  const { importPlace } = await from('src/scene/serialization/index.ts');
  const doc = new SceneDoc();
  const report = importPlace(doc, bytes(place), 'Elemental');
  return { doc, report };
}
