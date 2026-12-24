// ============================================================
// STORY GRAPH — does the story follow? (CI: part of the static checks)
//
//   node scripts/story-graph.mjs            what is wrong, and exit 1 if anything is
//   node scripts/story-graph.mjs --table    every beat in order: what is asked, and what the hero can do by then
//
// Reads the built scenes in the order the story plays them, and everything
// else that reads a story flag (what people say, the roads, the epilogue).
// It knows nothing about prose, and leaves speakers and jumps to src/scene/validate.js. What it can prove:
//
//   1. a flag somebody reads is set somewhere, to a value it can have (in a condition, or inside a line)
//   2. practice asked for is still to be done: no earlier `learn` has already
//      given the Control a drill waits on (the Thornwick yard, 2026-12-24)
//   3. an ability is taught once, and lent only before it is taught
//
// And it lists, without failing, flags the story sets that nobody ever reads:
// a choice the world forgot.
// ============================================================
import fs from 'fs';
import path from 'path';
import { ABILITIES, PROFILES } from '../src/data/growth.js';
import { NAMED, NEWS, HOME } from '../src/data/talk.js';
import { ROADS } from '../src/data/world.js';
import { parseWhen } from '../src/scene/when.js';

export const ORDER = ['veyra', 'gate', 'verdant', 'cistern', 'saltmere', 'forge', 'emberwall', 'skyreach', 'halcyra', 'glass', 'rotunda'];
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const list = x => x === undefined || x === null ? [] : [].concat(x);

/** Set but, on purpose, read by nobody: the hero's own tone, kept for the playtests. Keep this short, and say why. */
const UNREAD_OK = new Set([]);

