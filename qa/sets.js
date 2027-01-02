// ============================================================
// SETS — the moves you choose (D-042)
//
//   moves    every one of the forty-seven new ones, cast at somebody standing there: it hits, or does what it is for
//   ways     what each new thing does: splits, comes back, skips, waits, walks in a row, comes from both sides, lies in wait, drains, hides
//   mine     a set chosen by touch: the move is on the swipe, a stroke belongs to another element, it is kept, and shuffled, and put back
//   others   whoever fights as you do has your set; the bots have something new; the Lessons teach the list
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/sets.js [moves ways mine look others]   (none named: all of them)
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
            const [el, mo, key] = id.split('.'), m = L.moves, f = await fresh(gap, high), was = m.hit, tell = m.tell, shot = m.shot, out = { hit: 0, harm: 0, first: 0, last: 0, far: [], told: [], shots: 0, up: 0 };
            m.hit = function (by, to, dmg, ...a) { if (by.hero && to === f) { out.hit++; out.harm += dmg; out.last = +(T() - t0).toFixed(2); out.first ||= out.last; } return was.call(this, by, to, dmg, ...a); };
            // Counted as each is made: on a slow machine three can be made and land between two looks at them.
            m.shot = function (...a) { const q = shot.apply(this, a); out.shots = Math.max(out.shots, this.shots.filter(s => s.by.hero && !s.dead).length); return q; };
            m.tell = function (mv, k, t) { out.told.push(t); return tell.call(this, mv, k, t); };
            if (hurt) L.hero.vitals.health -= hurt;
            const hp = L.hero.vitals.health, life = f.c.hp, h0 = L.hero.body.position.clone(), t0 = T(); m.cast(L.hero, __D.MOVES[el][mo][key], f, {});
            while (T() - t0 < secs) { run?.(f, T() - t0, m, L.hero, out); out.shots = Math.max(out.shots, m.shots.filter(s => s.by.hero).length); out.up = Math.max(out.up, +(f.body.velocity.y).toFixed(1)); out.hid ||= L.hero.hiddenT > 0; out.near = Math.min(out.near ?? 99, L.hero.body.position.distanceTo(f.body.position)); await new Promise(r => setTimeout(r, 4)); }
            m.hit = was; m.tell = tell; m.shot = shot; clearInterval(window.__up);
            const p = L.hero.body.position; out.harm = +out.harm.toFixed(1); out.lost = +(life - f.c.hp).toFixed(1); out.near = +out.near.toFixed(1); out.gap = +p.distanceTo(f.body.position).toFixed(1); out.moved = +Math.hypot(p.x - h0.x, p.z - h0.z).toFixed(1); out.healed = +(L.hero.vitals.health - hp).toFixed(1); out.state = { frozen: f.held?.kind || '', slow: f.slowT > 0 }; out.told = [...new Set(out.told)];
            return out;
        };
        window.__D = await import('./src/data/training.js'); window.__S = await import('./src/training/Sets.js');
    });
    const line = (len, deg, n = 10) => Array.from({ length: n + 1 }, (_, i) => [610 + Math.cos(deg / 57.3) * len * (i / n - 0.5), 200 - Math.sin(deg / 57.3) * len * (i / n - 0.5)]);

    if (want('moves')) {
        await ev(() => setup());
        const ids = await ev(() => __D.ELEMENTS.flatMap(e => __D.MOTIONS.flatMap(m => Object.values(__D.MOVES[e][m]).filter(v => v.spare).map(v => v.id))));
        check(ids.length === 47, `forty-seven new moves (${ids.length})`);
        for (const id of ids) {
            const r = await ev(id => { const mv = id.split('.').reduce((o, k) => o[k], __D.MOVES), near = __S.role(mv) === 'near' && !mv.mine; return does(id, { gap: near ? 3 : 7, run: mv.mine ? (f, t, m) => { const z = m.zones.find(z => z.mv.mine); if (z && t > 1.2) f.body.position.set(z.x, z.y + 1, z.z); } : null }); }, id);
            check(id === 'air.up.vanish' ? r.hid && r.moved > 2 : r.hit > 0 && r.harm > 4 && r.harm < 45, `${id.padEnd(22)} ${js(r)}`);
        }
    }
    if (want('ways')) {
        await ev(() => setup());
        const split = await ev(() => does('fire.tap.split')), whole = await ev(() => does('fire.tap.split', { gap: 2.5 }));
        check(split.shots === 3 && split.hit === 3 && whole.told.length && whole.hit >= 1, `Split Flame is one, then three, and all three find them (${js(split)})`);
        const back = await ev(() => does('air.side.again')), gone = await ev(() => does('air.side.again', { run: (f, t, m, h, o) => { if (o.hit) f.body.position.x = 9; } }));
        check(back.hit === 2 && gone.hit === 1, `Returning Wind goes through, and again on its way back; who has moved off is only hit once (${js([back.hit, back.first, back.last, gone.hit])})`);
        const home = await ev(async () => { await does('fire.side.crescent', { secs: 3.2 }); return __EL.lab.moves.shots.filter(s => s.mv.returns).length; });
        check(home === 0, 'and it is gone when it reaches the hand');
        const skip = await ev(() => does('earth.tap.skip', { gap: 9 })), jumped = await ev(() => does('earth.tap.skip', { gap: 9, run: (f, t) => { const p = f.body.position; if (t < 1.5) { p.y = __EL.world.terrain.height(p.x, p.z) + 2.3; f.body.velocity.y = 0; } } }));
        check(skip.hit === 1 && skip.told.some(t => /skips/.test(t || '')) && jumped.hit === 0, `Skipping Stone hits the legs, and goes under a jump (${js([skip.hit, jumped.hit])})`);
        const wait = await ev(async () => { const L = __EL.lab; let y = 0, stays = 0; const r = await does('fire.tap.embers', { run: (f, t, m, h) => { const s = m.shots.filter(s => s.by === h); if (t > 0.35 && t < 0.6) { stays = Math.max(stays, s.filter(q => q.t < 0).length); y = Math.max(y, ...s.map(q => q.p.y - h.body.position.y)); } } }); return { ...r, y, stays }; });
        check(wait.stays === 4 && wait.y > 0.6 && wait.first > 0.9 && wait.last - wait.first > 0.3, `Waiting Embers wait over the shoulders, all four, then go one by one (${js([wait.stays, +wait.y.toFixed(2), wait.first, wait.last])})`);
        const row = await ev(async () => { const at = [], m = __EL.lab.moves, was = m._pillar; m._pillar = function (by, mv, to, a, b, spot) { if (spot) at.push(+spot.z.toFixed(1)); return was.call(this, by, mv, to, a, b, spot); }; const r = await does('earth.up.teeth'), close = await does('earth.up.teeth', { gap: 2 }); m._pillar = was; return { ...r, close: close.lost, once: r.lost, at: at.slice(0, 5) }; });
        check(row.at.length === 5 && row.at.every((z, i) => !i || z < row.at[i - 1]) && row.at.at(-1) < -3.6 && row.once > 8 && Math.abs(row.close - row.once) < 4, `Stone Teeth come up one after another, from you to past them, and hit nobody twice (${js([row.at, row.once, row.close])})`);
        const both = await ev(async () => { const xs = []; const r = await does('water.side.cross', { run: (f, t, m) => m.waves.forEach(w => xs.push(w.x)) }); return { hit: r.hit, l: Math.min(...xs), r: Math.max(...xs) }; });
        check(both.l < -1 && both.r > 1 && both.hit === 2, `Crossing Waves come from both sides (${js(both)})`);
        const on = (f, t, m) => { const z = m.zones.find(z => z.mv.mine); if (z && t > 1.4) f.body.position.set(z.x, z.y + 1, z.z); };
        const none = await ev(() => does('fire.circle.trap', { secs: 2 })), step = await ev(on => does('fire.circle.trap', { run: eval(on) }), `(${on})`), own = await ev(() => does('earth.circle.trap', { secs: 2, run: (f, t, m, h) => { const z = m.zones.find(z => z.mv.mine); if (z && t > 1) h.body.position.set(z.x, z.y + 1, z.z); } }));
        check(none.hit === 0 && step.hit === 1 && step.first > 1.3 && own.hit === 0, `a trap waits, goes off under whoever steps on it, and never under whoever laid it (${js([none.hit, step.hit, step.first, own.hit])})`);
        const most = await ev(async () => { const L = __EL.lab, f = await fresh(9), n = []; for (let i = 0; i < 5; i++) { L.moves.cast(L.hero, __D.MOVES.air.circle.trap, f, {}); await W(0.5); n.push(L.moves.zones.filter(z => z.mv.mine).length); } await W(10); return [n, L.moves.zones.filter(z => z.mv.mine).length]; });
        check(Math.max(...most[0]) <= 4 && most[0].at(-1) <= 3 && most[1] === 0, `no more than three at once, and they don't lie there for ever (${js(most)})`);
        const rest = o => ev(id => does(id, { hurt: 30, run: (f, t, m, h) => { h.vitals.since = 0; } }), o), sip = await rest('water.tap.drain'), dry = await rest('water.tap.still');      // (no healing by waiting meanwhile)
        check(sip.healed - dry.healed > 3, `Siphon mends you by what it takes (${js([sip.healed, dry.healed])})`);
        const pull = await ev(async () => ({ rip: (await does('water.side.riptide', { secs: 0.9 })).near, draw: (await does('air.tap.draw', { gap: 6, secs: 0.9 })).near, in: (await does('air.down.implode', { gap: 4.5, secs: 0.9 })).near }));
        check(pull.rip < 5 && pull.draw < 4.5 && pull.in < 3.2, `Riptide, Drawn Breath and Implosion bring them to you (${js(pull)})`);
        const slow = await ev(async () => { const L = __EL.lab, r = {}; for (const id of ['fire.circle.trap', 'fire.tap.split']) { const [e, m, k] = id.split('.'), one = async o => { const f = await fresh(4); let h = 0; const was = L.moves.hit; L.moves.hit = function (b, t, d, ...a) { if (b.hero && t === f) h += d; return was.call(this, b, t, d, ...a); }; L.moves.cast(L.hero, __D.MOVES[e][m][k], f, o); await W(1.1); const z = L.moves.zones.find(z => z.mv.mine); if (z) f.body.position.set(z.x, z.y + 1, z.z); await W(0.5); L.moves.hit = was; return h; }; r[id] = [await one({}), await one({ swing: { w: 1, s: 0, l: 0 } })]; } return r; });
        check(Object.values(slow).every(([a, b]) => b > a * 1.2), `made slowly, a trap and a split are stronger too (${js(slow)})`);
    }
    if (want('mine')) {
        await ev(() => localStorage.removeItem('elemental.training'));
        await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
        const tap = async (s, n = 0) => { await page.locator(s).nth(n).tap({ timeout: 5000 }); await page.waitForTimeout(60); }, on = s => page.locator(s).allTextContents();
        await ev(() => { const L = __EL.lab; L.choose('opponent', 'partners'); L.panel.setup.match(); });
        await tap('.tr-match.on .tr-own');
        // Five strokes, five choices: touch a stroke, touch a move, and it is on it however you stand.
        const room = () => ev(() => { const all = [...document.querySelectorAll('.tr-mine.on button, .tr-mine.on input')], r = all.filter(b => !b.closest('.tr-opts') && !b.closest('.tr-sets')).map(b => b.getBoundingClientRect()), o = document.querySelector('.tr-opts').getBoundingClientRect(); return { cells: document.querySelectorAll('.tr-cell').length, whole: document.querySelectorAll('.tr-all').length, small: all.map(b => b.getBoundingClientRect()).filter(q => q.height < 43.5 || q.width < 43.5).length, out: r.filter(q => q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.left < 0).length, opts: o.bottom <= innerHeight + 1 && o.height > 150 }; });
        const first = await room(), starts = await on('.tr-starts button'); check(first.whole === 5 && !first.small && !first.out && first.opts && starts.length === 5, `My moves: five strokes, all in sight and big enough for a thumb, and five sets ready made (${js(first)})`);
        await tap('[data-all=tap]'); const five = await on('.tr-one b'); await tap('.tr-one[data-key=split]');
        const whole = await ev(() => ['still', 'toward', 'back', 'air'].map(s => __EL.lab.moveOf('fire', 'tap', s).name).join()); check(whole === 'Split Flame,Split Flame,Split Flame,Split Flame' && five[0].startsWith('One for each'), `touch a stroke, touch a move, and the stroke does it however you stand (${js([five, whole])})`);
        await tap('.tr-one[data-key=own]'); const undone = await ev(() => Object.keys(__EL.lab.sets[0].moves).length); check(undone === 0, 'and one touch gives it its usual ones back');
        await tap('.tr-fine'); const cells = await room(); check(cells.cells === 20 && !cells.small && !cells.out && cells.opts, `Fine tune: five strokes by four ways to stand, all in sight (${js(cells)})`);
        await tap('.tr-cell[data-at="tap.still"]'); const opts = await on('.tr-one b');
        await tap('.tr-one[data-key=split]');
        const put = await ev(() => [__EL.lab.moveOf('fire', 'tap', 'still').name, document.querySelector('.tr-cell[data-at="tap.still"]').textContent, document.querySelector('.tr-cell[data-at="tap.still"]').classList.contains('mine')]);
        check(opts.length === 7 && opts[0].startsWith('Fireball') && js(put) === js(['Split Flame', 'Split Flame', true]), `touch a box, touch another move, and it is there (${js([opts, put])})`);
        await tap('.tr-stroke[data-m=up]'); await tap('.tr-whose button[data-key=water]');
        const home = await ev(() => __EL.lab.home);
        check(js(home) === js({ tap: 'fire', up: 'water', side: 'earth', circle: 'air' }), `a stroke given to another element, and the two trade (${js(home)})`);
        await tap('.tr-back'); const rings = await ev(() => [...document.querySelectorAll('.tr-match.on .tr-half:first-child .tr-tiles button')].map(b => b.dataset.el + b.querySelectorAll('span svg').length)), said = (await on('.tr-match.on .tr-own'))[0];
        check(said === 'My moves (2)', `and the match says two things are changed (${said}, ${js(rings)})`);
        await tap('.tr-foot .primary');
        const thrown = async (pts, ms) => { await ev(() => { window.__c = []; const m = __EL.lab.moves, c = m.cast; window.__un = () => { m.cast = c; }; m.cast = function (by, mv, ...a) { if (by.hero) window.__c.push(mv.name); return c.call(this, by, mv, ...a); }; }); const t = Date.now() / 1000, go = (type, p, i) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: t + ms / 1000 * i / Math.max(1, pts.length - 1), touchPoints: type === 'touchEnd' ? [] : [{ id: 2, x: p[0], y: p[1] }] }); await go('touchStart', pts[0], 0); for (let i = 1; i < pts.length; i++) await go('touchMove', pts[i], i); await go('touchEnd', null, pts.length - 1); await page.waitForTimeout(700); return ev(() => { window.__un(); return window.__c; }); };
        await ev(() => { __EL.lab.lock(__EL.lab.nearest(__EL.lab.hero)); }); await page.waitForTimeout(400);
        const a = await thrown([[610, 200], [611, 201]], 60), b = await thrown(line(120, 90), 110);
        check(a[0] === 'Split Flame' && b[0] === 'Geyser', `the thumb throws them: a tap is Split Flame, a swipe up is Water's Geyser (${js([a, b])})`);
        // Another set, in two touches: New, and how it should be. Its own name, its own elements; and all of it still there after the game is closed.
        await ev(() => __EL.lab.panel.setup.moves()); await tap('.tr-new'); const two = await ev(() => [__EL.lab.slot, __EL.lab.sets.length, __EL.lab.moveOf('fire', 'tap', 'still').name]);
        await tap('.tr-starts [data-start=near]'); const made = await ev(() => [__EL.lab.sets[1].name, Object.keys(__EL.lab.sets[1].moves).length > 5, document.querySelector('.tr-kept').textContent, document.querySelector('.tr-setof.on b').textContent]);
        await tap('.tr-could .tr-tiles [data-el=earth]'); await page.fill('.tr-setname', 'Mountain'); await ev(() => document.querySelector('.tr-setname').blur()); const n = await ev(() => Object.keys(__EL.lab.sets[1].moves).length);
        await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
        const kept = await ev(() => { const L = __EL.lab, r = [L.slot, L.set.element, L.sets[1].name, Object.keys(L.sets[1].moves).length]; L.wear(0); return [...r, L.set.element, L.moveOf('fire', 'tap', 'still').name, L.home.up]; });
        check(js(two) === js([1, 2, 'Fireball']) && js(made) === js(['Up close', true, 'Saved on this device', 'Up close']) && js(kept) === js([1, 'earth', 'Mountain', n, 'all', 'Split Flame', 'water']), `a new set in two touches, with a name and elements of its own, saved as you go and there tomorrow (${js([two, made, n, kept])})`);
        // Tried on three who stand there, and back; copied; taken away, the second touch.
        await ev(() => __EL.lab.panel.setup.moves()); await tap('.tr-opts button:text-is("Try it")'); const tried = await ev(() => ({ foes: __EL.lab.fighters.length, passive: !!__EL.lab.against.passive, shut: !__EL.lab.panel.setup.shown, back: getComputedStyle(document.querySelector('.tr-untry')).display })); await tap('.tr-untry');
        const again = await ev(() => [document.querySelector('.tr-mine').classList.contains('on'), __EL.lab.trial, getComputedStyle(document.querySelector('.tr-untry')).display]); check(js(tried) === js({ foes: 4, passive: true, shut: true, back: 'block' }) && js(again) === js([true, null, 'none']), `Try it: your moves on three who never hit back, and one touch back (${js([tried, again])})`);
        await tap('.tr-opts button:text-is("Copy")'); const copy = await ev(() => [__EL.lab.sets.length, __EL.lab.slot, __EL.lab.sets[2].name, __EL.lab.moveOf('fire', 'tap', 'still').name]); await tap('.tr-opts button:text-is("Delete")'); const asks = await ev(() => __EL.lab.sets.length); await tap('.tr-opts button:text-is("Tap again to delete")'); const gone = await ev(() => [__EL.lab.sets.length, __EL.lab.sets.map(s => s.name).join()]);
        check(js(copy) === js([3, 2, 'Set 1', 'Split Flame']) && asks === 3 && js(gone) === js([2, ',Mountain']), `one can be copied, and taken away at the second touch (${js([copy, asks, gone])})`);
        await tap('.tr-setof', 0); await tap('.tr-starts [data-start=usual]');
        const back = await ev(() => [__EL.lab.moveOf('fire', 'tap', 'still').name, __EL.lab.home.up, document.querySelectorAll('.tr-all.mine').length]);
        check(js(back) === js(['Fireball', 'earth', 0]), `and one touch puts it all back (${js(back)})`);
        for (let i = 0; i < 9; i++) await ev(() => __EL.lab.panel.setup.mine.fresh()); const most = await ev(() => [__EL.lab.sets.length, document.querySelector('.tr-new').disabled]); await page.setViewportSize({ width: 393, height: 852 }); await page.waitForTimeout(200); const tall = await room(); await page.setViewportSize({ width: 852, height: 393 }); check(js(most) === js([8, true]) && !tall.small && tall.whole === 5, `eight sets, and no more; held upright too (${js([most, tall])})`);
    }
    if (want('look')) {
        await ev(() => localStorage.removeItem('elemental.training'));
        const load = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 }); };
        await load();
        const tap = async (s, n = 0) => { await page.locator(s).nth(n).tap({ timeout: 5000 }); await page.waitForTimeout(60); };
        const drawn = () => ev(async () => { const c = document.querySelector('.tr-look.on canvas'); if (!c) return 0; const s = document.createElement('canvas'); s.width = s.height = 40; __EL.lab.panel.setup.look._draw(0.01); s.getContext('2d').drawImage(c, 0, 0, 40, 40); const d = s.getContext('2d').getImageData(0, 0, 40, 40).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; });
        const was = await ev(() => { const L = __EL.lab, r = __EL.player.rig; L.choose('opponent', 'partners'); L.panel.setup.match(); window.__rig = r; window.__root = r.root; return [L.look, r.root.children.length]; });
        await tap('.tr-match.on .tr-own', 1);
        const fits = async () => { const r = await ev(() => { const box = document.querySelector('.tr-look.on .panel').getBoundingClientRect(), b = [...document.querySelectorAll('.tr-look.on button')].map(b => b.getBoundingClientRect()), d = document.querySelector('.tr-doll').getBoundingClientRect(), w = document.querySelector('.tr-wear').getBoundingClientRect(); return { n: b.length, small: b.filter(q => q.height < 43.5 || q.width < 43.5).length, wide: b.filter(q => q.left < 0 || q.right > innerWidth).length, doll: Math.round(Math.min(d.width, d.height)), list: Math.round(w.height), in: box.bottom <= innerHeight + 1 && w.bottom <= innerHeight }; }); return { ...r, ok: r.n === 80 && !r.small && !r.wide && r.doll > 200 && r.list > 200 && r.in, seen: await drawn() }; };
        const side = await fits(); await page.setViewportSize({ width: 393, height: 852 }); await page.waitForTimeout(200); const up = await fits(); await page.setViewportSize({ width: 852, height: 393 }); await page.waitForTimeout(200);
        check(side.ok && up.ok && side.seen > 60 && up.seen > 60, `My look: you see your fighter, and every choice is big enough for a thumb, held either way (${js([side, up])})`);
        await tap('[data-wear="style.5"]'); await tap('[data-wear="face.2"]'); await tap('[data-wear="cut.2"]'); await tap('[data-wear="cloak.2"]');
        const now = await ev(() => { const L = __EL.lab, r = __EL.player.rig, c = r.cloth.mesh.geometry.attributes.color; return { look: L.look.join(), same: r === window.__rig && r.root === window.__root && __EL.player.anim.rig === r, kids: r.root.children.filter(o => o === r.hips || o === r.shadow || o.name === 'joined' && o.skeleton.bones.some(b => { while (b && b !== r.hips) b = b.parent; return b; })).length === r.root.children.length, blue: c.getZ(0) > c.getX(0) * 1.5, flask: !!r.flask, stone: r.conduit }; });
        check(was[0] === null && now.look === '2,5,1,2,0,2,0,2,0' && now.same && now.kids && now.blue && now.flask && now.stone, `touch a choice, and the one in the ring wears it, with nothing left over from before (${js([was, now])})`);
        await tap('.tr-look.on .tr-back'); const gone = await ev(() => [!!document.querySelector('.tr-match.on:not(.tr-look)'), !__EL.lab.panel.setup.look.gl]); await tap('.tr-foot .primary');
        const moves = await ev(async () => { const L = __EL.lab; await W2(0.5); const a = L.hero.hand(__EL.player.rig.root.position.clone()), x0 = [a.x, a.y, a.z]; L.cast(L.hero, 'fire', 'tap', 'still', L.nearest(L.hero)); await W2(0.4); const b = L.hero.hand(a.clone()); return Math.hypot(b.x - x0[0], b.y - x0[1], b.z - x0[2]); function W2(s) { const t = __EL.particles.t; return new Promise(r => { const f = () => __EL.particles.t - t >= s ? r() : setTimeout(f, 4); f(); }); } });
        check(gone.every(Boolean) && moves > 0.15, `back to the match, the picture is put away, and they fight in it (${js(gone)}, a hand goes ${moves.toFixed(2)} m)`);
        await load(); const kept = await ev(() => [__EL.lab.look?.join(), __EL.player.rig.conduit]);
        await ev(() => __EL.lab.panel.setup.dress()); await tap('.tr-look.on .tr-sethead > button', 1); const any = await ev(() => __EL.lab.look.join()); await tap('.tr-look.on .tr-sethead > button', 2);
        const bare = await ev(() => [__EL.lab.look, JSON.parse(localStorage.getItem('elemental.training')).look]);
        check(kept[0] === '2,5,1,2,0,2,0,2,0' && any.split(',').length === 9 && any !== kept[0] && bare.every(q => q === null), `kept when the game is closed; Surprise me makes another, and Undo all is how they were (${js([kept, any, bare])})`);
        await ev(() => __EL.lab.panel.setup.close());
    }
    if (want('others')) {
        await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
        const r = await ev(async () => {
            const L = __EL.lab, S = await import('./src/training/Sets.js'), names = () => L.fighters.filter(f => !f.hero).map(f => L.moveOf('fire', 'tap', 'still', f).name), out = {};
            L.panel.setup.close(); Object.assign(L.set, { element: 'fire', theirs: 'same', skill: 'hard' }); L.choose('opponent', 'team'); L.choosing(S.put(S.blank('fire'), 'fire', 'tap', 'still', 'embers')); out.same = names();
            L.choose('opponent', 'lessons'); out.lesson = L.moveOf('fire', 'tap', 'still').name; out.coach = !!L.coach;
            L.choose('opponent', 'duel'); L.choose('theirs', 'all');
            let n = 0; for (let i = 0; i < 20; i++) { L.start(); n += L.fighters.filter(f => !f.hero).reduce((a, f) => a + Object.keys(f.moves.moves).length, 0); } out.hard = n / 20;
            L.choose('skill', 'easy'); out.easy = L.fighters.filter(f => !f.hero).reduce((a, f) => a + Object.keys(f.moves.moves).length, 0);
            return out;
        });
        check(r.same.every(n => n === 'Waiting Embers') && r.same.length === 3, `whoever fights as you do has your moves (${js(r.same)})`);
        check(r.coach && r.lesson === 'Fireball', `the Lessons teach the usual ones, whatever is in your set (${r.lesson})`);
        check(r.hard > 8 && r.easy === 0, `a hard bot brings something new, an easy one doesn't (${r.hard} · ${r.easy})`);
        // Two bots with nothing usual left, at each other: they get on with it.
        const fight = await ev(async () => {
            const L = __EL.lab, S = await import('./src/training/Sets.js'), W = async s => { const t = __EL.particles.t; while (__EL.particles.t - t < s) await new Promise(r => setTimeout(r, 10)); };
            L.choose('skill', 'hard'); L.choose('hurt', 'off'); const seen = [], c = L.moves.cast; L.moves.cast = function (by, mv, ...a) { if (!by.hero) seen.push(mv.name + (mv.spare ? '*' : '')); return c.call(this, by, mv, ...a); };
            for (const f of L.fighters) if (!f.hero) { f.moves = S.shuffled(S.blank(), 1); f.home = S.homeOf(f.moves, 'all'); }
            await W(24); L.moves.cast = c; return [...seen];
        });
        // Counted in casts, not in different moves: which of fourteen or so it repeats is chance (4 to 7 different ones in 24 s, once 3; 10 to 12 casts).
        const own = fight.filter(n => n.endsWith('*')); check(own.length >= 4 && new Set(own).size >= 2, `a bot uses what it brought: ${own.length} of ${fight.length} (${fight.join(', ')})`);
    }
    const real = errors.filter(e => !/favicon|404/.test(e));
    check(!real.length, `nothing thrown (${real.slice(0, 3).join(' | ')})`);
    await browser.close();
    console.log(bad ? `SETS FAIL (${bad})` : 'SETS PASS');
    process.exit(bad ? 1 : 0);
})();
