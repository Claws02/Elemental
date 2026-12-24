// ENDING — the Great Rotunda: Master Thessaly (three phases, every kind of blow on his seal), the last choice, the epilogue, the credits, New Game+.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/ending.js
const { campaign, TRAINED } = require('./lib/campaign');
(async () => {
    const Q = await campaign('ending'), { ev, check } = Q;
    const F = { 'act2.cindrel': 'done', act3: 'done', 'act3.halcyra': 'done', act4: 'done', 'act4.accident': 'control', 'ally.emberwall': 'pledged', 'ally.skyreach': 'given', 'ally.stonebound': 'given', 'skyreach.choice': 'protect', 'camp.answer': 'honest' };
    await Q.open('rotunda', F, { els: { air: { ...TRAINED } }, ledger: { verdant: { harm: 1, care: 8, excess: 0, spared: 4, killed: 0 }, capital: { harm: 0, care: 5, excess: 0, spared: 0, killed: 0 } } });
    // What he says he remembers: your answer at the Cistern, and nothing at all to someone who never met him.
    const told = await ev(async () => {
        const { fill } = await import(new URL('src/story/fill.js', location.href)), step = __EL.story.steps.find(s => s.id === 'why');
        const as = v => { const flags = { ...__EL.prog.flags }; if (v) flags['camp.answer'] = v; else delete flags['camp.answer']; return step.say.map(l => fill(l, { prog: { flags } })).filter(l => /We’ve met|MY blanket|gets away from you/.test(l)); };
        return { honest: as('honest'), learning: as('learning'), back: as('back'), never: as(undefined) };
    });
    check(told.honest.length === 3 && /told me the truth/.test(told.honest[2]) && /I’m learning/.test(told.learning[2]) && /asked me the same/.test(told.back[2]) && !told.never.length, `he quotes what you said at the Cistern (${JSON.stringify(told)})`);
    const why = await Q.choose('why', 0);
    await Q.at('stand'); await Q.until(() => __EL.creatures.all.some(c => c.sp.behaviour === 'architect'), 10000);
    const B = await ev(async () => {
        const c = window.__c = __EL.creatures.all.find(c => c.sp.behaviour === 'architect'), b = __EL.player.body, out = {}, seen = window.__seen = new Set();
        __EL.EventBus.on('Creature', e => { if (e.species === 'architect') seen.add(e.to === 'attack' ? e.kind : e.to); });
        __EL.vitals.floor = 1;
        await __W(400);
        // Shielded: plain force only chips it, and never hurts him.
        const r0 = c.runes, h0 = c.hp; c.react('impact', 5, 'player');
        out.chip = +(r0 - c.runes).toFixed(2); out.shielded = c.hp === h0;
        // His pillars and stones reach you if you stand there.
        const hp = __EL.vitals.health; for (let t = 0; t < 160 && __EL.vitals.health >= hp; t++) await __W(60);
        out.hurt = Math.round(hp - __EL.vitals.health);
        for (let t = 0; t < 200 && !(seen.has('stones') && seen.has('pillars')); t++) await __W(80);      // both of the first phase's attacks
        // Real steam, a real cyclone on him: a rune each.
        const r1 = c.runes; __EL.combos.steam({ x: c.pos.x, y: c.pos.y, z: c.pos.z }); for (let t = 0; t < 30 && c.runes >= r1; t++) await __W(60);
        out.steam = +(r1 - c.runes).toFixed(2);
        if (r1 === c.runes) c.daze(1, 'blind');
        await __W(900);
        c.freeze(3); await __W(900); c.react('water', 20, 'player'); await __W(300);
        out.open = c.open > 0;
        c.react('impact', 60, 'player'); c.react('impact', 60, 'player');
        out.phase = c.phase; out.hp = Math.round(c.hp);
        return out;
    });
    check(why && B.chip > 0 && B.chip <= 0.2 && B.shielded && B.hurt > 0 && B.steam >= 0.5 && B.open && B.phase === 2 && B.hp === 200, `behind his seal nothing hurts him; steam, ice and a wave break it, and a third of him goes: phase 2 (${JSON.stringify(B)})`);
    const T = await ev(async () => {
        const c = window.__c, seen = window.__seen, out = {};
        for (let t = 0; t < 260 && !(seen.has('sweep') && seen.has('jet')); t++) await __W(80);
        const brk = async () => { const kinds = [() => c.daze(1, 'blind'), () => c.react('water', 20, 'player'), () => c.react('wind', 20, 'player'), () => c.react('impact', 50, 'player'), () => c.freeze(2)]; for (let i = 0; i < 12 && c.open <= 0; i++) { kinds[i % 5](); await __W(700); } return c.open > 0; };
        out.two = await brk(); for (let i = 0; i < 4 && c.phase === 2; i++) c.react('impact', 40, 'player');
        out.phase3 = c.phase === 3;
        for (let t = 0; t < 200 && !seen.has('cyclone'); t++) await __W(80);
        out.three = await brk(); for (let i = 0; i < 6 && !c.yielded; i++) c.react('impact', 40, 'player');
        out.yielded = c.yielded; out.dead = c.state === 'dead';
        out.seen = [...seen];
        return out;
    });
    check(T.two && T.phase3 && T.three && T.yielded && !T.dead && ['pillars', 'stones', 'sweep', 'jet', 'cyclone'].every(k => T.seen.includes(k)), `all four elements thrown at you across three phases; beaten, he kneels, and lives (${JSON.stringify(T)})`);
    const knelt = await Q.choose('kneel', 0);
    await Q.at('seal'); await Q.wait(400); await Q.touch('First_Seal');
    const chose = await Q.choose('choice', 1);
    const credits = await Q.until(() => !!document.getElementById('credits'), 60000);
    await Q.wait(2500);
    const E = await ev(() => { const c = document.getElementById('credits'); return { text: c?.innerText || '', buttons: [...c.querySelectorAll('button')].map(b => b.textContent), on: c.classList.contains('on'), scene: __EL.session.work.checkpoint.scene }; });
    check(knelt && chose && credits && E.on && /barn still stands/i.test(E.text) && /Ember Guard/.test(E.text) && /HE CAME BACK FOR US/.test(E.text) && /broke it/i.test(E.text) && /never did put Cael/.test(E.text) && (E.text.match(/mended|broken|found|passed/g) || []).length >= 6,
        `the epilogue remembers: the barn, the Ember Guard, Cael, the charm, the seal, six kingdoms (${E.text.length} characters)`);
    check(E.buttons.includes('New Game+') && E.buttons.includes('Free Roam') && E.scene === 'halcyra', `and ways on: ${E.buttons.join(', ')}`);
    if (process.env.QA_SHOTS) await Q.page.screenshot({ path: process.env.QA_SHOTS + '/credits.png' });
    await ev(() => { const b = [...document.querySelectorAll('#credits button')].find(b => b.textContent === 'New Game+'); b.click(); });
    const ng = await Q.until(() => window.__EL?.mode === 'veyra' && window.__EL?.story?.step === 'festival', 40000);
    const N = await ev(() => ({ ng: __EL.prog.flags.ngplus, air: __EL.prog.state('air'), steam: __EL.prog.can("steam"), prologue: __EL.prog.flags.prologue ?? null, harm: __EL.ledger.get('care', 'verdant'), credits: !!document.getElementById('credits') }));
    check(ng && N.ng === 1 && N.air === 'trained' && N.steam && N.prologue === null && N.harm === 0 && !N.credits, `New Game+: the first evening again, with everything you learned (${JSON.stringify(N)})`);
    await Q.done();
})();
