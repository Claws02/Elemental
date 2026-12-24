// ============================================================
// CISTERN — Act II's road south: Bram, and Lesson II (Water) (scenes/cistern.json)
//
//   1. Bram has caught up at the border; your answer remembered; Veyra's news
//   2. Cael leads south to the Sunken Cistern, Bram follows
//   3. a travellers' cart catches: Water answers now (trained, charm or no);
//      a stream drawn from the pool and aimed puts it out, and it's care
//      whose camp it was: the traveller, his question, his coin; Cael misses him
//   4. a stream held on the sluice wheel turns it and raises the gate
//   5. on south, through the throat: the lesson told (lesson2)
//
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/cistern.js
// ============================================================
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');

(async () => {
    const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
    const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
    const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const pass = [], fail = [];
    const check = (ok, msg) => { (ok ? pass : fail).push(msg); if (process.env.QA_LOUD) console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
    // Act I told, the charm worn (Water wild and stilled), arriving from the Reach.
    await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}?scene=gate`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EL?.ready, null, { timeout: 90000 });
    await page.evaluate(() => { const f = __EL.prog.flags; Object.assign(f, { lesson1: { outcome: 'quiet' }, prologue: 'done', 'act1.mill': 'done', 'act1.yard': 'done', 'act1.ruin': 'done', charm: 'worn', 'veyra.fire': 'some' }); __EL.prog.setState('earth', 'trained'); __EL.prog.setState('water', 'wild'); __EL.prog._save(); __EL.travel('cistern', 'from_verdant'); });
    await page.waitForFunction(() => window.__EL?.mode === 'cistern' && window.__EL?.ready, null, { timeout: 90000 });
    await page.waitForTimeout(1200);
    const r = await page.evaluate(async () => {
  const W = ms => new Promise(r => setTimeout(r, ms)), E = __EL, out = {};
  const skip = async until => { for (let i = 0; i < 200 && !until(); i++) { E.hud.skipLine = true; await W(120); } };
  const at = (x, z) => { const B = E.player.body, T = E.world.terrain; B.position.set(x, T.height(x, z) + 0.6, z); B.velocity.set(0, 0, 0); };
  const scr = v => { const q = v.clone().project(E.cam.cam); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; };
  out.start = { step: E.story?.step, bram: E.world.objects.has('Bram'), cael: E.world.objects.has('Cael'), canWater: E.prog.has('water') };
  await skip(() => E.story.choosing); E.story.choose(1);
  await skip(() => E.story.step === 'road'); out.road = { cael: E.world.objects.get('Cael').npc.role, bram: E.world.objects.get('Bram').npc.role };
  at(0, -12); await W(1500);
  out.smoke = { step: E.story.step, burning: [...E.fire.flammables.values()].filter(f => f.burning).length, canWater: E.prog.has('water'), water: E.prog.state('water') };
  // Draw a stream and play it on the fires.
  const pool = [...E.interactables.things].find(t => t.id === 'Cistern_Pool');
  // The stream rises where the finger touches the water, not at the near edge.
  at(0, -7);
  const lvl = E.water.sources.find(s => s.thing === pool).surface.y, far = new E.THREE.Vector3(1.5, lvl, 4.5);
  let seen = null;
  for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) { E.cam.yaw = yaw; await W(400); const q = far.clone().project(E.cam.cam); if (q.z < 1 && Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9) { seen = scr(far); break; } }
  const near = E.water.sources.find(s => s.thing === pool).surfaceFor(E.player.position);
  out.press = seen ? (E.water.beginStream(pool, seen.x, seen.y), { from: +E.water.stream.source.surface.distanceTo(far).toFixed(2), nearEdge: +near.distanceTo(far).toFixed(2) }) : 'unseen';
  E.water.collapse();
  at(-8, -1); E.cam.yaw = Math.PI / 2 + 0.2; await W(800);
  const outs = []; E.EventBus.on('FireOut', e => outs.push((e.doused ? 'D:' : e.burnedOut ? 'B:' : 'O:') + e.id));
  out.began = E.water.beginStream(pool);
  for (let k = 0; k < 40 && E.story.step === 'smoke'; k++) {
    const f = [...E.fire.flammables.values()].filter(f => f.burning).sort((a, b) => a.thing.pos().distanceTo(E.player.position) - b.thing.pos().distanceTo(E.player.position))[0];
    if (!f) break;
    const s = scr(f.thing.pos()); E.water.aimStream(s.x, s.y); await W(500);
  }
  E.water.endStream?.();
  await skip(() => E.story.step === 'stranger');
  const camp = { flag: E.prog.flags['lesson2.camp'], care: E.ledger.get('care'), step: E.story.step };
  // Whose camp it was: an old man in Bram's blanket, met while Cael is up on the rim; your answer is kept.
  const N = id => E.world.objects.get(id), old = N('Traveller'), G = id => E.world.signal(id, 'visible');
  await skip(() => !E.story.talking); await W(5500);
  out.stranger = { there: G('Traveller'), cael: G('Cael'), look: old.item.look, name: old.item.name };
  { const p = old.npc.position; at(p.x + 1.5, p.z + 1); }
  await skip(() => E.story.choosing); out.stranger.step = E.story.step; E.story.choose(1);
  await skip(() => E.story.step === 'missed'); await W(300);
  out.stranger.back = G('Cael');
  await skip(() => E.story.step === 'flock');
  Object.assign(out.stranger, { answer: E.prog.flags['camp.answer'], gone: !G('Traveller'), named: E.story.steps.some(s => /Thessaly/.test(JSON.stringify(s))) });
  out.outs = outs; out.dist = [...E.fire.flammables.values()].filter(f => /Camp/.test(f.thing.id)).slice(0,3).map(f => +f.thing.pos().distanceTo(E.player.position).toFixed(1));
  out.camp = camp;
  // The flock the smoke drew: revealed, and the story waits until it's gone.
  await skip(() => !E.story.talking);
  const birds = E.creatures.all.filter(c => c.group.item.id === 'Cistern_Flock');
  out.flock = { step: E.story.step, birds: birds.length, up: birds.every(c => !c.gone) };
  for (const c of birds) c.react('water', 999, 'player');
  await skip(() => E.story.step === 'drill'); await skip(() => !E.story.talking);
  out.flock.after = E.story.step;
  // The drill: a real douse on a bundle Cael lit is Water Control, and the next bundle catches. One that burns away
  // first is replaced (renewed) and the turn passes on.
  const lit = () => [...E.fire.flammables.values()].filter(f => f.burning && /^Drill_Hay/.test(f.thing.id));
  const c0 = E.prog.control('water'), orb0 = E.prog.can('orb');
  at(5.5, -8); E.cam.yaw = Math.PI - 0.3; await W(400);
  E.water.beginStream(pool);
  let doused = null;
  for (let k = 0; k < 80 && !doused; k++) {
    const f = lit()[0];
    if (f) { const s = scr(f.thing.pos()); E.water.aimStream(s.x, s.y); }
    await W(150);
    doused = outs.find(o => o.startsWith('D:Drill_'));
  }
  E.water.endStream?.(); await W(800);
  out.drill = { outs: outs.filter(o => /Drill/.test(o)), doused, c: +(E.prog.control('water') - c0).toFixed(3), next: lit().map(f => f.thing.id), orb0, objective: document.querySelector('#hud-objective .text')?.textContent };
  E.prog.els.water.control = 0.2;                          // the rest of the drill: level 3
  await skip(() => E.story.step === 'orb'); await skip(() => !E.story.talking);
  out.orb = { step: E.story.step, learned: E.prog.flags['learned.orb'], can: E.prog.can('orb') };
  // Tear it free and throw it.
  E.water.beginStream(pool); await W(300);
  const orb = E.water.snap();
  if (orb) E.channel.throwEntry(orb.entry, new E.THREE.Vector3(1, 0.2, 0).normalize(), 10, 'water');
  await skip(() => E.story.step === 'sluice');
  out.orb.thrown = !!orb; out.orb.after = E.story.step;
  // The wheel.
  at(3.5, 9); E.cam.yaw = Math.PI - 0.6; await W(800);
  E.water.beginStream(pool);
  const w = E.world.objects.get('Sluice_Wheel').item;
  for (let k = 0; k < 24 && !E.world.signal('Sluice_Wheel', 'spun'); k++) { const s = scr(new E.THREE.Vector3(w.x, w.y, w.z)); E.water.aimStream(s.x, s.y); await W(500); }
  out.wheel = { spun: E.world.signal('Sluice_Wheel', 'spun'), turning: E.world.signal('Sluice_Wheel', 'turning') };
  E.water.endStream?.();
  await skip(() => E.story.step === 'ready'); await skip(() => !E.story.talking);
  out.ready = { step: E.story.step, objective: document.querySelector('#hud-objective .text')?.textContent };
  E.prog.els.water.control = 0.3;                          // level 4: ready
  await skip(() => E.story.step === 'onward'); await W(2000);
  out.ready.unready = E.prog.flags['lesson2.unready'] ?? null;
  out.gate = { open: E.world.signal('Sluice_Gate', 'open'), step: E.story.step, lesson2: E.prog.flags.lesson2 };
  at(0, 44); await W(1500);
  out.end = E.story.step;
  return out;
});

    check(r.start.step === 'bram' && r.start.bram && r.start.cael && !r.start.canWater, `arriving: Bram has caught up at the border; Water still stilled by the charm (${JSON.stringify(r.start)})`);
    check(r.press.from < 0.6 && r.press.nearEdge > 4, `pressed on the far side of the pool, the stream rises there, not at the edge nearest you (${JSON.stringify(r.press)})`);
    check(r.road.cael === 'lead' && r.road.bram === 'follow', `Cael leads south to the cistern, Bram follows (${JSON.stringify(r.road)})`);
    check(r.smoke.step === 'smoke' && r.smoke.burning >= 1 && r.smoke.canWater && r.smoke.water === 'trained', `at the cistern the cart catches; Water answers now, trained (${JSON.stringify(r.smoke)})`);
    check(r.began && r.outs.some(o => o.startsWith('D:Camp_')) && r.camp.flag === 'saved' && r.camp.care > 0, `a stream drawn from the pool and aimed puts the fire out: the camp saved, and it's care (${JSON.stringify({ outs: r.outs, camp: r.camp })})`);
    check(r.stranger.there && !r.stranger.cael && r.stranger.step === 'traveller' && r.stranger.answer === 'learning' && r.stranger.back && r.stranger.gone && !r.stranger.named,
        `the camp was an old man's: he asks if it ever gets away from you, and goes; Cael misses him, and nobody has his name (${JSON.stringify(r.stranger)})`);
    check(r.flock.step === 'flock' && r.flock.birds >= 2 && r.flock.up && r.flock.after === 'drill', `the smoke draws a flock of Emberwings: a fight, and the lesson waits until they're grounded (${JSON.stringify(r.flock)})`);
    check(r.drill.doused && Math.abs(r.drill.c - 0.03) < 0.001 && r.drill.next.length === 1 && 'D:' + r.drill.next[0] !== r.drill.doused && !r.drill.orb0 && /Water Control \d+ of 3/.test(r.drill.objective || ''),
        `the drill: Cael lights a bundle; put out, it's Water Control (+0.03) and the next one catches (a burned one is renewed); no orb yet (${JSON.stringify(r.drill)})`);
    check(r.orb.step === 'orb' && r.orb.learned === 'yes' && r.orb.can && r.orb.thrown && r.orb.after === 'sluice', `at Water Control 3 the orb is taught: torn free and thrown, the lesson moves on (${JSON.stringify(r.orb)})`);
    check(r.ready.step === 'ready' && /Water Control \d+ of 4/.test(r.ready.objective || '') && r.ready.unready === null, `the soft gate: practise to Water Control 4, and Cael calls it ready (${JSON.stringify(r.ready)})`);
    check(r.wheel.spun && r.gate.open, `a stream held on the wheel turns it, and the sluice gate rises (${JSON.stringify({ wheel: r.wheel, gate: r.gate })})`);
    check(r.gate.lesson2 === 'done' && r.end === 'done', `on south through the throat: Lesson II told (${JSON.stringify({ gate: r.gate, end: r.end })})`);
    check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await browser.close();
    console.log(pass.map(p => '  ok   ' + p).join('\n'));
    if (fail.length) { console.log(fail.map(p => '  FAIL ' + p).join('\n')); console.log('CISTERN FAIL'); process.exit(1); }
    console.log('CISTERN PASS');
})();
