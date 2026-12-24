// ============================================================
// SALTMERE — Act II: the sea wall at spring tide (scenes/saltmere.json)
//
//   1. arriving from the cistern: Cael leads down to Lowtown, Bram follows;
//      the Tide-Regent is at her wall, not her council house
//   2. Oriel and the Tidekeepers: the wall's stone split; your answer remembered
//   3. the spring tide: the sea rises, and Lowtown (below it) fills through the
//      gap; the wall keeps the sea out everywhere else
//   4. a stone set on each of the three sockets: the wall closes itself, the
//      flood drains, and it's care (late: Lowtown wet, remembered)
//   5. the Tidestone: cracked on purpose, the same hand; who told Nerys
//   6. the tide turns; the Regent home; the wall stays closed on the next visit
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/saltmere.js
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

    // Lesson II told; arriving from the cistern.
    await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
    await ev(() => localStorage.clear());
    await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
    await ev(() => { const f = __EL.prog.flags; Object.assign(f, { lesson1: { outcome: 'quiet' }, prologue: 'done', 'act1.mill': 'done', 'act1.yard': 'done', 'act1.ruin': 'done', 'bram.joined': 'welcome', lesson2: 'done' }); __EL.prog.setState('earth', 'trained'); __EL.prog.setState('water', 'trained'); __EL.prog._save(); __EL.travel('saltmere', 'from_cistern'); });
    await page.waitForFunction(() => window.__EL?.mode === 'saltmere' && window.__EL?.ready, null, { timeout: 90000 });
    await page.waitForTimeout(1200);
    await ev(() => {
        window.__W = async ms => { const g = () => window.__EL?.particles?.t ?? 1e9, g0 = g(), t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 50))); while (performance.now() - t0 < ms || ((g() - g0) * 1000 < ms && performance.now() - t0 < ms * 12)); };
        window.__skip = async until => { for (let i = 0; i < 200 && !until(); i++) { __EL.hud.skipLine = true; await __W(120); } };
        window.__at = (x, z) => { const B = __EL.player.body, T = __EL.world.terrain; B.position.set(x, T.height(x, z) + 0.6, z); B.velocity.set(0, 0, 0); };
        window.__lvl = id => __EL.world.objects.get(id).water.level;
    });

    const arrive = await ev(async () => {
        await __W(500);
        const o = __EL.world.objects;
        return { step: __EL.story.step, cael: o.get('Cael')?.npc.role, bram: o.get('Bram')?.npc.role, regentHome: o.has('Oriel') && __EL.world.signal('Oriel', 'visible'), regentWall: o.has('Oriel_Wall'), objective: document.querySelector('#hud-objective .text')?.textContent };
    });
    check(arrive.step === 'shore' && arrive.cael === 'lead' && arrive.bram === 'follow' && !arrive.regentHome && arrive.regentWall && /Lowtown/.test(arrive.objective || ''),
        `arriving: Cael leads down to Lowtown, Bram follows; the Regent is at her wall (${JSON.stringify(arrive)})`);

    const wall = await ev(async () => {
        __at(-56, -3); await __W(1500);
        const at = __EL.story.step;
        await __skip(() => __EL.story.choosing);
        __EL.story.choose(1);
        await __skip(() => __EL.story.step === 'tide');
        return { at, offer: __EL.prog.flags['saltmere.offer'], step: __EL.story.step, sea: __lvl('Sea'), low: __lvl('Lowtown_Flood'), dryFloor: __EL.world.waters.depth(-66, -2) };
    });
    check(wall.at === 'wall' && wall.offer === 'doubt' && wall.step === 'tide' && wall.dryFloor === 0,
        `at the wall: Oriel and the Tidekeepers; your answer remembered; Lowtown dry before the tide (${JSON.stringify(wall)})`);

    // The camera: a drag on Lowtown's dry floor (its flood water hidden under it) or on
    // the far sea turns the view; it doesn't start a stream.
    const drag = async (yaw, pitch) => {
        await ev(([yaw, pitch]) => { __EL.cam.yaw = yaw; __EL.cam.pitch = pitch; }, [yaw, pitch]); await page.waitForTimeout(500);
        const y0 = await ev(() => __EL.cam.yaw);
        await page.mouse.move(600, 260); await page.mouse.down(); await page.waitForTimeout(80);   // above the dialogue box
        const took = await ev(() => __EL.intent.state);
        for (let i = 1; i <= 8; i++) { await page.mouse.move(600 + i * 20, 260); await page.waitForTimeout(30); }
        await page.mouse.up(); await page.waitForTimeout(300);
        return ev(([y0, took]) => ({ took, turned: +Math.abs(__EL.cam.yaw - y0).toFixed(2), stream: !!__EL.water.stream }), [y0, took]);
    };
    // Lowtown's dry floor, pressed where nothing stands: no stream from the water hidden under it.
    const floor = await ev(async () => {
        __at(-56, -3); __EL.cam.yaw = Math.PI; __EL.cam.pitch = 0.38; await __W(800);
        const I = __EL.intent, out = [];
        for (const [x, z] of [[-66, 2], [-50, 3], [-60, 6], [-70, -4]]) {
            const q = new __EL.THREE.Vector3(x, __EL.world.terrain.height(x, z), z).project(__EL.cam.cam);
            if (q.z > 1 || Math.abs(q.x) > 0.95 || Math.abs(q.y) > 0.95) continue;
            const sx = (q.x + 1) / 2 * innerWidth, sy = (1 - q.y) / 2 * innerHeight;
            I.press(sx, sy); out.push(I.state); I._cancel?.(); __EL.water.collapse();
        }
        return { pressed: out.length, streams: out.filter(s => s === 'stream').length };
    });
    await ev(() => __at(-48, 10));
    const sea = await drag(Math.PI, 0.2);                 // out over the wall to the sea
    check(floor.pressed >= 2 && floor.streams === 0 && sea.turned > 0.1 && !sea.stream,
        `pressing Lowtown's dry floor starts no stream from the water under it, and dragging on the far sea turns the camera (${JSON.stringify({ floor, sea })})`);

    // The truce: at the wall, wild creatures leave you to it; brought right up to you, they back off and don't bite.
    const truce = await ev(async () => {
        __at(-56, -3);
        // A hero strong enough for the coast's creatures (the save is a fresh one): let the waiting groups come.
        __EL.creatures.tier = 4; for (const g of __EL.world.creatureGroups) if (g.waiting) { g.waiting = false; g.spawned = false; }
        await __W(600);
        const C = __EL.creatures.all.filter(c => c.state !== 'dead' && !c.gone);
        const h = __EL.player.body.position;
        C.forEach((c, i) => { c.body.position.set(h.x + 2 + i, h.y + 0.5, h.z + 1.5); c.body.velocity.set(0, 0, 0); c.engaged = true; c.group.engaged = true; });
        const hp = __EL.vitals.health, d0 = C.map(c => Math.hypot(c.pos.x - h.x, c.pos.z - h.z));
        const t0 = __EL.story.time; while (__EL.story.time - t0 < 6) await __W(250);
        return { n: C.length, kinds: [...new Set(C.map(c => c.group.item.species))], hurt: +(hp - __EL.vitals.health).toFixed(1), engaged: C.filter(c => c.engaged).length,
                 away: C.filter((c, i) => Math.hypot(c.pos.x - h.x, c.pos.z - h.z) > d0[i] + 1).length, truce: !!__EL.creatures.truce };
    });
    check(truce.n > 0 && truce.truce && truce.hurt === 0 && truce.engaged === 0 && truce.away >= Math.ceil(truce.n / 2),
        `the truce: during the task, wild creatures brought right up to you back off and don't attack (${JSON.stringify(truce)})`);

    // Wait out the tide a while (in game time): the sea rises everywhere; Lowtown fills through the gap.
    const tide = await ev(async () => {
        __at(-48, 0); for (let i = 0; i < 600 && __EL.story.t < 62; i++) await __W(500);
        const T = __EL.world.terrain;
        return { sea: +__lvl('Sea').toFixed(2), west: +__lvl('Sea_West').toFixed(2), low: +__lvl('Lowtown_Flood').toFixed(2), floor: +T.height(-66, -2).toFixed(2), berm: +T.height(-70, 14).toFixed(2), gap: +T.height(-58, 14).toFixed(2), wet: +__EL.world.waters.depth(-66, -2).toFixed(2), said: document.querySelector('#hud-say .line')?.textContent };
    });
    check(tide.sea > 1.6 && tide.west === tide.sea && tide.low > tide.floor && tide.berm > tide.sea + 0.8 && tide.gap < tide.sea && tide.wet > 0,
        `the spring tide: the sea rises; Lowtown fills through the gap, and the berm stands above it (${JSON.stringify(tide)})`);

    const seal = await ev(async () => {
        const plates = [1, 2, 3].map(i => __EL.world.objects.get('Breach_Socket_' + i).plate);
        const stones = __EL.world.rocks.filter(e => /^Breach_Stone_/.test(e.id || ''));
        const ids = stones.map(s => s.id);
        plates.forEach((p, i) => { const b = stones[i].body; b.position.set(p.pos.x, p.top + 0.5, p.pos.z); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); });
        await __W(2500);
        const weighted = plates.map(p => !!p.weighted);
        // The stones aren't enough: it waits for the wheel. A wave swept at the flood drives it back a while.
        const at = __EL.story.step, early = __EL.world.signal('Breach_Seal', 'visible'), low0 = __lvl('Lowtown_Flood');
        await __skip(() => !__EL.story.talking);
        const EV = (await import('/src/core/EventBus.js')).EV; { const { x, y, z } = __EL.player.position; __EL.EventBus.emit(EV.COMBO, { kind: 'wave', cause: 'player', x, y, z, dx: 0, dz: 1, reach: 8 }); } await __W(5000);
        const low1 = __lvl('Lowtown_Flood');
        // Then water on the wheel, from the trough beside it.
        const w = __EL.world.objects.get('Wall_Wheel').item, trough = [...__EL.interactables.things].find(t => t.id === 'Wall_Trough');
        __at(-53.5, 6.5); __EL.cam.yaw = Math.PI - 0.43; __EL.cam.pitch = 0.2; await __W(1200);
        const aim = { began: __EL.water.beginStream(trough), at: null };
        for (let k = 0; k < 30 && !__EL.world.signal('Wall_Wheel', 'spun'); k++) { const q = new __EL.THREE.Vector3(w.x, w.y, w.z).project(__EL.cam.cam); __EL.water.aimStream((q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight); await __W(500); }
        aim.at = __EL.water.stream?.target.toArray().map(v => +v.toFixed(1)); __EL.water.endStream?.();
        const spun = __EL.world.signal('Wall_Wheel', 'spun');
        await __skip(() => __EL.story.step === 'stone');
        const t0 = __EL.story.time; for (let i = 0; i < 400 && __EL.story.time - t0 < 27; i++) await __W(500);
        return { ids, weighted, at, early, spun, aim, wave: [+low0.toFixed(2), +low1.toFixed(2)], flag: __EL.prog.flags['saltmere.wall'], seal: __EL.world.signal('Breach_Seal', 'visible'), low: +__lvl('Lowtown_Flood').toFixed(2), wet: __EL.world.waters.depth(-66, -2), care: __EL.ledger.get('care'), step: __EL.story.step };
    });
    check(seal.at === 'wheel' && !seal.early && seal.spun && seal.wave[1] < seal.wave[0] - 0.2, `the wall has its stones and still stands open: it takes a stream on its wheel; a wave drives the flood back (${JSON.stringify({ at: seal.at, spun: seal.spun, aim: seal.aim, wave: seal.wave })})`);
    check(seal.weighted.every(Boolean) && seal.flag === 'wet' && seal.seal && seal.wet === 0 && seal.care > 0 && seal.step === 'stone',
        `a stone on each socket and the wheel turned: the wall closes and the flood drains; late, so Lowtown got wet, and it's remembered (${JSON.stringify(seal)})`);

    const marks = await ev(async () => {
        __at(-62, 9); await __W(800);
        [...__EL.interactables.things].find(t => t.id === 'Tidestone').use(); await __W(800);
        await __skip(() => __EL.story.choosing);
        const at = __EL.story.step;
        __EL.story.choose(2);
        await __skip(() => __EL.story.step === 'done' || __EL.prog.flags['act2.saltmere'] === 'done');
        return { at, told: __EL.prog.flags['saltmere.told'], act: __EL.prog.flags['act2.saltmere'], away: __EL.prog.flags['saltmere.away'] };
    });
    const after = await ev(() => ({ truce: __EL.creatures.truce }));
    check(after.truce === null, `the task done, the truce is over (${JSON.stringify(after)})`);
    check(marks.at === 'marks' && marks.told === 'asked' && marks.act === 'done' && !marks.away,
        `the Tidestone was cut on purpose, the same hand; Nerys says who told her; the tide turns and Saltmere's chapter is told (${JSON.stringify(marks)})`);

    // Come back: the wall stays closed, the Regent is home, the story doesn't run again.
    await ev(() => { __EL.prog._save(); __EL.travel('saltmere', 'from_cistern'); });
    await page.waitForFunction(() => window.__EL?.mode === 'saltmere' && window.__EL?.ready, null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    const back = await ev(() => ({ seal: __EL.world.signal('Breach_Seal', 'visible'), home: __EL.world.objects.has('Oriel'), wallRegent: __EL.world.objects.has('Oriel_Wall'), story: __EL.story?.step ?? null, low: __EL.world.objects.get('Lowtown_Flood').water.level }));
    check(back.seal && back.home && !back.wallRegent && (!back.story || back.story === 'done') && back.low < 1,
        `the next visit: the wall stays closed, the Regent is home, Lowtown dry (${JSON.stringify(back)})`);

    check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await browser.close();
    console.log(pass.map(p => '  ok   ' + p).join('\n'));
    if (fail.length) { console.log(fail.map(p => '  FAIL ' + p).join('\n')); console.log('SALTMERE FAIL'); process.exit(1); }
    console.log('SALTMERE PASS');
})();
