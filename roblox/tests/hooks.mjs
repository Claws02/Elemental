// Lets plain Node run StudioR's own source: its '@/' paths, its '?raw' texts, and a stand-in for the one package its file reader names.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

let root, real;
export async function initialize(data) { root = data.root; real = data.real; }
const file = (p) => [p, p + '.ts', p + '/index.ts', p + '.js'].find((f) => existsSync(f) && statSync(f).isFile());
export async function resolve(spec, ctx, next) {
  if (spec === 'fzstd') return { url: 'stand-in:fzstd', shortCircuit: true };
  if (spec === './physics' && /preview\/(session|player)\.ts$/.test(ctx.parentURL ?? '') && !real) return { url: new URL('./ground.ts', import.meta.url).href, shortCircuit: true };
  const [path, query] = spec.split('?');
  let p = null;
  if (path.startsWith('@/')) p = root + '/src/' + path.slice(2);
  else if (path.startsWith('.') && ctx.parentURL?.startsWith('file:')) p = fileURLToPath(new URL(path, ctx.parentURL));
  const f = p && file(p);
  if (f) return { url: pathToFileURL(f).href + (query ? '?' + query : ''), shortCircuit: true, importAttributes: f.endsWith('.json') ? { type: 'json' } : ctx.importAttributes };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === 'stand-in:fzstd') return { format: 'module', source: 'export const decompress = () => { throw new Error("not read here"); };', shortCircuit: true };
  if (url.endsWith('?raw')) return { format: 'module', source: 'export default ' + JSON.stringify(readFileSync(fileURLToPath(url.slice(0, -4)), 'utf8')), shortCircuit: true };
  if (url.endsWith('.json')) return { format: 'module', source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true };
  return next(url, ctx);
}
