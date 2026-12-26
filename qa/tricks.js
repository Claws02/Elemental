// ============================================================
// TRICKS — the seven moves that do something no other does, and what all of them are worth (D-046)
//
//   tricks   the fuse, the double, the called stone, the burrow, the cloud, the tether and the echo
//   jumps    every move there is: none takes anybody from one spot to another at once
//   aloft    nobody stays up: knocked off a climb, struck up again and again, over a fire, or in the thick of it
//   stone    a standing stone is only for whoever has earth, and its blocks roll across the ring and slow to a stop
//   grow     you and they grow stronger as the round goes, from harm given and taken, and it shows; and a blow takes as much of your bar as of theirs
//   worth    thrown at somebody who walks about: the slower a move, the more it does, and one of a kind is worth another
//   rounds   two bots, round after round: half a minute to a minute, and both have grown by the end
//
// The game runs on a clock of its own here, a frame at a time as fast as the machine goes, and nothing is drawn.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/tricks.js [tricks jumps aloft stone grow worth:1/2 rounds]   (none named: all of them)
// ============================================================
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

/** In the page, before the game: once `__fast()` is called, time is counted in frames and frames follow each other at once. */
function clock() {
    const real = performance.now.bind(performance), later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window), forget = window.clearTimeout.bind(window);
    let now = 0, on = false, frames = [], id = 1e6; const due = [], ch = new MessageChannel();
    performance.now = () => on ? now : real();
    ch.port1.onmessage = () => { now += 1000 / 60; for (const t of due.filter(t => t.at <= now)) { due.splice(due.indexOf(t), 1); t.f(); } const run = frames; frames = []; for (const f of run) f(now); if (due.length || frames.length) ch.port2.postMessage(0); };
    window.requestAnimationFrame = f => { if (!on) return frame(f); frames.push(f); ch.port2.postMessage(0); return ++id; };
    window.setTimeout = (f, ms = 0, ...a) => { if (!on) return later(f, ms, ...a); due.push({ at: now + ms, f: () => f(...a), id: ++id }); return id; };
    window.clearTimeout = i => { const k = due.findIndex(t => t.id === i); if (k >= 0) due.splice(k, 1); else forget(i); };
    window.__fast = () => { now = real(); on = true; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'bufferSubData', 'texSubImage2D']) WebGL2RenderingContext.prototype[k] = () => {}; };
}

