// ============================================================
// UI AND SOUND — the title, the HUD, the drawer, and what is heard
//
//   1. the title is a live scene; the controls are drawn; the courtyard starts from it
//   2. the rings, the hold ring's drawing, the compass's arc
//   3. a line types itself out; a touch finishes it, the next moves on
//   4. the drawer: volume and graphics are kept on the device; back to the title
//   5. sound starts on a touch, makes a signal, answers events, and follows the light
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/ui.js
// ============================================================
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const SHOTS = path.join(__dirname, 'shots');

(async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    const errors = [], pass = [], fail = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || /\[title\]/.test(m.text())) errors.push(m.text()); });
    const check = (ok, msg) => { (ok ? pass : fail).push(msg); console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a), wait = ms => page.waitForTimeout(ms);
    const sound = fn => page.evaluate(async src => { const { audio } = await import(new URL('src/audio/AudioSystem.js', location.href).href); return (0, eval)(src)(audio); }, `(${fn})`);

    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await ev(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(2500);
    // By what it has drawn, not by the clock: a busy machine can go a second and a half without a frame, and then nothing has moved.
    const a = await page.screenshot(); await wait(1500); await ev(() => new Promise(r => { let n = 0; const f = () => ++n < 12 ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); })); const b = await page.screenshot({ path: path.join(SHOTS, 'ui-title.png') });
    check(!a.equals(b) && b.length > 120000, `the title is a live scene (${b.length} bytes, moving: ${!a.equals(b)})`);
    const silent = await sound(x => x.on);
    await page.click('.title-links button:has-text("Controls")');
    const moves = await ev(() => document.querySelectorAll('#title-menu .guide .move').length);
    check(moves > 22, `the controls are drawn: ${moves} of them`);
    const heard = await sound(async x => { let l = 0; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 60)); l = Math.max(l, x.level()); } return { on: x.on, state: x.ctx?.state, l: +l.toFixed(4) }; });
    check(!silent && heard.on && heard.state === 'running' && heard.l > 0.001, `silent until a touch, then the title has its air (${JSON.stringify({ silent, ...heard })})`);
    await page.click('#title-menu button:has-text("Back")');
    await page.click('#title-menu button:has-text("Arena")'); await page.click('#title-menu button:has-text("Training")');
    await page.waitForFunction(() => window.__EL?.ready && document.querySelector('.tr-match.on'), null, { timeout: 60000 });
    await page.click('.tr-match .primary');
    await wait(800);

    const hud = await ev(async () => {
        const W = ms => new Promise(r => setTimeout(r, ms)), E = __EL, H = E.hud, $ = s => document.querySelector(s);
        const rings = document.querySelectorAll('#hud-rings .ring').length;
        E.intent.element = 'water'; await W(300);
        const active = $('#hud-rings .ring.active')?.dataset.el;
        H.ring({ x: 300, y: 300, progress: 0.5, element: 'earth', verb: 'raise' });
        const drawn = !!$('#hold-ring .glyph path') && $('#hold-ring').style.opacity === '1';
        H.say('Cael', 'Stand still. Breathe. It answers you, so it stops when you do.');
        await W(250);
        const span = $('#hud-say .line'), part = span.firstChild.data.length, whole = span.textContent.length;
        $('#hud-say').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await W(150);
        const full = span.firstChild.data.length; H.skipLine = false;
        $('#hud-say').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        const next = H.skipLine; H.skipLine = false; H.say(null);
        const cs = [...document.querySelectorAll('#hud-compass .ticks b')].filter(t => t.style.display !== 'none').map(t => parseFloat(t.style.marginTop));
        E.EventBus.emit('Cinematic', { on: true }); const bars = $('#hud-bars').classList.contains('on'); E.EventBus.emit('Cinematic', { on: false });
        return { rings, active, drawn, part, whole, full, next, bow: Math.max(...cs) - Math.min(...cs), bars };
    });
    check(hud.rings === 4 && hud.active === 'water' && hud.drawn && hud.bow > 5 && hud.bars, `four rings, the one in hand lit; the hold ring says what it will do; the compass bows; the bars close (${JSON.stringify(hud)})`);
    check(hud.part < hud.whole && hud.full === hud.whole && hud.next, `a line types itself; a touch finishes it, another moves on (${hud.part}/${hud.whole})`);

    const said = await sound(async x => {
        const E = __EL, W = ms => new Promise(r => setTimeout(r, ms)), n0 = { ...x.count };
        E.EventBus.emit('Impact', { x: 0, y: 0, z: 0, speed: 30, mass: 5, element: 'earth', cause: 'player' });
        E.EventBus.emit('Splash', { x: 0, y: 0, z: 0, strength: 1 }); E.EventBus.emit('Ice', { x: 0, z: 0 }); E.EventBus.emit('Wind', { kind: 'gust' });
        E.EventBus.emit('SurgeComing', { el: 'fire', secs: 1.2, x: 0, z: 0 }); E.hud.say('Bram', 'There you are.');
        // Heard over two thirds of a second at a time: a machine that stops for a quarter of one mustn't miss the thump.
        const fft = x.meter.fftSize; x.meter.fftSize = 32768;
        let l = 0; for (let i = 0; i < 20; i++) { await W(50); l = Math.max(l, x.level()); }
        E.hud.say(null); x.meter.fftSize = fft;
        E.EventBus.emit('Mood', { name: 'embernight' }); await W(100); const bed = x.bed, embers = x.loops.embers.v;
        return { l: +l.toFixed(3), new: ['thump', 'splash', 'freeze', 'gust', 'heart', 'tick'].filter(k => (x.count[k] || 0) > (n0[k] || 0)), bed, embers };
    });
    check(said.l > 0.02 && said.new.length === 6 && said.bed === 'raid' && said.embers === 1, `a thump, a splash, ice, a gust, the heart before a surge, a voice; the bed follows the light (${JSON.stringify(said)})`);

    // The drawer.
    await ev(() => document.getElementById('hud-gear').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await wait(400);
    await page.screenshot({ path: path.join(SHOTS, 'ui-drawer.png') });
    const kept = await ev(async () => {
        const m = document.getElementById('hud-menu'), s = m.querySelector('.slider'), B = t => [...m.querySelectorAll('button')].find(b => b.textContent.startsWith(t));
        const has = ['Resume', 'Save Checkpoint', 'Off', 'Assist', 'Lock', 'Auto', 'High', 'Battery', 'Controls Visual Guide', 'Return to Title'].filter(t => !B(t));
        s.value = 30; s.dispatchEvent(new Event('input')); B('Battery').click();
        const R = await import(new URL('src/engine/Renderer.js', location.href).href);
        const o = { missing: has, saved: JSON.parse(localStorage.getItem('elemental.settings')), level: R.quality.level };
        B('Controls Visual Guide').click(); o.guide = m.querySelectorAll('.guide .move').length; B('Back').click();
        B('Auto').click(); B('Return to Title').click();
        await new Promise(r => setTimeout(r, 1200));
        o.title = document.getElementById('title').classList.contains('on') && !window.__EL && document.getElementById('hud').childElementCount === 0;
        return o;
    });
    check(!kept.missing.length && kept.saved.volume === 0.3 && kept.saved.quality === 'battery' && kept.level === 2 && kept.guide > 22 && kept.title, `the drawer: everything there, kept on the device, and back to the title (${JSON.stringify(kept)})`);

    check(!errors.length, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await browser.close();
    console.log(fail.length ? 'UI FAIL' : 'UI PASS');
    process.exit(fail.length ? 1 : 0);
})();
