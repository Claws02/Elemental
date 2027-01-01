// ============================================================
// FAULTS PROBE — something breaks, and the game goes on or says how to (src/core/Faults.js)
// ============================================================
//
//   an error in a frame     noted once, and the next frame is drawn all the same
//   the graphics taken      a line and a button; the button starts the page again, with the save still there
//   leaving a scene         lets its graphics go on purpose: no fault
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/faults.js
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
let bad = 0; const check = (ok, what) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
(async () => {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 } });
    const up = () => page.waitForFunction(() => window.__EL?.ready && __EL.perf?.frames > 5, null, { timeout: 90000 });
    await page.goto(`${BASE}?scene=courtyard`); await up();
    const was = await page.evaluate(() => { const L = __EL.juice, u = L.update; let n = 0; L.update = function (...a) { if (n++ < 5) throw new Error('made up'); return u.apply(this, a); }; return __EL.perf.frames; });
    await page.waitForTimeout(2500);
    const s = await page.evaluate(() => ({ frames: __EL.perf.frames, faults: JSON.parse(localStorage.getItem('elemental.faults') || '[]'), panel: !!document.getElementById('fault') }));
    check(s.frames > was + 5 && s.faults.length === 1 && s.faults[0].text === 'made up' && !s.panel, `five frames went wrong, one line was kept, and it goes on (${JSON.stringify(s)})`);
    await page.evaluate(() => { localStorage.setItem('elemental.settings', '{"volume":0.3}'); const c = document.getElementById('game'); (c.getContext('webgl2')).getExtension('WEBGL_lose_context').loseContext(); });
    await page.waitForSelector('#fault', { timeout: 15000 }); const t = await page.evaluate(() => { const r = document.querySelector('#fault button').getBoundingClientRect(); return { text: document.getElementById('fault').textContent, tall: r.height }; });
    check(/picture was lost.*checkpoint.*Go on/.test(t.text) && t.tall >= 44, `the graphics are taken: it says so, with a way on (${JSON.stringify(t)})`);
    await page.click('#fault button'); await page.waitForFunction(() => !document.getElementById('fault')); await up(); check(await page.evaluate(() => /0.3/.test(localStorage.getItem('elemental.settings'))), 'the button starts it again, and what was kept is there');
    const q = await b.newPage(); await q.goto(BASE); await q.waitForSelector('#title-menu .ways button'); await q.click('#title-menu button:has-text("Arena")'); await q.click('#title-menu button:has-text("Tournament")'); await q.waitForFunction(() => window.__EL?.lab?.cup, null, { timeout: 90000 }); await q.waitForTimeout(500);
    check(await q.evaluate(() => !document.getElementById('fault') && !localStorage.getItem('elemental.faults')?.includes('graphics')), 'from the title to the arena, one scene lets its graphics go for the next: no fault');
    await b.close(); console.log(bad ? `FAULTS FAIL (${bad})` : 'FAULTS PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
