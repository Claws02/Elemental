// ============================================================
// BENCH ARENA — what a duel costs this device, and which part of it
// ============================================================
//
// index.html?bench=arena, about a minute, nothing to press:
//
//   calm, fight   the game as it is played, 14 s each: frames a second, the
//                 slowest hundredth, the game's own work, the sharpness and
//                 the rung of the quality ladder it settled on
//   parts         the fight stopped still, and the same picture drawn again and
//                 again, waiting for the graphics chip each time, with one part
//                 left out in turn. What a part costs is the time it saves.
//                 (A screen shows 60 a second at most; this sees past that.)
//
// The same result is window.__BENCH for the tests.
// ============================================================
import * as Renderer from '../engine/Renderer.js';
import { MOVES, ELEMENTS } from '../data/training.js';
import { card } from './Bench.js';

const SECS = 14, ROUNDS = 9;
const _wait = s => new Promise(r => setTimeout(r, s * 1000));
const _low = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 4)];

export async function runArenaBench(E, { secs = SECS } = {}) {
    while (!E.lab?.moves) await _wait(0.1);
    const L = E.lab, m = L.moves, out = { screen: `${innerWidth}×${innerHeight} @${devicePixelRatio}`, device: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120) };
    const say = document.createElement('div');
    Object.assign(say.style, { position: 'fixed', left: '50%', top: '12px', transform: 'translateX(-50%)', padding: '8px 16px', borderRadius: '10px', background: 'rgba(14,12,10,.85)', color: '#f0e8d8', font: '14px system-ui', zIndex: 50, pointerEvents: 'none' });
    document.body.append(say);
    L.choose('opponent', 'team'); L.choose('element', 'all'); L.choose('hurt', 'off');
    const live = async name => {
        say.textContent = `Speed test: ${name}. Leave the phone alone.`;
        await _wait(1);
        const f = [], calls = [];
        E.perf.onFrame = q => { f.push(q); calls.push(E.renderInfo().calls); };
        await _wait(secs);
        E.perf.onFrame = null;
        const raw = f.map(q => q.raw).sort((a, b) => a - b), mean = k => +(f.reduce((a, q) => a + q[k], 0) / f.length).toFixed(1), i = E.renderInfo();
        return { fps: +(1000 * raw.length / raw.reduce((a, b) => a + b, 0)).toFixed(1), low1: +(1000 / raw[Math.floor(raw.length * 0.99)]).toFixed(1), late: +(100 * raw.filter(t => t > 20).length / raw.length).toFixed(1), update: mean('update'), physics: mean('physics'), render: mean('render'), calls: Math.max(...calls), ratio: i.pixelRatio, level: i.level };
    };
    out.calm = await live('calm');
    L.start();
    await _wait(2);
    out.fight = await live('a fight');

    // The parts. A few moves in the air, then nothing moves.
    say.textContent = 'Speed test: the parts of the picture…';
    const who = m.arena.fighters;
    ELEMENTS.forEach((el, i) => { m.cast(who[i % who.length], MOVES[el].tap.still, who[(i + 1) % who.length]); m.cast(who[(i + 1) % who.length], MOVES[el].side.still, who[i % who.length]); });
    await _wait(0.35);
    const g = Renderer.get(), gl = g.renderer.getContext(), px = new Uint8Array(4), q = Renderer.quality, was = { adaptive: q.adaptive, post: q.post };
    q.adaptive = false;
    const frame = () => { const t = performance.now(); Renderer.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    const sets = { ground: [], people: [], grass: [], elements: [], scenery: [], sky: [] }, people = new Set();
    for (const f of who) (f.hero ? E.player.rig.root : f.c?.model?.root)?.traverse(o => people.add(o));
    g.scene.traverseVisible(o => {
        if (!(o.isMesh || o.isPoints || o.isSprite)) return;
        sets[/^Terrain/.test(o.name) ? 'ground' : people.has(o) ? 'people' : o.name === 'Grass' ? 'grass' : o.name === 'Sky' ? 'sky' : o.material?.transparent ? 'elements' : 'scenery'].push(o);
    });
    const off = { nothing: [() => {}, () => {}], glow: [() => { q.post = false; }, () => { q.post = was.post; }] };
    for (const k in sets) off[k] = [() => sets[k].forEach(o => { o.visible = false; }), () => sets[k].forEach(o => { o.visible = true; })];
    const base = [], took = {};
    for (const k in off) took[k] = [];
    // Drawn all in one go, so that nothing moves in between: a part of it each time the page breathes would.
    E.pause(true);
    for (let i = 0; i < 4; i++) frame();
    for (let r = 0; r < ROUNDS; r++) { base.push(frame()); for (const k in off) { off[k][0](); took[k].push(frame()); off[k][1](); } }
    E.pause(false);
    q.adaptive = was.adaptive;
    out.still = { ms: +_low(base).toFixed(1), parts: Object.fromEntries(Object.keys(off).map(k => [k, +(_low(base) - _low(took[k])).toFixed(1)])) };
    say.remove();
    window.__BENCH = out;
    const line = (n, r) => `${n}: ${r.fps} fps · slowest 1% ${r.low1} · late ${r.late}% · game ${r.update}+${r.physics}+${r.render} ms · ${r.calls} draws · ${r.ratio}× level ${r.level}`;
    card(`ELEMENTAL arena speed test\n${line('calm', out.calm)}\n${line('fight', out.fight)}\none still picture ${out.still.ms} ms, of which\n${Object.entries(out.still.parts).map(([k, v]) => `${k === 'nothing' ? '(error)' : k} ${v}`).join(' · ')}\n${out.screen} · ${out.device}`);
    return out;
}