export function check(load = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'scenes', id + '.json'), 'utf8'))) {
    const set = new Map(), read = [], bad = [], table = [];
    const sets = (name, value, where) => { if (!set.has(name)) set.set(name, new Map()); set.get(name).set(value === undefined ? '*' : String(value), where); };
    const reads = (name, is, where) => read.push({ name, is: is === undefined || is === '' ? null : String(is), where });
    // Every condition and action inside `x`, however deep.
    const walkCond = (c, where) => {
        if (!c || typeof c !== 'object') return;
        if (Array.isArray(c)) return c.forEach(x => walkCond(x, where));
        if (c.flag && c.flag.name) reads(c.flag.name, c.flag.is, where);
        for (const k of ['all', 'any', 'not']) if (c[k]) walkCond(c[k], where);
    };
    const showWhen = (expr, where) => { for (const w of parseWhen(expr)) if (w.name && !w.state) reads(w.name, w.value, where); };
    const actions = (a, f) => list(a).forEach(x => x && typeof x === 'object' && f(x));

    // ---- the scenes, in order: flags, speakers, jumps, and what the hero has learned by each step ----
    const els = JSON.parse(JSON.stringify(PROFILES.story)), known = new Map();
    const best = JSON.parse(JSON.stringify(els));        // the same hero, having done every thing the careful way
    const level = (el, track = 'control', of = els) => Math.floor((of[el]?.[track] || 0) * 10 + 1e-9) + 1;
    for (const id of ORDER) {
        const S = load(id), scr = S.script;
        for (const o of S.objects) if (o.showWhen) showWhen(o.showWhen, `${id}: ${o.id} is there`);
        if (!scr) continue;
        if (scr.when) showWhen(scr.when, `${id}: the script starts`);
        for (const [k, v] of Object.entries(scr.flags || {})) sets(k, undefined, `${id}: script.flags`);
        const steps = scr.steps || [];
        // A line can turn on a choice: "{thornwick.ask|paid=…|*=…}" (Story.fill).
        const spoken = (lines, where) => list(lines).flat().forEach(l => { for (const m of String(l || '').matchAll(/\{([\w.]+)\|([^{}]*)\}/g)) for (const c of m[2].split('|')) { const k = c.split('=')[0]; if (m[1].includes('.')) reads(m[1], k === '*' ? null : k, where); } });
        const run = (a, where) => actions(a, x => {
            if (x.setFlag) sets(x.setFlag.name, x.setFlag.value, where);
            if (x.saveFlag) sets(x.saveFlag, undefined, where);
            if (x.flag) sets(x.flag.name, undefined, where);
            if (x.say) spoken(x.say, where);
        });
        for (const r of scr.reactions || []) {
            const where = `${id}: on ${r.on}`;
            spoken(r.lines, where); spoken(r.followUp?.say, where); walkCond(r.when, where); run(r.do, where);
            if (r.flag) sets(r.flag.name, undefined, where);
        }
        for (const [who, entries] of Object.entries(scr.talk || {})) for (const e of entries) { walkCond(e.when, `${id}: talking to ${who}`); spoken(e.say, `${id}: talking to ${who}`); }
        // What a step's actions teach: an ability brings the Control it needs with it (Story._learn).
        const teach = (a, where, step) => actions(a, x => {
            if (x.setElement) els[x.setElement.el].state = x.setElement.state;
            for (const l of list(x.lend)) {
                if (!ABILITIES[l]) bad.push(`${where}: lends "${l}", which is no ability`);
                else if (known.has(l)) bad.push(`${where}: lends ${l}, taught already at ${known.get(l)}`);
            }
            const learned = [...list(x.learn).map(l => [l, true]), ...(x.setFlag && /^learned\./.test(x.setFlag.name) ? [[x.setFlag.name.slice(8), false]] : [])];
            for (const [l, brings] of learned) {
                const A = ABILITIES[l];
                if (!A) { bad.push(`${where}: teaches "${l}", which is no ability`); continue; }
                if (id !== 'rotunda' && known.has(l)) bad.push(`${where}: teaches ${l} again (first at ${known.get(l)})`);
                if (!known.has(l)) { known.set(l, where); step?.teaches.push(l); }
                for (const h of [els, best]) if (brings && A.control && level(A.needs[0], 'control', h) < A.control) h[A.needs[0]].control = (A.control - 1) / 10 + 0.001;
            }
        });
        for (const s of steps) {
            const where = `${id}: ${s.id}`, row = { scene: id, step: s.id, objective: s.objective || '', teaches: [], lends: [], can: [...known.keys()] };
            table.push(row);
            // Before it begins, has something else already done what it asks for?
            const goal = c => !c ? null : c.level ? c.level : [...(c.all || []), ...(c.any || [])].map(goal).find(Boolean) || null;
            const g = s.objective && (goal(s.until) || goal(s.ends?.[0]?.when));
            const counts = JSON.stringify([s.until, s.ends?.[0]?.when] ).includes('"count"'), soft = (s.ends || []).length > 1;      // it also asks for something done here; or the player may walk on
            if (g && !counts) for (const [h, who] of [[els, 'any hero'], [best, 'a careful hero']]) if (level(g.el, g.track, h) >= (g.atLeast ?? 1) && !(soft && h === best)) { bad.push(`${where}: practice until ${g.el} ${g.track || 'control'} ${g.atLeast}, but ${who} arrives with ${level(g.el, g.track, h)}: it is over before it starts`); break; }
            spoken(s.say, where);
            for (const x of [...(s.waiting || []), ...(s.ends || []), ...(s.choices || []), s.then || {}]) spoken(x.say, where);
            walkCond(s.until, where);
            for (const x of [...(s.waiting || []), ...(s.ends || [])]) walkCond(x.when, where);
            for (const a of [s.do, s.then?.do, ...[...(s.waiting || []), ...(s.ends || []), ...(s.choices || [])].map(x => x.do)]) { run(a, where); teach(a, where, row); actions(a, x => row.lends.push(...list(x.lend))); }
            for (const c of s.choices || []) if (c.flag) sets(c.flag.name, c.flag.value ?? true, where);
            // What it grants: whatever everybody gets, and the most that one way through it gives.
            const gives = a => { const t = {}; actions(a, x => { if (x.grant) t[x.grant.el + '.' + x.grant.track] = (t[x.grant.el + '.' + x.grant.track] || 0) + x.grant.amount; }); return t; };
            const most = {}; for (const e of [...(s.ends || []), ...(s.choices || [])]) for (const [k, v] of Object.entries(gives(e.do))) most[k] = Math.max(most[k] || 0, v);
            for (const [k, v] of [...Object.entries(gives(s.do)), ...Object.entries(gives(s.then?.do))]) { const [el, tr] = k.split('.'); els[el][tr] += v; best[el][tr] += v; }
            for (const [k, v] of Object.entries(most)) { const [el, tr] = k.split('.'); best[el][tr] += v; }
            if (g) for (const h of [els, best]) h[g.el][g.track || 'control'] = Math.max(h[g.el][g.track || 'control'], ((g.atLeast ?? 1) - 1) / 10 + 0.001);
        }
    }

    // ---- everybody else who reads or sets a flag ----
    const entries = (o, where) => { for (const [who, es] of Object.entries(o)) for (const e of list(es)) walkCond(e?.when, `${where} ${who}`); };
    entries(NAMED, 'talk.js: talking to'); entries(NEWS, 'talk.js: news in'); entries(HOME, 'talk.js: home');
    for (const [road, r] of Object.entries(ROADS)) showWhen(r.open, `world.js: the road ${road}`);
    const files = []; (function dir(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? dir(path.join(d, f.name)) : f.name.endsWith('.js') && files.push(path.join(d, f.name)); })(path.join(ROOT, 'src'));
    for (const f of files) {
        if (/src\/(training|data)\//.test(f)) continue;
        const t = fs.readFileSync(f, 'utf8'), name = path.relative(ROOT, f);
        for (const m of t.matchAll(/flags(?:\.(\w+)|\[['"]([\w.]+)['"]\])\s*(=(?!=)|\?\?=|\|\|=)?/g)) m[3] ? sets(m[1] || m[2], undefined, name) : reads(m[1] || m[2], null, name);
        // The epilogue reads its copy as f['name'] === 'value' (and f.charm).
        if (/ui\/Ending\.js$/.test(f)) for (const m of t.matchAll(/\bf(?:\.(\w+)|\[['"]([\w.]+)['"]\])(?:\s*===\s*'([^']*)')?/g)) reads(m[1] || m[2], m[3], name);
        for (const m of t.matchAll(/['"]((?:destroyed|learned)\.)['"]\s*\+/g)) sets(m[1] + '*', undefined, name);
    }
    const setTo = name => set.get(name) || [...set].find(([k]) => k.endsWith('*') && name.startsWith(k.slice(0, -1)))?.[1];
    for (const r of read) {
        const s = setTo(r.name);
        if (!s) bad.push(`${r.where}: reads the flag "${r.name}", which nothing sets`);
        // ('0' is what an unset flag reads as in a line: "{camp.answer|0=|*=We’ve met.}")
        else if (r.is && r.is !== 'null' && r.is !== '0' && !s.has('*') && !s.has(r.is) && !(r.is === 'true' && s.has('true'))) bad.push(`${r.where}: waits for ${r.name} to be "${r.is}"; it is only ever ${[...s.keys()].map(k => `"${k}"`).join(', ')}`);
    }
    const isRead = new Set(read.map(r => r.name));
    const unread = [...set].filter(([k]) => !isRead.has(k) && !k.endsWith('*') && !UNREAD_OK.has(k) && !/^learned\./.test(k)).map(([k, v]) => [k, [...v.values()][0], [...v.keys()]]);
    return { bad: [...new Set(bad)], unread, table, known };
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
    const { bad, unread, table } = check();
    if (process.argv.includes('--table')) for (const r of table) console.log(`${(r.scene + ':' + r.step).padEnd(22)} ${r.objective || '·'}${r.lends.length ? '  [lent: ' + r.lends.join(', ') + ']' : ''}${r.teaches.length ? '  [+ ' + r.teaches.join(', ') + ']' : ''}`);
    if (unread.length) { console.log(`${unread.length} flags the story sets and nobody reads:`); for (const [k, where, vals] of unread) console.log(`  ·  ${k} (${vals.join(' / ')}) set at ${where}`); }
    for (const b of bad) console.log('  FAIL ' + b);
    console.log(bad.length ? `STORY GRAPH FAIL: ${bad.length}` : `STORY GRAPH OK: ${table.length} beats in ${ORDER.length} scenes`);
    process.exit(bad.length ? 1 : 0);
}
