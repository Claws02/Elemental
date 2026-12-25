// ============================================================
// ARENA — its look and the weight of a blow (Stage.js, Bursts.js, Training.onBlow) (D-044)
//
//   stage    the light, the laid floor and the standing stones are there, solid, and gone again when you leave
//   blow     a strong blow lights the runes, brings the camera in, stops the world and rocks whoever it hits; a weak one doesn't
//   upright  a phone held upright: further off and higher, both in view near and far; turned back, as it was
//   matter   every element's moves put up something with volume and leave a line; all of it is gone in a few seconds, and never more than its share
//   charge   a great move takes a while: the marks on the way, what a round leaves goes on to the next, a new match starts empty
//   cost     what a frame of it costs, on a processor four times slower than this one
//
// usage: node qa/arena.js [stage blow upright matter charge cost]      (needs the server, npm run serve)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const only = process.argv.slice(2), want = k => !only.length || only.includes(k), js = JSON.stringify;

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await (await browser.newContext({ viewport: { width: 426, height: 196 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage(), cdp = await page.context().newCDPSession(page);
    let bad = 0; const errors = [], check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); }, ev = (f, a) => page.evaluate(f, a);
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    await page.goto(`${BASE}?mute&scene=training`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
    await ev(async () => {
        const L = __EL.lab, T = () => __EL.particles.t;
        window.D = await import('/src/data/training.js'); window.K = await import('/src/engine/Kit.js'); window.R = await import('/src/engine/Renderer.js'); window.P = await import('/src/engine/Physics.js');
        window.T = T; window.W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 4)); };
        window.until = async (f, s = 4) => { const t = T(); while (T() - t < s) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 4)); } return f(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'off', power: 'one' }, o); L.start(); await W(0.2); L.next(); };
        window.fresh = async (gap = 7) => { L.moves.clear(); L.letGo(); const H = (x, z) => __EL.world.terrain.height(x, z), f = L.target; for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); } for (const [q, z] of [[L.hero, gap / 2], [f, -gap / 2]]) { q.body.position.set(0, H(0, z) + 1, z); q.body.velocity.set(0, 0, 0); q.restT = 0; q.breath = 1; q.charge = null; } await W(0.3); return f; };
    });

    if (want('stage')) {
        await ev(() => setup());
        const s = await ev(() => { const S = __EL.lab.stage, G = D.STAGE.gates, a = 0.5 / 8 * 6.283, x = Math.cos(a) * G.r - Math.sin(a) * G.gap, z = Math.sin(a) * G.r + Math.cos(a) * G.gap, y = __EL.world.terrain.height(x, z) + 1; return { mood: R.setMood.current, floor: K.inlay.uRing.value.toArray(), solid: !!P.rayFirst({ x: x - 4, y, z }, { x: x + 4, y, z }), stones: S.meshes[0].count, bowls: S.fires.length, fov: __EL.cam.baseFov, plain: D.STAGE.fov }; });
        check(s.mood === 'arena' && s.floor[3] === 1 && s.floor[2] === 25 && s.solid && s.stones >= 20 && s.bowls === 8 && s.fov === s.plain, `the light, the laid floor, ${s.stones} stones that stop you, eight bowls of fire (${js(s)})`);
    }
    if (want('blow')) {
        await ev(() => setup());
        const blow = await ev(async () => {
            const L = __EL.lab, out = {}, cam = __EL.cam;
            for (const [name, dmg] of [['weak', 4], ['strong', 20]]) {
                const f = await fresh(); await W(0.8); const from = cam.dist; let near = from, light = 0, bent = 0, y0 = f.rig.spine.rotation.x;
                L.moves.hit(L.hero, f, dmg, 'fire', { dir: { x: 0, y: 0, z: -1 } });
                const t = T(); while (T() - t < 0.7) { near = Math.min(near, cam.dist); light = Math.max(light, K.inlay.uPulse.value.w); bent = Math.max(bent, Math.abs(f.rig.spine.rotation.x - y0)); await new Promise(r => setTimeout(r, 2)); }
                await W(2.2); out[name] = { came: +(from - near).toFixed(2), light: +light.toFixed(2), bent: +bent.toFixed(2), back: +(from - cam.dist).toFixed(2), dark: K.inlay.uPulse.value.w };
            }
            return out;
        });
        check(blow.strong.came > 0.5 && blow.strong.light > 0.6 && blow.strong.bent > 0.3 && blow.strong.back < 0.15 && blow.strong.dark === 0, `a strong blow: the camera comes in and goes back, the runes light and go out, they are bent by it (${js(blow.strong)})`);
        check(blow.weak.came < 0.1 && blow.weak.light === 0 && blow.weak.bent < blow.strong.bent, `a weak one does none of that (${js(blow.weak)})`);
    }
    if (want('upright')) {
        await ev(() => setup());
        const see = async (width, height, gap) => { await page.setViewportSize({ width, height }); return ev(async gap => {
            const L = __EL.lab, f = await fresh(gap), c = __EL.cam.cam, V = __EL.THREE.Vector3; await W(2.6);
            const on = (q, up) => { const v = new V(q.body.position.x, q.body.position.y + up, q.body.position.z).project(c); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, H = q => ({ x: on(q, 0)[0], top: on(q, 0.9)[1], foot: on(q, -0.9)[1] }), a = H(L.hero), b = H(f);
            return { you: +(a.foot - a.top).toFixed(2), foot: +a.foot.toFixed(2), apart: +Math.abs(a.x - b.x).toFixed(2), them: [b.x, b.top, b.foot].map(n => +n.toFixed(2)), dist: +__EL.cam.dist.toFixed(1), fov: Math.round(c.fov) };
        }, gap); };
        const lie = await see(426, 196, 9), up = await see(196, 380, 9), close = await see(196, 380, 4), far = await see(196, 380, 18), back = await see(426, 196, 9), inView = q => q.them[0] > 0.06 && q.them[0] < 0.94 && q.them[1] > 0.1 && q.them[2] < 0.8;
        check([up, close, far].every(q => inView(q) && q.you < 0.26 && q.foot < 0.85), `held upright you see the ring round both, near and far, with room under your thumbs (${js([up, close, far])})`);
        check(up.dist > lie.dist + 2 && Math.abs(back.dist - lie.dist) < 0.3 && back.fov === lie.fov, `turned back, it is as it was (${js([lie, back])})`);
    }
    if (want('matter')) {
        await ev(() => setup());
        const all = await ev(async () => {
            const L = __EL.lab, M = L.moves.M, out = {};
            for (const id of ['fire.tap.still', 'fire.circle.toward', 'earth.up.still', 'earth.circle.toward', 'water.tap.still', 'water.up.toward', 'air.tap.still', 'air.down.back']) {
                const f = await fresh(id.includes('circle') || id.includes('down') ? 3 : 7), [e, m, k] = id.split('.'), was = f.c.hp; let puffs = 0, trails = 0, gouts = 0;
                L.moves.cast(L.hero, D.MOVES[e][m][k], f, {}); const t = T(); while (T() - t < 1.5) { puffs = Math.max(puffs, M.puffs.live.length); trails = Math.max(trails, M.trails.live.size); gouts = Math.max(gouts, M.gouts.length); await new Promise(r => setTimeout(r, 3)); }
                await W(2.6); out[id] = { puffs, trails, gouts, hit: +(was - f.c.hp).toFixed(1), left: M.puffs.live.length + M.gouts.length };
            }
            // Everything at once, over and over: never past what there is room for.
            const p = { x: 0, y: __EL.world.terrain.height(0, 0) + 1, z: 0 }; for (let i = 0; i < 40; i++) for (const el of ['fire', 'earth', 'water', 'air']) L.moves.story.impact(null, el, p, 2); await W(0.1); out.most = { puffs: M.puffs.live.length, gouts: M.gouts.length, stones: M.loose.length }; await W(3.2); out.after = M.puffs.live.length + M.gouts.length;
            return out;
        });
        const { most, after, ...moves } = all;
        for (const [id, q] of Object.entries(moves)) check(q.hit > 0 && q.puffs > 3 && q.trails > 0 && !q.left, `${id}: lands, throws something up, leaves a line, and it is gone after (${js(q)})`);
        check(most.puffs <= 90 && most.gouts <= 56 && !after, `a hundred and sixty at once: never more than its share (${js(most)})`);
    }
    if (want('charge')) {
        const c = await ev(async () => {
            const L = __EL.lab, F = D.GREAT.full, out = {}; let marks = 0; const was = L.onMark; L.onMark = f => { if (f.hero) marks++; was.call(L, f); };
            await setup(); L.hero.will = 0; await W(2.5); out.practice = +(2.5 / L.hero.will).toFixed(0); L.hero.will = 0.3; await until(() => L.hero.will > 0.36, 5); out.marks = marks;
            await setup({ opponent: 'duel' }); const f = L.fighters[1]; f.c.mind = () => {}; L.hero.will = f.will = 0; await W(2.5); out.clock = +(2.5 / L.hero.will).toFixed(0); out.both = f.will > 0;
            L.hero.will = 0; for (let i = 0; i < 60 && f.alive; i++) L.moves.hit(L.hero, f, 10, 'fire', { quiet: true }); out.round = +L.hero.will.toFixed(2);      // all the harm one of them can take
            const kept = L.hero.will; await until(() => L.over, 2); await until(() => !L.over, 6); out.kept = +(L.hero.will - kept).toFixed(2);
            L.choose('opponent', 'partners'); out.fresh = +L.hero.will.toFixed(2); L.onMark = was; return out;
        });
        check(c.practice >= 18 && c.practice <= 32 && c.marks >= 1, `in Practice it takes about ${c.practice} s, and tells you on the way`);
        check(c.clock >= 90 && c.both && c.round > 0.25 && c.round < 0.6, `in a fight, ${c.clock} s by the clock alone, for both; beating somebody outright is ${Math.round(c.round * 100)}% of it`);
        check(c.kept >= 0 && c.kept < 0.2 && c.fresh < 0.05, `what is gathered goes on to the next round, and a new match begins with none (${js(c)})`);
    }
    if (want('cost')) {
        await ev(() => setup()); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const cost = await ev(async () => {
            const L = __EL.lab, out = {}, take = async (o, s = 1.4) => { let ms = [], calls = 0, tris = 0; const m = L.moves, S = L.stage, u = m.update, v = S.update; m.update = function (dt) { const a = performance.now(); u.call(this, dt); ms.push(performance.now() - a); const i = R.info(); calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles || 0); }; await W(s); m.update = u; S.update = v; ms.sort((a, b) => a - b); out[o] = { half: +ms[ms.length >> 1].toFixed(1), most: +ms[Math.floor(ms.length * 0.95)].toFixed(1), calls, tris, n: ms.length }; };
            await fresh(); await W(1); await take('nothing');
            for (const id of ['fire.circle.toward', 'earth.circle.toward', 'water.circle.breaker', 'water.up.toward', 'air.circle.blades']) { const f = await fresh(), [e, m, k] = id.split('.'); L.moves.cast(L.hero, D.MOVES[e][m][k], f, {}); await W(0.35); await take(id, 0.7); }
            return out;
        });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        for (const [k, v] of Object.entries(cost)) console.log(`       ${k.padEnd(22)} ${js(v)}`);
        check(Object.values(cost).every(v => v.n > 0 && v.half < 12), 'no move takes the time of a frame, on a processor four times slower');
    }
    check(!errors.length, `no page or shader errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await browser.close(); console.log(bad ? `ARENA FAIL (${bad})` : 'ARENA OK'); process.exit(bad ? 1 : 0);
})();
