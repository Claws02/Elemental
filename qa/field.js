// ============================================================
// FIELD — the arena's moves in the story's fights (src/training/Field.js, D-052)
//
//   fight    the Reach: nothing to lock on to till something means you harm; touched, the thumb casts;
//            the first words, once each; whoever falls, on to the next; the crosshair lets go; your hands
//            are your own again after; a creature asleep is not a target
//   known    what is yours: one element has every stroke, a new one takes its own; special moves with the
//            Control for them, a great move with the strength for it; harm goes with your Power
//   story    the story's own creatures: a flock, a golem, a Stonebound who yields, Thessaly behind her seal
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/field.js [part…]
// ============================================================
const { campaign, TRAINED } = require('./lib/campaign.js');
const want = process.argv.slice(2).flatMap(a => a.split(',')), on = p => !want.length || want.includes(p);

(async () => {
    const Q = await campaign('field'), { ev, check, wait, until } = Q;
    const cdp = await Q.page.context().newCDPSession(Q.page);
    const touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], i) => ({ id: i + 1, x, y })) });
    const tap = async (x, y) => { await Promise.all([touch('touchStart', [x, y]), touch('touchEnd')]); };
    const swipe = async (...pts) => { await Promise.all([touch('touchStart', pts[0]), ...pts.slice(1).map(p => touch('touchMove', p)), touch('touchEnd')]); };
    const UP = [[560, 330], [562, 290], [564, 240], [566, 190]], SIDE = [[500, 260], [540, 262], [590, 262], [650, 260]];
    /** The foe alone in front of you, and no story task in the way. */
    const face = (group, d = 7, n = 9) => ev(async ([group, d, n]) => {
        const E = __EL, L = E.lab, g = E.world.creatureGroups.find(g => g.item.id === group), h = E.player.body;
        E.story.truce = () => null; E.vitals.invulnerable = true;
        if (g.inst.hidden) E.world.reveal(group);
        for (let i = 0; i < 100 && !g.members.length; i++) await __W(50);
        const all = g.members.slice(0, n); for (const c of g.members.slice(n)) c.gone = true;
        h.position.set(g.item.x, E.world.terrain.height(g.item.x, g.item.z + d) + 0.6, g.item.z + d); h.velocity.set(0, 0, 0); E.cam.yaw = 0; E.player.facing = Math.PI;
        await __W(500);
        return { n: all.length, threat: L.threat, near: L.panel.root.classList.contains('near') };
    }, [group, d, n]);
    const onGlass = () => ev(() => { const L = __EL.lab, f = L.fighters.slice(1).map(f => ({ f, s: L.screen(f) })).filter(o => o.s && o.s.x > 280 && o.s.x < innerWidth - 20 && o.s.y > 20 && o.s.y < innerHeight - 20)[0]; return f ? [f.s.x, f.s.y] : null; });
    const lockOn = async () => { for (let i = 0; i < 12; i++) { const p = await onGlass(); if (p) await tap(...p); await wait(120); if (await ev(() => __EL.lab.on)) return true; } return false; };

    if (on('fight')) {
        await Q.open('verdant', {}, { els: { air: { state: 'locked', power: 0, control: 0 } } });
        const calm = await ev(async () => { const L = __EL.lab; await __W(600); return { is: !!L?.field, threat: L.threat, shown: getComputedStyle(L.panel.root.querySelector('.tr-lock')).display, hud: document.getElementById('hud').classList.contains('arena') }; });
        check(calm.is && !calm.threat && calm.shown === 'none' && !calm.hud, `walking about, there is nothing of the arena to see ${JSON.stringify(calm)}`);
        const asleep = await face('Ruin_Shellback', 6);
        check(!asleep.threat, `a shellback asleep in its ruin is not a target ${JSON.stringify(asleep)}`);
        const fall = await ev(async () => { const E = __EL, b = E.player.body, x = b.position.x, z = b.position.z; E.vitals.invulnerable = false; E.vitals.health = 100; await __W(300); b.position.set(x, E.world.terrain.height(x, z) + 16, z); b.velocity.set(0, 0, 0); await __W(2600); const h = E.vitals.health; E.vitals.health = 100; return { h: Math.round(h), barred: E.glide.barred }; });
        check(fall.h < 100 && !fall.barred, `and the world is as it was: a long fall still hurts, and nothing keeps you from gliding ${JSON.stringify(fall)}`);
        const boar = await face('Fields_Boar', 8);
        check(boar.threat && boar.near, `a boar that means you harm brings up the crosshair ${JSON.stringify(boar)}`);
        check(await lockOn(), 'touched, it is locked on');
        const hint = await ev(() => __EL.lab.panel.$('.tr-hint').textContent);
        check(/Locked on/.test(hint), `and the first time, it is said what the thumb does now: "${hint}"`);
        const hp = () => ev(() => __EL.lab.target ? __EL.lab.target.c.hp : 0), was = await hp();
        for (const m of [null, UP, SIDE]) { await ev(() => { __EL.lab.hero.breath = 1; }); if (m) await swipe(...m); else await tap(600, 300); await until(() => __EL.lab.hero.ready && !__EL.lab.queued, 4000); await wait(500); }
        const made = await ev(() => ({ casts: __EL.lab.tally.casts, tales: __EL.lab.moves.tales.map(t => t.name + ':' + t.el) }));
        check(made.tales.length >= 3, `a tap, a swipe up and a swipe across are three moves ${JSON.stringify(made)}`);
        await wait(700); const now = await hp();
        check(now < was, `and they hurt it: ${was} → ${now.toFixed ? now.toFixed(1) : now}`);
        const xy = await ev(() => { const r = __EL.lab.panel.$('.tr-lock').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
        await ev(async () => { const L = __EL.lab; if (!L.target) { for (const c of __EL.creatures.all) if (c.group.item.id === 'Fields_Boar') c.hp = 50; } });
        const alone = await ev(() => __EL.lab.fighters.length === 2 && __EL.lab.on);
        if (alone) { await tap(...xy); await wait(200); }
        const off = await ev(() => ({ on: __EL.lab.on, face: __EL.player.faceTarget }));
        check(alone && !off.on && !off.face, `only one of them: the crosshair lets go of it ${JSON.stringify({ alone, ...off })}`);
        // By hand again: a touch on open ground is the game's own.
        const hands = await ev(() => { const L = __EL.lab; return L.press(3, 3) || L.touch !== null; });
        check(!hands, 'and what the thumb does is the game’s own again');
        // Three hounds: whoever falls, on to the next; the last, and it is over.
        await ev(() => { for (const c of __EL.creatures.all) if (c.group.item.id === 'Fields_Boar') c.gone = true; });
        const pack = await face('Forest_Hounds', 6); await lockOn();
        const chain = await ev(async () => {
            const L = __EL.lab, out = [], ids = [];
            for (let i = 0; i < 6 && L.target; i++) { const f = L.target; ids.push(f.id); f.c.sp.fleeAlone; f.hurt(500, 'earth', L.hero); await __W(500); }
            await __W(800); return { ids: [...new Set(ids)].length, on: L.on, threat: L.threat, dist: +__EL.cam.dist.toFixed(1) };
        });
        check(pack.n === 3 && chain.ids >= 2 && !chain.on && !chain.threat, `a pack: on to the next each time, and when it is over the hands are free ${JSON.stringify(chain)}`);
        // A task of the story's: whatever it isn't about leaves you to it, and is no target.
        const cam = await ev(async () => { clearInterval(window.__sk); const p = __EL.player.position; __EL.stage.shoot({ from: [p.x, 3, p.z], look: [p.x, 1, p.z + 5], secs: 6 }); await __W(200); const on = __EL.stage.on, hush = __EL.lab.hush; __EL.stage.skip(); await __W(100); return { hush, on, after: __EL.lab.hush }; });
        check(cam.on && cam.hush && !cam.after, 'while the camera is the story’s, there is no fight');
    }

    if (on('known')) {
        await Q.open('verdant', {}, { els: { fire: { state: 'locked', power: 0, control: 0 }, water: { state: 'locked', power: 0, control: 0 }, air: { state: 'locked', power: 0, control: 0 }, earth: { state: 'trained', power: 0, control: 0.05 } } });
        const one = await ev(async () => { const L = __EL.lab; L._learned(); return { home: L.home, sure: L.sure, great: L.great, rank: L.rank(L.hero) }; });
        check(new Set(Object.values(one.home)).size === 1 && one.home.tap === 'earth' && !one.sure.length && !one.great && one.rank === 0, `with only earth, every stroke is earth's ${JSON.stringify(one)}`);
        const two = await ev(async () => { const L = __EL.lab, P = __EL.prog; P.setState('fire', 'wild'); L._learned(); const wild = L.home.tap; P.setState('fire', 'trained'); P.els.fire.power = 0.4; L._learned(); L.hero.used = 'fire'; return { wild, home: L.home, rank: L.rank(L.hero), sure: L.sure }; });
        check(two.wild === 'earth' && two.home.tap === 'fire' && two.home.up === 'earth' && two.rank === 1 && !two.sure.length, `fire wild takes no orders; taught, it takes its own stroke, as strong as it has grown ${JSON.stringify(two)}`);
        const more = await ev(() => { const L = __EL.lab, P = __EL.prog; for (const e of ['earth', 'fire', 'water', 'air']) Object.assign(P.els[e], { state: 'trained', power: 0.75, control: 0.3 }); L._learned(); return { sure: L.sure.length, great: L.great, rank: L.rank(L.hero), home: Object.values(L.home).length }; });
        check(more.sure === 4 && more.great && more.rank === 2, `grown: special moves of all four, a great one, at the third rank ${JSON.stringify(more)}`);
        await face('Fields_Boar', 8); await ev(() => { for (const c of __EL.creatures.all) c.hp = c.maxHp = 9000; }); await lockOn();
        await ev(() => { __EL.lab.hero.breath = 1; }); await touch('touchStart', [600, 300]);
        const lit = await until(() => __EL.lab.touch?.sub, 6000); await touch('touchEnd'); await wait(900);
        const sp = await ev(() => __EL.lab.moves.tales.at(-1)?.name);
        check(lit && !!sp, `held till it sparks: ${sp}`);
        const G = await ev(async () => { const L = __EL.lab; for (let i = 0; i < 80 && !L.hero.ready; i++) await __W(50); L.hero.will = 1; await __W(300); const b = L.panel.$('.tr-great'), r = b.getBoundingClientRect(), shown = b.classList.contains('ready'), ok = L.greatPress(r.x + 20, r.y + 20); await __W(1800); L.greatDrag(r.x - 30, r.y - 20); await __W(700); const far = L.moves.great.of(L.hero)?.P.distanceTo(L.hero.body.position); L.greatRelease(); await __W(2500); return { shown, ok, far: +(far || -1).toFixed(1) }; });
        check(G.ok && G.shown && G.far > 0 && G.far < 40, `and a great move comes down where you are, not at the middle of the map ${JSON.stringify(G)}`);
    }

    if (on('story')) {
        await Q.open('cistern', {}, {});
        await until(() => __EL.story.choosing, 15000); await ev(() => __EL.story.choosing && __EL.story.choose(1));
        const flock = await face('Cistern_Flock', 9); await lockOn();
        const birds = await ev(async () => { const L = __EL.lab, E = __EL; let down = 0; const off = E.EventBus.on('Creature', e => { if (e.to === 'dead' && e.cause === 'player') down++; }); for (let i = 0; i < 40 && L.fighters.length > 1; i++) { if (!L.target) L.next(); L.hero.breath = 1; L.motion(['tap', 'side', 'circle'][i % 3]); await __W(700); } return { down, left: L.fighters.length - 1, on: L.on }; });
        check(birds.left === 0 && birds.down > 0 && !birds.on, `the flock over the Cistern is fought off with moves ${JSON.stringify({ ...flock, ...birds })}`);
        await Q.open('emberwall', {}, { els: { air: { ...TRAINED } } });
        await face('Slagheart', 8); await lockOn();
        const golem = await ev(async () => {
            const L = __EL.lab, f = L.target, c = f.c, was = c.hp; f.hurt(20, 'fire', L.hero); const fire = was - c.hp;
            f.hurt(4, 'water', L.hero); await __W(50); const set = c.set > 0, a = c.hp; f.hurt(20, 'earth', L.hero); const stone = a - c.hp;
            const froze = L.moves.states.hold(f, 'floored', 1, { by: L.hero }); return { steady: f.steady, fire, set, stone: +stone.toFixed(1), froze };
        });
        check(golem.steady && golem.fire === 0 && golem.set && golem.stone > 18 && !golem.froze, `Slagheart is itself: fire is nothing to it, water sets its joints, then stone breaks it ${JSON.stringify(golem)}`);
        const fight = await ev(async () => { const L = __EL.lab, c = L.target.c, was = c.hp; for (let i = 0; i < 12 && L.target; i++) { L.hero.breath = 1; L.motion(i % 3 ? 'up' : 'side'); await __W(900); } return { was: +was.toFixed(0), now: +c.hp.toFixed(0) }; });
        check(fight.now < fight.was - 20, `and a dozen moves of water and stone wear it down ${JSON.stringify(fight)}`);
    }

    if (on('boss')) {
        await Q.open('verdant', {}, {});
        await face('Stonebound', 9); await lockOn();
        const men = await ev(async () => { const L = __EL.lab, all = __EL.creatures.all.filter(c => c.group.item.id === 'Stonebound'); let n = 0; for (; n < 60 && L.target; n++) { L.hero.breath = 1; L.motion(['tap', 'up', 'side'][n % 3]); await __W(600); } return { n, how: all.map(c => c.state), on: L.on }; });
        check(men.how.every(s => s === 'yield') && !men.on, `three Stonebound: beaten, they kneel, and nobody is struck kneeling ${JSON.stringify(men)}`);
        await Q.open('rotunda', { 'act4.accident': 'control' }, { els: { air: { ...TRAINED } } });
        await Q.choose('why', 0); await Q.at('stand'); await wait(500);
        await face('Architect', 9); await lockOn();
        const T = await ev(async () => {
            const L = __EL.lab, c = __EL.creatures.all.find(c => c.sp.behaviour === 'architect'); if (!c || !L.target) return { none: true };
            const was = c.runes, seen = []; let n = 0;
            for (; n < 90 && !c.yielded && c.state !== 'yield'; n++) { if (!L.target) L.next(); L.hero.breath = 1; L.motion(['tap', 'up', 'side', 'circle'][n % 4]); await __W(550); if (seen.at(-1) !== c.phase) seen.push(c.phase); }
            return { was, runes: c.runes, open: c.opened, phases: seen, n, state: c.state, hp: +c.hp.toFixed(0) };
        });
        check(T.open && T.phases?.length > 1, `Thessaly: moves break her seal and she can be hurt ${JSON.stringify(T)}`);
    }
    await Q.done();
})().catch(e => { console.error(e); process.exit(1); });
