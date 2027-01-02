// ============================================================
// FRAY — a battle: up to eight at once, in an arena of its own (D-068), and your movesets in it (D-069)
//
//   solo     from the title into a round: eight, their numbers, the score; somebody falls, you fall and come back; the end, the next twist, and on
//   rounds   rounds fought by the computer, quickly: how close they are, and that nobody stands stuck;
//            the spring and the ring
//   lazy     the same, with you in it: doing nothing, one move over and over, or sitting in one place loses
//   friends  two browsers through a real server (server/node.mjs, started here): the same eight on both, a blow and a move of your own set cross,
//            somebody comes in the middle and goes again, and how much is said
//   full     eight people, eight lines, on one server: everybody is heard by everybody, and it stays under the limits
//   cost     what eight take of a frame, on a processor four times slower, beside what four take in the tournament's final
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/fray.js [solo rounds lazy friends full cost]   (none named: all; SHOTS=1: pictures in qa/shots)
// ============================================================
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), PORT = 8800 + process.pid % 300, SERVER = `http://127.0.0.1:${PORT}`;

/** In the page, before the game: once `__fast()` is called, time is counted in frames and frames follow each other at once (as in tourney.js). */
function clock() {
    const real = performance.now.bind(performance), later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window), forget = window.clearTimeout.bind(window);
    let now = 0, on = false, frames = [], id = 1e6; const due = [], ch = new MessageChannel();
    performance.now = () => on ? now : real();
    ch.port1.onmessage = () => { now += 1000 / 60; for (const t of due.filter(t => t.at <= now)) { due.splice(due.indexOf(t), 1); t.f(); } const run = frames; frames = []; for (const f of run) f(now); if (due.length || frames.length) ch.port2.postMessage(0); };
    window.requestAnimationFrame = f => { if (!on) return frame(f); frames.push(f); ch.port2.postMessage(0); return ++id; };
    window.setTimeout = (f, ms = 0, ...a) => { if (!on) return later(f, ms, ...a); due.push({ at: now + ms, f: () => f(...a), id: ++id }); return id; };
    window.clearTimeout = i => { const k = due.findIndex(t => t.id === i); if (k >= 0) due.splice(k, 1); else forget(i); };
    window.__fast = () => { now = real(); on = true; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'bufferSubData', 'texSubImage2D']) WebGL2RenderingContext.prototype[k] = () => {}; };
}

