// ============================================================
// SUBTYPES — lightning, ice, lava and crystal (D-050)
//
//   moves   all twenty, cast at somebody standing there: each hits, takes more breath than an ordinary one, and leaves nothing behind
//   spark   by touch: held till it sparks, every stroke is the special one; made at once, led before it, kept still after it, or without the breath, it is not; what shows
//   pairs   any two of the eight make something, and a swipe down ends it; crystals break; lightning goes further in the wet
//   own     what is each one's own: jumps, strikes what flies in, sends back, closes, adds up, burns where it lies
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/subtypes.js [moves spark pairs own]   (none named: all of them)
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
        // Cast `id` at whoever is `gap` m off. → what it did to them, and to you.
        window.does = async (id, { gap = 7, high = 0, secs = 2.6, run = null, hurt = 0 } = {}) => {
            const [el, mo, key] = id.split('.'), m = L.moves, f = await fresh(gap, high), was = m.hit, tell = m.tell, out = { hit: 0, harm: 0, first: 0, last: 0, far: [], told: [], shots: 0, up: 0 };
            m.hit = function (by, to, dmg, ...a) { if (by.hero && to === f) { out.hit++; out.harm += dmg; out.last = +(T() - t0).toFixed(2); out.first ||= out.last; } return was.call(this, by, to, dmg, ...a); };
            m.tell = function (mv, k, t) { out.told.push(t); return tell.call(this, mv, k, t); };
            if (hurt) L.hero.vitals.health -= hurt;
            const hp = L.hero.vitals.health, life = f.c.hp, h0 = L.hero.body.position.clone(), t0 = T(); m.cast(L.hero, __D.MOVES[el][mo][key], f, {});
            while (T() - t0 < secs) { run?.(f, T() - t0, m, L.hero, out); out.shots = Math.max(out.shots, m.shots.filter(s => s.by.hero).length); out.up = Math.max(out.up, +(f.body.velocity.y).toFixed(1)); out.hid ||= L.hero.hiddenT > 0; out.near = Math.min(out.near ?? 99, L.hero.body.position.distanceTo(f.body.position)); await new Promise(r => setTimeout(r, 4)); }
            m.hit = was; m.tell = tell; clearInterval(window.__up);
            const p = L.hero.body.position; out.harm = +out.harm.toFixed(1); out.lost = +(life - f.c.hp).toFixed(1); out.near = +out.near.toFixed(1); out.gap = +p.distanceTo(f.body.position).toFixed(1); out.moved = +Math.hypot(p.x - h0.x, p.z - h0.z).toFixed(1); out.healed = +(L.hero.vitals.health - hp).toFixed(1); out.state = { frozen: f.held?.kind || '', slow: f.slowT > 0 }; out.told = [...new Set(out.told)];
            return out;
        };
        window.__D = await import('./src/data/training.js'); window.__B = await import('./src/data/subtypes.js');
    });
    const line = (from, len, deg, n = 10) => Array.from({ length: n + 1 }, (_, i) => [from[0] + Math.cos(deg / 57.3) * len * i / n, from[1] - Math.sin(deg / 57.3) * len * i / n]);
    const ring = ([x, y], r = 55, n = 18) => Array.from({ length: n + 1 }, (_, i) => [x - r + Math.cos(i / n * 6.6) * r, y + Math.sin(i / n * 6.6) * r]);
    const touch = async (pts, ms) => {
        const t = Date.now() / 1000;
        await Promise.all([...pts.map((p, i) => cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', timestamp: t + ms / 1000 * i / Math.max(1, pts.length - 1), touchPoints: [{ x: p[0], y: p[1], id: 3 }] })), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: t + ms / 1000, touchPoints: [] })]);
    };

    if (want('moves')) {
        await ev(() => setup());
        const ids = await ev(() => Object.values(__B.SUBMOVES).flatMap(e => Object.values(e).flatMap(m => Object.values(m).map(v => v.id))));
        check(ids.length === 20, `twenty: five strokes for each of the four (${ids.length})`);
        for (const id of ids) {
            const r = await ev(id => does(id, { gap: /air.circle|water.circle/.test(id) ? 2.6 : /fire.circle/.test(id) ? 3 : 7, secs: 3 }), id);
            check(id === 'earth.side.crystal' || (r.hit > 0 && r.harm > 6 && r.harm < 60), `${id.padEnd(24)} ${js({ hit: r.hit, harm: r.harm, first: r.first })}`);
        }
        const dear = await ev(async () => {
            const L = __EL.lab, r = [];
            for (const e of __D.ELEMENTS) for (const m of ['tap', 'down']) { const c = []; for (const sub of [false, true]) { L.set.element = e; await fresh(7); L.motion(m, 'still', L.t, { sub }); await W(0.12); c.push(+(1 - L.hero.breath).toFixed(2)); } r.push(c); }
            L.set.element = 'all'; return r;
        });
        check(dear.every(([a, b]) => b > a * 1.4 && b < 0.6), `each takes more breath than the ordinary one (${js(dear)})`);
        const left = await ev(async () => { __EL.lab.moves.clear(); await W(0.3); const s = __EL.lab.moves.subs; return [s.marks.length, (s.drops || []).length, s.arcs.live.length]; });
        check(left.every(n => !n), `cleared, nothing of them is left (${js(left)})`);
    }

    if (want('spark')) {
        await ev(() => setup({ element: 'air' }));
        await ev(() => { window.__c = []; const m = __EL.lab.moves, c = m.cast; m.cast = function (by, mv, ...a) { if (by.hero) window.__c.push(mv.id); return c.call(this, by, mv, ...a); }; });
        const at = [560, 190], still = [at, [561, 190]], sub = () => ev(() => until(() => __EL.lab.touch?.sub, 2)), one = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 3 }] : [] });
        const made = async f => { await ev(async () => { await fresh(8); window.__c.length = 0; const L = __EL.lab; L.lock(L.nearest(L.hero)); }); await f(); await ev(() => until(() => window.__c.length, 1.5)); return ev(() => window.__c.slice()); };
        // Down, still till it sparks, then the stroke, stamped as quick as a hand makes it.
        const held = async (pts, ms) => { await one('touchStart', pts[0]); await sub(); const t = Date.now() / 1000; for (let i = 1; i < pts.length; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', timestamp: t + ms / 1000 * i / pts.length, touchPoints: [{ x: pts[i][0], y: pts[i][1], id: 3 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: t + ms / 1000, touchPoints: [] }); };
        const from = {}, plain = {}, all = { tap: [[at], 0], up: [line(at, 130, 92), 120], down: [line(at, 130, -90), 120], side: [line(at, 150, 181), 120], circle: [ring(at), 420] };
        for (const [m, [pts, ms]] of Object.entries(all)) { from[m] = (await made(() => held(pts, ms)))[0]; plain[m] = (await made(() => touch(m === 'tap' ? still : pts, ms || 60)))[0]; }
        check(Object.entries(from).every(([m, id]) => id === `air.${m}.lightning`), `held till it sparks, every stroke is the special one (${js(from)})`);
        check(Object.entries(plain).every(([m, id]) => id?.startsWith(`air.${m}.`) && !/lightning/.test(id)), `made at once, every stroke is what it was (${js(plain)})`);
        // A quick tap and a quick swipe that a slow phone only hears of late: what the hand did counts.
        const late = {}; for (const [m, pts] of [['tap', [at]], ['up', line(at, 130, 92)]]) late[m] = (await made(async () => { const t = Date.now() / 1000, go = (type, p, i) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: t + 0.01 * i, touchPoints: p ? [{ x: p[0], y: p[1], id: 3 }] : [] }); await go('touchStart', pts[0], 0); await sub(); for (let i = 1; i < pts.length; i++) await go('touchMove', pts[i], i); await go('touchEnd', null, pts.length + 5); }))[0];
        check(late.tap?.startsWith('air.tap.') && late.up?.startsWith('air.up.') && !/lightning/.test(js(late)), `quick by the hand and heard of late, it is the ordinary move (${js(late)})`);
        // How it was swung is read from the stroke, not from the wait before it.
        const pace = await ev(async () => { const L = __EL.lab, w = L._swing; window.__s = []; L._swing = function (...a) { const r = w.apply(this, a); window.__s.push(r.swing?.w ?? 0); return r; }; }); void pace;
        await made(() => held(line(at, 130, 92), 120)); const swung = await ev(() => { delete __EL.lab._swing; return window.__s; });
        check(swung.length && Math.abs(swung.at(-1)) < 0.5, `the wait does not make it a slow, heavy stroke (${js(swung)})`);
        // Down a moment, and led before it sparks: the tap it was, and yours to steer.
        const led = await made(async () => { await ev(async () => { const L = __EL.lab; L.press(560, 190); await until(() => L.touch?.beat || L.touch?.sub, 1); for (const d of [12, 30, 55]) L.drag(560 + d, 190); window.__led = { lead: !!L.touch?.lead, sub: !!L.touch?.sub }; L.release({ x: 615, y: 190 }); }); });
        check(led[0]?.startsWith('air.tap.') && !/lightning/.test(led[0]) && await ev(() => __led.lead && !__led.sub), `moved before it sparks, it is a tap you lead, as ever (${js(led)})`);
        // Kept still after it, or without the breath for one: the element, kept up.
        const jet = async breath => { await ev(async b => { await fresh(8); const L = __EL.lab; L.hero.breath = b; window.__t = T(); window.__keep = setInterval(() => { if (!L.holdOn) L.hero.breath = b; }, 4); }, breath); await one('touchStart', at); const r = await ev(async () => { const L = __EL.lab; let lit = false; const t0 = performance.now(); await until(() => { lit ||= !!L.touch?.sub; return L.holdOn; }, 3); return { on: L.holdOn?.el, lit, ms: Math.round(performance.now() - t0) }; }); await one('touchEnd'); await ev(() => clearInterval(window.__keep)); return r; };
        const long = await jet(1), poor = await jet(0.2);
        check(long.on === 'air' && long.lit && poor.on === 'air' && !poor.lit && poor.ms < long.ms - 300, `kept still, it is held on to; with no breath for a special one there is no spark, and it comes sooner (${js([long, poor])})`);
        const none = await made(async () => { await ev(() => { window.__out = setInterval(() => { __EL.lab.hero.breath = 0.12; }, 4); }); await touch(line(at, 130, 92), 120); }); await ev(() => clearInterval(window.__out));
        check(!none.some(n => /lightning/.test(n)), `with no breath for one, a stroke is still a stroke (${js(none)})`);
        // Seen: the ring round the thumb, the light in the hand, and the list.
        const seen = async element => { await ev(async e => { await setup({ element: e }); await fresh(8); await W(0.3); }, element); const names = () => ev(() => [...document.querySelectorAll('.tr-list p')].filter(p => p.offsetParent).map(p => p.textContent.trim())), a = await names(); await one('touchStart', at); await sub();
            const r = await ev(async () => { await until(() => document.querySelector('.tr-charge').classList.contains('lit'), 1); await W(0.15); const c = document.querySelector('.tr-charge'), b = c.querySelector('svg').getBoundingClientRect(); return { lit: c.classList.contains('lit'), off: Math.round(Math.hypot(b.x + b.width / 2 - 560, b.y + b.height / 2 - 190)), w: Math.round(b.width), rune: c.style.getPropertyValue('--rune'), hands: __EL.lab.moves.subs.charged?.length }; }), b = await names(); await one('touchEnd'); await ev(() => W(1.2)); return { a, b, back: await names(), gone: await ev(() => !document.querySelector('.tr-charge').classList.contains('on') && !__EL.lab.moves.subs.charged), ...r }; };
        const S1 = await seen('air'), S4 = await seen('all');
        check([S1, S4].every(q => q.lit && q.off < 4 && q.w >= 90 && q.gone) && S1.rune !== S4.rune && S1.hands === 1 && S4.hands === 4, `sparked, a ring shows round the thumb, bigger than it, and it goes with it (${js([S1, S4].map(q => [q.off, q.w, q.rune, q.hands]))})`);
        check(S1.b.some(t => /Lightning Bolt/.test(t)) && !S1.a.some(t => /Lightning/.test(t)) && !S1.back.some(t => /Lightning/.test(t)), `and the list on the screen is the special ones, for as long (${js(S1.b)})`);
        // Made, and still led: it is no longer about to be.
        await ev(() => fresh(12)); await one('touchStart', at); await sub(); for (const p of line(at, 110, 90, 6).slice(1)) await one('touchMove', p); await ev(() => until(() => __EL.lab.touch?.lead || __EL.lab.touch?.ride, 2)); await one('touchMove', [at[0] + 30, at[1] - 110]);
        const on = await ev(async () => { await W(0.1); return [!!__EL.lab.touch?.lead, document.querySelector('.tr-charge').classList.contains('on'), __EL.lab.moves.tales.at(-1)?.name]; }); await one('touchEnd');
        check(on[0] && !on[1], `made, and led on, the ring is gone (${js(on)})`);
        check(await ev(() => !document.querySelector('.tr-sign') && document.querySelectorAll('.tr > button').length), 'there is no button for it');
    }

    if (want('pairs')) {
        await ev(() => setup());
        await ev(() => {
            window.said = async f => { const L = __EL.lab, on = L.onCombo, out = []; L.onCombo = function (n, ...a) { out.push(n); return on.call(this, n, ...a); }; const r = await f(out); L.onCombo = on; return r; };
            window.el = x => __B.SUBS[x]?.of || x; window.as = x => __B.SUBS[x] ? x : undefined;
        });
        const r = await ev(() => said(async out => {
            const L = __EL.lab, all = [...__D.ELEMENTS, ...Object.keys(__B.SUBS)], r = {};
            for (let i = 0; i < all.length; i++) for (let j = i; j < all.length; j++) {
                const f = await fresh(4), a = all[i], b = all[j]; out.length = 0;
                L.moves.hit(L.hero, f, 4, el(b), { name: 't', sub: as(b), chain: { from: a } }); await W(0.05);
                const n = out.find(s => s !== __B.GEMS.name); if (n) r[`${a}+${b}`] = n;
            }
            return r;
        }));
        check(Object.keys(r).length === 28 && new Set(Object.values(r)).size === 18, `any two of the eight make something: twenty-eight pairs, eighteen different things (${js(r)})`);
        const ends = await ev(() => said(async out => {
            const L = __EL.lab, r = {};
            for (const [a, b] of [['air', 'lightning'], ['earth', 'crystal'], ['water', 'ice'], ['fire', 'lava']]) {
                const f = await fresh(4); out.length = 0; L.lock(f); L.moves.hit(L.hero, f, 4, a, { name: 't', sub: b, chain: { from: a } }); await W(0.25);
                L.hero.breath = 1; const hp = f.c.hp; L.motion('down', 'still', L.t, {}); await W(2.4); r[out[0]] = [out.at(-1), Math.round(hp - f.c.hp)];
            }
            return r;
        }));
        check(Object.keys(ends).length === 4 && Object.entries(ends).every(([k, [n, d]]) => n !== k && d > 8) && ends.Thunderclap?.[0] === 'Thunderfall' && ends.Geode?.[0] === 'Crystal Crush', `a swipe down ends each (${js(ends)})`);
        const gems = await ev(async () => {
            const L = __EL.lab, f = await fresh(4), n = [], hit = (e, sub, o = {}) => { const hp = f.c.hp; L.moves.hit(L.hero, f, 6, e, { name: 't', sub, ...o }); n.push(f.gems?.n || 0); return +(hp - f.c.hp).toFixed(1); };
            hit('earth', 'crystal', { gems: 3 }); hit('earth', 'crystal', { gems: 3 }); const broke = hit('fire'), plain = hit('fire'); return { n, broke, plain };
        });
        check(js(gems.n) === js([3, 4, 0, 0]) && gems.broke > gems.plain + 12, `crystals stay in them, four at most, and break on the next blow of anything else (${js(gems)})`);
        const wet = await ev(async () => { const L = __EL.lab, r = []; for (const w of [0, 4]) { const f = await fresh(4); f.wetT = w; const hp = f.c.hp; L.moves.hit(L.hero, f, 10, 'air', { name: 't', sub: 'lightning' }); r.push([+(hp - f.c.hp).toFixed(1), f.held?.kind || null]); await W(1); } return r; });
        check(wet[1][0] > wet[0][0] * 1.2 && wet[1][1] === 'shocked' && !wet[0][1], `lightning hurts more in the wet, and holds them a moment (${js(wet)})`);
    }

    if (want('own')) {
        await ev(() => setup({ hurt: 'on' }));
        await ev(() => { window.mv = id => id.split('.').reduce((o, k) => o[k], __D.MOVES); window.put = (f, x, z) => f.body.position.set(x, __EL.world.terrain.height(x, z) + 1, z); window.well = () => { const v = __EL.lab.hero.vitals; v.health = v.maxHealth ?? 100; return v.health; }; });
        const jump = await ev(async () => { const L = __EL.lab, f = await fresh(8), o = L.fighters.filter(q => !q.hero && q !== f).slice(0, 2); const all = [f, ...o], hp = all.map(q => q.c.hp), t0 = T(); L.moves.cast(L.hero, mv('air.tap.lightning'), f, {}); while (T() - t0 < 1.2) { all.forEach((q, i) => put(q, i * 3, -4 - i)); await W(0.016); } return all.map((q, i) => +(hp[i] - q.c.hp).toFixed(1)); });
        check(jump.every(d => d > 3) && jump[0] > jump[1] && jump[1] > jump[2], `the bolt jumps on to whoever stands near, and is weaker each time (${js(jump)})`);
        const ran = await ev(async () => { const L = __EL.lab, r = []; for (const v of [0, 9]) { const f = await fresh(9), hp = f.c.hp, t0 = T(); L.moves.cast(L.hero, mv('air.down.lightning'), f, {}); while (T() - t0 < 1.8) { put(f, Math.min(12, v * (T() - t0)), -4.5); await W(0.016); } r.push(+(hp - f.c.hp).toFixed(1)); } return r; });
        check(ran[0] > 10 && ran[1] === 0, `Thunderbolt takes who stands still, and not who runs on (${js(ran)})`);
        const guard = await ev(async () => { const L = __EL.lab, r = []; for (const on of [false, true]) { const f = await fresh(9), me = well(); if (on) L.moves.cast(L.hero, mv('air.circle.lightning'), f, {}); await W(0.7); L.moves.cast(f, mv('fire.tap.still'), L.hero, {}); await W(1.6); r.push(+(me - L.hero.vitals.health).toFixed(1)); } return r; });
        check(guard[0] > 2 && guard[1] < 1, `Storm Ring strikes what flies in (${js(guard)})`);
        const back = await ev(async () => { const L = __EL.lab, r = []; for (const id of ['fire.tap.still', 'air.tap.lightning']) { const f = await fresh(9), hp = f.c.hp, me = well(); L.moves.cast(L.hero, mv('earth.side.crystal'), f, {}); await W(1); L.moves.cast(f, mv(id), L.hero, {}); await W(2); r.push([+(hp - f.c.hp).toFixed(1), +(me - L.hero.vitals.health).toFixed(1)]); } return r; });
        check(back.every(([them, you]) => them > 2 && you < 1), `the Mirror Wall sends a fireball back, and lightning (${js(back)})`);
        const cage = await ev(async () => { const L = __EL.lab, r = []; for (const v of [0, 8]) { const f = await fresh(6), t0 = T(); let held = 0; L.moves.cast(L.hero, mv('earth.circle.crystal'), f, {}); while (T() - t0 < 2.2) { if (v) put(f, Math.min(12, v * (T() - t0)), -3); held ||= f.held || f.rootT > 0 ? 1 : 0; await W(0.02); } r.push([held, f.gems?.n || 0]); } return r; });
        check(cage[0][0] && cage[0][1] > 0 && !cage[1][0], `the Crystal Cage closes on who stays, and not on who runs (${js(cage)})`);
        const cold = await ev(async () => { const L = __EL.lab, f = await fresh(2.6), t0 = T(); let froze = 0; L.moves.cast(L.hero, mv('water.circle.ice'), f, {}); while (T() - t0 < 4 && !froze) { if (f.held?.kind === 'frozen') froze = +(T() - t0).toFixed(2); else put(f, 0, -1.3); await W(0.03); } return froze; });
        check(cold > 0.6, `who stays in the Blizzard freezes, and not at once (${cold})`);
        const burns = await ev(async () => { const L = __EL.lab, r = {}, n = () => L.moves.zones.filter(z => z.by === L.hero).length; for (const m of ['side', 'circle', 'down']) { const f = await fresh(m === 'circle' ? 5 : 7); L.moves.cast(L.hero, mv(`fire.${m}.lava`), f, {}); await W(2); const now = n(); await W(6); r[m] = [now, n()]; } return r; });
        check(Object.values(burns).every(([a, b]) => a > 0 && b === 0), `lava lies where it was laid, and is gone in time (${js(burns)})`);
        const stone = await ev(async () => { const L = __EL.lab, Ph = await import('./src/engine/Physics.js'), C = Ph.getWorld().constructor && (await import('./src/engine/lib.js')).CANNON, f = await fresh(7), h = L.hero.body.position, b = new C.Body({ mass: 4, shape: new C.Sphere(0.3) }), at = () => { b.position.set(h.x + 0.1, h.y, h.z - 0.8); b.velocity.set(0, 0, 0); }; at(); const e = Ph.add({ body: b, tier: Ph.TIER.INTERACTIVE, id: 'pebble' }), hp = f.c.hp, t0 = T(); L.moves.cast(L.hero, mv('air.side.lightning'), f, {}); while (T() - t0 < 1.2) { at(); await W(0.01); } Ph.remove(e); return +(hp - f.c.hp).toFixed(1); });
        check(stone > 5, `a loose stone in the way doesn't stop a whole swing of it (${stone})`);
        // …and the ordinary ones that now go the way they are swiped.
        const swept = await ev(async () => {
            const L = __EL.lab, r = {};
            for (const [id, of] of [['air.side.still', m => m.shots.map(s => s.p.x)], ['earth.circle.away', () => []]].slice(0, 1)) { r[id] = []; for (const way of [1, -1]) { const f = await fresh(9), xs = [0], t0 = T(); L.moves.cast(L.hero, mv(id), f, { way }); while (T() - t0 < 1.1) { xs.push(...of(L.moves)); await W(0.016); } r[id].push(+xs.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a).toFixed(1)); } }
            return r;
        });
        check(Object.values(swept).every(([a, b]) => a * b < 0 && Math.abs(a) > 0.6), `Wind Blade comes round from the side it was swiped to (${js(swept)})`);
    }

    const real = errors.filter(e => !/favicon|404/.test(e));
    check(!real.length, `nothing thrown (${real.slice(0, 3).join(' | ')})`);
    await browser.close();
    console.log(bad ? `SUBTYPES FAIL (${bad})` : 'SUBTYPES PASS');
    process.exit(bad ? 1 : 0);
})();
