// ============================================================
// LIGHTS — a handful of point lights, lent to whatever burns brightest
// ============================================================
//
// Every light costs every lit pixel, and changing how many there are makes
// every shader compile again. So there is a fixed pool (three on a phone,
// five elsewhere), always in the scene, dark until lent:
//
//   Lights.hold(key, p, color, power, reach)   while something shines (call it every frame:
//                                              a fireball in the hand, a jet, a lantern near by)
//   Lights.flash(p, color, power, reach, life) once: a blast, an ice flash, a stone answering
//
// Each frame the brightest asks, by power over distance from the hero, get
// the lights; the rest go without. A light that changes hands fades in.
// ============================================================

import { THREE } from './lib.js';

// A lamp that is dark, or too far off to reach this pixel, is stepped over: until 2026-12-23 each cost every lit pixel in the
// picture its full sum, for nothing. What is seen is the same to the last bit.
{
    const L = THREE.ShaderChunk, a = L.lights_fragment_begin.indexOf('pointLight = pointLights[ i ];'), call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', b = L.lights_fragment_begin.indexOf(call, a);
    if (a > 0 && b > a) L.lights_fragment_begin = `${L.lights_fragment_begin.slice(0, a)}pointLight = pointLights[ i ]; if ( pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.0 ) {${L.lights_fragment_begin.slice(a + 30, b)}if ( directLight.visible ) ${call} }${L.lights_fragment_begin.slice(b + call.length)}`;
}

let pool = [], asks = new Map(), flashes = [], n = 0;
const _c = new THREE.Color();

export function init(scene, count) {
    pool = []; asks = new Map(); flashes = [];
    for (let i = 0; i < count; i++) {
        const light = new THREE.PointLight(0xffffff, 0, 10, 1.6);
        light.position.set(0, -50, 0);
        scene.add(light);
        pool.push({ light, key: null, k: 0 });
    }
}

const _ask = (key, p, color, power, reach) => {
    let a = asks.get(key);
    if (!a) asks.set(key, a = { key, x: 0, y: 0, z: 0, color: 0, power: 0, reach: 0, seen: 0, score: 0 });
    a.x = p.x; a.y = p.y; a.z = p.z; a.color = color; a.power = power; a.reach = reach; a.seen = n;
};

/** Shine at `p` this frame. Call again next frame to go on shining. */
export function hold(key, p, color, power = 12, reach = 9) { if (pool.length) _ask(key, p, color, power, reach); }

/** Shine once at `p`, dying away over `life` seconds. */
export function flash(p, color, power = 40, reach = 12, life = 0.35) {
    if (!pool.length) return;
    if (flashes.length > 8) flashes.shift();
    flashes.push({ key: Symbol('flash'), p: { x: p.x, y: p.y, z: p.z }, color, power, reach, life, t: 0 });
}

/** Lend the lights out. `hero`: who the asks are weighed against. */
export function update(dt, hero) {
    for (const f of flashes) { f.t += dt; if (f.t < f.life) _ask(f.key, f.p, f.color, f.power * (1 - f.t / f.life) ** 2, f.reach); }
    flashes = flashes.filter(f => f.t < f.life);
    const live = [];
    for (const a of asks.values()) {
        if (a.seen !== n) { asks.delete(a.key); continue; }
        a.score = a.power * a.reach / (4 + Math.hypot(a.x - hero.x, a.y - hero.y, a.z - hero.z));
        live.push(a);
    }
    n++;
    live.sort((a, b) => b.score - a.score);
    live.length = Math.min(live.length, pool.length);
    for (const s of pool) if (s.key !== null && !live.some(a => a.key === s.key)) { s.key = null; }
    for (const a of live) {
        let s = pool.find(q => q.key === a.key);
        if (!s) { s = pool.filter(q => q.key === null).sort((p, q) => p.light.intensity - q.light.intensity)[0]; if (!s) continue; s.key = a.key; s.k = typeof a.key === 'symbol' ? 1 : 0; }
        s.k = Math.min(1, s.k + dt * 8);
        s.light.position.set(a.x, a.y, a.z);
        s.light.color.copy(_c.setHex(a.color));
        s.light.distance = a.reach;
        s.light.intensity = a.power * s.k;
    }
    for (const s of pool) if (s.key === null) { s.light.intensity *= Math.max(0, 1 - dt * 10); if (s.light.intensity < 0.02) s.light.intensity = 0; }
}

/** How many are lit now (QA). */
export const stats = () => ({ pool: pool.length, lit: pool.filter(s => s.light.intensity > 0.5).length, asks: asks.size });
