// EMBERWALL — Act III, Cindrel: the vents under the lower quarter, the Slagheart, the Kilnstone, and what the Forge-Queen decides.
// usage: QA_BASE=http://127.0.0.1:8140/index.html node qa/emberwall.js
const { campaign } = require('./lib/campaign');
(async () => {
    const Q = await campaign('emberwall'), { ev, check } = Q;
    await Q.open('emberwall');
    await Q.goTo(10, 24);
    const city = await Q.at(['city', 'queen']);
    await Q.at('queen'); await Q.near('Vorn', 0, 3);
    const met = await Q.choose('vorn', 2);
    check(city && met, 'through the south gate, up to the hall: the Forge-Queen, and your answer remembered ' + JSON.stringify(await Q.flags('cindrel.offer')));
    await Q.at('vents');
    await Q.goTo(10, 3);
    const live = await ev(() => [1, 2, 3].map(i => __EL.world.signal('Vent_' + i, 'erupting')));
    check(live.every(Boolean) && await ev(() => __EL.prog.can('steam')), `three vents break open under the timber quarter, and Steam Veil is taught (${live})`);
    // A stone on a live vent is thrown off; water crusts it, and then the stone shuts it.
    const V = await ev(async () => {
        const stone = i => __EL.world.objects.get('Slag_' + i).entries[0].body, v = i => __EL.world.objects.get('Vent_' + i), out = {};
        const drop = (n, i) => { const o = v(i).item, b = stone(n); b.wakeUp(); b.position.set(o.x, o.y + 1.2, o.z); b.velocity.set(0, 0, 0); };
        drop(1, 1); let up = 0; for (let t = 0; t < 25; t++) { await __W(60); up = Math.max(up, stone(1).velocity.y); }
        out.thrown = up > 3 && !__EL.world.signal('Vent_1', 'sealed');
        { const b = stone(1), o = v(1).item; b.position.set(o.x + 6, o.y + 1.2, o.z); b.velocity.set(0, 0, 0); }        // out of the way: falling back on the crust, it would seal it early
        // Heard, not looked for: a loose stone can land on a new crust and seal it between two looks.
        const crusted = new Set(); const off = __EL.EventBus.on('Vent', e => { if (e.to === 'cooled') crusted.add(e.id); });
        for (const i of [1, 2, 3]) {
            const o = v(i).item;
            for (let t = 0; t < 120 && !crusted.has('Vent_' + i); t++) { if (t % 5 === 0) __EL.EventBus.emit('Splash', { x: o.x, y: o.y, z: o.z, strength: 1 }); await __W(80); }
            out['cool' + i] = crusted.has('Vent_' + i);
            drop(i + 1, i);
            for (let t = 0; t < 60 && !__EL.world.signal('Vent_' + i, 'sealed'); t++) await __W(60);
            out['seal' + i] = __EL.world.signal('Vent_' + i, 'sealed');
        }
        off?.();
        return out;
    });
    check(Object.values(V).every(Boolean), `stone on live magma is thrown off; water makes a crust; stone on the crust seals it: all three (${JSON.stringify(V)})`);
    const heart = await Q.at('heart');
    await Q.until(() => __EL.creatures.all.some(c => c.id.startsWith('Slagheart')), 10000);
    await Q.goTo(10, 4);
    const G = await ev(async () => {
        const c = __EL.creatures.all.find(c => c.id.startsWith('Slagheart')), hp0 = __EL.vitals.health;
        let wind = false;
        for (let t = 0; t < 150 && !(wind && __EL.vitals.health < hp0); t++) { wind ||= c.state === 'windup'; const b = __EL.player.body; b.position.x = c.pos.x + 1.6; b.position.z = c.pos.z + 0.5; await __W(60); }
        const hurt = hp0 - __EL.vitals.health, h = c.hp;
        __EL.vitals.invulnerable = true;
        c.react('impact', 20, 'player'); const plain = h - c.hp;
        c.react('water', 1, 'player'); const h1 = c.hp; c.react('impact', 20, 'player'); const set = h1 - c.hp;
        for (let i = 0; i < 40 && c.state !== 'dead'; i++) { c.react('water', 1, 'player'); c.react('impact', 30, 'player'); await __W(60); }
        return { wind, hurt: Math.round(hurt), plain: +plain.toFixed(1), set: +set.toFixed(1), dead: c.state === 'dead' };
    });
    check(heart && G.wind && G.hurt > 5 && G.set > G.plain * 2 && G.dead, `the Slagheart rises: it winds up and slams; wet, its joints set and stone breaks it (${JSON.stringify(G)})`);
    // The forge that made it still climbs. Lesson III turned round: Fire on its heart draws the heat off.
    await Q.at('bank'); await Q.goTo(0, 0);
    const bank = await ev(async () => {
        const E = __EL, F = E.world.objects.get('Great_Forge'), I = E.intent, h = [...E.interactables.things].find(t => t.id === 'Great_Forge').pos(), out = {};
        const needle = () => parseFloat(document.querySelector('#hud-gauge .needle')?.style.left || '0') / 100;
        const press = () => { const q = h.clone().project(E.cam.cam); I.press((q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight); };
        E.player.body.position.set(h.x, E.world.terrain.height(h.x, h.z + 4) + 1, h.z + 4); E.player.body.velocity.set(0, 0, 0); E.cam.yaw = 0; E.cam.pitch = 0.2;
        for (let t = 0; t < 200 && E.story.talking; t++) { E.hud.skipLine = true; await __W(50); }
        await __W(1200);
        out.waits = F.signal('hot') && !F.signal('cracked');                                    // over-hot, and it holds there until a hand is on it
        E.world.objects.get('Cael').npc.placeAt(h.x + 0.6, h.z + 1.2);                             // a bystander, right in front of it, mustn't take the touch
        press(); await __W(900); const a = needle(); await __W(900); out.drawn = +(a - needle()).toFixed(2);     // held: the needle falls
        I._cancel(); await __W(300); const b = needle(); await __W(900); out.climbs = +(needle() - b).toFixed(2);  // let go: it climbs by itself
        let on = false;
        for (let i = 0; i < 1400 && !F.signal('lit'); i++) { const v = needle(); if (!on && v > 0.74) { press(); on = true; } else if (on && v < 0.64) { I._cancel(); on = false; } await __W(30); }
        I._cancel(); await __W(400);
        return { ...out, lit: F.signal('lit'), cracked: F.signal('cracked'), flag: E.prog.flags['cindrel.forge'] };
    });
    check(bank.waits && bank.drawn > 0.05 && bank.climbs > 0.02 && bank.lit && bank.flag === (bank.cracked ? 'scarred' : 'banked'), `the great forge runs hot by itself; Fire held on its heart draws the heat off, and kept in the band it's banked (${JSON.stringify(bank)})`);
    await Q.at('quiet'); await Q.wait(400); await Q.touch('Kilnstone');
    const stone = await Q.choose('stone', 2);
    await Q.at(['after', 'done']);
    const f = await Q.flags('ally.emberwall', 'act2.cindrel', 'clue.kilnstone', 'journey', 'cindrel.clue');
    check(stone && f['ally.emberwall'] === 'pledged' && f['act2.cindrel'] === 'done' && f.journey === 'skyreach', `the fourth stone, cut the same way; the lower quarter stands, so the Ember Guard is pledged; east to Skyreach (${JSON.stringify(f)})`);
    // The other way it can go: the quarter burned.
    await Q.open('emberwall', { 'act2.cindrel': '', 'ally.emberwall': '' }, { ledger: { emberwall: { harm: 14, care: 0, excess: 6, spared: 0, killed: 0 } } });
    await ev(() => __EL.story.go('verdict'));
    await Q.at(['leave', 'after', 'done']);
    const bad = await Q.flags('ally.emberwall');
    check(bad['ally.emberwall'] === 'sealed', `a kingdom you've harmed shuts the pass behind you (${JSON.stringify(bad)})`);
    await Q.done();
})();
