// ============================================================
// MOVES — the elements as ways of moving, and the combos, by touch
// (scenes/village.json, flat, the courtyard; the water in saltmere.json).
//
//   1. a jump in the air is a vault, straight into a glide, once a flight
//   2. a hold at the feet while running is Earth Surf; it is faster, and ends with the finger
//   3. a swipe from the feet with Fire in hand is a dash; it waits before the next
//   4. in the air, a hold on the ground is a slam: things are thrown, the hero unhurt
//   5. jumping off a rising column launches
//   6. a circle round the hero is a cyclone: it gathers, then throws
//   7. an orb touched to Air is a spear: it freezes what it goes through
//   8. a stream and two fingers off the water: a wave that puts out a fire
//   9. water on fire makes steam that blinds; fire on mud makes a wall
//  10. Tide-Slide: over deep water, on top of it
//  11. a caught stone hits harder; a surge warns before it comes
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/moves.js
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 900, height: 560 }, hasTouch: true });
    const errors = [], pass = [], fail = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const check = (ok, msg) => { (ok ? pass : fail).push(msg); console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a);
    const boot = async scene => {
        await page.goto(`${BASE}?scene=${scene}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 60000 });
        await page.waitForTimeout(1000);
        await ev(() => {
            const el = document.getElementById('game'), E = __EL;
            window.__t = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: id === 1 }));
            // Game time, never less than real time (CI runs the game slower than the clock).
                window.__W = async ms => { const g0 = __EL.particles.t, t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 50))); while (performance.now() - t0 < ms || ((__EL.particles.t - g0) * 1000 < ms && performance.now() - t0 < ms * 12)); };
            window.__until = async (f, ms = 5000) => { const t0 = performance.now(), g0 = __EL.particles.t; while (performance.now() - t0 < ms || ((__EL.particles.t - g0) * 1000 < ms && performance.now() - t0 < ms * 12)) { if (f()) return true; await __W(25); } return !!f(); };
            window.__key = (c, on = true) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c }));
            window.__place = async (x, z, y = 0.6) => { const b = E.player.body; b.position.set(x, y, z); b.velocity.set(0, 0, 0); E.cam.yaw = 0; E.cam.pitch = 0.42; await __until(() => E.player.grounded && Math.abs(b.velocity.y) < 0.3, 3000); await __W(500); };
            window.__px = (x, y, z) => { const q = new E.THREE.Vector3(x, y, z).project(E.cam.cam || E.cam.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
            window.__seen = {}; E.EventBus.on('*', e => { (__seen[e.type + (e.kind ? ':' + e.kind : '')] ||= []).push(e); });
        });
    };
    await boot('village');

    // 1 · vault
    const vault = await ev(async () => {
        await __place(-14, 14);
        const b = __EL.player.body, y0 = b.position.y;
        __EL.player.jump();
        await __until(() => __EL.player.sinceGround > 0.24, 1500);
        const y1 = b.position.y; __EL.player.jump();
        let top = y1; const g = await __until(() => { top = Math.max(top, b.position.y); return __EL.player.gliding; }, 3000);
        __EL.player.jump();                                   // a second one does nothing
        const n = __EL.moves.count.vault;
        await __until(() => __EL.player.grounded, 6000);
        return { hop: +(top - y0).toFixed(2), g, n, hp: __EL.vitals.health };
    });
    check(vault.hop > 1.9 && vault.g && vault.n === 1, `a jump in the air is a vault, into a glide, once (${JSON.stringify(vault)})`);

    // 2 · surf
    const surf = await ev(async () => {
        await __place(-14, 16);
        __key('KeyW'); __key('ShiftLeft');
        await __until(() => __EL.player.speed > 6, 2500);
        const v0 = __EL.player.speed, p = __EL.player.position, [x, y] = __px(p.x, p.y, p.z + 0.9);
        __t('pointerdown', 1, x, Math.min(y, innerHeight - 6));
        const on = await __until(() => __EL.moves.surfing, 2500);
        let v1 = 0; await __until(() => { v1 = Math.max(v1, __EL.player.speed); return v1 > 9; }, 900);
        const stance = __EL.player.stance;
        __t('pointerup', 1, x, y); await __W(200);
        const off = !__EL.moves.surfing; __key('KeyW', false); __key('ShiftLeft', false);
        return { on, v0: +v0.toFixed(1), v1: +v1.toFixed(1), stance, off };
    });
    check(surf.on && surf.v1 > surf.v0 * 1.25 && surf.off && surf.stance === 'surf', `a hold at the feet on the run is a surf: faster, and over with the finger (${JSON.stringify(surf)})`);

    // 3 · dash
    const dash = await ev(async () => {
        await __place(-14, 16);
        __EL.intent.element = 'fire';
        const b = __EL.player.body, z0 = b.position.z, p = __EL.player.position, [x, y] = __px(p.x, p.y, p.z + 0.5), yaw = __EL.cam.yaw;
        __EL.player.facing = Math.PI;
        // (it spins rather than sleeps: a slow frame in the middle would make a quick swipe a slow drag)
        const swipe = async () => { __t('pointerdown', 1, x, y); for (let i = 1; i < 4; i++) { const t = performance.now(); while (performance.now() - t < 12); __t('pointermove', 1, x, y + i * 24); } __t('pointerup', 1, x, y + 90); };
        await swipe();
        await __W(900);
        const d = z0 - b.position.z, n = __EL.moves.count.dash;
        __EL.intent.element = 'fire'; await swipe(); await __W(100);
        return { d: +d.toFixed(1), n, again: __EL.moves.count.dash - n, yaw: Math.abs(__EL.cam.yaw - yaw) < 0.4 };
    });
    check(dash.n === 1 && dash.d > 2 && dash.d < 9, `a swipe from the feet with Fire in hand is a dash (${JSON.stringify(dash)})`);

    // 4 · slam
    const slam = await ev(async () => {
        await __place(-14, 16);
        const E = __EL, rock = E.world.rocks[0].body; rock.wakeUp(); rock.position.set(-12.5, 0.6, 15.5); rock.velocity.set(0, 0, 0);
        E.player.body.position.y = 14; await __W(120);
        const p = E.player.position, [x, y] = __px(p.x, 0, p.z - 1.5);
        __t('pointerdown', 1, x, Math.min(innerHeight - 5, y));
        const dived = await __until(() => E.moves.slamming, 1500);
        const landed = await __until(() => E.moves.count.slam === 1, 3000); let v = 0;
        await __until(() => { v = Math.max(v, rock.velocity.length()); return v > 3; }, 600);
        __t('pointerup', 1, x, y); await __W(300);
        return { dived: !!dived, landed, v: +v.toFixed(1), hp: E.vitals.health };
    });
    check(slam.landed && slam.v > 2 && slam.hp > 99, `in the air, a hold on the ground is a slam: the rock is thrown, the hero unhurt (${JSON.stringify(slam)})`);
    // From many heights: whether the feet touch in the frame the slam lands or in the next, it is no fall.
    const slams = await ev(async () => {
        const E = __EL, b = E.player.body, hp = [];
        for (let i = 0; i < 20; i++) {
            await __place(-14, 16); E.vitals.health = 100; b.position.y = 5 + i * 0.13; b.velocity.set(0, 0, 0); await __W(60);
            const n = E.moves.count.slam; E.moves.slam(); await __until(() => E.moves.count.slam > n, 4000); await __W(200); hp.push(Math.round(E.vitals.health));
        }
        return hp;
    });
    check(slams.every(h => h > 99), `twenty slams from different heights, and none of them hurts (${slams.join(' ')})`);

    // 5 · launch
    const launch = await ev(async () => {
        await __place(-14, 16);
        const E = __EL, b = E.player.body, c = E.works.raise(new E.THREE.Vector3(b.position.x, 0, b.position.z));
        c.want = 3; await __until(() => c.top > 0.8, 3000);
        const y0 = b.position.y; E.player.jump(); let top = y0;
        await __until(() => { top = Math.max(top, b.position.y); return b.velocity.y < -1; }, 3000);
        await __until(() => E.player.grounded, 6000); E.works._sink(c);
        return { n: E.moves.count.launch, up: +(top - y0).toFixed(2) };
    });
    check(launch.n === 1 && launch.up > 2.4, `a jump off a rising column is a launch (${JSON.stringify(launch)})`);

    // 6 · cyclone
    const cyc = await ev(async () => {
        await __place(-14, 16);
        const E = __EL, rock = E.world.rocks[0].body; rock.wakeUp(); rock.position.set(-10, 0.6, 16); rock.velocity.set(0, 0, 0);
        const c = E.air.center(), d0 = 4; __t('pointerdown', 1, c.x, c.y);
        for (let i = 0; i <= 26 && !E.combos.cyclone; i++) { const a = i / 18 * 6.283; __t('pointermove', 1, c.x + Math.cos(a) * 90, c.y + Math.sin(a) * 90); await __W(20); }
        const on = !!E.combos.cyclone; let near = 99;
        await __until(() => { const p = E.player.position; near = Math.min(near, Math.hypot(rock.position.x - p.x, rock.position.z - p.z)); return near < 2.6; }, 2200);
        __t('pointerup', 1, c.x, c.y); await __W(120);
        return { on, d0, near: +near.toFixed(1), over: !E.combos.cyclone, v: +rock.velocity.length().toFixed(1) };
    });
    check(cyc.on && cyc.near < 3.4 && cyc.over, `a circle round the hero is a cyclone: it gathers, then lets go (${JSON.stringify(cyc)})`);

    // 7 · spear
    const spear = await ev(async () => {
        await __place(-14, 16);
        const E = __EL, orb = E.water._makeOrb(new E.THREE.Vector3(-14, 1.6, 14.6));
        E.channel.grab(orb.entry, 'water', { lift: 0 }); Object.assign(E.intent, { state: 'holding', thing: orb, element: 'water', still: 0 });
        const c = E.air.center(); const made = E.intent.second(c.x, c.y) && E.combos.spears.length === 1;
        await __W(150);
        const z0 = E.combos.spears[0]?.entry.body.position.z;
        E.intent.release({ flick: true, vx: 0, vy: -2600, x: c.x, y: 60 });
        let far = 0; await __until(() => { const s = E.combos.spears[0]; if (s) far = Math.max(far, z0 - s.entry.body.position.z); return !s; }, 4000);
        return { made, far: +far.toFixed(1), gone: !E.combos.spears.length, orbs: E.water.orbs.size };
    });
    check(spear.made && spear.far > 5 && spear.gone, `an orb touched to Air is a spear, and it flies (${JSON.stringify(spear)})`);

    // 9 · steam and brick
    const steam = await ev(async () => {
        await __place(-14, 16);
        const E = __EL, V = E.THREE.Vector3;
        E.combos.steamT = 0; E.combos.steam(new V(-14, 0.5, 11));
        const cloud = E.combos.clouds.length;
        E.mud.make(new V(-14, 0, 12)); const mud = E.mud.patches.length;
        E.EventBus.emit('Impact', { x: -14, y: 0, z: 12, speed: 12, mass: 1, element: 'fire', cause: 'player', ground: true });
        await __W(500);
        const hit = E.Physics.rayFirst({ x: -14, y: 0.8, z: 14 }, { x: -14, y: 0.8, z: 10 }, e => e === E.player.entry);
        return { cloud, mud, wall: E.combos.bricks.length, left: E.mud.patches.length, stands: !!hit };
    });
    check(steam.cloud === 1 && steam.wall === 1 && steam.left === 0 && steam.stands, `steam hangs; fire on mud bakes a wall that stands (${JSON.stringify(steam)})`);

    // 11 · the surge's warning
    const surge = await ev(async () => {
        const S = __EL.surges, prog = __EL.prog, had = prog.els.fire.state;
        prog.els.fire.state = 'wild'; prog.flags.charm = 'refused'; S.t = 0.01; const n = S.count;
        const told = await __until(() => S.coming, 1500), before = S.count === n;
        const t0 = __EL.EventBus.recent(400).find(e => e.type === 'SurgeComing')?.t;
        const came = await __until(() => S.count > n, 6000), t1 = __EL.EventBus.recent(400).filter(e => e.type === 'Surge').pop()?.t;
        prog.els.fire.state = had; delete prog.flags.charm;
        return { told: !!told, before, came, warn: +(t1 - t0).toFixed(2) };
    });
    check(surge.told && surge.before && surge.came && surge.warn > 1.0, `a surge warns before it comes (${JSON.stringify(surge)})`);

    // The sea: 8 and 10.
    await boot('saltmere');
    const sea = await ev(async () => {
        const E = __EL; for (const k of ['earth', 'fire', 'water', 'air']) Object.assign(E.prog.els[k], { state: 'trained', power: 1, control: 1 });
        for (const a of ['slide', 'wave', 'steam', 'orb']) E.prog.flags['learned.' + a] = true;
        const W = E.world.waters, b0 = W.bodies.find(b => !b.lava && b.w > 15) || W.bodies[0], p = E.player.body.position;
        // Deep water nearest the start.
        const n = W.nearest(b0, p), cx = b0.x, cz = b0.z; let at = null;
        for (let k = 0.05; k < 1 && !at; k += 0.05) { const x = n.x + (cx - n.x) * k, z = n.z + (cz - n.z) * k; if (W.depth(x, z) > 2) at = { x, z }; }
        if (!at) return { at };
        E.player.body.position.set(at.x, b0.level, at.z); E.player.body.velocity.set(0, 0, 0);
        const swam = await __until(() => E.player.swimming, 3000); await __W(400);
        const src = E.water.sources.find(s => s.surfaceFor && s.contains?.(E.player.position));
        E.water.beginStream(src.thing); E.intent.state = 'stream'; E.intent.element = 'water';
        __key('KeyW');
        const slid = await __until(() => E.moves.sliding && !E.player.swimming, 3000);
        await __W(900);
        const on = E.player.position.y - b0.level, v = E.player.speed;
        __key('KeyW', false); await __until(() => !E.moves.sliding, 2500);
        const from = E.water.stream ? E.water.freeze() : { S: E.player.position.clone() }; E.intent._cancel();
        return { swam, slid, on: +on.toFixed(2), v: +v.toFixed(1), stopped: !E.moves.sliding, from: !!from };
    });
    check(sea.slid && sea.on > -0.45 && sea.v > 3, `a stream in hand, the hero rides on top of deep water (${JSON.stringify(sea)})`);

    const wave = await ev(async () => {
        const E = __EL, V = E.THREE.Vector3, p = E.player.position.clone();
        // A fire on the wave's road.
        const f = [...E.fire.flammables.values()].find(f => !f.burned && f.thing.pos().y < 6) ; const q = f.thing.pos();
        E.fire.ignite(f.thing, 'player'); E.player.body.position.set(q.x, q.y + 1, q.z + 7); E.player.body.velocity.set(0, 0, 0); await __W(250); const lit = f.burning;
        const src = E.water.sources.find(s => s.surfaceFor);
        E.water.beginStream(src.thing); E.intent.state = 'stream'; E.intent.sweep = { x: 1, y: 1 };
        E.water.stream.source = { ...src, surface: new V(q.x, q.y - 1, q.z + 5) };
        E.cam.yaw = 0; await __W(300);
        E.intent.secondRelease({ vx: 0, vy: -1500, x: 0, y: 0 });
        const n = E.combos.waves.length, reach = E.combos.waves[0]?.reach;
        const out = await __until(() => !f.burning, 4000);
        await __until(() => !E.combos.waves.length, 5000);
        return { lit, n, reach, out, gone: !E.combos.waves.length, p: !!p };
    });
    check(wave.n === 1 && wave.reach >= 8 && wave.reach <= 16 && wave.out && wave.gone, `two fingers off the water send a wave that puts out the fire in its way (${JSON.stringify(wave)})`);

    check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await browser.close();
    console.log(fail.length ? 'MOVES FAIL' : 'MOVES PASS');
    process.exit(fail.length ? 1 : 0);
})();
