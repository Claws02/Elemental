// ============================================================
// CONTROL — what the thumb can take hold of besides its own moves (D-045)
//
//   take     by touch: their shot in the air is yours, goes where the thumb goes, and let go it hits them; a wave too; a stroke beside one is a stroke
//   draw     by touch: stone, fire, wind and ice go on along the line drawn; what they are made of still counts
//   stone    by touch: a standing stone trembles, is pointed, comes down, strikes, lies there, and stands again next round
//   bots     a good bot takes yours, draws round you and brings a stone down
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/control.js [take draw stone bots]   (none named: all of them)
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
        window.T = T; window.D = await import('./src/data/training.js');
        window.W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 4)); };
        window.until = async (f, s = 4) => { const t = T(); while (T() - t < s) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 4)); } return f(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', swing: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'off', rings: 'off', power: 'one' }, o); __EL.vitals.invulnerable = L.set.hurt === 'off'; L.start(); L.panel.setup.close(); L.next(); await W(0.5); };
        // You at +z, one of them `gap` m off who only stands there, everybody else away.
        window.fresh = async (gap = 9) => {
            L.moves.clear(); L.letGo(); L.touch = L.queued = null; const H = (x, z) => __EL.world.terrain.height(x, z); L.target = null; L.lock(L.fighters[1]); const f = L.target;
            for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); }
            for (const [q, z] of [[L.hero, gap / 2], [f, -gap / 2]]) { if (q.held) L.moves.states.free(q, 'up', null, true); q.body.position.set(0, H(0, z) + 1, z); q.body.velocity.set(0, 0, 0); q.heldT = q.restT = 0; q.casting = null; q.breath = 1; q.winded = false; }
            __EL.cam.yaw = 0; await W(0.5); return f;
        };
        // A slow machine takes seconds over what a thumb does in one: nothing of it runs out meanwhile.
        D.TAKE.most = 9; for (const id of ['earth.up', 'fire.up', 'air.side']) { const [e, m] = id.split('.'); D.MOVES[e][m].back.secs += 5; }
        window.glass = p => L._glass(new __EL.THREE.Vector3(p.x, p.y, p.z));
        // They throw `id` at you, slowly enough for a machine that draws slowly.
        window.throws = (id, o = {}) => { const [e, m, s] = id.split('.'), f = L.target; f.restT = 0; f.casting = null; f.breath = 1; L.moves.cast(f, { ...D.MOVES[e][m][s], el: e, id, ...o }, L.hero, { wind: 0 }); };
    });
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    // Move the finger along `pts`, a few steps to each.
    const along = async (pts, n = 5, all = []) => { for (let i = 1; i < pts.length; i++) for (let k = 1; k <= n; k++) { const p = touch('touchMove', pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / n, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / n); if (i === 1 && k < 4) all.push(p); else await p; } await Promise.all(all); };

    if (want('take')) {
        await ev(() => setup({ opponent: 'partners', rings: 'on' }));
        for (const [id, o] of [['fire.tap.still', { speed: 5 }], ['earth.tap.still', { speed: 5 }], ['water.tap.still', { speed: 5 }], ['air.tap.still', { speed: 5 }], ['earth.up.toward', { speed: 3 }], ['water.down.still', { fall: 0.2 }]]) {
            const s = await ev(async ([id, o]) => { await fresh(11); throws(id, o); const L = __EL.lab, q = await until(() => L.moves.take.all(L.hero).find(a => (a.wave || a.q.t > 0.2) && glass(a.p)?.y > 24), 9); if (!q) return null; if (q.wave) await W(0.12); q.p = q.wave ? L.moves.take.all(L.hero).find(a => a.q === q.q)?.p || q.p : q.p; const g = glass(q.p), r = [...document.querySelectorAll('.tr-take')].filter(e => e.style.display !== 'none').length; window.Q = q.q; return { ...g, wave: q.wave, ring: r, name: q.q.mv.name }; }, [id, o]);
            if (!s) { check(false, `${id}: nothing of theirs was in the air to take`); continue; }
            await touch('touchStart', s.x, s.y);
            const got = await ev(async () => { const L = __EL.lab, G = await until(() => L.moves.take.of(L.hero), 0.3); return G && { same: G.all.includes(Q), mine: Q.by === L.hero, breath: L.hero.breath }; });
            // Out to the left, then let go.
            await along([[s.x, s.y], [s.x - 190, s.y + 25]], 3);
            const led = await ev(async () => { const L = __EL.lab, V = new __EL.THREE.Vector3(), at = () => { const G = L.moves.take.of(L.hero); return G && L.moves.take.at(G, V); }; await until(() => { const p = at(); return !p || (p.x < -1.3 && (G0(p) < 40)); }, 1.6); function G0(p) { return L.moves.take.of(L.hero).wave ? 0 : Math.abs(glass(p).x - (L.touch?.take?.x ?? 0)); } const p = at(); return p && { x: +p.x.toFixed(1), off: Math.round(glass(p).x - (L.touch?.take?.x ?? 0)), breath: +L.hero.breath.toFixed(2) }; });
            const hp = await ev(() => { __EL.lab.target.c.hp = 1e4; return 1; });
            await touch('touchEnd');
            const end = await ev(async () => { const L = __EL.lab; await until(() => L.target.c.hp < 1e4, 2.6); return { lost: +(1e4 - L.target.c.hp).toFixed(1), free: !L.moves.take.of(L.hero) && !Q.grip }; });
            check(s.ring >= 1 && got?.same && got.mine && led && led.x < -1 && (s.wave || Math.abs(led.off) < 45) && led.breath < got.breath && end.lost > 2 && end.free, `${s.name}: a ring marks it; touched, it is yours; it goes under the thumb (${led?.x} m to the left, ${led?.off} px off it); let go, they lose ${end.lost} (${js({ ring: s.ring, got, breath: led?.breath, free: end.free })})`);
        }
        // Drawn right onto them, with the thumb still down.
        const s = await ev(async () => { await fresh(9); throws('fire.tap.still', { speed: 5 }); const L = __EL.lab, q = await until(() => L.moves.take.all(L.hero).find(a => a.q.t > 0.25), 2); return { ...glass(q.p), to: glass(L.target.at(new __EL.THREE.Vector3())) }; });
        await touch('touchStart', s.x, s.y); await along([[s.x, s.y], [s.x - 150, s.y], [s.to.x, s.to.y + 38]], 5);
        const onto = await ev(async () => { const L = __EL.lab; await until(() => L.target.c.hp < 1e4, 2.6); return +(1e4 - L.target.c.hp).toFixed(1); }); await touch('touchEnd');
        check(onto > 2, `led onto them with the thumb still down, it strikes them there (${onto})`);
        // Already there when it comes by; and out of breath, it goes of itself.
        const spent = await ev(async () => { await fresh(9); throws('earth.tap.still', { speed: 5 }); const L = __EL.lab, q = await until(() => L.moves.take.all(L.hero).find(a => a.q.t > 0.25), 2), g = glass(q.p); L.press(g.x, g.y); const on = !!L.moves.take.of(L.hero); L.hero.breath = 0.1; await until(() => !L.moves.take.of(L.hero), 1); const off = !L.moves.take.of(L.hero), still = L.moves.shots.includes(q.q) || L.target.c.hp < 1e4; L.release({ x: g.x, y: g.y }); await W(0.1); return { on, off, still, cast: !!L.hero.casting }; });
        check(spent.on && spent.off && spent.still && !spent.cast, `out of breath it flies off, and lifting the thumb casts nothing (${js(spent)})`);
        // A stroke well clear of it is still a stroke.
        const beside = await ev(async () => { await fresh(9); throws('earth.tap.still', { speed: 4 }); const L = __EL.lab, q = await until(() => L.moves.take.all(L.hero).find(a => a.q.t > 0.25), 2), g = glass(q.p), n = L.moves.casts; L.press(g.x + 190, g.y + 90); L.release({ x: g.x + 190, y: g.y + 90 }); await until(() => L.moves.casts > n, 1); return { cast: L.moves.casts > n, took: !!L.moves.take.of(L.hero) }; });
        check(beside.cast && !beside.took, `a tap beside it is still a tap (${js(beside)})`);
        // Struck while you hold it, you lose it.
        const lost = await ev(async () => { await fresh(9); throws('earth.tap.still', { speed: 4 }); const L = __EL.lab, m = L.moves, q = await until(() => m.take.all(L.hero).find(a => a.q.t > 0.25), 2); m.take.start(L.hero, q.q); m.states.hold(L.hero, 'frozen', 1, { by: L.target }); await W(0.2); return { of: !!m.take.of(L.hero), grip: !!q.q.grip }; });
        check(!lost.of && !lost.grip, 'frozen while holding it, it drops out of your hand');
    }

    if (want('draw')) {
        await ev(() => setup({ opponent: 'partners' }));
        for (const [el, id, stroke] of [['earth', 'up', [[640, 300], [640, 190]]], ['fire', 'up', [[640, 300], [640, 190]]], ['air', 'side', [[560, 250], [690, 250]]], ['water', 'circle', null]]) {
            await ev(async ([el, id]) => { setup({ opponent: 'partners', element: el, movement: 'on' }); await W(0.1); await fresh(8); const L = __EL.lab; Object.defineProperty(L, 'stance', { configurable: true, get: () => L.want }); L.want = id === 'circle' ? 'toward' : 'back'; L.hero.breath = 1; }, [el, id]);
            const pts = stroke || Array.from({ length: 13 }, (_, i) => [600 + 45 * Math.sin(i / 12 * 6.283), 240 - 45 * Math.cos(i / 12 * 6.283)]), end = pts.at(-1);
            await Promise.all([touch('touchStart', ...pts[0]), along(pts, stroke ? 6 : 1)]);          // (down and off at once: with a slow machine's wait between, it has sparked)
             await ev(async ([[x, y], rest]) => { const L = __EL.lab; await until(() => L.touch?.beat || L.touch?.lead, 1.5); if (rest) await W(0.5); window.rode = !!L.hero.ride || !!L.holdOn; L.drag(x + 9, y); }, [end, el === 'earth' || el === 'air']);          // (a slow machine takes longer between two touches than a rest does)
            // Right, away, and back across behind them: a hook round them.
            const line = [end, [end[0] + 45, end[1]], [end[0] + 45, end[1] - 95], [end[0] - 10, end[1] - 110]];
            await along(line, 4);
            const r = await ev(async () => { const L = __EL.lab; await until(() => L.moves.drawn.pens.length || L.moves.walls.some(w => w.line) || L.moves.M.pools.some(q => q.kind === 'ice'), 1.2); await until(() => !L.moves.drawn.pens.length || L.moves.drawn.pens[0].i >= L.moves.drawn.pens[0].path.length, 2); const f = L.target.body.position, w = L.moves.walls.filter(w => w.line), ice = L.moves.M.pools.filter(q => q.kind === 'ice'), P = w.length ? w : ice; return { n: P.length, right: P.length ? +Math.max(...P.map(q => q.x)).toFixed(1) : 0, behind: P.some(q => q.z < f.z - 0.3), breath: +L.hero.breath.toFixed(2), trail: document.querySelector('.tr-trail polyline').getAttribute('points').split(' ').length, frozen: L.target.held?.kind || null, rode }; });
            await touch('touchEnd');
            check(r.n >= 7 && r.right > 2.5 && (r.behind || el === 'water') && r.trail > 6 && !r.rode, `${el}: ${el === 'earth' || el === 'air' ? 'after a rest too, ' : ''}it goes on along the line drawn, right and round behind them (${js(r)})`);
        }
        // A drawn step of stone stops what comes, and breaks sooner than the wall; one of wind turns it; fire burns; all go with their time.
        const does = await ev(async () => {
            const L = __EL.lab, m = L.moves, out = {}, V = __EL.THREE.Vector3, wall = async (el, mo) => { setup({ opponent: 'partners', element: 'all' }); await W(0.1); await fresh(9); const id = `${el}.${mo}.back`, B = { x: 0, y: 0, on: false, path: Array.from({ length: 9 }, (_, i) => ({ x: 0.5 + i * 1.2, y: 0 })) }; m.cast(L.hero, { ...L.moveOf(el, mo, 'back'), id }, L.target, { wind: 0, bend: B }); await W(1); return m.walls.filter(w => w.line); };
            for (const [el, mo] of [['earth', 'up'], ['air', 'side']]) {
                const p = await wall(el, mo), w = p[4]; if (!w) { out[el] = null; continue; }
                const s = m.shot({ by: L.target, to: L.hero, mv: { name: 'Stone', el: 'water', kind: 'bolt', dmg: 6, speed: 14, tale: null }, look: 'water', p: new V(w.x, w.y + 1, w.z - 3), v: new V(0, 0, 14), g: 0, r: 0.25, life: 2 }), hp = w.hp; let past = false; const t = T(); while (T() - t < 0.7) { past ||= m.shots.includes(s) && s.by !== L.hero && s.p.z > w.z + 0.6; await new Promise(r => setTimeout(r, 3)); }
                out[el] = { n: p.length, past, turned: s.by === L.hero, wore: +(hp - w.hp).toFixed(1), full: +(w.full / m.walls.find(q => !q.line).full).toFixed(2), solid: !!w.entry };
            }
            { const p = await wall('fire', 'up'), w = p[5], f = L.target; f.body.position.x = w.x; f.body.position.z = w.z; f.c.hp = 1e4; await W(0.9); out.fire = +(1e4 - f.c.hp).toFixed(1); }
            { const p = await wall('earth', 'up'); await until(() => !m.walls.length, 14); out.left = m.walls.length; out.bodies = __EL.physics ? null : p.filter(w => w.entry?.body.world).length; }
            { const n = async () => { m.cast(L.hero, { ...L.moveOf('earth', 'up', 'back'), id: 'earth.up.back' }, L.target, { wind: 0, bend: { x: 0, y: 0, on: false, path: [{ x: 1, y: 0 }, { x: 6, y: 0 }] } }); await W(0.7); }; await fresh(9); await n(); await n(); await n(); await W(0.6); out.two = m.walls.filter(w => !w.line).length; out.steps = m.walls.length; }
            return out;
        });
        check(does.earth && !does.earth.past && does.earth.wore > 0 && does.earth.solid && does.earth.full < 0.5, `a step of stone is solid and stops a shot, but is weaker than the wall (${js(does.earth)})`);
        check(does.air && !does.air.past && does.air.turned, `a step of wind turns it back (${js(does.air)})`);
        check(does.fire > 3, `a step of fire burns whoever stands in it (${does.fire})`);
        check(does.left === 0 && !does.bodies && does.two === 2 && does.steps < 14, `it all goes when its time is up, and a third wall takes the first and all that was drawn on from it (${js({ left: does.left, bodies: does.bodies, two: does.two, steps: does.steps })})`);
        const up = await ev(async () => { const L = __EL.lab, m = L.moves; await fresh(7); const f = L.target; m.cast(L.hero, { ...L.moveOf('earth', 'up', 'back'), id: 'earth.up.back' }, f, { wind: 0, bend: { x: 0, y: 0, on: false, path: [{ x: 1, y: 0 }, { x: 1, y: 5.3 }, { x: -5, y: 5.3 }] } }); await until(() => f.c.hp < 1e4, 2); const t = T(); await W(0.8); return { lost: +(1e4 - f.c.hp).toFixed(1), in: m.walls.some(w => w.line && w.entry && Math.hypot(w.x - f.body.position.x, w.z - f.body.position.z) < 0.4) }; });
        check(up.lost > 3 && !up.in, `drawn right under them, it throws them aside and does not close on them (${js(up)})`);
        await ev(() => { delete __EL.lab.stance; });
    }

    if (want('stone')) {
        await ev(() => setup({ opponent: 'partners', element: 'earth' }));
        const st = await ev(async () => { await fresh(8); const L = __EL.lab, P = L.topple; L.target.body.position.set(0, L.target.body.position.y, -4); await W(0.4); let best = null; for (const [i, p] of P.posts.entries()) { const g = glass({ x: p.x, y: p.y + 2.4, z: p.z }); if (g && g.x > 60 && g.x < 790 && g.y > 20 && P.at(g.x, g.y) === i && (!best || Math.abs(g.x - 560) < Math.abs(best.x - 560))) best = { i, ...g }; } return best && { ...best, all: P.posts.length, low: P.at(640, 330) }; });
        check(!!st && st.low === -1, `a standing stone can be picked out on the glass, and low on the right, where the strokes are, there is none (${js(st)})`);
        if (st) {
            const cast = await ev(() => __EL.lab.moves.casts);
            await touch('touchStart', st.x, st.y); await touch('touchEnd'); await ev(() => W(0.7));
            const tap = await ev(() => ({ casts: __EL.lab.moves.casts, down: __EL.lab.topple.posts.some(p => p.down) }));
            check(tap.casts > cast && !tap.down, 'a tap on one is still a tap');
            await ev(async () => { await fresh(8); }); await touch('touchStart', st.x, st.y);
            const has = await ev(async () => { const L = __EL.lab, h = await until(() => L.topple.holds[0], 1.5); return h && { i: h.i, hold: !!L.holdOn }; });
            await along([[st.x, st.y], [st.x, st.y + 60]], 5); await ev(() => W(0.3));
            const aim = await ev(() => { const L = __EL.lab, h = L.topple.holds[0], p = h && L.topple.posts[h.i]; return h && { x: +h.d.x.toFixed(2), z: +h.d.z.toFixed(2) }; });
            check(has?.i === st.i && !has.hold && aim && aim.z > 0.9, `rested on, it is loose; dragged down the glass, it points at you (${js(aim)})`);
            await ev(st => { const L = __EL.lab, p = L.topple.posts[st.i], f = L.target; f.body.position.x = p.x; f.body.position.z = p.z + 5; f.body.velocity.set(0, 0, 0); window.P0 = p; }, st);
            await touch('touchEnd');
            const fell = await ev(async () => { const L = __EL.lab, f = L.target, t = T(); let near = 0; const keep = setInterval(() => { if (f.c.hp === 1e4) { f.body.velocity.x = f.body.velocity.z = 0; } }, 5); await until(() => f.c.hp < 1e4, 4); clearInterval(keep); const secs = +(T() - t).toFixed(2), lost = +(1e4 - f.c.hp).toFixed(1); f.body.position.set(40, f.body.position.y, 40); const rolls = L.moves.waves.filter(w => w.mv.block).length; await until(() => L.topple.blocks.length === 4, 4); await W(0.4); const B = L.topple.blocks; return { secs, lost, down: P0.down, rolls, blocks: B.length, solid: B.filter(b => b.entry).length, in: +Math.min(...B.map(b => Math.hypot(b.x, b.z))).toFixed(1), breath: +L.hero.breath.toFixed(2) }; });
            check(fell.down && fell.lost > 15 && fell.secs > 0.5 && fell.secs < 2.2 && fell.rolls === 2 && fell.blocks === 4 && fell.solid === 4 && fell.in < 18, `let go, it comes down in ${fell.secs} s, whoever is under it loses ${fell.lost}, and its blocks roll in and lie there, solid (${js(fell)})`);
            const cover = await ev(async () => { const L = __EL.lab, m = L.moves, b = L.topple.blocks.reduce((a, q) => Math.hypot(q.x, q.z) < Math.hypot(a.x, a.z) ? q : a), V = __EL.THREE.Vector3, s = m.shot({ by: L.hero, to: L.target, mv: { name: 'Shot', el: 'fire', kind: 'bolt', dmg: 6, speed: 14, tale: null }, look: 'fire', p: new V(b.x + 4, b.y + 0.5, b.z), v: new V(-14, 0, 0), g: 0, r: 0.2, life: 2 }); await W(0.6); return !m.shots.includes(s) && s.p.x > b.x - 1.2; });
            check(cover, 'a block that lies there stops a shot');
            const next = await ev(async () => { const L = __EL.lab; L.start(true); await W(0.2); return { down: L.topple.posts.filter(p => p.down).length, blocks: L.topple.blocks.length, back: !!P0.entry.body.world || P0.entry.parked, used: L.topple.used }; });
            check(!next.down && !next.blocks && next.back && !next.used, `a new round, and every stone stands (${js(next)})`);
        }
    }

    if (want('bots')) {
        const r = await ev(async () => {
            await setup({ opponent: 'duel', skill: 'hard', element: 'all' }); const L = __EL.lab, S = D.SKILL.hard, was = { ...S }, out = {}, f = () => L.fighters[1], V = __EL.THREE.Vector3;
            const live = () => { L.hero.vitals.health = 100; if (L.over || !f()?.alive) L.start(); f().c.hp = f().c.maxHp; f().breath = 1; };
            const watch = async (o, test, secs) => { Object.assign(S, was, { great: 0, ride: 0, dodge: 0, guard: 0, take: 0, topple: 0 }, o); const t = T(); while (T() - t < secs) { live(); const v = test(); if (v) return v; await new Promise(r => setTimeout(r, 6)); } return null; };
            let at = 0;
            out.take = await watch({ take: 1 }, () => { if (T() > at) { at = T() + 1.2; const p = f().at(new V()), h = L.hero.at(new V()), d = p.clone().sub(h); L.moves.shot({ by: L.hero, to: f(), mv: { name: 'Shot', el: 'fire', kind: 'bolt', dmg: 6, speed: 10, tale: null }, look: 'fire', p: h.addScaledVector(d, 0.2), v: d.setLength(10), g: 0, r: 0.25, life: 2 }); } return L.moves.take.list.some(g => !g.by.hero); }, 12);
            if (out.take) { L.hero.vitals.invulnerable = false; const g = L.moves.take.list[0]; let hung = 0; const t = T(); while (L.moves.take.list.includes(g) && T() - t < 3) { hung = T() - t; await new Promise(r => setTimeout(r, 4)); } out.hung = +hung.toFixed(2); out.back = g.q.to === L.hero || g.q.dead; }
            out.stone = !!(await watch({ topple: 3 }, () => L.topple.falls.some(q => !q.by.hero), 20)); out.toward = (() => { const q = L.topple.falls[0], p = q && L.topple.posts[q.i], h = L.hero.body.position; return q && +((h.x - p.x) * q.d.x + (h.z - p.z) * q.d.z > 0); })();
            const careful = D.BOT.careful; D.BOT.careful = 1; out.draw = await watch({ bend: 1 }, () => L.moves.walls.filter(w => w.line && !w.by.hero).length > 2, 80); D.BOT.careful = careful;      // (one guard in six is a wall: 7 s to the first as a rule, but one time in thirty more than 25)
            Object.assign(S, was); return out;
        });
        check(r.take && r.hung > 0.3 && r.back, `a bot takes your shot, holds it ${r.hung} s and sends it back`);
        check(r.stone && r.toward, 'a bot brings a standing stone down, toward you');
        check(r.draw, 'a bot draws its wall on round you');
    }

    const E = errors.filter(e => !/favicon|404|GPU stall|Failed to load resource/i.test(e));
    check(!E.length, `no errors in the console${E.length ? ': ' + E.slice(0, 3).join(' | ') : ''}`);
    await browser.close();
    console.log(bad ? `CONTROL: ${bad} FAILED` : 'CONTROL PASS');
    process.exit(bad ? 1 : 0);
})();
