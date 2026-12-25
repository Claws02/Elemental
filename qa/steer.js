// ============================================================
// STEER — the thumb stays down and leads; one move goes on from another (D-036)
//
//   lead     by touch: a quick swipe goes straight; dragged on, it bends that way, stops, comes back; let go, it turns in at them;
//            held still, it is the jet or the ride it always was, and a drag aims the jet
//   kinds    every kind of move follows: waves, whips, breaths, rain, rings, walls, rushes, leaps
//   chains   Spike, Closing Ring, Return Cut, and the six ends of a pair; and none of them when it isn't one
//   bots     good ones lead what they throw, and go on from one to the next; easy ones don't
//   shapes   thirty ways of making a move, told apart by the body
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/steer.js [lead kinds chains bots shapes]   (none named: all of them)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
    page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 400)}`); setTimeout(() => process.exit(1), 200); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a), only = process.argv.slice(2), want = n => !only.length || only.includes(n);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ id: 2, x, y }] });
    await page.goto(`${BASE}?scene=training`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
    await ev(async () => {
        const L = __EL.lab, D = await import(location.pathname.replace(/\/[^/]*$/, '') + '/src/data/training.js'), T = () => __EL.particles.t;
        window.D = D; window.T = T;
        window.W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 4)); };
        window.until = async (f, s = 4) => { const t = T(); while (T() - t < s) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 4)); } return f(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'on', rings: 'off', power: 'one' }, o); L.start(); await W(0.3); L.next(); };
        // You at +z, one of them `gap` m off at -z who only stands there, everybody else away.
        window.fresh = async (gap = 9, up = 0) => {
            await until(() => !L.wait && !L.hero.rush); L.moves.clear(); L.letGo(); L.touch = L.queued = null;
            const H = (x, z) => __EL.world.terrain.height(x, z), f = L.target;
            for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); }
            for (const [q, z, y] of [[L.hero, gap / 2, up], [f, -gap / 2, 0]]) { q.body.position.set(0, H(0, z) + 1 + y, z); q.body.velocity.set(0, y ? 2 : 0, 0); q.heldT = 0; q.breath = 1; }
            L.combo = null; await W(up ? 0.02 : 0.25);
            return f;
        };
        // Cast, and say every frame where `pick` is, till it is gone.
        window.watch = async (pick, secs = 3) => { const P = []; const t = T(); let seen = false; while (T() - t < secs) { const q = pick(); if (q) { seen = true; const p = q.p || q; P.push({ t: +(T() - t).toFixed(2), x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }); } else if (seen) break; await new Promise(r => requestAnimationFrame(r)); } return P; };
        window.hits = () => { const m = L.moves, was = m.hit, n = []; m.hit = function (by, to, dmg, el, o) { if (by.hero && to === L.target) n.push(+dmg.toFixed(1)); return was.call(this, by, to, dmg, el, o); }; n.stop = () => { m.hit = was; return n; }; return n; };
    });

    if (want('lead')) {
        await ev(() => setup());
        // The stroke, then on from its end by these steps, each held `rest` s of game time; then the thumb is lifted.
        const go = async (stroke, steps, { gap = 9, rest = 0.16, shot = true } = {}) => {
            await ev(g => fresh(g), gap);
            await ev(() => { window.__h = hits(); window.__P = watch(() => __EL.lab.moves.shots.find(s => s.by.hero && s.t >= 0), 5); window.__bend = 0; });
            let [x, y] = stroke[0];
            // A finger that rests and drags has a quarter of a second for it: made in the page, frame by frame, or a slow machine is always too late.
            if (stroke.length === 1) await ev(async ([x, y, steps, rest]) => { const L = __EL.lab, f = () => new Promise(r => requestAnimationFrame(r)); L.press(x, y); await until(() => L.touch?.beat || L.holdOn, 1); for (const [dx, dy] of steps) { for (let i = 0; i < 6; i++) { x += dx / 6; y += dy / 6; L.drag(x, y); await f(); } await W(rest); } L.release({ x, y }); }, [x, y, steps, rest]);
            // A quick one is sent all at once: point by point, each waits for a frame, and at ten a second a tap is a hold.
            if (stroke.length > 1 && !steps.length) { await Promise.all([touch('touchStart', x, y), ...stroke.slice(1).map(q => touch('touchMove', ...q)), touch('touchEnd')]); return seen(); }
            if (stroke.length > 1) await touch('touchStart', x, y);
            for ([x, y] of stroke.slice(1)) await touch('touchMove', x, y);
            if (stroke.length > 1) for (const [dx, dy] of steps) { for (let i = 0; i < 3; i++) { x += dx / 3; y += dy / 3; await touch('touchMove', x, y); } if (rest) await ev(s => W(s), rest); }
            if (stroke.length > 1) await touch('touchEnd');
            return seen();
        };
        const seen = () => ev(async () => { const P = await __P; await W(0.1); const X = P.map(p => p.x), dz = P.map(p => p.z); return { name: __EL.lab.moves.tales.at(-1)?.name, led: !!__EL.lab.moves.tales.at(-1)?.steer, hit: __h.stop().length, out: X.length ? Math.max(...X.map(Math.abs)) : -1, side: X.length ? X.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0) : 0, up: P.length ? Math.max(...P.map(p => p.y)) - P[0].y : 0, back: P.some((p, i) => i > 3 && p.z > P[i - 3].z + 0.25) }; });
        const tap = [[600, 200]], up = [[600, 260], [602, 230], [603, 200], [604, 170]];
        const plain = await go([[600, 200], [601, 200]], [], {}), plainUp = await go(up, [], {});
        check(plain.name === 'Fireball' && plain.hit && plain.out < 0.6 && !plain.led && plainUp.name === 'Boulder' && !plainUp.led, `a quick tap or swipe goes as it always did, straight at them (${JSON.stringify([plain, plainUp])})`);
        const right = await go(tap, [[62, 0]], { gap: 14, rest: 0.45 }), left = await go(tap, [[-62, 0]], { gap: 14, rest: 0.45 });
        check(right.name === 'Fireball' && right.led && left.led && right.out > 1.2 && left.out > 1.2 && right.side * left.side < 0, `a finger that rests and then drags bends the fireball that way, either way (${JSON.stringify([right, left])})`);
        check(right.hit + left.hit >= 1, `let go, it turns in at them again (${right.hit}, ${left.hit})`);
        const turn = await go(up, [[60, 0]], { gap: 14, rest: 0.5 });
        check(turn.name === 'Boulder' && turn.led && turn.out > 0.8, `a corner in the stroke: the boulder goes up, and then where it is led (${JSON.stringify(turn)})`);
        const stop = await go(up, [[0, 70], [0, 30]], { gap: 14, rest: 0.6 });
        check(stop.name === 'Boulder' && stop.led && stop.back, `dragged back down, it stops and comes back (${JSON.stringify(stop)})`);
        // Held still: as ever. And the jet goes where the thumb goes.
        await ev(() => fresh(6)); await touch('touchStart', 600, 200);
        const jet = await ev(async () => { const L = __EL.lab; await until(() => L.holdOn, 2); const h = hits(); await W(0.5); return { el: L.holdOn?.el, hit: h.stop().length }; });
        for (let i = 1; i <= 4; i++) await touch('touchMove', 600 + i * 18, 200);
        const aimed = await ev(async () => { const L = __EL.lab; await W(0.15); const h = hits(); await W(0.6); return { el: L.holdOn?.el, hit: h.stop().length, x: L.bend?.x }; });
        await touch('touchEnd');
        check(jet.el === 'fire' && jet.hit > 1 && aimed.el === 'fire' && aimed.hit === 0 && aimed.x > 0.8 && await ev(() => !__EL.lab.holdOn && !__EL.lab.bend), `kept still it is the jet; dragged, the jet is aimed off them (${JSON.stringify([jet, aimed])})`);
        await ev(() => fresh(9)); await touch('touchStart', 600, 260); for (const [x, y] of up.slice(1)) await touch('touchMove', x, y);
        const rides = await ev(() => until(() => __EL.lab.hero.ride?.el, 2)); await touch('touchEnd');
        check(!!rides, `swiped up and kept still, you still ride (${rides})`);
    }

    if (want('kinds')) {
        await ev(() => setup());
        // What the thumb did, given straight to the move. `see` says, each frame, a number that must differ from the same move left alone.
        const jobs = [
            ['earth.up.toward', 1, 0, 'wave'], ['water.up.toward', -1, 0, 'wave'], ['water.side.still', 1, 0, 'sweep'], ['fire.side.back', 1, 0, 'sweep'], ['fire.tap.air', 1, 0, 'cone'], ['fire.down.still', 1, 0, 'shot'],
            ['water.circle.still', 1, 0, 'zone'], ['earth.up.back', 1, 0, 'wall'], ['air.side.toward', 1, 0, 'hero'], ['air.up.back', 1, 0, 'hero'], ['fire.up.still', 1, 0, 'pillar'], ['water.down.back', 0, -1, 'back'],
        ];
        const out = await ev(async jobs => {
            const L = __EL.lab, m = L.moves, R = [];
            for (const [id, x, y, kind] of jobs) {
                const [el, mo, st] = id.split('.'), far = [];
                for (const on of [false, true]) {
                    await fresh(9, st === 'air' ? 2.5 : 0);
                    const B = { x: on ? x : 0, y: on ? y : 0, on, path: on && kind === 'wall' ? Array.from({ length: 8 }, (_, i) => ({ x: 1 + i * x, y: y * i })) : [] }; let cones = 0, sweeps = 0, best = 0, backs = 0, px = 0, last = null; const c = m._cone, d = m._flail;
                    m._cone = function (...a) { cones++; return c.apply(this, a); }; m._flail = function (...a) { sweeps++; return d.apply(this, a); };
                    const ring = __EL.juice.ring, juice = __EL.juice; juice.ring = function (p, ...a) { px = Math.max(px, Math.abs(p.x)); return ring.call(this, p, ...a); };
                    const mv = L.cast(L.hero, el, mo, st, L.target, { bend: B, way: 1 }), t = T();
                    while (T() - t < 2.2) {
                        const q = kind === 'wave' || kind === 'back' ? m.waves[0] : kind === 'zone' ? m.zones[0] : kind === 'wall' ? m.walls.reduce((a, w) => !a || Math.abs(w.x) > Math.abs(a.x) ? w : a, null) : kind === 'shot' ? m.shots[0]?.p : kind === 'sweep' ? m.sweeps[0]?.at : kind === 'hero' ? L.hero.body.position : null;
                        if (q) { best = Math.max(best, Math.abs(q.x)); if (last !== null && q.z > last + 0.01) backs++; last = q.z; }
                        await new Promise(r => requestAnimationFrame(r));
                    }
                    delete m._cone; delete m._flail; delete juice.ring;
                    far.push(kind === 'cone' ? cones : kind === 'pillar' ? +px.toFixed(2) : kind === 'back' ? backs : +(best + sweeps * 0.01).toFixed(2));
                }
                R.push([L.moveOf(el, mo, st).name, kind, ...far]);
            }
            return R;
        }, jobs);
        for (const [name, kind, plain, led] of out) check(kind === 'cone' ? led === plain + 1 : led > plain + (kind === 'back' ? 3 : 0.3), `${name}, led: ${{ wave: 'it turns', sweep: 'it reaches round further', cone: 'it is turned, once', shot: 'it drifts as it falls', zone: 'it moves over the ground', wall: 'it goes on that way', hero: 'they turn with it', pillar: 'it comes up where it is led', back: 'it comes back' }[kind]} (${plain} → ${led})`);
        // Two things turned on their head: nothing led is stronger for having been.
        const same = await ev(async () => { const L = __EL.lab; await fresh(7); const h = hits(); L.cast(L.hero, 'water', 'side', 'still', L.target, { bend: { x: 0, y: 0.3, on: true } }); await W(2); const a = h.stop(); return a; });
        check(same.length >= 2 && same.slice(1).every(d => d < same[0] * 0.7), `a whip kept going strikes again, for less (${same})`);
    }

    if (want('chains')) {
        await ev(() => setup());
        const nine = await ev(async () => {
            const L = __EL.lab, m = L.moves, out = {}, said = []; const on = L.onCombo; L.onCombo = function (n, ...a) { if (a[0].hero) said.push(n); return on.call(this, n, ...a); };
            const cast = async (el, mo, st = 'still', o = {}) => { await until(() => L.hero.ready, 3); L.hero.breath = 1; L.cast(L.hero, el, mo, st, L.target, o); await until(() => !L.hero.casting, 2); };
            const run = async (name, go) => { await fresh(4.5); said.length = 0; const h = hits(), hp = L.target.c.hp; await go(); await W(1.6); out[name] = { said: said.slice(), hurt: +h.stop().reduce((a, b) => a + b, 0).toFixed(0) }; };
            await run('Spike', async () => { await cast('water', 'up'); await until(() => L.target.height > 1, 2); await cast('fire', 'down', 'toward'); });
            await run('Closing Ring', async () => { await cast('water', 'circle'); await W(0.4); await cast('water', 'tap'); });
            await run('Return Cut', async () => { await cast('air', 'side', 'still', { way: 1 }); await cast('air', 'side', 'still', { way: -1 }); });
            await run('same way twice', async () => { await cast('air', 'side', 'still', { way: 1 }); await cast('air', 'side', 'still', { way: 1 }); });
            await run('down on somebody standing', async () => { await cast('water', 'down'); });
            for (const [pair, a, b] of [['Freeze', 'water', 'air'], ['Firestorm', 'air', 'fire'], ['Lava', 'earth', 'fire'], ['Steam', 'fire', 'water'], ['Mud', 'water', 'earth'], ['Sandstorm', 'earth', 'air']]) await run(D.FINISH[pair].name, async () => { L.hero.charge = null; m.hit(L.hero, L.target, 3, b, { chain: { from: a } }); await W(0.2); await cast(b, 'down'); });
            await run('too late', async () => { L.hero.charge = null; m.hit(L.hero, L.target, 3, 'air', { chain: { from: 'water' } }); await W(D.CHAIN.end + 0.2); await cast('air', 'down'); });
            L.onCombo = on; return out;
        });
        for (const [name, r] of Object.entries(nine)) {
            const none = ['same way twice', 'down on somebody standing', 'too late'].includes(name), known = ['Spike', 'Closing Ring', 'Return Cut', 'Shatter', 'Fire Tornado', 'Eruption', 'Scalding Rain', 'Swallowed', 'Buried'];
            check(none ? !r.said.some(n => known.includes(n)) : r.said.includes(name) && r.hurt > 12, `${name}: ${none ? 'nothing more than the moves themselves' : 'made, and it hurts'} (${JSON.stringify(r)})`);
        }
        // Made with the thumb: up, and down again.
        await ev(() => fresh(4.5)); await ev(() => { __EL.lab.set.element = 'water'; __EL.lab.combo = null; });
        const stroke = async (...p) => { await touch('touchStart', ...p[0]); for (const q of p.slice(1)) await touch('touchMove', ...q); await touch('touchEnd'); };
        await stroke([600, 260], [602, 220], [603, 170]); const offered = await ev(async () => { const L = __EL.lab; return until(() => L.list().find(q => q.motion === 'down')?.combo === 'Spike', 2); }); await stroke([600, 170], [601, 220], [602, 260]);
        const spiked = await ev(() => until(() => __EL.lab.combo === 'Spike', 2));
        check(offered && spiked, `by thumb: a geyser, the list says Spike beside the swipe down, and a swipe down makes it (${[offered, spiked]}, ${await ev(() => __EL.lab.moves.tales.slice(-3).map(t => t.name))})`);
    }

    if (want('bots')) {
        const bots = {};
        for (const skill of ['easy', 'hard']) bots[skill] = await ev(async skill => {
            const L = __EL.lab, m = L.moves; await setup({ opponent: 'ffa', skill }); let led = 0, casts = 0, chains = 0; const seen = new Set();
            const on = L.onCombo; L.onCombo = function (n, by, ...a) { if (!by.hero && !Object.values(D.COMBOS).some(c => c.name === n)) { chains++; seen.add(n); } return on.call(this, n, by, ...a); };
            const c = m.cast; m.cast = function (by, mv, t, o) { if (!by.hero) { casts++; if (o?.bend) led++; } return c.call(this, by, mv, t, o); };
            const t = T(); while (T() - t < 45 && (skill === 'easy' || led < 4 || chains < 2 || T() - t < 8)) { await W(0.5); for (const f of L.fighters) if (!f.hero) f.c.hp = f.c.maxHp; if (skill === 'easy' && T() - t > 15) break; }
            delete m.cast; L.onCombo = on; return { casts, led, chains, seen: [...seen] };
        }, skill);
        check(bots.easy.casts > 4 && !bots.easy.led && bots.hard.led >= 4 && bots.hard.chains >= 2, `hard ones lead what they throw and go on from one move to the next; easy ones don't lead (${JSON.stringify(bots)})`);
    }

    if (want('shapes')) {
        await ev(() => setup());
        // The body, joint by joint, as each way of making a move is held: no two alike, for you and for them.
        const r = await ev(async () => {
            const L = __EL.lab, P = {}, near = [];
            await fresh(9); const A = __EL.player.anim;
            for (const m of D.MOTIONS) for (const part of ['wind', 'end']) for (const s of ['still', 'toward', 'back']) { L.hero.posing = { t: 9, el: 'fire', mode: `${m}.${s}.${part}` }; await W(0.45); P[`${m}.${s}.${part}`] = Object.values(A.p).flat().filter(Number.isFinite); }
            L.hero.posing = null;
            const K = Object.keys(P); let least = 9;
            for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const d = Math.sqrt(P[K[i]].reduce((a, v, n) => a + (v - (P[K[j]][n] ?? 0)) ** 2, 0)), same = K[i].split('.')[0] === K[j].split('.')[0] && K[i].split('.')[2] === K[j].split('.')[2]; if (d < (same ? 0.3 : 0.9)) near.push([K[i], K[j], +d.toFixed(2)]); least = Math.min(least, d); }
            return { n: K.length, near, least: +least.toFixed(2) };
        });
        check(r.n === 30 && !r.near.length, `every way of making a move has a body of its own, in the wind-up and after (${JSON.stringify(r)})`);
    }

    check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    console.log(bad ? `${bad} FAILED` : 'STEER OK');
    await browser.close();
    process.exit(bad ? 1 : 0);
})();
