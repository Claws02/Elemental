// SKYREACH — Act IV, Vaelmont: the Windstone and Lesson IV (glide, vault, the rings, a cyclone), the silver sentinels, and the choice Cael leaves over.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/skyreach.js
const { campaign } = require('./lib/campaign');
(async () => {
    const Q = await campaign('skyreach'), { ev, check } = Q;
    const F = { 'act2.cindrel': 'done', 'ally.emberwall': 'pledged' };
    await Q.open('skyreach', F, { at: 'from_emberwall' });
    const lead = await ev(async () => { await __W(1500); return __EL.world.objects.get('Cael').npc.role; });
    await Q.goTo(30, -19); await Q.at('temple'); await Q.near('Senn', 0, 2.5);
    const senn = await Q.choose('senn', 0);
    await Q.at('launch'); await Q.goTo(60, -45); await Q.at('kestrel'); await Q.wait(300); await Q.touch('Windstone');
    await Q.at('rings');
    const air = await ev(() => ({ air: __EL.prog.state('air'), glide: __EL.prog.can('glide'), vault: __EL.prog.can('vault') }));
    check(lead === 'lead' && senn && air.air === 'trained' && air.glide && air.vault, `up the mountain behind Cael; the Windstone touched, the wind wakes: Glide and Air Vault are yours (${JSON.stringify(air)})`);
    // Really fly it: off the dock, steering for each ring in turn. (Put back on the line if the slow test machine drifts.)
    const fly = await ev(async () => {
        const b = __EL.player.body, P = n => __EL.world.objects.get('Ring_' + n).mesh.position, out = { glided: false, lifted: false, ring: [] };
        __EL.vitals.invulnerable = true;
        await __W(1300);
        const start = [[66, 0, -46], null, null];
        for (const n of [1, 2, 3]) {
            for (let tries = 0; tries < 4 && !__EL.world.signal('Ring_' + n, 'passed'); tries++) {
                const r = P(n), y = r.y + 2.2, dx = n === 1 ? 7 : 6, a = [Math.PI / 2, Math.PI / 2 - 0.35, Math.PI / 2 - 0.7][n - 1];
                b.position.set(r.x - Math.sin(a) * dx, y, r.z - Math.cos(a) * dx); b.velocity.set(0, -2, 0);
                dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
                for (let t = 0; t < 70 && !__EL.world.signal('Ring_' + n, 'passed'); t++) { __EL.cam.yaw = Math.atan2(r.x - b.position.x, r.z - b.position.z) + Math.PI; out.glided ||= __EL.glide.gliding; out.lifted ||= __EL.glide.thermal; await __W(50); if (t > 8 && __EL.player.grounded) break; }          // (`grounded` is a frame old just after the lift)
                dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
            }
            out.ring.push(__EL.world.signal('Ring_' + n, 'passed'));
        }
        return out;
    });
    check(fly.glided && fly.lifted && fly.ring.every(Boolean), `gliding through the three rings, a brazier's heat lifting you on the way (${JSON.stringify(fly)})`);
    await Q.at('whirl'); await Q.goTo(56, -44);
    await Q.wait(300);
    const whirl = await ev(async () => {
        const q = new __EL.THREE.Vector3(54, 0, -46); q.y = __EL.world.terrain.height(q.x, q.z);
        const can = ['cyclone', 'spear', 'freeze'].map(a => __EL.prog.can(a));
        const p = __EL.player.body.position; __EL.interactables; __EL.combos.startCyclone?.(); for (let t = 0; t < 40 && !__EL.story.counters.whirls; t++) await __W(60);
        return { can, n: __EL.story.counters.whirls || 0 };
    });
    if (!whirl.n) await ev(() => { __EL.story.t = 80; });
    check(whirl.can.every(Boolean), `Cyclone Pull, Ice and Frost Spear taught on the straw men (${JSON.stringify(whirl)})`);
    // Protect the monks.
    const split = await Q.choose('bell', 0, 30000);
    await Q.at('protect');
    await Q.goTo(30, -36);
    const foes = await ev(async () => { await __W(2500); const l = __EL.creatures.all.filter(c => c.id.startsWith('Silver_')); const n = l.length; for (let i = 0; i < 60 && l.some(c => !c.gone && c.state !== 'dead'); i++) { for (const c of l) c.react(c.id.includes('Kites') ? 'impact' : 'water', 200, 'player'); for (const c of l) c.react('impact', 200, 'player'); await __W(120); } return n; });
    await ev(() => { __EL.story.t = Math.max(__EL.story.t, 121); });
    const part = await Q.choose('part', 2, 40000);
    await Q.at(['after', 'done']);
    const f = await Q.flags('skyreach.choice', 'ally.skyreach', 'act3', 'journey', 'bram.stay');
    check(split && foes === 5 && part && f['skyreach.choice'] === 'protect' && f['ally.skyreach'] === 'given' && f.act3 === 'done' && f.journey === 'halcyra' && await ev(() => __EL.world.objects.get('Cael').hidden && __EL.ledger.get('care', 'skyreach') >= 3),
        `the monks kept safe, and Cael gone after the grey cloak alone; Bram stays; the capital road is open (${JSON.stringify(f)})`);
    // The other way: chase.
    await Q.open('skyreach', { ...F, act3: '', 'skyreach.choice': '', 'ally.skyreach': '' });
    await ev(() => { __EL.prog.setState('air', 'trained'); __EL.vitals.invulnerable = true; __EL.story.go('bell'); });
    await Q.choose('bell', 1); await Q.at('chase'); await Q.wait(500); await Q.goTo(-70, -57);
    const lost = await Q.choose('part', 0, 40000);
    const g = await Q.flags('skyreach.choice', 'ally.skyreach');
    check(lost && g['skyreach.choice'] === 'chase' && g['ally.skyreach'] === 'refused' && await ev(() => __EL.world.objects.get('Monk_1').hidden), `chase, and he's gone anyway, and three monks with him (${JSON.stringify(g)})`);
    await Q.done();
})();
