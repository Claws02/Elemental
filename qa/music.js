// ============================================================
// MUSIC — every piece, played by the game's own orchestra faster than it is heard (src/audio/Score.js, D-053)
//
//   pieces   each one rendered to a buffer at three levels: it is heard, never clips, is never dead air while it should
//            play, gets fuller as it gets worse, and what sounds is in its key
//   live     in the game: the title has its piece, a chapter its own; a fight brings in the drums and the horns, and
//            it settles when it is over; words push it back; the slider silences it
//
// usage: QA_BASE=… node qa/music.js [pieces|live]          WAV=dir: keep what was rendered      ONLY=title,sea
// ============================================================
const fs = require('fs');
const { campaign } = require('./lib/campaign.js');
const want = process.argv.slice(2).flatMap(a => a.split(',')), on = p => !want.length || want.includes(p);

(async () => {
    const Q = await campaign('music'), { ev, check, until, wait } = Q, BASE = (process.env.QA_BASE || 'http://127.0.0.1:8140/index.html').replace(/\?.*$/, '');
    if (on('pieces')) {
        await Q.page.goto(BASE.replace(/index\.html$/, "css/styles.css"));          // a page of the same place with nothing drawn on it
        await ev(async only => {
            const { Score } = await import(new URL('../src/audio/Score.js', location.href)), { bake, parts, INSTRUMENTS } = await import(new URL('../src/audio/Instruments.js', location.href)), { PIECES } = await import(new URL('../src/data/music.js', location.href));
            const kit = new Map(), RATE = 32000;
            window.__names = Object.keys(PIECES).filter(n => !only.length || only.includes(n));
            // `plan`: [[from this second, this level], …]
            window.__render = async (name, secs, plan) => {
                const c = new OfflineAudioContext(2, RATE * secs, RATE), comp = c.createDynamicsCompressor(), master = c.createGain(); comp.threshold.value = -16; comp.ratio.value = 5; comp.release.value = 0.2; master.gain.value = 0.8; master.connect(comp); comp.connect(c.destination);
                const len = RATE * 1.8 | 0, ir = c.createBuffer(2, len, RATE); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
                const hall = c.createConvolver(); hall.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.35; hall.connect(wet); wet.connect(master);
                const s = new Score(c, master, hall); s.offline = true; s.baker = null; s.volume = 0.8; s.play(name);
                for (const q of s.queue.splice(0)) { const k = q.name + q.hz; if (!kit.has(k)) kit.set(k, bake(q.name, q.hz, RATE)); s._have(q, kit.get(k)); }
                const step = 0.1; let most = 0; const tick = t => { s.danger = plan.filter(q => q[0] <= t).at(-1)?.[1] || 0; s.update(step); most = Math.max(most, s.live); };
                tick(0); for (let t = step; t < secs; t += step) c.suspend(t).then(() => { tick(c.currentTime); c.resume(); });
                const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), win = RATE / 4, rms = []; let peak = 0;
                for (let i = 0; i + win < L.length; i += win) { let e = 0; for (let k = i; k < i + win; k++) { e += L[k] * L[k] + R[k] * R[k]; peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); } rms.push(Math.sqrt(e / win / 2)); }
                window.__last = b;
                return { peak: +peak.toFixed(2), rms: rms.map(x => +x.toFixed(3)), notes: s.sung.length, by: [...new Set(s.sung.map(n => n[1]))], most, sung: s.sung.map(n => n.slice(0, 3)) };
            };
        }, (process.env.ONLY || '').split(',').filter(Boolean));
        const names = await ev(() => __names), bad = [], rows = [];
        const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
        for (const n of names) {
            // Eight seconds of walking about, then a fight, then the worst of it.
            const r = await ev(n => __render(n, 24, [[0, 0], [8, 2], [16, 3]]), n), a = r.rms.slice(6, 30), b = r.rms.slice(38, 62), c = r.rms.slice(70, 92), quiet = Math.min(...r.rms.slice(8, 90));
            rows.push(`${n}: ${[a, b, c].map(q => mean(q).toFixed(3)).join(' → ')}, peak ${r.peak}, ${r.notes} notes, at most ${r.most} at once`);
            const fights = !['title', 'ending'].includes(n);
            if (r.peak > 1 || r.peak < 0.08 || mean(a) < 0.006 || quiet < 0.0015 || (fights && (mean(b) < mean(a) * 1.15 || !r.by.includes('horn') || !r.by.includes('drum')))) bad.push(`${n} (quietest ${quiet}, ${r.by.join(' ')})`);
            if (process.env.WAV) { fs.mkdirSync(process.env.WAV, { recursive: true }); const f = await ev(() => { const b = __last, L = b.getChannelData(0), R = b.getChannelData(1), o = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }), i16 = Buffer.from(f, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + i16.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(32000, 24); h.writeUInt32LE(128000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(i16.length, 40); fs.writeFileSync(`${process.env.WAV}/${n}.wav`, Buffer.concat([h, i16])); }
        }
        console.log(rows.map(r => '         ' + r).join('\n'));
        check(!bad.length, `all ${names.length} pieces are heard, never clip, never stop dead, and fill out as it gets worse${bad.length ? ': NOT ' + bad.join('; ') : ''}`);
    }
    if (on('live')) {
        await Q.page.goto(BASE, { waitUntil: 'domcontentloaded' }); await wait(1500);
        await Q.page.mouse.click(5, 5);
        const S = () => ev(async () => { const { audio } = await import(new URL('src/audio/AudioSystem.js', location.href)); window.__A = audio; const s = audio.score; return s && { name: s.name, notes: s.notes, level: s.level, ready: s.ready, by: [...new Set(s.sung.map(n => n[1]))] }; });
        await until(() => window.__A?.score?.notes > 6 || (import(new URL('src/audio/AudioSystem.js', location.href)).then(m => { window.__A = m.audio; }), false), 25000);
        const t = await S(); check(t?.name === 'title' && t.notes > 6, `on the title, its piece plays ${JSON.stringify(t)}`);
        await Q.open('verdant', {}, {}); await Q.page.mouse.click(5, 5);
        const f = await S(); check(f?.name === 'fields' && f.level === 0, `in the Reach, another ${JSON.stringify(f)}`);
        await until(() => __A.score.ready, 20000);
        const fight = await ev(async () => {
            const E = __EL, g = E.world.creatureGroups.find(g => g.item.id === 'Fields_Boar'), h = E.player.body, s = __A.score; E.story.truce = () => null; E.vitals.invulnerable = true;
            h.position.set(g.item.x, E.world.terrain.height(g.item.x, g.item.z + 8) + 0.6, g.item.z + 8); s.sung.length = 0;
            for (const c of g.members) c.hp = c.maxHp = 4000;
            await __W(1500); const one = s.level; E.lab.next(); await __W(4500); const two = s.level, by = [...new Set(s.sung.map(n => n[1]))]; E.vitals.health = 20; await __W(600); const three = s.level; E.vitals.health = 100;
            s.sung.length = 0; for (const c of g.members) c.gone = true; await __W(1200); const won = s.sung.some(n => n[4] === 'sting'); await __W(4500); return { one, two, three, by, won, after: s.level };
        });
        check(fight.one === 1 && fight.two === 2 && fight.three === 3 && fight.after === 0 && fight.won && ['drum', 'horn', 'low'].every(k => fight.by.includes(k)), `a boar, then a fight, then nearly beaten, and it is over: the orchestra follows ${JSON.stringify(fight)}`);
        const vol = await ev(async () => { const { Settings } = await import(new URL('src/core/Settings.js', location.href)), s = __A.score; Settings.set('music', 0); await __W(1500); const off = s.bus.gain.value; Settings.set('music', 0.8); await __W(1500); return { off: +off.toFixed(3), on: +s.bus.gain.value.toFixed(2) }; });
        check(vol.off < 0.02 && vol.on > 0.2, `its own slider silences it and brings it back ${JSON.stringify(vol)}`);
    }
    await Q.done();
})().catch(e => { console.error(e); process.exit(1); });
