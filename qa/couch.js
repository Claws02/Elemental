// ============================================================
// COUCH — two players on one screen, with two made-up controllers (D-064)
//
//   match    from the title: in with a button, who and what, ready, the count, rounds, the loser's boost, the end, the loser's rule,
//            again; the screen split the other way and remembered; paused; a controller that goes and comes back; and out again
//   hands    every button does what the screen says it does
//   bot      one player, and the computer in the other half
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/couch.js [match hands bot]   (none named: all; SHOTS=1: pictures in qa/shots)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), fs = require('fs'), pads = require('./lib/pads.js');

(async () => {
    const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    let bad = 0; const errors = [], js = JSON.stringify, only = process.argv.slice(2), want = n => !only.length || only.includes(n);
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const open = async (query, viewport = { width: 800, height: 450 }) => {
        const page = await (await browser.newContext({ viewport, deviceScaleFactor: 1 })).newPage();
        page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 500)}`); setTimeout(() => process.exit(1), 200); }); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load|WebSocket|CORS/.test(m.text())) errors.push(m.text()); });
        // (no server here: this is about controllers; qa/pad.js has the phones)
        await page.addInitScript(pads); await page.addInitScript(() => { const f = window.fetch; window.fetch = (u, o) => /workers\.dev/.test(String(u)) ? Promise.reject(new Error('no server')) : f(u, o); });
        await page.goto(`${BASE}?mute${query}`, { waitUntil: 'domcontentloaded' });
        const P = { page, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 60000) => page.waitForFunction(f, a, { timeout: t, polling: 60 }).then(() => true, () => false), view: (v, t) => P.until(v => window.__EL?.lab?.couch?.view === v, v, t), text: () => P.ev(() => document.querySelector('.c2')?.innerText || ''),
            shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/couch-${n}.png` }); } },
            down: i => P.ev(i => { const S = __EL.lab.couch.seats[i].f; S.c.hp = 0; if (S.boost?.save) S.boost.save = 0; S.c._to('yield'); }, i), tap: (i, b) => P.ev(([i, b]) => __pads[i].tap(b), [i, b]) };
        return P;
    };
    const plain = t => !/false|undefined|null|NaN/.test(t), said = [];

    if (want('match')) {
        const P = await open(''); await P.page.click('#title-menu button:has-text("Two Players")'); check(await P.view('join'), 'the title opens it: two halves, and who plays'); await P.page.waitForTimeout(600); said.push(await P.text()); await P.shot('join');
        check(/Press any button/.test(said[0]) && await P.until(() => /reach the server/.test(document.querySelector('.c2').innerText), null, 25000), 'with no server it is controllers only, and says so');
        await P.tap(0, 0); await P.tap(1, 0); const in2 = await P.ev(() => __EL.lab.couch.seats.map(S => [S.hand?.id, S.name])); check(in2[0][0] === 'pad0' && in2[1][0] === 'pad1' && in2[0][1] !== in2[1][1], `a button on each and both are in, as two different fighters (${js(in2)})`);
        await P.tap(0, 5); await P.tap(1, 1); const pick = await P.ev(() => __EL.lab.couch.seats.map(S => [S.name, S.els])); check(pick[0][0] !== in2[0][1] && pick[0][0] !== pick[1][0] && pick[1][1].length === 3, `RB: another fighter, never the other one's; B: without fire (${js(pick)})`); await P.tap(1, 1); said.push(await P.text()); await P.shot('pick');
        await P.tap(0, 9); check(await P.ev(() => __EL.lab.couch.view === 'join' && __EL.lab.couch.seats[0].ready), 'one is ready: it waits for the other'); await P.tap(1, 9);
        check(await P.view('fight'), 'both: a count, and a fight'); await P.page.waitForTimeout(500); await P.shot('fight');
        const two = await P.ev(() => { const L = __EL.lab, V = L.views, y = V.map(v => { const f = v.x === V[0].x && v.y === V[0].y ? 0 : 1, b = L.couch.seats[f].f.body.position, c = v.cam || v.camera; return +Math.hypot(c.position.x - b.x, c.position.z - b.z).toFixed(1); }); return { n: V.length, behind: y, alive: L.couch.seats.every(S => S.f.alive), mine: L.fighters.filter(f => f.human).length, hero: L.hero.out }; });
        check(two.n === 2 && two.behind.every(d => d > 2 && d < 9) && two.mine === 2 && two.hero, `two pictures, each behind its own fighter, and nobody else in the ring (${js(two)})`);
        const s0 = await P.ev(() => __EL.lab.couch.halves.split); await P.tap(1, 8); const s1 = await P.ev(() => [__EL.lab.couch.halves.split, localStorage.getItem('elemental.split'), __EL.lab.views.map(v => [v.w, v.h])]); check(s0 === 'side' && s1[0] === 'stack' && s1[1] === 'stack' && s1[2].every(v => v[0] === 1 && v[1] < 0.6), `one button, from either of them, and the screen is split the other way, and stays so (${js(s1)})`); await P.page.waitForTimeout(900); await P.shot('stack'); await P.tap(0, 8);
        await P.tap(1, 9); check(await P.ev(() => __EL.isPaused() && __EL.lab.couch.paused), 'Menu pauses for both'); said.push(await P.text()); await P.shot('pause'); await P.tap(0, 9); check(await P.ev(() => !__EL.isPaused()), 'and goes on, from either');
        await P.ev(() => { __padsOn = false; }); check(await P.until(() => __EL.lab.couch.paused, null, 15000), 'a controller that goes stops the fight'); said.push(await P.text()); await P.ev(() => { __padsOn = true; }); await P.page.waitForTimeout(500); await P.tap(0, 9); check(await P.until(() => !__EL.lab.couch.paused, null, 15000), 'and it goes on with the same one back');
        await P.down(1); check(await P.view('boost'), 'one goes down: they take a boost'); await P.page.waitForTimeout(700); said.push(await P.text()); await P.shot('boost'); const three = await P.ev(() => __EL.lab.couch.three.slice()); await P.tap(0, 2); const no = await P.ev(() => __EL.lab.couch.view === 'boost'); await P.tap(1, 3);
        check(no && await P.view('fight') && await P.ev(k => __EL.lab.couch.seats[1].f.boost.keys.join() === k && !__EL.lab.couch.seats[0].f.boost && __EL.lab.couch.seats[1].f.will > 0, three[1]), `the loser's to choose, and it is with them in the next round (${three.join(' ')})`);
        for (let i = 0; i < 2; i++) { await P.down(1); if (i < 1) { await P.view('boost'); await P.page.waitForTimeout(700); await P.tap(1, 1); await P.view('fight'); } }
        check(await P.view('over'), 'three rounds: that was the match'); await P.page.waitForTimeout(1600); const end = await P.text(); said.push(end); await P.shot('over'); check(/3 : 0/.test(end) && /Rematch/.test(end) && /Tonight 1 : 0/.test(end), 'who won, by how much, what it stands at tonight, and Rematch');
        await P.ev(() => { __pads[1].axes[0] = 1; }); await P.until(() => __EL.lab.couch.rule !== 'open', null, 8000); await P.ev(() => { __pads[1].axes[0] = 0; }); const rule = await P.ev(() => __EL.lab.couch.rule); await P.tap(0, 0); await P.tap(1, 0);
        check(rule !== 'open' && await P.view('fight') && await P.ev(r => __EL.lab.couch.rule === r && __EL.lab.couch.seats.every(S => !S.wins), rule), `the loser turns the next match into something else (${rule}), and it begins at nothing`);
        await P.tap(0, 9); await P.page.click('.c2-pause button:has-text("Leave")'); check(await P.until(() => !!document.querySelector('#title-menu button')?.offsetParent && !document.getElementById('hud').classList.contains('couch'), null, 30000), 'Leave goes back to the title'); check(said.every(plain), 'every screen speaks in words'); await P.page.close();
    }

    if (want('hands')) {
        const P = await open('&scene=training&couch', { width: 640, height: 360 }); await P.view('join'); await P.ev(async () => { for (const p of __pads) await p.tap(0); for (const p of __pads) await p.tap(9); }); await P.view('fight');
        const R = await P.ev(async () => {
            const C = __EL.lab.couch, [A, B] = C.seats, [p, q] = __pads, out = {}, sleep = s => new Promise(r => { const t0 = __EL.particles.t, f = () => __EL.particles.t - t0 >= s ? r() : setTimeout(f, 8); f(); }), M = __EL.lab.moves, till = async (f, s = 4) => { const t0 = __EL.particles.t; while (!f() && __EL.particles.t - t0 < s) await sleep(0.01); return !!f(); };
            const fresh = async () => { for (const S of [A, B]) { S.f.breath = 1; S.f.restT = 0; S.f.c.hp = S.f.c.maxHp; } M.clear(); A.f.body.position.set(0, A.f.body.position.y, 5); B.f.body.position.set(0, B.f.body.position.y, -5); await sleep(1.3); }, tap = async (g, b) => { g.set(b, 1); await sleep(0.05); g.set(b, 0); };
            p.set(4, 1); await sleep(0.25); out.jump = A.f.height; p.set(4, 0); await fresh();
            const x0 = A.f.body.position.x; p.axes[0] = 1; await sleep(0.6); out.run = A.f.body.position.x - x0; p.axes[0] = 0; await fresh();
            out.names = []; for (const b of [1, 3, 2, 0, 5]) { await tap(p, b); await till(() => A.f.casting, 1); out.names.push(A.f.casting?.mv.name); await fresh(); }
            p.set(6, 1); await sleep(0.05); await tap(p, 1); await till(() => A.f.casting, 1); out.special = A.f.casting?.mv.sub; p.set(6, 0); await fresh();
            p.set(1, 1); out.hold = await till(() => A.brain.held, 3); p.set(1, 0); await sleep(0.05); out.off = !A.brain.held; await fresh();
            p.set(3, 1); out.ride = await till(() => A.f.ride, 3); p.set(3, 0); await sleep(0.1); out.down = !A.f.ride; await fresh(); await sleep(1);
            await tap(q, 1); out.near = await till(() => A.brain.near(), 2); p.set(6, 1); await sleep(0.05); out.took = !!M.take.of(A.f); await sleep(0.3); p.set(6, 0); await sleep(0.1); out.gave = !M.take.of(A.f); await fresh();
            await tap(p, 1); await till(() => M.shots.length, 1); p.axes[2] = 1; await sleep(0.3); out.bent = M.shots[0]?.p.x ?? 0; p.axes[2] = 0; await fresh();
            A.f.will = 1; p.set(7, 1); await sleep(0.1); const G = M.great.of(A.f); out.great = !!G; const hp = B.f.c.hp; let low = hp; for (let i = 0; i < 90; i++) { const foe = B.f.body.position; foe.x = 0; await sleep(0.05); low = Math.min(low, B.f.c.hp); if (i === 30) p.set(7, 0); } out.hurt = (hp - low) / B.f.c.maxHp; await fresh();
            M.states.hold(A.f, 'frozen', 3, { by: B.f }); await sleep(0.1); out.frozen = A.f.held?.kind; for (let i = 0; i < 12 && A.f.held; i++) { await tap(p, 1); await sleep(0.04); } out.free = !A.f.held; return out;
        });
        check(R.jump > 0.3 && R.run > 1, `LB jumps, the left stick runs (${R.jump.toFixed(2)} m up, ${R.run.toFixed(1)} m along)`); check(new Set(R.names).size === 5 && R.names.every(Boolean), `five strokes on five buttons (${R.names.join(', ')})`); check(!!R.special, `LT with one of them: its other element (${R.special})`);
        check(R.hold && R.off, 'kept down it is kept up, and let go it stops'); check(R.ride && R.down, 'Y kept down is the ride, and let go you are off it'); check(R.near && R.took && R.gave, 'LT takes what comes at you, and sends it back'); check(R.bent > 0.3, `the right stick leads what you sent (${R.bent.toFixed(1)} m aside)`); check(R.great && R.hurt > 0.05, `RT is the great move, and it lands (${Math.round(R.hurt * 100)}% of a bar)`); check(R.frozen === 'frozen' && R.free, 'frozen: any button, fast, and out');
        await P.page.close();
    }

    if (want('bot')) {
        const P = await open('&scene=training&couch', { width: 640, height: 360 }); await P.view('join'); await P.tap(0, 0); await P.tap(0, 7); await P.tap(0, 9); check(await P.view('fight'), 'alone: RT puts the computer in the other half');
        check(await P.until(() => __EL.lab.couch.seats[1].brain.tally.casts > 0 || __EL.lab.moves.shots.length || __EL.lab.couch.seats[1].f.casting, null, 60000), 'and it fights'); await P.down(1); check(await P.view('boost') && await P.view('fight', 30000), 'and takes its own boost'); await P.page.close();
    }

    check(!errors.length, `nothing in the console${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await browser.close(); console.log(bad ? 'COUCH FAIL' : 'COUCH PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('  FAIL ' + (e.stack || e.message).slice(0, 800)); process.exit(1); });