(async () => {
    let bad = 0; const errors = [], js = JSON.stringify, only = process.argv.slice(2), want = n => !only.length || only.includes(n), check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const open = async (query, { viewport = { width: 844, height: 390 }, name = 'the', fast = true } = {}) => {
        const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
        const page = await (await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
        page.on('pageerror', e => { console.log(`  FAIL ${name} game threw: ${(e.stack || e.message).slice(0, 700)}`); setTimeout(() => process.exit(1), 200); });
        page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
        if (fast) await page.addInitScript(clock);
        await page.addInitScript(() => { window.__said = []; const send = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { window.__said.push([performance.now(), d.length]); return send.call(this, d); }; });
        await page.goto(`${BASE}?mute${query}`, { waitUntil: 'domcontentloaded' });
        const P = {
            name, page, browser, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 60000) => page.waitForFunction(f, a, { timeout: t, polling: 50 }).then(() => true, () => false),
            press: t => page.click(`.tr-cup.on button:has-text("${t}")`, { timeout: 20000 }), shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/fray-${n}.jpg`, type: 'jpeg', quality: 60, timeout: 120000 }); } },
            go: () => P.until(() => __EL.lab.cup.fighting && !__EL.lab.cup.waiting && !__EL.lab.cup.ended), home: () => P.until(() => document.querySelector('.tr-cup.on .panel')?.dataset.view === 'home', null, 120000),
            // Everything on a screen: in sight, big enough for a thumb, and nothing that isn't a word.
            fits: () => P.ev(() => { const box = document.querySelector('.tr-cup.on .panel'), all = [...box.querySelectorAll('button')].filter(b => !b.closest('.tr-sets')).map(b => [b.textContent, b.getBoundingClientRect()]); return { view: box.dataset.view, small: all.filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(q => q[0]), out: all.filter(([, r]) => r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1).map(q => q[0]), over: Math.max(0, box.scrollHeight - box.clientHeight), odd: box.textContent.match(/false|undefined|null|NaN|\[object/)?.[0] || '' }; }),
        };
        return P;
    };
    const well = (f, over = 0) => !f.small.length && !f.out.length && f.over <= over && !f.odd;

    if (want('solo')) {
        const P = await open(''); await P.page.click('#title-menu button:has-text("Arena")', { timeout: 60000 }); await P.page.click('#title-menu button:has-text("Battle")');
        check(await P.home(), 'the title opens the battle'); const home = await P.fits(); await P.shot('home'); check(well(home), `its first screen fits a phone held sideways (${js(home)})`);
        await P.press('Begin'); const on = await P.go(); await P.page.waitForTimeout(1500);
        const at = await P.ev(() => { const L = __EL.lab, p = L.fighters.map(f => f.body.position), tags = [...document.querySelectorAll('.tr-tag .num')].map(q => q.textContent); return { n: L.fighters.length, seats: new Set(L.fighters.map(f => f.seat)).size, near: +Math.min(...p.flatMap((a, i) => p.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z)))).toFixed(1), foes: L.fighters.every(f => L.fighters.every(g => f === g || L.moves.enemy(f, g))), tags, score: document.querySelector('.tr-tally').textContent, lock: L.on, rooms: L.room.leash }; }); await P.shot('round');
        check(on && at.n === 8 && at.seats === 8 && at.foes && at.tags.length === 7 && at.tags.every(t => t === '1') && at.score.includes('You 0') && at.lock && at.rooms > 30, `eight, each for themselves, a number by every name and the score at the top (${js(at)})`);
        // Each of theirs stands still for what follows.
        await P.ev(() => { const L = __EL.lab; for (const f of L.fighters) if (!f.hero) { f.c.mind = () => {}; f.casting = null; } L.moves.clear(); window.seat = i => L.fighters.find(f => f.seat === i); window.fell = (i, by) => { const f = seat(i); f.safeT = 0; f.hurt(9999, 'fire', seat(by)); }; __EL.vitals.health = 40; });
        const me = await P.ev(() => __EL.lab.cup.S.you), other = (me + 1) % 8, third = (me + 2) % 8;
        await P.ev(([a, b]) => fell(a, b), [other, me]); await P.until(i => __EL.lab.cup.S.seats[i].score === 1, me, 15000);
        const one = await P.ev(i => ({ score: __EL.lab.cup.S.seats[i].score, hp: __EL.vitals.health, run: __EL.lab.cup.S.seats[i].run_ }), me); check(one.score === 1 && one.hp > 60 && one.run === 1, `somebody brought down is their number, and a quarter of your health back (${js(one)})`);
        const back = await P.until(i => seat(i).alive && !seat(i).beaten && seat(i).safeT > 0, other, 30000), safe = await P.ev(([i, me]) => { const f = seat(i), was = f.hp; f.hurt(50, 'fire', seat(me)); return was === f.hp; }, [other, me]); check(back && safe, 'and is back, whole, and safe for a moment');
        await P.ev(([a, b]) => fell(a, b), [me, third]); const down = await P.until(() => document.querySelector('.tr-downin.on') && __EL.lab.hero.out, null, 15000); await P.shot('down'); const up = await P.until(() => !__EL.lab.hero.out && __EL.lab.hero.alive && !document.querySelector('.tr-downin.on'), null, 30000);
        // (The figure is drawn where the body is from the next frame on: looked at in between, it still stands where you fell.)
        const there = await P.until(() => { const a = __EL.player.position, b = __EL.player.body.position; return Math.hypot(a.x - b.x, a.z - b.z) < 0.5; }, null, 5000);
        const owe = await P.ev(i => ({ foe: __EL.lab.cup.S.seats[__EL.lab.cup.S.you].foe === i, num: __EL.lab.panel.tags.get(seat(i)).num.textContent, gold: __EL.lab.panel.tags.get(seat(i)).el.classList.contains('owe'), hp: __EL.vitals.health, r: Math.hypot(__EL.player.position.x, __EL.player.position.z), edge: __EL.lab.cup.edge }), third);
        check(down && up && there && owe.foe && owe.num === '3' && owe.gold && owe.hp > 90 && owe.r > Math.min(33, owe.edge - 6) - 3 && owe.r < owe.edge, `you go down, and are back in three seconds; whoever did it is worth more, to you most of all (${js(owe)})`);
        // The end of it: the clock is moved on.
        await P.ev(() => { __EL.lab.cup.clock += 150; }); const late = await P.until(() => document.querySelector('.tr-score.late'), null, 15000); await P.shot('late'); await P.ev(() => { __EL.lab.cup.clock += 40; }); const ended = await P.until(() => document.querySelector('.tr-cup.on .panel')?.dataset.view === 'result', null, 60000); await P.page.waitForTimeout(600);
        const res = await P.fits(), said = await P.ev(() => ({ rows: document.querySelectorAll('.tr-rank').length, twists: [...document.querySelectorAll('.tr-twists button b, .tr-twists button')].filter(b => b.dataset.twist).map(b => b.dataset.twist), between: document.querySelector('.tr-between')?.textContent || '', kept: __EL.lab.record.battle.played, sets: document.querySelectorAll('.tr-setof').length })); await P.shot('result');
        check(late && ended && well(res) && said.rows === 8 && said.twists.length === 3 && said.between.includes('got you once') && said.kept === 1 && said.sets === 1, `the end: all eight, how it stands with whoever got you, three ways the next can be different, and it all fits (${js([res, said])})`);
        await P.page.click('.tr-twists button >> nth=2'); const k = said.twists[2]; await P.press('Go again'); const again = await P.go(), nx = await P.ev(() => ({ n: __EL.lab.cup.S.n, twist: __EL.lab.cup.S.twist, seats: __EL.lab.fighters.length, score: __EL.lab.cup.S.seats.reduce((a, p) => a + p.score, 0) }));
        check(again && nx.n === 2 && nx.twist === k && nx.seats === 8 && nx.score === 0, `one touch, and the next round is on, as you chose it (${js(nx)})`);
        // Paused, the clock stands still; and out of it, to the title.
        const still = await P.ev(async () => { const c = __EL.lab.cup; __EL.lab.panel.setup.options(); const t = c.clock; await new Promise(r => setTimeout(r, 900)); return [c.clock - t, document.querySelector('.tr-menu.on').textContent]; }); check(still[0] < 0.1 && still[1].includes('Leave the battle') && !/tournament/i.test(still[1]), 'paused, a round waits');
        await P.page.click('.tr-menu.on button:has-text("Leave the battle")'); check(await P.home(), 'and it can be left'); await P.press('Back'); check(await P.page.waitForSelector('#title-menu button', { timeout: 30000 }).then(() => true, () => false), 'from there, back to the title');
        await P.page.setViewportSize({ width: 393, height: 852 }); await P.browser.close();
        const Q = await open('&scene=battle', { viewport: { width: 393, height: 852 } }); await Q.home(); const tall = await Q.fits(); await Q.shot('home-tall'); await Q.press('Begin'); await Q.go(); await Q.page.waitForTimeout(700); const wide = await Q.ev(() => [...document.querySelectorAll('.tr-tally, .tr-news, .tr-you, .tr-gear')].map(e => e.getBoundingClientRect()).every(r => r.left >= 0 && r.right <= innerWidth)); await Q.shot('round-tall'); await Q.ev(() => { __EL.lab.cup.clock += 200; }); await Q.until(() => document.querySelector('.tr-cup.on .panel')?.dataset.view === 'result'); await Q.page.waitForTimeout(500); const tres = await Q.fits(); await Q.shot('result-tall');
        check(!tall.small.length && !tres.small.length && !tres.odd && wide, `held upright too (${js([tall, tres])})`); await Q.browser.close();
    }

    // Rounds fought in full, each in a page of its own, `at once` of them side by side (a machine of GitHub's has four processors).
    const fought = async (cases, once = 4) => { const out = [], left = cases.map((c, i) => [c, i]), t0 = Date.now(); await Promise.all(Array.from({ length: once }, async () => { while (left.length) { const [c, i] = left.shift(), P = await open('&scene=battle', { name: c.join(' ') }); await P.home(); out[i] = (await round(P, [c], 11 + i * 7))[0]; console.log(`       ${js(out[i])} ${Math.round((Date.now() - t0) / 1000)} s`); await P.browser.close(); } })); return out; };
    const round = (P, cases, seed) => P.ev(async ([cases, seed]) => {
            const L = __EL.lab, c = L.cup, D = await import('./src/data/battle.js'), F = await import('./src/net/Fray.js'), Ph = await import('./src/engine/Physics.js'), out = []; window.tick = () => new Promise(r => setTimeout(r, 16)); c.rand = (() => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); __fast();
            // `how`: what you do. 'bot' the computer plays your place too · 'still' nothing · 'spam' the same move for ever · 'camp' in the middle, at the computer's own pace, at whoever is nearest
            for (const [how, skill, twist] of cases) {
                c.twist = twist; c._reset(); c.clock = 0; c.skill = skill; c.local = new F.Fray((s, m) => { if (s === 0) c._hear(m); }, null, c.rand); c.local.join('', c.ms, 'here'); if (how !== 'bot') c.pick(false); else { c.local.seats[0].seen = true; } c.local.message(0, { k: 'start', skill, twist, fill: true }, c.ms); if (how === 'bot') { const p = c.local.seats[0]; p.auto = true; p.by = 0; c.local.tell(); }
                while (c.waiting) await tick();
                const was = new Map(), stuck = new Map(); let worst = 0, whose = '', mend = 0, lead = -1, far = 0, i = 0, out_ = 0;
                while (!c.ended && i++ < 60 * 220) {
                    await tick(); const S = c.S;
                    if (how === 'spam' && i % 30 === 0 && L.hero.ready && !L.hero.out && !L.hero.winded) { const f = L.nearest(L.hero); if (f) { L.lock(f); L.cast(L.hero, 'fire', 'tap', 'still', f); } }
                    if (how === 'camp') { const b = __EL.player.body; if (!L.hero.out && !L.hero.held && !L.hero.casting && Math.hypot(b.position.x, b.position.z) > 1) { const d = Math.hypot(b.position.x, b.position.z); b.velocity.x = -b.position.x / d * 5; b.velocity.z = -b.position.z / d * 5; } if (i % 130 === 0 && L.hero.ready && !L.hero.out && !L.hero.winded) { const f = L.nearest(L.hero), m = ['tap', 'up', 'side', 'circle'][i / 130 % 4 | 0]; if (f) { L.lock(f); L.cast(L.hero, L.home[m], m, 'still', f); } } }
                    if (i % 6 === 0) for (const f of L.fighters) {
                        if (f.hero) continue; const p = f.body.position, q = was.get(f) || { x: p.x, z: p.z, t: 0 }; far = Math.max(far, Math.hypot(p.x, p.z)); if (Math.hypot(p.x, p.z) > c.edge + 0.5) out_++;
                        if (!f.alive || f.casting || f.held || f.leads || f.rush || f.restT > 0 || f.c.frozen > 0 || f.c.dazed > 0 || f.rootT > 0 || p.y - __EL.world.terrain.height(p.x, p.z) > 1.5 || f.c.state === 'stunned' || f.c.grab || Math.hypot(p.x - q.x, p.z - q.z) > 0.6) { was.set(f, { x: p.x, z: p.z, t: 0 }); continue; } q.t += 0.1; was.set(f, q); f.c.trail = (q.t < 0.15 ? '' : f.c.trail || '') + (Math.round(q.t * 10) % 5 ? '' : `(${(p.x - q.x).toFixed(1)},${(p.z - q.z).toFixed(1)} v${f.body.velocity.x.toFixed(0)},${f.body.velocity.z.toFixed(0)}${f.c.way?.t > 0 ? ' way' : ''}${f.c.dodge?.t > 0 ? ' dodge' : ''}${f.c.cover > 0 ? ' cover' : ''}${f.shove ? ' shove' : ''}${f.held ? ' held' : ''})`); if (q.t > worst) { worst = q.t; whose = `${f.name} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} ${f.c.state}${f.winded ? ' winded' : ''}${f.c.cover > 0 ? ' under cover' : ''}${f.c.hid > 0 ? ` (hid ${(4 - f.c.hid).toFixed(1)} s ago)` : ''}${f.slowT > 0 || f.mudT > 0 || f.c.mired > 0 ? ' slowed' : ''}${f.c.push ? ' at a stone' : ''}${f.ride ? ' riding' : ''}${f.c.foe ? ` ${Math.hypot(f.c.foe.body.position.x - p.x, f.c.foe.body.position.z - p.z).toFixed(0)} m off` : ' at nobody'}${f.c.dodge?.t > 0 ? ' dodging' : ''}${f.c.way?.t > 0 ? ` on the way out, ${f.c.stood.n}` : ''}${L.moves.great.against(f) ? ' from a great move' : ''}, ${f.body.velocity.length().toFixed(1)} m/s, ${(p.y - __EL.world.terrain.height(p.x, p.z)).toFixed(1)} up${c.lure(f) ? `, to mend at ${c.spring.at.x.toFixed(0)}, ${c.spring.at.z.toFixed(0)}` : ''}, round it: ${Ph.getWorld().bodies.filter(b => b !== f.body && b.shapes.length && b.position.distanceTo(p) < 1.6 + Math.min(3, b.boundingRadius)).map(b => `${b.mass.toFixed(0)}kg ${b.position.x.toFixed(1)},${b.position.y.toFixed(1)},${b.position.z.toFixed(1)}`).slice(0, 5).join(' ')} went ${f.c.trail || ''}`; }
                    }
                    if (lead < 0 && c.left_ <= 30) lead = F.standing(S)[0]; if (c.spring.at) for (const f of L.fighters) if (f.alive && Math.hypot(f.body.position.x - c.spring.at.x, f.body.position.z - c.spring.at.z) < D.SPRING.wide) { mend++; break; }
                }
                const S = c.S, sc = S.seats.map(p => p.score); out.push({ how, skill, twist, scores: sc.slice().sort((a, b) => b - a), falls: S.seats.reduce((a, p) => a + p.falls, 0), me: F.placeOf(S, 0), mine: sc[0], held: lead === F.standing(S)[0], worst: +worst.toFixed(1), whose, mend: +(mend / 60).toFixed(0), far: +far.toFixed(0), secs: +(i / 60).toFixed(0), ms: +L.fighters.length });
                clearTimeout(c.T); c.cheer = null;
            }
            return out;
        }, [cases, seed]);
    const mean = (l, f) => l.reduce((a, r) => a + f(r), 0) / l.length, free = R => { check(R.every(r => r.worst < 3), `nobody of the computer's stands stuck (at most ${Math.max(...R.map(r => r.worst))} s: ${R.slice().sort((a, b) => b.worst - a.worst)[0].whose})`); check(R.every(r => r.far < 46), `and they stay in the ring (${js(R.map(r => r.far))} m)`); };
    if (want('rounds')) {
        const b = await fought([['bot', 'normal', 'open'], ['bot', 'hard', 'glass'], ['bot', 'easy', 'narrow'], ['bot', 'normal', 'hunted'], ['bot', 'normal', 'single'], ['bot', 'hard', 'great']]);
        check(b.every(r => r.falls >= (r.skill === 'easy' ? 12 : 20) && r.falls <= 120 && r.secs < 200), `a round has plenty of falls and always ends (${js(b.map(r => r.falls))} falls)`);
        check(mean(b, r => r.scores[7]) >= 1 && b.every(r => r.scores[0] >= 8 && r.scores[0] < r.scores.slice(1).reduce((a, n) => a + n, 0)), `nobody runs away with it, and nobody is left with nothing to do (${js(b.map(r => r.scores))}; who led half a minute before the end won ${b.filter(r => r.held).length} of ${b.length})`);
        check(b.some(r => r.mend > 2), `the spring is used (${js(b.map(r => r.mend))} s)`); free(b);
    }
    if (want('lazy')) {
        const R = await fought([['still', 'easy', 'open'], ['still', 'normal', 'open'], ['spam', 'normal', 'open'], ['spam', 'normal', 'open'], ['camp', 'normal', 'open'], ['camp', 'normal', 'open']]), of = h => R.filter(r => r.how === h);
        check(of('still').every(r => r.mine === 0 && r.me >= 7), `doing nothing comes last (${js(of('still').map(r => [r.me, r.mine]))})`);
        check(of('spam').every(r => r.me > 1) && mean(of('spam'), r => r.me) >= 5, `one move over and over never wins, and ends in the lower half as a rule (${js(of('spam').map(r => [r.me, r.mine]))})`);
        // As good as any of them and as quick, but never moving: that may win a round now and then, as any of them may. It must not be a way to win.
        check(of('camp').every(r => r.mine < 1.5 * r.scores.find((n, i) => i > 0 || n !== r.mine)), `and sitting in the middle is no better than moving (${js(of('camp').map(r => [r.me, r.mine, r.scores[0]]))})`); free(R);
    }

    const serve = async () => { const server = spawn(process.execPath, [path.join(__dirname, '../server/node.mjs')], { env: { ...process.env, PORT, ORIGINS: new URL(BASE).origin }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill()); await new Promise(r => server.stdout.once('data', r)); return server; };
    if (want('friends')) {
        const server = await serve(), small = { viewport: { width: 640, height: 330 }, fast: false }, far = `&scene=battle&server=${encodeURIComponent(SERVER)}`;
        const a = await open(far, { ...small, name: 'A\u2019s' }); await a.home(); await a.press('With friends'); await a.page.waitForSelector('.tr-name', { timeout: 20000 }); await a.page.fill('.tr-name', 'Ann'); await a.press('Make a room'); const room = await a.until(() => __EL.lab.cup.S?.phase === 'lobby'), code = await a.ev(() => document.querySelector('.tr-cup .big')?.textContent); await a.shot('lobby');
        // A set of your own, made in the room: one stroke, two touches.
        await a.press('My moves'); await a.page.tap('.tr-mine.on [data-all=tap]'); await a.page.tap('.tr-mine.on .tr-one[data-key=split]'); await a.shot('moves'); await a.page.tap('.tr-mine.on .tr-back'); const mine = await a.ev(() => [__EL.lab.moveOf('fire', 'tap', 'still').name, __EL.lab.moveOf('fire', 'tap', 'back').name, __EL.lab.cup.board.view]); check(room && js(mine) === js(['Split Flame', 'Split Flame', 'lobby']), `a room (${code}), and a move of your own put on a stroke there, in two touches (${js(mine)})`);
        await a.press('Begin'); await a.go();
        // The other comes in the middle of it, by the link.
        const b = await open(`${far}&battle=${code}`, { ...small, name: 'B\u2019s' }); const inn = await b.until(() => window.__EL?.lab?.cup?.in && __EL.lab.cup.fighting && !__EL.lab.cup.waiting, null, 120000), two = await a.until(() => __EL.lab.cup.S.seats.filter(p => !p.bot).length === 2 && __EL.lab.cup.rivals.length >= 1, null, 20000);
        const view = p => p.ev(() => { const L = __EL.lab, c = L.cup; return { you: c.you, n: L.fighters.length, net: c.rivals.length, by: c.S.seats.map(q => q.by).join(''), names: L.fighters.map(f => f.seat).sort().join('') }; }), vs = await Promise.all([a, b].map(view)); check(inn && two && vs.every(v => v.n === 8 && v.names === '01234567') && vs[0].net === 1 && vs[1].net === 7, `a friend opens the link and is in the round, in the place of one of the computer's (${js(vs)})`);
        const where = p => p.ev(() => Object.fromEntries(__EL.lab.fighters.filter(f => f.alive && !f.beaten).map(f => [f.seat, [+f.body.position.x.toFixed(1), +f.body.position.z.toFixed(1)]]))), apart = (p, q) => Math.max(0, ...Object.keys(p).filter(k => q[k]).map(k => Math.hypot(p[k][0] - q[k][0], p[k][1] - q[k][1])));
        await a.ev(() => { const L = __EL.lab; for (const f of L.fighters) if (!f.hero && !f.net) { f.was = f.c.mind; f.c.mind = () => {}; f.casting = null; } L.moves.clear(); }); let d = 99; for (let i = 0; i < 40 && d > 1; i++) { d = apart(...await Promise.all([where(a), where(b)])); await a.page.waitForTimeout(150); } await a.shot('two-a'); await b.shot('two-b'); check(d <= 1, `all eight stand in the same places on both screens (${d.toFixed(2)} m at most)`);
        // Near each other, out of everybody's way: her own move crosses, by its name, and what it does is the same on both.
        const A = vs[0].you, B = vs[1].you; await a.ev(() => { __EL.player.body.position.x = 27; __EL.player.body.position.z = 0; __EL.vitals.health = 100; }); await b.ev(() => { __EL.player.body.position.x = 32; __EL.player.body.position.z = 0; __EL.vitals.health = 100; window.__c = []; const m = __EL.lab.moves, c = m.cast; m.cast = function (by, mv, ...q) { if (by.net) __c.push(mv.name); return c.call(this, by, mv, ...q); }; }); await a.page.waitForTimeout(1200);
        let hit = 100; for (let i = 0; i < 6 && hit > 97; i++) { await a.ev(s => { const L = __EL.lab, f = L.fighters.find(f => f.seat === s); L.hero.restT = 0; L.hero.breath = 1; L.lock(f); L.cast(L.hero, 'fire', 'tap', 'still', f); }, B); await a.page.waitForTimeout(1600); hit = await b.ev(() => __EL.vitals.health); } const seen = await b.ev(() => __c.filter(n => n === 'Split Flame').length), told = await a.ev(s => __EL.lab.fighters.find(f => f.seat === s).hp * 100, B); check(seen > 0 && hit < 97 && Math.abs(hit - told) < 6, `the move from her own set is thrown on the other's screen too, and hurts (${js([seen, +hit.toFixed(0), +told.toFixed(0)])})`);
        await b.ev(s => { const L = __EL.lab; L.hero.safeT = 0; L.hero.hurt(9999, 'fire', L.fighters.find(f => f.seat === s)); }, A); const fell = await a.until(([i, j]) => __EL.lab.cup.S.seats[i].score >= 1 && __EL.lab.cup.S.seats[j].falls >= 1, [A, B], 15000), rose = await b.until(() => !__EL.lab.hero.out && __EL.lab.hero.alive && __EL.lab.hero.safeT > 0, null, 15000), there = await a.until(s => { const f = __EL.lab.fighters.find(f => f.seat === s); return f.alive && !f.beaten; }, B, 15000), same = apart(...await Promise.all([where(a), where(b)])); check(fell && rose && there && same < 4, `down on both screens, scored once, and back in the same place on both (${same.toFixed(1)} m)`);
        // Fifteen seconds of it, with everybody going.
        await a.ev(() => { for (const f of __EL.lab.fighters) if (f.was) f.c.mind = f.was; __said.length = 0; }); await b.ev(() => { __said.length = 0; }); await a.page.waitForTimeout(15000);
        const talk = await Promise.all([a, b].map(p => p.ev(() => { let most = 0; for (let i = 0; i < __said.length; i++) { let n = 0; for (let j = i; j < __said.length && __said[j][0] - __said[i][0] < 1000; j++) n++; most = Math.max(most, n); } return { most, big: Math.max(0, ...__said.map(q => q[1])), n: __said.length }; }))); check(talk.every(t => t.most <= 26 && t.big <= 1500), `eight in one fight say no more than the server takes (at most ${talk.map(t => t.most).join(' and ')} a second, ${talk.map(t => t.big).join(' and ')} letters; ${talk.map(t => t.n).join(' and ')} in 15 s)`);
        // The one who ran all of the computer's goes away: the other has them, from where they stood, and the one gone is the computer's.
        const old = await where(b); await a.browser.close(); const over = await b.until(() => { const c = __EL.lab.cup; return c.rivals.length === 0 && c.S.seats.every(p => p.by === c.you); }, null, 40000), now = await where(b); check(over && Object.keys(now).length >= 5, `whoever ran the computer's fighters goes, and the other carries them all on (${js([Object.keys(old).length, Object.keys(now).length])})`);
        await b.browser.close(); server.kill();
    }

    if (want('full')) {
        // Eight lines and no pictures: the real server, eight of them in one room, each saying what a phone says. What goes wrong here would go wrong for eight friends.
        const server = await serve(), WS = globalThis.WebSocket, code = (await (await fetch(`${SERVER}/new?battle=1`, { method: 'POST', headers: { origin: new URL(BASE).origin } })).json()).code, all = [];
        const P = await open('&scene=battle', { fast: false, viewport: { width: 640, height: 330 } });
        const r = await P.ev(async ([url, code]) => {
            const eight = []; for (let i = 0; i < 9; i++) { const q = { heard: {}, S: null, ws: new WebSocket(`${url.replace(/^http/, 'ws')}/room/${code}?v=${(await import('./src/data/net.js')).NET.v}&battle=1`), shut: 0, got: 0 }; q.ws.onmessage = e => { const m = JSON.parse(e.data); q.got += e.data.length; if (m.k === 'fray') q.S = m; else if (m.m) q.heard[m.s] = (q.heard[m.s] || 0) + 1; }; q.ws.onclose = e => { q.shut = e.code; }; await new Promise(r => { q.ws.onopen = r; q.ws.onerror = r; }); await new Promise(r => setTimeout(r, 120)); eight.push(q); if (i < 8) q.ws.send(JSON.stringify({ k: 'pick', els: ['fire'], name: `P${i}`, ready: false })); }
            await new Promise(r => setTimeout(r, 600)); const ninth = eight.pop(); eight[0].ws.send(JSON.stringify({ k: 'start', skill: 'normal', twist: 'open' })); await new Promise(r => setTimeout(r, 3600));
            const t0 = performance.now(), said = Array(8).fill(0); while (performance.now() - t0 < 20000) { eight.forEach((q, i) => { said[i]++; q.ws.send(JSON.stringify({ m: [[q.S.you, -1, 's', 1, 12.34, 0.95, -23.45, 1.23, 0, -2.34, 1.57, 88.5, 0], [q.S.you, (q.S.you + 1) % 8, 'c', 'fire.tap.still', 1, 0.5, 0.7, 0.7, 1]] })); }); await new Promise(r => setTimeout(r, 55)); }
            await new Promise(r => setTimeout(r, 800)); const S = eight[0].S; eight[3].ws.send(JSON.stringify({ k: 'down', n: S.n, seat: eight[3].S.you, by: eight[0].S.you, help: [] })); await new Promise(r => setTimeout(r, 400));
            const out = { ninth: ninth.shut || !ninth.S, here: eight[0].S.seats.filter(p => p.here && !p.bot).length, bots: eight[0].S.seats.filter(p => p.bot).length, said: Math.min(...said), least: Math.min(...eight.map(q => Math.min(...Array.from({ length: 8 }, (_, s) => s === q.S.you ? 1e9 : q.heard[s] || 0)))), shut: eight.map(q => q.shut).filter(Boolean), kb: +(Math.max(...eight.map(q => q.got)) / 21 / 1024).toFixed(1), score: eight.map(q => q.S.seats[eight[0].S.you].score) };
            eight.forEach(q => q.ws.close()); return out;
        }, [SERVER, code]);
        check(r.ninth && r.here === 8 && r.bots === 0 && !r.shut.length && r.least >= r.said * 0.97 && r.score.every(n => n === 1), `eight people in one room hear everything from everybody, a ninth is told it is full, and all eight agree on the score (${js(r)})`); await P.browser.close(); server.kill();
    }

    if (want('cost')) {
        const P = await open('&scene=battle'); await P.home(); await (await P.page.context().newCDPSession(P.page)).send('Emulation.setCPUThrottlingRate', { rate: 4 }); await P.ev(() => { __EL.vitals.invulnerable = true; __EL.lab.cup.alone('hard'); }); await P.go();
        const r = await P.ev(async () => { const L = __EL.lab, R = await import('./src/engine/Renderer.js'), ms = []; let calls = 0, tris = 0, part = 0; const u = L.moves.update, c = L.cup.update; L.moves.update = function (dt) { const a = performance.now(); u.call(this, dt); part += performance.now() - a; const i = R.info(); calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles || 0); }; L.cup.update = function (dt) { const a = performance.now(); c.call(this, dt); ms.push(part + performance.now() - a); part = 0; }; await new Promise(r => setTimeout(r, 16000)); L.moves.update = u; delete L.cup.update; ms.sort((a, b) => a - b); return { half: +ms[ms.length >> 1].toFixed(1), most: +ms[Math.floor(ms.length * 0.95)].toFixed(1), calls, tris, n: ms.length }; });
        check(r.n > 5 && r.half < 12 && r.calls < 420, `eight of them, on a processor four times slower: ${js(r)}`); await P.browser.close();
    }

    // (faceNormals: the physics engine's own remark about steep ground under somebody's feet, where a great move has dug.)
    const real = errors.filter(e => !/favicon|404|WebSocket|faceNormals/.test(e)); check(!real.length, `no errors (${real.slice(0, 2).join(' | ').slice(0, 300)})`);
    console.log(bad ? `FRAY FAIL (${bad})` : 'FRAY PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.stack.slice(0, 700)); process.exit(1); });
