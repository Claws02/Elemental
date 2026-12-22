// HALCYRA — Act V in the capital: Isolde, the posters, Corvane (not him), the East District burning; and the way back in, down to the Rotunda.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/halcyra.js
const { campaign, TRAINED } = require('./lib/campaign');
(async () => {
    const Q = await campaign('halcyra'), { ev, check } = Q;
    const F = { 'act2.cindrel': 'done', act3: 'done', 'ally.emberwall': 'pledged', 'ally.skyreach': 'given' }, els = { air: { ...TRAINED } };
    await Q.open('halcyra', F, { els, at: 'from_skyreach' });
    await Q.goTo(38, -74);
    const isolde = await Q.choose('isolde', 1);
    await Q.at('walk'); await Q.wait(300);
    const o = await ev(() => { const i = __EL.world.objects.get('Zone_Office').item; return [i.x, i.z]; });
    await Q.goTo(o[0], o[1]);
    const corvane = await Q.choose('corvane', 0);
    check(isolde && corvane, `Isolde finds you before the Office does; Corvane answers for his silver, and it wasn't him (${JSON.stringify(await Q.flags('halcyra.isolde', 'halcyra.corvane'))})`);
    await Q.at('fire');
    const lit = await ev(() => [...__EL.fire.flammables.values()].filter(f => f.burning && /^East_/.test(f.thing.id)).length);
    await Q.goTo(83, 5);
    // A wave through the street, then the rest by hand.
    const doused = await ev(async () => {
        __EL.vitals.invulnerable = true;
        await __W(400);
        for (let i = 0; i < 80 && __EL.story.step === 'fire'; i++) { for (const f of __EL.fire.flammables.values()) if (f.burning) __EL.fire.douse(f.thing, 'player'); await __W(150); }
        return __EL.prog.flags['halcyra.fire'];
    });
    check(lit > 2 && doused === 'saved', `the East District burns (${lit} fires), and you put it out: ${doused}`);
    const friend = await Q.choose('friend', 0);
    await Q.at('gone');
    const f = await Q.flags('ally.isolde', 'act3.halcyra', 'journey');
    check(friend && f['ally.isolde'] === 'friend' && f['act3.halcyra'] === 'done' && f.journey === 'glass', `a friend at the third desk; Cael went to the Heart, and so do you (${JSON.stringify(f)})`);
    // Back, after the desert.
    await Q.open('halcyra', { ...F, 'act3.halcyra': 'done', act4: 'done', 'act4.cael': 'dead', 'ally.stonebound': 'given' }, { els, at: 'from_glass' });
    await Q.at('return'); await Q.near('Isolde_Gate', 1.5, 0);
    await Q.at('palace'); await Q.goTo(0, 11);
    const throne = await Q.choose('empress', 1);
    const down = await Q.until(() => window.__EL?.mode === 'rotunda' && window.__EL?.ready, 40000);
    check(throne && down, 'the Empress lets you through, and there is a stair behind the throne: down to the Great Rotunda');
    const allies = await ev(() => ['Isolde', 'Bram', 'Corvane', 'Nerys', 'Vorn', 'Kestrel', 'Varn'].filter(i => __EL.world.objects.has(i)));
    check(allies.length === 7, `everyone you won over is there (${allies})`);
    // Told once: in the free roam after the end, Halcyra lets you be.
    await Q.open('halcyra', { ...F, act4: 'done', ended: true }, { els });
    check(await Q.until(() => ['free', 'done'].includes(__EL.story?.step ?? 'done'), 15000) && await ev(() => __EL.world.objects.has('Isolde_Free')), 'after the end, free roam: High Lantern Marr, and nobody chasing you');
    await Q.done();
})();
