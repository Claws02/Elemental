// ============================================================
// SWING — how a stroke is made is how the move is made (D-038)
//
//   thumb    by touch, timed: slow, flicked, leaned, rising, wide; what it is called, and what an ordinary one still is
//   paths    leaned: round from that side, either side · rising: over a wall · low: at the legs, and jumped · a rush hooks in · a circle turns the way it was drawn
//   lessons  the chapter that teaches it, done with a thumb
//   off      switched off, every stroke of a kind makes the same move
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/swing.js [thumb paths lessons off]   (none named: all of them)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const exe = process.env.CHROMIUM_PATH;
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
    page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 400)}`); setTimeout(() => process.exit(1), 200); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a), only = process.argv.slice(2), want = n => !only.length || only.includes(n), js = JSON.stringify;
    await page.goto(`${BASE}?scene=training`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
    await ev(async () => {
        const L = __EL.lab, T = () => __EL.particles.t;
        window.T = T;
        window.W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 4)); };
        window.until = async (f, s = 4) => { const t = T(); while (T() - t < s) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 4)); } return f(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', swing: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'on', rings: 'off', power: 'one' }, o); L.start(); await W(0.3); L.next(); };
        // You at +z, one of them `gap` m off at -z who only stands there (or hangs `high` m up), everybody else away.
        window.fresh = async (gap = 8, high = 0) => {
            await until(() => !L.wait && !L.hero.rush); L.moves.clear(); L.letGo(); L.touch = L.queued = null;
            const H = (x, z) => __EL.world.terrain.height(x, z), f = L.target;
            for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); }
            for (const [q, z] of [[L.hero, gap / 2], [f, -gap / 2]]) { if (q.held) L.moves.states.free(q, 'up', null, true); q.body.position.set(0, H(0, z) + 1, z); q.body.velocity.set(0, 0, 0); q.heldT = q.slowT = 0; q.breath = 1; q.last = q.charge = null; }
            clearInterval(window.__up); if (high) window.__up = setInterval(() => { f.body.position.y = H(0, -gap / 2) + 1 + high; f.body.velocity.y = 0; }, 4);
            await W(0.2);
            return f;
        };
        // One move, made so. → what it did to them, and how far aside and up it went on the way.
        window.made = async (id, swing, { gap = 8, high = 0, way = 1, wall = false, secs = 2.4 } = {}) => {
            const [el, mo, st] = id.split('.'), m = L.moves, f = await fresh(gap, high), was = m.hit, out = { hit: 0, harm: 0, x: 0, y: 0, secs: 0 };
            if (wall) { const at = L.set.element; m.cast(f, L.moveOf('earth', 'up', 'back'), L.hero, { wind: 0 }); await W(0.5); L.set.element = at; }
            m.hit = function (by, to, dmg, ...a) { if (by.hero && to === f) { out.hit++; out.harm += dmg; out.slow = a[1]?.trip || 0; out.secs ||= +(T() - t0).toFixed(2); } return was.call(this, by, to, dmg, ...a); };
            const y0 = L.hero.body.position.y, t0 = T(); L.cast(L.hero, el, mo, st, f, { way, swing: swing && { w: 0, s: 0, l: 0, ...swing } });
            let vx = 0;
            while (T() - t0 < secs) {
                const p = m.shots.find(s => s.by.hero && s.t > 0)?.p || m.waves.find(w => w.by.hero) || (L.hero.rush ? L.hero.body.position : null);
                if (p && !out.hit) { if (Math.abs(p.x) > Math.abs(out.x)) out.x = +p.x.toFixed(2); out.y = Math.max(out.y, +(p.y - y0).toFixed(2)); }
                const z = m.zones[0], q = f.body.position, v = f.body.velocity;
                if (z && !z.pushed) { z.pushed = true; q.x = z.x + 2; v.x = v.z = 0; } else if (z && z.t < 0.5) vx = (q.x - z.x) * v.z - (q.z - z.z) * v.x;      // + : the way a clock goes, from above
                if (out.hit && T() - t0 > out.secs + 0.5 && !m.zones.length) break;
                await new Promise(r => setTimeout(r, 4));
            }
            m.hit = was; clearInterval(window.__up); out.harm = +out.harm.toFixed(1); out.round = +vx.toFixed(2);
            return out;
        };
    });
    // A stroke through `pts`, taking `ms` by the clock the browser stamps on it, however slow this machine is.
    const stroke = async (pts, ms, id = 2) => {
        const t = Date.now() / 1000, at = i => t + ms / 1000 * i / Math.max(1, pts.length - 1), go = (type, p, i) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: at(i), touchPoints: type === 'touchEnd' ? [] : [{ id, x: p[0], y: p[1] }] });
        await Promise.all([go('touchStart', pts[0], 0), ...pts.slice(1).map((p, i) => go('touchMove', p, i + 1)), go('touchEnd', null, pts.length - 1)]);
    };
    const line = (len, deg, n = 10) => Array.from({ length: n + 1 }, (_, i) => [610 + Math.cos(deg / 57.3) * len * (i / n - 0.5), 200 - Math.sin(deg / 57.3) * len * (i / n - 0.5)]);
    const ring = (d, way = 1, n = 26) => Array.from({ length: n + 1 }, (_, i) => [610 + Math.cos(i / n * 6.283 * way) * d / 2, 200 + Math.sin(i / n * 6.283 * way) * d / 2]);
    const thumb = async (pts, ms, gap = 8) => { await ev(g => fresh(g), gap); await ev(() => { window.__n = __EL.lab.moves.casts; const c = __EL.lab.cast; __EL.lab.cast = function (by, e, m, s, t, o) { if (by.hero) window.__o = { ...o.swing, name: this.moveOf(e, m, s).name, way: o.way }; return c.call(this, by, e, m, s, t, o); }; window.__uncast = () => { __EL.lab.cast = c; }; }); await stroke(pts, ms); return ev(async () => { await until(() => __EL.lab.moves.casts > __n, 2); __uncast(); const o = window.__o || {}; for (const k in o) if (typeof o[k] === 'number') o[k] = +o[k].toFixed(2); return { ...o, said: document.querySelector('.tr-say span').textContent }; }); };

    if (want('thumb')) {
        await ev(() => setup());
        const plain = await thumb(line(120, 90), 110), slow = await thumb(line(120, 90), 420), flick = await thumb(line(130, 90), 40), lean = await thumb(line(130, 52), 120), rise = await thumb(line(130, 40), 120), low = await thumb(line(130, 216), 120), wide = await thumb(ring(210), 760), anti = await thumb(ring(90, -1), 330);
        check(plain.name === 'Boulder' && !plain.w && !plain.s && !plain.l && plain.said === '', `an ordinary swipe up is the Boulder on the list (${js(plain)})`);
        check(slow.w > 0.5 && slow.said.includes('hard') && flick.w < -0.5 && flick.said.includes('quick'), `drawn slowly it is hard, flicked it is quick, and it says so (${js([slow, flick])})`);
        check(lean.name === 'Boulder' && lean.l > 0.4 && lean.said.includes('from the right') && rise.name === 'Water Whip' && rise.l > 0.4 && rise.said.includes('high') && low.name === 'Water Whip' && low.l < -0.4 && low.said.includes('low') && low.way === -1, `leaned it goes round that way; sideways, rising is high and falling is low (${js([lean, rise, low])})`);
        check(wide.name === 'Whirlwind' && wide.s > 0.5 && wide.way === 1 && anti.way === -1 && !anti.s, `a circle is as wide as it is drawn, and turns the way it went (${js([wide, anti])})`);
        const press = await thumb([[610, 200], [610, 200]], 320), tap = await thumb([[610, 200], [610, 200]], 60);
        check(press.name === 'Fireball' && press.w > 0.5 && tap.name === 'Fireball' && !tap.w, `a tap pressed longer hits harder; a tap is a tap (${js([press, tap])})`);
    }

    if (want('paths')) {
        await ev(() => setup());
        const run = (id, g, o) => ev(([id, g, o]) => made(id, g, o), [id, g, o]);
        const [b0, bR, bL] = [await run('earth.up.still'), await run('earth.up.still', { l: 1 }), await run('earth.up.still', { l: -1 })];
        check(b0.hit && Math.abs(b0.x) < 0.5 && bR.hit && bL.hit && bR.x > 1.5 && bL.x < -1.5, `a boulder leaned goes out that way and comes in at them from there (${js([b0, bR, bL])})`);
        const w0 = await run('air.side.still', null, { wall: true }), w1 = await run('air.side.still', { l: 1 }, { wall: true }), h0 = await run('water.side.still', null, { wall: true }), h1 = await run('water.side.still', { l: 1 }, { wall: true });
        check(!w0.hit && w1.hit && w1.y > 2 && !h0.hit && h1.hit, `a wall stops a blade and a whip; rising, both go over it (${js([w0, w1, h0, h1])})`);
        const j0 = await run('water.side.still', { l: -1 }), j1 = await run('water.side.still', { l: -1 }, { high: 1.6 }), j2 = await run('water.side.still', null, { high: 1.6 });
        check(j0.hit && j0.slow > 0.5 && !j1.hit && j2.hit, `low, it takes the legs and slows them; in the air it goes under them (${js([j0, j1, j2])})`);
        const f1 = await run('earth.up.toward', { l: 1 }), r1 = await run('water.side.toward', null, { gap: 6, way: 1 }), r2 = await run('water.side.toward', null, { gap: 6, way: -1 });
        check(f1.hit && f1.x > 1 && r1.hit && r2.hit && r1.x > 0.4 && r2.x < -0.4, `the ground splits round from the side; a wave ridden swings out and hooks in, whichever side you swept to (${js([f1, r1, r2])})`);
        const v1 = await run('water.circle.still', null, { way: 1, secs: 1.6 }), v2 = await run('water.circle.still', null, { way: -1, secs: 1.6 });
        check(v1.hit && v2.hit && v1.round > 0.5 && v2.round < -0.5, `a whirlpool drags them round the way the circle was drawn (${js([v1, v2])})`);
        const [q0, qh, qq] = [await run('fire.tap.still'), await run('fire.tap.still', { w: 1 }), await run('fire.tap.still', { w: -1 })];
        check(qh.harm > q0.harm * 1.2 && qq.harm < q0.harm * 0.85 && qq.secs < q0.secs && qh.harm < q0.harm * 1.5, `hard hits harder, quick lands sooner (${js([q0, qh, qq])})`);
        const walls = await ev(async () => { const L = __EL.lab, H = []; for (const s of [-1, 0, 1]) { await fresh(); L.cast(L.hero, 'earth', 'up', 'back', L.target, { swing: { w: 0, s, l: 0 } }); await until(() => L.moves.walls[0], 2); H.push(+L.moves.walls[0].H.toFixed(2)); } return H; });
        check(walls[0] < walls[1] && walls[1] < walls[2] && walls[0] > 1.5, `a longer swipe raises a taller wall (${walls} m)`);
    }

    if (want('lessons')) {
        await ev(() => setup({ opponent: 'lessons' }));
        await ev(() => { __EL.lab.coach.chapter(1); });
        const did = [];
        for (const [name, pts, ms] of [['Put weight in it', line(120, 90), 420], ['Quick and light', line(130, 90), 40], ['How big', ring(210), 760], ['Round the side', line(130, 50), 120], ['Over the top', line(130, 40), 120], ['Down low', line(130, -36), 120]]) {
            const title = await ev(() => __EL.lab.coach.step.title);
            await ev(() => { __EL.lab.hero.breath = 1; return until(() => __EL.lab.hero.ready && __EL.lab.coach.rest <= 0, 4); });
            await stroke(pts, ms);
            did.push([title === name, await ev(t => until(() => __EL.lab.coach.step.title !== t, 4), title)]);
        }
        check(did.length === 6 && did.every(d => d[0] && d[1]), `six lessons in how to swing, each done with a thumb (${js(did)})`);
    }

    if (want('off')) {
        await ev(() => setup({ swing: 'off' }));
        const a = await thumb(line(120, 90), 420), b = await thumb(line(130, 52), 40);
        check(a.name === 'Boulder' && b.name === 'Boulder' && a.w === undefined && b.l === undefined && a.said === '', `switched off, a stroke is only which one it was (${js([a, b])})`);
        await ev(() => setup());
    }

    check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    console.log(bad ? `${bad} FAILED` : 'SWING OK');
    await browser.close();
    process.exit(bad ? 1 : 0);
})();
