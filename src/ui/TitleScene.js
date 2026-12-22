// ============================================================
// TITLE SCENE — the standing stone at dusk, alive behind the menu
// ============================================================
//
// The game's own renderer, catalog and particles, with no hero and no rules:
// Veyra's square on lantern night, a camera going slowly round the stone,
// embers on the wind. main.js starts it with the title and stops it (letting
// the WebGL context go) before a scene is played.
// ============================================================

import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import * as Physics from '../engine/Physics.js';
import * as Lights from '../engine/Lights.js';
import { EventBus } from '../core/EventBus.js';
import { buildScene } from '../scene/Loader.js';
import { Particles } from '../art/Particles.js';
import { Settings } from '../core/Settings.js';
import { audio } from '../audio/AudioSystem.js';

const H = Math.PI / 2;
const SCENE = {
    id: 'title', settings: { ground: { half: 46, style: 'grass' } },
    objects: [
        { id: 'Square', type: 'patch', x: 0, z: 0, width: 17, depth: 17, style: 'cobble', round: true },
        { id: 'Stone', type: 'standing_stone', x: 0, z: 0, height: 4.2, seed: 4 },
        ...[[0, 9, 0], [0, -9, 0], [9, 0, H], [-9, 0, H], [6.5, 6.5, H / 2], [-6.5, -6.5, H / 2]].map(([x, z, rotY], i) => ({ id: 'Festoon' + i, type: 'festoon', x, z, rotY, length: 9, height: 3.5, seed: i })),
        { id: 'House1', type: 'prefab', prefab: 'cottage', x: -17, z: -9, rotY: H, seed: 2 }, { id: 'House2', type: 'prefab', prefab: 'cottage', x: 16, z: -12, rotY: -H, seed: 5 },
        { id: 'House3', type: 'prefab', prefab: 'cottage', x: 4, z: 21, rotY: Math.PI, seed: 9 },
        ...[[-14, 9, 'oak'], [15, 8, 'oak'], [-24, 3, 'pine'], [23, -2, 'pine'], [-6, -20, 'pine'], [7, -22, 'oak'], [-13, 21, 'pine'], [20, 19, 'oak'], [0, -30, 'pine'], [-28, -18, 'pine'], [28, 12, 'pine']].map(([x, z, kind], i) => ({ id: 'Tree' + i, type: 'tree', x, z, kind, height: kind === 'pine' ? 7.5 : 5.6, seed: i + 3 })),
        { id: 'Stall', type: 'stall', x: 6.8, z: -5.2, rotY: -0.9, width: 2.4, awning: 'ochre', seed: 1 }, { id: 'Hay', type: 'hay', x: -7.4, z: 4.6, seed: 3 },
    ],
};

export function startTitle(canvas) {
    EventBus.reset();
    const { renderer, scene, camera } = Renderer.init(canvas);
    Physics.init();
    Renderer.setQuality(Settings.get('quality'));
    const particles = new Particles(scene);
    const world = buildScene(scene, SCENE, { flag: () => undefined, state: () => undefined });
    Renderer.setMood('twilight');
    Renderer.setView(95);
    world.act('Stone', 'wake');
    const embers = particles.pool(70, 'spark'), motes = particles.pool(50, 'mote');
    const hero = new THREE.Vector3(), frame0 = { held: null, hero }, size = new THREE.Vector2(), look = new THREE.Vector3();
    let raf = 0, on = true, last = performance.now(), t = 0, due = 0;
    audio.setBed('title');
    function frame(now) {
        if (!on) return;
        const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw); last = now; t += dt;
        Renderer.adapt(raw);
        // Round the stone, breathing in and out; on a wide screen the stone stands to the right of the words.
        const a = 0.7 + t * 0.035, r = 11.5 + Math.sin(t * 0.11) * 1.2, wide = innerWidth > innerHeight ? 3.1 : 0;
        camera.position.set(Math.sin(a) * r, 2.5 + Math.sin(t * 0.17) * 0.35, Math.cos(a) * r);
        look.set(-Math.cos(a) * wide, 2.5 - (wide ? 0 : 1.6), Math.sin(a) * wide);
        camera.lookAt(look);
        for (due += dt * 14; due > 1; due--) {
            const p = Math.random() * 6.283, d = Math.random() * 13, x = Math.cos(p) * d, z = Math.sin(p) * d;
            if (Math.random() < 0.6) embers.spawn({ x, y: 0.2 + Math.random() * 2, z, vx: 0.5 + Math.random() * 0.5, vy: 0.5 + Math.random() * 0.7, vz: Math.random() * 0.4 - 0.2, max: 3 + Math.random() * 2, s0: 0.07, s1: 0.02 });
            else motes.spawn({ x: Math.cos(p) * 1.6, y: 0.4, z: Math.sin(p) * 1.6, vx: 0, vy: 0.4 + Math.random() * 0.4, vz: 0, max: 4, s0: 0.1, s1: 0.03 });
        }
        world.update(dt, frame0);
        Lights.update(dt, hero);
        particles.update(dt, renderer.getDrawingBufferSize(size).y);
        audio.update(dt);
        Renderer.updateMood(dt); Renderer.followSun(hero); Renderer.render(dt);
        raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop() { on = false; cancelAnimationFrame(raf); particles.dispose(); EventBus.reset(); Renderer.dispose(); } };
}
