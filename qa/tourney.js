// ============================================================
// TOURNEY — the tournament, alone against the computer (D-056)
//
//   solo     from the title to champion: every screen says who and what it should; win, lose, the last chance, the final; paused
//            between fights; again; and leaving puts the arena back
//   out      lose twice and you are out, and may watch: a final really fought by the computer's four, with nothing done here
//   final    four at once: each for themselves, a prize for whoever brings one down, the ring that closes, and what it does outside it
//   length   duels and finals fought by the computer: how long they last, and that nobody's place in the ring wins it
//   purse    what it is worth: coins for what you did, a cup's medal, somebody beaten for the first time; tried on, bought, worn, kept (D-057)
//   cups     each cup's one rule holds in a fight
//   record   what you have won: every tournament counted once, however many in a row, and shown on the title and the first screen (D-059)
//   climb    one life, floor after floor: your health goes with you, two on one side, left and gone on with, and how far you got is kept (D-058)
//   boosts   what a boost says is what it does (D-062)
//   cost     what four of them take of a frame, on a processor four times slower
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/tourney.js [solo out final length purse boosts cups record climb cost]   (none named: all; SHOTS=1: pictures in qa/shots)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, ''), fs = require('fs');

/** In the page, before the game: once `__fast()` is called, time is counted in frames and frames follow each other at once. */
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
    const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    let bad = 0; const errors = [], js = JSON.stringify, only = process.argv.slice(2), want = n => !only.length || only.includes(n);
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const open = async (query, viewport = { width: 844, height: 390 }) => {
        const page = await (await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
        page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 500)}`); setTimeout(() => process.exit(1), 200); });
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        await page.addInitScript(clock);
        await page.goto(`${BASE}?mute${query}`, { waitUntil: 'domcontentloaded' });
        const P = {
            page, ev: (f, a) => page.evaluate(f, a), until: (f, a, t = 60000) => page.waitForFunction(f, a, { timeout: t, polling: 60 }).then(() => true, () => false),
            press: t => page.click(`.tr-cup.on button:has-text("${t}")`, { timeout: 20000 }), text: () => page.textContent('.tr-cup'),
            shot: n => { if (process.env.SHOTS) { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/tourney-${n}.png` }); } },
            go: () => P.until(() => __EL.lab.cup.fighting && !__EL.lab.cup.waiting), shown: () => P.until(() => !!document.querySelector('.tr-cup.on') && !__EL.lab.cup.fighting),
            // (on to the board: the first boost of the three is taken on the way)
            board: async () => { const ok = await P.shown(); await P.ev(() => { if (__EL.lab.cup.board.view === 'boost') document.querySelector('.tr-three .tr-boost').click(); }); return ok; },
            beat: () => P.ev(() => { const L = __EL.lab; for (const f of L.fighters) if (!f.hero) { if (f.boost?.save) f.boost.save = 0; if (f.alive) f.hurt(9999, 'fire', L.hero); } }),
            fall: () => P.ev(() => { const L = __EL.lab; if (L.hero.boost?.save) L.hero.boost.save = 0; L.hero.hurt(9999, 'fire', L.fighters[1]); }),
            view: () => P.ev(() => { const c = __EL.lab.cup, S = c.S, m = S?.seats[S.you]; return { view: c.board.view, stage: S?.stage, wins: m?.wins, losses: m?.losses, place: m?.place, names: [...document.querySelectorAll('.tr-cup .tr-who1 b')].map(b => b.textContent), wide: document.documentElement.scrollWidth <= innerWidth }; }),
        };
        return P;
    };
    const plain = t => !/false|undefined|null|NaN|Player \d/.test(t);

    if (want('solo')) {
        const P = await open(''); await P.page.click('#title-menu button:has-text("Arena")'); await P.page.click('#title-menu button:has-text("Tournament")');
        check(await P.until(() => !!document.querySelector('.tr-cup.on')), 'the title opens the tournament'); const said = [await P.text()]; await P.shot('home');
        await P.press('Begin'); await P.board(); await P.page.waitForTimeout(800); let v = await P.view(); said.push(await P.text()); await P.shot('board');
        check(v.stage === 1 && v.names.length === 8 && new Set(v.names).size === 8 && v.names.includes('You') && v.wide, `eight enter, four duels, each with a name (${v.names.join(', ')})`);
        check(await P.ev(() => __EL.isPaused()), 'nothing goes on behind the board');
        await P.press('Fight '); const on = await P.go(), at = await P.ev(() => { const L = __EL.lab; return { n: L.fighters.length, apart: Math.hypot(L.fighters[1].body.position.x - __EL.player.position.x, L.fighters[1].body.position.z - __EL.player.position.z), lock: L.target === L.fighters[1], side: document.querySelector('.tr-you')?.textContent }; });
        check(on && at.n === 2 && at.apart > 7 && at.lock, `a duel is two, across from each other, locked on (${js(at)})`); await P.shot('duel');
        await P.beat(); await P.page.waitForTimeout(500); const corner = await P.ev(() => document.querySelector('.tr-hud, .tr-sides, .tr-root')?.textContent || ''); await P.shot('won');
        await P.shown(); await P.page.waitForTimeout(300); said.push(corner, await P.text()); await P.shot('boost');
        const three = await P.ev(() => ({ view: __EL.lab.cup.board.view, keys: [...document.querySelectorAll('.tr-three .tr-boost')].map(b => b.dataset.boost), theirs: __EL.lab.cup.S.seats.map((p, i) => (__EL.lab.cup.has[i] || []).length) }));
        await P.board(); v = await P.view(); said.push(await P.text()); await P.shot('board2'); const took = await P.ev(() => ({ mine: __EL.lab.cup.has[__EL.lab.cup.S.you], signs: document.querySelector('.tr-who1.you .has')?.children.length }));
        check(three.view === 'boost' && new Set(three.keys).size === 3 && three.theirs.filter(n => n === 1).length === 7 && took.mine[0] === three.keys[0] && took.signs === 1, `before the second fight you take one boost of three, and everybody else has one (${js([three, took])})`);
        check(v.stage === 2 && v.wins === 1 && v.losses === 0, `one won: against another who has won (${js(v)})`);
        await P.press('Fight '); await P.go(); const on2 = await P.ev(() => __EL.lab.fighters.every(f => f.boost?.keys.length === 1)); check(on2, 'and it is with both of them in the fight'); await P.fall(); await P.board(); v = await P.view(); said.push(await P.text()); await P.shot('board3');
        check(v.stage === 3 && v.wins === 1 && v.losses === 1 && !v.place, `one lost: still in it, and the next is the last chance (${js(v)})`);
        await P.press('Fight '); await P.go(); await P.beat(); await P.board(); v = await P.view(); said.push(await P.text()); await P.shot('board4');
        const four = await P.ev(() => { const c = __EL.lab.cup; return c.S.bouts[0].seats.map(i => c.S.seats[i].wins); });
        check(v.stage === 4 && v.wins === 2 && four.length === 4 && four.every(w => w === 2), `two won: the final, with the three others who won two (${js(four)})`);
        await P.press('Enter the final'); await P.go(); await P.page.waitForTimeout(600); await P.shot('final');
        // Who is who in the final: a name each, whole, on a colour of its own.
        const who = await P.ev(() => [...document.querySelectorAll('.tr-tag.who')].map(e => { const s = e.firstChild, c = getComputedStyle(s); return { name: s.textContent, on: c.backgroundColor, px: parseFloat(c.fontSize), whole: s.scrollWidth <= s.clientWidth + 1 }; }));
        check(who.length === 3 && new Set(who.map(w => w.on)).size === 3 && who.every(w => w.px >= 15 && w.whole), `three against you, each with a name on a colour of its own (${js(who)})`);
        await P.beat(); await P.page.waitForTimeout(1800); await P.shot('champion'); await P.board(); v = await P.view(); said.push(await P.text()); await P.shot('over');
        const kept = await P.ev(() => ({ ...__EL.lab.cups }));
        check(v.view === 'over' && v.place === 1 && /Open Cup is yours/.test(said.at(-1)) && kept.played === 1 && kept.won === 1 && kept.best === 1, `the last one standing is the champion, and it is kept (${js([v.place, kept])})`);
        check(said.every(plain), `every screen reads as words (${said.filter(t => !plain(t)).map(t => t.match(/.{0,30}(false|undefined|null|NaN|Player \d).{0,20}/)?.[0]).join(' | ')})`);
        // What comes next: one match, named; the first boost opened with what it was worth; and out by the way you came in.
        const end = await P.ev(() => ({ next: document.querySelector('.tr-nextup .primary')?.textContent, coins: __EL.lab.purse.coins, cost: document.querySelector('.tr-worth .tr-boost')?.dataset.boost }));
        await P.page.waitForTimeout(1200); await P.page.click('.tr-worth button.tr-boost'); const opened = await P.ev(() => ({ coins: __EL.lab.purse.coins, has: __EL.lab.purse.boosts.size }));
        check(end.next === 'Play the Single Cup' && end.cost === 'heavy' && end.coins - opened.coins === 80 && opened.has === 1, `the end names one next match, and what it was worth opens a boost (${js([end, opened])})`);
        await P.press('Same again'); await P.until(() => __EL.lab.cup.S?.stage === 1); v = await P.view(); check(v.stage === 1 && v.wins === 0, 'again: a new draw, from nothing');
        await P.press('Leave'); await P.page.waitForTimeout(300); await P.press('Tap again to leave'); await P.page.waitForTimeout(300); const home = await P.ev(() => ({ view: __EL.lab.cup.board.view, on: __EL.lab.cup.on, cups: document.querySelectorAll('.tr-cup .tr-cupof').length }));
        check(home.view === 'home' && home.cups === 6, `leaving goes to the tournament's first screen (${js(home)})`);
        await P.press('Back'); check(await P.until(() => !!document.querySelector('#title-menu button') && !window.__EL?.lab, null, 30000), 'and Back from there to the title it was opened from');
        await P.page.close();
        const A = await open('&scene=training'); await A.until(() => window.__EL?.ready, null, 90000); await A.ev(() => __EL.lab.tourney()); await A.press('Begin'); await A.board(); await A.press('Leave'); await A.press('Tap again to leave'); await A.press('Back'); await A.page.waitForTimeout(300);
        const back = await A.ev(() => { const L = __EL.lab; return { on: L.cup.on, out: !!L.hero.out, eye: L.eye, n: L.fighters.length, paused: __EL.isPaused() }; });
        check(!back.on && !back.out && !back.eye && back.n >= 2 && !back.paused, `opened from the arena, it leaves you in the arena (${js(back)})`); await A.page.close();
        const Q = await open('&scene=training&cup', { width: 390, height: 844 }); await Q.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await Q.shot('tall-home'); await Q.press('Begin'); await Q.board(); await Q.page.waitForTimeout(800); await Q.shot('tall-board');
        const fits = await Q.ev(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.tr-cup.on button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent) }));
        check(fits.wide && !fits.small.length, `held upright it fits too, and every button is as big as a thumb (${js(fits)})`); await Q.page.close();
    }

    if (want('out')) {
        const P = await open('&scene=training&cup'); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await P.press('Begin'); await P.board();
        for (let i = 0; i < 2; i++) { await P.press('Fight '); await P.go(); await P.fall(); await P.board(); }
        let v = await P.view(); const took = await P.ev(() => [__EL.lab.purse.coins, document.querySelector('.tr-cup').textContent, document.querySelector('.tr-nextup .primary')?.textContent, __EL.lab.purse.even]); check(v.view === 'over' && v.losses === 2 && v.place > 4 && took[0] >= 10 && took[1].includes(`+${took[0]}`) && took[2] === `Take on ${took[3]}`, `two lost: out, told which place, not with empty hands, and whoever did it is next (${js([v.place, took])})`); await P.page.waitForTimeout(1500); await P.shot('out');
        for (let i = 0; i < 3 && (v = await P.view()).stage < 4; i++) { await P.press('Watch').catch(() => {}); await P.board(); }
        await P.press('Watch the final'); await P.go();
        const seen = await P.ev(() => { const L = __EL.lab; return { n: L.fighters.filter(f => !f.hero && f.alive).length, out: L.hero.out, eye: !!L.eye }; }); await P.shot('watch');
        check(seen.n === 4 && seen.out && seen.eye, `the final is fought without you, and the camera goes with them (${js(seen)})`);
        const how = await P.ev(async () => { const L = __EL.lab, c = L.cup, tick = () => new Promise(r => setTimeout(r, 16)); __fast(); let n = 0, moved = 0, was = { ...L.eye }; while (!c.ended && n++ < 60 * 200) { await tick(); if (L.eye) { moved = Math.max(moved, Math.hypot(L.eye.x - was.x, L.eye.z - was.z)); } } const t = c.t, h = __EL.vitals.health; for (let i = 0; i < 60 * 12 && c.board.view !== 'over'; i++) await tick(); return { t: +t.toFixed(1), h, moved: +moved.toFixed(1), view: c.board.view, places: c.S.seats.map(p => p.place).sort().join() }; });
        check(how.view === 'over' && how.places === '1,2,3,4,5,5,7,7' && how.h === 100 && how.moved > 2, `it is fought to the end by itself, and everybody has a place (${js(how)})`);
        await P.page.close();
    }

    // Bouts of the computer's own, or with you in it, set up by hand: `who` are places in CAST; `me`: you have the first.
    const bouts = async () => {
        const P = await open('&scene=training'); await P.until(() => window.__EL?.lab && __EL.ready, null, 90000);
        await P.ev(async () => {
            const L = __EL.lab; L.tourney(); const c = L.cup, all = ['fire', 'earth', 'water', 'air']; window.tick = () => new Promise(r => setTimeout(r, 16)); __fast();
            window.bout = (who, me = false, skill = 'normal') => {
                const n = who.length, you = me ? 0 : n, seats = who.map(w => ({ bot: true, auto: true, who: w, here: true, wins: 2, losses: 1, place: 0 })), self = { bot: false, auto: false, here: true, wins: 2, losses: 1, place: me ? 0 : 7, els: all, look: null, name: 'You' }; if (me) seats[0] = self; else seats.push(self);
                const b = { id: Math.random() * 1e9 | 0, seats: who.map((_, i) => i), out: [], by: [], over: false, won: -1, owner: you, watch: me ? [] : [you], live: true }, S = { k: 'cup', age: 0, phase: 'fight', stage: n > 2 ? 4 : 1, skill, host: 0, bouts: [b], done: [], seats, you };
                c._reset(); clearTimeout(c.T); b.outs = []; c.local = { message() {} };
                c.send = m => { if (m.k !== 'down' || b.out.includes(m.seat)) return; b.out.push(m.seat); b.by.push(m.by); b.outs.push([+c.t.toFixed(1), m.seat, m.by]); if (b.out.length >= n - 1) { b.over = true; b.won = b.seats.find(i => !b.out.includes(i)); } c._hear({ ...S, bouts: [{ ...b, out: [...b.out], by: [...b.by] }] }); clearTimeout(c.T); };
                c._hear(S); return b;
            };
            window.begin = async () => { while (c.waiting) await tick(); };
            window.at = i => L.fighters.find(f => f.seat === i);
        });
        return P;
    };

    if (want('final')) {
        const P = await bouts();
        const r = await P.ev(async () => {
            const L = __EL.lab, c = L.cup, b = bout([0, 11, 4, 2], true), out = {}; await begin();
            const spots = L.fighters.map(f => [f.body.position.x, f.body.position.z]); out.n = L.fighters.length; out.near = Math.min(...spots.flatMap((p, i) => spots.slice(i + 1).map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))));
            out.foes = L.fighters.every(f => L.fighters.every(g => f === g || L.moves.enemy(f, g)));
            __EL.vitals.health = 40; at(1).hurt(9999, 'fire', L.hero); for (let i = 0; i < 20; i++) await tick(); out.prize = __EL.vitals.health; out.left = document.body.textContent.includes('3 left');
            at(2).c.hp = at(2).c.maxHp * 0.3; const was = at(2).hp; at(3).hurt(9999, 'fire', at(2)); for (let i = 0; i < 20; i++) await tick(); out.theirs = +(at(2).hp - was).toFixed(2); out.on = c.fighting && !c.ended;
            return out;
        });
        check(r.n === 4 && r.near > 9 && r.foes, `four, well apart, each against all the others (${r.near.toFixed(1)} m between the nearest)`);
        check(r.prize >= 60 && r.prize <= 70 && r.left && r.theirs > 0.15 && r.on, `whoever brings one down takes back a quarter, you and they alike, and it goes on (40 to ${r.prize.toFixed(0)} · ${r.theirs})`);
        const w = await P.ev(async () => {
            const L = __EL.lab, c = L.cup, C = await import('./src/data/cup.js'), out = {}; bout([0, 11, 4, 2], true); await begin();
            const stay = (x, z) => { __EL.player.body.position.x = x; __EL.player.body.position.z = z; __EL.player.body.velocity.set(0, 0, 0); }, quiet = () => { for (const f of L.fighters) if (!f.hero) { f.casting = null; f.c.mind = () => {}; f.c.hp = f.c.maxHp; } L.moves.clear(); };
            for (const [k, x] of [['in', 0], ['out', 18]]) { c.t = C.RING.from[1] + 25; quiet(); __EL.vitals.health = 100; stay(x, 0); for (let i = 0; i < 180; i++) { stay(x, 0); __EL.vitals.health = Math.max(__EL.vitals.health, k === 'in' ? 0 : 0); await tick(); } out[k] = +(100 - __EL.vitals.health).toFixed(1); out.r = +c.wall.r.toFixed(1); }
            out.shown = c.wall.mesh.visible; out.none = C.ringAt(C.RING.from[1] - 1, true) === Infinity && C.ringAt(C.RING.from[1] + C.RING.secs + C.RING.last + C.RING.end + 1, true) === 0; return out;
        });
        check(w.in < 1 && w.out > 5 && w.shown && w.none, `the ring closes; inside it nothing happens to you, outside it you burn (${js(w)})`);
        const e = await P.ev(async () => { const L = __EL.lab, c = L.cup; bout([11, 11, 11, 11]); await begin(); c.t = 200; let n = 0; while (!c.ended && n++ < 60 * 60) await tick(); return { ended: c.ended, secs: Math.round(n / 60) }; });
        check(e.ended, `and none can go on for ever: with the ring gone to nothing it is over in ${e.secs} s`);
        await P.page.close();
    }

    if (want('length')) {
        const P = await bouts(), run = (who, n) => P.ev(async ([who, n]) => { const c = __EL.lab.cup, out = []; for (let k = 0; k < n; k++) { const b = bout(who[k % who.length]); await begin(); let i = 0; while (!c.ended && i++ < 60 * 200) await tick(); out.push([+c.t.toFixed(1), b.won]); } return out; }, [who, n]);
        const mid = r => r.map(q => q[0]).sort((a, b) => a - b)[r.length >> 1], D = await run([[4, 6], [9, 7], [5, 10], [8, 12], [11, 13]], 5), F = await run([[4, 9, 11, 6], [5, 10, 7, 12], [8, 13, 1, 3]], 3);
        check(mid(D) >= 20 && mid(D) <= 75, `a duel takes about ${mid(D)} s (${js(D.map(q => q[0]))})`);
        check(mid(F) >= 40 && mid(F) <= 100 && F.every(q => q[0] < 115), `the final about ${mid(F)} s (${js(F.map(q => q[0]))})`);
        await P.page.close();
    }

    if (want('purse')) {
        const P = await open('&scene=training&cup'); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await P.shot('cups');
        const home = await P.ev(() => ({ cups: [...document.querySelectorAll('.tr-cupof')].map(b => b.textContent), coins: document.querySelector('.tr-coins').textContent, high: document.querySelector('.tr-cup .panel').scrollHeight }));
        await P.press('Masters'); const shut = await P.ev(() => [...document.querySelectorAll('.tr-cup .tr-foot button')].at(-1).disabled); await P.press('Glass Cup');
        check(home.cups.length === 6 && home.coins === '0' && shut, `six cups, no coins yet, and the last cup shut until three are won (${js(home)})`);
        await P.press('Begin'); await P.board(); const foe = await P.ev(() => { const c = __EL.lab.cup, S = c.S, b = S.bouts.find(b => b.seats.includes(S.you)); return c.entrant(b.seats.find(i => i !== S.you)).name; });
        await P.press('Fight '); await P.go(); await P.ev(() => __EL.lab.onTurn(__EL.lab.hero, {})); await P.beat(); await P.board();
        const one = await P.ev(() => ({ coins: __EL.lab.purse.coins, gains: __EL.lab.cup.gains.map(g => `${g.what} ${g.coins}`), foes: __EL.lab.purse.foes, kept: JSON.parse(localStorage.getItem('elemental.training')).purse.coins }));
        check(one.gains.includes('Duels won 20') && one.gains.includes(`First win over ${foe} 25`) && one.gains.includes('Sent one back 10') && one.gains.some(g => /scratch/.test(g)) && one.coins === one.kept && one.foes[foe][0] === 1, `a duel won pays at once, for what you did in it, and is kept (${js(one)})`);
        await P.press('Fight '); await P.go(); await P.beat(); await P.board(); while ((await P.view()).stage < 4) { await P.press('Watch').catch(() => {}); await P.board(); await P.page.waitForTimeout(200); }
        await P.press('Enter the final'); await P.go(); await P.beat(); await P.board(); await P.page.waitForTimeout(700); await P.shot('worth');
        const over = await P.ev(() => ({ text: document.querySelector('.tr-cup').textContent, sum: __EL.lab.cup.gains.reduce((s, g) => s + g.coins, 0), coins: __EL.lab.purse.coins, shelf: __EL.lab.purse.shelf.glass }));
        check(over.shelf === 2 && over.coins === over.sum && over.sum >= 200 && over.sum <= 450 && plain(over.text) && /Glass Cup is yours, in silver/.test(over.text) && over.text.includes(String(over.sum)), `the cup is yours, in silver, and every coin is accounted for (${over.sum}: ${over.text.slice(over.text.indexOf('Coins'), over.text.indexOf('Coins') + 260)})`);
        // Tried on, bought, worn.
        await P.press('Done'); await P.page.click('.tr-cup .tr-coins'); await P.shot('boosts'); const deck = await P.ev(() => ({ n: document.querySelectorAll('.tr-deck .tr-boost').length, can: document.querySelectorAll('.tr-deck .can').length, coins: __EL.lab.purse.coins })); check(deck.n === 19 && deck.can > 0, `every boost, and which can be opened (${js(deck)})`);
        await P.press('Spend on my look'); await P.until(() => !!document.querySelector('.tr-look.on')); const tap = s => P.page.tap(`.tr-look.on ${s}`, { timeout: 20000 });
        await tap('[data-wear="head.9"]'); await P.page.waitForTimeout(500); const dear = await P.ev(() => ({ till: document.querySelector('.tr-till').textContent, off: document.querySelector('.tr-till .primary').disabled, worn: __EL.lab.look })); await P.shot('try');
        await tap('[data-wear="head.10"]'); const crown = await P.ev(() => document.querySelector('.tr-till').textContent); await tap('.tr-till button'); await tap('[data-wear="head.6"]'); await tap('.tr-till .primary');
        const got = await P.ev(() => ({ coins: __EL.lab.purse.coins, head: __EL.lab.look?.[4], till: !!document.querySelector('.tr-till'), kept: JSON.parse(localStorage.getItem('elemental.training')).purse.had })); await P.shot('bought');
        check(dear.off && !dear.worn && /450/.test(dear.till) && /Masters/.test(crown) && got.coins === over.coins - 120 && got.head === 6 && !got.till && got.kept.includes('head.6'), `what isn't yours is tried on, not worn; bought, it is (${js([dear, got])})`);
        await tap('.tr-back'); await P.page.click('.tr-cup .tr-foot .tr-quiet'); await P.page.click('.tr-cup .tr-mark'); await P.press('Rivals'); await P.page.waitForTimeout(1500); await P.shot('foes'); const foes = await P.ev(() => ({ n: document.querySelectorAll('.tr-foes .tr-who1').length, met: document.querySelectorAll('.tr-foes .tr-who1:not(.unmet)').length }));
        check(foes.n === 14 && foes.met >= 2, `fourteen rivals, and who you have beaten (${js(foes)})`); await P.page.close();
        const Q = await open('&scene=training&cup', { width: 390, height: 844 }); await Q.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await Q.shot('tall-cups'); await Q.page.tap('.tr-cup .tr-coins'); await Q.page.waitForTimeout(300); await Q.shot('tall-boosts'); await Q.press('Spend on my look'); await Q.page.waitForTimeout(700); await Q.page.tap('[data-wear="face.6"]'); await Q.page.waitForTimeout(400); await Q.shot('tall-try'); await Q.page.tap('.tr-look .tr-back'); check(await Q.ev(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.tr-cup.on button')].every(b => !b.offsetParent || b.getBoundingClientRect().height >= 43.5)), 'held upright it fits'); await Q.page.close();
    }

    if (want('boosts')) {
        // Each fighter's own, put on by hand and measured (data/boosts.js): what it says is what it does.
        const P = await bouts(); const out = await P.ev(async () => {
            const L = __EL.lab, B = await import('./src/training/Boosts.js'), out = {}; bout([0, 11]); await begin(); const [a, b] = L.fighters.filter(f => !f.hero), M = L.moves; for (const f of [a, b]) { f.c.mind = () => {}; f.dmgK = 1; f.c.maxHp = f.c.hp = 1e5; } a.body.position.set(b.body.position.x + 2, b.body.position.y, b.body.position.z);
            const wear = (f, ...k) => { f.boost = B.gather(k); }, blow = () => { const h = b.c.hp; M.hit(a, b, 10, 'earth', { near: true }); return h - b.c.hp; };
            wear(a); wear(b); const plain = blow(); wear(b, 'skin'); out.skin = blow() / plain; wear(b, 'thorns'); const h = a.c.hp; blow(); out.thorns = (h - a.c.hp) / plain;
            wear(b); wear(a, 'thief'); a.c.hp -= 5000; const t = a.c.hp; blow(); out.thief = (a.c.hp - t) / plain; wear(a, 'stand'); a.c.hp = a.c.maxHp * 0.2; out.stand = blow() / plain; a.c.hp = a.c.maxHp; return out;
        });
        check(out.skin > 0.75 && out.skin < 0.9 && out.stand > 1.3 && out.thief > 0.05 && out.thorns > 0.2, `worn, they do what they say (${js(out)})`); await P.page.close();
    }

    if (want('cups')) {
        const P = await bouts(), rule = r => P.ev(async r => {
            const L = __EL.lab, c = L.cup, hear = c._hear; bout([0, 11, 13, 4], true); const S = { ...c.S, rule: r, bouts: [{ ...c.S.bouts[0], id: 7 }] }; c._reset(); clearTimeout(c.T); c.local = { message() {} }; c.send = () => {}; c._hear(S); await begin();
            const b = L.fighters.find(f => !f.hero), out = { mix: L.set.element, els: L.fighters.filter(f => !f.hero).map(f => c.seatOf(f.seat).els.length), will: L.fighters.map(f => +(f.will || 0).toFixed(2)), hp: b.c.maxHp, dmg: b.dmgK }; for (let i = 0; i < 90; i++) await tick(); out.r = +Math.min(99, c.wall.r).toFixed(0); return out;
        }, r);
        const U = await rule('open'), one = await rule('single'), glass = await rule('glass'), great = await rule('great'), narrow = await rule('narrow');
        check(U.r === 99 && U.will.every(w => w < 0.5) && one.els.every(n => n === 1) && ['fire', 'earth', 'water', 'air'].includes(one.mix), `Single: one element each (${js([U.els, one.els, one.mix])})`);
        check(Math.abs(glass.hp / U.hp - 0.5) < 0.02 && Math.abs(glass.dmg / U.dmg - 2) < 0.02, `Glass: twice as much, both ways (${js([U.hp, glass.hp, U.dmg, glass.dmg])})`);
        check(great.will.every(w => w >= 1) && narrow.r < 23, `Great: everybody begins with one; Narrow: the ring is closing at once (${js([great.will, narrow.r])})`); await P.page.close();
    }

    if (want('record')) {
        const P = await open('&scene=training&cup'); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); const none = await P.page.textContent('.tr-mark');
        const fight = async (go, how) => { await P.press(go); await P.go(); await how(); await P.board(); }, on = async () => { for (let i = 0; i < 5 && (await P.view()).stage < 4; i++) { await P.press('Watch').catch(() => {}); await P.board(); await P.page.waitForTimeout(150); } };
        const win = async () => { for (let i = 0; i < 2; i++) await fight('Fight ', P.beat); await on(); await fight('Enter the final', P.beat); };
        await P.press('Begin'); await P.board(); await win(); await P.press('Same again'); await P.until(() => __EL.lab.cup.S?.stage === 1); await win();
        const two = await P.ev(() => { const L = __EL.lab; return { played: L.cups.played, won: L.cups.won, by: L.record.by.open, streak: L.record.streak, finals: L.record.finals, last: L.record.last.length }; });
        check(none === 'Your record' && two.played === 2 && two.won === 2 && two.by === 2 && two.streak === 6 && two.finals === 2 && two.last === 2, `two tournaments won, one after the other, are two, and six fights in a row (${js(two)})`);
        await P.press('Same again'); await P.until(() => __EL.lab.cup.S?.stage === 1); for (let i = 0; i < 2; i++) await fight('Fight ', P.fall); await on(); await P.press('Watch the final'); await P.go(); await P.beat(); await P.until(() => __EL.lab.cup.board.view === 'over', null, 30000);
        const three = await P.ev(() => { const L = __EL.lab; return { played: L.cups.played, won: L.cups.won, run: L.record.run, streak: L.record.streak, last: L.record.last[0] }; }); check(three.played === 3 && three.won === 2 && three.run === 0 && three.streak === 6 && three.last.place > 4, `one lost, and its final watched, is one more (${js(three)})`);
        // Something against friends, a duel online, a climb: as they would have been kept.
        await P.ev(() => { const L = __EL.lab, R = L.record; for (const w of [1, 1, 0]) R.fight(!!w, 'Jamie'); R.fight(false, 'Sam'); R.duel(true); R.climb(9); L.cups.climb.best = 9; L.cups.climb.runs = 2; L.keep(); }); await P.press('Done'); await P.page.waitForTimeout(200);
        await P.page.reload({ waitUntil: 'domcontentloaded' }); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); const mark = await P.page.textContent('.tr-mark'); await P.shot('record-home'); await P.page.click('.tr-mark'); await P.shot('record'); const text = await P.text(), size = () => P.ev(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.tr-cup.on button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).length, cut: [...document.querySelectorAll('.tr-cup.on *')].filter(e => !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent).slice(0, 3) })), land = await size();
        await P.ev(() => { document.querySelector('.tr-cup .panel').scrollTop = 9999; }); await P.shot('record-2');
        check(/2 of 3 won.*floor 9/.test(mark) && ['2tournaments won', '9highest floor', '6fights won in a row', '1online duel won', 'Jamie2 won, 1 lost', 'ChampionOpen Cup, normaltoday', 'Floor 9The Climbtoday'].every(s => text.includes(s)) && plain(text) && land.wide && !land.small && !land.cut.length, `the page of it all, after the game was closed and opened (${mark}; ${js(land)}; ${text.slice(0, 420)})`);
        const saved = await P.ev(() => localStorage.getItem('elemental.training')); await P.page.close();
        const Q = await open('', { width: 390, height: 844 }); await Q.ev(s => localStorage.setItem('elemental.training', s), saved); await Q.page.reload({ waitUntil: 'domcontentloaded' }); await Q.until(() => !!document.querySelector('#title-menu .ways button')); await Q.page.click('#title-menu button:has-text("Arena")'); const title = await Q.page.textContent('#title-menu button:has-text("Tournament")'); await Q.shot('tall-title');
        await Q.page.click('#title-menu button:has-text("Tournament")'); await Q.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await Q.shot('tall-record-home'); await Q.page.click('.tr-mark'); await Q.shot('tall-record'); const fits = await Q.ev(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.tr-cup.on button')].every(b => !b.offsetParent || b.getBoundingClientRect().height >= 43.5));
        check(/2 of 3 won.*floor 9/.test(title) && fits, `the title's Arena says it too, and held upright it fits (${title})`); await Q.page.close();
    }

    if (want('climb')) {
        const P = await open('&scene=training&cup'); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); const said = [];
        const floor = () => P.ev(() => { const c = __EL.lab.cup, S = c.S; return { view: c.board.view, floor: S?.climb?.floor, hp: S?.climb?.hp, foes: S?.seats.slice(1).map((_, i) => c.entrant(i + 1).name), best: __EL.lab.cups.climb.best, small: [...document.querySelectorAll('.tr-cup.on button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent), wide: document.documentElement.scrollWidth <= innerWidth }; }), hit = h => P.ev(h => { __EL.vitals.health = h; }, h);
        const up = async () => { await P.press('Fight '); await P.go(); await P.beat(); await P.board(); };
        await P.press('The Climb'); said.push(await P.text()); await P.shot('climb-home'); await P.press('Begin'); await P.board(); await P.page.waitForTimeout(700); let f = await floor(); said.push(await P.text());
        const face = await P.until(() => !!document.querySelector('.tr-cup .tr-faces .pic').style.backgroundImage, null, 15000); check(face, 'whoever you meet has a face'); await P.shot('climb-1');
        check(f.floor === 1 && f.hp === 100 && f.foes.length === 1 && !f.small.length && f.wide, `the climb begins on the first floor, whole, against one of them (${js(f)})`);
        await P.press('Fight '); await P.go(); await P.page.waitForTimeout(400); await hit(41); await P.beat(); await P.page.waitForTimeout(700); await P.shot('climb-won'); await P.board(); const was = f.foes[0]; f = await floor(); said.push(await P.text());
        check(f.floor === 2 && f.hp === 71 && f.foes[0] !== was, `a win goes up a floor, against somebody else, with what you had left and 30 more (${js(f)})`);
        await P.press('Fight '); await P.go(); const mid = await P.ev(() => __EL.vitals.health); await P.ev(() => __EL.lab.cup.leave()); await P.page.waitForTimeout(200); await P.page.reload({ waitUntil: 'domcontentloaded' }); await P.until(() => !!document.querySelector('.tr-cup.on'), null, 90000);
        said.push(await P.text()); await P.shot('climb-back'); await P.press('Go on: floor 2'); await P.board(); const g = await floor(); check(Math.round(mid) === 71 && g.floor === 2 && g.hp === 71 && g.foes[0] === f.foes[0], `left in the middle of a floor, and the page closed: it goes on from there, against the same one (${js(g)})`);
        while ((f = await floor()).floor < 5) await up(); said.push(await P.text()); await P.shot('climb-5'); await P.press('Fight them'); await P.go(); await hit(30);
        const four = await P.ev(() => { const L = __EL.lab; return { n: L.fighters.length, sides: new Set(L.fighters.map(f => f.side)).size }; }); await P.beat(); await P.board(); f = await floor(); check(four.n === 4 && four.sides === 4 && f.floor === 6 && f.hp === 100, `the fifth is four, each for themselves, and leaves you whole (${js([four, f.hp])})`);
        while ((f = await floor()).floor < 10) await up(); await P.press('Fight them'); await P.go(); const two = await P.ev(() => { const L = __EL.lab; return { n: L.fighters.length, sides: new Set(L.fighters.map(f => f.side)).size, hp: L.fighters.slice(1).map(f => Math.round(f.c.maxHp)) }; });
        check(two.n === 3 && two.sides === 2, `the tenth is two, both after you (${js(two)})`); await P.shot('climb-10'); await P.fall(); await P.page.waitForTimeout(700); await P.board(); f = await floor(); said.push(await P.text()); await P.page.waitForTimeout(500); await P.shot('climb-over');
        const kept = await P.ev(() => ({ ...JSON.parse(localStorage.getItem('elemental.training')).cups.climb, coins: __EL.lab.purse.coins, sum: __EL.lab.cup.gains.reduce((s, g) => s + g.coins, 0) }));
        check(f.view === 'over' && f.best === 10 && kept.best === 10 && kept.run === null && kept.coins === kept.sum && kept.sum > 300 && /Floor 10/.test(said.at(-1)), `lose once and it is over; how far you got is kept, and every coin is accounted for (${js(kept)})`);
        check(said.every(plain), `every screen reads as words (${said.filter(t => !plain(t)).join(' | ').slice(0, 300)})`);
        await P.press('Climb again'); await P.board(); f = await floor(); check(f.floor === 1 && f.hp === 100 && f.best === 10, 'again: from the first floor'); await P.press('Leave'); await P.page.close();
        const Q = await open('&scene=training&cup', { width: 390, height: 844 }); await Q.until(() => !!document.querySelector('.tr-cup.on'), null, 90000); await Q.press('The Climb'); await Q.shot('tall-climb'); await Q.press('Begin'); await Q.board(); await Q.page.waitForTimeout(700); await Q.shot('tall-floor');
        const fits = await Q.ev(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.tr-cup.on button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent) })); check(fits.wide && !fits.small.length, `held upright it fits (${js(fits)})`); await Q.page.close();
    }

    if (want('cost')) {
        const P = await open('&scene=training'); await P.until(() => window.__EL?.lab && __EL.ready, null, 90000);
        await P.ev(() => { window.bout = who => { const L = __EL.lab; L.tourney(); const c = L.cup, n = who.length, S = { k: 'cup', age: 0, phase: 'fight', stage: n > 2 ? 4 : 1, skill: 'hard', host: 0, done: [], you: 0, seats: who.map((w, i) => i ? { bot: true, auto: true, who: w, here: true, wins: 2, losses: 1 } : { els: ['fire', 'earth', 'water', 'air'], here: true, name: 'You', wins: 2, losses: 1 }), bouts: [{ id: n, seats: who.map((_, i) => i), out: [], by: [], over: false, won: -1, owner: 0, watch: [], live: true }] }; c._reset(); c.local = { message() {} }; c.send = () => {}; __EL.vitals.invulnerable = true; c._hear(S); }; });
        await (await P.page.context().newCDPSession(P.page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const R = {}; for (const [k, who] of [['two', [0, 11]], ['four', [0, 11, 13, 7]]]) {
            await P.ev(w => bout(w), who); await P.go();
            R[k] = await P.ev(async four => { const L = __EL.lab, R = await import('./src/engine/Renderer.js'), g = L.g || __EL, ms = []; let calls = 0, tris = 0; if (four) L.cup.t = 60; const u = L.moves.update, c = L.cup.update; let part = 0; L.moves.update = function (dt) { const a = performance.now(); u.call(this, dt); part += performance.now() - a; const i = R.info(); calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles || 0); }; L.cup.update = function (dt) { const a = performance.now(); c.call(this, dt); ms.push(part + performance.now() - a); part = 0; }; await new Promise(r => setTimeout(r, 14000)); L.moves.update = u; delete L.cup.update; ms.sort((a, b) => a - b); return { half: +ms[ms.length >> 1].toFixed(1), most: +ms[Math.floor(ms.length * 0.95)].toFixed(1), calls, tris, n: ms.length }; }, k === 'four');
        }
        check(R.four.n > 5 && R.four.half < 12 && R.four.calls < R.two.calls * 1.7, `four of them and the ring: ${js(R.four)}, where two are ${js(R.two)}`);
        await P.page.close();
    }

    const real = errors.filter(e => !/favicon|404/.test(e));
    check(!real.length, `no errors (${real.slice(0, 2).join(' | ').slice(0, 300)})`);
    console.log(bad ? `TOURNEY FAIL (${bad})` : 'TOURNEY PASS'); await browser.close(); process.exit(bad ? 1 : 0);
})();
