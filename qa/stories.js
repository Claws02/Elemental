// ============================================================
// STORIES — proof that a move happens in the world, not only on the screen
//
//   fire earth water air   each of the twenty moves (and the one held down): its four beats came
//             (drawn from somewhere, on its way, there, and what is left), what it is made of was in
//             the world, it is on the screen (the same frozen frame with it and without it), and
//             the place is not as it was afterwards
//   clash     two moves that meet, act on each other; what stands in the way stops things
//   wall      your own wall and then another element: one move out of two; answering a shot in kind
//   hands     the game's own controls against the same moves: catch, cut, blow back, put out
//   power     an element grows in the hands of whoever lands it
//   ride      carried by each element: up, along, down and off, and what it does to whoever is in the way
//   time      a move takes its time, for the hero, for bots, held down and by hand; breath runs out and comes back
//   above     everything that falls, under every kind of cover, and met in the air
//   states    what each element does to a body: ice, water, fire, mud, clay, stone, a fall; and how it ends
//   fall      down at your own weight with earth, fire and water; only air lets you float
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/stories.js [parts]      (none named: all, three at a time)
//        VERBOSE=1 prints what each move did
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const ALL = ['fire', 'earth', 'water', 'air', 'clash', 'wall', 'hands', 'power', 'time', 'above', 'states', 'ride', 'fall'], ELS = ALL.slice(0, 4);
const parts = process.argv.slice(2).filter(p => ALL.includes(p));

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    let bad = 0;
    const run = async part => {
        const out = [], check = (ok, msg) => { if (!ok) bad++; out.push((ok ? '  ok   ' : '  FAIL ') + msg); };
        const page = await browser.newPage({ viewport: { width: 400, height: 225 } }), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        // An error in the frame loop stops the clock everything here waits on: give up on the part then, and say why.
        const broke = new Promise((_, no) => page.once('pageerror', e => setTimeout(() => no(new Error(`the game threw: ${e.message}`)), 1500)));
        broke.catch(() => {});
        const ev = (fn, a) => Promise.race([page.evaluate(fn, a), broke]);
        await page.goto(`${BASE}?mute&scene=training`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready && window.__EL.lab, null, { timeout: 90000 });
        await ev(setup);
        await ev(f => { window.__falls = f; }, _falls);
        try {
            if (ELS.includes(part)) await stories(part, page, ev, check);
            else for (const [ok, msg] of await ev({ clash, wall, hands, power, time, above, states, ride, fall }[part])) check(ok, msg);
        } catch (e) { check(false, `${part}: ${e.message.split('\n')[0]}`); }
        check(!errors.length, `${part}: no errors${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
        await page.close();
        console.log(`${part}\n${out.join('\n')}`);
    };
    const todo = parts.length ? parts : ALL.slice();
    await Promise.all([0, 1, 2].map(async () => { while (todo.length) await run(todo.shift()); }));
    await browser.close();
    console.log(bad ? `\n${bad} FAILED` : '\nall ok');
    process.exit(bad ? 1 : 0);
})();

// ---- in the page ------------------------------------------------------------------------------------------------

// A bare floor, two people, nobody thinking; and ways to look.
async function setup() {
    const E = __EL, L = E.lab, m = L.moves, D = await import('/src/data/training.js'), { Ground } = await import('/src/world/Ground.js'), R = await import('/src/engine/Renderer.js');
    document.getElementById('hud').style.display = 'none';
    Object.assign(L.set, { element: 'all', lock: 'on', opponent: 'partners', hurt: 'off', movement: 'on', power: 'one' });
    L.start();
    L._camera = () => {};
    E.cam.update = () => { const c = E.cam.cam, y = Ground.height(0, 0); c.position.set(9.5, y + 3.2, 1.5); c.lookAt(0, y + 0.9, 0); };
    const T = () => E.particles.t, W = async s => { const t = T(); while (T() - t < s) await new Promise(r => setTimeout(r, 3)); };
    const until = async (f, s = 2) => { const t = T(); while (!f() && T() - t < s) await new Promise(r => setTimeout(r, 3)); return !!f(); };
    // Done in the very frame it comes true: a timer wakes frames late on a slow machine.
    const onFrame = (f, go, s = 1.5) => new Promise(res => { const u = m.update, t = T(); m.update = dt => { u.call(m, dt); if (f()) { m.update = u; go(); res(true); } else if (T() - t > s) { m.update = u; go(); res(false); } }; });
    const put = (f, x, z, up = 0) => { f.body.position.set(x, Ground.height(x, z) + 1 + up, z); f.body.velocity.set(0, up ? 2 : 0, 0); };
    // Fresh: you at +z, one of them at -z, everybody else away, loose stones and a leaf lying between.
    const fresh = async ({ gap = 7, up = 0, litter = true } = {}) => {
        L.start(); await W(0.12); L.next();
        const f = L.target, h = L.hero; h.c && 0;
        for (const q of L.fighters) if (!q.hero) { q.c.hp = q.c.maxHp = 1e4; q.c.mind = () => {}; if (q !== f) put(q, 30 + Math.random() * 5, 30); }
        put(h, 0, gap / 2, up); put(f, 0, -gap / 2);
        E.vitals.health = E.vitals.max ?? 100;
        const own = [];
        if (litter) for (const [x, z] of [[0.7, gap / 2 - 1.1], [-0.6, 0], [0.8, -gap / 2 + 0.6], [-0.7, -gap / 2 - 0.4]]) own.push(m.M.chunk({ x, y: Ground.height(x, z) + 0.1, z }, { x: 0, y: 0, z: 0 }, 0.1, { rest: 60 }));
        await W(up ? 0.02 : 0.25);
        return { h, f, own, from: own.map(c => c.p.clone()) };
    };
    const made = () => Object.values(m.M.count).reduce((a, b) => a + b, 0) + m.M.flame.n + m.M.veils.n + m.M.meshes.reduce((a, q) => a + q.count, 0);
    Object.assign(window, { L, m, D, E, R, Ground, T, W, until, onFrame, put, fresh, made, mv: (el, k, s) => D.MOVES[el][k][s] });
}

async function stories(el, page, ev, check) {
    const jobs = ['tap', 'up', 'side', 'circle', 'down'].flatMap(m => ['still', 'toward', 'back', 'air'].map(s => [el, m, s])).concat([[el, 'hold', 'hold']]);
    for (const job of jobs) {
        await ev(async ([el, k, s]) => {
            const S = window.__s = await fresh({ up: s === 'air' ? 2.6 : 0 });
            S.t0 = T(); S.most = 0; S.dy = 0; S.cloth = 0; S.n0 = made();
            const y0 = S.f.body.position.y;
            S.look = () => { S.most = Math.max(S.most, made() - S.n0); S.dy = Math.max(S.dy, Math.abs(S.f.body.position.y - y0)); for (const q of [S.h, S.f]) if (q.cloth) S.cloth = Math.max(S.cloth, ...q.cloth.v.map(Math.abs)); };
            S.timer = setInterval(S.look, 8);
            if (k === 'hold') { S.held = m.hold(S.h, D.HOLDS[el], el, S.f); const u = m.update.bind(m); m.update = dt => { u(dt); if (S.held) m.holding(S.held, dt); }; S.stop = () => { m.letGo(S.held); S.held = null; m.update = u; }; }
            else m.cast(S.h, D.MOVES[el][k][s], S.f);
            S.tale = m.tales[m.tales.length - 1];
            // The game stops in the very frame it lands, for its picture: some moves are seen for a fifth of a second.
            const u = m.update; m.update = function (dt) { u.call(m, dt); if (S.tale.impact) { m.update = u; S.landed = true; E.pause(true); } };
            S.unhook = () => { if (!S.landed) m.update = u; };
        }, job);
        // The same frozen frame, with what the move is made of and without it: where it lands, and at three moments.
        let px = 0;
        for (const at of [0.14, 0.27, 0.42, 1.6]) {          // (the last only waits for the landing, if that is still to come)
            px = Math.max(px, await ev(async at => {
                const last = at > 1; if (last && __s.shown) return 0;
                while (T() - __s.t0 < at && !(__s.landed && !__s.shown)) await new Promise(r => setTimeout(r, 2));
                if (last) __s.unhook();
                E.pause(true); if (__s.landed) __s.shown = true;
                const cv = E.canvas || document.querySelector('canvas'), get = () => { R.render(0); const c = new OffscreenCanvas(cv.width, cv.height).getContext('2d'); c.drawImage(cv, 0, 0); return c.getImageData(0, 0, cv.width, cv.height).data; };
                const A = get(); m.root.visible = false; const B = get(); m.root.visible = true;
                E.pause(false);
                let n = 0;
                for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 30) n++;
                return n / (A.length / 4) * 1000;
            }, at));
        }
        const r = await ev(async () => {
            const S = __s; await until(() => S.tale.aftermath && T() - S.t0 > 1.1, 7);
            S.stop?.(); S.unhook(); clearInterval(S.timer);
            const M = m.M;
            return { t: S.tale, most: S.most, cloth: +S.cloth.toFixed(2), moved: +Math.max(...S.own.map((c, i) => M.loose.includes(c) ? c.p.distanceTo(S.from[i]) : 9)).toFixed(2), left: { stones: M.loose.filter(c => !S.own.includes(c)).length, fires: M.fires.length, pools: M.pools.length, leaves: M.leaves.length } };
        });
        const beats = ['source', 'travel', 'impact', 'aftermath'], missing = beats.filter(b => !r.t[b]), left = Object.entries(r.left).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ');
        const t = b => r.t[b]?.t ?? 9, order = t('source') <= t('travel') && t('travel') <= t('impact') + 0.01 && t('travel') <= t('aftermath') + 0.01;      // what is left behind starts on the way
        const changed = left || r.moved > 0.1 || r.cloth > 1;
        check(!missing.length && order && r.most > 0 && px > 0.8 && changed, `${job.join(' ')}, ${r.t.name}: ${missing.length ? 'no ' + missing.join(', ') : beats.map(b => r.t[b].what).join(' → ')}${order ? '' : ' (out of order)'} · ${r.most} pieces, ${px.toFixed(1)}‰ of the screen, stones moved ${r.moved} m, left: ${left || 'nothing'}`);
    }
}

async function clash() {
    const out = [], ok = (c, s) => out.push([!!c, s]);
    // Two shots at each other.
    const shots = { fire: mv('fire', 'tap', 'still'), water: mv('water', 'tap', 'still'), earth: mv('earth', 'tap', 'still'), air: mv('air', 'tap', 'still') };
    const E4 = Object.keys(shots), made2 = { 'fire,water': 'steam', 'fire,earth': 'lava', 'fire,air': 'flare', 'water,earth': 'mud', 'water,air': 'spray', 'earth,air': 'dust' };
    for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) {
        const { h, f } = await fresh({ gap: 14, litter: false }), n = m.clashes.n;
        m.cast(h, { ...shots[E4[i]], n: 1, spread: 0, arc: 0 }, f); const a = m.tales[m.tales.length - 1];
        m.cast(f, { ...shots[E4[j]], n: 1, spread: 0, arc: 0 }, h);
        await until(() => m.clashes.n > n, 1.6);
        const want = made2[`${E4[i]},${E4[j]}`] || E4[i];
        ok(a.clash?.includes(want), `${E4[i]} meets ${E4[j]} in the air: ${a.clash?.join() || 'nothing'}`);
    }
    // Walls, against everything that comes at them.
    const WALL = { earth: mv('earth', 'up', 'back'), fire: mv('fire', 'up', 'back'), air: mv('air', 'side', 'back') };
    const at = async (wall, move, { gap = 9, secs = 1.5 } = {}) => {
        const { h, f } = await fresh({ gap, litter: false });
        m.cast(f, wall, h); await W(0.35);
        const w = m.walls[0], hp0 = f.c.hp, full = w.hp;
        m.cast(h, move, f); const q = m.tales[m.tales.length - 1];
        let low = w.hp; const seen = new Set(), t = T();
        while (T() - t < secs) { low = Math.min(low, w.hp); m.shots.forEach(s => seen.add(s)); await new Promise(r => setTimeout(r, 4)); }
        return { hurt: Math.max(0, hp0 - f.c.hp), wore: full - low, w, q, hot: [...seen].some(s => s.hot), stands: m.walls.includes(w) };
    };
    for (const [n, move] of [['a bolt', shots.fire], ['a whip', mv('water', 'side', 'still')], ['a breath of fire', { ...mv('fire', 'tap', 'air'), kind: 'cone' }], ['a wave', { ...mv('water', 'up', 'toward') }], ['a stone', shots.earth]]) {
        const r = await at(WALL.earth, move, { gap: 8 });
        ok(r.hurt === 0 && r.wore > 0, `a stone wall stops ${n} (${r.q.name}): ${r.hurt.toFixed(0)} harm, the wall ${r.wore.toFixed(0)} the worse`);
    }
    // The same at a phone's frame rates, which this machine can't draw: a wall is worn by every shot it stops, wherever in the stone the frame ends.
    for (const hz of [60, 120]) {
        let worn = 0, harm = 0; const u = m.update, all = 6;
        for (let i = 0; i < all; i++) {
            const { h, f } = await fresh({ gap: 8 + i * 0.07, litter: false }); m.cast(f, WALL.earth, h); await W(0.35);
            const w = m.walls[0], full = w.hp, hp = f.c.hp;
            m.update = function (dt) { const k = Math.max(1, Math.round(dt * hz)); for (let q = 0; q < k; q++) u.call(m, dt / k); };
            m.cast(h, { ...[shots.earth, shots.fire, shots.water][i % 3], n: 1 }, f); await until(() => w.hp < full, 1.2); m.update = u;
            if (w.hp < full) worn++; harm += hp - f.c.hp;
        }
        ok(worn === all && !harm, `at ${hz} frames a second a stone wall is worn by every shot it stops (${worn} of ${all}, ${harm.toFixed(0)} harm)`);
    }
    { const r = await at(WALL.earth, { ...mv('earth', 'side', 'toward'), dmg: 60 }); ok(!r.stands || r.w.broken, 'enough of it, and a stone wall breaks'); }
    { const r = await at(WALL.fire, shots.earth); ok(r.hot && r.hurt > 0, `a stone through a wall of fire comes out red hot (${r.hurt.toFixed(0)} harm)`); }
    { const r = await at(WALL.fire, shots.water); ok(r.wore > 0 && r.q.clash?.includes('steam'), 'water on a wall of fire: steam, and less of a wall'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(f, WALL.air, h); await W(0.35); const v0 = L.hero; m.cast(h, { ...shots.fire, n: 1 }, f); await until(() => m.shots.some(s => s.by === f), 1.2); ok(m.shots.some(s => s.by === f) || m.tales.some(q => q.clash), 'a crosswind turns a ball of fire back at whoever threw it'); }
    // Waves, rushes, zones, guards.
    { const { h, f } = await fresh({ gap: 12, litter: false }), n = m.clashes.n; m.cast(h, mv('water', 'up', 'toward'), f); m.cast(f, mv('fire', 'side', 'toward'), h); ok(await until(() => m.clashes.n > n, 1.6), 'a tide and a wheel of fire meet in the middle'); }
    { const { h, f } = await fresh({ gap: 7, litter: false }), n = m.clashes.n; m.cast(h, mv('earth', 'tap', 'toward'), f); m.cast(f, mv('water', 'side', 'toward'), h); ok(await until(() => m.clashes.n > n, 1), 'two people rushing each other collide'); }
    // One slow frame can carry them from out of reach to face to face: whoever is looked at first, they meet.
    { let met = 0; for (let k = 0; k < 3; k++) { const { h, f } = await fresh({ gap: 9, litter: false }), n = m.clashes.n; m.cast(h, mv('earth', 'tap', 'toward'), f); m.cast(f, mv('water', 'side', 'toward'), h); await until(() => h.rush && f.rush, 1); put(f, h.body.position.x, h.body.position.z - 1.7); if (h.rush) m._rushing(h, 0.001); if (m.clashes.n > n || await until(() => m.clashes.n > n, 0.1)) met++; } ok(met === 3, `…and at whatever frame rate (${met} of 3)`); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.cast(f, mv('fire', 'circle', 'still'), h); await until(() => m.zones.length, 1); await W(0.2); const z = m.zones[0]; m.cast(h, { ...mv('water', 'circle', 'toward'), freeze: 0, el: 'water', r: 4 }, f); await until(() => z.met || !m.zones.includes(z), 1); ok(z && (z.met || !m.zones.includes(z)), 'water puts a ring of fire out'); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.zone(f, { ...mv('water', 'circle', 'back'), secs: 6 }, 0, 0); await W(0.3); const z = m.zones[0]; m.cast(h, mv('air', 'tap', 'air'), f); await until(() => z.met, 0.6); ok(z.met, 'wind clears a mist'); }
    { const { h, f } = await fresh({ gap: 6, litter: false }); m.cast(f, mv('earth', 'circle', 'back'), h); await W(0.4); const n = m.guards[0]?.n; m.cast(h, shots.fire, f); await W(0.7); ok(m.guards[0] && m.guards[0].n < n, `a blow knocks stones off stone armour (${n} → ${m.guards[0]?.n})`); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.cast(h, mv('water', 'tap', 'still'), f); await until(() => m.M.pools.length, 1.2); const q = m.M.pools[0]; m.cast(h, shots.fire, f); await until(() => q.t > q.life * 0.7, 1.2); ok(q && q.t > q.life * 0.7, 'fire boils off the puddle water left'); }
    // The place itself.
    { const { h, f } = await fresh({ gap: 10, litter: false }); const c = E.works.raise({ x: 0, z: 0 }, 'player'); c.want = 1.8; await W(0.7); const hp = f.c.hp; m.cast(h, { ...mv('fire', 'side', 'toward'), round: 0 }, f); await W(1.4); ok(f.c.hp === hp && c.worn > 0, `a raised column stops a wheel of fire that runs into it (${(hp - f.c.hp).toFixed(0)} harm, the column ${Math.round(c.worn || 0)} the worse)`); E.works._sink(c); }
    // Swept, as a thumb sends it, it comes in from the side (D-038): round what stands in the middle.
    { const hurt = []; for (const way of [1, -1]) { const { h, f } = await fresh({ gap: 10, litter: false }); const c = E.works.raise({ x: 0, z: 0 }, 'player'); c.want = 1.8; await W(0.7); const hp = f.c.hp; m.cast(h, mv('fire', 'side', 'toward'), f, { way }); await W(1.4); hurt.push(+(hp - f.c.hp).toFixed(0)); E.works._sink(c); await W(0.5); } ok(hurt.every(d => d > 0), `and swept in from either side, it comes round one (${hurt} harm)`); }
    return out;
}

async function wall() {
    const out = [], ok = (c, s) => out.push([!!c, s]);
    const stone = mv('earth', 'up', 'back'), fire = mv('fire', 'up', 'back');
    const T5 = [[stone, mv('water', 'side', 'still')], [stone, mv('earth', 'tap', 'still')], [stone, mv('air', 'tap', 'air')], [stone, mv('fire', 'tap', 'still')], [fire, mv('air', 'tap', 'air')], [fire, mv('water', 'tap', 'still')]];
    for (const [a, b] of T5) {
        const { h, f } = await fresh({ gap: 7 });
        m.cast(h, a, f); await W(0.5);
        const w = m.walls[0], H = w.H, hp = f.c.hp;
        m.cast(h, b, f); const q = m.tales[m.tales.length - 1], name = D.THROUGH[`${a.el}+${b.el}`].name;
        const slab = await until(() => m.shots.some(s => s.slab), 0.5);
        await W(1.4);
        const half = m.walls.includes(w) && w.H < H;
        const cut = a === stone && (b.el === 'water' || b.el === 'fire');
        ok(q.clash?.includes(name) && f.c.hp < hp && (!cut || (slab && half)), `your ${a.el} wall, then ${b.el}: ${q.clash?.join() || 'nothing'}, ${(hp - f.c.hp).toFixed(0)} harm${cut ? `; the top half ${slab ? 'flies' : 'stays'}, the bottom half ${half ? 'stands' : 'is gone'}` : ''}`);
    }
    // A shot answered in kind, or by wind.
    for (const [s, a, want] of [['earth', 'earth', 'caught and thrown back'], ['water', 'water', 'led round and sent back'], ['fire', 'fire', 'taken in'], ['fire', 'air', 'blown back'], ['earth', 'air', null]]) {
        const { h, f } = await fresh({ gap: 10, litter: false }), hp = f.c.hp;
        m.cast(f, { ...mv(s, 'tap', 'still'), n: 1 }, h);
        await onFrame(() => m.shots.some(q => q.by === f && q.t > 0 && q.p.distanceTo(h.at(q.p.clone())) < 6), () => m.cast(h, { ...mv(a, 'tap', 'still'), n: 1 }, f)); const q = m.tales[m.tales.length - 1];
        await W(1);
        ok(q.clash && (!want || q.clash.includes(want)) && f.c.hp < hp, `${s} thrown at you, ${a} in answer: ${q.clash?.[0] || 'nothing'} (${(hp - f.c.hp).toFixed(0)} harm to them)`);
    }
    return out;
}

async function hands() {
    const out = [], ok = (c, s) => out.push([!!c, s]), G = E, H = L.hands;
    const cam = () => { L.target = null; G.cam.update = () => { const c = G.cam.cam, y = Ground.height(0, 0), p = L.hero.body.position; c.position.set(p.x + 1.2, y + 2.6, p.z + 5); c.lookAt(0, y + 1.2, p.z - 6); }; };
    const come = async (el, gap = 11) => { const { h, f } = await fresh({ gap, litter: false }); cam(); await W(0.05); m.cast(f, { ...mv(el, 'tap', 'still'), n: 1 }, h); await until(() => m.shots.some(q => q.t > 0.05), 1); return { h, f, s: m.shots.find(q => q.by === f) }; };
    // A finger on it, through the game's own input.
    for (const el of ['earth', 'fire', 'water']) {
        const { f, s } = await come(el), q = H._screen(s.p), took = L.press(q.x, q.y), held = G.channel.held?.entry, hp = f.c.hp;
        const right = held && (el === 'earth' ? held.data.pulled : el === 'fire' ? held.data.fireball : held.data.waterOrb);
        ok(took && right && !m.shots.includes(s), `a ${el === 'earth' ? 'stone' : 'ball of ' + el} thrown at you, touched in the air, is in your hand`);
        if (held) { await W(0.15); const p = held.body.position, d = f.at(new G.THREE.Vector3()).sub(new G.THREE.Vector3(p.x, p.y, p.z)); const D2 = d.length(); d.normalize(); if (el !== 'fire') d.y += D2 * 0.0085; G.channel.throwEntry(held, d.normalize(), 24, el); G.channel.let(); L.passing = false; G.intent._cancel(); await W(0.7); ok(hp - f.c.hp > 5, `…and thrown back, it hurts (${(hp - f.c.hp).toFixed(0)})`); }
    }
    { const { h, f, s } = await come('fire'); G.air.gust(new G.THREE.Vector3(0, 0.02, -1)); await W(0.05); ok(s.by === h || s.dead, 'your gust turns a ball of fire back'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(h, mv('earth', 'up', 'back'), f); await W(0.5); const w = m.walls[0], q = H._screen(new G.THREE.Vector3(w.x, w.y + 1, w.z)); L.press(q.x, q.y); L.release({ flick: true, vx: 0, vy: -1500, x: q.x, y: q.y - 90, x0: q.x, y0: q.y, ms: 90 }); const slab = m.shots.find(s => s.slab), hp = f.c.hp, up = w.H; await W(1.3); ok(slab && f.c.hp < hp && up < 1.5, `flick your wall: its top half goes at them (${(hp - f.c.hp).toFixed(0)} harm)`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('fire', 'up', 'back'), h); await W(0.4); const w = m.walls[0], hp = w.hp, orb = G.water._makeOrb(new G.THREE.Vector3(w.x, w.y + 1.2, w.z + 2.5)); G.channel.throwEntry(orb.entry, new G.THREE.Vector3(0, 0.05, -1), 20, 'water'); await W(0.4); ok(w.hp < hp, `an orb of yours on their wall of fire (${hp.toFixed(0)} → ${w.hp.toFixed(0)})`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('earth', 'up', 'back'), h); await W(0.4); const w = m.walls[0], hp = w.hp, s = G.works.pull({ x: 0, z: 1 }); s.entry.body.position.y += 1; G.channel.throwEntry(s.entry, new G.THREE.Vector3(0, 0.02, -1), 24, 'earth'); await W(0.5); ok(w.hp < hp, `a stone you throw cracks their wall (${hp.toFixed(0)} → ${w.hp.toFixed(0)})`); }
    {   // It strikes and is thrown back between two looks, up to two steps of its flight after the first (a frame can hold none, and the next two).
        const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('earth', 'up', 'back'), h); await W(0.5);
        const w = m.walls[0], s = G.works.pull({ x: 0, z: 1 }), b = s.entry.body, y = b.position.y + 1, wore = [];
        G.channel.throwEntry(s.entry, new G.THREE.Vector3(0, 0, -1), 24, 'earth');
        for (let i = 0; i < 9; i++) {
            const hp = w.hp, face = w.z + 0.27 + s.entry.data.radius;
            H.met.delete(s.entry); b.position.set(0, y, face + i * 0.1); b.velocity.set(0, 0, -24); H._mark(s.entry);
            b.position.set(0, y, face); b.velocity.set(0, 0, 2.4); H._flying(s.entry, 1 / 60); wore.push(Math.round(hp - w.hp));
        }
        ok(wore.every(x => x > 0), `…and when it strikes and bounces between two looks (${wore.join(', ')} off it)`);
    }
    // The same in one slow frame: it has struck the wall and lost its speed before anyone looked.
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('earth', 'up', 'back'), h); await W(0.5); const w = m.walls[0], hp = w.hp, s = G.works.pull({ x: 0, z: 1 }), b = s.entry.body, side = Math.sign((h.body.position.x - w.x) * w.d.x + (h.body.position.z - w.z) * w.d.z), d = new G.THREE.Vector3(-w.d.x * side, 0, -w.d.z * side);
      b.position.set(w.x - d.x * 1.3, w.y + 1, w.z - d.z * 1.3); G.channel.throwEntry(s.entry, d, 24, 'earth'); b.velocity.set(-d.x, 0, -d.z); H.update(0.1); ok(w.hp < hp, `\u2026and does so when all of it happens between two frames (${hp.toFixed(0)} \u2192 ${w.hp.toFixed(0)})`); }
    { const { f, s } = await come('earth'), k = G.works.pull({ x: 0, z: 4 }), b = k.entry.body; b.position.set(s.p.x, s.p.y, s.p.z + 2.5); G.channel.throwEntry(k.entry, new G.THREE.Vector3(0, 0.02, -1), 18, 'earth'); await W(0.25); ok(s.dead || !m.shots.includes(s) || s.mv.dmg < mv('earth', 'tap', 'still').dmg, 'a stone you throw meets one of theirs in the air'); }
    {   // Water comes from the gourd at the hip, through the hand: never out of the chest.
        const { h, f } = await fresh({ gap: 6, litter: false }), V = () => new E.THREE.Vector3(), tube = L.moves.M.tube;
        let rope = null; L.moves.M.tube = function (k, s, at, w) { if (k.description === 'whip') rope = at; return tube.call(this, k, s, at, w); };
        const pond = L.moves.story.near(h, 'water'); L.moves._lash(h, { ...mv('water', 'side', 'still'), el: 'water', tale: null }, f); L.moves.M.tube = tube;
        const from = rope(0, 0.3, V()).distanceTo(pond ? pond.p : h.flask(V())), palm = Math.min(...[0.17, 0.19, 0.2, 0.21, 0.23].map(u => rope(u, 0.3, V()).distanceTo(h.hand(V())))), chest = rope(0, 0.3, V()).distanceTo(h.at(V()));
        ok(!pond && from < 0.02 && palm < 0.12 && chest > 0.25, `the whip pours from the gourd at the hip (${from.toFixed(2)} m off it), through the hand (${palm.toFixed(2)} m)`);
    }
    return out;
}

async function power() {
    const out = [], ok = (c, s) => out.push([!!c, s]), P = D.POWER;
    L.set.power = 'rising';
    const { h, f } = await fresh({ litter: false });
    const worth = () => m.power(h, 'fire'), a = worth();
    m.hit(h, f, P.at[1] + 1, 'fire', {}); const b = worth(); m.hit(h, f, P.at[2], 'fire', {}); const c = worth();
    ok(a === P.worth[0] && b === P.worth[1] && c === P.worth[2], `harm that lands makes a fighter stronger: ${a} → ${b} → ${c}`);
    ok(m.power(h, 'water') === c, '…in all they do');
    m.cast(h, mv('fire', 'tap', 'still'), f); await until(() => m.shots.length, 0.5); const s = m.shots[m.shots.length - 1], one = mv('fire', 'tap', 'still');
    ok(s.mv.dmg > one.dmg * 1.35 && s.mv.r > one.r, `the same move: ${one.dmg} harm → ${s.mv.dmg.toFixed(0)}, ${one.r} m → ${s.mv.r.toFixed(2)} m`);
    L.set.hurt = 'on'; m.hit(f, h, P.at[1] / (f.dmgK ?? 1) + 1, 'earth', {}); L.set.hurt = 'off'; ok(m.power(f, 'earth') > 1, 'the ones you fight grow by the same rule');
    L.start(); await W(0.1); ok(m.power(L.hero, 'fire') === P.worth[0], 'a new round starts them all from the first');
    L.set.power = 'three'; ok(m.power(L.hero, 'air') === P.worth[2], 'or set it: everyone at the third');
    L.set.power = 'one';
    { const { h, f } = await fresh({ litter: false }), p = h.body.position; m.M.pool(p.x, p.z - 1, 1); await W(0.2); const src = m.story.near(h, 'water'); ok(src && m.power(h, 'water', src) > 1, `water close by is what it's drawn from, and adds to it (${src?.what})`); }
    return out;
}

// Everything that comes down on somebody: rain, and dives. (Fire Rain comes down between the two of them: a curtain, below.)
var _falls = `Object.values(D.MOVES).flatMap(e => Object.values(e).flatMap(k => Object.values(k))).filter(q => (q.kind === 'rain' && !q.curtain) || q.dive || q.then?.dive)`;

async function time() {
    const out = [], ok = (c, s) => out.push([!!c, s]), T_ = await import('/src/training/Tempo.js');
    // As fast as a thumb can go, for five seconds.
    const mash = async k => { const { h } = await fresh({ gap: 9, litter: false }); let n = 0, tries = 0; const cast = m.cast.bind(m); m.cast = (by, ...a) => { if (by === h) n++; return cast(by, ...a); }; const t = T(); while (T() - t < 5) { L.motion(k); tries++; await new Promise(r => setTimeout(r, 20)); } m.cast = cast; return { n, tries, breath: h.breath, winded: h.winded }; };
    const tap = await mash('tap'), up = await mash('up');
    ok(tap.n >= 4 && tap.n <= 9 && tap.tries > tap.n * 3, `tapping without stopping for 5 s: ${tap.tries} tries, ${tap.n} moves`);
    ok(up.n < tap.n + 1, `heavier moves come slower (${up.n})`);
    { const { h, f } = await fresh({ gap: 9, litter: false }); const mvv = mv('water', 'up', 'toward'); m.cast(h, mvv, f); const now = m.waves.length; const t = T(); await until(() => m.waves.length, 1); ok(!now && T() - t > 0.25, `a wave is gathered before it goes (${(T() - t).toFixed(2)} s)`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(h, mv('earth', 'side', 'toward'), f); await W(0.1); m.hit(f, h, 15, 'fire', {}); await W(0.6); ok(!h.casting && !m.waves.length, 'struck hard while making it, it is lost'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(h, mv('earth', 'side', 'toward'), f); await W(0.1); m.hit(f, h, 3, 'fire', {}); ok(await until(() => m.waves.length, 0.8), '…a light blow is not enough'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); for (let i = 0; i < 9; i++) T_.breathe(h, 0.2); const w = h.winded, a = T_.takes(mv('fire', 'tap', 'still'), h), b = T_.takes(mv('fire', 'tap', 'still'), {}); ok(w && a.wind > b.wind && a.rest > b.rest, `out of breath, the same move takes longer (${(b.wind + b.rest).toFixed(2)} → ${(a.wind + a.rest).toFixed(2)} s)`); await W(2.2); ok(!h.winded && h.breath > 0.35, `…and it comes back (${h.breath.toFixed(2)} after 2 s)`); }
    { const { h } = await fresh({ gap: 9, litter: false }); L.startHold('tap'); const on = !!L.holdOn, t = T(); await until(() => !L.holdOn, 6); ok(on && !L.holdOn && T() - t > 2 && T() - t < 5, `a held jet lasts as long as the breath (${(T() - t).toFixed(1)} s)`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); L.target = null; const d = new E.THREE.Vector3(0, 0, -1); E.air.gust(d); const a = h.breath; for (let i = 0; i < 6; i++) E.air.gust(d); const r = { flick: true, vx: 0, vy: -1000 }; L.hands.feeble(r); ok(a < 1 && h.winded && r.vy > -600, `by hand too: a gust uses breath (${a.toFixed(2)} left), and without it a flick has half its force`); }
    // Bots, by the same clock.
    { Object.assign(L.set, { opponent: 'duel', skill: 'hard' }); L.start(); L.target = null; const f = L.fighters.find(q => !q.hero), at = []; const cast = m.cast.bind(m); m.cast = (by, q, ...a) => { if (by === f) at.push(T()); return cast(by, q, ...a); }; E.vitals.invulnerable = true; await W(9); m.cast = cast; E.vitals.invulnerable = false; L.set.opponent = 'partners'; const gap = Math.min(...at.slice(1).map((t, i) => t - at[i])); ok(at.length > 2 && gap > 0.4, `the hardest bot is held to it: ${at.length} moves in 9 s, never closer than ${gap.toFixed(2)} s`); }
    return out;
}

async function above() {
    const out = [], ok = (c, s) => out.push([!!c, s]), falls = eval(window.__falls);
    const cover = { 'a stone wall': mv('earth', 'up', 'back'), 'a wall of fire': mv('fire', 'up', 'back'), 'a crosswind': mv('air', 'side', 'back'), 'stone armour': mv('earth', 'circle', 'back'), 'a water shield': mv('water', 'side', 'back') };
    // What the faller did, said only when a check fails.
    let log = [];
    { const n = (o, k, f) => { const was = o[k]; o[k] = function (...a) { f(...a); return was.apply(this, a); }; };
      n(m, '_burst', (by, q) => log.push(`${T().toFixed(2)} burst${q.fell ? ' fell' : ''} at ${by.height.toFixed(1)}`)); n(m, 'lose', by => log.push(`${T().toFixed(2)} ${by.name} loses it`));
      n(E.vitals, 'hurt', (d, el) => log.push(`${T().toFixed(2)} you are hurt ${(+d).toFixed(1)} ${el} (health ${E.vitals.health.toFixed(0)})`)); n(L, 'start', () => log.push(`${T().toFixed(2)} a new round`)); }
    const drop = async (what, under) => {
        const { h, f } = await fresh({ gap: 8, litter: false, up: 0 });
        if (what.dive || what.then?.dive) put(f, 0.3, 2.6, 4.2);
        f.body.velocity.set(0, 0, 0);
        const hp0 = E.vitals.health = 100; E.vitals.invulnerable = false; L.blocked = null;
        if (under) { m.cast(h, under, f); await W(0.12); }
        log = [`${T().toFixed(2)} cast at ${f.height.toFixed(1)}, ready ${f.ready}, held ${f.held?.kind}`];
        m.cast(f, what.then?.dive ? { ...what.then, dive: true } : what, h);
        let frames = 0, low = hp0, roof = false; const t = T(); while (T() - t < 1.9) { low = Math.min(low, E.vitals.health); roof ||= m.walls.some(w => w.roof > 0.9); frames++; await new Promise(r => setTimeout(r, 5)); }
        E.vitals.invulnerable = true; E.vitals.health = 100;
        const p = f.body.position, q = h.body.position; log.push(`${T().toFixed(2)} end: ${frames} looks, them ${[p.x, p.y, p.z].map(v => v.toFixed(1))} alive ${f.alive}, you ${[q.x, q.y, q.z].map(v => v.toFixed(1))}`);
        return { harm: hp0 - low, roof, blocked: L.blocked, log: log.join('; ') };
    };
    for (const what of falls) {
        // Rain scatters: the open floor is given two goes, and the harder one counts.
        const goes = [await drop(what, null)]; if (what.kind === 'rain') goes.push(await drop(what, null));
        const bare = goes.sort((a, b) => b.harm - a.harm)[0], r = [];
        for (const [n, under] of Object.entries(cover)) { const q = await drop(what, under); r.push([n, q]); }
        const less = r.filter(([, q]) => q.harm < bare.harm * 0.75);
        const good = bare.harm > 0 && r[0][1].harm === 0 && less.length >= 4;
        ok(good, `${what.name} from above: ${bare.harm.toFixed(0)} harm in the open; under ${r.map(([n, q]) => `${n} ${q.harm.toFixed(0)}`).join(', ')}${good ? '' : ` [open: ${bare.log}] [${r.map(([n, q]) => `${n}: ${q.log}`).join('] [')}]`}`);
    }
    // A blow's stopped moment (a frame of next to nothing), and then a long frame: still falling, not landed.
    { const { h, f } = await fresh({ gap: 8, litter: false }); put(f, 0.3, 2.6, 4.2); f.body.velocity.set(0, 0, 0); m.dives.length = 0; m.dives.push({ by: f, mv: falls.find(q => q.dive), t: 0, y: f.body.position.y }); m.before(0.006); m.before(0.1); ok(m.dives.some(d => d.by === f), 'a stopped moment and then a slow frame do not end a dive in mid-air'); m.dives.length = 0; }
    // Late: they are already on the way down when the wall comes up.
    { const { h, f } = await fresh({ gap: 8, litter: false }); put(f, 0.3, 2.6, 4.2); f.body.velocity.set(0, 0, 0); E.vitals.invulnerable = false; E.vitals.health = 100; m.cast(h, cover['a stone wall'], f); m.cast(f, falls.find(q => q.dive && q.el !== 'fire' && q.name === 'Earth Slam'), h); await W(1.2); const harm = 100 - E.vitals.health, down = h.held?.kind; E.vitals.invulnerable = true; E.vitals.health = 100; ok(!harm && !down, `a wall raised in the same moment as the dive still takes it (${harm.toFixed(0)} harm)`); }
    // The curtain of fire: whoever stands back is not touched, whoever walks into it burns, and what is thrown through it is worn or stopped.
    { const walk = async into => { const { h, f } = await fresh({ gap: 8, litter: false }), a = f.c.hp; m.cast(h, mv('fire', 'down', 'back'), f); await until(() => m.veils.length, 1.5); const v = m.veils[0]; for (let t = T(); v && T() - t < 1.9;) { if (into) { f.body.position.x = v.x; f.body.position.z = v.z; } await new Promise(r => setTimeout(r, 5)); } return v ? a - f.c.hp : -1; }; const back = await walk(false), into = await walk(true); ok(back === 0 && into > 10, `Fire Rain is a curtain: ${back.toFixed(0)} harm to whoever stands back, ${into.toFixed(0)} to whoever walks in`); }
    { const shot = async under => { const { h, f } = await fresh({ gap: 8, litter: false }); E.vitals.invulnerable = false; E.vitals.health = 100; if (under) { m.cast(h, mv('fire', 'down', 'back'), f); await until(() => m.veils.length, 1.5); await W(0.25); } m.cast(f, mv('water', 'tap', 'still'), h); await W(1.2); const d = 100 - E.vitals.health; E.vitals.invulnerable = true; E.vitals.health = 100; return d; }; const open = await shot(false), under = await shot(true); ok(open > 0 && under < open, `a Water Bolt through the curtain does less (${open.toFixed(0)} in the open, ${under.toFixed(0)} through it)`); }
    // Up to meet it.
    for (const [el, what] of [['fire', mv('water', 'down', 'air')], ['earth', mv('fire', 'down', 'still')], ['water', mv('fire', 'down', 'still')], ['air', mv('fire', 'down', 'still')]]) {
        const { h, f } = await fresh({ gap: 8, litter: false }); let met = null; const on = L.onMeet; L.onMeet = (q, a, d) => { if (q === h) met = [a.name, d]; };
        m.cast(f, what, h); await until(() => m.above.over(h), 1.5); m.cast(h, mv(el, 'tap', 'still'), f); await W(1); L.onMeet = on;
        ok(met, `${what.name} falling on you, met in the air by ${mv(el, 'tap', 'still').name}: ${met ? (met[1] ? 'stopped' : 'weakened') : 'missed'}`);
    }
    { const { h, f } = await fresh({ gap: 8, litter: false }); put(f, 0, 2, 4.5); m.cast(f, mv('earth', 'circle', 'still').dive ? mv('earth', 'circle', 'still') : { ...mv('earth', 'circle', 'still'), dive: true }, h); await until(() => m.dives.length, 0.6); m.hit(h, f, 12, 'fire', {}); ok(!m.dives.length, 'struck on the way down, a diver falls'); }
    return out;
}

async function states() {
    const out = [], ok = (c, s) => out.push([!!c, s]), S = m.states, freeze = mv('water', 'circle', 'still'), ice = () => m.M.mesh.ice.count;
    // You, in ice: by somebody else's move.
    { const { h, f } = await fresh({ gap: 3, litter: false }), P = E.player; m.cast(f, { ...D.COMBOS['air+water'], kind: 'burst', el: 'water', r: 5, freeze: 2.2, dmg: 3 }, h); await until(() => h.held, 1); const p0 = { ...h.body.position }, t = T();
      await W(0.45); const coat = ice(), rig = P.rig.shoulder[0].rotation.x; E.input.stick.x = 1; E.input.stick.y = 1; const c0 = m.casts, q = L.motion('circle'); await W(0.3); const moved = Math.hypot(h.body.position.x - p0.x, h.body.position.z - p0.z), still = P.rig.shoulder[0].rotation.x === rig, veil = document.querySelector('.tr-veil').dataset.of;
      E.input.stick.x = E.input.stick.y = 0; const kind = h.held?.kind; await until(() => !h.held, 4); const secs = T() - t;
      ok(kind === 'frozen' && coat >= 14 && moved < 0.15 && !q && m.casts === c0 && still && veil === 'ice', `frozen, you are covered (${coat} pieces of ice), cannot walk (${moved.toFixed(2)} m), cast or so much as move an arm`);
      ok(secs > 1.6 && secs < 3, `…for ${secs.toFixed(1)} s`); ok(m.M.loose.some(c => c.ice), '…and it breaks off you in pieces'); ok(!S.hold(h, 'frozen', 2), '…and you cannot be frozen again at once'); E.input.stick.x = 1; const x = h.body.position.x; await W(0.5); E.input.stick.x = 0; ok(Math.hypot(h.body.position.x - x, h.body.position.z - p0.z) > 0.4, '…then you walk'); }
    // Ice underfoot: as slippery on a fast phone as on a slow one.
    { const { h } = await fresh({ gap: 8, litter: false }), pool = m.M.poolAt, v = h.body.velocity, run = hz => { h.slip = null; v.set(0, 0, 0); S.before(1 / hz); for (let i = 0; i < hz / 2; i++) { v.x += 28 / hz; S.before(1 / hz); } const got = v.x; h.slip = null; v.set(0, 0, 0); return got; };
      m.M.poolAt = () => ({ kind: 'ice' }); const [slow, fast] = [run(12), run(60)]; m.M.poolAt = pool;
      ok(Math.abs(slow - fast) < 0.1 && fast > 1.5 && fast < 4, `on ice you get going slowly, and as slowly at 12 frames a second (${slow.toFixed(1)} m/s after half a second) as at 60 (${fast.toFixed(1)})`); }
    { const { h } = await fresh({ litter: false }); S.hold(h, 'frozen', 2.4); const t = T(), u = m.update; let at = -1, taps = 0; m.update = dt => { u.call(m, dt); if (h.held && T() - at >= 0.14) { at = T(); taps++; L.motion('up'); } };          // from the frames themselves: a busy machine's timers come late, and then nobody is tapping
      await until(() => !h.held, 3); m.update = u; ok(T() - t < 1.6, `without fire or water, fighting it gets you out sooner (${(T() - t).toFixed(1)} s, ${taps} taps)`); }
    // Out by your own element: Fire's motion melts it, Water's bends it off and throws it; Air's does neither.
    for (const [m0, how] of [['tap', 'melted'], ['side', 'bent'], ['circle', null]]) {
        const { h, f } = await fresh({ gap: how === 'bent' ? 16 : 6, litter: false }), said = []; const free = L.onFree; L.onFree = (g, k, w) => { if (g === h) said.push(w); return free.call(L, g, k, w); };
        S.hold(h, 'frozen', 2.4); await W(0.3); const t = T(), hp = f.c.hp; L.motion(m0); await until(() => !h.held, 3); const secs = T() - t; await W(1.2); L.onFree = free;
        if (how) ok(said[0] === how && secs < 0.75, `${m0} in the ice: ${said[0]} in ${secs.toFixed(2)} s`); else ok(secs > 1.2, `${m0} in the ice only cracks it (${secs.toFixed(1)} s)`);
        if (how === 'bent') ok(hp - f.c.hp > 2, `what you bend off flies at them (${(hp - f.c.hp).toFixed(1)})`); else if (how) ok(h.wetT > 2, 'melted, you are left dripping');
    }
    { const { h } = await fresh({ litter: false }); h.breath = 0; h.winded = true; S.hold(h, 'frozen', 2.4); await W(0.1); h.winded = true; const t = T(); L.motion('tap'); await until(() => !h.held, 3); ok(T() - t > 0.6 && T() - t < 1.3, `out of breath, it takes longer (${(T() - t).toFixed(2)} s)`); }
    { const { h, f } = await fresh({ litter: false }); S.hold(f, 'frozen', 2.6); await W(0.3); m.hit(h, f, 6, 'fire', {}); ok(!f.held && f.wetT > 3, 'fire melts it, and leaves them soaked'); }
    { const { h, f } = await fresh({ litter: false }); S.hold(f, 'frozen', 2.6); await W(0.3); const hp = f.c.hp; m.hit(h, f, 20, 'earth', {}); ok(!f.held && hp - f.c.hp > 20 && m.M.loose.filter(c => c.ice).length > 12, `a stone shatters it, and hurts more for it (${(hp - f.c.hp).toFixed(0)} of 20)`); }
    { const { h, f } = await fresh({ litter: false }); S.hold(f, 'frozen', 2.6); await W(0.2); const z = f.body.position.z; f.shove = { x: 0, z: -9, t: 0.2 }; await W(0.8); ok(f.held && Math.abs(f.body.position.z - z) > 2, `pushed, a block of ice slides (${Math.abs(f.body.position.z - z).toFixed(1)} m)`); }
    { const { h, f } = await fresh({ gap: 6, litter: false }); const sp = D.ELEMENTS.flatMap(e => Object.values(D.MOVES[e]).flatMap(k => Object.values(k))).find(q => q.chill); let n = 0; while (!f.held && n < 5) { m.hit(h, f, 5, 'water', { chill: sp.chill }); n++; await W(0.1); } ok(n >= 2 && f.held?.kind === 'frozen', `ice spears add up: frozen by the ${n}th, soaked ones sooner`); }
    // Wet, alight, muddy, baked.
    { const { h, f } = await fresh({ litter: false }); m.hit(h, f, 5, 'water', {}); await W(0.1); const film = ice(), hp = f.c.hp; m.hit(h, f, 10, 'fire', { burn: 3 }); ok(film >= 6 && hp - f.c.hp < 8 && !f.burn, `soaked, they shine with it, and fire takes badly (${(hp - f.c.hp).toFixed(0)} of 10)`); }
    { const { h, f } = await fresh({ litter: false }); m.hit(h, f, 5, 'fire', { burn: 5 }); const on = !!f.burn; m.M.pool(f.body.position.x, f.body.position.z, 1.5); await W(0.1); ok(on && !f.burn, 'alight, a puddle puts them out'); }
    { const { h, f } = await fresh({ litter: false }); f.mudT = 4; await W(0.1); const slow = f.slowT > 0; m.hit(h, f, 6, 'fire', {}); const k = f.held?.kind; ok(slow && k === 'clay', 'mud slows them; fire bakes it hard round them'); await until(() => !f.held, 3); ok(!f.held, '…and it cracks off'); f.heldT = 0; f.mudT = 4; m.hit(h, f, 3, 'water', {}); ok(!f.mudT, 'water washes mud off'); }
    // Off their feet.
    { const { h, f } = await fresh({ litter: false }), r = f.c.model.root; m.hit(h, f, 10, 'earth', { fells: 1, dir: { x: 0, y: 0, z: -1 } }); await W(0.35); const tilt = new E.THREE.Vector3(0, 1, 0).applyQuaternion(r.quaternion).y; await until(() => !f.held, 2); await W(0.1); const up = new E.THREE.Vector3(0, 1, 0).applyQuaternion(r.quaternion).y; ok(tilt < 0.3 && up > 0.98, `a boulder lays them on their back (${tilt.toFixed(2)}), and they get up (${up.toFixed(2)})`); }
    { const { h, f } = await fresh({ gap: 5, litter: false }), P = E.player; m.cast(f, mv('air', 'up', 'still').lifts ? mv('air', 'up', 'still') : D.ELEMENTS.flatMap(e => Object.values(D.MOVES[e]).flatMap(k => Object.values(k))).find(q => q.lifts), h); let low = 1; await until(() => h.held?.kind === 'tumble', 1.6); const on = h.held?.kind; const t = T(); while (h.held && T() - t < 3) { low = Math.min(low, new E.THREE.Vector3(0, 1, 0).applyQuaternion(P.rig.root.quaternion).y); await new Promise(r => setTimeout(r, 5)); } ok(on === 'tumble' && low < 0 && !h.held, `thrown up, you go over (${low.toFixed(2)}) and land`); }
    { const { h } = await fresh({ litter: false }); S.root(h, 2); const p = { ...h.body.position }; E.input.stick.x = 1; await W(0.5); const d = Math.hypot(h.body.position.x - p.x, h.body.position.z - p.z), can = h.ready; E.input.stick.x = 0; ok(d < 0.1 && can, `feet held in stone: you cannot walk (${d.toFixed(2)} m), but you can cast`); m.cast(h, mv('air', 'side', 'toward'), L.target); await W(0.4); ok(!h.rootT, '…and a dash tears them out'); }
    { const { h, f } = await fresh({ gap: 10, litter: false }); S.blind(h, 2, 'water'); await W(0.1); ok(document.querySelector('.tr-veil').dataset.of === 'steam', 'steam is over your eyes'); let off = 0; for (let i = 0; i < 20; i++) off += m._astray(h, new E.THREE.Vector3()).length() / 20; ok(off > 0.5, `…and you aim wide (${off.toFixed(1)} m)`); }
    { const { h, f } = await fresh({ litter: false }); S.hold(h, 'frozen', 2.5); S.hold(f, 'floored', 1); L.start(); await W(0.2); ok(L.fighters.every(q => !q.held) && !Object.hasOwn(E.player.anim, 'update'), 'a new round lets everybody go'); }
    return out;
}

// Up on each element, steered as a thumb would.
async function fall() {
    const out = [], ok = (c, s) => out.push([!!c, s]), r2 = v => +v.toFixed(2), was = L.mastery.n;
    const frame = () => new Promise(r => requestAnimationFrame(r));
    L.mastery.n = Object.fromEntries(Object.keys(was).map(k => [k, 0]));
    // Until they stand again: how long, how high, and how fast at the end.
    const land = async h => { const t = T(), q = { s: 0, top: h.height, v: 0, floated: false }; do { await frame(); q.top = Math.max(q.top, h.height); q.v = Math.max(q.v, -h.body.velocity.y); q.floated ||= E.glide.gliding; } while ((T() - t < 0.3 || h.height > 0.25) && T() - t < 9); q.s = r2(T() - t); q.top = r2(q.top); q.v = r2(q.v); return q; };
    const drops = {}, hops = {};
    for (const el of D.ELEMENTS) {
        const { h, f } = await fresh({ gap: 14, litter: false }); put(f, 14, -14); E.vitals.invulnerable = false; E.vitals.health = 100;
        h.used = el; put(h, 0, 0, 5); h.body.velocity.set(0, 0, 0);
        drops[el] = { ...await land(h), hp: Math.round(E.vitals.health) };
        h.used = el; h.body.velocity.y = 7; hops[el] = (await land(h)).s;
    }
    const fell = ['earth', 'fire', 'water'];
    ok(fell.every(e => drops[e].s < 1 && !drops[e].floated && drops[e].hp === 100) && drops.air.s > 1.8 && drops.air.floated, `five metres down: a drop with earth, fire and water, unhurt; a float with air (${JSON.stringify(drops)})`);
    ok(fell.every(e => hops[e] < 0.95) && hops.air > hops.earth + 0.3, `an ordinary jump is over in its own time, and longer with air (${JSON.stringify(hops)} s)`);
    // The moves that carry you up.
    const leaps = {};
    for (const [el, name] of [['earth', 'Stepping Stone'], ['water', 'Waterspout'], ['fire', 'Rocket Jump'], ['air', 'Wind Leap']]) {
        const { h, f } = await fresh({ gap: 14, litter: false }), mv = Object.values(D.MOVES[el]).flatMap(q => Object.values(q)).find(q => q.name === name); put(f, 14, -14); E.vitals.invulnerable = false; E.vitals.health = 100;
        m.cast(h, mv, f); await until(() => h.height > 1, 2); if (name === 'Stepping Stone') { await W(1); h.body.position.x += 2.5; }
        leaps[name] = { ...await land(h), hp: Math.round(E.vitals.health) };
    }
    ok(leaps['Stepping Stone'].s < 1 && leaps.Waterspout.s < 1.4 && leaps['Rocket Jump'].s < 1.6 && leaps['Wind Leap'].floated && Object.values(leaps).every(q => q.hp === 100), `off what lifted you, the same, and never hurt by it (${JSON.stringify(leaps)})`);
    // What you used last decides, on the way down too, and by hand as well.
    const { h, f } = await fresh({ gap: 14, litter: false }); put(f, 14, -14);
    h.used = 'air'; put(h, 0, 0, 7); await until(() => E.glide.gliding, 2); const up = E.glide.gliding; h.used = 'fire'; await W(0.15); const drop = !E.glide.gliding; await land(h);
    L.setLock?.('off'); h.used = 'earth'; put(h, 0, 0, 7); Object.assign(E.intent, { state: 'wind', element: 'air', blowing: false }); await W(0.1); const hand = h.used; E.intent.state = 'idle'; await W(0.5); const hold = E.glide.gliding;
    ok(up && drop && hand === 'air' && hold, `it follows the element in your hands, on the way down too (${JSON.stringify({ up, drop, hand, hold })})`);
    // Swung on the way up, at the top and on the way down: it goes where it was aimed, though they fall as they swing.
    const swung = {}, hit = L.onHit; let done = 0;
    L.onHit = function (by, to, dmg, o) { if (by.hero) done += dmg; return hit.call(this, by, to, dmg, o); };
    for (const [el, name] of [['fire', 'Fire Fan'], ['water', 'Water Sickle']]) for (const wait of [0.1, 0.25, 0.4]) {
        const { h, f } = await fresh({ gap: 4, litter: false }), mv = Object.values(D.MOVES[el]).flatMap(q => Object.values(q)).find(q => q.name === name);
        h.used = el; h.body.velocity.y = 7; await W(wait); done = 0; m.cast(h, mv, f); await W(1.1); (swung[name] ||= []).push(r2(done));
    }
    L.onHit = hit;
    ok(Object.values(swung).flat().every(d => d > 1.5), `a sweep out of a jump hits, whenever in the jump it is swung (${JSON.stringify(swung)})`);
    L.mastery.n = was;
    return out;
}

async function ride() {
    const out = [], ok = (c, s) => out.push([!!c, s]), far = {}, stick = v => { E.input.moveVector = () => v || { x: 0, y: 0, run: 0 }; }, r2 = v => +v.toFixed(2), was = L.mastery.n;
    const frame = () => new Promise(r => requestAnimationFrame(r)), sp = h => Math.hypot(h.body.velocity.x, h.body.velocity.z);
    L.mastery.n = Object.fromEntries(Object.keys(was).map(k => [k, 0]));
    // `lift` for `s`, every frame; the most and least of what it did.
    const go = async (h, s, lift) => { const t = T(), q = { hi: 0, lo: 99, v: 0 }; while (T() - t < s && h.ride) { h.ride.lift = lift; await frame(); q.hi = Math.max(q.hi, h.height); q.lo = Math.min(q.lo, h.height); q.v = Math.max(q.v, sp(h)); } return q; };
    for (const el of D.ELEMENTS) {
        const { h, f } = await fresh({ gap: 14, litter: false }), R = D.RIDES[el]; put(f, 14, -14); E.vitals.invulnerable = false; E.vitals.health = 100; stick({ x: 0.7, y: 0.7, run: 1 });
        const r = L.startRide(el), x0 = h.body.position.x, z0 = h.body.position.z, b0 = h.breath, up = await go(h, 1.3, 1), along = Math.hypot(h.body.position.x - x0, h.body.position.z - z0), used = b0 - h.breath;
        // The stick let go: how far it runs on.
        stick(null); const v0 = sp(h); await go(h, 0.35, 0); const kept = sp(h) / v0;
        const down = await go(h, 1.2, -1), on = !!h.ride;
        L.moves.rides.off(h, 'let'); await W(1.4);
        far[el] = { hi: r2(up.hi), v: r2(up.v), kept: r2(kept), used: r2(used) };
        ok(r && on && up.hi > 2.4 && up.hi < R.top + 1.8 && along > 4 && down.lo < 1.8 && !h.ride && h.height < (el === 'air' ? 6 : 0.4) && E.vitals.health > 99, `${R.name}: up ${r2(up.hi)} m, ${r2(along)} m along at ${r2(up.v)} m/s, down to ${r2(down.lo)}, and off it unhurt`);
        E.vitals.health = 100;
    }
    ok(far.water.kept < far.earth.kept - 0.2 && far.fire.v > far.earth.v && far.fire.used > far.air.used * 1.3, `no two go alike: water stops at once, stone runs on, fire is quick and dear (${JSON.stringify(far)})`);
    // In the way of each.
    for (const el of D.ELEMENTS) {
        const { h, f } = await fresh({ gap: el === 'water' || el === 'fire' ? 5 : 9, litter: false }), hp = f.c.hp; stick(null); L.startRide(el); f.c.fighter.shove = null;
        let hit = false; const over = ['water', 'fire'].includes(el), t = T(), before = L.before; L.before = function (dt) { const r = h.ride; if (r) { before.call(this, dt); } else before.call(this, dt); };
        const mv = L.moves.rides._go; L.moves.rides._go = function (q, r, dt) { if (q === h) { const p = f.body.position, o = h.body.position, d = Math.hypot(p.x - o.x, p.z - o.z) || 1; r.steer = { x: (p.x - o.x) / Math.max(1, d), z: (p.z - o.z) / Math.max(1, d) }; r.lift = over ? (h.height < 1.6 ? 1 : h.height > 2.2 ? -0.5 : 0) : -0.5; } mv.call(this, q, r, dt); };
        await until(() => (hit = f.c.hp < hp - 2), 4); delete L.moves.rides._go; L.before = before;
        ok(hit, `${D.RIDES[el].name} ${over ? 'over somebody' : 'into somebody'} hurts them (${r2(hp - f.c.hp)}, ${r2(T() - t)} s)`); L.letGo();
    }
    // A burst, a wall, a hard blow, no breath, held.
    { const { h } = await fresh({ gap: 12, litter: false }); stick({ x: 1, y: 0, run: 1 }); L.startRide('water'); await go(h, 0.6, 0.4); const v = sp(h), b = h.breath; L.moves.rides.boost(h); const q = await go(h, 0.3, 0); ok(q.v > v * 1.35 && b - h.breath > 0.1, `flicked aside, a burst: ${r2(v)} to ${r2(q.v)} m/s, for some breath`); L.letGo(); }
    { const { h, f } = await fresh({ gap: 8, litter: false }); stick(null); L.startRide('earth'); await go(h, 0.6, 1); m.hit(f, h, 4, 'air', {}); const still = !!h.ride; m.hit(f, h, 14, 'earth', {}); ok(still && !h.ride && !L.hero.casting, 'a light blow does not knock you off, a hard one does'); await W(1); }
    { const { h } = await fresh({ gap: 8, litter: false }); stick(null); L.startRide('fire'); h.breath = 0.1; await until(() => !h.ride, 3); ok(!h.ride && h.winded, 'out of breath, it lets you down'); await W(1); h.winded = true; h.breath = 0.05; ok(!L.startRide('fire'), '…and will not take you up again until you have some'); }
    { const { h } = await fresh({ gap: 8, litter: false }); L.startRide('water'); await go(h, 0.5, 1); m.states.hold(h, 'frozen', 1); await W(0.1); ok(!h.ride && h.held, 'frozen on it, you come off it'); await until(() => !h.held, 3); }
    { const { h } = await fresh({ gap: 8, litter: false }); stick({ x: 1, y: 0, run: 1 }); let most = 0; L.startRide('air'); for (let i = 0; i < 3; i++) { h.breath = 1; await go(h, 1.1, 0); const p = h.body.position; most = Math.max(most, Math.hypot(p.x - L.centre.x, p.z - L.centre.z)); } ok(most < D.RIDE.leash + 5, `the ring's edge turns you back (${r2(most)} m out)`); L.letGo(); }
    // Letting go: only a drop, until it is open; then its ending. And what blocking and answering open.
    for (const el of D.ELEMENTS) {
        const end = async open => { const { h, f } = await fresh({ gap: 7, litter: false }); stick(null); L.mastery.n[`ride.${el}`] = open ? 99 : 0; const hp = f.c.hp; if (open) h.breath = 1; L.startRide(el); await go(h, 0.9, 0.6); if (el !== 'earth' && el !== 'air') { h.body.position.x = f.body.position.x + 1; h.body.position.z = f.body.position.z + 1; } const n = m.casts; L.touch = null; m.rides.off(h, 'let'); await W(1.6); return { cast: m.casts - n, hurt: hp - f.c.hp, name: m.tales.at(-1).name }; };
        const no = await end(false), yes = await end(true);
        ok(!no.cast && yes.cast === 1 && yes.name === D.RIDES[el].end.name && yes.hurt > 5, `${yes.name}: not until it is open, then ${r2(yes.hurt)} of harm`);
    }
    { const { h, f } = await fresh({ gap: 6, litter: false }); const hit = async () => { const hp = f.c.hp; h.breath = 1; h.last = null; h.landed = {}; await until(() => h.ready, 2); m.cast(f, { ...mv('fire', 'tap', 'still'), el: 'fire' }, f); L.moves.cast(h, L.moveOf('fire', 'tap', 'still'), f); await W(1); return hp - f.c.hp; };
      f.burn = null; L.onBlock(h, 'Wall', mv('earth', 'tap', 'still')); const closed = !h.counterT; L.mastery.n.block = 99; L.onBlock(h, 'Wall', mv('earth', 'tap', 'still')); const c = h.counterT > 0; m.cast(h, L.moveOf('earth', 'tap', 'still'), f); const worth = h.casting.mv.dmg / L.moveOf('earth', 'tap', 'still').dmg; await W(0.9);
      ok(closed && c && worth > 1.3 && !h.counterT, `a move right after a block hits ${r2(worth)} times as hard, once that is open`);
      L.mastery.n.answer = 99; await until(() => h.ready, 2); L.onAnswer(h, 'caught', 'earth'); m.cast(h, L.moveOf('earth', 'circle', 'toward'), f); ok(!h.casting, 'after an answer, the next move leaves the hand at once'); }
    { const { h, f } = await fresh({ gap: 14, litter: false }); stick(null); const still = m.due(h); f.breath = 1; f.home ||= { tap: 'fire', up: 'earth', side: 'water', circle: 'air' }; m.rides.start(f, 'air', h); const u = m.rides._go; m.rides._go = function (q, r, dt) { if (q === f) { r.steer = { x: 0, z: 1 }; r.lift = -0.5; } u.call(this, q, r, dt); }; let at = null; const t = T(), d = () => f.body.position.distanceTo(h.body.position); while (T() - t < 2.5 && !at) { await frame(); if (m.due(h)) at = d(); } delete m.rides._go; ok(!still && at > 1.5 && at < 9, `somebody riding at you is told of ${r2(at || 0)} m away`); m.rides.off(f, 'lost'); }
    // Two riding, and one runs the other down: whichever of them the game comes to first.
    for (const el of ['earth', 'air']) for (const first of [true, false]) {
        const { h, f } = await fresh({ gap: 5, litter: false }), all = L.fighters, i = all.indexOf(h), j = all.indexOf(f); stick(null); f.home ||= { tap: 'fire', up: 'earth', side: 'water', circle: 'air' }; f.breath = h.breath = 1;
        const by = first ? h : f, to = first ? f : h, was = D.RIDES[el].touch.dmg; D.RIDES[el].touch.dmg = 20;
        m.rides.start(by, el, to); m.rides.start(to, 'water', by); await go(h, 0.35, 0);
        let threw = null, off = false; const u = m.rides.update; m.rides.update = function (dt) { try { u.call(this, dt); } catch (e) { threw ||= e.message; } };
        const steer = m.rides._go; m.rides._go = function (q, r, dt) { if (q === by) { const a = to.body.position, b = by.body.position, d = Math.hypot(a.x - b.x, a.z - b.z) || 1; r.h = by.height; r.steer = { x: (a.x - b.x) / d, z: (a.z - b.z) / d }; } steer.call(this, q, r, dt); };
        // Run at them, level with them, again and again until it meets them.
        const t = T(); while (T() - t < 5 && !off && !threw) { const p = to.body.position, q = by.body.position, d = Math.hypot(p.x - q.x, p.z - q.z) || 1; q.y = p.y; if (d < 0.8 || d > 7) q.set(p.x + 4, p.y, p.z); to.breath = by.breath = 1; await frame(); off = !to.ride; }
        delete m.rides.update; delete m.rides._go; D.RIDES[el].touch.dmg = was;
        ok(off && !threw, `${D.RIDES[el].name}, ${first ? 'yours into theirs' : 'theirs into yours'}: the other comes off, and the game goes on${threw ? ` (threw: ${threw})` : ''}`);
        m.rides.off(h, 'lost'); m.rides.off(f, 'lost'); await W(0.8);
    }
    { const { h } = await fresh({ gap: 8, litter: false }); stick(null); m.rides.start(h, 'air', null); let threw = null; try { m.rides.boost(h); } catch (e) { threw = e.message; } ok(!threw, `a burst with nobody to aim at${threw ? ` (threw: ${threw})` : ''}`); m.rides.off(h, 'lost'); }
    // Bots, by the same rules.
    { const { h, f } = await fresh({ gap: 9, litter: false }); stick(null); f.home ||= { tap: 'fire', up: 'earth', side: 'water', circle: 'air' }; f.breath = 1; const r = m.rides.start(f, 'water', h); r.lift = 1; await W(0.9); const hi = f.height, b = f.breath, hp = f.c.hp; m.rides.off(f, 'spent'); await W(1.3); ok(hi > 2 && b < 1 && f.height < 0.4 && f.c.hp >= hp, `a bot rides as you do (${r2(hi)} m up), pays for it, and lands unhurt`); }
    L.mastery.n = was;
    return out;
}
