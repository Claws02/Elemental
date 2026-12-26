// ============================================================
// GREAT — the four great moves (D-043)
//
//   lead     each by touch: hits fill its sign; pressed, it rises; it goes where the thumb goes; let go, it comes down, and hurts; what it leaves is there
//   ways     what it takes up on its way; two led into each other; struck hard enough, it is lost; the ground is put back
//   bots     a good bot raises its own, leads it at you, and runs from yours
//   cost     what they cost a slow phone's processor, a frame (said, not judged: the graphics card is another matter)
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/great.js [lead ways bots cost]   (none named: all of them)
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
        window.T = T; window.GR = L.moves.great; window.GD = (await import('./src/data/training.js')).GREAT; window.GND = (await import('./src/world/Ground.js')).Ground;
        window.W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 4)); };
        window.until = async (f, s = 4) => { const t = T(); while (T() - t < s) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 4)); } return f(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', swing: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'off', rings: 'off', power: 'one' }, o); __EL.vitals.invulnerable = L.set.hurt === 'off'; L.start(); L.panel.setup.close(); L.next(); await W(0.5); };
        // You at +z, one of them `gap` m off who only stands there, everybody else away.
        window.fresh = async (gap = 9) => {
            L.moves.clear(); L.letGo(); L.touch = L.queued = null; const H = (x, z) => __EL.world.terrain.height(x, z); L.target = null; L.lock(L.fighters[1]); const f = L.target;
            for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); }
            for (const [q, z] of [[L.hero, gap / 2], [f, -gap / 2]]) { if (q.held) L.moves.states.free(q, 'up', null, true); q.body.position.set(0, H(0, z) + 1, z); q.body.velocity.set(0, 0, 0); q.heldT = q.restT = 0; q.casting = null; }
            __EL.cam.yaw = 0; await W(0.3); return f;
        };
    });
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const sign = () => ev(() => { const g = document.querySelector('.tr-great'), r = g.getBoundingClientRect(), c = getComputedStyle(g); return { on: c.display !== 'none', ready: g.classList.contains('ready'), x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width) }; });
    // Whether a finger put `off` px above its middle lands on the sign, in the first moment of its flare.
    const catches = (g, off = 0) => ev(([x, y]) => { const G = document.querySelector('.tr-great'); __EL.lab.panel.great(); const A = G.querySelector('.full').getAnimations(); A.forEach(a => { a.pause(); a.currentTime = 0; }); const hit = !!document.elementFromPoint(x, y)?.closest('.tr-great'); A.forEach(a => a.finish()); return hit; }, [g.x, g.y - off]);

    if (want('lead')) {
        await ev(() => setup({ opponent: 'duel' }));
        for (const el of ['earth', 'water', 'fire', 'air']) {
            const above = await ev(() => { const g = document.querySelector('.tr-great'), l = document.querySelector('.tr-lock').getBoundingClientRect(), was = g.className; g.className = 'tr-great on ready'; const r = g.getBoundingClientRect(), m = [...document.querySelectorAll('.tr-list, .tr-gear, .tr-them')].map(q => q.getBoundingClientRect()); g.className = was; return { off: Math.round(r.x + r.width / 2 - l.x - l.width / 2), gap: Math.round(l.top - r.bottom), clear: m.every(q => !q.width || q.right <= r.left || q.bottom <= r.top) }; });
            if (el === 'earth') check(Math.abs(above.off) <= 3 && above.gap >= 8 && above.gap < 26 && above.clear, `its sign is right above the crosshair, and nothing else is there (${js(above)})`);
            const start = await ev(async el => { const L = __EL.lab, f = await fresh(); L.hero.used = el; L.hero.will = 0; await W(0.1); return { floor: GND.height(0, -4.5) }; }, el), none = await sign();
            await ev(() => { const L = __EL.lab; const n = L.greatFull.dealt / 9; for (let i = 0; i < n * 0.6; i++) L.moves.hit(L.hero, L.target, 9, 'fire', { quiet: true }); return W(0.1); });
            const part = await sign(), under = await catches(part), early = await ev(() => { const r = document.querySelector('.tr-great').getBoundingClientRect(); __EL.lab.greatPress(r.x, r.y); return GR.all.length; });
            await ev(() => { const L = __EL.lab; L.target.c.hp = 1e4; for (let i = 0; i < L.greatFull.dealt / 9 * 0.45; i++) L.moves.hit(L.hero, L.target, 9, 'fire', { quiet: true }); L.target.c.hp = 1e4; return W(0.35); });
            const full = await sign(), on = await catches(full), round = await catches(full, 60);
            check(!none.on && part.on && !part.ready && !early && full.ready && full.w >= 60, `${el}: hits fill its sign, it does nothing till it is whole, then it lights up (${full.w} px)`);
            check(!under && on && !round, `${el}: a stroke over a sign not yet whole, or beside one as it flares up, is still a stroke (${JSON.stringify([under, on, round])})`);
            // Pressed, and dragged well to the left; then back and to the right.
            await touch('touchStart', full.x, full.y); const up = await ev(async () => { const G = await until(() => GR.of(__EL.lab.hero), 1); return G && { el: G.el, will: __EL.lab.hero.will }; });
            await ev(() => W(0.9)); for (let i = 1; i <= 5; i++) await touch('touchMove', full.x - i * 22, full.y - i * 4);
            const left = await ev(async () => { const G = GR.of(__EL.lab.hero); if (!G) return null; await W(0.7); const p = __EL.lab.hero.body.position; return { x: +((G.P.x - G.C.x) * G.side.x + (G.P.z - G.C.z) * G.side.z).toFixed(1), still: Math.hypot(p.x, p.z - 4.5) < 0.6, ready: __EL.lab.hero.ready }; });
            for (let i = 1; i <= 5; i++) await touch('touchMove', full.x - 110 + i * (110 + 844 - 12 - full.x) / 5, full.y - 20);      // (as far as the glass goes, and it is by the edge)
            const right = await ev(async () => { const G = GR.of(__EL.lab.hero); if (!G) return null; await W(0.75); return { x: +((G.P.x - G.C.x) * G.side.x + (G.P.z - G.C.z) * G.side.z).toFixed(1), asked: +G.bend.x.toFixed(2) }; });
            check(up?.el === el && up.will === 0 && left?.x < -3 && right?.x > left.x + 4 && right.asked > 0.95 && left.still && !left.ready, `it rises, and goes where the thumb goes: ${left?.x} m to the left, then to ${right?.x} m, and by the edge of the glass the thumb has asked for all of it (${right?.asked}); whoever leads it stands still`);
            // Let go over whoever it is for.
            const end = await (async () => {
                await ev(() => { const G = GR.of(__EL.lab.hero), f = __EL.lab.target; if (f.held) __EL.lab.moves.states.free(f, 'up', null, true); G.caught.length = 0; window.G0 = G; window.keep = setInterval(() => { if (G.phase === 'done') return clearInterval(keep); if (!f.held) { f.body.position.x = G.P.x + 1; f.body.position.z = G.P.z; } }, 4); });
                await touch('touchEnd');
                return ev(async () => { const L = __EL.lab, gone = await until(() => G0.phase === 'done', 3); clearInterval(keep); const P = { x: G0.P.x, z: G0.P.z }; await W(0.5); return { gone, P, lost: +(1e4 - L.target.c.hp).toFixed(1), floor: +GND.height(P.x, P.z).toFixed(2), left: GR.left.map(q => q.kind), pools: L.moves.M.pools.map(q => q.kind + (q.flood ? '*' : '')), rest: L.hero.leads, waves: +Math.max(...GR.flood.h.map(Math.abs)).toFixed(2) }; });
            })();
            check(end.gone && end.lost >= 12 && end.lost <= 58 && !end.rest, `let go, it comes down, and whoever is under it loses ${end.lost}`);
            const stays = { earth: end.left.includes('fist') && end.floor < start.floor - 0.6, water: end.pools.includes('water*') && end.waves > 0.05, fire: end.pools.includes('lava') && end.floor < start.floor - 1.2, air: end.left.includes('draught') }[el];
            check(stays, `what it leaves: ${js({ left: end.left, pools: end.pools, ground: +(end.floor - start.floor).toFixed(2), waves: end.waves })}`);
            if (el === 'earth') check(await ev(async () => { const L = __EL.lab, q = GR.left.find(q => q.kind === 'fist'), f = L.target; f.body.position.set(q.x + 4, GND.height(q.x + 4, q.z) + 0.6, q.z); let near = 9; const t = T(); while (T() - t < 1.2) { f.body.velocity.x = -5; f.body.velocity.z = 0; near = Math.min(near, Math.hypot(f.body.position.x - q.x, f.body.position.z - q.z)); await new Promise(r => setTimeout(r, 4)); } return near > 1.5; }), 'nobody walks through the fist');
            if (el === 'water') check(await ev(async () => { const L = __EL.lab; L.moves.clashes.pool('ice', GR.flood.q); await W(0.8); return GR.flood.q?.kind === 'ice' && GR.flood.u.uIce.value > 0.9; }), 'ice on the flood, and it stops as it stands');
            if (el === 'air') check(await ev(async () => { const q = GR.left.find(q => q.kind === 'draught'), f = __EL.lab.target; const out = q.x + (q.x > 0 ? -1 : 1) * (q.r + 1.5); if (f.held) __EL.lab.moves.states.free(f, 'up', null, true);
                // (From beside it, on the ground: the storm may have thrown them up through it, and nobody rides it twice without stepping out.)
                const put = x => { f.body.position.set(x, GND.height(x, q.z) + 0.6, q.z); f.body.velocity.set(0, 0, 0); }; put(out); await W(0.1); await until(() => f.height < 0.3, 2); await W(0.1); put(q.x); await W(0.1); return until(() => f.height > 3, 2); }), 'and the air there carries whoever steps in up');
            const again = await ev(async () => { __EL.lab.start(); await W(0.2); return { left: GR.left.length, floor: +GND.height(0, 0).toFixed(2), dents: GND.terrain.dents?.length || 0, will: __EL.lab.hero.will }; });
            check(!again.left && !again.dents && again.floor === 3, 'a new round: the ring is as it was');
        }
    }
    if (want('ways')) {
        await ev(() => setup());
        const fed = await ev(async () => { const L = __EL.lab, out = {}; for (const [el, on] of [['air', 'lava'], ['air', 'water'], ['earth', 'lava'], ['water', 'ice']]) { const f = await fresh(); L.hero.will = 1; const G = GR.start(L.hero, el, f, { x: 0, y: 0 }); L.moves.M.pool(G.P.x, G.P.z, 3, { kind: on, secs: 9, apart: true }); await until(() => G.fed, 2); out[`${el}+${on}`] = G.F?.name; if (el === 'water') { GR.let(G); await until(() => G.phase === 'done', 3); out.frozen = !!await until(() => f.held?.kind === 'frozen', 1.5); out.ice = !!await until(() => GR.flood.q?.kind === 'ice', 1.5); } } return out; });
        check(fed['air+lava'] === 'Firestorm' && fed['air+water'] === 'Waterspout' && fed['earth+lava'] === 'Molten Hand' && fed['water+ice'] === 'Winter River' && fed.frozen && fed.ice, `led over fire, water or ice, it takes that up (${js(fed)})`);
        const met = await ev(async () => { const L = __EL.lab, out = []; for (const [a, b] of [['fire', 'water'], ['earth', 'air'], ['water', 'water'], ['earth', 'fire']]) { const f = await fresh(12); L.hero.will = f.will = 1; const A = { x: 0.3, y: -0.6 }, B = { x: 0.3, y: -0.6 }, G = GR.start(L.hero, a, f, A), K = GR.start(f, b, L.hero, B); if (!G || !K) return 'not both'; const looks = G.look !== K.look; await W(1.1); A.x = B.x = 0; const n = await until(() => G.phase === 'done' || K.phase === 'done', 2.5); out.push({ met: `${a} ${b}`, looks, n: !!n, left: GR.all.map(q => q.el).join() }); } return out; });
        check(Array.isArray(met) && met.every(q => q.looks && q.n), `two led into each other: one of them is gone, or both (${js(met)})`);
        const lost = await ev(async () => { const L = __EL.lab, f = await fresh(); L.hero.will = 1; const G = GR.start(L.hero, 'fire', f, { x: 0, y: 0 }); __EL.vitals.invulnerable = false; __EL.vitals.health = 100; await W(1.1); L.moves.hit(f, L.hero, 8, 'air', {}); const held = GR.of(L.hero) === G; L.moves.hit(f, L.hero, 18, 'air', {}); await W(0.1); __EL.vitals.invulnerable = true; return { held, gone: !GR.of(L.hero), free: await until(() => L.hero.ready, 2) }; });
        check(lost.held && lost.gone && lost.free, `struck once, it holds; struck hard, it is lost, and you can move again (${js(lost)})`);
        const max = await ev(async () => { const L = __EL.lab, f = await fresh(), out = {}; for (const el of ['earth', 'water', 'fire', 'air']) { await fresh(); f.c.hp = 1e4; L.hero.will = 1; const G = GR.start(L.hero, el, f, { x: 0, y: 0 }); const t = T(); while (G.phase !== 'done' && T() - t < 9) { const p = f.body.position; G.bend.x = Math.max(-1, Math.min(1, ((p.x - G.C.x) * G.side.x + (p.z - G.C.z) * G.side.z) / GD.reach + Math.sin(T() * 5) * 0.25)); G.bend.y = Math.max(-1, Math.min(1, ((p.x - G.C.x) * G.f.x + (p.z - G.C.z) * G.f.z) / GD.reach)); await new Promise(r => setTimeout(r, 4)); } await W(0.3); out[el] = { lost: +(1e4 - f.c.hp).toFixed(1), secs: +(T() - t).toFixed(1) }; } return out; });
        const CAP = await ev(async () => (await import('./src/data/training.js')).GREAT.cap);      // and what still burns after
        check(Object.values(max).every(q => q.lost > 11 && q.lost < CAP + 16 && q.secs < 8), `kept on them for as long as it can be led, it never does more than its share, and it ends by itself (${js(max)})`);
    }
    if (want('bots')) {
        await ev(() => setup({ opponent: 'duel', skill: 'hard', hurt: 'on' }));
        const bot = await ev(async () => { const L = __EL.lab, out = { raised: 0, hit: 0, most: 0, waited: [] }; for (let n = 0; n < 5 && out.raised < 4; n++) { const f = L.fighters[1], t0 = T(); f.c.hp = f.c.maxHp; f.will = 1; const G = await until(() => { __EL.vitals.health = 100; if (Math.hypot(L.hero.body.position.x, L.hero.body.position.z) > 20) L.hero.body.position.set(0, GND.height(0, 8) + 1, 8); /* nobody is at the stick to walk back in */ return GR.of(f); }, 14); out.waited.push(+(T() - t0).toFixed(1)); if (!G) continue; out.raised++; let near = 99; while (G.phase !== 'done') { const p = L.hero.body.position; if (G.phase === 'led') near = Math.min(near, Math.hypot(G.P.x - p.x, G.P.z - p.z)); __EL.vitals.health = Math.max(60, __EL.vitals.health); await new Promise(r => setTimeout(r, 4)); } if (G.spent.size) out.hit++; (out.near ||= []).push(+near.toFixed(1)); out.most = Math.max(out.most, ...G.spent.values(), 0); if (L.over) L.start(); } return out; });
        // Thrown out past the stones, where it can't be led: they keep it till you are back.
        const kept = await ev(async () => { const L = __EL.lab, H = L.hero.body.position; if (L.over) L.start(); await W(0.5); const f = L.fighters[1], out = {}; f.body.position.set(0, f.body.position.y + 0.3, 16); f.will = 1; f.c.keeps = 0; const t = T(); let up = false; while (T() - t < 2) { __EL.vitals.health = 100; H.set(0, GND.height(0, 33) + 1, 33); up ||= !!GR.of(f); await new Promise(r => setTimeout(r, 4)); } out.out = up; H.set(0, GND.height(0, 8) + 1, 8); f.will = 1; out.back = !!await until(() => { __EL.vitals.health = 100; return GR.of(f); }, 8); return out; });
        check(!kept.out && kept.back, `and keeps it while you are out past the stones (${js(kept)})`);
        check(bot.raised >= 3 && bot.hit >= 2 && bot.near.filter(n => n < 3).length >= 2, `a hard bot raises its own and brings it to where you stand (${js(bot)})`);
        await ev(() => setup({ opponent: 'duel', skill: 'hard' }));
        const run = await ev(async () => { const L = __EL.lab, f = L.fighters[1]; L.moves.clear(); f.will = 0; L.hero.will = 1; const G = GR.start(L.hero, 'fire', f, { x: 0, y: 0 }); f.breath = 0; await W(1); const p0 = Math.hypot(f.body.position.x - G.P.x, f.body.position.z - G.P.z); await W(0.8); return { from: +p0.toFixed(1), to: +Math.hypot(f.body.position.x - G.P.x, f.body.position.z - G.P.z).toFixed(1) }; });
        check(run.to > 1.8, `and it runs from yours (${js(run)})`);
        const easy = await ev(async () => { const L = __EL.lab; L.set.skill = 'easy'; L.start(); const f = L.fighters[1]; f.will = 1; return !await until(() => GR.of(f), 6); });
        check(easy, 'an easy one never does');
    }
    if (want('cost')) {
        await ev(() => setup()); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const cost = await ev(async () => { const L = __EL.lab, m = L.moves, was = m.update, out = {}; let ms = []; m.update = function (dt) { const a = performance.now(); was.call(this, dt); ms.push(performance.now() - a); }; const mean = () => { ms.sort((a, b) => a - b); const r = { half: +ms[ms.length >> 1]?.toFixed(1), most: +ms.at(-1)?.toFixed(1), n: ms.length }; ms = []; return r; };
            await fresh(); await W(1); mean(); await W(1.5); out.nothing = mean();
            for (const el of ['earth', 'water', 'fire', 'air']) { const f = await fresh(); L.hero.will = 1; const G = GR.start(L.hero, el, f, { x: 0, y: 0 }); await W(0.2); ms = []; await W(1.6); out[el] = mean(); GR.let(G); await until(() => G.phase === 'done', 3); ms = []; await W(1.2); out[el + ' after'] = mean(); }
            m.update = was; return out; });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        for (const [k, v] of Object.entries(cost)) console.log(`       ${k.padEnd(12)} ${js(v)} ms a frame, on a processor four times slower than this one`);
        check(Object.values(cost).every(v => v.n > 0), 'measured');
    }
    if (errors.length) { bad++; console.log('  FAIL the console said: ' + errors.slice(0, 3).join(' | ')); }
    await browser.close();
    console.log(bad ? `GREAT FAIL (${bad})` : 'GREAT PASS');
    process.exit(bad ? 1 : 0);
})();
