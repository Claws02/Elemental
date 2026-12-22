// ============================================================
// LOOK — the finished picture: every kingdom's shaders compile, the glow
// glows, and it goes away where it can't be afforded
//
//   1. each climate draws with no shader error, neither black nor blown out
//   2. a bright, coloured thing spills light round it; the setting 'battery'
//      and the quality ladder's last rung do without the finishing passes
//
// usage: node qa/look.js        (needs the server, npm run serve)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const errors = [];
    const open = async scene => {
        const page = await browser.newPage({ viewport: { width: 426, height: 240 } });
        page.on('pageerror', e => errors.push(`${scene}: ${e.message}`));
        page.on('console', m => { if (m.type() === 'error') errors.push(`${scene}: ${m.text().slice(0, 400)}`); });
        await page.goto(`${BASE}?mute&scene=${scene}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
        await page.evaluate(async () => {
            const R = window.__R = await import('/src/engine/Renderer.js');
            R.setQuality('high');
            // Drawn and read in one go (the canvas keeps nothing between frames): the mean, and how much is black or white.
            window.__see = (box = [0, 0, 1, 1]) => {
                R.render(0);
                const c = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 160; k.height = 90;
                const x = k.getContext('2d'); x.drawImage(c, c.width * box[0], c.height * box[1], c.width * box[2], c.height * box[3], 0, 0, 160, 90);
                const d = x.getImageData(0, 0, 160, 90).data; let sum = 0, dark = 0, white = 0;
                for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; if (l < 12) dark++; if (l > 250) white++; }
                const n = d.length / 4; return { mean: +(sum / n).toFixed(1), dark: +(dark / n).toFixed(2), white: +(white / n).toFixed(2) };
            };
        });
        return page;
    };
    // ---- 1
    const scenes = ['verdant', 'saltmere', 'skyreach', 'glass', 'emberwall', 'training'], seen = {};
    for (let i = 0; i < scenes.length; i += 3) await Promise.all(scenes.slice(i, i + 3).map(async s => { const p = await open(s); await p.waitForTimeout(800); seen[s] = await p.evaluate(() => __see()); await p.close(); }));
    check(Object.values(seen).every(q => q.mean > 25 && q.mean < 235 && q.dark < 0.5 && q.white < 0.4), `each climate's picture is neither black nor blown out (${JSON.stringify(seen)})`);
    // ---- 2
    const page = await open('training');
    const r = await page.evaluate(async () => {
        const { THREE } = await import('/src/engine/lib.js');
        __EL.stop?.();
        const R = __R, calls = () => { R.render(0); return R.info().calls; };
        const out = {}; out.on = calls(); R.setQuality('battery'); out.battery = calls(); R.setQuality('high');
        R.quality.level = R.LEVELS.length - 1; out.last = calls(); R.quality.level = 0;
        // A small orange lamp hung in front of the camera: how bright is the ring of picture round it?
        const cam = __EL.cam.cam, lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7a10, toneMapped: false }));
        const dir = new THREE.Vector3(); cam.getWorldDirection(dir); lamp.position.copy(cam.position).addScaledVector(dir, 1.6);
        R.setMood('night'); const beside = [0.56, 0.42, 0.05, 0.16];      // just past its edge
        const before = __see(beside).mean;
        __EL.scene.add(lamp); const after = __see(beside).mean;
        return { ...out, before, after };
    });
    check(r.on > r.battery && r.on > r.last, `the finishing passes run at full quality, not on battery or the ladder's last rung (${JSON.stringify(r)})`);
    check(r.after > r.before + 1.5, `a lamp lights the picture round it (${r.before} → ${r.after})`);
    check(!errors.length, `no page or shader errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await browser.close();
    console.log(bad ? `LOOK FAIL (${bad})` : 'LOOK OK');
    process.exit(bad ? 1 : 0);
})();
