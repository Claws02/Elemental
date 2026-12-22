// GLASS — Act V at the Heart: the four Orders, the Wellspawn beside Cael, the accident (Control or Power), and the satchel.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/glass.js
const { campaign, TRAINED } = require('./lib/campaign');
(async () => {
    const Q = await campaign('glass'), { ev, check } = Q;
    const F = { 'act2.cindrel': 'done', act3: 'done', 'act3.halcyra': 'done' }, els = { air: { ...TRAINED } };
    await Q.open('glass', F, { els, at: 'from_halcyra' });
    await Q.at('desert'); const z = await ev(() => { const i = __EL.world.objects.get('Zone_Yessa').item; return [i.x, i.z]; });
    await Q.goTo(z[0], z[1]);
    const yessa = await Q.choose('yessa', 0);
    await Q.at('cross'); await Q.goTo(40, 48);
    const orders = await Q.choose('orders', 0);
    check(yessa && orders, `water, then talk; and the four Orders at the Heart, with Cael in front of them (${JSON.stringify(await Q.flags('glass.orders', 'ally.stonebound', 'ally.tidekeepers'))})`);
    await Q.at('stand');
    const fight = await ev(async () => {
        __EL.vitals.invulnerable = true;
        await __W(2200);
        const l = __EL.creatures.all.filter(c => c.id.startsWith('Order_'));
        for (let i = 0; i < 60 && l.some(c => c.state !== 'yield'); i++) { for (const c of l) c.react('impact', 40, 'player'); await __W(80); }
        return { n: l.length, yielded: l.filter(c => c.state === 'yield').length, dead: l.filter(c => c.state === 'dead').length };
    });
    check(fight.n === 3 && fight.yielded === 3 && fight.dead === 0, `three of them take you on: they yield, nobody dies (${JSON.stringify(fight)})`);
    await Q.at('well');
    const well = await ev(async () => {
        await __W(1800);
        const c = __EL.creatures.all.find(c => c.id.startsWith('Heart_Wellspawn'));
        if (!c) return { none: true };
        for (let i = 0; i < 150 && c.state !== 'dead'; i++) { for (const k of ['water', 'fire', 'impact', 'wind']) c.react(k, 30, 'player'); await __W(80); }
        return { state: c.state, cael: __EL.world.objects.get('Cael').npc.role };
    });
    await ev(() => { if (__EL.story.step === 'well') __EL.story.t = Math.max(__EL.story.t, 91); });
    check(well.state === 'dead' && well.cael === 'follow', `what came out of the Heart, beaten with Cael beside you (${JSON.stringify(well)})`);
    const acc = await Q.choose('surge', 0, 40000);
    await Q.at('goodbye', 40000);
    const down = await ev(async () => { await __W(1200); const n = __EL.world.objects.get('Cael').npc; return { role: n.role, lie: +n.lie.toFixed(2) }; });
    await Q.near('Cael', 0, 1.6);
    const satchel = await Q.choose('satchel', 0, 60000);
    await Q.at(['after', 'done']);
    const f = await Q.flags('act4.accident', 'act4.cael', 'act4', 'act4.vow', 'journey');
    check(acc && down.role === 'down' && down.lie > 0.8 && satchel && f['act4.accident'] === 'control' && f['act4.cael'] === 'dead' && f.act4 === 'done' && f.journey === 'halcyra', `the accident: however you leaned, Cael steps into it; his satchel has the name in it (${JSON.stringify({ down, ...f })})`);
    // Come back: his stone is there, and nobody plays it again.
    await Q.open('glass', { ...F, act4: 'done' }, { els });
    const after = await ev(async () => { await __W(800); return { step: __EL.story?.step || 'done', stone: __EL.world.objects.has('Cael_Stone'), cael: __EL.world.objects.has('Cael') }; });
    check(['after', 'done'].includes(after.step) && after.stone && !after.cael, `afterwards a small stone stands where he fell (${JSON.stringify(after)})`);
    await Q.done();
})();
