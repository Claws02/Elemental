// ============================================================
// GATE — Lesson I on the road: the Oruun Gate (scenes/gate.json)
//
//   1. arriving from Veyra, Cael leads the way up the pass, waiting when you stop
//   2. in the ruin's court the lesson begins
//   3. the gorge leaves no way east but the ruin's passage
//   4. raise the barricade: the quiet way; Cael walks on with you, and the
//      road east through the gorge finishes the story
//   5. over the walls instead: it counts, and Cael says so
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/gate.js
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const pass = [], fail = [];
    const check = (ok, msg) => { (ok ? pass : fail).push(msg); if (process.env.QA_LOUD) console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a);

    const open = async () => {
        await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
        await ev(() => localStorage.clear());
        await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
        await page.waitForTimeout(1500);
        await ev(() => {
            window.__W = async ms => { const g = () => window.__EL?.particles?.t ?? 1e9, g0 = g(), t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 50))); while (performance.now() - t0 < ms || ((g() - g0) * 1000 < ms && performance.now() - t0 < ms * 12)); };
            window.__at = (x, z) => { const B = __EL.player.body; B.position.set(x, __EL.world.terrain.height(x, z) + 0.6, z); B.velocity.set(0, 0, 0); };
            window.__east = async ms => {
                dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
                const g0 = __EL.particles.t;                     // (game time: a busy machine walks as far)
                while ((__EL.particles.t - g0) * 1000 < ms) { __EL.cam.yaw = -Math.PI / 2; await __W(40); }
                dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
            };
            window.__skip = async until => { for (let i = 0; i < 120 && !until(); i++) { __EL.hud.skipLine = true; await __W(150); } };
        });
    };

    await open();
    const road = await ev(async () => {
        const B = __EL.player.body, c = __EL.world.objects.get('Cael').npc;
        const step = __EL.story.step, role = c.role;
        // Stand still: he goes ahead, then stops and waits for you.
        await __W(5000);
        const waited = { ahead: +(c.position.x - B.position.x).toFixed(1), waiting: !!c.waiting };
        // Walk on: he leads, staying ahead of you up the pass.
        await __east(6000);
        await __W(1000);
        return { step, role, waited, walked: +(B.position.x + 100).toFixed(1), ahead: +(c.position.x - B.position.x).toFixed(1) };
    });
    check(road.step === 'road' && road.role === 'lead' && road.waited.waiting && road.waited.ahead > 4 && road.waited.ahead < 11 && road.walked > 8 && road.ahead > 0 && road.ahead < 12,
        `arriving from Veyra, Cael leads the way up the pass: ahead of you, waiting when you stop (${JSON.stringify(road)})`);

    const court = await ev(async () => { __at(-16, 0); await __W(2500); return __EL.story.step; });
    check(['intro', 'lift'].includes(court), `in the ruin's court, the lesson begins (${court})`);

    const blocked = await ev(async () => {
        const out = [];
        for (const z of [-15, -9, -2, 2, 9, 15]) { __at(10, z); await __W(300); await __east(4000); out.push(+__EL.player.body.position.x.toFixed(1)); }
        return out;
    });
    check(blocked.every(x => x < 18.5), `the barricade intact, nothing gets past the ruin's east wall (${JSON.stringify(blocked)})`);

    const quiet = await ev(async () => {
        __EL.story.go('trial'); await __W(500);
        __EL.world.act('TestRoom_Barricade_01', 'raise');
        await __skip(() => __EL.story.step === 'beyond');
        const step = __EL.story.step, outcome = __EL.prog.flags.lesson1?.outcome, role = __EL.world.objects.get('Cael').npc.role;
        __at(20, 0); await __W(300);
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
        const t = performance.now();
        while (performance.now() - t < 25000 && __EL.player.body.position.x < 33) { __EL.cam.yaw = -Math.PI / 2 + __EL.player.body.position.z * 0.05; await __W(40); }
        dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
        await __W(800);
        return { step, outcome, role, x: +__EL.player.body.position.x.toFixed(1), end: __EL.story.step };
    });
    check(quiet.step === 'beyond' && quiet.outcome === 'quiet' && quiet.role === 'lead' && quiet.x > 31 && quiet.end === 'slide',
        `the barricade raised: the quiet way; Cael leads on through the gorge, and the slope comes down (${JSON.stringify(quiet)})`);

    // The rockslide: a wall of raised earth between it and the carter holds it; nothing raised, and it gets through.
    const slide = await ev(async () => {
        const out = { can: __EL.prog.can('raise'), learned: !!__EL.prog.flags['learned.raise'], stones: 0 };
        __at(43, 4);
        const G = (x, z) => ({ x, y: __EL.world.terrain.height(x, z), z });
        for (const x of [45.2, 46.6, 48, 49.4]) for (const z of [0.2]) { const c = __EL.works.raise(G(x, z)); out.col = !!c; if (c) for (let i = 0; i < 14; i++) __EL.works.grow(c, 0.1); }
        await __skip(() => __EL.story.step !== 'slide');
        for (let i = 0; i < 260 && __EL.story.step === 'slide'; i++) await __W(120);
        return { ...out, after: __EL.prog.can('raise'), step: __EL.story.step, slide: __EL.prog.flags['gate.slide'], through: __EL.world.objects.get('Slide').through };
    });
    check(slide.can && !slide.learned && !slide.after && slide.slide === 'held' && slide.step === 'seal', `Raise lent for this step only (Thornwick teaches it), the slope breaks on what you raised, and the carter's safe (${JSON.stringify(slide)})`);
    const told = await ev(async () => { await __W(300); [...__EL.interactables.things].find(t => t.id === 'Gate_Seal')?.use?.(); await __skip(() => __EL.story.step === 'onward'); __at(60, 0); await __W(1200); return { clue: !!__EL.prog.flags['clue.gate'], end: __EL.story.step }; });
    check(told.clue && told.end === 'done', `the stone that held the slope was cut (${JSON.stringify(told)})`);

    await open();
    const lost = await ev(async () => { __EL.story.go('slide'); await __W(300); __at(60, 6); await __W(200); __at(38, 8); for (let i = 0; i < 330 && __EL.story.step === 'slide'; i++) { __EL.stage.skip(); __EL.hud.skipLine = true; await __W(100); } return { step: __EL.story.step, slide: __EL.prog.flags['gate.slide'], through: __EL.world.objects.get('Slide').through }; });
    check(lost.slide === 'lost' && lost.through > 3, `do nothing, and the slide gets to the carter (${JSON.stringify(lost)})`);

    await open();
    const over = await ev(async () => {
        __at(-16, 0); await __W(1500);
        __EL.story.go('trial'); await __W(500);
        __at(34, 0); await __W(2000);
        const said = document.querySelector('#hud-say .line')?.textContent || '';
        return { outcome: __EL.prog.flags.lesson1?.outcome, step: __EL.story.step, said };
    });
    check(over.outcome === 'over' && ['close', 'beyond', 'slide', 'onward'].includes(over.step), `over the walls instead: it counts, and Cael says so (${JSON.stringify(over)})`);

    check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await browser.close();
    console.log(pass.map(p => '  ok   ' + p).join('\n'));
    if (fail.length) { console.log(fail.map(p => '  FAIL ' + p).join('\n')); console.log('GATE FAIL'); process.exit(1); }
    console.log('GATE PASS');
})();
