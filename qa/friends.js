// ============================================================
// FRIENDS — a tournament for two browsers through a real server (server/node.mjs, started here), D-056
//
//   a room, its link, and both in it; a name is only text; whoever made it chooses the cup and begins
//   a page loaded anew is back in its seat
//   each their own duel, and the final together: the same four, in the same places, on both screens
//   what one casts hurts the other, and what the computer's fighters do is the same on both
//   whoever is down watches; whoever runs the computer's fighters goes away, and the other carries them on
//   everybody agrees who won; how much is said stays under the server's limit
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/friends.js        (SHOTS=1: pictures in qa/shots)
// ============================================================
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), PORT = 8460 + process.pid % 300, SERVER = `http://127.0.0.1:${PORT}`;

(async () => {
    const server = spawn(process.execPath, [path.join(__dirname, '../server/node.mjs')], { env: { ...process.env, PORT, ORIGINS: new URL(BASE).origin }, stdio: ['ignore', 'pipe', 'inherit'] });
    process.on('exit', () => server.kill()); await new Promise(r => server.stdout.once('data', r));
    let bad = 0; const errors = [], js = JSON.stringify, check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const person = async (name, query) => {
        const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), page = await (await browser.newContext({ viewport: { width: 640, height: 330 }, hasTouch: true, isMobile: true })).newPage();
        page.on('pageerror', e => { console.log(`  FAIL ${name}'s game threw: ${(e.stack || e.message).slice(0, 500)}`); setTimeout(() => process.exit(1), 200); });
        page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
        await page.addInitScript(() => { window.__said = []; const send = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { window.__said.push([performance.now(), d.length]); return send.call(this, d); }; });
        await page.goto(`${BASE}?mute&scene=training&server=${encodeURIComponent(SERVER)}${query}`, { waitUntil: 'domcontentloaded' });
        const P = { name, page, browser, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 60000) => page.waitForFunction(f, a, { timeout: t, polling: 50 }).then(() => true, () => false), press: t => page.click(`.tr-cup.on button:has-text("${t}")`, { timeout: 20000 }),
            shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/friends-${n}.png` }); } },
            go: () => P.until(() => __EL.lab.cup.fighting && !__EL.lab.cup.waiting), beat: () => P.ev(() => { const L = __EL.lab; for (const f of L.fighters) if (!f.hero && !f.net && f.alive) f.hurt(9999, 'fire', L.hero); }) };
        return P;
    };
    const a = await person('A', '&cup'); await a.until(() => !!document.querySelector('.tr-cup.on'), null, 90000);
    await a.press('With friends'); await a.page.waitForSelector('.tr-name', { timeout: 20000 }); await a.page.fill('.tr-name', '<b>Ann</b>'); await a.press('Make a room'); await a.until(() => __EL.lab.cup.S?.phase === 'lobby');
    const code = await a.ev(() => document.querySelector('.tr-cup .big').textContent), b = await person('B', `&cup=${code}`);
    const met = await b.until(() => window.__EL?.lab?.cup?.S?.phase === 'lobby', null, 90000) && await a.until(() => __EL.lab.cup.S.seats.filter(Boolean).length === 2);
    const lob = await b.ev(() => ({ names: [...document.querySelectorAll('.tr-place b')].map(q => q.textContent).slice(0, 3), begin: [...document.querySelectorAll('.tr-cup button')].some(q => q.textContent === 'Begin') })); await a.shot('lobby');
    check(met && /^[A-Z2-9]{5}$/.test(code) && !lob.names[0].includes('<') && lob.names[0].includes('Ann') && !lob.begin, `a room (${code}), its link, and both in it; whoever made it begins (${js(lob)})`);
    await a.press('Open Cup'); await a.press('Begin'); const both = async f => (await Promise.all([a, b].map(f))).every(Boolean);
    for (let n = 0; n < 2; n++) {
        await both(p => p.until(n => __EL.lab.cup.board.view === 'board' && __EL.lab.cup.S.stage === n, n + 1)); if (!n) await a.shot('board');
        if (n) { const seat = await b.ev(() => __EL.lab.cup.you); await b.page.reload({ waitUntil: 'domcontentloaded' }); const back = await b.until(() => window.__EL?.lab?.cup?.S?.phase === 'board' && __EL.lab.cup.board.view === 'board', null, 90000), s = await b.ev(() => { const c = __EL.lab.cup; return [c.you, c.S.seats[c.you].wins]; }); check(back && s[0] === seat && s[1] === 1, `a page loaded anew is back in its seat, with its win (${js(s)})`); }
        await a.press('Fight '); await b.press('Fight '); const on = await both(p => p.go()), foes = await Promise.all([a, b].map(p => p.ev(() => __EL.lab.fighters[1].net || false)));
        if (!n) check(on && !foes[0] && !foes[1], 'each has their own duel, at the same time, kept apart'); await a.beat(); await b.beat();
    }
    // Stage 3 is the computer's own: decided at once, or watched.
    check(await both(p => p.until(() => __EL.lab.cup.S.stage === 4 || __EL.lab.cup.board.view === 'board', null, 30000)), 'both have won two');
    for (const p of [a, b]) if (await p.ev(() => __EL.lab.cup.S.stage === 3)) await p.press('Watch').catch(() => {});
    await both(p => p.until(() => __EL.lab.cup.S.stage === 4 && __EL.lab.cup.board.view === 'board')); await a.press('Enter the final'); await b.press('Enter the final'); const on = await both(p => p.go());
    const where = p => p.ev(() => Object.fromEntries(__EL.lab.fighters.map(f => [f.seat, [+f.body.position.x.toFixed(1), +f.body.position.z.toFixed(1), f.name]]))), near = (p, q) => Object.keys(p).length === 4 && Object.keys(p).every(k => q[k] && Math.hypot(p[k][0] - q[k][0], p[k][1] - q[k][1]) < 2);
    let WA, WB, same = false; for (let i = 0; i < 20 && !same; i++) { [WA, WB] = await Promise.all([where(a), where(b)]); same = near(WA, WB); await a.page.waitForTimeout(200); }
    const who = await Promise.all([a, b].map(p => p.ev(() => ({ you: __EL.lab.cup.you, owner: __EL.lab.cup.bout.owner, net: __EL.lab.fighters.filter(f => f.net).length })))); await a.shot('final-a'); await b.shot('final-b');
    check(on && same && who[0].net + who[1].net === 4, `the final: the same four in the same places on both screens, you and a friend among them (${js(who)} ${js(WA)})`);
    // The computer's two stand still for what follows, whoever runs them, back in their places: out of the way of what the two of you throw.
    const [own, other] = who[0].owner === who[0].you ? [a, b] : [b, a], seats = { own: own === a ? who[0].you : who[1].you, other: own === a ? who[1].you : who[0].you };
    await own.ev(() => { const L = __EL.lab, S = L.cup.bout.seats; for (const f of L.fighters) if (!f.hero && !f.net) { const q = S.indexOf(f.seat) / S.length * 6.283; f.was = f.c.mind; f.c.mind = () => {}; f.casting = null; f.body.position.x = Math.sin(q) * 8.5; f.body.position.z = Math.cos(q) * 8.5; } });
    for (const p of [a, b]) await p.ev(() => { const L = __EL.lab, S = L.cup.bout.seats, q = S.indexOf(L.cup.you) / S.length * 6.283; L.moves.clear(); __EL.vitals.health = 100; __EL.player.body.position.x = Math.sin(q) * 4.2; __EL.player.body.position.z = Math.cos(q) * 4.2; });
    for (let i = 0; i < 40; i++) { const [p, q] = await Promise.all([where(a), where(b)]); if (Object.keys(p).every(k => q[k] && Math.hypot(p[k][0] - q[k][0], p[k][1] - q[k][1]) < 0.6)) break; await a.page.waitForTimeout(200); }
    const strike = (p, seat) => p.ev(seat => { const L = __EL.lab, t = L.fighters.find(f => f.seat === seat); L.cast(L.hero, 'fire', 'tap', 'still', t); }, seat), hp = (p, seat) => p.ev(seat => { const f = __EL.lab.fighters.find(f => f.seat === seat); return f.hero ? __EL.vitals.health : f.hp * 100; }, seat);
    const agrees = async (seat, tries = 40) => { let q; for (let i = 0; i < tries; i++) { q = await Promise.all([hp(a, seat), hp(b, seat)]); if (q[0] < 99 && Math.abs(q[0] - q[1]) < 3) return q; await a.page.waitForTimeout(200); } return [...q, 'never']; };
    // One throw may be lost: whoever was just hit can't throw for a moment, and a stone may lie between. Never four.
    const lands = async (p, seat) => { let r; for (let i = 0; i < 4; i++) { await strike(p, seat); r = await agrees(seat, 15); if (r.length === 2) break; } return r; };
    let r = await lands(own, seats.other); check(r.length === 2, `a fireball from one phone hurts the other, and both agree (${js(r)})`);
    const bot = await own.ev(() => __EL.lab.fighters.find(f => !f.hero && !f.net).seat);
    r = await lands(other, bot); check(r.length === 2, `and hurts the computer's fighter, whoever runs it, the same on both (${js(r)})`);
    // Set going again: twelve seconds of a real fight, and how much is said.
    await own.ev(() => { for (const f of __EL.lab.fighters) if (f.was) f.c.mind = f.was; __said.length = 0; }); await other.ev(() => { __said.length = 0; }); await a.page.waitForTimeout(12000);
    const talk = await Promise.all([a, b].map(p => p.ev(() => { let most = 0; for (let i = 0; i < __said.length; i++) { let n = 0; for (let j = i; j < __said.length && __said[j][0] - __said[i][0] < 1000; j++) n++; most = Math.max(most, n); } return { most, big: Math.max(0, ...__said.map(q => q[1])), n: __said.length }; })));
    check(talk.every(t => t.most <= 30 && t.big <= 1500), `four in one fight say no more than the server takes (at most ${talk.map(t => t.most).join(' and ')} a second, ${talk.map(t => t.big).join(' and ')} letters)`);
    // Whoever runs the computer's fighters goes down, then away: the other carries them on, from where they stand.
    await other.ev(() => { __EL.vitals.health = 100; __EL.vitals.invulnerable = true; }); await own.ev(() => { const L = __EL.lab; L.hero.hurt(9999, 'fire', L.fighters.find(f => !f.hero)); });
    const out = await other.until(s => __EL.lab.fighters.find(f => f.seat === s)?.beaten, seats.own, 15000), eye = await own.until(() => !!__EL.lab.eye || __EL.lab.cup.ended, null, 15000); check(out && eye, 'somebody down is down on both screens, and watches');
    const at = await where(other); await own.browser.close();
    const mine = await other.until(() => { const c = __EL.lab.cup; return c.bout.owner === c.you && __EL.lab.fighters.filter(f => !f.hero && f.alive).every(f => !f.net); }, null, 40000), now = await where(other);
    check(mine && Object.keys(now).length === 4, `whoever ran the computer's fighters is gone, and the other runs them now, from where they stood (${js([at, now])})`);
    await other.ev(() => { __EL.vitals.invulnerable = false; }); await other.beat(); const over = await other.until(() => __EL.lab.cup.board.view === 'over', null, 30000), end = await other.ev(() => { const S = __EL.lab.cup.S; return { me: S.seats[S.you].place, places: S.seats.map(p => p.place).sort().join() }; }); await other.shot('over');
    check(over && end.me === 1 && end.places === '1,2,3,4,5,5,7,7', `the last one standing is the champion (${js(end)})`);
    const real = errors.filter(e => !/favicon|404|WebSocket/.test(e)); check(!real.length, `no errors (${real.slice(0, 2).join(' | ').slice(0, 300)})`);
    console.log(bad ? `FRIENDS FAIL (${bad})` : 'FRIENDS OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.stack.slice(0, 600)); process.exit(1); });
