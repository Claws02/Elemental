// ============================================================
// ONLINE — two browsers, one duel, through a real server (server/node.mjs, started here)
//
//   a room is made, a link goes in; picks are hidden until both are ready; each fights with what they chose
//   a move and a look changed in the lobby, and another set between rounds: the other phone sees that move, and them as they are (D-049)
//   where one stands, the other sees; what one casts, the other sees; harm, ice, and what was turned agree on both
//   a wall that stops it on your screen has stopped it; the line drops and comes back
//   best of three, again, and leaving puts the arena back
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/online.js        (SHOTS=1: pictures in qa/shots; LAG=100: a line that slow)
// ============================================================
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), PORT = 8160 + process.pid % 300, SERVER = `http://127.0.0.1:${PORT}`;

(async () => {
    const server = spawn(process.execPath, [path.join(__dirname, '../server/node.mjs')], { env: { ...process.env, PORT, ORIGINS: new URL(BASE).origin }, stdio: ['ignore', 'pipe', 'inherit'] });
    process.on('exit', () => server.kill());
    await new Promise(r => server.stdout.once('data', r));
    // A browser each, as on two phones: in one, all pages draw through the same process, and on a small machine one page can starve another.
    const people = globalThis.__people = [], launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const errors = [];
    const person = async (name, query) => {
        const browser = await launch(), ctx = await browser.newContext({ viewport: { width: 560, height: 280 }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        page.on('pageerror', e => { console.log(`  FAIL ${name}'s game threw: ${(e.stack || e.message).slice(0, 400)}`); setTimeout(() => process.exit(1), 200); });
        page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
        // LAG=100: every word leaves up to that many ms late, unevenly but in order. And how many there are.
        await page.addInitScript(lag => { window.__sent = 0; const send = WebSocket.prototype.send; let last = 0; WebSocket.prototype.send = function (d) { window.__sent++; if (!lag) return send.call(this, d); const at = Math.max(last, performance.now() + lag * (0.6 + 0.4 * Math.random())); last = at; setTimeout(() => { if (this.readyState === 1) send.call(this, d); }, at - performance.now()); }; const close = WebSocket.prototype.close; WebSocket.prototype.close = function (...x) { if (!lag || this.readyState !== 1) return close.call(this, ...x); setTimeout(() => close.call(this, ...x), Math.max(0, last - performance.now()) + 5); }; }, +process.env.LAG || 0);
        await page.goto(`${BASE}?mute&server=${encodeURIComponent(SERVER)}${query}`, { waitUntil: 'domcontentloaded' });
        if (process.env.SLOW) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });      // SLOW=4: as on a poor phone, or a busy CI machine
        const who = { name, page, browser, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 40000) => page.waitForFunction(f, a, { timeout: t, polling: 50 }).then(() => true, () => false), press: t => page.click(`.tr-lobby button:has-text("${t}")`),
            shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/online-${n}.png` }); } } };
        people.push(who); return who;
    };
    const arena = '&scene=training';

    // ---- the room
    const a = await person('A', '');
    await a.page.click('#title-menu button:has-text("Arena")'); await a.page.click('#title-menu button:has-text("Online Duel")');
    await a.page.waitForSelector('.tr-lobby button:has-text("Make a room")', { timeout: 90000 });
    await a.shot('home'); await a.press('Make a room');
    await a.page.waitForSelector('.tr-lobby .big'); const code = await a.page.textContent('.tr-lobby .big');
    await a.shot('code');
    const b = await person('B', `${arena}&join=${code}`);
    const met = await a.until(() => __EL.lab.versus.phase === 'pick') && await b.until(() => window.__EL?.lab?.versus?.phase === 'pick', null, 90000);
    check(/^[A-Z2-9]{5}$/.test(code) && met, `a room is made (${code}), and its link brings the other straight in`);
    const c = await person('C', `${arena}&join=${code}`);
    check(await c.until(() => window.__EL?.lab?.versus?.lobby.view === 'gone' && document.querySelector('.tr-lobby .note').textContent.includes('two in that room'), null, 90000), 'a third is told that it is full');
    people.splice(people.indexOf(c), 1); await c.browser.close();

    // ---- the picks
    const choose = async (p, els) => { await p.press('All four'); if (els.length) await p.press(els[0]); if (els.length > 1) await p.press('Mix'); for (const e of els.slice(1)) await p.press(e); await p.press('Ready'); };
    await choose(a, ['Fire', 'Air']);
    const hidden = await b.until(() => __EL.lab.versus.theirs) && await b.ev(() => !JSON.stringify([__EL.lab.versus.els, document.querySelector('.tr-lobby').textContent.includes('They are ready')]).includes('fire'));
    await a.shot('pick');
    // Back from Ready to change a move and how they look, there in the lobby, by touch.
    const touch = (p, s) => p.page.tap(`.tr-screens .hud-menu.on ${s}`, { timeout: 20000 });
    await a.press('My moves'); const unready = await b.until(() => !__EL.lab.versus.theirs, null, 8000);
    await touch(a, '.tr-fine'); await touch(a, '.tr-cell[data-at="up.back"]'); await touch(a, '.tr-one[data-key=lob]'); await a.shot('moves'); await touch(a, '.tr-back');
    const said = await a.page.textContent('.tr-lobby .tr-own');
    await a.press('My look'); for (const w of ['style.2', 'head.1', 'tunic.7']) await touch(a, `[data-wear="${w}"]`); await a.shot('look'); await touch(a, '.tr-back');
    const home = await a.ev(() => [document.querySelector('.tr-lobby').classList.contains('on'), __EL.lab.versus.phase, __EL.lab.versus.ready, __EL.lab.set.element].join());
    check(unready && said === 'My moves (1)' && home === 'true,pick,false,fire+air', `a move and a look changed in the lobby: not ready meanwhile, and back there after (${said} · ${home})`);
    await a.press('Ready'); await b.until(() => __EL.lab.versus.theirs);
    await b.press('Ready');
    const go = async () => (await Promise.all([a, b].map(p => p.until(() => __EL.lab.versus.fighting && !__EL.lab.versus.waiting && __EL.lab.on && !__EL.lab.over)))).every(Boolean);
    const on = await go(), who = await Promise.all([a, b].map(p => p.ev(() => ({ mix: __EL.lab.set.element, z: __EL.player.position.z, rz: __EL.lab.versus.rival.body.position.z, list: __EL.lab.list().map(q => q.el), name: __EL.lab.versus.rival.name }))));
    check(on && hidden && who[0].mix === 'fire+air' && who[1].mix === 'all' && who[0].list.slice(0, 4).join() === 'fire,fire,air,air' && who[1].list.slice(0, 4).join() === 'fire,earth,water,air' && who[1].name === 'Rival: Fire, Air', `each picks without the other knowing, and fights with that (${JSON.stringify(who)})`);
    check(Math.sign(who[0].z) === -Math.sign(who[1].z) && [0, 1].every(i => Math.abs(who[i].rz - who[1 - i].z) < 0.7), 'they stand facing each other, in the same places on both screens');
    check(await a.ev(() => { __EL.pause(true); return !__EL.isPaused(); }), 'a duel can\u2019t be paused');

    // Slowed machines: nobody loses these by accident. Both whole again, everything cleared, in their places.
    const fresh = async () => { for (const p of [a, b]) await p.ev(() => { const L = __EL.lab, V = L.versus; L.moves.clear(); if (L.hero.held) L.moves.states.free(L.hero, 'up'); __EL.vitals.health = 100; Object.assign(L.hero, { heldT: 0, breath: 1, winded: false, restT: 0, casting: null, wetT: 0, burn: null, guard: null, rush: null }); V.t0 = performance.now() / 1000; __EL.player.body.position.set(0, __EL.player.body.position.y, V.seat ? -4 : 4); __EL.player.body.velocity.set(0, 0, 0); }); await a.page.waitForTimeout(700); };
    const cast = (p, id) => p.ev(id => { const L = __EL.lab, [el, m, s] = id.split('.'); L.cast(L.hero, el, m, s, L.target); }, id);
    const state = p => p.ev(() => ({ me: __EL.vitals.health, them: __EL.lab.versus.rival.c.hp, held: __EL.lab.hero.held?.kind || null, theirs: __EL.lab.versus.rival.held?.kind || null, z: +__EL.player.position.z.toFixed(1), rz: +__EL.lab.versus.rival.body.position.z.toFixed(1) }));

    // Both screens have come to the same: at once on a phone, a moment later on a slow machine; never is a failure.
    // Counted in what both games have drawn, not by the clock: a machine that draws nothing for some seconds says nothing either.
    const drawn = p => p.ev(async () => { const t = __EL.particles.t, w = performance.now(); while (__EL.particles.t - t < 0.15 && performance.now() - w < 10000) await new Promise(r => setTimeout(r, 30)); });
    const settle = async same => { for (let i = 0; i < 30; i++) { if (await same()) return true; await Promise.all([drawn(a), drawn(b)]); } return false; };
    // ---- what each made of themselves
    const worn = await Promise.all([a, b].map(async p => { if (p === b) await p.until(() => __EL.lab.versus.worn, null, 8000); return p.ev(() => { const V = __EL.lab.versus, r = V.rival.rig; return { theirs: V.worn?.join() || null, mine: __EL.lab.look?.join() || null, stone: r.conduit, whole: r.root.children.filter(o => o.name === 'joined').length > 0 && r.root === V.rival.c.model.root && !!r.flask }; }); }));
    check(worn[1].theirs === worn[0].mine && worn[1].theirs === '2,2,1,0,1,0,7,0,0' && worn[1].stone && worn[0].theirs === null && worn.every(q => q.whole), `each sees the other as they made themselves, or in their order's clothes if they didn't (${JSON.stringify(worn)})`);
    await fresh();
    const lob = b.ev(async () => { const L = __EL.lab, t = performance.now(); while (performance.now() - t < 9000) { const mv = L.versus.rival.casting?.mv; if (mv) return [mv.id, mv.name]; await new Promise(r => setTimeout(r, 10)); } return null; });
    await cast(a, 'fire.up.back'); const seenAs = await lob, lobbed = await b.until(() => __EL.vitals.health < 99, null, 8000); let H;
    await settle(async () => { H = [await state(a), await state(b)]; return Math.abs(H[0].them - H[1].me) < 2; });
    check(seenAs?.join() === 'fire.up.lob,Fire Lob' && lobbed && Math.abs(H[0].them - H[1].me) < 2, `the move put there in the lobby is the one the other phone sees, and is hurt by (${seenAs} · ${H[0].them.toFixed(0)} · ${H[1].me.toFixed(0)})`);

    // ---- the fight
    await fresh();
    const n0 = await a.ev(() => [window.__sent, performance.now()]);
    await a.page.keyboard.down('KeyD'); await a.page.waitForTimeout(1200);
    // As far as a second's walk, not for a second: at three frames a second the game goes slower than the clock.
    await a.until(() => Math.abs(__EL.player.position.x) > 2.5, null, 15000); const n1 = await a.ev(() => [window.__sent, performance.now()]); await a.page.keyboard.up('KeyD'); let at, seen;
    await settle(async () => { at = await a.ev(() => [__EL.player.position.x, __EL.player.position.z]); seen = await b.ev(() => { const p = __EL.lab.versus.rival.body.position; return [p.x, p.z]; }); return Math.hypot(at[0] - seen[0], at[1] - seen[1]) < 0.6; });
    check((n1[0] - n0[0]) / (n1[1] - n0[1]) * 1000 < 13, `no more than a dozen words a second on the move (${((n1[0] - n0[0]) / (n1[1] - n0[1]) * 1000).toFixed(1)})`);
    const heard = await b.ev(() => { const r = __EL.lab.versus.rival, q = r.path.at(-1); return q && `last heard at ${q.x.toFixed(1)}, going ${q.vx.toFixed(1)} m/s, ${(performance.now() / 1000 - r.lag - q.t).toFixed(1)} s ago`; });
    check(Math.hypot(at[0], at[1] - 4) > 1 && Math.hypot(at[0] - seen[0], at[1] - seen[1]) < 0.6, `one walks, and the other sees them there (${at.map(n => n.toFixed(1))} · ${seen.map(n => n.toFixed(1))}; ${heard})`);

    await fresh(); await cast(a, 'fire.tap.still');
    const hurt = await b.until(() => __EL.vitals.health < 99, null, 8000); let A, B;
    await settle(async () => { [A, B] = [await state(a), await state(b)]; return Math.abs(A.them - B.me) < 2; });
    check(hurt && A.me === 100 && Math.abs(A.them - B.me) < 2 && await a.ev(() => __EL.lab.hero.landed.fire > 1), `a fireball hurts the one it hits, and both screens agree (${A.them.toFixed(0)} · ${B.me.toFixed(0)})`);

    await fresh(); await cast(b, 'earth.up.back');
    const wall = await a.until(() => __EL.lab.moves.walls.some(w => w.by.net), null, 6000);
    await a.page.waitForTimeout(300); await cast(a, 'fire.tap.still'); await a.shot('wall'); await a.page.waitForTimeout(2000);
    B = await state(b);
    check(wall && B.me > 99, `their stone wall stands on your screen too, and stops it (${B.me.toFixed(0)} left)`);

    await fresh();
    await b.ev(() => { const L = __EL.lab; L.moves.states.hold(L.hero, 'frozen', 2.6, { by: L.versus.rival }); });
    const ice = await a.until(() => __EL.lab.versus.rival.held?.kind === 'frozen', null, 4000);
    await a.shot('frozen');
    await b.ev(async () => { const L = __EL.lab; for (let i = 0; i < 40 && L.hero.held; i++) { L.press(400, 160); await new Promise(r => setTimeout(r, 120)); } });
    const thaw = await a.until(() => !__EL.lab.versus.rival.held, null, 4000);
    check(ice && thaw, 'frozen on one screen is frozen on the other, and so is getting out');

    await fresh();
    await a.ev(() => { const L = __EL.lab, h = L.moves.states; h.hold(L.versus.rival, 'frozen', 2); L.versus.rival.hurt(80, 'fire', L.hero); });
    A = await state(a);
    check(!A.theirs && A.them > 99, 'nothing on your screen alone can hold or hurt them');

    // Turned: B sends A's fire back, just as it arrives.
    await fresh();
    await b.ev(() => { const L = __EL.lab, u = L.moves.update; L.moves.update = function (dt) { u.call(this, dt); const s = this.shots.find(s => s.by.net && s.t > 0 && s.p.distanceTo(L.hero.at(s.p.clone())) < 5); if (s) { L.moves.update = u; window.__turned = true; this._turn(s, L.hero); } }; });
    // What each saw of it, said only if it fails.
    for (const p of [a, b]) await p.ev(() => { const V = __EL.lab.versus, t = () => (Date.now() % 1e6 / 1000).toFixed(2), log = window.__tale = [], d = V._do, w = V.turned; V._do = function (x) { if (x[0] !== 's') log.push(`${t()} hears ${x.join(' ')} (in the air ${__EL.lab.moves.shots.length}, just gone ${(this.gone || []).map(s => s.mv.name)})`); return d.call(this, x); }; V.turned = function (s) { log.push(`${t()} turns ${s.mv.name}`); return w.call(this, s); }; const h = __EL.lab.hero.hurt; __EL.lab.hero.hurt = function (n, ...r) { log.push(`${t()} is hurt ${n.toFixed(1)}`); return h.call(this, n, ...r); }; });
    await cast(a, 'fire.tap.still');
    const back = await a.until(() => __EL.vitals.health < 99, null, 8000); await settle(async () => { [A, B] = [await state(a), await state(b)]; return Math.abs(B.them - A.me) < 2; });
    check(back && await b.ev(() => window.__turned) && B.me > 99 && Math.abs(B.them - A.me) < 2, `a shot sent back comes back on the screen of whoever threw it (${A.me.toFixed(0)} · ${B.them.toFixed(0)})${back ? '' : ` [thrower: ${await a.ev(() => __tale.join('; '))}] [other: ${await b.ev(() => __tale.join('; '))}]`}`);

    // Led by the thumb on one screen, it bends on the other, the same way.
    await fresh();
    const far = b.ev(async () => { const L = __EL.lab, P = []; const t = performance.now(); while (performance.now() - t < 9000) { const s = L.moves.shots.find(s => s.by.net && s.t > 0); if (s) P.push(s.p.x); else if (P.length) break; await new Promise(r => requestAnimationFrame(r)); } return P.reduce((a, x) => Math.abs(x) > Math.abs(a) ? x : a, 0); });
    const near = await a.ev(async () => { const L = __EL.lab, t = {}; const B = L._leading(t, { x: 0, y: 0 }); L.cast(L.hero, 'fire', 'tap', 'still', L.target, { bend: B }); L._lead(t.lead, 60, 0); let out = 0; const t0 = performance.now(); let seen = false; while (performance.now() - t0 < 9000) { const s = L.moves.shots.find(s => s.by.hero && s.t > 0); if (s) { seen = true; if (Math.abs(s.p.x) > Math.abs(out)) out = s.p.x; if (s.t > 0.35) L._unlead(); } else if (seen) break; await new Promise(r => requestAnimationFrame(r)); } L._unlead(); return out; }), theirs = await far;
    check(Math.abs(near) > 1 && Math.abs(theirs) > 1 && near * theirs > 0, `a fireball led aside bends on both screens, the same way (${near.toFixed(1)} · ${theirs.toFixed(1)} m)`);

    // How it was swung goes with it: theirs is as hard, and comes round from the same side.
    await fresh();
    const swung = b.ev(async () => { const m = __EL.lab.moves, c = m.cast; return new Promise(r => { const over = setTimeout(() => { m.cast = c; r(null); }, 9000); m.cast = function (by, mv, t, o) { const x = c.call(this, by, mv, t, o); if (!by.hero) { m.cast = c; clearTimeout(over); r({ w: by.casting?.mv.w, s: by.casting?.mv.s, lean: by.casting?.mv.lean, dmg: by.casting?.mv.dmg }); } return x; }; }); });      // the timer goes with it: left running, it unhooked a later check's ears
    const mine = await a.ev(() => { const L = __EL.lab; L.cast(L.hero, 'earth', 'up', 'still', L.target, { swing: { w: 1, s: 0.5, l: -0.8 } }); const q = L.hero.casting.mv; return { w: q.w, s: q.s, lean: q.lean, dmg: q.dmg }; }), theirSwing = await swung;
    check(theirSwing && theirSwing.w === 1 && theirSwing.s === 0.5 && theirSwing.lean === -0.8 && Math.abs(theirSwing.dmg - mine.dmg) < 0.3, `a move is as hard, and comes from the same side, on both screens (${JSON.stringify([mine, theirSwing])})`);

    // Taken out of the air: B's thumb has A's fireball, leads it aside, and lets it go. A sees it held, and is hit by it.
    await fresh();
    const saw = a.ev(async () => { const L = __EL.lab, t = performance.now(); let held = 0; while (performance.now() - t < 12000) { const G = L.moves.take.list.find(g => g.by.net); if (G) held = Math.abs(G.q.p.x) > Math.abs(held) ? G.q.p.x : held; else if (held) break; await new Promise(r => requestAnimationFrame(r)); } return held; });
    const holds = b.ev(async () => {
        const L = __EL.lab, T = L.moves.take; for (let i = 0; i < 900; i++) { const o = T.all(L.hero).find(o => !o.wave && o.p.distanceTo(L.hero.at(o.p.clone())) < 6); if (o) { T.start(L.hero, o.q); break; } await new Promise(r => requestAnimationFrame(r)); }
        const G = T.of(L.hero); if (!G) return null; const t = __EL.particles.t; while (T.list.includes(G) && __EL.particles.t - t < 1) { G.goal.set(3.5, L.hero.body.position.y + 1, L.hero.body.position.z * 0.7); L.versus.leads(G); await new Promise(r => requestAnimationFrame(r)); }
        const x = G.q.p.x; T.let(G); return x;
    });
    await a.ev(() => { const L = __EL.lab; L.cast(L.hero, 'fire', 'tap', 'still', L.target); });
    const [hx, sx] = [await holds, await saw], struck = await a.until(() => __EL.vitals.health < 99, null, 8000); await settle(async () => { [A, B] = [await state(a), await state(b)]; return Math.abs(B.them - A.me) < 2; });
    check(hx > 1.5 && sx > 1 && struck && B.me > 99 && Math.abs(B.them - A.me) < 2, `a shot taken out of the air is led aside on both screens (${hx?.toFixed(1)} · ${sx.toFixed(1)} m), and strikes whoever threw it (${A.me.toFixed(0)} · ${B.them.toFixed(0)})`);

    // Drawn on: every step of B's wall is on A's screen, where B drew it.
    await fresh();
    await b.ev(() => { const L = __EL.lab; L.cast(L.hero, 'earth', 'up', 'back', L.target, { bend: { x: 0, y: 0, on: false, path: Array.from({ length: 9 }, (_, i) => ({ x: 1 + i * 0.6, y: i * 0.7 })) } }); });
    const steps = p => p.ev(() => __EL.lab.moves.walls.filter(w => w.line).map(w => [+w.x.toFixed(1), +w.z.toFixed(1)]).sort((x, y) => x[0] - y[0])); let WA, WB;
    await b.until(() => __EL.lab.moves.walls.some(w => w.line), null, 6000); await settle(async () => { [WA, WB] = [await steps(a), await steps(b)]; return WB.length > 4 && WA.length === WB.length; });
    check(WB.length > 4 && WA.length === WB.length && WA.every((q, i) => Math.hypot(q[0] - WB[i][0], q[1] - WB[i][1]) < 0.3), `a wall drawn on one screen is drawn on the other (${WB.length} steps · ${WA.length})`);

    // A standing stone brought down lies on both.
    await fresh();
    await a.ev(() => { const L = __EL.lab, P = L.topple; P.fell(L.hero, 2, P.toward(2)); });
    const fallen = p => p.ev(() => ({ down: __EL.lab.topple.posts.map((p, i) => p.down ? i : -1).filter(i => i >= 0), blocks: __EL.lab.topple.blocks.map(b => [b.x, b.z]) })); let LA, LB;
    await settle(async () => { [LA, LB] = [await fallen(a), await fallen(b)]; return LA.blocks.length === 4 && LB.blocks.length === 4; });
    check(LA.down.join() === '2' && LB.down.join() === '2' && LA.blocks.length === 4 && LB.blocks.length === 4 && LA.blocks.every((q, i) => LB.blocks.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1.6)), `a standing stone brought down on one screen lies in the same place on the other (${LA.blocks.length} blocks · ${LB.blocks.length})`);

    // A move of your own set is that move on their screen too; and a trap laid here goes off under them there.
    await fresh();
    const crossed = b.ev(async () => { const m = __EL.lab.moves, c = m.cast, out = []; m.cast = function (by, mv, ...r) { if (!by.hero) out.push(mv.name); return c.call(this, by, mv, ...r); }; await new Promise(r => { const t = performance.now(), i = setInterval(() => { if (out.length >= 2 || performance.now() - t > 9000) { clearInterval(i); r(); } }, 50); }); m.cast = c; return out; });
    await a.ev(async () => { const L = __EL.lab, S = await import('./src/training/Sets.js'), was = L.sets[L.slot]; L.sets[L.slot] = S.put(S.put(was, 'fire', 'tap', 'still', 'split'), 'fire', 'circle', 'still', 'trap'); L.cast(L.hero, 'fire', 'tap', 'still', L.target); await new Promise(r => setTimeout(r, 1500)); L.cast(L.hero, 'fire', 'circle', 'still', L.target); L.sets[L.slot] = was; });
    const heardOf = await crossed; await b.ev(() => { __EL.vitals.health = 100; });
    const lies = await b.until(() => __EL.lab.moves.zones.some(z => z.by.net && z.mv.mine && z.t > 0.8), null, 6000);
    await b.ev(() => { const L = __EL.lab, z = L.moves.zones.find(z => z.mv.mine); if (z) L.hero.body.position.set(z.x, z.y + 1, z.z); });
    const sprung = await b.until(() => __EL.vitals.health < 95, null, 4000); let P, R2;
    await settle(async () => { [P, R2] = [await state(a), await state(b)]; return Math.abs(P.them - R2.me) < 2 && await a.ev(() => !__EL.lab.moves.zones.some(z => z.mv.mine)); });
    check(JSON.stringify(heardOf) === JSON.stringify(['Split Flame', 'Ember Trap']) && lies && sprung && Math.abs(P.them - R2.me) < 2, `the moves you put in your set cross over, and a trap goes off under whoever stands on it there (${JSON.stringify([heardOf, lies, sprung, P.them, R2.me])})`);

    {
    // A great move: it stands on both screens in the same place, goes where that thumb leads it, comes down there, and breaks the same ground.
    await fresh();
    for (const p of [a, b]) await p.ev(() => { window.__G = null; const g = __EL.lab.moves.great, was = g.start; g.start = function (...q) { const G = was.apply(this, q); if (G) window.__G = G; return G; }; __EL.vitals.health = 100; });
    await a.ev(() => { const L = __EL.lab; L.hero.will = 1; L.hero.used = 'fire'; L.greatPress(400, 200); L.greatDrag(445, 200); });
    const stands = await b.until(() => __G?.by.net && __G.phase === 'led', null, 8000); await a.page.waitForTimeout(1500); let GA, GB;
    const mark = p => p.ev(() => [__G.P.x, __G.P.z, __G.phase]);
    await settle(async () => { [GA, GB] = await Promise.all([mark(a), mark(b)]); return Math.hypot(GA[0] - GB[0], GA[1] - GB[1]) < 1.6; });
    await a.shot('great-a'); await b.shot('great-b');
    check(stands && Math.hypot(GA[0] - GB[0], GA[1] - GB[1]) < 1.6, `a great move stands on both screens, in the same place (${JSON.stringify([GA, GB])})`);
    await b.ev(() => { const L = __EL.lab; window.__keep = setInterval(() => { if (__G.phase === 'done') return clearInterval(__keep); L.hero.body.position.x = __G.P.x + 1; L.hero.body.position.z = __G.P.z; }, 5); });
    await a.page.waitForTimeout(400); await a.ev(() => __EL.lab.greatRelease());
    const fell = await a.until(() => __G.phase === 'done', null, 8000) && await b.until(() => __G.phase === 'done' && __EL.vitals.health < 90, null, 8000);
    const pit = p => p.ev(async () => { const g = (await import('./src/world/Ground.js')).Ground; return [__G.P.x, __G.P.z, g.height(__G.P.x, __G.P.z)].map(n => +n.toFixed(2)); }), PA = await pit(a), PB = await pit(b);
    await settle(async () => { [A, B] = [await state(a), await state(b)]; return Math.abs(A.them - B.me) < 2; });
    check(fell && Math.hypot(PA[0] - PB[0], PA[1] - PB[1]) < 0.1 && Math.abs(PA[2] - PB[2]) < 0.2 && PA[2] < 2 && Math.abs(A.them - B.me) < 2, `let go, it falls in the same place on both, with the same crater, and both agree what it did (${JSON.stringify([PA, PB, A.them, B.me])})`);
    // Two at once, led into each other: the first seat says how it went, and both screens have it so.
    await fresh(); for (const p of [a, b]) await p.ev(() => { const L = __EL.lab; __EL.vitals.health = 100; L.moves.great.clear(); L.hero.will = 1; });
    await Promise.all([a, b].map((p, i) => p.ev(el => { const L = __EL.lab; L.hero.used = el; L.greatPress(400, 200); L.greatDrag(400, 252); }, ['fire', 'air'][i])));
    const two = (await Promise.all([a, b].map(p => p.until(() => __EL.lab.moves.great.all.length === 2, null, 8000)))).every(Boolean), all = p => p.ev(() => __EL.lab.moves.great.all.map(q => q.el).sort().join());
    const crossedG = (await Promise.all([a, b].map(p => p.until(() => __EL.lab.moves.great.all.length < 2, null, 12000)))).every(Boolean); await a.page.waitForTimeout(400); const [LA, LB] = [await all(a), await all(b)];
    check(two && crossedG && LA === LB, `two at once meet, and what is left is the same on both screens (${JSON.stringify([two, crossedG, LA, LB])})`);
    for (const p of [a, b]) await p.ev(() => { const L = __EL.lab; L.greatRelease(); L.moves.great.clear(); __EL.vitals.health = 100; });
    }

    // The same word come before the shot has left the hand here: a slow phone against a quick one.
    await fresh();
    const soon = await a.ev(() => { const L = __EL.lab, V = L.versus, h = L.hero.at(L.hero.body.position.clone ? L.hero.body.position.clone() : { ...L.hero.body.position }); V.gone = []; L.cast(L.hero, 'fire', 'tap', 'still', L.target); const n = L.moves.shots.length; V._do(['t', 'Fireball', h.x, h.y, h.z > 0 ? h.z - 5 : h.z + 5, 0, 0, h.z > 0 ? 24 : -24]); return n; });
    check(soon === 0 && await a.until(() => __EL.vitals.health < 99, null, 8000), 'and it comes back even if word of it is there before the shot is');

    // A held flame, felt while it lasts and no longer.
    await fresh();
    await a.ev(() => __EL.lab.startHold('tap'));
    const burnt = await b.until(() => __EL.lab.versus.rival.holding && __EL.vitals.health < 92, null, 8000);
    await a.ev(() => __EL.lab.letGo());
    check(burnt && await b.until(() => !__EL.lab.versus.rival.holding, null, 4000), 'a flame held on them burns until it is let go');

    // Carried by an element: seen on the other screen, up there with them, until they let go. Its ending is open to both.
    await fresh();
    await a.ev(() => { const L = __EL.lab; L.startRide('water'); const u = L.before; L.before = function (dt) { if (L.hero.ride) L.hero.ride.lift = 1; u.call(L, dt); }; window.__un = () => { L.before = u; }; });
    const rode = await b.until(() => { const r = __EL.lab.versus.rival; return r.ride?.el === 'water' && r.height > 2; }, null, 6000);
    await b.shot('ride');
    await a.until(() => __EL.lab.hero.ride?.t > 1, null, 4000);
    await a.ev(() => { __un(); __EL.lab.moves.rides.off(__EL.lab.hero, 'let'); });
    const gone = await b.until(() => !__EL.lab.versus.rival.ride, null, 4000), fell = await b.until(() => __EL.lab.moves.tales.some(t => t.name === 'Falling Tide'), null, 4000);
    check(rode && gone && fell, `carried by water on one screen, and on the other; and it ends on both (${[rode, gone, fell]})`);

    // The tricks: each does the same to the same person on both screens (Tricks.js).
    const TRICK = async ([id, secs]) => { const L = __EL.lab, S = await import('./src/training/Sets.js'), was = L.sets[L.slot], [e, m, k] = id.split('.'), h = L.hero; h.restT = 0; h.casting = null; h.breath = 1; L.sets[L.slot] = S.put(was, e, m, 'still', k); L.cast(h, e, m, 'still', L.target); L.sets[L.slot] = was; await new Promise(r => setTimeout(r, secs * 1000)); };
    await fresh(); await b.ev(() => { __EL.vitals.health = 100; window.__low = 100; window.__hurts = 0; let h = 100; window.__eye = setInterval(() => { const v = __EL.vitals.health; if (v < h - 1) __hurts++; h = v; }, 15); });
    await a.ev(TRICK, ['fire.tap.fuse', 0.2]); await b.until(() => __hurts >= 2, null, 9000);
    let F1, F2; await settle(async () => { [F1, F2] = [await state(a), await state(b)]; return Math.abs(F1.them - F2.me) < 2; });
    check(await b.ev(() => { clearInterval(__eye); return __hurts; }) === 2 && F2.me < 95 && Math.abs(F1.them - F2.me) < 2, `a fuse thrown from one phone goes off on the other (${F1.them.toFixed(0)} · ${F2.me.toFixed(0)})`);
    await fresh(); await b.ev(() => { __EL.vitals.health = 100; }); await a.ev(TRICK, ['earth.down.burrow', 0]);
    const under = await b.until(() => __EL.lab.versus.rival.buried, null, 6000), out = await b.until(() => !__EL.lab.versus.rival.buried && __EL.vitals.health < 95, null, 6000);
    check(under && out, 'whoever burrows is out of sight on the other screen too, and comes up under them there');
    await fresh(); await b.ev(() => { __EL.vitals.health = 100; }); await a.ev(TRICK, ['water.side.tether', 0]);
    const tied = await b.until(() => __EL.lab.moves.tricks.leashes.some(l => l.to === __EL.lab.hero), null, 6000), loose = await b.until(() => !__EL.lab.moves.tricks.leashes.length, null, 9000);
    check(tied && loose, 'a tether holds the other on their own phone, and lets go');

    // Lightning, ice, lava and crystal (D-050): what they do to somebody is the same on both.
    const sub = {}, agree = async () => { await settle(async () => { [A, B] = [await state(a), await state(b)]; return Math.abs(A.them - B.me) < 2 && Math.abs(B.them - A.me) < 2; }); return [A.me, A.them, B.me, B.them].map(Math.round); };
    for (const id of ['air.tap.lightning', 'earth.tap.crystal', 'fire.down.lava']) { await fresh(); await cast(a, id); const hit = await b.until(() => __EL.vitals.health < 99, null, 8000); await a.page.waitForTimeout(id === 'fire.down.lava' ? 4200 : 500); sub[id] = [hit, ...await agree()]; }
    check(Object.values(sub).every(([hit, me, them, him]) => hit && me === 100 && Math.abs(them - him) < 2), `lightning, crystal and lava hurt the one they hit, and both screens agree (${JSON.stringify(sub)})`);
    await fresh(); await cast(a, 'earth.tap.crystal'); const stuck = await b.until(() => __EL.lab.hero.gems?.n > 0, null, 8000), shown = await a.until(() => __EL.lab.versus.rival.gems?.n > 0, null, 3000); const g0 = await agree(); await a.page.waitForTimeout(400); await cast(a, 'fire.tap.still'); const broke = await b.until(() => !__EL.lab.hero.gems, null, 5000), g1 = await agree();
    check(stuck && shown && broke && g0[2] - g1[2] > 6, `crystals stick in them on both screens, and break on both (${JSON.stringify([g0, g1])})`);
    await fresh(); await cast(b, 'earth.side.crystal'); await a.until(() => __EL.lab.moves.walls.some(w => w.mv.mirror && w.by.net), null, 6000); await a.page.waitForTimeout(700); await cast(a, 'fire.tap.still'); const sent = await a.until(() => __EL.vitals.health < 99, null, 8000), m1 = await agree();
    check(sent && m1[2] === 100 && Math.abs(m1[0] - m1[3]) < 2, `their Mirror Wall sends your fireball back to you (${JSON.stringify(m1)})`);
    await fresh(); await cast(a, 'water.down.ice'); const iced = await b.until(() => __EL.lab.hero.held?.kind === 'frozen', null, 8000), icedToo = await a.until(() => __EL.lab.versus.rival.held?.kind === 'frozen', null, 4000); await agree();
    check(iced && icedToo, 'a Great Icicle freezes them, on both');
    await fresh();

    // Every move there is, thrown at once from both sides: nothing breaks.
    await fresh();
    for (const p of [a, b]) await p.ev(() => { __EL.vitals.invulnerable = true; });
    await Promise.all([a, b].map(p => p.ev(async () => { const L = __EL.lab, D = await import('/src/data/training.js'.replace(/^\//, new URL('.', location.href).pathname)); for (const el of D.ELEMENTS) for (const m of D.MOTIONS) for (const s of [...D.STANCES, ...Object.keys(D.MOVES[el][m]).filter(k => D.MOVES[el][m][k].sub)]) { L.hero.restT = 0; L.hero.casting = null; L.hero.breath = 1; if (!L.hero.held) L.cast(L.hero, el, m, s, L.target); await new Promise(r => setTimeout(r, 110)); } })));
    await Promise.all([a, b].map(p => p.ev(async () => { const L = __EL.lab, D = await import('./src/data/training.js'), S = await import('./src/training/Sets.js'), was = L.sets[L.slot]; for (const el of D.ELEMENTS) for (const m of D.MOTIONS) for (const [k, v] of Object.entries(D.MOVES[el][m])) { if (!v.spare) continue; L.hero.restT = 0; L.hero.casting = null; L.hero.breath = 1; L.sets[L.slot] = S.put(was, el, m, 'still', k); if (!L.hero.held) L.cast(L.hero, el, m, 'still', L.target); L.sets[L.slot] = was; await new Promise(r => setTimeout(r, 130)); } })));
    await a.page.waitForTimeout(2500);
    for (const p of [a, b]) await p.ev(() => { __EL.vitals.invulnerable = false; });
    [A, B] = [await state(a), await state(b)];
    check(!errors.length && await a.ev(() => __EL.lab.versus.fighting) && await b.ev(() => __EL.lab.versus.fighting), `all 147 moves cross the line both ways${errors.length ? ': ' + errors[0] : ''}`);

    // ---- the line drops
    await fresh();
    await b.ev(() => __EL.lab.versus.link.ws.close());
    const told = await a.until(() => document.querySelector('.tr-line').classList.contains('on'), null, 4000), again = await b.until(() => __EL.lab.versus.link?.up && __EL.lab.versus.other, null, 10000);
    await fresh(); await cast(a, 'fire.tap.still');
    const goes = await b.until(() => __EL.vitals.health < 99, null, 8000), quiet = await a.ev(() => !document.querySelector('.tr-line').classList.contains('on'));
    check(told && again && goes && quiet, `the line drops, the other is told, and the round goes on when it is back (${JSON.stringify({ told, again, goes, quiet, a: await state(a), b: await state(b), over: await a.ev(() => __EL.lab.over), link: await b.ev(() => ({ up: __EL.lab.versus.link?.up, why: __EL.lab.versus.lobby.why, tries: __EL.lab.versus.link?.tries, walls: __EL.lab.moves.walls.length })) })})`);

    // A page reloaded in the middle of it comes back to its seat (what a phone does to a tab it has put away).
    await b.page.reload({ waitUntil: 'domcontentloaded' });
    const seat = await b.until(() => window.__EL?.lab?.versus?.fighting && !__EL.lab.versus.waiting && __EL.lab.set.element === 'all', null, 90000);
    check(seat && await a.until(() => __EL.lab.versus.other, null, 4000), 'a page reloaded mid-round is back in its seat, with its elements');
    check(await b.until(() => __EL.lab.versus.worn?.join() === '2,2,1,0,1,0,7,0,0', null, 8000), 'and sees the other as they are again');

    // ---- best of three
    const lose = async p => { await p.ev(() => { __EL.lab.hero.hurt(500, 'fire', __EL.lab.versus.rival); }); return (await Promise.all([a, b].map(q => q.until(() => ['pick', 'over'].includes(__EL.lab.versus.lobby.view), null, 15000)))).every(Boolean); };
    const one = await lose(b), after = await a.ev(() => document.querySelector('.tr-lobby .big')?.textContent);
    await a.shot('between');
    // One ready, the other still at it: the time there is counts down for them, and starts again when they change something.
    await a.press('Ready'); await b.until(() => __EL.lab.versus.theirs); await b.ev(() => { const V = __EL.lab.versus; V.since = performance.now() / 1000 - 45; V.busy = 0; });
    const count = await b.until(() => /^They are ready\. \d+ s left/.test(document.querySelector('.tr-line.on.low')?.textContent || ''), null, 8000);
    await b.ev(() => { const L = __EL.lab; L.sets.push({ name: '', mix: 'all', home: {}, moves: { 'fire.tap.still': 'split' } }); L.versus.lobby.draw(); }); await b.press('Set 2'); const more = await b.until(() => !document.querySelector('.tr-line').classList.contains('on'), null, 8000);
    check(count && more && await b.ev(() => __EL.lab.versus.phase === 'pick'), `the last of the time to choose is counted down, and a change gives it back (${[count, more]}${count ? '' : ' ' + await b.ev(() => { const V = __EL.lab.versus, t = performance.now() / 1000; return JSON.stringify({ theirs: V.theirs, ready: V.ready, phase: V.phase, fighting: V.fighting, since: t - V.since, busy: V.busy, warned: V.warned }); })})`);
    await b.press('Earth'); await b.press('Ready'); await go();
    const swap = await b.ev(() => __EL.lab.set.element + __EL.lab.slot + __EL.lab.sets[0].mix), two = await lose(a), even = await b.ev(() => __EL.lab.versus.score.join());
    await a.press('Ready'); await b.press('Ready'); await go(); const three = await lose(b);
    await a.shot('over');
    const end = await Promise.all([a, b].map(p => p.ev(() => ({ view: __EL.lab.versus.lobby.view, score: __EL.lab.versus.score.join(), won: __EL.lab.versus.last.won }))));
    check(one && after === '1 : 0' && swap === 'earth1all' && two && even === '1,1' && three && end.every(e => e.view === 'over' && e.score === '2,1') && end[0].won && !end[1].won, `best of three, with another set, and new elements, between rounds (${JSON.stringify(end)})`);
    await a.press('Again');
    check(await b.until(() => __EL.lab.versus.phase === 'pick' && __EL.lab.versus.score.join() === '0,0', null, 5000), 'another match starts from nothing');
    await b.press('Leave');
    const left = await a.until(() => __EL.lab.versus.phase === 'over' && !__EL.lab.versus.other, null, 5000);
    await a.press('Leave');
    check(left && (await Promise.all([a, b].map(p => p.ev(() => !__EL.lab.live && !__EL.lab.versus.link && !__EL.lab.fighters.some(f => f.net) && __EL.lab.fighters.length === 2 && __EL.lab.set.hurt === 'on' && __EL.lab.coach !== null)))).every(Boolean), 'leaving gives the other the match, and the arena is as it was');
    check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    console.log(bad ? `ONLINE FAIL (${bad})` : 'ONLINE OK');
    await Promise.all(people.map(p => p.browser.close()));
    process.exit(bad ? 1 : 0);
})().catch(async e => {
    for (const p of globalThis.__people || []) console.log(`  ${p.name}: ${await Promise.race([p.ev(async () => { let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); await new Promise(r => setTimeout(r, 3000)); on = false; const V = window.__EL?.lab?.versus; return JSON.stringify({ fps: +(n / 3).toFixed(1), view: V?.lobby.view, phase: V?.phase, visible: document.visibilityState }); }).catch(x => x.message), new Promise(r => setTimeout(r, 9000, 'no answer'))])}`);
    console.log('  FAIL ' + (e.stack || e.message).split('\n').slice(0, 4).join(' ')); process.exit(1); });
