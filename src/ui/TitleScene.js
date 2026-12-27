// ============================================================
// TITLE SCENE — the standing stone at dusk, alive behind the menu
// ============================================================
//
// The game's own renderer, catalog and particles, and no rules: Veyra's square
// on lantern night, embers on the wind, and you before the stone, with all four
// elements going round you: a ribbon of water, stones, a flame that follows
// your hand, and wind you see by the leaves it carries. You, as you last made
// yourself (`dress`); while you make yourself (`making`) the camera comes close,
// and a finger turns you. main.js starts it with the title and stops it
// (letting the WebGL context go) before a scene is played.
// ============================================================

import { THREE } from '../engine/lib.js';
import * as Renderer from '../engine/Renderer.js';
import * as Physics from '../engine/Physics.js';
import * as Lights from '../engine/Lights.js';
import { EventBus } from '../core/EventBus.js';
import { buildScene } from '../scene/Loader.js';
import { Ground } from '../world/Ground.js';
import { Particles } from '../art/Particles.js';
import { Settings } from '../core/Settings.js';
import { audio } from '../audio/AudioSystem.js';
import { npcModel } from '../story/Npc.js';
import { HeroAnimator, redress } from '../art/HeroModel.js';
import { Matter } from '../training/Matter.js';
import { fighterLook } from '../data/looks.js';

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

const _up = new THREE.Vector3();
const EL = ['fire', 'water', 'earth', 'air'], EACH = 5.5;          // s that each of them is the one in your hands

