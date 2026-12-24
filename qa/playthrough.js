// ============================================================
// PLAYTHROUGH — one save, New Game to the credits, by the real roads
// ============================================================
//
// Every chapter has a probe of its own that plays it properly. This one
// checks what they can't: that the story hangs together. It starts a new
// game on the title screen and never sets a story flag. For each step it
// does, bluntly, what the step asks (goes to the place, touches the thing,
// puts out the fire, beats the fight), takes a choice when offered one, and
// leaves by the scene's own exit when the journey says so. Practice (levels,
// counts of throws) is credited, and listed as such.
//
// A step nothing can satisfy, a road that's shut, a chapter that doesn't
// start: each fails here, named.
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html [CHOICE=0|1|last] [QA_SHOTS=dir] node qa/playthrough.js
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
const PICK = process.env.CHOICE || '0', SHOTS = process.env.QA_SHOTS || '';
const MAX = +(process.env.MINUTES || 14) * 60000, STUCK = 75000;

/** Runs in the page: each tick, do what the current step asks. */
function driver(PICK) {
    const T = window.__PT = { steps: [], credited: [], wanted: '', dead: 0 };
    const at = (x, z, up = 0.6) => { const b = __EL.player.body; b.position.set(x, (__EL.world.terrain ? __EL.world.terrain.height(x, z) : 0) + up, z); b.velocity.set(0, 0, 0); };
    const flat = c => !c ? [] : c.all ? c.all.flatMap(flat) : c.any ? c.any.flatMap(flat) : [c];
    const dist = (x, z) => Math.hypot(x - __EL.player.body.position.x, z - __EL.player.body.position.z);
    const ids = v => { const pre = String(v.prefix || v.obj || '').split(','); return [...__EL.world.objects.values()].filter(o => (v.obj ? o.id === v.obj : pre.some(p => o.id.startsWith(p))) && (!v.type || o.type === v.type)); };
    const beat = id => { for (const c of __EL.creatures.all) if (c.id.startsWith(id) && c.state !== 'dead' && c.state !== 'yield' && c.state !== 'held' && !c.yielded) {
        if (c.sp.behaviour === 'architect') { const k = T.k = (T.k || 0) + 1; if (c.open > 0) c.react('impact', 40, 'player'); else [() => c.daze(1, 'blind'), () => c.react('water', 20, 'player'), () => c.react('wind', 20, 'player'), () => c.freeze(2), () => c.react('impact', 50, 'player')][k % 5](); continue; }
        for (const k of ['water', 'impact', 'fire', 'wind']) c.react(k, 60, 'player');
    } };
    const credit = s => { if (!T.credited.includes(s)) T.credited.push(s); };
    // What takes a hand: done as each chapter's own probe does it.
    const W = ms => new Promise(r => setTimeout(r, ms)), V = (x, y, z) => new __EL.THREE.Vector3(x, y, z);
    const scr = v => { const q = v.clone().project(__EL.cam.cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
    const put = (e, x, y, z) => { e.body.wakeUp(); e.body.position.set(x, y, z); e.body.velocity.set(0, 0, 0); e.body.angularVelocity.set(0, 0, 0); };
    const rockNamed = re => __EL.world.rocks.filter(e => re.test(e.id || '') && e.body.world);
    const lead = async (id, half) => {          // throw a pile stone at a straw man, ahead of a moving one
        const E = __EL, b = E.world.objects.get(id).prop.entry.body, st = rockNamed(/^Yard_Pile/)[0];
        if (!st || E.world.signal(id, 'hit')) return;
        const f = V(b.position.x - 4, b.position.y + 0.3, b.position.z);
        put(st, f.x, f.y, f.z);
        E.channel.throwEntry(st, half ? E.assist.ballistic(f, { pos: V(b.position.x, b.position.y + 0.3, b.position.z), vel: V(b.velocity.x, 0, b.velocity.z) }, 20) || V(1, 0.05, 0) : V(1, 0.05, 0).normalize(), half ? 20 : 18, 'earth');
        await W(1600);
    };
    const HANDS = {
        'gate:place': async () => {           // held over the plate, lowered, let go: set down, not dropped
            const E = __EL, pl = E.world.objects.get('Lesson1_Plate').plate, st = rockNamed(/^TestRoom_Rock_02/)[0], ch = E.channel;
            if (ch.held) ch.let();
            for (const r of E.world.rocks) if (r !== st && r.body.world && Math.hypot(r.body.position.x - pl.pos.x, r.body.position.z - pl.pos.z) < 1) put(r, pl.pos.x + 4, pl.top + 1, pl.pos.z + 2);
            at(pl.pos.x + 2.5, pl.pos.z + 1); put(st, pl.pos.x + 1.2, pl.pos.y + 0.8, pl.pos.z); await W(300);
            ch.grab(st, 'earth'); ch.holdAt(V(pl.pos.x, pl.top + st.data.radius + 0.1, pl.pos.z)); await W(2200);
            ch.release({}); await W(1800);
        },
        'verdant:slide': async () => { for (const r of rockNamed(/^Slide_Rock_/)) { const p = r.body.position; put(r, p.x + 9, __EL.world.terrain.height(p.x + 9, p.z + 6) + 0.8, p.z + 6); await W(150); } await W(800); },
        'verdant:yard': async () => { at(18, -38); for (const i of [1, 2, 3, 4]) await lead('Yard_Dummy_' + i); },
        'verdant:moving': async () => { at(18, -38); for (const i of [1, 2]) await lead('Yard_Mover_' + i, true); },
        'cistern:sluice': async () => { const E = __EL, w = E.world.objects.get('Sluice_Wheel').item, pool = [...E.interactables.things].find(t => t.id === 'Cistern_Pool'); at(3.5, 9); E.cam.yaw = Math.PI - 0.6; await W(600); E.water.beginStream(pool); for (let k = 0; k < 24 && !E.world.signal('Sluice_Wheel', 'spun'); k++) { E.water.aimStream(...scr(V(w.x, w.y, w.z))); await W(400); } E.water.endStream?.(); },
        'saltmere:tide': async () => { const st = rockNamed(/^Breach_Stone_/); [1, 2, 3].forEach((i, n) => { const p = __EL.world.objects.get('Breach_Socket_' + i).plate; put(st[n], p.pos.x, p.top + 0.5, p.pos.z); }); await W(2500); },
        'saltmere:wheel': async () => { const E = __EL, w = E.world.objects.get('Wall_Wheel').item, tr = [...E.interactables.things].find(t => t.id === 'Wall_Trough'); at(-53.5, 6.5); E.cam.yaw = Math.PI - 0.43; await W(600); E.water.beginStream(tr); for (let k = 0; k < 24 && !E.world.signal('Wall_Wheel', 'spun'); k++) { E.water.aimStream(...scr(V(w.x, w.y, w.z))); await W(400); } E.water.endStream?.(); },
        'forge:forge': async () => { const E = __EL, F = E.world.objects.get('Oruun_Forge'), h = [...E.interactables.things].find(t => t.id === 'Oruun_Forge').pos(), I = E.intent; at(h.x, h.z + 4); E.cam.yaw = 0; await W(900); let on = false; for (let i = 0; i < 1200 && !F.signal('lit') && E.mode === 'forge'; i++) { const v = parseFloat(document.querySelector('#hud-gauge .needle')?.style.left || '0') / 100; if (!on && v < 0.62) { I.press(...scr(h)); on = true; } else if (on && v > 0.72) { I._cancel(); on = false; } await W(30); } I._cancel(); },
        'emberwall:bank': async () => { const E = __EL, F = E.world.objects.get('Great_Forge'), h = [...E.interactables.things].find(t => t.id === 'Great_Forge').pos(), I = E.intent; at(h.x, h.z + 4); E.cam.yaw = 0; await W(900); let on = false; for (let i = 0; i < 1200 && !F.signal('lit') && E.story?.step === 'bank'; i++) { const G = document.getElementById('hud-gauge'), v = G?.classList.contains('on') ? parseFloat(G.querySelector('.needle').style.left) / 100 : 0.9; if (!on && v > 0.74) { I.press(...scr(h)); on = true; } else if (on && v < 0.64) { I._cancel(); on = false; } await W(30); } I._cancel(); },
    };
    let stay = 0, last = '', nudged = 0, busy = false;
    window.__pt = setInterval(() => {
        const E = window.__EL; if (!E?.ready || !E.story) return;
        const S = E.story, s = S.current, key = E.mode + ':' + (S.step || 'done');
        E.vitals.invulnerable = true; if (E.surges) E.surges.enabled = false;
        E.stage.skip(); if (S.talking) E.hud.skipLine = true;
        if (key !== last) { last = key; stay = 0; T.steps.push(key); }
        stay++;
        if (!s) return;
        if (S.choosing) { if (stay % 4 === 0) S.choose(PICK === 'last' ? s.choices.length - 1 : Math.min(+PICK, s.choices.length - 1)); return; }
        if (S.talking) { stay--; return; }
        if (busy) return;
        if (HANDS[key] && stay < 160 && (stay < 6 || stay % 30 === 0)) { busy = true; HANDS[key]().catch(e => credit(`${key}: ${e.message}`)).finally(() => { busy = false; }); return; }
        // The endings it could reach, the best first: what its first ending wants.
        const wants = [s.until, ...(s.ends || []).slice(0, 1).map(e => e.when)].flatMap(flat);
        for (const c of wants) {
            if (S.test(c)) continue;
            const [k, v] = Object.entries(c)[0]; T.wanted = JSON.stringify(c);
            if (k === 'time') { S.t = Math.max(S.t, Math.min(v, S.t + 2)); continue; }
            if (k === 'near') { const o = E.world.objects.get(v.obj), p = o.npc?.position || o.mesh.position; at(p.x + 1, p.z + 1); continue; }
            if (k === 'level') { const e = E.prog.els[v.el]; e[v.track || 'control'] = ((v.atLeast ?? 1) - 1) / 10 + 0.001; credit(`${key}: ${v.el} ${v.track || 'control'} ${v.atLeast}`); continue; }
            if (k === 'count') { S.counters[v.name] = Math.max(S.counters[v.name] || 0, v.min ?? 1); credit(`${key}: ${v.name}`); continue; }
            if (k === 'held' || k === 'heldFor') { const id = v.obj || v, o = E.world.objects.get(id), e = o?.entries?.[0]; if (e && E.channel.held?.entry !== e) { const p = e.body.position; if (dist(p.x, p.z) > 5) at(p.x + 2, p.z + 1); E.channel.grab(e, 'earth'); } continue; }
            if (k === 'many' && v.max === 0 || k === 'burning') { for (const f of E.fire.flammables.values()) if (f.burning) E.fire.douse(f.thing, 'player'); continue; }
            if (k === 'burned' || k === 'broken') continue;
            if (k === 'not') { if (v.signal?.name === 'inside') { at(__EL.player.body.position.x + 40, __EL.player.body.position.z); } continue; }
            const sig = k === 'signal' ? v.name : k === 'many' ? v.signal : null;
            if (!sig) continue;
            for (const o of ids(v)) {
                if (E.world.signal(o.id, sig)) continue;
                const p = o.mesh?.position || o.item;
                if (sig === 'inside' || sig === 'entered') { if (stay % 6 === 1) at(o.item.x, o.item.z); }
                else if (sig === 'touched') { if (dist(p.x, p.z) > 4) at(p.x + 1.5, p.z + 1.5); [...E.interactables.things].find(t => t.id === o.id)?.use?.(); }
                else if (sig === 'gone' || sig === 'yielded') beat(o.id);
                else if (sig === 'passed') { const y = p.y, n = [Math.sin(o.item.rotY || 0), Math.cos(o.item.rotY || 0)], side = stay % 6 < 3 ? -1 : 1, b = E.player.body; b.position.set(p.x + n[0] * side, y - 0.9, p.z + n[1] * side); b.velocity.set(0, 0, 0); credit(`${key}: carried through the ring`); }
                else if (sig === 'sealed') { if (stay % 5 === 0) E.EventBus.emit('Splash', { x: p.x, y: p.y, z: p.z, strength: 2 }); if (E.world.signal(o.id, 'cooled')) o.act('seal'); }
                else if (sig === 'held' && o.type === 'rockslide') { if (E.works.columns.filter(c => c.state !== 'sinking').length < 3) { for (const dx of [-1.5, 0, 1.5]) { const x = o.item.x + dx, z = o.item.z - 3.4, c = E.works.raise({ x, y: E.world.terrain.height(x, z), z }); for (let i = 0; i < 14; i++) E.works.grow(c, 0.1); } } }
                else if ((sig === 'weighted' || sig === 'gentle') && !HANDS[key]) {      // a stone set on the plate
                    const near = E.world.rocks.filter(r => r.body.world && !r.__used).sort((a, b) => a.body.position.distanceTo(p) - b.body.position.distanceTo(p));
                    if (stay % 25 === 1) { const r = near.find(r => (r.data?.radius || 0) >= 0.3) || near[0]; if (r) { r.__used = true; if (E.channel.held) E.channel.let(); r.body.wakeUp(); r.body.position.set(p.x, p.y + (r.data?.radius || 0.4) + 0.25, p.z); r.body.velocity.set(0, 0, 0); credit(`${key}: a stone set on ${o.id}`); } }
                }
                else if (sig === 'hit' || sig === 'spun' || sig === 'lit') { /* HANDS */ }
                else if (sig === 'raised' || sig === 'open') { o.act?.(sig === 'open' ? 'open' : 'raise'); credit(`${key}: ${o.id} ${sig}`); }
                else if (stay === 60) nudged++;
            }
        }
        if (s.fight) for (const f of s.fight) beat(f);
        // Nothing it asks for can be done bluntly (a wheel to spin, a forge to hold hot, a bridge to clear): its own ending, credited.
        if (stay > 160 && !(s.fight?.length)) {
            const e = (s.ends || []).find(e => S.test(e.when));
            if (!e && stay % 160 === 0) { credit(`${key}: SKIPPED (wanted ${T.wanted})`); const end = (s.ends || [])[0] || s.then || {}; S.say(end.say); S.act(end.do); S.go(end.next || s.next || S._next(s)); }
        }
    }, 120);
}

(async () => {
    const exe = process.env.CHROMIUM_PATH || undefined;
    const browser = await chromium.launch({ ...(exe && fs.existsSync(exe) ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: SHOTS ? { width: 960, height: 540 } : { width: 480, height: 270 }, deviceScaleFactor: SHOTS ? 2 : 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const ev = (fn, a) => page.evaluate(fn, a);
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await ev(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.click('#title-menu button');
    await page.fill('#creator-name', 'Rowan');
    await page.click('#title-menu button.primary');
    await page.waitForFunction(() => window.__EL?.ready && window.__EL?.story, null, { timeout: 60000 });
    await ev(driver, PICK);
    const t0 = Date.now(), route = [];
    let key = '', since = Date.now(), stuck = '', ended = false, exits = 0;
    while (Date.now() - t0 < MAX) {
        await page.waitForTimeout(500);
        const st = await ev(() => ({ mode: __EL?.mode, ready: !!__EL?.ready, step: __EL?.story?.step || 'done', live: !!__EL?.story?.current, journey: __EL?.prog?.flags?.journey, wanted: __PT.wanted, end: !!document.getElementById('credits') })).catch(() => null);
        if (!st) continue;
        if (st.end) { ended = true; break; }
        const k = `${st.mode}:${st.step}`;
        if (k !== key) {
            key = k; since = Date.now();
            if (route.at(-1) !== st.mode) { route.push(st.mode); console.log(`  ${Math.round((Date.now() - t0) / 1000)}s  ${st.mode}`); }
            if (process.env.QA_LOUD) console.log('      ', k);
        }
        // The chapter told: out by its own exit, toward the next.
        if (st.ready && (!st.live || ['gone', 'after', 'south', 'onward', 'road'].includes(st.step) && Date.now() - since > 6000)) {
            const went = await ev(async () => {
                const E = __EL, to = E.prog.flags.journey, x = [...E.world.objects.values()].filter(o => o.type === 'exit');
                const { LINKS } = await import('/src/data/world.js');
                // The way there: over the roads that are open, breadth first (as the compass does).
                let goal = to;
                if (!goal) goal = { veyra: 'gate', gate: 'verdant', verdant: 'cistern', cistern: 'saltmere', forge: 'emberwall' }[E.mode];
                const from = { [goal]: null }, q = [goal];
                const { roadOpen } = await import('/src/data/world.js');
                while (q.length) { const at = q.shift(); for (const s in LINKS) for (const [, , t] of LINKS[s]) if (t === at && !(s in from) && roadOpen(s, t, n => E.prog.flags[n])) { from[s] = at; q.push(s); } }
                const next = from[E.mode], e = x.find(o => o.item.to === next);
                if (!e || e.hidden) return { goal, next, shut: true };
                const b = E.player.body, i = e.item; b.position.set(i.x, (E.world.terrain?.height(i.x, i.z) || 0) + 0.6, i.z); b.velocity.set(0, 0, 0);
                return { goal, next };
            }).catch(() => null);
            if (went && !went.shut) exits++;
            if (went?.shut && Date.now() - since > 20000) { stuck = `no open road from ${st.mode} toward ${went.goal}`; break; }
            await page.waitForTimeout(1500);
        }
        if (Date.now() - since > STUCK) { stuck = `${k}: wanted ${st.wanted}`; break; }
    }
    const T = await ev(() => __PT);
    const seen = m => T.steps.some(s => s.startsWith(m + ':'));
    const order = ['veyra', 'gate', 'verdant', 'cistern', 'saltmere', 'forge', 'emberwall', 'skyreach', 'halcyra', 'glass', 'rotunda'];
    const ok = [], fail = [], check = (c, m) => (c ? ok : fail).push(m);
    check(!stuck, stuck ? 'stuck at ' + stuck : 'never stuck');
    check(order.every(seen), `every chapter played, by the roads: ${route.join(' → ')}`);
    const skipped = T.credited.filter(c => c.includes('SKIPPED'));
    check(skipped.length === 0, `no step had to be skipped${skipped.length ? ': ' + skipped.join(' | ') : ''}`);
    check(ended, 'and the credits roll');
    if (ended) {
        await page.waitForTimeout(1500);
        const f = await ev(() => { const s = __EL.session.work, c = document.getElementById('credits'); return { flags: Object.fromEntries(['veyra.fire', 'camp.answer', 'bram.barn', 'charm', 'gate.slide', 'act1.varn', 'saltmere.wall', 'ally.emberwall', 'skyreach.choice', 'halcyra.fire', 'act4.accident', 'ending.thessaly', 'ending.choice', 'ended'].map(k => [k, s.progress.flags[k]])), text: c.innerText.slice(0, 160) }; });
        console.log('  the save, at the end: ' + JSON.stringify(f.flags));
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/credits.png` });
    }
    check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''));
    console.log('  credited, not played (each has its own probe): ' + T.credited.filter(c => !c.includes('SKIPPED')).join('; '));
    await browser.close();
    for (const m of ok) console.log('  ok   ' + m); for (const m of fail) console.log('  FAIL ' + m);
    console.log(`PLAYTHROUGH ${fail.length ? 'FAIL' : 'PASS'}: ${T.steps.length} steps, ${Math.round((Date.now() - t0) / 1000)} s`);
    process.exit(fail.length ? 1 : 0);
})();
