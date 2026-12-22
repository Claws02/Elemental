// ============================================================
// CAMPAIGN — what the chapter probes share (emberwall, skyreach, halcyra, glass, ending)
//
// open(scene, flags, { els, at })   the game at `scene`, the story as far on as `flags` say
// goTo(x, z)                        the hero put down there, on the ground
// at(step) / until(fn, ms)          waits; dialogue and camera shots are skipped along the way
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const TRAINED = { state: 'trained', power: 0.4, control: 0.5 };

/** Everything the story has told by the time it leaves the Cold Forge. */
const PAST = { prologue: 'done', 'veyra.tone': 'earnest', 'veyra.stone': 'asked', 'veyra.fire': 'some', 'bram.barn': 'saved', charm: 'refused', lesson1: { outcome: 'quiet' }, 'act1.ruin': 'done', 'act1.mill': 'done', 'act1.yard': 'done',
    lesson2: 'done', 'act2.saltmere': 'done', 'saltmere.wall': 'held', lesson3: 'done', 'learned.pull': true, 'learned.raise': true, 'learned.catch': true, 'learned.orb': true, 'learned.wave': true };

async function campaign(name) {
    const exe = process.env.CHROMIUM_PATH || undefined;
    const browser = await chromium.launch({ ...(exe && fs.existsSync(exe) ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 760, height: 460 } });
    const errors = [], pass = [], fail = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const ev = (fn, a) => page.evaluate(fn, a);
    const Q = {
        page, ev, errors,
        check: (ok, msg) => { (ok ? pass : fail).push(msg); console.log((ok ? '  ok   ' : '  FAIL ') + msg); },
        wait: ms => page.waitForTimeout(ms),
        until: (fn, ms = 30000, a) => page.waitForFunction(fn, a, { timeout: ms, polling: 100 }).then(() => true).catch(() => false),
        async open(scene, flags = {}, { els = {}, at = 'start', ledger = null } = {}) {
            await page.goto(`${BASE}?scene=village`, { waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
            await ev(([flags, els, ledger, scene, at]) => {
                Object.assign(__EL.session.work.progress.flags, flags);
                Object.assign(__EL.prog.flags, flags);
                Object.assign(__EL.prog.els, els);
                __EL.session.work.progress.els = __EL.prog.els;
                if (ledger) Object.assign(__EL.session.work.ledger, ledger);
                __EL.travel(scene, at);
            }, [{ ...PAST, ...flags }, { earth: { ...TRAINED }, water: { ...TRAINED }, fire: { ...TRAINED }, ...els }, ledger, scene, at]);
            await page.waitForFunction(s => window.__EL?.mode === s && window.__EL?.ready, scene, { timeout: 90000 });
            await ev(() => {
                // Game time, never less than real time (CI runs the game slower than the clock).
                window.__W = async ms => { const g0 = __EL.particles.t, t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 50))); while (performance.now() - t0 < ms || ((__EL.particles.t - g0) * 1000 < ms && performance.now() - t0 < ms * 12)); };
                clearInterval(window.__sk);
                window.__log = [];
                window.__sk = setInterval(() => {
                    const E = window.__EL; if (!E?.story) return;
                    E.stage.skip(); if (E.story.talking) E.hud.skipLine = true;
                    if (__log.at(-1) !== E.story.step) __log.push(E.story.step);
                }, 60);
            });
        },
        goTo: (x, z, up = 0.6) => ev(([x, z, up]) => { const b = __EL.player.body; b.position.set(x, (__EL.world.terrain ? __EL.world.terrain.height(x, z) : 0) + up, z); b.velocity.set(0, 0, 0); }, [x, z, up]),
        near: (id, dx = 0, dz = 2) => ev(([id, dx, dz]) => { const o = __EL.world.objects.get(id), p = o.npc?.position || o.mesh.position, x = p.x + dx, z = p.z + dz, b = __EL.player.body; b.position.set(x, __EL.world.terrain.height(x, z) + 0.6, z); b.velocity.set(0, 0, 0); }, [id, dx, dz]),
        at: (step, ms = 30000) => page.waitForFunction(s => [].concat(s).includes(window.__EL?.story?.step), step, { timeout: ms, polling: 80 }).then(() => true).catch(() => false),
        /** Wait for a step's choice, then pick `i`. */
        async choose(step, i = 0, ms = 30000) {
            const ok = await page.waitForFunction(s => __EL.story.step === s && !!__EL.story.choosing, step, { timeout: ms, polling: 80 }).then(() => true).catch(() => false);
            if (ok) await ev(i => __EL.story.choose(i), i); else console.log('  debug: wanted', step, 'at', await ev(() => [__EL.story.step, __EL.story.t, __EL.story.talking]));
            return ok;
        },
        touch: id => ev(id => { const t = [...__EL.interactables.things].find(t => t.id === id); t?.use?.(); return !!t; }, id),
        flags: (...names) => ev(names => Object.fromEntries(names.map(n => [n, __EL.prog.flags[n] ?? null])), names),
        async done() {
            Q.check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
            await browser.close();
            console.log(`${name.toUpperCase()} ${fail.length ? 'FAIL' : 'PASS'} (${pass.length}/${pass.length + fail.length})`);
            process.exit(fail.length ? 1 : 0);
        },
    };
    return Q;
}
module.exports = { campaign, TRAINED, PAST };
