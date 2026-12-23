// ============================================================
// STORIES — proof that a move happens in the world, not only on the screen
//
//   fire earth water air   each of the sixteen moves (and the one held down): its four beats came
//             (drawn from somewhere, on its way, there, and what is left), what it is made of was in
//             the world, it is on the screen (the same frozen frame with it and without it), and
//             the place is not as it was afterwards
//   clash     two moves that meet, act on each other; what stands in the way stops things
//   wall      your own wall and then another element: one move out of two; answering a shot in kind
//   hands     the game's own controls against the same moves: catch, cut, blow back, put out
//   power     an element grows in the hands of whoever lands it
//   time      a move takes its time, for the hero, for bots, held down and by hand; breath runs out and comes back
//   above     everything that falls, under every kind of cover, and met in the air
//   states    what each element does to a body: ice, water, fire, mud, clay, stone, a fall; and how it ends
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/stories.js [parts]      (none named: all, three at a time)
//        VERBOSE=1 prints what each move did
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const ALL = ['fire', 'earth', 'water', 'air', 'clash', 'wall', 'hands', 'power', 'time', 'above', 'states'], ELS = ALL.slice(0, 4);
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
            else for (const [ok, msg] of await ev({ clash, wall, hands, power, time, above, states }[part])) check(ok, msg);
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
    const jobs = ['tap', 'up', 'side', 'circle'].flatMap(m => ['still', 'toward', 'back', 'air'].map(s => [el, m, s])).concat([[el, 'hold', 'hold']]);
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
        }, job);
        // The same frozen frame, with what the move is made of and without it.
        let px = 0;
        for (const at of [0.14, 0.27, 0.42]) {
            px = Math.max(px, await ev(async at => {
                while (T() - __s.t0 < at) await new Promise(r => setTimeout(r, 2));
                E.pause(true);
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
            S.stop?.(); clearInterval(S.timer);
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
    const WALL = { earth: mv('earth', 'up', 'back'), fire: mv('fire', 'tap', 'back'), air: mv('air', 'side', 'back') };
    const at = async (wall, move, { gap = 9, secs = 1.5 } = {}) => {
        const { h, f } = await fresh({ gap, litter: false });
        m.cast(f, wall, h); await W(0.35);
        const w = m.walls[0], hp0 = f.c.hp, full = w.hp;
        m.cast(h, move, f); const q = m.tales[m.tales.length - 1];
        let low = w.hp; const seen = new Set(), t = T();
        while (T() - t < secs) { low = Math.min(low, w.hp); m.shots.forEach(s => seen.add(s)); await new Promise(r => setTimeout(r, 4)); }
        return { hurt: Math.max(0, hp0 - f.c.hp), wore: full - low, w, q, hot: [...seen].some(s => s.hot), stands: m.walls.includes(w) };
    };
    for (const [n, move] of [['a bolt', shots.fire], ['a whip', mv('water', 'side', 'still')], ['a breath of fire', { ...mv('fire', 'circle', 'toward'), kind: 'cone' }], ['a wave', { ...mv('water', 'up', 'toward') }], ['a stone', shots.earth]]) {
        const r = await at(WALL.earth, move, { gap: 8 });
        ok(r.hurt === 0 && r.wore > 0, `a stone wall stops ${n} (${r.q.name}): ${r.hurt.toFixed(0)} harm, the wall ${r.wore.toFixed(0)} the worse`);
    }
    { const r = await at(WALL.earth, { ...mv('earth', 'up', 'toward'), dmg: 60 }); ok(!r.stands || r.w.broken, 'enough of it, and a stone wall breaks'); }
    { const r = await at(WALL.fire, shots.earth); ok(r.hot && r.hurt > 0, `a stone through a wall of fire comes out red hot (${r.hurt.toFixed(0)} harm)`); }
    { const r = await at(WALL.fire, shots.water); ok(r.wore > 0 && r.q.clash?.includes('steam'), 'water on a wall of fire: steam, and less of a wall'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(f, WALL.air, h); await W(0.35); const v0 = L.hero; m.cast(h, { ...shots.fire, n: 1 }, f); await until(() => m.shots.some(s => s.by === f), 1.2); ok(m.shots.some(s => s.by === f) || m.tales.some(q => q.clash), 'a crosswind turns a ball of fire back at whoever threw it'); }
    // Waves, rushes, zones, guards.
    { const { h, f } = await fresh({ gap: 12, litter: false }), n = m.clashes.n; m.cast(h, mv('water', 'up', 'toward'), f); m.cast(f, mv('fire', 'side', 'toward'), h); ok(await until(() => m.clashes.n > n, 1.6), 'a tide and a wheel of fire meet in the middle'); }
    { const { h, f } = await fresh({ gap: 7, litter: false }), n = m.clashes.n; m.cast(h, mv('earth', 'side', 'toward'), f); m.cast(f, mv('water', 'side', 'toward'), h); ok(await until(() => m.clashes.n > n, 1), 'two people rushing each other collide'); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.cast(f, mv('fire', 'circle', 'still'), h); await until(() => m.zones.length, 1); await W(0.2); const z = m.zones[0]; m.cast(h, { ...mv('water', 'circle', 'back'), freeze: 0, el: 'water', r: 4 }, f); await until(() => z.met || !m.zones.includes(z), 1); ok(z && (z.met || !m.zones.includes(z)), 'water puts a ring of fire out'); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.zone(f, { ...mv('water', 'tap', 'back'), secs: 6 }, 0, 0); await W(0.3); const z = m.zones[0]; m.cast(h, mv('air', 'circle', 'still'), f); await until(() => z.met, 0.6); ok(z.met, 'wind clears a mist'); }
    { const { h, f } = await fresh({ gap: 6, litter: false }); m.cast(f, mv('earth', 'circle', 'back'), h); await W(0.4); const n = m.guards[0]?.n; m.cast(h, shots.fire, f); await W(0.7); ok(m.guards[0] && m.guards[0].n < n, `a blow knocks stones off stone armour (${n} → ${m.guards[0]?.n})`); }
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.cast(h, mv('water', 'tap', 'still'), f); await until(() => m.M.pools.length, 1.2); const q = m.M.pools[0]; m.cast(h, shots.fire, f); await until(() => q.t > q.life * 0.7, 1.2); ok(q && q.t > q.life * 0.7, 'fire boils off the puddle water left'); }
    // The place itself.
    { const { h, f } = await fresh({ gap: 10, litter: false }); const c = E.works.raise({ x: 0, z: 0 }, 'player'); c.want = 1.8; await W(0.7); const hp = f.c.hp; m.cast(h, mv('fire', 'side', 'toward'), f); await W(1.4); ok(f.c.hp === hp && c.worn > 0, `a raised column stops a wheel of fire (${(hp - f.c.hp).toFixed(0)} harm, the column ${Math.round(c.worn || 0)} the worse)`); E.works._sink(c); }
    return out;
}

async function wall() {
    const out = [], ok = (c, s) => out.push([!!c, s]);
    const stone = mv('earth', 'up', 'back'), fire = mv('fire', 'tap', 'back');
    const T5 = [[stone, mv('water', 'side', 'still')], [stone, mv('earth', 'tap', 'still')], [stone, mv('air', 'circle', 'still')], [stone, mv('fire', 'tap', 'still')], [fire, mv('air', 'circle', 'still')], [fire, mv('water', 'tap', 'still')]];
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
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('fire', 'tap', 'back'), h); await W(0.4); const w = m.walls[0], hp = w.hp, orb = G.water._makeOrb(new G.THREE.Vector3(w.x, w.y + 1.2, w.z + 2.5)); G.channel.throwEntry(orb.entry, new G.THREE.Vector3(0, 0.05, -1), 20, 'water'); await W(0.4); ok(w.hp < hp, `an orb of yours on their wall of fire (${hp.toFixed(0)} → ${w.hp.toFixed(0)})`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); cam(); m.cast(f, mv('earth', 'up', 'back'), h); await W(0.4); const w = m.walls[0], hp = w.hp, s = G.works.pull({ x: 0, z: 1 }); s.entry.body.position.y += 1; G.channel.throwEntry(s.entry, new G.THREE.Vector3(0, 0.02, -1), 24, 'earth'); await W(0.5); ok(w.hp < hp, `a stone you throw cracks their wall (${hp.toFixed(0)} → ${w.hp.toFixed(0)})`); }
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
    ok(a === P.worth[0] && b === P.worth[1] && c === P.worth[2], `fire landed makes fire stronger: ${a} → ${b} → ${c}`);
    ok(m.power(h, 'water') === P.worth[0], '…and only fire');
    m.cast(h, mv('fire', 'tap', 'still'), f); await until(() => m.shots.length, 0.5); const s = m.shots[m.shots.length - 1], one = mv('fire', 'tap', 'still');
    ok(s.mv.dmg > one.dmg * 1.4 && s.mv.r > one.r, `the same move: ${one.dmg} harm → ${s.mv.dmg.toFixed(0)}, ${one.r} m → ${s.mv.r.toFixed(2)} m`);
    L.set.hurt = 'on'; m.hit(f, h, P.at[1] / (f.dmgK ?? 1) + 1, 'earth', {}); L.set.hurt = 'off'; ok(m.power(f, 'earth') > 1, 'the ones you fight grow by the same rule');
    L.start(); await W(0.1); ok(m.power(L.hero, 'fire') === P.worth[0], 'a new round starts them all from the first');
    L.set.power = 'three'; ok(m.power(L.hero, 'air') === P.worth[2], 'or set it: everyone at the third');
    L.set.power = 'one';
    { const { h, f } = await fresh({ litter: false }), p = h.body.position; m.M.pool(p.x, p.z - 1, 1); await W(0.2); const src = m.story.near(h, 'water'); ok(src && m.power(h, 'water', src) > 1, `water close by is what it's drawn from, and adds to it (${src?.what})`); }
    return out;
}

// Everything that comes down on somebody: rain, and dives.
var _falls = `Object.values(D.MOVES).flatMap(e => Object.values(e).flatMap(k => Object.values(k))).filter(q => q.kind === 'rain' || q.dive || q.then?.dive)`;

async function time() {
    const out = [], ok = (c, s) => out.push([!!c, s]), T_ = await import('/src/training/Tempo.js');
    // As fast as a thumb can go, for five seconds.
    const mash = async k => { const { h } = await fresh({ gap: 9, litter: false }); let n = 0, tries = 0; const cast = m.cast.bind(m); m.cast = (by, ...a) => { if (by === h) n++; return cast(by, ...a); }; const t = T(); while (T() - t < 5) { L.motion(k); tries++; await new Promise(r => setTimeout(r, 20)); } m.cast = cast; return { n, tries, breath: h.breath, winded: h.winded }; };
    const tap = await mash('tap'), up = await mash('up');
    ok(tap.n >= 4 && tap.n <= 9 && tap.tries > tap.n * 3, `tapping without stopping for 5 s: ${tap.tries} tries, ${tap.n} moves`);
    ok(up.n < tap.n + 1, `heavier moves come slower (${up.n})`);
    { const { h, f } = await fresh({ gap: 9, litter: false }); const mvv = mv('water', 'up', 'toward'); m.cast(h, mvv, f); const now = m.waves.length; const t = T(); await until(() => m.waves.length, 1); ok(!now && T() - t > 0.25, `a wave is gathered before it goes (${(T() - t).toFixed(2)} s)`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(h, mv('earth', 'up', 'toward'), f); await W(0.1); m.hit(f, h, 12, 'fire', {}); await W(0.6); ok(!h.casting && !m.waves.length, 'struck hard while making it, it is lost'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); m.cast(h, mv('earth', 'up', 'toward'), f); await W(0.1); m.hit(f, h, 3, 'fire', {}); ok(await until(() => m.waves.length, 0.8), '…a light blow is not enough'); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); for (let i = 0; i < 9; i++) T_.breathe(h, 0.2); const w = h.winded, a = T_.takes(mv('fire', 'tap', 'still'), h), b = T_.takes(mv('fire', 'tap', 'still'), {}); ok(w && a.wind > b.wind && a.rest > b.rest, `out of breath, the same move takes longer (${(b.wind + b.rest).toFixed(2)} → ${(a.wind + a.rest).toFixed(2)} s)`); await W(2.2); ok(!h.winded && h.breath > 0.35, `…and it comes back (${h.breath.toFixed(2)} after 2 s)`); }
    { const { h } = await fresh({ gap: 9, litter: false }); L.startHold('tap'); const on = !!L.holdOn, t = T(); await until(() => !L.holdOn, 6); ok(on && !L.holdOn && T() - t > 2 && T() - t < 5, `a held jet lasts as long as the breath (${(T() - t).toFixed(1)} s)`); }
    { const { h, f } = await fresh({ gap: 9, litter: false }); L.target = null; const d = new E.THREE.Vector3(0, 0, -1); E.air.gust(d); const a = h.breath; for (let i = 0; i < 6; i++) E.air.gust(d); const r = { flick: true, vx: 0, vy: -1000 }; L.hands.feeble(r); ok(a < 1 && h.winded && r.vy > -600, `by hand too: a gust uses breath (${a.toFixed(2)} left), and without it a flick has half its force`); }
    // Bots, by the same clock.
    { Object.assign(L.set, { opponent: 'duel', skill: 'hard' }); L.start(); L.target = null; const f = L.fighters.find(q => !q.hero), at = []; const cast = m.cast.bind(m); m.cast = (by, q, ...a) => { if (by === f) at.push(T()); return cast(by, q, ...a); }; E.vitals.invulnerable = true; await W(9); m.cast = cast; E.vitals.invulnerable = false; L.set.opponent = 'partners'; const gap = Math.min(...at.slice(1).map((t, i) => t - at[i])); ok(at.length > 2 && gap > 0.4, `the hardest bot is held to it: ${at.length} moves in 9 s, never closer than ${gap.toFixed(2)} s`); }
    return out;
}

async function above() {
    const out = [], ok = (c, s) => out.push([!!c, s]), falls = eval(window.__falls);
    const cover = { 'a stone wall': mv('earth', 'up', 'back'), 'a wall of fire': mv('fire', 'tap', 'back'), 'a crosswind': mv('air', 'side', 'back'), 'stone armour': mv('earth', 'circle', 'back'), 'a water shield': mv('water', 'side', 'back') };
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
    // Up to meet it.
    for (const [el, what] of [['fire', mv('water', 'tap', 'air')], ['earth', mv('fire', 'tap', 'air')], ['water', mv('fire', 'tap', 'air')], ['air', mv('fire', 'tap', 'air')]]) {
        const { h, f } = await fresh({ gap: 8, litter: false }); let met = null; const on = L.onMeet; L.onMeet = (q, a, d) => { if (q === h) met = [a.name, d]; };
        m.cast(f, what, h); await until(() => m.above.over(h), 1.5); m.cast(h, mv(el, 'tap', 'still'), f); await W(1); L.onMeet = on;
        ok(met, `${what.name} falling on you, met in the air by ${mv(el, 'tap', 'still').name}: ${met ? (met[1] ? 'stopped' : 'weakened') : 'missed'}`);
    }
    { const { h, f } = await fresh({ gap: 8, litter: false }); put(f, 0, 2, 4.5); m.cast(f, mv('earth', 'circle', 'air').dive ? mv('earth', 'circle', 'air') : { ...mv('earth', 'circle', 'air'), dive: true }, h); await until(() => m.dives.length, 0.6); m.hit(h, f, 12, 'fire', {}); ok(!m.dives.length, 'struck on the way down, a diver falls'); }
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
    { const { h } = await fresh({ litter: false }); S.hold(h, 'frozen', 2.4); const t = T(); while (h.held && T() - t < 3) { L.motion('up'); await W(0.14); } ok(T() - t < 1.6, `without fire or water, fighting it gets you out sooner (${(T() - t).toFixed(1)} s)`); }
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
