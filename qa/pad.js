// ============================================================
// PAD — phones that are only controllers, through a real server (server/node.mjs, started here), D-065
//
//   match    two phones come in by their codes, choose, fight, choose a boost and play again, all on the phone; the line straight between them
//   line     no straight line to be had: everything by the server; a phone reloaded in the middle; one that goes; a room that gets old
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/pad.js [match line]   (none named: both; SHOTS=1: pictures in qa/shots)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), only = process.argv.slice(2), want = n => !only.length || only.includes(n);
const PORT = 8200 + (want('match') ? 0 : 1), SERVER = `http://127.0.0.1:${PORT}`;

(async () => {
    const server = spawn(process.execPath, [path.join(__dirname, '../server/node.mjs')], { env: { ...process.env, PORT, ORIGINS: new URL(BASE).origin }, stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill()); await new Promise(r => server.stdout.once('data', r));
    const args = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], big = await chromium.launch({ args }), small = await chromium.launch({ args }); let bad = 0; const errors = [], js = JSON.stringify;
    const done = async code => { await big.close(); await small.close(); server.kill(); process.exit(code); }, check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const watch = (page, who) => { page.on('pageerror', e => { console.log(`  FAIL ${who} threw: ${(e.stack || e.message).slice(0, 500)}`); bad++; }); page.on('console', m => { if (m.type() === 'error' && !/WebSocket|ERR_/.test(m.text())) errors.push(`${who}: ${m.text()}`); }); };
    const helped = page => ({ page, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 40000) => page.waitForFunction(f, a, { timeout: t, polling: 60 }).then(() => true, () => false), shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/pad-${n}.png` }); } } });
    const screen = async far => {
        const page = await (await big.newContext({ viewport: { width: 640, height: 360 } })).newPage(); watch(page, 'the screen'); if (far) await page.addInitScript(() => { delete window.RTCPeerConnection; });
        await page.goto(`${BASE}?mute&scene=training&couch&server=${encodeURIComponent(SERVER)}`, { waitUntil: 'domcontentloaded' }); const P = helped(page); P.view = v => P.until(v => window.__EL?.lab?.couch?.view === v && !__EL.lab.couch.paused, v);
        P.down = i => P.ev(i => { const S = __EL.lab.couch.seats[i].f; S.c.hp = 0; if (S.boost?.save) S.boost.save = 0; S.c._to('yield'); }, i); P.ok = await P.until(() => window.__EL?.lab?.couch?.phones?.lines.every(L => L.code), null, 60000); P.urls = await P.ev(() => __EL.lab.couch.phones.lines.map(L => L.qr)); return P;
    };
    const phone = async (url, far, size = { width: 844, height: 390 }) => {
        const page = await (await small.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage(); watch(page, 'a phone'); if (far) await page.addInitScript(() => { delete window.RTCPeerConnection; }); await page.goto(url, { waitUntil: 'domcontentloaded' }); const P = helped(page);
        P.on = v => P.until(v => window.PAD_APP?.v && (!v || PAD_APP.v.view === v), v); P.says = () => P.ev(() => document.querySelector('.p-page').innerText);
        P.press = t => P.ev(t => { const b = [...document.querySelectorAll('.p-page button')].find(b => b.textContent.includes(t) || b.getAttribute('aria-label') === t); if (!b) throw new Error(`no ${t} in ${document.querySelector('.p-page').innerText}`); b.click(); }, t);
        // A finger: `pts` from the middle of `on`, a point each 14 ms; `wait` ms at rest before it lifts, `first` before it sets out.
        P.draw = (on, pts, { wait = 0, first = 0 } = {}) => P.ev(async ([on, pts, wait, first]) => {
            const e = document.querySelector(on), r = e.getBoundingClientRect(), id = 7, nap = ms => new Promise(r => setTimeout(r, ms)), say = (type, [x, y]) => e.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: r.x + r.width / 2 + x, clientY: r.y + r.height / 2 + y }));
            say('pointerdown', pts[0]); if (first) await nap(first); for (const p of pts.slice(1)) { await nap(14); say('pointermove', p); } if (wait) await nap(wait); say('pointerup', pts.at(-1)); }, [on, pts, wait, first]);
        return P;
    };
    const line = (x, y) => Array.from({ length: 9 }, (_, i) => [x * i / 8, y * i / 8]), round = Array.from({ length: 22 }, (_, i) => [50 * Math.cos(i / 21 * 6.3) - 50, 50 * Math.sin(i / 21 * 6.3)]);
    const listen = S => S.ev(() => { window.asked = []; const b = __EL.lab.couch.seats[0].brain, f = b._ask; b._ask = function (m, q) { asked.push([m, !!q.sub]); return f.call(this, m, q); }; });

    if (want('match')) {
        const S = await screen(false); check(S.ok && S.urls.every(u => /\/pad\.html\?c=[A-Z2-9]{5}/.test(u)) && S.urls[0] !== S.urls[1], `each free half has a code of its own (${S.urls.map(u => u.split('c=')[1].slice(0, 5)).join(' ')})`); await S.shot('codes');
        const A = await phone(S.urls[0]), B = await phone(S.urls[1], false, { width: 390, height: 780 }); check(await A.on('join') && await B.on('join'), 'two phones open them, and are in, with nothing to press'); await A.shot('pick');
        check(await A.until(() => PAD_APP.peer.straight, null, 15000) && await B.until(() => PAD_APP.peer.straight, null, 15000), 'and talk straight to the screen, not by the server'); await A.until(() => PAD_APP.peer.rtt, null, 8000); const ms = await A.ev(() => PAD_APP.peer.rtt);
        await A.press('Fire'); await A.press('Next'); check(await S.until(() => !__EL.lab.couch.seats[0].els.includes('fire') && __EL.lab.couch.seats[0].name !== 'Garrick'), `what you wield and who you are, on the phone (there and back in ${ms?.toFixed(1)} ms here)`); await A.press('Fire'); await A.press('Ready?'); await B.press('Ready?');
        check(await S.view('fight') && await A.until(() => document.getElementById('pad').dataset.view === 'play' && document.querySelectorAll('.p-list div').length === 5), 'both ready: the phones turn into a stick, a place to draw, and three buttons'); await A.shot('play'); await B.shot('play-up');
        await listen(S); for (const p of [line(0, -90), line(90, 0), line(0, 90), [[0, 0], [0, 1]], round]) { await A.draw('.p-strokes', p); await A.page.waitForTimeout(250); } await A.draw('.p-strokes', line(0, -80), { first: 450 }); await S.until(() => asked.length > 5, null, 8000);
        const asked = await S.ev(() => asked); check(asked.map(q => q[0]).join() === 'up,side,down,tap,circle,up' && asked[5][1] && !asked[0][1], `the strokes of the game, read as the game reads them, and one held first is the other element (${js(asked)})`);
        const x0 = await S.ev(() => __EL.lab.couch.seats[0].f.body.position.x); const go = A.draw('.p-stick', line(-70, 0), { wait: 1500 }); const full = await S.until(() => __EL.lab.couch.seats[0].hand.stick.x < -0.95); await go; const x1 = await S.ev(() => __EL.lab.couch.seats[0].f.body.position.x);
        check(full && await S.until(() => __EL.lab.couch.seats[0].hand.stick.x === 0) && x1 < x0 - 0.2, `the stick runs, and a thumb lifted stops (${(x1 - x0).toFixed(1)} m)`);
        await S.ev(() => { __EL.lab.couch.seats[0].f.will = 1; }); check(await A.until(() => document.querySelector('.p-great').classList.contains('lit')), 'the great move lights up when it is ready'); const G = A.draw('.p-great', line(0, -60), { wait: 1500 }); const great = await S.until(() => !!__EL.lab.moves.great.of(__EL.lab.couch.seats[0].f), null, 6000), led = await S.until(() => __EL.lab.couch.seats[0].hand.lead.y > 0.5, null, 6000); await G; check(great && led, 'and goes on a finger that stays, and leads');
        await A.ev(() => [...document.querySelectorAll('.p-top button')].at(-1).click()); check(await A.on('menu') && await B.on('menu') && await S.ev(() => __EL.isPaused()), 'Menu stops it for both, on both phones'); await A.press('Go on');
        check(await S.view('fight') || await S.view('after'), 'and on'); await S.down(0); check(await A.on('boost') && await B.on('boost') && await A.ev(() => document.querySelectorAll('.p-cards button').length === 3) && /takes a boost/.test(await B.says()), 'the one who went down has three boosts on their phone; the other one waits'); await A.shot('boost'); await A.ev(() => document.querySelector('.p-cards button').click()); check(await S.view('fight') && await S.ev(() => __EL.lab.couch.seats[0].has.length === 1), 'one touch, and the next round');
        await S.down(0); await A.on('boost'); await A.ev(() => document.querySelector('.p-cards button').click()); await S.view('fight'); await S.down(0); check(await A.on('over') && await B.on('over') && /You win/.test(await B.says()) && /So close/.test(await A.says()), 'the end, told to each'); await A.shot('over');
        await A.press('Next'); const rule = await S.until(() => __EL.lab.couch.rule !== 'open'); await A.press('Rematch'); await B.press('Rematch'); check(rule && await S.view('fight'), 'the loser turns the next one into something else, and both play again');
        // The straight line goes deaf, without a word that it has: as when a phone changes from one network to another.
        const deaf = P => { for (const c of [P.sure, P.fast]) if (c) c.onmessage = () => {}; }; await S.ev(`(${deaf})(__EL.lab.couch.phones.lines[0].peer)`); await A.ev(`(${deaf})(PAD_APP.peer)`);
        const over = await A.until(() => !PAD_APP.peer.straight && PAD_APP.peer.up, null, 9000) && await S.until(() => { const P = __EL.lab.couch.phones.lines[0].peer; return !P.straight && P.up; }, null, 9000), back = await A.until(() => PAD_APP.peer.straight, null, 25000); check(over && back, 'a straight line that goes dead: by the server at once, and straight again soon after'); await S.ev(() => __EL.lab.couch.leave()); check(await A.until(() => /Good fight/.test(document.querySelector('.p-page').innerText)), 'the screen leaves: the phones say so');
    }

    if (want('line')) {
        const S = await screen(true), A = await phone(S.urls[0], true), T = await phone(S.urls[1].split('?')[0] + `?server=${encodeURIComponent(SERVER)}`, true); check(await T.until(() => !!document.querySelector('.p-code')), 'without a code it asks for it'); await T.page.fill('.p-code', S.urls[1].split('c=')[1].slice(0, 5).toLowerCase()); await T.press('Join');
        check(await A.on('join') && await T.on('join') && await A.until(() => PAD_APP.peer.up && !PAD_APP.peer.straight && PAD_APP.peer.rtt), 'typed in, in small letters; and with no straight line it goes by the server');
        const X = await phone(S.urls[0], true); check(await X.until(() => /Someone else has that place/.test(document.querySelector('.p-page').innerText)), 'a third phone is told that the place is taken'); await X.page.close(); check(await A.on('join') && await S.ev(() => __EL.lab.couch.seats[0].hand.here), 'and nobody is thrown out by it');
        await A.press('Ready?'); await T.press('Ready?'); await S.view('fight'); await listen(S); await A.draw('.p-strokes', line(0, -90)); const go = A.draw('.p-stick', line(70, 0), { wait: 1200 }), ran = await S.until(() => __EL.lab.couch.seats[0].hand.stick.x > 0.95, null, 5000); await go; check(ran && await S.until(() => asked[0]?.[0] === 'up' && __EL.lab.couch.seats[0].hand.stick.x === 0, null, 5000), 'strokes and the stick come through');
        await A.page.reload({ waitUntil: 'domcontentloaded' }); check(await A.until(() => window.PAD_APP?.v && PAD_APP.peer.up, null, 20000) && await S.ev(() => __EL.lab.couch.seats[0].hand.id === 'phone0'), 'a phone reloaded in the middle has its place back'); if (await S.ev(() => __EL.lab.couch.paused)) { await A.on('menu'); await A.press('Go on'); } await S.view('fight');
        const old = await S.ev(() => { const P = __EL.lab.couch.phones; P.lines[0].since -= 1e5; return P.lines[0].code; }); check(await A.until(c => PAD_APP.code !== c && PAD_APP.peer.up && PAD_APP.v, old, 15000), 'a room that gets old: on in a new one'); await A.page.waitForTimeout(700); check(await S.ev(() => !__EL.lab.couch.paused) && await A.ev(() => document.getElementById('pad').dataset.view === 'play' && JSON.parse(sessionStorage.getItem('elemental.pad')).code === PAD_APP.code), 'without the fight stopping for it, and it would find the new one again'); const go2 = A.draw('.p-stick', line(0, -70), { wait: 1500 }), still = await S.until(() => __EL.lab.couch.seats[0].hand.stick.y > 0.95, null, 6000); await go2; check(still && await S.ev(() => __EL.lab.couch.seats[0].hand.id === 'phone0'), 'with the same fighter, and nothing to do for it');
        if (await S.ev(() => __EL.lab.couch.paused)) { await A.on('menu'); await A.press('Go on'); } await T.page.close(); check(await S.until(() => __EL.lab.couch.paused && /Phone lost/.test(document.querySelector('.c2-pause')?.innerText), null, 20000), 'a phone that goes stops the fight, and the screen says why'); await S.shot('lost');
    }

    check(!errors.length, `nothing in the console${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`); console.log(bad ? 'PAD FAIL' : 'PAD PASS'); await done(bad ? 1 : 0);
})().catch(e => { console.error('  FAIL ' + (e.stack || e.message).slice(0, 800)); process.exit(1); });