(async () => {
    const exe = process.env.CHROMIUM_PATH;
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: 500, height: 280 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 400)}`); setTimeout(() => process.exit(1), 200); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a), only = process.argv.slice(2), want = n => !only.length || only.some(o => o.split(':')[0] === n), js = JSON.stringify;
    await page.addInitScript(clock);
    await page.goto(`${BASE}?scene=training`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
    await ev(async () => {
        const L = __EL.lab, H = (x, z) => __EL.world.terrain.height(x, z);
        window.T = () => __EL.particles.t; window.D = await import('./src/data/training.js'); window.S = await import('./src/training/Sets.js'); window.Tempo = await import('./src/training/Tempo.js');
        window.tick = () => new Promise(r => setTimeout(r, 16));
        window.W = async s => { const t = T(); while (T() - t < s) await tick(); };
        window.setup = async o => { Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', swing: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'off', rings: 'off', power: 'one' }, o); __EL.vitals.invulnerable = L.set.hurt === 'off'; L.start(); L.panel.setup.close(); L.next(); await W(0.5); };
        window.apart = (a, b) => Math.hypot(a.body.position.x - b.body.position.x, a.body.position.z - b.body.position.z);
        // You at +z, one of them `gap` m off who only stands there, everybody else away.
        window.fresh = async (gap = 7) => {
            L.moves.clear(); L.over = null; L.target = null; L.lock(L.fighters[1]); const f = L.target;
            for (const q of L.fighters) if (!q.hero) { q.c.mind = () => {}; q.c.hp = q.c.maxHp = 1e4; if (q !== f) q.body.position.set(40, H(40, 40) + 1, 40); }
            for (const [q, z] of [[L.hero, gap / 2], [f, -gap / 2]]) { if (q.held) L.moves.states.free(q, 'up', null, true); q.body.position.set(0, H(0, z) + 1, z); q.body.velocity.set(0, 0, 0); q.heldT = q.restT = q.slowT = q.wetT = 0; q.casting = q.guard = q.burn = q.last = null; q.breath = 1; q.winded = false; }
            __EL.cam.yaw = 0; await W(0.3); return f;
        };
        window.moveOf = id => id.split('.').reduce((o, k) => o[k], D.MOVES);
        // Cast `id` at them, and watch for `secs`: what hit them and when, and whatever `run` writes down.
        window.go = async (id, gap = 7, secs = 3, run) => {
            const f = await fresh(gap), m = L.moves, was = m.hit, hp = f.c.hp, t = T(), o = { hits: [] };
            m.hit = function (by, to, dmg, ...a) { if (to === f) o.hits.push([+(T() - t).toFixed(1), +dmg.toFixed(1)]); return was.call(this, by, to, dmg, ...a); };
            m.cast(L.hero, moveOf(id), f, {}); while (T() - t < secs) { run?.(f, T() - t, o, L.hero, m); await tick(); }
            m.hit = was; o.lost = +(hp - f.c.hp).toFixed(1); return o;
        };
        __fast();
    });

    if (want('tricks')) {
        await ev(() => setup());
        const r = await ev(async () => {
            const L = __EL.lab, R = {}, z = q => +q.body.position.z.toFixed(1);
            R.fuse = await go('fire.tap.fuse');
            R.double = await go('fire.circle.double', 6, 4.6, (f, t, o, h, m) => { o.hid ||= h.hiddenT > 0; o.away = Math.max(o.away || 0, z(h) - 3); const d = m.zones.find(q => q.limbs); o.lures ||= !!m.tricks.decoy(f); if (d && t > 1.6 && t < 1.7) f.body.position.set(d.x + 0.5, d.y + 1, d.z); });
            R.recall = await go('earth.tap.recall', 7, 2.5, (f, t, o, h, m) => { const s = m.shots.find(q => q.by === h); if (s && o.from === undefined && s.t > 0) o.from = +(f.body.position.z - s.p.z).toFixed(1); });
            R.burrow = await go('earth.down.burrow', 8, 2.5, (f, t, o, h, m) => { if (h.buried) { o.under = true; o.unseen ||= !m.states._root(h).visible; const p = f.c.hp; } o.near = Math.min(o.near ?? 99, +apart(h, f).toFixed(1)); });
            R.up = !L.hero.buried && L.moves.states._root(L.hero).visible;
            R.cloud = await go('water.up.cloud', 7, 4.6, (f, t, o) => { f.body.velocity.x = 2.5; o.wet ||= f.wetT > 0; });
            R.tether = await go('water.side.tether', 4, 3.6, (f, t, o, h) => { f.c.mind = (c, dt, move) => { if (!f.held) move({ x: 0, y: 0, z: -1 }, 6); }; o.far = Math.max(o.far || 0, +apart(h, f).toFixed(1)); });
            const alone = await go('air.tap.echo', 7, 1.5); await go('fire.tap.still', 7, 1.5); const kept = L.hero.made;
            const f = L.target, hp = f.c.hp, b = f.burn = null; L.moves.cast(L.hero, moveOf('air.tap.echo'), f, {}); const name = L.hero.casting?.mv.name; await W(1.5); R.echo = { alone: alone.lost, kept, name, lost: +(hp - f.c.hp).toFixed(1) };
            return R;
        });
        check(r.fuse.hits.length === 2 && r.fuse.hits[1][0] - r.fuse.hits[0][0] > 0.8 && r.fuse.hits[1][1] > 3 * r.fuse.hits[0][1], `Slow Fuse sticks to them, and goes off a moment later (${js(r.fuse)})`);
        check(r.double.hid && r.double.lures && r.double.away > 1 && r.double.hits.length === 1 && r.double.lost > 12, `Burning Double stands where you stood, they go for it, and it bursts on whoever comes near (${js(r.double)})`);
        check(r.recall.from > 2 && r.recall.hits.length === 1, `Called Stone comes from behind them (${js(r.recall)})`);
        check(r.burrow.under && r.burrow.unseen && r.burrow.near < 2 && r.burrow.hits.length === 1 && r.up, `Burrow takes you under the ground and up beneath them (${js(r.burrow)})`);
        check(r.cloud.hits.length >= 5 && r.cloud.wet, `Rain Cloud goes where they go, and rains on them (${js([r.cloud.hits.length, r.cloud.lost])})`);
        check(r.tether.far < 6 && r.tether.hits.length >= 1, `Water Tether: they can't get further than it is long (${js(r.tether)})`);
        check(r.echo.kept === 'fire.tap.still' && r.echo.name !== 'Second Wind' && r.echo.lost > 6 && r.echo.alone > 0, `Second Wind is your last move again; with none, a gust (${js(r.echo)})`);
        // Hurt, or the round over, in the middle of any of them: nobody is left under the ground, tied up or unseen.
        const left = await ev(async () => { const L = __EL.lab, out = []; for (const id of ['earth.down.burrow', 'water.side.tether', 'fire.circle.double', 'water.up.cloud', 'fire.tap.fuse']) { const f = await fresh(7); L.moves.cast(L.hero, moveOf(id), f, {}); await W(0.55); L.moves.clear(); await W(0.4); const r = L.moves.states._root(L.hero); if (L.hero.buried || !r.visible || f.leash || f.sticks?.length || L.moves.zones.length) out.push(id); } return out; });
        check(!left.length, `and a round that ends in the middle of one leaves nothing of it (${js(left)})`);
    }

    if (want('jumps')) {
        await ev(() => setup());
        // Nobody is ever moved from one spot to another at once: it was tried (Trade Places), and nobody could tell what had happened to them.
        const jumps = await ev(async () => { const L = __EL.lab, m = L.moves, out = [], P = q => q.body.position; for (const id of D.ELEMENTS.flatMap(e => D.MOTIONS.flatMap(k => Object.values(D.MOVES[e][k]).map(v => v.id)))) { const f = await fresh(6), was = new Map([L.hero, f].map(q => [q, P(q).clone()])); m.cast(L.hero, moveOf(id), f, {}); const t = T(); let far = 0; while (T() - t < 0.9) { await tick(); for (const [q, p] of was) { const n = P(q); far = Math.max(far, Math.hypot(n.x - p.x, n.z - p.z)); p.copy(n); } } if (far > 1.2) out.push([id, +far.toFixed(1)]); } return out; });
        check(!jumps.length, `no move there is takes anybody from one spot to another at once (${js(jumps)})`);
    }

    if (want('aloft')) {
        const r = await ev(async () => {
            await setup({ element: 'earth', theirs: 'all' }); const L = __EL.lab, m = L.moves, h = L.hero, P = __EL.player, out = { climb: {} };
            const climb = () => { const p = P.body.position; P._startClimb({ h: 1, top: p.y - P.radius + 1, stand: { x: p.x, y: p.y - P.radius + 1, z: p.z - 0.8 } }, 0, -1); };
            const top = async s => { let q = 0; const t = T(); while (T() - t < s) { await tick(); q = Math.max(q, h.height); } return +q.toFixed(1); };
            // Knocked off a climb by whatever takes hold of a body, or by a new round; and then thrown up by a Fissure.
            for (const kind of ['frozen', 'clay', 'floored', 'tumble', 'round']) { const f = await fresh(4); climb(); await W(0.12); if (kind === 'round') { L.start(true); await W(0.2); } else m.states.hold(h, kind, 0.4, { by: f }); await W(1.6); const g = kind === 'round' ? await fresh(4) : f; m.cast(g, moveOf('earth.up.toward'), h, {}); out.climb[kind] = [await top(3.4), +h.height.toFixed(1)]; }
            // Struck upward again and again, with air in their hands, for eight seconds: how long is the longest they are off the ground?
            const stay = async (q, up) => { let most = 0, t0 = T(); const t = T(); while (T() - t < 8) { up(); await tick(); if (q.height < 0.4) t0 = T(); most = Math.max(most, T() - t0); } return +most.toFixed(1); };
            const f = await fresh(5); h.used = 'air'; out.you = await stay(h, () => { h.hangT = 1; if (h.body.velocity.y < 0.5) m.hit(f, h, 1, 'earth', { up: 9, dir: { x: 0, y: 0, z: 1 } }); });
            const g = await fresh(5); out.them = await stay(g, () => { g.hangT = 1; if (g.body.velocity.y < 0.5) m.hit(h, g, 1, 'earth', { up: 9, dir: { x: 0, y: 0, z: 1 } }); });
            // Down on somebody who only stands there: off them again, whichever of the two it is.
            out.head = []; for (const [dx, dz] of [[0, 0], [0, 0.3], [0.25, -0.2]]) for (const mine of [1, 0]) { const f = await fresh(8), a = mine ? h : f, b = mine ? f : h, p = b.body.position; a.body.position.set(p.x + dx, p.y + 2.2, p.z + dz); a.body.velocity.set(0, 0, 0); await W(1.6); out.head.push(+a.height.toFixed(2)); }
            // Over a fire, with air: down, as anywhere.
            await fresh(9); const b = __EL.world.braziers[0].flame, y = __EL.world.terrain.height(b.x, b.z); h.used = 'air'; h.body.position.set(b.x + 0.8, y + 5, b.z); h.body.velocity.set(0, 0, 0); out.fire = [await top(4), +h.height.toFixed(1)];
            return out;
        });
        check(Object.values(r.climb).every(([most, end]) => most < 6 && end < 0.3), `knocked off a climb, and then thrown up: down again, always (${js(r.climb)})`);
        check([r.you, r.them].every(s => s > 1 && s < 5.4), `struck up again and again for eight seconds, nobody is off the ground for longer than ${Math.max(r.you, r.them)} s`);
        check(r.head.every(y => y < 0.15), `whoever comes down on somebody steps off them (${js(r.head)})`);
        check(r.fire[0] < 5.5 && r.fire[1] < 1.5, `and no fire carries you up (${js(r.fire)})`);
        // Two hard bots at you and you at them, air more than anything, great moves too.
        const long = await ev(async () => {
            D.OPPONENTS.ffa.bots = 2; await setup({ opponent: 'ffa', skill: 'hard', element: 'all', theirs: 'all', power: 'rising' }); const L = __EL.lab, m = L.moves, h = L.hero, out = []; let next = 0, up = null; const t0 = T(), any = l => l[Math.random() * l.length | 0];
            while (T() - t0 < 110) {
                await tick(); if (L.over) { L.over = null; L.start(true); } for (const f of L.fighters.slice(1)) f.c.hp = f.c.maxHp;
                if (T() > next && h.ready) { next = T() + 0.8 + Math.random(); if (!L.target) L.lock(L.fighters[1]); const e = Math.random() < 0.5 ? 'air' : any(D.ELEMENTS); if (Math.random() < 0.05) { h.will = 1; m.great.start(h, e, L.target, { x: 0, y: 0 }); } else L.cast(h, e, any(D.MOTIONS), any(D.STANCES), L.target); }
                const off = h.height > 0.4 && !h.ride && !m.great.holds(h) && !__EL.player.grounded; if (off) up ??= T(); else if (up !== null) { out.push(+(T() - up).toFixed(1)); up = null; }
            }
            if (up !== null) out.push(+(T() - up).toFixed(1)); return out.sort((a, b) => b - a);
        });
        check(long.length > 5 && long[0] < 4.2, `two minutes of a hard fight: ${long.length} times off the ground, ${long[0]} s at most`);
    }

    if (want('stone')) {
        const r = await ev(async () => {
            const L = __EL.lab, K = L.topple, out = {};
            for (const mix of ['all', 'earth', 'fire+earth', 'fire', 'water+air']) { await setup({ element: mix }); L.hero.breath = 1; out[mix] = K.can(L.hero); }
            await setup({ element: 'earth' }); return out;
        });
        check(r.all && r.earth && r['fire+earth'] && !r.fire && !r['water+air'], `a standing stone comes down only for whoever has earth (${js(r)})`);
    }

    if (want('grow')) {
        const r = await ev(async () => {
            await setup({ power: 'rising' }); const L = __EL.lab, f = await fresh(6), seen = [], h = L.hero, tag = () => document.querySelector('.tr-you')?.dataset.rank || '';
            const one = async (by, to, d) => { L.moves.hit(by, to, d, 'fire', {}); await W(0.1); seen.push([L.rank(h), tag(), +(h.grew || 0).toFixed(0)]); };
            seen.push([L.rank(h), tag()]); for (let i = 0; i < 9; i++) await one(h, f, 15);
            const throws = async () => { await W(0.6); const a = f.c.hp; h.breath = 1; L.moves.cast(h, moveOf('fire.tap.still'), f, {}); await W(1.2); return +(a - f.c.hp).toFixed(1); }; const strong = await throws(); h.landed = {}; h.grew = 0; await W(0.1); const plain = await throws(); h.grew = 200; await W(0.1); L.start(true); await W(0.4); return { seen, strong, plain, after: [L.rank(h), tag()] };
        });
        check(r.seen[0][0] === 0 && r.seen[4][0] === 1 && r.seen.at(-1)[0] === 2 && r.seen.at(-1)[1] === 'III' && r.seen[0][1] === '', `power II after ${js(r.seen[4])}, III after ${js(r.seen.at(-1))}`);
        check(r.strong > r.plain * 1.3 && r.strong < r.plain * 1.5 && r.after[0] === 0, `at III a move does ${(r.strong / r.plain).toFixed(2)} times as much, and the next round starts at I (${js(r)})`);
    }

    if (want('grow')) {
        const r = await ev(async () => { await setup({ opponent: 'duel', hurt: 'on', power: 'one' }); const L = __EL.lab, h = L.hero, f = L.fighters[1]; f.c.mind = () => {}; f.dmgK = 1; h.vitals.health = 100; const full = f.c.maxHp, a = f.c.hp; L.moves.hit(h, f, 20, 'air', {}); L.moves.hit(f, h, 20, 'air', {}); const out = { you: +(100 - h.vitals.health).toFixed(1), them: +(a - f.c.hp).toFixed(1), full: Math.round(full), toll: D.ROUND.toll }; h.vitals.health = 50; h.heal(20); out.healed = +(h.vitals.health - 50).toFixed(1); return out; });
        check(Math.abs(r.you - 20 * r.toll) < 0.6 && Math.abs(r.them - 20) < 0.1 && Math.abs(r.full - 112 / r.toll) < 2 && Math.abs(r.healed - 20 * r.toll) < 0.1, `a blow of 20 takes ${r.you} of your 100 and ${(r.them / r.full * 100).toFixed(1)} % of theirs, and healing is cut the same (${js(r)})`);
    }

    if (want('worth')) {
        const [part, of] = (only.find(o => o.startsWith('worth:'))?.slice(6) || '1/1').split('/').map(Number);
        const r = await ev(async ([part, of]) => {
            await setup(); const L = __EL.lab, m = L.moves, out = [];
            const worth = v => v.dmg || v.then?.dmg || v.under?.dmg || v.dps || 0;
            const ids = D.ELEMENTS.flatMap(e => D.MOTIONS.flatMap(k => Object.values(D.MOVES[e][k]))).filter(v => !v.dive && S.role(v) !== 'guard' && !v.curtain && !v.mine && !v.again && !v.hides)
                .sort((a, b) => Tempo.heft(a).localeCompare(Tempo.heft(b)) || worth(b) - worth(a)).map(v => v.id).filter((_, i) => i % of === part - 1);          // (each half gets as many strong and weak ones of every class: which move comes next in the file is no reason)
            // They walk the same way for every move at the same distance: chance decided this once, with a third of the moves in a class (D-051).
            const walk = (c, seed) => { let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; return (q, dt, move) => { if (c.held) return; c.tt = (c.tt || 0) - dt; if (c.tt <= 0) { c.tt = 0.8 + rnd() * 1.6; c.way = rnd() < 0.5 ? 1 : -1; } const h = L.hero.body.position, p = c.body.position, dx = h.x - p.x, dz = h.z - p.z, l = Math.hypot(dx, dz) || 1, k = Math.max(-1, Math.min(1, (l - c.gap) * 0.3)); move({ x: -dz / l * c.way + dx / l * k, y: 0, z: dx / l * c.way + dz / l * k }, D.BOT.speed); }; };
            for (const id of ids) {
                const mv = moveOf(id), got = [];
                for (const gap of S.role(mv) === 'near' ? [2.5, 3.5, 4.5] : [4.5, 7, 9.5]) { const f = await fresh(gap); f.gap = gap; f.c.mind = walk(f, 7 + Math.round(gap * 1000)); f.c.tt = 0; await W(0.35); const hp = f.c.hp; m.cast(L.hero, mv, f, {}); await W(2.6); got.push(hp - f.c.hp); }
                out.push([mv.name, Tempo.heft(mv), +(got.reduce((a, b) => a + b, 0) / got.length).toFixed(1), got.filter(g => g > 1).length, !!mv.sub]);      // (a special one costs 1.6 times the breath: it may do a quarter more)
            }
            return out;
        }, [part, of]);
        if (process.env.ALL) console.log(js(r));
        const mean = h => { const l = r.filter(q => q[1] === h).map(q => q[2]); return l.reduce((a, b) => a + b, 0) / l.length; }, m = { light: +mean('light').toFixed(1), mid: +mean('mid').toFixed(1), heavy: +mean('heavy').toFixed(1) };
        check(m.light + 1 < m.mid && m.mid + 3 < m.heavy, `the longer a move takes, the more it does to somebody walking (${js(m)}, ${r.length} moves)`);
        const wild = r.filter(q => q[2] > { light: 17, mid: 24, heavy: 36 }[q[1]] * (q[4] ? 1.25 : 1)), idle = r.filter(q => !q[3]);
        check(!wild.length && idle.length <= r.length * 0.05, `none is worth far more than its like, and hardly any misses three times (${js(wild)} · ${js(idle)})`);
    }

    if (want('rounds')) {
        const r = await ev(async () => {
            const L = __EL.lab, out = []; D.OPPONENTS.ffa.bots = 2;
            for (let n = 0; n < 13; n++) {
                await setup({ opponent: 'ffa', theirs: 'all', power: 'rising' }); const [a, b] = L.fighters.slice(1), h = L.hero.body; L.hero.out = true; b.dmgK = 1; a.dmgK = D.SKILL.normal.dmg; b.c.hp = b.c.maxHp = 100 / D.ROUND.toll; a.c.hp = a.c.maxHp = D.SKILL.normal.hp / D.ROUND.toll;
                a.body.position.set(0, a.body.position.y, -5); b.body.position.set(0, b.body.position.y, 5); const t = T(), at = [0, 0, 0];
                while (T() - t < 120 && a.c.hp > 0 && b.c.hp > 0 && a.alive !== false && b.alive !== false) { h.position.set(0, 60, 80); h.velocity.set(0, 0, 0); L.over = null; for (const k of [1, 2]) if (!at[k] && Math.max(L.rank(a), L.rank(b)) >= k) at[k] = +(T() - t).toFixed(1); await tick(); }
                out.push([+(T() - t).toFixed(1), at[1], at[2]]);
            }
            return out;
        }), mid = k => { const l = r.map(q => q[k] || 99).sort((a, b) => a - b); return l[l.length >> 1]; };
        const fit = r.filter(q => q[0] >= 25 && q[0] <= 65).length;
        check(mid(0) > 30 && mid(0) < 60 && fit >= r.length * 0.7, `a round between two of them lasts about ${mid(0)} s, and ${fit} of ${r.length} lasted 25 to 65 (${js(r.map(q => q[0]))})`);
        check(mid(1) < mid(0) * 0.5 && mid(2) < mid(0) * 0.9, `and somebody is at II after ${mid(1)} s and at III after ${mid(2)} s, with time to use it`);
    }

    const real = errors.filter(e => !/favicon|404/.test(e));
    check(!real.length, `no errors (${real.slice(0, 2).join(' | ').slice(0, 300)})`);
    console.log(bad ? `TRICKS FAIL (${bad})` : 'TRICKS PASS'); await browser.close(); process.exit(bad ? 1 : 0);
})();
