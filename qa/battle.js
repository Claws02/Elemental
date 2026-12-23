// ============================================================
// BATTLE — a fight with the world's creatures reads and paces (D-031)
//
//   1. every animal has its own body material, so its tell and a blow light it
//      (before D-031 only Wielders had one: an animal's glow never showed)
//   2. a hound about to lunge glows and crouches
//   3. attack tokens: no more than COMBAT.tokens.melee creatures strike at the
//      hero at once, and they still strike (measured with the tokens off too)
//   4. a creature winding up out of view puts a mark at the screen's edge
//   5. struck, it recoils; a hit flares the element where it stands; a kill rings
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/battle.js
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
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const pass = [], fail = [];
    const check = (ok, msg) => (ok ? pass : fail).push(msg);
    const ev = (fn, a) => page.evaluate(fn, a);
    const shot = n => page.screenshot({ path: path.join(SHOTS, n + '.png') });
    // Game-time sleep: the probe waits on the game's clock, not the machine's (STATUS, Known issues).
    const helpers = () => {
        window.__sleep = async ms => { const g = () => window.__EL?.particles?.t ?? 1e9, g0 = g(), t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 50))); while (performance.now() - t0 < ms || ((g() - g0) * 1000 < ms && performance.now() - t0 < ms * 12)); };
        __EL.vitals.invulnerable = true;
    };
    const open = async scene => {
        await page.goto(`${BASE}?scene=${scene}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 30000 });
        await page.waitForTimeout(1200);
        await ev(helpers);
    };

    // ---- 1. every animal can glow -----------------------------------------------------------
    await open('gallery');
    const own = await ev(async () => {
        const all = __EL.creatures.all.filter(c => !c.sp.person);
        const without = all.filter(c => !c.model.ownMaterials?.body).map(c => c.group.item.species);
        const mats = new Set(all.map(c => c.model.ownMaterials?.body).filter(Boolean));
        // A blow: the struck creature lights, white-hot, for a moment.
        const c = all.find(c => c.group.item.species === 'thornhound');
        c.react('impact', 5, 'player');
        let lit = 0;                                    // the brightest over the next frames (a slow frame can eat the flash)
        for (let i = 0; i < 6; i++) { await new Promise(r => requestAnimationFrame(r)); lit = Math.max(lit, c.model.ownMaterials.body.emissiveIntensity); }
        lit = +lit.toFixed(2);
        return { animals: all.length, without, distinct: mats.size, lit };
    });
    check(own.animals >= 10 && own.without.length === 0 && own.distinct === own.animals && own.lit > 0.2,
        `every animal has its own body material, and a blow lights it (${JSON.stringify(own)})`);

    // ---- 2-5 in the creature arena ----------------------------------------------------------
    await open('arena');
    const tell = await ev(async () => {
        const h = __EL.creatures.all.find(c => c.group.item.species === 'thornhound');
        const b = __EL.player.body; b.position.set(h.pos.x + 5, b.position.y, h.pos.z); b.velocity.set(0, 0, 0);
        h.engaged = true; h.group.engaged = true; h.nextAttack = 0.3;
        let glow = 0, crouch = 0, tellMax = 0;
        for (let i = 0; i < 10; i++) {
            await __sleep(25);
            if (h.state !== 'circle') break;
            tellMax = Math.max(tellMax, h.tell || 0);
            glow = Math.max(glow, h.model.ownMaterials.body.emissiveIntensity);
            crouch = Math.max(crouch, h.model.root.rotation.x);
        }
        return { tell: +tellMax.toFixed(2), glow: +glow.toFixed(2), crouch: +crouch.toFixed(2) };
    });
    check(tell.tell > 0.3 && tell.glow > 0.1 && tell.crouch > 0.04, `a hound about to lunge glows and crouches first (${JSON.stringify(tell)})`);

    // Attack tokens: everything at the hero at once, sampled each frame, first with the tokens off (as before), then on.
    const tokens = await ev(async () => {
        const { COMBAT } = await import('/src/data/combat.js');
        const run = async (limit, secs) => {
            COMBAT.tokens.melee = limit;
            const C = __EL.creatures, b = __EL.player.body;
            for (const c of C.all) { c.engaged = true; c.group.engaged = true; }
            let most = 0, frames = 0, starts = 0; const was = new Map();
            // Let the blows of the run before finish (a dive lasts up to 3 s) before counting.
            for (const t1 = __EL.particles.t; __EL.particles.t - t1 < 3.5;) { b.position.set(0, b.position.y, 0); await new Promise(r => requestAnimationFrame(r)); }
            const t0 = __EL.particles.t;
            while (__EL.particles.t - t0 < secs) {
                b.position.set(0, b.position.y, 0); b.velocity.set(0, b.velocity.y, 0);          // the hero holds the middle
                __EL.vitals.health = 100;
                await new Promise(r => requestAnimationFrame(r));
                const now = C.all.filter(c => c._committed());
                most = Math.max(most, now.length); frames++;
                for (const c of C.all) { const on = c._committed(); if (on && !was.get(c)) starts++; was.set(c, on); }
            }
            return { most, starts, frames };
        };
        const off = await run(99, 14);
        const on = await run(2, 14);
        COMBAT.tokens.melee = 2;
        return { off, on, alive: __EL.creatures.all.filter(c => c.state !== 'dead' && !c.gone).length };
    });
    check(tokens.on.most <= 2 && tokens.on.starts >= 4, `with tokens, no more than two strike at the hero at once, and they keep striking (${JSON.stringify(tokens)})`);
    console.log('  info tokens off (as before D-031): at most', tokens.off.most, 'at once,', tokens.off.starts, 'blows in 14 s; on:', tokens.on.most, 'at once,', tokens.on.starts, 'blows');

    // Off screen: a hound winding up behind the camera puts a mark at the edge; in view, none.
    const mark = await ev(async () => {
        // The Bristleback, alone in its group (a hound left alone flees, D-031 or not).
        const C = __EL.creatures, cam = __EL.cam, h = C.all.find(c => c.group.item.species === 'bristleback' && c.state !== 'dead' && !c.gone);
        for (const c of C.all) if (c !== h) c.gone = true;            // the rest leave: only this one can mark the edge
        await __sleep(60);
        const p = __EL.player.position;
        const put = async (along) => {
            // `along` metres along the camera's view from the hero: positive in front, negative behind.
            const f = new __EL.THREE.Vector3(); cam.cam.getWorldDirection(f); f.y = 0; f.normalize();
            h.body.position.set(p.x + f.x * along, h.body.position.y, p.z + f.z * along); h.body.velocity.set(0, 0, 0);
            h.engaged = true; h.state = 'windup'; h.t = 0.5;          // half through pawing the ground
            await new Promise(r => requestAnimationFrame(r)); await new Promise(r => requestAnimationFrame(r));
            return { shown: __EL.hud.threatsShown, on: document.querySelectorAll('#hud-threats i.on').length, tell: +(h.tell || 0).toFixed(2) };
        };
        const behind = await put(-12);
        const ahead = await put(8);
        return { behind, ahead };
    });
    check(mark.behind.shown >= 1 && mark.behind.on >= 1 && mark.ahead.shown === 0, `a creature winding up behind the camera marks the screen's edge; one in view doesn't (${JSON.stringify(mark)})`);

    // Struck, a creature recoils: pushed away from the hero, and rocked back a moment.
    const flinch = await ev(async () => {
        const c = __EL.creatures.all.find(c => c.state !== 'dead' && !c.gone && c.sp.behaviour !== 'flyer'), h = __EL.player.position, b = c.body;
        c._to('recover'); b.velocity.set(0, b.velocity.y, 0);      // not mid-charge: a charge isn't stopped by a blow
        const away = { x: c.pos.x - h.x, z: c.pos.z - h.z }, n = Math.hypot(away.x, away.z) || 1;
        c.react('impact', 20, 'player');
        const v = (b.velocity.x * away.x + b.velocity.z * away.z) / n;
        return { away: +v.toFixed(2), recoil: +(c.recoil || 0).toFixed(2) };
    });
    check(flinch.away > 0.3 && flinch.recoil > 0.1, `a creature struck recoils, pushed away from you (${JSON.stringify(flinch)})`);

    // A hit flares, a kill rings.
    const juice = await ev(async () => {
        await __sleep(250);                            // past the last hit's 0.15 s
        const J = __EL.juice, n = { flare: 0, ring: 0 };
        const f = J.flare.bind(J), r = J.ring.bind(J);
        J.flare = (...a) => { n.flare++; return f(...a); };
        J.ring = (...a) => { n.ring++; return r(...a); };
        const c = __EL.creatures.all.find(c => c.state !== 'dead' && !c.gone && c.sp.behaviour !== 'flyer');
        c.react('impact', 6, 'player');
        const hit = n.flare;
        c.react('fire', 1, 'player');                 // within 0.15 s of the last: no second flare
        const again = n.flare - hit;
        c.react('impact', 999, 'player');
        await __sleep(60);
        J.flare = f; J.ring = r;
        return { hit, again, rings: n.ring, dead: c.state === 'dead' };
    });
    check(juice.hit === 1 && juice.again === 0 && juice.rings >= 1 && juice.dead, `a hit flares where the creature stands (not every frame of a stream), and a kill rings (${JSON.stringify(juice)})`);
    await shot('BA1-arena');

    check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await browser.close();
    console.log(pass.map(p => '  ok   ' + p).join('\n'));
    if (fail.length) { console.log(fail.map(p => '  FAIL ' + p).join('\n')); console.log('BATTLE FAIL'); process.exit(1); }
    console.log('BATTLE PASS');
})();
