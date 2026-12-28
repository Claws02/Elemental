// one clip, a frame at a time: node try/film.cjs duel|final|screens
const { chromium } = require('playwright'), fs = require('fs'), { execSync } = require('child_process');
function clock() {
    const real = performance.now.bind(performance), later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window), forget = window.clearTimeout.bind(window);
    let now = 0, on = false, frames = [], id = 1e6; const due = [];
    performance.now = () => on ? now : real();
    window.requestAnimationFrame = f => { if (!on) return frame(f); frames.push(f); return ++id; };
    window.setTimeout = (f, ms = 0, ...a) => { if (!on) return later(f, ms, ...a); due.push({ at: now + ms, f: () => f(...a), id: ++id }); return id; };
    window.clearTimeout = i => { const k = due.findIndex(t => t.id === i); if (k >= 0) due.splice(k, 1); else forget(i); };
    { let a = 20261227; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; window.__seed = () => { a = 77; }; }
    window.__blind = false; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...x) { if (!window.__blind) return f.apply(this, x); }; }
    window.__hold = () => { __seed(); now = real(); on = true; };
    window.__step = async n => { for (let i = 0; i < n; i++) { now += 1000 / 60; for (const t of due.filter(t => t.at <= now)) { due.splice(due.indexOf(t), 1); t.f(); } const run = frames; frames = []; for (const f of run) f(now); await null; } await new Promise(r => frame(() => r())); };
}
(async () => {
    const what = process.argv[2], FROM = +(process.env.FROM || 0) * 30, TO = +(process.env.TO || 999) * 30, D = '/tmp/fr'; fs.mkdirSync(D, { recursive: true }); fs.mkdirSync('/tmp/out', { recursive: true });
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.25 })).newPage(); let n = 0;
    p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
    await p.addInitScript(clock); await p.goto('http://127.0.0.1:8140/index.html?mute&scene=training&cup', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => !!document.querySelector('.tr-cup.on'), null, { timeout: 90000 }); await p.waitForTimeout(500);
    let k = 0, blind = false; const over = () => k >= TO, shot = async () => p.screenshot({ path: `${D}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
    const roll = async (secs, each) => { for (let i = 0; i < secs * 30; i++) { if (over()) return; if (each && await each(i) === false) break; const dark = k < FROM; if (dark !== blind) { blind = dark; await p.evaluate(d => { __blind = d; }, dark); } await p.evaluate(() => __step(2)); if (!dark) await shot(); k++; } };
    const still = async secs => { if (over()) return; const m = Math.round(secs * 30); if (k + m <= FROM) { k += m; return; } k += m; await shot(); const last = n - 1; for (let i = 1; i < secs * 30; i++) fs.copyFileSync(`${D}/${String(last).padStart(5, '0')}.jpg`, `${D}/${String(n++).padStart(5, '0')}.jpg`); };
    const run = f => p.evaluate(f), press = t => p.click(`.tr-cup.on button:has-text("${t}")`);
    // Somebody at the thumbs: turns on whoever is nearest, moves about, casts what is in the set, and lets a great move go when it is full.
    await run(() => { window.pilot = (k, o = {}) => { const L = __EL.lab, h = L.hero, foes = L.fighters.filter(f => !f.hero && f.alive); if (!foes.length || h.out || L.cup.ended || L.cup.waiting) return; const P = __EL.player.body.position, d = f => Math.hypot(f.body.position.x - P.x, f.body.position.z - P.z); if (!L.target?.alive || (o.turn && k % o.turn === 0)) L.lock(foes.sort((a, b) => d(a) - d(b))[0]);
        const plan = o.plan; if (k % (o.every || 26) === 0) { const m = plan[(k / (o.every || 26)) % plan.length]; const [el, mo, st] = m.split('.'); L.cast(h, el, mo, st, L.target); } if (__EL.vitals.health < (o.floor || 35)) __EL.vitals.health = o.floor || 35; }; });
    const keys = ['KeyD', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyW']; let held = null; const walk = async i => { if (i % 34 === 0) { if (held) await p.keyboard.up(held); held = keys[(i / 34) % keys.length]; await p.keyboard.down(held); } };
    const calm = async () => { if (held) await p.keyboard.up(held); held = null; };
    if (what === 'screens') {
        await still(2.6); await press('Begin'); await p.waitForTimeout(1500); await still(2.6);
    } else {
        await press('Begin'); await p.waitForTimeout(800);
        if (what === 'final') { for (let i = 0; i < 2; i++) { await press('Fight '); await p.waitForFunction(() => __EL.lab.cup.fighting && !__EL.lab.cup.waiting, null, { timeout: 60000 }); await run(() => { const L = __EL.lab; L.fighters[1].hurt(9999, 'fire', L.hero); }); await p.waitForFunction(() => document.querySelector('.tr-cup.on') && !__EL.lab.cup.fighting, null, { timeout: 60000 }); await p.waitForTimeout(400); if (await run(() => __EL.lab.cup.S.stage === 3)) { await press('Watch'); await p.waitForFunction(() => __EL.lab.cup.S.stage === 4 && __EL.lab.cup.board.view === 'board', null, { timeout: 200000 }); } } await p.waitForTimeout(1200); await still(2.4); await press('Enter the final'); } else await press('Fight ');
        await p.waitForTimeout(300); await run(() => __hold());
        if (what === 'duel') {
            await roll(18, async i => { await walk(i); await p.evaluate(i => { pilot(i, { every: 30, plan: ['fire.tap.still', 'earth.up.still', 'water.side.still', 'air.circle.still', 'fire.down.still', 'water.up.toward'] }); const f = __EL.lab.fighters[1]; if (i > 300 && f.c.hp > f.c.maxHp * 0.12) f.c.hp = f.c.maxHp * 0.12; }, i); if (await run(() => __EL.lab.cup.ended)) return false; }); await calm();
            if (!await run(() => __EL.lab.cup.ended)) await run(() => { const L = __EL.lab; L.fighters[1].hurt(9999, 'fire', L.hero); }); await roll(2.4);
        } else {
            await roll(34, async i => { await walk(i); await p.evaluate(i => { const L = __EL.lab, c = L.cup, low = k => { const f = L.fighters.filter(f => !f.hero && f.alive); if (f.length > 3 - k) { const g = f.sort((a, b) => a.hp - b.hp)[0]; g.c.hp = Math.min(g.c.hp, g.c.maxHp * 0.08); } }; if (i === 150) c.t = 45.5; if (i > 210) low(1); if (i > 480) low(2); if (i > 760) low(3); if (i === 330) { L.hero.will = 1; L.hero.used = 'fire'; L.greatPress(400, 200); } if (i > 330 && i < 440 && i % 6 === 0) L.greatDrag(400 + (i - 330) * 0.5, 200); if (i === 445) L.greatRelease(); if (i < 330 || i > 460) pilot(i, { every: 28, turn: 120, floor: 45, plan: ['fire.tap.still', 'earth.up.still', 'air.circle.still', 'water.up.toward', 'fire.circle.toward', 'earth.circle.toward', 'water.tap.air'] }); }, i); if (await run(() => __EL.lab.cup.ended)) return false; }); await calm();
            if (!await run(() => __EL.lab.cup.ended)) await run(() => { const L = __EL.lab; for (const f of L.fighters) if (!f.hero && f.alive) f.hurt(9999, 'fire', L.hero); }); await roll(5); await run(() => __step(60)); await still(3.4);
        }
    }
    console.log('frames', n); execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${D}/%05d.jpg -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -vf "crop=trunc(iw/2)*2:trunc(ih/2)*2" /tmp/out/${what}${process.env.PART || ''}.mp4`); await b.close();
})().catch(e => { console.log(e.stack); process.exit(1); });