/** `look`: who stands there (data/looks.js, or a save's). → { stop, dress(look), making(bool), turn(px) } */
export function startTitle(canvas, look0 = null) {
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
    let raf = 0, on = true, last = performance.now(), t = 0, due = 0, make = 0, makeTo = 0, spin = 0, turned = 0;
    // You.
    const at = { x: 0, z: 2.5 }, model = l => npcModel(l && l.tunic !== undefined ? { scale: 1, conduit: true, extras: [], ...l } : fighterLook(l)), rig = model(look0), anim = new HeroAnimator(rig);
    rig.root.position.set(at.x, Ground.height(at.x, at.z), at.z); scene.add(rig.root); anim.base = 'calm';
    const lamp = new THREE.DirectionalLight(0xffd2a0, 1.5); lamp.position.set(-3, 4, 8); lamp.target = rig.root; scene.add(lamp);          // the lanterns behind whoever is looking
    // And what goes round you.
    const box = new THREE.Group(); scene.add(box);
    const M = new Matter(box), p = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let elNow = 'fire', held = false;
    const round = (a, r, y, out) => out.set(at.x + Math.sin(a) * r, y, at.z + Math.cos(a) * r);
    const elements = dt => {
        const now = Math.floor(t / EACH) % 4, k = i => { const d = (t / EACH) % 4 - i, w = Math.min(Math.abs(d - 0.5), Math.abs(d + 3.5), Math.abs(d - 4.5)); return 0.45 + 0.55 * Math.max(0, Math.min(1, 1.35 - w * 1.5)); };
        const y0 = rig.root.position.y, calm = 1 - make * 0.75;                                    // (they step back while you choose what to wear)
        M.begin();
        if (calm > 0.3) {
            // Water: one long ribbon, twice round, breathing.
            const w = k(1), W = t * 0.9;
            for (const h of [0, 1]) M.tube(h ? 'ribbon b' : 'ribbon a', 1000, (u, _, out) => { const l = (u + h) / 2; return round(W + l * 7.4, 1.3 + 0.2 * Math.sin(l * 9 + t * 1.3) + 0.1 * w, y0 + 0.5 + l * 1.05 + 0.13 * Math.sin(l * 11 - t * 2.1), out); },
                u => { const l = (u + h) / 2; return (0.04 + 0.075 * w) * Math.max(0, Math.sin(Math.min(1, l * 1.02) * Math.PI)) ** 0.55 * calm; });
            if (Math.random() < dt * 5 * w) { round(W + 7.2, 1.35, y0 + 1.5, p); M.drift(p, v.set(0, -0.6, 0), 0.05, 0.4, 1, 0.5); }
            // Stone: a loose ring of it, each turning over.
            const s = k(2); for (let i = 0; i < 11; i++) { const a = -t * 0.42 + i / 11 * 6.283, n = Math.sin(i * 12.9) * 0.5 + 0.5; round(a, 1.95 + n * 0.4, y0 + 0.35 + 0.55 * s + 0.16 * Math.sin(t * 0.9 + i * 2) + n * 0.35, p); M.stone(p, q.setFromEuler(e.set(t * 0.5 + i, t * 0.35 + i * 2, i)), (0.075 + 0.09 * n) * (0.75 + 0.35 * s) * calm); }
            // Fire: it lives in the hand, and a tongue of it runs after the rest.
            const f = k(0), hand = rig.elbow[0]; hand.updateWorldMatrix(true, false); p.set(0, -0.42, 0.05).applyMatrix4(hand.matrixWorld);
            for (let i = 0; i < 3; i++) M.fire(v.set(p.x, p.y + 0.02 + i * 0.05, p.z), _up.set(Math.sin(t * 5 + i) * 0.05, 0.34 + 0.3 * f - i * 0.07, 0.03), (0.2 + 0.14 * f) * (1 - i * 0.2), 1.05, calm, i * 0.37);
            for (let i = 0; i < 10; i++) { const a = t * 1.7 - i * 0.085; round(a, 1.7, y0 + 1.0 + 0.35 * Math.sin(a * 0.7), p); round(a - 0.16, 1.7, y0 + 1.0 + 0.35 * Math.sin((a - 0.16) * 0.7) + 0.07, v).sub(p).multiplyScalar(1.5 - i * 0.08); M.fire(p, v, (0.17 - i * 0.012) * (0.5 + 0.6 * f), 1, (1 - i / 11) * calm, i * 0.21); }
            Lights.hold('title', p.set(0, -0.42, 0.05).applyMatrix4(hand.matrixWorld), 0xffa050, 3 + 5 * f, 7);
            // Air: blades of it, and what it carries.
            const g = k(3); for (let i = 0; i < 3; i++) { const a = t * 1.25 + i * 2.1; round(a, 2.35, y0 + 0.7 + i * 0.45 + 0.2 * Math.sin(t + i), p); v.set(Math.cos(a), 0.06, -Math.sin(a)); M.blade(p, v, 0.5 + 0.35 * g, (0.25 + 0.55 * g) * calm, 0.3 * i); }
            if (Math.random() < dt * 9 * g) { const a = Math.random() * 6.283; round(a, 2.2, y0 + 0.5 + Math.random() * 1.6, p); M.leaf(p, v.set(Math.cos(a) * 4, 1 + Math.random(), -Math.sin(a) * 4)); }
        }
        M.end(dt); rig.setElement(EL[now], { active: 0.75 });
        return EL[now];
    };
    audio.setBed('title'); audio.setTune('title');
    function frame(now) {
        if (!on) return;
        const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw); last = now; t += dt;
        Renderer.adapt(raw);
        make += (makeTo - make) * (1 - Math.exp(-3.2 * dt));
        // Before you, low, going a little from side to side; the stone behind. On a wide screen you stand to the right of the words, on a tall one over them.
        const wide = innerWidth > innerHeight, a = 0.42 * Math.sin(t * 0.13) * (1 - make) + 0.1, r = wide ? 5.1 - 1.9 * make : 7.4 - 2.3 * make, y0 = rig.root.position.y, side = wide ? 1.5 - 0.58 * make : 0;
        camera.position.set(at.x + Math.sin(a) * r, y0 + 1.25 + Math.sin(t * 0.17) * 0.12 + 0.2 * make, at.z + Math.cos(a) * r);
        look.set(at.x - Math.cos(a) * side, y0 + (wide ? 1.3 - 0.28 * make : 0.4 - 0.4 * make), at.z + Math.sin(a) * side);
        camera.lookAt(look);
        lamp.intensity = 1.5 + 2.4 * make;                              // and held up to them, while you look
        if (!held) { turned += spin * Math.min(2, dt * 60); spin *= Math.exp(-5 * dt); if (!makeTo) turned *= Math.exp(-3 * dt); }
        rig.root.rotation.y = a * 0.6 + turned;
        // One hand up, with the fire in it; idle, looking about.
        anim.update(dt, { channel: make > 0.5 ? null : { pitch: -0.35, yaw: 0.1, element: elNow, mode: null } }); rig.glow(dt, t);
        elNow = elements(dt);
        for (due += dt * 14; due > 1; due--) {
            const p = Math.random() * 6.283, d = Math.random() * 13, x = Math.cos(p) * d, z = Math.sin(p) * d;
            if (Math.random() < 0.6) embers.spawn({ x, y: 0.2 + Math.random() * 2, z, vx: 0.5 + Math.random() * 0.5, vy: 0.5 + Math.random() * 0.7, vz: Math.random() * 0.4 - 0.2, max: 3 + Math.random() * 2, s0: 0.07, s1: 0.02 });
            else motes.spawn({ x: Math.cos(p) * 1.6, y: 0.4, z: Math.sin(p) * 1.6, vx: 0, vy: 0.4 + Math.random() * 0.4, vz: 0, max: 4, s0: 0.1, s1: 0.03 });
        }
        world.update(dt, frame0);
        hero.copy(rig.root.position); Lights.update(dt, hero);
        particles.update(dt, renderer.getDrawingBufferSize(size).y);
        audio.update(dt);
        Renderer.updateMood(dt); Renderer.followSun(hero); Renderer.render(dt);
        raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    window.__TITLE = { rig, matter: M, get face() { return anim.face; }, get t() { return t; } };          // (the probes look through this)
    return {
        /** Somebody else, where they stand. */
        dress(l) { redress(rig, model(l)); },
        making(yes) { makeTo = yes ? 1 : 0; if (yes) spin = 0; },
        /** A finger has them: turned by `px`. null: let go. */
        turn(px) { held = px !== null; if (held) { spin = px * 0.012; turned += spin; } },
        stop() { on = false; cancelAnimationFrame(raf); particles.dispose(); M.dispose?.(); EventBus.reset(); Renderer.dispose(); },
    };
}
