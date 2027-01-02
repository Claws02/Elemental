// Films a battle from the player's own eyes: every frame drawn, however long it takes.   node film.cjs early|late
const { chromium } = require('playwright'), fs = require('fs'), { execSync } = require('child_process'), part = process.argv[2], FPS = 24, SECS = part === 'early' ? 15 : 21;
function clock() {
    const real = performance.now.bind(performance), later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window); let now = 0, on = false, frames = [], id = 1e6, draw = true; const due = [];
    performance.now = () => on ? now : real();
    window.requestAnimationFrame = f => { if (!on) return frame(f); frames.push(f); return ++id; };
    window.setTimeout = (f, ms = 0, ...a) => { if (!on) return later(f, ms, ...a); due.push({ at: now + ms, f: () => f(...a), id: ++id }); return id; };
    const clear = window.clearTimeout.bind(window); window.clearTimeout = i => { const k = due.findIndex(t => t.id === i); if (k >= 0) due.splice(k, 1); else clear(i); };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer']) { const go = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { if (draw) return go.apply(this, a); }; }
    window.__breathe = () => new Promise(r => later(r, 0)); window.__hold = () => { now = real(); on = true; };
    window.__step = (ms, show) => { const n = Math.max(1, Math.round(ms / 16.7)); for (let i = 0; i < n; i++) { now += ms / n; draw = show && i === n - 1; for (const t of due.filter(t => t.at <= now)) { due.splice(due.indexOf(t), 1); t.f(); } const run = frames; frames = []; for (const f of run) f(now); } draw = true; };
}
(async () => {
    const b = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(180000);
    p.on('pageerror', e => console.log('page', e.message)); await p.addInitScript(clock); await p.goto('http://127.0.0.1:8140/index.html?mute&scene=battle'); await p.waitForFunction(() => document.querySelector('.tr-cup.on .panel')?.dataset.view === 'home' && __EL.ready, null, { polling: 300 }); await p.waitForTimeout(3000);
    await p.evaluate(async late => {
        const L = __EL.lab, c = L.cup; let s = late ? 29 : 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; c.rand = Math.random; L.sets[L.slot] = { name: 'Up close', mix: 'all', home: {}, moves: { 'fire.tap.still': 'split', 'water.side.still': 'riptide' } }; c.alone('normal'); __hold();
        const key = (k, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k, key: k, bubbles: true })), held = {}, hold = (k, on) => { if (!!held[k] !== on) { held[k] = on; key(k, on); } }; let t = 0, next = 0.3, n = 0;
        // Somebody who plays well enough: goes for whoever is worth most near by, keeps moving, and mixes what they throw.
        window.__play = dt => {
            t += dt; const h = L.hero, me = __EL.player.position; if (!c.fighting || c.waiting || c.ended || h.out) { for (const k of ['KeyW', 'KeyA', 'KeyD', 'KeyS']) hold(k, false); return; }
            const all = L.fighters.filter(f => !f.hero && f.alive && !(f.safeT > 0)), worth = f => -Math.hypot(f.body.position.x - me.x, f.body.position.z - me.z) + 4 * c.S.seats[f.seat].run_ + (f === L.target ? 5 : 0), f = all.sort((a, b) => worth(b) - worth(a))[0]; if (!f) return; if (f !== L.target) L.lock(f);
            const d = Math.hypot(f.body.position.x - me.x, f.body.position.z - me.z); hold('KeyW', d > 8); hold('KeyS', d < 4.5); hold('KeyD', Math.sin(t * 0.9) > 0.2 && d < 12); hold('KeyA', Math.sin(t * 0.9) < -0.2 && d < 12);
            if (t > next && h.ready && !h.winded && d < 19) { const m = ['tap', 'side', 'up', 'circle', 'tap', 'up', 'side', 'down'][n++ % 8]; L.cast(h, m === 'down' ? 'earth' : L.home[m], m, d < 5 ? 'toward' : 'still', f); next = t + 0.95; }
            if ((h.will || 0) >= 1 && d < 16 && !h.leads) { const b = document.querySelector('.tr-great').getBoundingClientRect(); L.greatPress(b.x + 20, b.y + 20); window.__lead = t; } if (h.leads && t - window.__lead > 2.4) L.greatRelease();
        };
        window.__skip = async secs => { for (let i = 0; i < 60 * secs; i++) { __play(1 / 60); __step(16.7, false); if (i % 20 === 0) await __breathe(); } };
        for (let i = 0; i < 1200 && (c.waiting || !c.fighting); i++) { __step(16.7, false); await __breathe(); }
        if (late) { while (c.left_ > 33) await __skip(1); } else await __skip(6);
    }, part === 'late');
    console.log('from', await p.evaluate(() => `${__EL.lab.cup.left_.toFixed(0)} s left: ${__EL.lab.cup.S.seats.map(q => q.score)}`));
    fs.mkdirSync('f', { recursive: true }); const t0 = Date.now(); let n = 0;
    for (let i = 0; i < FPS * SECS; i++) {
        await p.evaluate(ms => { __play(ms / 1000); __step(ms, true); }, 1000 / FPS); await p.screenshot({ path: `f/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
        // The last half minute in less: between its first seconds and its last ones, the clock is moved on.
        if (part === 'late' && i === FPS * 9) await p.evaluate(async () => { while (__EL.lab.cup.left_ > 7 && !__EL.lab.cup.ended) await __skip(0.5); });
        if (i % 48 === 0) console.log(i, Math.round((Date.now() - t0) / 1000), 's'); if (Date.now() - t0 > 19 * 60000) break;
    }
    await b.close(); execSync(`ffmpeg -loglevel error -y -framerate ${FPS} -i f/%04d.jpg -vf 'crop=trunc(iw/2)*2:trunc(ih/2)*2' -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart ${part}.mp4`); const d = fs.readFileSync(`${part}.mp4`).toString('base64'); console.log('size', d.length); for (let i = 0; i < d.length; i += 50000) console.log(`MP4 ${part} ${d.slice(i, i + 50000)}`);
})().catch(e => { console.log(e.stack); process.exit(1); });
