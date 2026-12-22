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
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/stories.js [parts]      (none named: all, three at a time)
//        VERBOSE=1 prints what each move did
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const ALL = ['fire', 'earth', 'water', 'air', 'clash', 'wall', 'hands', 'power'], ELS = ALL.slice(0, 4);
const parts = process.argv.slice(2).filter(p => ALL.includes(p));

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    let bad = 0;
    const run = async part => {
        const out = [], check = (ok, msg) => { if (!ok) bad++; out.push((ok ? '  ok   ' : '  FAIL ') + msg); };
        const page = await browser.newPage({ viewport: { width: 400, height: 225 } }), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        const ev = (fn, a) => page.evaluate(fn, a);
        await page.goto(`${BASE}?mute&scene=training`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready && window.__EL.lab, null, { timeout: 90000 });
        await ev(setup);
        try {
            if (ELS.includes(part)) await stories(part, page, ev, check);
            else for (const [ok, msg] of await ev({ clash, wall, hands, power }[part])) check(ok, msg);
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
    { const { h, f } = await fresh({ gap: 7, litter: false }); m.cast(f, mv('fire', 'circle', 'still'), h); await W(0.4); const z = m.zones[0]; m.cast(h, { ...mv('water', 'circle', 'back'), freeze: 0, el: 'water', r: 4 }, f); await W(0.3); ok(z && (z.met || !m.zones.includes(z)), 'water puts a ring of fire out'); }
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
        const slab = m.shots.some(s => s.slab);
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
    { const { f, s } = await come('earth'), k = G.works.pull({ x: 0, z: 4 }), b = k.entry.body; b.position.set(s.p.x, s.p.y, s.p.z + 2.5); G.channel.throwEntry(k.entry, new G.THREE.Vector3(0, 0.02, -1), 18, 'earth'); await W(0.25); ok(s.dead || !m.shots.includes(s) || s.mv.dmg < mv('earth', 'tap', 'still').dmg, 'a stone you throw meets one of theirs in the air'); }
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
