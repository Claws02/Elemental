// ============================================================
// TRAINING — the Training Arena, played with two thumbs
//
//   1. it opens from the title; nobody is locked on, and the game's own controls work
//   2. a touch on an enemy locks on; the crosshair tapped goes to the next, held turns targeting off and on
//   3. four motions, four elements, and down is the last of them again; held down, each keeps its element up
//   4. moving changes the move (toward, back, in the air), sideways doesn't
//   5. "No": moving never does; the same motion again is the next in its string, down guards
//   6. one element: twenty moves, all of them different, all of them cast
//   7. two elements on one target combine, all six ways
//   8. a duel won by touch; being beaten starts a new round, never a death
//   9. the birds are beaten with Water alone, by touch
//  10. every opponent turns up; everyone-for-themselves fights itself
//  11. other scenes have none of it
//  18. you can see it coming: nothing on the screen unless asked for, a body and an element that say what it is, for as long as they should; with the beginner's setting on, a ring closes on whoever is about to strike, another on you when it is time; answering gives breath back, the same move again costs more; out of the ice by touch
//  12. to 17: the lessons done by touch from first to last: all four elements; fire; earth; water; air; water without moving
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/training.js [checks, e.g. 3 4 6]   (none named: all of them)
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const W = 852, H = 393;

