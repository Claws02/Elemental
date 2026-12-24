// ============================================================
// SPEED — what keeps a frame cheap, and that none of it shows
//
//   1. a person is drawn in a few calls: their parts are one jointed mesh per material (Kit.fuse),
//      every corner still where its own joint puts it, in any pose
//   2. far off, the baked still (Kit.bakeStill) stands exactly where the jointed one does
//   3. a Wielder's body and cloak still light up when struck
//   4. a dark lamp costs nothing and changes nothing: the same picture as with no lamps; a lit one shows
//   5. the scene is finished (glow, grade) from a picture of its own, not a copy of the screen
//   6. index.html?bench=arena runs to its card
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/speed.js
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 852, height: 393 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    let failed = 0;
    const check = (ok, msg) => { if (!ok) failed++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };

    await page.goto(`${BASE}?scene=training`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.ready && window.__EL.lab?.moves, null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
        const E = __EL, L = E.lab, T = E.THREE, R = await import('/src/engine/Renderer.js'), K = await import('/src/engine/Kit.js'), g = R.get(), out = {};
        L.choose('opponent', 'partners'); L.start();
        await new Promise(r => setTimeout(r, 2500));
        // All of what follows is in one go, so nothing moves in between.
        const people = L.moves.arena.fighters.map(f => f.hero ? E.player.rig.root : f.c.model.root), v = new T.Vector3(), w = new T.Vector3();
        out.people = people.map(root => {
            root.traverse(o => { if (/elbow|arm|shoulder/i.test(o.name)) o.rotation.x -= 0.4; });
            root.updateMatrixWorld(true);
            let calls = 0, off = 0, joints = new Set();
            root.traverseVisible(o => {
                if (o.isMesh) calls++;
                if (!o.isSkinnedMesh) return;
                const p = o.geometry.attributes.position, b = o.geometry.attributes.skinIndex;
                o.skeleton.update();
                for (let i = 0; i < p.count; i += 7) {
                    joints.add(b.getX(i));
                    o.applyBoneTransform(i, v.fromBufferAttribute(p, i)); v.applyMatrix4(o.matrixWorld);
                    w.fromBufferAttribute(p, i).applyMatrix4(o.skeleton.bones[b.getX(i)].matrixWorld);
                    off = Math.max(off, v.distanceTo(w));
                }
            });
            const still = K.bakeStill(root, o => o.material?.transparent), live = new T.Box3(), box = new T.Box3();
            still.applyMatrix4(root.matrixWorld); still.updateMatrixWorld(true);
            still.traverse(o => { if (o.isMesh) box.expandByObject(o, true); });
            root.traverseVisible(o => { if (o.isMesh && !o.material.transparent) live.expandByObject(o, true); });
            return { calls, joints: joints.size, off: +off.toFixed(5), still: +Math.max(live.min.distanceTo(box.min), live.max.distanceTo(box.max)).toFixed(3) };
        });
        const foe = L.moves.arena.fighters.find(f => !f.hero).c, mats = [];
        foe.model.root.traverse(o => { if (o.isMesh && Object.values(foe.model.ownMaterials).includes(o.material)) mats.push(o.name); });
        out.struck = mats.sort();
        // The lamps.
        const q = R.quality; q.adaptive = false; q.post = false;
        const lamps = []; g.scene.traverse(o => { if (o.isPointLight) lamps.push(o); });
        const pic = () => { g.renderer.shadowMap.needsUpdate = true; R.render(0); const gl = g.renderer.getContext(), a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
        const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1) n++; return n; };
        const was = lamps.map(l => l.intensity); lamps.forEach(l => { l.intensity = 0; });
        const dark = pic(); lamps.forEach(l => { l.visible = false; }); const none = pic(); lamps.forEach(l => { l.visible = true; });
        lamps[0].position.copy(E.player.position).y += 2; lamps[0].color.set(0xff8040); lamps[0].distance = 9; lamps[0].intensity = 30;
        const lit = pic();
        lamps.forEach((l, i) => { l.intensity = was[i]; });
        out.lamps = { n: lamps.length, dark: diff(dark, none), lit: diff(lit, dark) };
        let copies = 0; const c = g.renderer.copyFramebufferToTexture; g.renderer.copyFramebufferToTexture = function (...a) { copies++; return c.apply(this, a); };
        q.post = true; const done = pic(); q.post = false; g.renderer.copyFramebufferToTexture = c;
        let sum = 0; for (let i = 0; i < done.length; i += 4) sum += done[i] + done[i + 1] + done[i + 2];
        out.post = { copies, light: Math.round(sum / (done.length / 4) / 3), plain: Math.round(dark.reduce((a, x, i) => a + (i % 4 < 3 ? x : 0), 0) / (dark.length / 4) / 3) };
        return out;
    });
    check(r.people.length === 4 && r.people.every(p => p.calls <= 10 && p.joints >= 10), `a person is drawn in ten calls or fewer, on ten joints or more (${r.people.map(p => `${p.calls} on ${p.joints}`).join(', ')})`);
    check(r.people.every(p => p.off < 0.001), `every corner is where its joint puts it (at most ${Math.max(...r.people.map(p => p.off))} m off)`);
    check(r.people.every(p => p.still < 0.02), `the still for far off stands in the same pose (${r.people.map(p => p.still).join(', ')} m)`);
    check(r.struck.includes('joined') && r.struck.includes('cloth'), `a Wielder's body and cloak have materials of their own to light (${r.struck.join(', ')})`);
    check(r.lamps.dark === 0 && r.lamps.lit > 2000, `dark lamps change nothing, a lit one does (${r.lamps.n} lamps: ${r.lamps.dark} and ${r.lamps.lit} values differ)`);
    check(r.post.copies === 0 && Math.abs(r.post.light - r.post.plain) < 40, `the finish reads the scene's own picture, no copy of the screen (${JSON.stringify(r.post)})`);

    await page.goto(`${BASE}?bench=arena&secs=2`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__BENCH, null, { timeout: 120000 });
    const b = await page.evaluate(() => ({ r: window.__BENCH, card: document.getElementById('bench-card')?.innerText || '' }));
    check(b.r.calm.fps > 0 && b.r.fight.calls > 40 && b.r.still.ms > 0 && Object.keys(b.r.still.parts).length >= 7 && /arena speed test/.test(b.card), `?bench=arena ends in its card (${Object.keys(b.r.still.parts).join(', ')})`);
    check(!errors.length, `no errors (${errors.slice(0, 3).join(' | ') || 'none'})`);
    await browser.close();
    console.log(failed ? `${failed} FAILED` : 'PASS');
    process.exit(failed ? 1 : 0);
})();
