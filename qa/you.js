// ============================================================
// YOU — the title with you on it, making yourself, and what a face does (src/ui/TitleScene.js, src/art/Face.js, D-054)
//
//   title   you stand before the stone, and all four elements go round you; nothing of the builder's on show
//   make    every choice is on them at once; a finger turns them; and whoever you made is who walks into Veyra
//   face    everybody blinks; whoever speaks moves their mouth, nobody else does, and it stops with the words; a blow shows
//
// usage: QA_BASE=… node qa/you.js [title|make|face]
// ============================================================
const { campaign } = require('./lib/campaign.js');
const want = process.argv.slice(2).flatMap(a => a.split(',')), on = p => !want.length || want.includes(p), BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
(async () => {
    const Q = await campaign('you'), { ev, check, until, wait, page } = Q;
    if (on('title') || on('make')) {
        await page.setViewportSize({ width: 844, height: 390 });
        await page.goto(BASE, { waitUntil: 'domcontentloaded' }); await ev(() => localStorage.clear()); await page.reload({ waitUntil: 'domcontentloaded' });
        await until(() => window.__TITLE?.t > 1.2, 30000);
        const seen = await ev(() => { const T = __TITLE, M = T.matter; return { you: !!T.rig.root.parent, stones: M.mesh.stone.count, water: M.hoses.size, fire: M.flame.n, air: M.mesh.blade.count, dev: getComputedStyle(document.querySelector('.title-dev')).display, eyes: !!T.face }; });
        check(seen.you && seen.stones >= 8 && seen.water >= 2 && seen.fire >= 6 && seen.air >= 2 && seen.eyes, `you stand before the stone, with all four elements round you ${JSON.stringify(seen)}`);
        check(seen.dev === 'none', 'and the builder’s links are not on it');
    }
    if (on('make')) {
        await page.click('#title-menu button');
        const rows = await ev(() => [...document.querySelectorAll('.creator-list [role=radiogroup]')].map(r => [r.getAttribute('aria-label'), r.children.length]));
        check(rows.length === 9 && rows.every(r => r[1] >= 4), `nine things to choose ${JSON.stringify(rows)}`);
        const small = await ev(() => [...document.querySelectorAll('#title-menu button')].filter(b => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map(b => b.textContent || b.ariaLabel));
        check(!small.length, `each big enough for a thumb ${small.join()}`);
        const pick = w => page.click(`[data-wear="${w}"]`), look = () => ev(() => { const g = __TITLE.rig.root.children.find(o => o.name === 'joined').geometry; return g.attributes.position.count; });
        const before = await look(); await pick('style.2'); await pick('head.4'); await pick('cut.3'); await pick('tunic.7'); await wait(300);
        const after = await look(), kept = await ev(() => document.querySelectorAll('.creator-list [aria-checked=true]').length);
        check(after !== before && kept === 9, `each is on them at once (${before} → ${after} corners)`);
        const t0 = await ev(() => __TITLE.rig.root.rotation.y); await page.mouse.move(700, 200); await page.mouse.down(); await page.mouse.move(640, 200, { steps: 4 }); await wait(250); const t1 = await ev(() => __TITLE.rig.root.rotation.y); await page.mouse.up();
        check(Math.abs(t1 - t0) > 0.3, `a finger turns them (${(t1 - t0).toFixed(2)})`);
        await page.fill('#creator-name', 'Wren'); await page.click('#title-menu button.primary');
        await until(() => window.__EL?.mode === 'veyra' && __EL.ready, 40000);
        const you = await ev(() => { const c = __EL.session.work.custom; return { name: c.name, style: c.look.style, extras: c.look.extras, tunic: c.look.tunic, corners: __EL.player.rig.root.children.find(o => o.name === 'joined').geometry.attributes.position.count }; });
        check(you.name === 'Wren' && you.style === 'long' && you.extras.join() === 'helm,robe' && you.tunic === 0x2f6660 && you.corners === after, `and who you made is who walks into Veyra ${JSON.stringify(you)}`);
    }
    if (on('face')) {
        await Q.open('verdant', {}, {});
        const f = await ev(async () => {
            clearInterval(window.__sk);
            const E = __EL, out = {}, n = E.world.npcs.find(n => !E.world.objects.get(n.id)?.hidden && E.talk.lines(n).say?.length), face = n.anim.face, me = E.player.anim.face, p = n.position;
            E.story.queue.length = 0; E.story.sayT = 0; E.story.truce = () => new Set(); E.hud.say(null);
            E.player.body.position.set(p.x, E.world.terrain.height(p.x, p.z + 3) + 0.6, p.z + 3); await __W(700);
            const b0 = face.blinks, m0 = me.blinks; face.next = Math.min(face.next, 1); me.next = Math.min(me.next, 1); await __W(1600); out.blinks = [face.blinks - b0, me.blinks - m0];
            out.still = +face.open.toFixed(2); E.talk.talkTo(n); let top = 0, mine = 0, moved = new Set(); for (let i = 0; i < 40; i++) { await __W(40); top = Math.max(top, face.open); mine = Math.max(mine, me.open); moved.add(face.open.toFixed(1)); }
            out.open = +top.toFixed(2); out.mine = +mine.toFixed(2); out.shapes = moved.size; E.hud.say(null); await __W(500); out.after = +face.open.toFixed(2);
            E.player.anim.flinch(1); await __W(120); out.hurt = me.mood; out.lid = +E.player.rig.face.lids.rotation.x.toFixed(2); return out;
        });
        check(f.blinks.every(b => b >= 1), `they blink, and so do you ${JSON.stringify(f.blinks)}`);
        check(f.open > 0.3 && f.shapes > 3 && f.still < 0.1 && f.mine < 0.15 && f.after < 0.12, `spoken to, their mouth goes with the words, yours doesn't, and it stops when they do ${JSON.stringify(f)}`);
        check(f.hurt === 'hurt', 'and a blow shows on it');
    }
    await Q.done();
})().catch(e => { console.error(e); process.exit(1); });