(async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
    if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });      // SLOW=6: as on a poor phone, or a busy CI machine
    // An error in the frame loop stops the clock everything here waits on: say so and stop, rather than wait it out.
    page.on('pageerror', e => { console.log(`  FAIL the game threw: ${(e.stack || e.message).slice(0, 400)}`); setTimeout(() => process.exit(1), 200); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    let bad = 0;
    const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    const ev = (fn, a) => page.evaluate(fn, a);
    const shot = n => { fs.mkdirSync('qa/shots', { recursive: true }); return page.screenshot({ path: `qa/shots/training-${n}.png` }).catch(() => {}); };

    // Two thumbs: `stick` stays down while the right one draws.
    const down = new Map();
    const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y })) });
    const put = async (id, x, y) => { const is = down.has(id); down.set(id, { x, y }); await send(is ? 'touchMove' : 'touchStart'); };
    const lift = async id => { const p = down.get(id); if (!p) return; down.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, ...p }] }); };       // CDP lifts the finger it is given
    const stick = async (x, y) => { await lift(1); if (x === null) return; await put(1, 130, 300); await put(1, 130 + x * 50, 300 - y * 50); };
    const PATH = {
        tap: [[0, 0]], up: [[0, 0], [3, -30], [5, -65], [6, -100]], down: [[0, -90], [2, -50], [0, 0]], side: [[-50, 0], [-15, 4], [25, 2], [65, -4]], back: [[65, 0], [25, 4], [-15, 2], [-50, -4]],
        circle: Array.from({ length: 14 }, (_, i) => [Math.cos(i / 12 * 6.283) * 42, Math.sin(i / 12 * 6.283) * 42]),
    };
    // In how to swing (D-038), the stroke is timed: by the clock stamped on it, however slow this machine is.
    const SWINGS = { up: [6, -120], leant: [90, -100], rise: [115, -85], fall: [115, 85], wide: null };
    const swing = async (m, ms) => {
        const N = 24, z = SWINGS[m], pts = Array.from({ length: N + 1 }, (_, i) => z ? { x: 590 + z[0] * i / N, y: 215 + z[1] * i / N } : { x: 600 + Math.cos(i / N * 6.283) * 105, y: 200 + Math.sin(i / N * 6.283) * 105 }), t = Date.now() / 1000;
        await Promise.all([...pts.map((p, i) => cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', timestamp: t + ms / 1000 * i / N, touchPoints: [{ id: 2, ...p }] })), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: t + ms / 1000, touchPoints: [] })]);
    };
    const draw = async (m, { stay = false, quick = false } = {}) => {
        // `quick`: the whole stroke at once. Sent one by one, each point waits for a frame, and at ten frames a second no finger is that slow.
        if (quick) return Promise.all([...PATH[m].map(([dx, dy]) => put(2, 600 + dx, 215 + dy)), lift(2)]);
        const at = PATH[m].map(([dx, dy]) => [600 + dx, 215 + dy]); await Promise.all(at.slice(0, 2).map(p => put(2, ...p)));          // (off at once: with a wait between, it has sparked)
        for (const p of at.slice(2)) await put(2, ...p); if (!stay) await lift(2); };
    // The same, held still where it begins until it sparks: a special move (D-051).
    const spark = async m => { const [[x, y], ...rest] = PATH[m].map(([dx, dy]) => [600 + dx, 215 + dy]); await ev(() => { __EL.lab.hero.breath = 1; }); await put(2, x, y); await ev(async () => { for (let i = 0; i < 200 && !__EL.lab.touch?.sub; i++) await __W(10); }); for (const p of rest) await put(2, ...p); await lift(2); };
    const ready = () => page.waitForFunction(() => window.__EL?.lab && window.__EL.ready, null, { timeout: 90000 });
    const setup = async o => { await ev(async o => {
        const L = __EL.lab;
        Object.assign(L.set, { element: 'all', lock: 'on', movement: 'on', opponent: 'partners', theirs: 'same', skill: 'normal', hurt: 'off', list: 'on', rings: 'off' }, o);
        L.results = {}; L.start();
        window.__cast = []; if (!L.__on) { L.__on = true; const c = L.moves.cast.bind(L.moves); L.moves.cast = (by, mv, t, q) => { if (by.hero) window.__cast.push(mv.name); return c(by, mv, t, q); }; }
        await __W(250);
    }, o); };
    const names = () => ev(() => __cast.splice(0));
    const idle = () => ev(async () => { const L = __EL.lab; for (let i = 0; i < 60 && (L.wait > 0 || L.hero.rush || L.queued || !__EL.player.grounded); i++) await __W(60); L.last = null; });
    const helpers = () => ev(() => { window.__W = async ms => { const g0 = __EL.particles.t, t0 = performance.now(); do await new Promise(r => setTimeout(r, Math.min(ms, 30))); while (performance.now() - t0 < ms * 20 && (__EL.particles.t - g0) * 1000 < ms); }; });

    async function idle0() { await ev(async () => { const L = __EL.lab; for (let i = 0; i < 40 && L.wait > 0; i++) await __W(50); }); }
    const only = process.argv.slice(2), want = n => !only.length || only.includes(String(n));
    let n = 0;
    if (!want(1)) { await page.goto(`${BASE}?scene=training`, { waitUntil: 'domcontentloaded' }); await ready(); await helpers(); }

    // ---- 1
    if (want(1)) {
        await page.goto(BASE, { waitUntil: 'domcontentloaded' });
        await page.click('#title-menu button:has-text("Arena")'); await page.click('#title-menu button:has-text("Training")');
        await ready(); await helpers();
        // Who you are fighting, first; the world waits for it.
        await page.waitForSelector('.tr-match.on'); const asked = await ev(() => __EL.isPaused());
        await page.tap('.tr-match .primary');
        check(asked && await ev(() => !__EL.isPaused() && !document.querySelector('.tr-match.on')), 'from the title it asks for the match first, and starts when you say');
        await ev(() => __W(600));
        const open = await ev(() => ({ on: __EL.lab.on, scene: __EL.mode, n: __EL.lab.fighters.length, lock: !!document.querySelector('.tr-lock') }));
        check(open.scene === 'training' && !open.on && open.n === 2 && open.lock, `it opens from the title at the lessons, with one partner and nobody locked on (${JSON.stringify(open)})`);
        const free = await ev(async () => { const y0 = __EL.cam.yaw; return { y0 }; });
        await put(2, 600, 90); await put(2, 640, 92); await put(2, 690, 92); await ev(() => __W(200)); await lift(2);
        check(Math.abs(await ev(() => __EL.cam.yaw) - free.y0) > 0.1, 'not locked on, a drag still turns the camera');
    }

    // ---- 2
    if (want(2)) {
        await setup({});
        const tapped = await ev(() => { const f = __EL.lab.fighters[2], s = __EL.lab.screen(f); return { s, id: f.id }; });
        await put(2, tapped.s.x, tapped.s.y); await lift(2); await ev(() => __W(100));
        const locked = await ev(() => __EL.lab.target?.id);
        check(locked === tapped.id, `a touch on an enemy locks on to them (${locked})`);
        const box = await page.locator('.tr-lock').boundingBox();
        // Down and up sent together: waiting for the page to answer in between makes a tap a hold on a slow machine.
        const tapLock = async () => { const a = put(2, box.x + 30, box.y + 30), b = lift(2); await Promise.all([a, b]); await ev(() => __W(100)); };
        const holdLock = async () => { await put(2, box.x + 30, box.y + 30); await page.waitForTimeout(700); await lift(2); await ev(() => __W(100)); };
        await tapLock(); await ev(() => __W(900));
        const next = await ev(() => ({ id: __EL.lab.target?.id, s: __EL.lab.screen(__EL.lab.target), hero: __EL.air.center() }));
        check(next.id && next.id !== locked && Math.abs(next.s.x - W / 2) < W * 0.2 && next.s.y > 20 && next.s.y < H * 0.75, `the crosshair, tapped, goes to the next one, and the camera brings them to the middle (${JSON.stringify(next)})`);
        await shot('locked');
        // Held: targeting off. The same touch on an enemy is then the game's own (Fire's jet), and it wins fights.
        await holdLock();
        const off = await ev(() => ({ on: __EL.lab.on, set: __EL.lab.set.lock, kept: JSON.parse(localStorage.getItem('elemental.training')).set.lock, face: __EL.player.faceTarget }));
        await setup({ opponent: 'duel', theirs: 'earth', skill: 'easy', lock: 'off' }); await names();
        let held = 0;
        for (; held < 40 && await ev(() => !__EL.lab.over); held++) {
            // Turn to them, then look, then touch at once: looked for before the camera has come round, they are somewhere else on the screen, or off it.
            const d = await ev(() => { const p = __EL.lab.fighters[1].body.position, h = __EL.player.body.position; __EL.cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); return Math.hypot(p.x - h.x, p.z - h.z); });
            await stick(0, d > 6 ? 0.8 : 0); await ev(() => __W(40));
            const s = await ev(() => __EL.lab.screen(__EL.lab.fighters[1]));
            if (!s) continue;
            await put(2, s.x, s.y);
            // Missed: up again and another go, not a second of turning the camera.
            for (let i = 0; i < 6 && await ev(() => !__EL.lab.over && __EL.lab.g.intent.state !== 'idle'); i++) { await ev(() => __W(150)); const q = await ev(() => __EL.lab.screen(__EL.lab.fighters[1])); if (q) await put(2, q.x, q.y); }
            if (held === 1) await shot('targeting-off');
            await lift(2);
        }
        await stick(null);
        const free = await ev(() => ({ locked: __EL.lab.on, moves: __cast.length, results: __EL.lab.results.free, left: Math.round(__EL.lab.fighters[1].c.hp) }));
        check(!off.on && off.set === 'off' && off.kept === 'off' && !off.face && !free.locked && !free.moves && free.results?.won === 1 && held >= 1,
            `held, targeting is off and stays so; a duel is won with the regular controls alone, in ${held} touches (${JSON.stringify({ off, free })})`);
        await setup({ lock: 'off' }); await tapLock();
        check(await ev(() => !__EL.lab.on && __EL.lab.set.lock === 'off'), 'off, a tap on it changes nothing');
        await holdLock();
        const s2 = await ev(() => __EL.lab.screen(__EL.lab.fighters[2])); const none = await ev(() => !__EL.lab.on);
        await put(2, s2.x, s2.y); await lift(2); await ev(() => __W(100));
        check(none && await ev(() => __EL.lab.on && __EL.lab.set.lock === 'on'), 'held again it is on: nobody is locked until you touch them');
    }

    // ---- 3
    if (want(3)) {
        await setup({}); await ev(() => __EL.lab.next());
        await names();
        const four = [];
        for (const m of ['tap', 'up', 'side', 'down', 'circle', 'down']) { await idle(); await draw(m, { quick: true }); await ev(() => __W(350)); four.push(...await names()); }
        check(four.join() === 'Fireball,Boulder,Water Whip,Waterfall,Whirlwind,Downburst', `tap, swipe up, swipe sideways, circle: fire, earth, water, air; and down is whichever you used last (${four})`);
        const holds = {};
        // (Up is a ride with all four: part 19. Earth's own hold is asked for with Earth alone.)
        for (const [m, el] of [['tap', 'fire'], ['side', 'water'], ['circle', 'air'], ['tap', 'earth']]) {
            if (el === 'earth') { await setup({ element: 'earth' }); await ev(() => __EL.lab.next()); }
            await idle();
            await ev(() => { const f = __EL.lab.target; f.c.hp = f.c.maxHp; f.body.position.set(0, 3.5, -4); f.body.velocity.set(0, 0, 0); __EL.player.body.position.set(0, 3.6, 4); });
            await draw(m, { stay: true });
            holds[el] = await ev(async () => { const L = __EL.lab; for (let i = 0; i < 40 && !L.holdOn; i++) await __W(60); const el = L.holdOn?.el, h0 = L.target.c.hp; await __W(1500); for (let i = 0; i < 20 && h0 - L.target.c.hp <= 4; i++) await __W(150); return { el, hurt: +(h0 - L.target.c.hp).toFixed(1) }; });
            if (m === 'tap') await shot('jet');
            await lift(2); await ev(() => __W(250));
        }
        check(Object.entries(holds).every(([k, h]) => h.el === k && h.hurt > 4) && await ev(() => !__EL.lab.holdOn), `kept down, each motion keeps its element up, and it lets go with the finger (${JSON.stringify(holds)})`);
    }

    // ---- 4
    if (want(4)) {
        await setup({}); await ev(() => __EL.lab.next());
        const stances = {};
        for (const [name, x, y] of [['toward', 0, 1], ['back', 0, -1], ['left', -1, 0], ['right', 1, 0.2]]) {
            await ev(() => { const L = __EL.lab; L.moves.clear(); __EL.player.body.position.x = 0; __EL.player.body.position.z = 7; });
            await idle(); await names();
            await stick(x, y); await ev(() => __W(120)); await draw('up'); await ev(() => __W(80)); stances[name] = (await names())[0]; await stick(null);
        }
        const heads = await ev(async () => {           // straight down on them, five times: it must land, not stand on their head
            const L = __EL.lab, h = L.hero.body, t = L.target.body; let n = 0;
            for (let i = 0; i < 5; i++) { L.moves.clear(); t.position.set(0, 3.5, 0); t.velocity.set(0, 0, 0); h.position.set(0, 5.6, 0.1 * i); h.velocity.set(0, 0, 0); L.moves.cast(L.hero, { ...L.moveOf('air', 'down', 'air') }, L.target); await __W(450); if (!L.moves.dives.length) n++; }
            return n;
        });
        check(heads === 5, `a dive onto somebody's head lands (${heads} of 5)`);
        await idle(); await names();
        // Whoever they came down on is out of the way first: a stone under both would lift both.
        await ev(async () => { const L = __EL.lab, t = L.target.body; L.moves.clear(); t.position.z = L.hero.body.position.z - 6; for (let i = 0; i < 100 && L.hero.height > 0.1; i++) await __W(50); });
        await ev(async () => { __EL.player.jump(); for (let i = 0; i < 30 && __EL.lab.stance !== 'air'; i++) await __W(20); __EL.lab.motion('up'); });
        stances.air = (await names())[0];
        const landed = await ev(async () => { await __W(2600); const L = __EL.lab, up = +L.hero.height.toFixed(2); for (let i = 0; i < 120 && L.hero.height > 0.3; i++) await __W(200); return { up, at: [L.hero.body.position.x, L.hero.body.position.z].map(v => +v.toFixed(1)).join(), h: +L.hero.height.toFixed(2), dives: L.moves.dives.length }; });
        check(JSON.stringify(stances) === JSON.stringify({ toward: 'Fissure', back: 'Stone Wall', left: 'Boulder', right: 'Boulder', air: 'Stepping Stone' }) && landed.up > 2 && landed.h < 0.3 && !landed.dives,
            `toward, back and in the air change the move; dodging sideways doesn't; a stepping stone holds them up, and goes back down (${JSON.stringify({ ...stances, ...landed })})`);
    }

    // ---- 5
    if (want(5)) {
        await setup({ movement: 'off' }); await ev(() => __EL.lab.next()); await names();
        const off = [];
        for (const [x, y] of [[0, 1], [0, -1], [1, 0]]) { await idle(); await stick(x, y); await ev(() => __W(100)); await draw('tap'); await ev(() => __W(80)); off.push((await names())[0]); await stick(null); }
        await idle();
        const string = await ev(async () => { const L = __EL.lab, out = []; for (let i = 0; i < 4; i++) { out.push(L.motion('side')?.name); L.wait = 0; for (let k = 0; k < 40 && L.hero.casting; k++) await __W(30); L.hero.rush = null; await __W(60); } return out; });
        await idle(); await names(); await draw('up'); await idle0(); await draw('down'); await ev(() => __W(150));
        const guard = await names();
        const dodge = await ev(async () => {          // a rush while the stick is held sideways goes sideways
            const L = __EL.lab, b = __EL.player.body; L.moves.clear(); L.last = null; L.wait = 0; b.position.x = 0; b.position.z = 7; await __W(400);
            const stick = __EL.input.stick; stick.x = 1; L.motion('side'); L.wait = 0; for (let k = 0; k < 40 && L.hero.casting; k++) await __W(30); L.wait = 0; L.motion('side'); for (let k = 0; k < 40 && !L.hero.rush; k++) await __W(20); const x0 = b.position.x, z0 = b.position.z; await __W(250); stick.x = 0;
            return { side: +Math.abs(b.position.x - x0).toFixed(1), toward: +Math.abs(b.position.z - z0).toFixed(1) };
        });
        check(off.every(n => n === 'Fireball') && string.join() === 'Water Whip,Wave Ride,Water Sickle,Water Whip' && guard.join() === 'Boulder,Stone Wall' && dodge.side > 1.2 && dodge.side > dodge.toward,
            `turned off: moving never changes it; again and again goes along the string; down guards; a rush goes the way you dodge (${JSON.stringify({ off, string, guard, dodge })})`);
    }

    // ---- 6
    if (want(6)) {
        for (const el of ['fire', 'earth', 'water', 'air']) {
            await setup({ element: el }); await ev(() => __EL.lab.next());
            const r = await ev(async el => {
                const L = __EL.lab, seen = new Set(), idle = [], hit = L.onHit; let done = 0;
                L.onHit = function (by, to, dmg, o) { if (by.hero && to === L.target) done += dmg; return hit.call(this, by, to, dmg, o); };      // (a partner heals: count the blows, not the health)
                for (const m of ['tap', 'up', 'side', 'circle', 'down']) for (const s of ['still', 'toward', 'back', 'air']) {
                    L.moves.clear(); L.target.c.hp = L.target.c.maxHp; L.target.slowT = 0;
                    const h = L.hero.body, t = L.target.body; h.position.set(0, 3.6, 4); h.velocity.set(0, 0, 0); t.position.set(0, 3.5, 0); t.velocity.set(0, 0, 0);
                    for (const q of L.fighters) if (!q.hero && q !== L.target) q.body.position.set(40, 5, 40);      // nobody else in the way: they'd be hit instead
                    await __W(60);
                    if (s === 'air') { h.velocity.y = 7; await __W(250); }
                    done = 0; const mv = L.cast(L.hero, el, m, s, L.target);
                    seen.add(mv.name);
                    await __W(mv.kind === 'rain' ? 2000 : 1300);
                    if (!['guard', 'wall', 'heal'].includes(mv.kind) && !mv.hide && !mv.away && !(mv.kind === 'leap' && !mv.then && !mv.under) && !(done > 1.5)) idle.push(mv.name);
                }
                delete L.onHit;
                return { n: seen.size, idle };
            }, el);
            check(r.n === 20 && !r.idle.length, `${el} alone: twenty different moves, and every attack among them hurts (${JSON.stringify(r)})`);
        }
        await shot('one-element');
    }

    // ---- 7
    if (want(7)) {
        await setup({}); await ev(() => __EL.lab.next());
        const combos = await ev(async () => {
            const L = __EL.lab, out = {}, t = L.target;
            for (const [a, b] of [['water', 'air'], ['fire', 'air'], ['earth', 'fire'], ['water', 'fire'], ['earth', 'water'], ['air', 'earth']]) {
                L.moves.clear(); t.c.hp = t.c.maxHp; t.c.frozen = 0; t.c.dazed = 0; L.combo = null;
    L.hero.charge = null; L.hero.charged(a); L.moves.hit(L.hero, t, 5, b, { chain: L.hero.charged(b) }); out[`${a}+${b}`] = L.combo; await __W(60);
            }
            return out;
        });
        check(Object.values(combos).join() === 'Freeze,Firestorm,Lava,Steam,Mud,Sandstorm', `two elements, one after the other: all six combine (${JSON.stringify(combos)})`);
        await idle(); await names(); await ev(() => { __EL.lab.combo = null; __EL.lab.moves.clear(); __EL.player.body.position.set(0, 3.6, 3); });
        await draw('side'); await idle0(); await draw('circle'); await ev(() => __W(400));
        const byHand = await ev(() => ({ combo: __EL.lab.combo }));
        // The first need not land: every way of moving, against someone who moves, dodges and guards. They may dodge the second
        // (then it proves nothing, and is tried again); every second one that lands must freeze.
        const ways = await ev(async () => {
            const L = __EL.lab, out = {}, st = __EL.input.stick; L.set.opponent = 'duel'; L.set.hurt = 'off';
            let struck = 0; const hit = L.moves.hit; L.moves.hit = function (by, to, dmg, el, ...a) { if (by.hero && el === 'water') struck++; return hit.call(this, by, to, dmg, el, ...a); };
            for (const [k, x, y] of [['still', 0, 0], ['strafe', 1, 0], ['toward', 0, 1], ['back', 0, -1]]) {
                out[k] = 0;
                for (let i = 0, tries = 0; i < 4 && tries < 9; tries++) {
                    L.start(); await __W(300); L.next(); await __W(700); L.combo = null; document.querySelector('.tr-combo').classList.remove('on');
                    st.x = x; st.y = y; await __W(120); L.motion('circle'); await __W(550); if (k === 'back') { st.x = st.y = 0; await __W(120); } struck = 0; L.motion('side'); for (let j = 0; j < 40 && !L.combo; j++) await __W(50); st.x = st.y = 0;
                    if (L.combo === 'Freeze' && document.querySelector('.tr-combo.on')?.textContent.startsWith('Freeze!')) out[k]++;
                    if (struck) i++;
                }
            }
            L.moves.hit = hit;
            return out;
        });
        check(Object.values(ways).every(n => n === 4), `a circle, then a sideways swipe, freezes them and says so, however you move for the first (${JSON.stringify(ways)}, of 4)`);
        const again = await ev(async () => {          // in turn, over and over: every hit combines, but nobody is held for good
            const L = __EL.lab; L.set.opponent = 'partners'; L.start(); await __W(300); L.next(); let n = 0, free = 0;
            L.hero.charge = null; L.hero.charged('fire');                        // left over from something else
            for (let i = 0; i < 8; i++) { L.combo = null; L.moves.hit(L.hero, L.target, 1, i % 2 ? 'water' : 'air', { chain: L.hero.charged(i % 2 ? 'water' : 'air') }); if (L.combo) n++; await __W(450); if (!(L.target.c.frozen > 0)) free++; }
            return { n, free };
        });
        check(again.n === 8 && again.free >= 2, `one after the other, every hit combines, whatever came before; the freeze lets go in between (${JSON.stringify(again)})`);
        check(byHand.combo === 'Freeze', `by hand: a swipe sideways, then a circle, freezes them (${byHand.combo})`);
    }

    // ---- 8
    if (want(8)) {
        await setup({ opponent: 'duel', theirs: 'earth', skill: 'easy', hurt: 'on' });
        // Written down as the round ends: the next one starts 3 s later, and a slow machine may only get to ask after that.
        await ev(() => { const L = __EL.lab, end = L._end; window.__won = null; L._end = function (won) { const was = this.over; end.call(this, won); if (!was) { __won = { won: this.over.won, results: { ...this.results.on }, state: this.fighters.find(f => !f.hero).c.state, say: document.querySelector('.tr-say').textContent }; L._end = end; } }; });
        await ev(() => { __EL.lab.next(); const c = __EL.lab.fighters.find(f => !f.hero).c, up = c.update; window.__trail = []; c.update = function (dt) { up.call(this, dt); const p = this.pos; __trail.push(`${[p.x, p.y, p.z].map(v => v.toFixed(1))} ${this.state} hp ${this.hp.toFixed(0)}${this.gone ? ' GONE' : ''}`); if (__trail.length > 12) __trail.shift(); }; });
        n = 0;
        for (; n < 60 && await ev(() => !__won); n++) { await stick(n % 4 < 2 ? 1 : -1, 0); await draw(['side', 'tap', 'up', 'circle'][n % 4]); await idle0(); }
        await stick(null);
        const duel = await ev(() => __won || { won: false });
        check(duel.won && duel.state === 'yield' && duel.results.won === 1 && duel.results.landed > 0, `a duel won by touch in ${n} motions; they kneel (${JSON.stringify(duel)})${duel.state === 'yield' ? '' : ` [${await ev(() => __trail.join('; '))}]`}`);
        await shot('won');
        await setup({ opponent: 'duel', hurt: 'on' });
        const lost = await ev(async () => { const L = __EL.lab, r = L.round; __EL.vitals.hurt(500, 'fire'); await __W(300); const over = L.over && !L.over.won; for (let i = 0; i < 60 && L.round === r; i++) await __W(100); return { over, again: L.round > r, rings: document.querySelectorAll('.tr-ring').length, hp: __EL.vitals.health, dead: __EL.vitals.dead }; });
        check(lost.over && lost.again && lost.rings === 1 && lost.hp === 100 && !lost.dead, `beaten: a new round, health back, no death (${JSON.stringify(lost)})`);
    }

    // ---- 9
    if (want(9)) {
        await setup({ opponent: 'birds', element: 'water', hurt: 'on' }); await ev(() => __EL.lab.next());
        const t0 = await ev(() => __EL.particles.t);
        for (n = 0; n < 90 && await ev(() => !__EL.lab.over); n++) { await stick(n % 6 < 3 ? 0.7 : -0.7, 0); await draw(['side', 'tap'][n % 2]); await idle0(); if (n === 3) await shot('birds'); }
        await stick(null);
        const birds = await ev(t0 => ({ won: __EL.lab.over?.won, secs: Math.round(__EL.particles.t - t0), tally: __EL.lab.tally }), t0);
        check(birds.won, `four birds beaten with Water alone, by touch, ${n} motions (${JSON.stringify(birds)})`);
    }

    // ---- 10
    if (want(10)) {
        const all = {};
        for (const o of ['lessons', 'partners', 'birds', 'duel', 'team', 'ffa', 'beasts', 'golem']) { await setup({ opponent: o }); all[o] = await ev(async () => { await __W(300); return __EL.lab.fighters.length - 1; }); }
        check(JSON.stringify(all) === JSON.stringify({ lessons: 1, partners: 3, birds: 4, duel: 1, team: 3, ffa: 4, beasts: 3, golem: 1 }), `every opponent turns up (${JSON.stringify(all)})`);
        await setup({ opponent: 'ffa', skill: 'hard' });
        const ffa = await ev(async () => { const L = __EL.lab; for (let i = 0; i < 100; i++) { await __W(300); const h = L.fighters.slice(1).filter(f => f.hp < 0.95).length; if (h >= 3) break; } return L.fighters.slice(1).map(f => +f.hp.toFixed(2)); });
        check(ffa.filter(h => h < 0.95).length >= 2, `last one standing: they fight each other while you watch (${ffa})`);
        const theirs = await ev(async () => {
            const L = __EL.lab; Object.assign(L.set, { opponent: 'ffa', element: 'all', theirs: 'same', skill: 'hard' });
            const { MOVES, HOME, MOTIONS, STANCES, BOT, RIDES, ELEMENTS } = await import('/src/data/training.js'.replace(/^/, location.pathname.replace(/\/[^/]*$/, '')));
            const mine = new Set(MOTIONS.flatMap(m => STANCES.flatMap(s => (HOME[m] ? [HOME[m]] : ELEMENTS).map(e => MOVES[e][m][s].name)))), seen = new Set(), c = L.moves.cast;
            // The way a ride ends (D-034) is theirs as it is yours: only off one they took, and never for the easy ones.
            const rode = new Set(), ends = [], R = L.moves.rides, go = R.start, who = by => L.fighters.indexOf(by);
            R.start = function (by, el, ...a) { const ok = go.call(this, by, el, ...a); if (by.ride) rode.add(`${who(by)} ${RIDES[by.ride.el].end.name}`); return ok; };
            const special = new Set(Object.values(MOVES).flatMap(e => Object.values(e).flatMap(m => Object.values(m))).filter(v => v.sub).map(v => v.name));
            L.moves.cast = (by, mv, ...a) => { if (!by.hero) { if (rode.has(`${who(by)} ${mv.name}`)) ends.push(mv.name); else seen.add(mv.name); } return c(by, mv, ...a); };
            L.start();                                          // only now that all of it is watched: loading the lists can take a busy machine half the fight
            for (let i = 0; i < 120 && seen.size < 10; i++) await __W(300);          // chosen by chance: long enough that a few repeats can't fail it
            // One of them, made to, in a new round with nobody at them.
            L.start(); for (const q of L.fighters) if (!q.hero) q.c.mind = () => {};
            const f = L.fighters[1]; for (let i = 0; i < 30 && !f.ready; i++) await __W(60);
            R.start(f, 'earth', L.fighters[2]); if (f.ride) f.ride.lift = 1; await __W(900); if (f.ride) R.off(f, 'let'); await __W(100);
            L.moves.cast = c; delete R.start;
            L.set.skill = 'easy'; const easy = ELEMENTS.some(e => L.open(f, `ride.${e}`)); L.set.skill = 'hard';
            return { ends: [...new Set(ends)], easy, can: new Set([...BOT.near, ...BOT.far, ...BOT.guard]).size, seen: seen.size, other: [...seen].filter(n => !mine.has(n) && !special.has(n)) };
        });
        check(theirs.can === 20 && theirs.seen >= 8 && !theirs.other.length && theirs.ends.length && !theirs.easy, `the bots fight with your thirty-two moves and the ends of the rides they take, the special ones among them, and no others (${JSON.stringify(theirs)})`);
        // Up on a ride before they ever took a step: off it, they still know where to stand. (They stood nowhere, NaN, and it spread to everybody they touched.)
        const first = await ev(async () => {
            const L = __EL.lab, R = L.moves.rides; L.start();
            const F = L.fighters.filter(q => !q.hero), went = [];
            for (const q of F) { const think = q.c.mind; q.c.mind = (c, dt, move) => { q.c.mind = think; went.push(!!R.start(q, 'air', L.nearest(q))); c.rideT = 0.5; c.turnT = 0; }; }
            for (let i = 0; i < 30 && (went.length < F.length || F.some(q => q.ride)); i++) await __W(100);
            await __W(600);
            return { went: went.filter(Boolean).length, lost: L.fighters.filter(q => ![q.body.position.x, q.body.position.z, q.body.velocity.x, q.body.velocity.z].every(Number.isFinite)).length };
        });
        check(first.went === 4 && !first.lost, `a ride taken before their first step leaves everybody somewhere (${JSON.stringify(first)})`);
        // The match: whoever you are and whoever they are, one touch each.
        await setup({ opponent: 'duel' });
        const T = async sel => { await page.tap(sel); await page.waitForTimeout(150); }, now = () => ev(() => { const L = __EL.lab, S = L.set; return { you: S.element, them: S.theirs, against: S.opponent, foe: L.fighters[1].c?.sp.name, lit: [...document.querySelectorAll('.tr-side')].map(b => b.querySelectorAll('i.on').length).join(), paused: __EL.isPaused() }; });
        const you = '.tr-half:nth-child(1)', them = '.tr-half:nth-child(2)';
        await T('.tr-you'); await page.waitForTimeout(400);
        await shot('match');
        await T(`${you} [data-el=air]`); const a = await now(); await T(`${you} [data-el=water]`); const b = await now();
        check(a.paused && a.you === 'air' && a.them === 'same' && a.foe === 'Gale' && b.you === 'water' && b.foe === 'Tide' && b.lit === '1,1', `a touch on an element is that one alone, whatever it was, and theirs goes with it (${JSON.stringify([a, b])})`);
        await T(`${them} [data-el=earth]`); const c = await now(); await T(`${you} button:has-text("Mix")`); await T(`${you} [data-el=fire]`); const d = await now(); await T(`${you} [data-el=water]`); await T(`${you} [data-el=fire]`); const e = await now();
        check(c.you === 'water' && c.them === 'earth' && c.foe === 'Stone' && d.you === 'fire+water' && d.lit === '2,1' && e.you === 'fire', `theirs is a touch too; with Mix each touch adds one or takes it away, never the last (${JSON.stringify([c, d, e])})`);
        await T(`${you} button:has-text("All four")`); await T('.tr-who button:has-text("Golem")'); const g = await now(); await T(`${them} [data-el=fire]`); const h = await now();
        check(g.you === 'all' && g.against === 'golem' && g.lit === '4,0' && h.against === 'duel' && h.them === 'fire' && h.foe === 'Ember', `against a golem, touching an element for them makes it a duel with that Wielder (${JSON.stringify([g, h])})`);
        // Everything on it at once on the smallest phones there are, either way up, and nothing too small to hit.
        const fits = [];
        for (const [w, hh] of [[667, 375], [852, 393], [390, 844]]) { await page.setViewportSize({ width: w, height: hh }); await page.waitForTimeout(250); fits.push(await ev(() => { const p = document.querySelector('.tr-match .panel'), B = [...p.querySelectorAll('button')], y = document.querySelector('.tr-you').getBoundingClientRect(), t = document.querySelector('.tr-them').getBoundingClientRect(); return { over: p.scrollHeight - p.clientHeight, wide: B.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent), small: B.filter(b => b.offsetHeight < 44 || b.offsetWidth < 44).length, sides: y.right < t.left && t.left > 0 }; })); }
        await page.setViewportSize({ width: W, height: H });
        check(fits.every(f => f.over <= 0 && !f.wide.length && !f.small && f.sides), `it fits a small phone either way up with no scrolling (${JSON.stringify(fits)})`);
        await T('.tr-match .primary'); await T('.tr-gear'); await page.waitForTimeout(400); await shot('options');
        await T('.tr-switch:has-text("Warning rings")'); await T('.tr-switch:has-text("Show my moves")');
        const o = await ev(() => ({ paused: __EL.isPaused(), rings: __EL.lab.set.rings, list: __EL.lab.set.list, says: [...document.querySelectorAll('.tr-switch')].map(b => b.getAttribute('aria-checked')).join() }));
        await T('.tr-menu button:has-text("Every move")');
        check(o.paused && o.rings === 'on' && o.list === 'off' && await ev(() => document.querySelectorAll('.tr-menu .tr-moves .tr-move').length === 10 && document.querySelectorAll('.tr-menu .tr-learned p').length === 6), `the options: a switch each, and every move listed (${JSON.stringify(o)})`);
        await T('.tr-menu button:has-text("Back")'); await T('.tr-menu .primary');
        check(await ev(() => !__EL.isPaused() && __EL.lab.set.theirs === 'fire' && JSON.parse(localStorage.getItem('elemental.training')).set.theirs === 'fire'), 'closed, the fight goes on, and the match is remembered');
    }

    // ---- 12 to 17: the lessons, for all four, for each on its own, and without moving
    for (const [i, [element, movement]] of [['all', 'on'], ['fire', 'on'], ['earth', 'on'], ['water', 'on'], ['air', 'on'], ['water', 'off']].entries()) if (want(12 + i)) {
        await setup({ opponent: 'lessons', element, movement });
        const f = await ev(() => __EL.lab.screen(__EL.lab.fighters[1])), many = await ev(() => __EL.lab.coach.steps.length), tries = {};
        // What was thrown and what was made of it, said only if a step can't be done.
        await ev(() => { window.__log = []; if (window.__logging) return; window.__logging = true; const L = __EL.lab, m = L.moves, t = () => __EL.particles.t.toFixed(2);
            const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { f(...a); return was.apply(this, a); }; };
            const near = () => m.shots.filter(q => q.by !== L.hero).map(q => `${q.p.distanceTo(L.hero.at(q.p.clone())).toFixed(1)} m off, t ${q.t.toFixed(2)}, ${q.v.length().toFixed(1)} m/s`).join(' and ') || 'nothing';
            wrap(m, 'cast', (by, mv) => window.__log.push(`${t()} ${by.hero ? 'you' : 'they'} begin ${mv.name}${by.hero ? `, in the air: ${near()}` : ''}`)); wrap(m, '_release', by => by.hero && window.__log.push(`${t()} yours is made: ${near()}`)); wrap(m, 'hit', (by, to, dmg) => to.hero && window.__log.push(`${t()} it hits you`)); wrap(L, 'onAnswer', (f, how) => window.__log.push(`${t()} ${how}`)); });
        if (process.env.CHAPTER) await ev(n => { const L = __EL.lab; L.lock(L.fighters[1]); L.coach.chapter(n); }, +process.env.CHAPTER);       // CHAPTER=7: only from there on
        for (let n = 0; n < many * 1.6; n++) {            // some steps take a few goes on a slow machine (Meet it: six); one that can never be done is still found
            const s = await ev(async () => { const L = __EL.lab; for (let i = 0; i < 90 && (L.coach.rest > 0 || (L.wait > 0 && !L.coach.step?.ice) || L.hero.rush || !__EL.player.grounded); i++) await __W(50); if (!L.coach.step?.foe) L.last = null; return L.coach.step; });
            if (!s) break;
            tries[s.title] = (tries[s.title] || 0) + 1;
            if (process.env.CHAPTER) console.log(`       ${s.title}`);
            if (s.need[0] === 'lock') { await put(2, f.x, f.y); await lift(2); continue; }
            if (process.env.SHOTS && tries[s.title] === 1 && (s.foe || s.ice || s.then || n < 3)) await shot(`lesson-${element}-${n}`);
            // What comes at you: wait for it. An answer counts in the last 0.8 s (ANSWER.secs: 4.8 m at a lesson's 6 m/s).
            // Missed? Then a little later the next time, then sooner (a slow machine needs that), and round again.
            if (s.ice) { await ev(async () => { for (let i = 0; i < 100 && !__EL.lab.hero.held; i++) await __W(40); await __W(300); }); await shot('frozen'); for (let i = 0; i < 20 && await ev(() => !!__EL.lab.hero.held); i++) await draw('tap'); continue; }
            // Their shot, touched in the air, led aside and let go.
            if (s.need[0] === 'take') { const q = await ev(async () => { const L = __EL.lab, T = L.moves.take, t0 = __EL.particles.t; while (__EL.particles.t - t0 < 6) { const o = T.all(L.hero).find(o => o.wave || o.q.t > 0.25); if (o) { const g = L._glass(o.p); if (g) return [g.x, g.y]; } await new Promise(r => setTimeout(r, 8)); } return null; }); if (q) { await put(2, ...q); await put(2, q[0] - 60, q[1] - 10); await ev(() => __W(300)); await lift(2); await ev(() => __W(500)); } continue; }
            // A standing stone: a finger rests on it till it is loose, points it, and lets go.
            if (s.need[0] === 'topple') { const q = await ev(() => { const L = __EL.lab, P = L.topple; for (const [i, p] of P.posts.entries()) { const g = p.down ? null : L._glass({ x: p.x, y: p.y + 2.5, z: p.z, distanceTo: null, isVector3: true }); if (g && g.x > 70 && g.x < innerWidth - 90 && g.y > 60 && P.at(g.x, g.y) >= 0) return [g.x, g.y]; } return null; }); if (q) { await put(2, ...q); await ev(async () => { for (let i = 0; i < 60 && !__EL.lab.topple.holds.length; i++) await __W(40); }); await put(2, q[0], q[1] + 40); await ev(() => __W(200)); await lift(2); } await ev(() => __W(700)); continue; }
            if (s.foe) await ev(async ([kind, sooner]) => { const L = __EL.lab, m = L.moves, h = L.hero; const t0 = __EL.particles.t; while (__EL.particles.t - t0 < 6) { if (kind === 'answer' ? m.shots.some(q => q.by !== h && q.t > 0 && q.p.distanceTo(h.at(q.p.clone())) < 4.4 + sooner) : kind === 'meet' ? m.above.over(h) : m.shots.some(q => q.by !== h && q.v.y < -6 + sooner * 1.6)) break; await new Promise(r => setTimeout(r, 8)); } }, [s.need[0], [0, -0.7, 0.7, 1.4][(tries[s.title] - 1) % 4]]);
            if (s.stick) await stick(0, s.stick === 'up' ? 1 : -1);
            if (s.jump) await ev(async () => { __EL.player.jump(); for (let i = 0; i < 30 && __EL.lab.stance !== 'air'; i++) await __W(20); });
            if (!s.foe) await ev(() => __W(100));
            if (s.need[0] === 'draw') { if (movement === 'off') { await draw(s.draw); await idle0(); } await draw(s.draw, { stay: true }); await ev(async ([x, y]) => { const L = __EL.lab; for (let i = 0; i < 40 && !L.touch?.beat && !L.touch?.lead; i++) await __W(15); if (L.touch?.pts) L.drag(L.touch.pts.at(-1).x + 9, L.touch.pts.at(-1).y); }, [0, 0]); for (const [x, y] of [[18, 0], [40, 0], [62, -10], [66, -50], [40, -80]]) await put(2, 665 + x, 211 + y); await ev(async () => { for (let i = 0; i < 40 && !(__EL.lab.coach.rest > 0); i++) await __W(50); }); await lift(2); }
            else if (s.need[0] === 'steer') { await draw(s.draw, { stay: true }); for (const d of [20, 45, 70, 95, 120]) await put(2, 665, 211 - d); await ev(() => __W(400)); await lift(2); }
            else if (s.need[0] === 'swing') await swing(s.draw, s.pace === 'slow' ? 700 : s.pace === 'fast' ? 26 : s.draw === 'wide' ? 760 : 130);
            else if (s.great) { const q = await ev(() => { const r = document.querySelector('.tr-great').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await put(2, ...q); await put(2, q[0] - 40, q[1] - 30); await ev(() => __W(700)); await lift(2); await ev(async () => { for (let i = 0; i < 80 && !(__EL.lab.coach.rest > 0); i++) await __W(60); }); }
            else if (s.ride) { await draw(s.draw, { stay: true }); await ev(async () => { for (let i = 0; i < 60 && !(__EL.lab.coach.rest > 0); i++) await __W(60); }); await lift(2); await ev(() => __W(900)); }
            else if (s.hold) { await draw(s.draw, { stay: true }); await ev(async () => { for (let i = 0; i < 40 && !__EL.lab.holdOn; i++) await __W(50); }); await lift(2); }
            else {
                // Without moving, a string is the same motion over again, and a guard is a swipe down after it.
                const back = movement === 'off' && (s.need[1]?.endsWith('.back') || s.need[0] === 'block'), times = movement === 'off' ? { toward: 2, air: 3 }[s.need[1]?.split('.')[1]] || 1 : 1;
                if (s.before) { await draw(s.before); await idle0(); await ev(() => __W(80)); }
                for (let i = 0; i < times; i++) { if (i) await idle0(); if (s.spark === true) await spark(s.draw); else await draw(s.draw, { quick: !!s.foe }); }
                if (back) { await idle0(); await draw('down'); }
                // (A Spike as anybody would: when they go up, and the list says so beside the swipe down.)
                if (s.then) { await stick(null); if (s.title === 'Spike') await ev(async () => { const t = __EL.particles.t; while (__EL.particles.t - t < 1.6 && __EL.lab.list().find(q => q.motion === 'down')?.combo !== 'Spike') await __W(10); }); else { await idle0(); await ev(() => __W(80)); } if (s.spark === 'then') await spark(s.then); else await draw(s.then); await ev(() => __W(600)); }
            }
            await ev(s => __W(s ? 500 : 60), s.foe);
            await stick(null);
        }
        const left = await ev(() => __EL.lab.coach.step?.title), hard = Object.entries(tries).filter(([, n]) => n > 1).map(([t, n]) => `${t} ×${n}`);
        check(!left && many > 18, `the lessons for ${element === 'all' ? 'all four' : element}${movement === 'off' ? ', without moving' : ''}: ${many} steps by touch${left ? `, stuck at ${left}` : ''}${hard.length ? ` (again: ${hard.join(', ')})` : ''}${left ? ` [${await ev(() => window.__log.slice(-14).join('; '))}]` : ''}`);
    }

    // ---- 18
    if (want(18)) {
        // As it comes: no rings, and every blow is made in plain sight. Two rounds' worth, whatever they choose to do.
        const T18 = await ev(async () => { const m = await import('./src/data/training.js'); window.__T = m; return { fresh: m.CHOICES.rings[0], least: m.SKILL.normal.windup }; });
        await setup({ opponent: 'duel', theirs: 'same', skill: 'normal', element: 'all', lock: 'on', movement: 'on', hurt: 'off' }); await ev(() => __EL.lab.next());
        const plain = await ev(async () => {
            const L = __EL.lab, t0 = __EL.particles.t, out = { blows: 0, rings: 0, shapes: {}, wrong: [], quick: [], hidden: 0 }, f = L.fighters[1]; let was = null;
            const now = document.querySelector('.tr-now'); new MutationObserver(() => { if (now.classList.contains('on')) out.rings++; }).observe(now, { attributes: true, attributeFilter: ['class'] });
            f.breath = 1; f.c.wait = 0.2;
            while (__EL.particles.t - t0 < 20) {
                await new Promise(r => requestAnimationFrame(r));
                const c = f.casting, g = L.panel.tags.get(f); if (g && g.tell.style.display !== 'none') out.rings++;
                if (c && c !== was) {
                    const mv = c.mv, guard = ['guard', 'wall', 'heal'].includes(mv.kind), shape = `${__T.wayOf(mv).join('.')}.wind`;
                    out.blows++; out.shapes[f.posing?.mode] = (out.shapes[f.posing?.mode] || 0) + 1;
                    if (!f.posing?.mode?.startsWith(shape) && c.of > 0.05) out.wrong.push([mv.name, f.posing?.mode]);
                    if (!guard && !mv.id?.endsWith('.ride') && c.of < __T.SKILL.normal.windup - 0.01 && L.over === null) out.quick.push([mv.name, +c.of.toFixed(2)]);
                }
                was = c; f.breath = 1; f.winded = false;
            }
            return out;
        });
        check(T18.fresh === 'off' && plain.rings === 0 && plain.blows >= 4, `no ring unless you ask for it (${plain.blows} moves made, ${plain.rings} rings)`);
        check(!plain.wrong.length && !plain.quick.filter(q => q[1] < 0.2).length && Object.keys(plain.shapes).length >= 2, `the body says what kind of move is coming, for as long as it should; the end of a ride, seen coming anyway, is quicker (${JSON.stringify(plain)})`);
        // Pressed through the ground by a landing, they come back up, as you do. (They fell out of the world, and you had won.)
        const under = await ev(async () => {
            const L = __EL.lab, { Ground } = await import(location.pathname.replace(/\/[^/]*$/, '') + '/src/world/Ground.js'); L.start();
            const f = L.fighters[1], b = f.body; f.c.mind = () => {};        // before they can think of a ride, and hover
            await __W(300); const dig = Ground.above(b.position);
            b.position.y -= dig + 1.5; b.velocity.set(0, -17, 0); await __W(1500);
            return { up: +Ground.above(b.position).toFixed(2), won: !!L.over };
        });
        check(under.up > 0.2 && under.up < 1 && !under.won, `pressed under the ground, they come back up, and the fight goes on (${JSON.stringify(under)})`);
        // Struck while making one, a bot loses it, as you do.
        const lost = await ev(async () => { const L = __EL.lab; L.start(); await __W(100); L.next(); const f = L.fighters[1]; f.c.mind = () => {}; await __W(500); L.moves.clear(); f.breath = 1; f.restT = 0; const mv = L.cast(f, 'fire', 'tap', 'still', L.hero, { wind: 0.55 }); await __W(150); const was = !!f.casting; L.moves.hit(L.hero, f, 12, 'earth', {}); return { was, now: !!f.casting }; });
        check(lost.was && !lost.now, `hit them while they wind up, and the move is gone (${JSON.stringify(lost)})`);
        await setup({ opponent: 'duel', theirs: 'fire', skill: 'normal', element: 'all', lock: 'on', movement: 'on', hurt: 'off', rings: 'on' }); await ev(() => __EL.lab.next());
        // Every frame for a while: is the ring up exactly while a blow is being made, and does it close?
        const rings = await ev(async () => {
            const L = __EL.lab, f = L.fighters[1], t0 = __EL.particles.t, out = { missed: 0, idle: 0, up: 0, blows: 0, widest: 0, least: 9, due: 0 }; let was = false;
            const now = document.querySelector('.tr-now'); let on = 0; new MutationObserver(() => { if (now.classList.contains('on')) on++; }).observe(now, { attributes: true, attributeFilter: ['class'] });
            f.c.mind && (f.c.wait = 0.2);
            while (__EL.particles.t - t0 < 14) {
                await new Promise(r => requestAnimationFrame(r));
                const g = L.panel.tags.get(f), up = g && g.tell.style.display !== 'none', w = f.tell, seen = !!L.screen(f);
                if (w && w.k > 0.05 && seen && !up) out.missed++;
                if (up && !w) out.idle++;
                if (up) { out.up++; const k = +/scale\(([\d.]+)/.exec(g.tell.style.transform)[1]; out.widest = Math.max(out.widest, k); out.least = Math.min(out.least, k); if (!was) out.blows++; }
                was = up;
            }
            // One thrown straight at you, in a round of its own: the fight above may have been won by now, and then nothing warns you.
            L.start(); await __W(100); L.next(); { const h = L.hero, f = L.fighters[1], a = h.body.position; f.c.mind = () => {}; await __W(900); on = 0; f.body.position.set(a.x, a.y, a.z - 9); await __W(100); L.moves.cast(f, L.moveOf('fire', 'tap', 'still'), h); await __W(1200); }
            out.due = on; return out;
        });
        check(rings.blows >= 2 && rings.missed <= 2 && rings.idle <= 2 && rings.widest > 1.8 && rings.least < 1.45, `the beginner's setting: a ring closes on whoever is about to strike, and only then (${JSON.stringify(rings)})`);
        check(rings.due >= 1, `another closes on you when it is nearly there (${rings.due} times)`);
        await ev(() => { __EL.lab.fighters[1].c.mind = () => {}; });
        // Breath: back for answering, dearer for the same again.
        const read = await ev(async () => { const L = __EL.lab, h = L.hero, f = L.target; L.moves.clear(); await __W(700); h.breath = 0.3; h.readAt = undefined; f.casting = { mv: { ...L.moveOf('fire', 'tap', 'still') }, target: h, t: 5, of: 5, rest: 1 }; const b0 = h.breath; L.moves.hit(h, f, 12, 'earth', {}); const broke = h.breath - b0; const b1 = h.breath; L.onBlock(h, 'x', null); return { broke, twice: h.breath - b1, lost: !f.casting }; });
        check(read.lost && read.broke > 0.25 && read.twice === 0, `knocking a move out of their hands gives you breath, once for one blow (${JSON.stringify(read)})`);
        const dear = await ev(async () => { const L = __EL.lab, h = L.hero, cost = async ms => { L.moves.clear(); h.last = null; const out = []; for (const m of ms) { h.breath = 1; h.winded = false; h.restT = 0; h.casting = null; L.motion(m); out.push(+(1 - h.breath).toFixed(2)); await __W(300); } return out; }; return { same: await cost(['tap', 'tap', 'tap', 'tap']), mixed: await cost(['tap', 'side', 'tap', 'side']) }; });
        check(dear.same[3] > dear.same[0] * 2 && dear.mixed[3] < dear.mixed[1] * 1.05 && dear.mixed.every(c => c < 0.2), `the same move again takes more breath each time, changing it doesn't (${JSON.stringify(dear)})`);
        // Round after round, those who left take their shapes off the graphics chip with them.
        const kept = await ev(async () => { const L = __EL.lab, R = (await import('./src/engine/Renderer.js')).get().renderer, n = []; for (let i = 0; i < 9; i++) { L.start(); await __W(250); n.push(R.info.memory.geometries); } return n; });
        check(Math.max(...kept.slice(5)) <= Math.max(...kept.slice(1, 5)) + 12, `nothing piles up from round to round (${kept.join(' ')} shapes)`);
        // Out of the ice with the thumb, locked on and not.
        for (const [m, lock] of [['tap', 'on'], ['side', 'on'], ['side', 'off']]) {
            await setup({ opponent: 'partners', element: 'all', lock }); if (lock === 'on') await ev(() => __EL.lab.next());
            await ev(() => { const L = __EL.lab, f = L.onFree; L.__was ||= f; window.__how = null; L.onFree = function (g, k, w) { if (g.hero) window.__how = [w, __EL.particles.t]; return L.__was.call(this, g, k, w); }; L.moves.states.hold(L.hero, 'frozen', 2.8); window.__at = __EL.particles.t; });
            await ev(() => __W(250));
            const said = await ev(() => document.querySelector('.tr-held span').textContent); if (m === 'side' && lock === 'on') await shot('way-out');
            const at = await ev(() => __EL.particles.t); await draw(m, { quick: true }); await ev(async () => { for (let i = 0; i < 60 && __EL.lab.hero.held; i++) await __W(40); });
            const how = await ev(() => __how);
            check(how?.[0] === (m === 'tap' ? 'melted' : 'bent') && /melt/.test(said) && /throw/.test(said), `in the ice${lock === 'off' ? ', targeting off' : ''}, ${m}: ${how?.[0]}, ${(how?.[1] - at).toFixed(2)} s after the thumb went down ("${said}")`);
        }
    }

    // ---- 19
    if (want(19)) {
        // Carried, with two thumbs: the left steers, the right goes up and down and flicks aside.
        for (const el of ['all', 'water', 'fire', 'air']) {
            await setup({ element: el }); await ev(() => { __EL.lab.next(); window.__R = () => { const h = __EL.lab.hero, p = h.body.position; return { el: h.ride?.el, lift: +(h.ride?.lift ?? 0).toFixed(2), boost: h.ride?.boost > 0, y: +h.height.toFixed(2), x: p.x, z: p.z, b: h.breath }; }; });
            await draw('up', { stay: true }); await ev(async () => { for (let i = 0; i < 40 && !__EL.lab.hero.ride; i++) await __W(40); });
            const on = await ev(() => __R());
            await put(2, 606, 35); await stick(1, 0); await ev(() => __W(700));
            // The ball of wind goes up in bounces, 1.4 s each: the top of one, not wherever it is now.
            const up = await ev(async () => { let r = __R(); for (let i = 0; i < 60 && r.y <= 1.5; i++) { await __W(30); r = __R(); } return r; }); if (el !== 'all') await shot(`ride-${el}`);
            await put(2, 680, 35); const burst = await ev(async () => { for (let i = 0; i < 8; i++) { if (__R().boost) return true; await __W(20); } return false; });
            await ev(() => { __EL.lab.hero.breath = 1; });       // (how long it lasts is asked in stories.js: here a slow machine must not run it out)
            await put(2, 680, 240); await ev(() => __W(700)); const low = await ev(() => __R());
            await stick(null); await lift(2); await ev(() => __W(150)); const off = await ev(() => __R()), casts = await names();
            check(on.el === (el === 'all' ? 'earth' : el) && up.lift === 1 && up.y > 1.5 && Math.hypot(up.x - on.x, up.z - on.z) > 1.5 && burst && low.lift === -1 && !off.el && !casts.length, `${el}: swipe up and hold, and ${on.el} carries you: up ${up.y} m, a burst, down (${low.y}), off when the thumb lifts${casts.length ? ` [cast ${casts}]` : ''} ${JSON.stringify([on.el, up.lift, burst, low.lift, off.el])}`);
        }
        // Whatever is in the hands.
        await setup({}); await ev(() => __EL.lab.next()); await draw('tap', { quick: true }); await idle(); await draw('up', { stay: true }); await ev(async () => { for (let i = 0; i < 40 && !__EL.lab.hero.ride; i++) await __W(40); });
        const had = await ev(() => __R().el); await lift(2); await ev(() => __W(900));
        check(had === 'fire', `after a fireball, it is fire that carries you (${had})`);
        // Enough of it opens the ending, and it is there the next time.
        const learn = await ev(async () => { const L = __EL.lab; __cast.length = 0; L.mastery.n['ride.earth'] = 11.95; L.hero.charge = null; L.hero.breath = 1; for (let i = 0; i < 30 && !L.hero.ready; i++) await __W(50); L.startRide('earth'); for (let i = 0; i < 50 && !L.mastery.open('ride.earth'); i++) { if (L.hero.ride) L.hero.ride.lift = 1; await __W(40); } await __W(800); const said = document.querySelector('.tr-combo b').textContent; L.moves.rides.off(L.hero, 'let'); await __W(200); return { said, kept: JSON.parse(localStorage.getItem('elemental.training')).mastery['ride.earth'], cast: __cast.splice(0) }; });
        check(/Slab Throw/.test(learn.said) && learn.kept === 12 && learn.cast.includes('Slab Throw'), `ridden long enough, letting go throws the slab, and that is kept (${JSON.stringify(learn)})`);
        await ev(() => { __EL.lab.mastery.n = Object.fromEntries(Object.keys(__EL.lab.mastery.n).map(k => [k, 0])); });
    }

    // ---- 11
    if (want(11)) {
        await page.goto(`${BASE}?scene=courtyard`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
        check(await ev(() => !__EL.lab && !document.querySelector('.tr') && !__EL.vitals.soften && !__EL.vitals.floor), 'any other scene has none of it');
    }

    check(!errors.length, `no page errors${errors.length ? ': ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''}`);
    await browser.close();
    console.log(bad ? `TRAINING FAIL (${bad})` : 'TRAINING OK');
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
