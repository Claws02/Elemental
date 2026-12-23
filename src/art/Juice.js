// ============================================================
// JUICE — what makes a hit feel like a hit
// ============================================================
//
// Listens to the game's events and answers them with feel, never with rules:
//
//   shake    camera trauma (squared, so small knocks stay small), fading;
//            falls off with distance from the hero
//   flash    a screen-edge flash: red when you're hurt, warm for a blast
//   flares   bright additive bursts where things land (one draw call)
//   rings    shockwaves along the ground (one draw call)
//   decals   marks left on the ground: scorch, wet, cracked earth; they fade
//            (one draw call)
//
// Every visual is a pooled instanced quad drawn by its own shader: the CPU
// writes a slot when something happens and nothing else; the GPU ages it.
// The quality ladder (Renderer.quality.fx) sheds decals first, then rings,
// and shrinks flares, before the game would drop a frame.
//
// Ideas after achrefelouafi/AvatarCastingAbilitiesThreeJS (MIT): impact
// lights as flares, ground decals, shockwaves, camera shake, screen flash,
// all adapted to a phone's budget.
// ============================================================

import { THREE } from '../engine/lib.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Ground } from '../world/Ground.js';
import * as Renderer from '../engine/Renderer.js';
import { Particles } from './Particles.js';
import * as Lights from '../engine/Lights.js';
import { ripple } from '../world/WaterBodies.js';
import { COMBAT, HIT_TINT } from '../data/combat.js';

export const JUICE = {
    stop: { catch: 35, shatter: 45, slam: 55, phase: 55, heavy: 25 },      // milliseconds the world holds its breath on a blow (hitstop)
    shake: { decay: 1.7, offset: 0.32, roll: 0.035, freq: 22, far: 28 },  // trauma per second; metres; radians; Hz; falloff
    flares: 40, rings: 24, decals: 48,
    decalLife: 22,                                                         // seconds a mark stays
    tint: { earth: 0xc8a878, fire: 0xffa040, water: 0x9ad8ff, air: 0xe8f4ff, ice: 0xc8f0ff, dust: 0xb09a7a },
};
const KIND = { scorch: 0, wet: 1, crack: 2 };

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 7.3) + 0.15 * vnoise(p * 4.3 + 1.7); }`;

/** A pool of N instanced quads with per-instance pos (vec3), data (vec4: born, life, size, kind), color (vec3) and extra (vec4). */
class Quads {
    constructor(scene, n, material) {
        const base = new THREE.PlaneGeometry(1, 1);
        const g = new THREE.InstancedBufferGeometry();
        g.index = base.index;
        g.setAttribute('position', base.getAttribute('position'));
        const mk = (k, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
        this.a = { pos: mk('aPos', 3), data: mk('aData', 4), color: mk('aColor', 3), extra: mk('aExtra', 4) };
        for (let i = 0; i < n; i++) this.a.data.array[i * 4 + 1] = 1e-3;     // born 0, a life long over: unseen
        g.instanceCount = n;
        this.mesh = new THREE.Mesh(g, material);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 5;
        scene.add(this.mesh);
        Object.assign(this, { n, i: 0, mat: material, until: -1 });
        this.mesh.visible = false;                       // nothing showing: no draw call
    }
    /** Drawn only while something in it is still alive. */
    tick(t) { this.mesh.visible = t < this.until; }
    /** The next slot (the oldest is reused). */
    put(p, born, life, size, kind, color, extra = [0, 0, 0, 0]) {
        const i = this.i = (this.i + 1) % this.n, A = this.a;
        this.until = Math.max(this.until, born + life);
        A.pos.array.set([p.x, p.y, p.z], i * 3);
        A.data.array.set([born, life, size, kind], i * 4);
        A.color.array.set([color.r, color.g, color.b], i * 3);
        A.extra.array.set(extra, i * 4);
        for (const [k, a] of Object.entries(A)) { const w = a.itemSize; a.clearUpdateRanges(); a.addUpdateRange(i * w, w); a.needsUpdate = true; void k; }
        return i;
    }
    live(t) { let c = 0; const d = this.a.data.array; for (let i = 0; i < this.n; i++) if (t - d[i * 4] < d[i * 4 + 1]) c++; return c; }
    dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

const flareMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
    vertexShader: /* glsl */`
        attribute vec3 aPos; attribute vec4 aData; attribute vec3 aColor;
        uniform float uTime, uK;
        varying vec2 vUv; varying float vA; varying vec3 vC;
        void main() {
            float age = (uTime - aData.x) / aData.y;
            if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            float s = aData.z * uK * (0.55 + 0.9 * sqrt(age));
            vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
            mv.xy += position.xy * s;
            gl_Position = projectionMatrix * mv;
            vUv = position.xy; vA = pow(1.0 - age, 1.8); vC = aColor;
        }`,
    fragmentShader: /* glsl */`
        varying vec2 vUv; varying float vA; varying vec3 vC;
        void main() {
            float r = length(vUv) * 2.0;
            float glow = exp(-r * r * 5.0);
            float star = max(exp(-abs(vUv.x) * 38.0) * exp(-abs(vUv.y) * 4.0), exp(-abs(vUv.y) * 38.0) * exp(-abs(vUv.x) * 4.0));
            vec3 c = vC * (glow * 1.9 + star * 0.9) + vec3(1.0) * pow(glow, 5.0) * 0.9;     // bright enough to read on a sunlit floor
            gl_FragColor = vec4(c * vA, 1.0);
        }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
});

const ringMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`
        attribute vec3 aPos; attribute vec4 aData; attribute vec3 aColor;
        uniform float uTime;
        varying vec2 vUv; varying float vAge; varying vec3 vC;
        void main() {
            float age = (uTime - aData.x) / aData.y;
            if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            float r = aData.z * (0.15 + 0.85 * (1.0 - pow(1.0 - age, 3.0)));
            vec3 p = aPos + vec3(position.x, 0.0, -position.y) * r * 2.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            vUv = position.xy; vAge = age; vC = aColor;
        }`,
    fragmentShader: /* glsl */`
        varying vec2 vUv; varying float vAge; varying vec3 vC;
        void main() {
            float d = length(vUv) * 2.0;
            float w = mix(0.22, 0.05, vAge);
            float band = smoothstep(w, 0.0, abs(d - 0.86)) + 0.25 * smoothstep(0.86, 0.0, d) * (1.0 - vAge);
            float a = band * pow(1.0 - vAge, 1.4) * 0.75;
            if (a < 0.01) discard;
            gl_FragColor = vec4(vC, a);
        }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
});

const decalMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`
        attribute vec3 aPos; attribute vec4 aData; attribute vec3 aColor; attribute vec4 aExtra;   // aExtra: normal xyz, angle
        uniform float uTime;
        varying vec2 vUv; varying float vAge, vKind, vSeed;
        void main() {
            float age = (uTime - aData.x) / aData.y;
            if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            vec3 n = normalize(aExtra.xyz);
            vec3 t = normalize(abs(n.y) < 0.99 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
            vec3 b = cross(n, t);
            float c = cos(aExtra.w), s = sin(aExtra.w);
            vec3 tr = t * c + b * s, br = -t * s + b * c;
            vec3 p = aPos + (tr * position.x + br * position.y) * aData.z + n * 0.03;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            vUv = position.xy; vAge = age; vKind = aData.w; vSeed = aExtra.w;
        }`,
    fragmentShader: /* glsl */`
        uniform float uTime;
        varying vec2 vUv; varying float vAge, vKind, vSeed;
        ${NOISE}
        void main() {
            vec2 uv = vUv * 2.0;
            float d = length(uv);
            float n = fbm(uv * 2.4 + vSeed * 3.1);
            float fade = min(1.0, (1.0 - vAge) * 5.0) * min(1.0, vAge * 60.0);
            vec3 col; float a;
            if (vKind < 0.5) {                      // scorch: a charred blotch, embers at its edge while fresh
                float m = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.7);
                float cool = max(0.0, 1.0 - vAge * 5.0), rim = smoothstep(0.24, 0.0, abs(m - 0.35 - 0.25 * (1.0 - cool))) * cool;
                float veins = smoothstep(0.12, 0.0, abs(n - 0.5)) * m * cool;                     // it glows in its cracks, then goes to ash
                rim = max(rim, veins);
                col = mix(mix(vec3(0.05, 0.04, 0.035), vec3(0.32, 0.3, 0.29), smoothstep(0.25, 0.8, vAge) * smoothstep(0.45, 0.75, n)), vec3(1.0, 0.42 + 0.3 * cool, 0.1), rim);
                a = max(m * 0.82, rim * 0.9);
            } else if (vKind < 1.5) {               // wet: a dark, soft-edged patch
                float m = smoothstep(1.0, 0.35, d + (n - 0.5) * 0.5);
                float gl = smoothstep(0.93, 1.0, 1.0 - abs(fbm(uv * 3.0 + uTime * 0.25) - fbm(uv * 2.7 - uTime * 0.21 + 4.0))) * (1.0 - vAge);
                col = mix(vec3(0.04, 0.06, 0.09), vec3(0.75, 0.9, 1.0), gl * 0.5); a = m * (0.58 + gl * 0.2);      // a sheen moving over it
            } else {                                // cracked earth: a dent and radial fissures
                float ang = atan(uv.y, uv.x);
                float f = pow(abs(sin(ang * 4.0 + n * 5.0 + vSeed)), 60.0) + pow(abs(sin(ang * 7.0 - n * 4.0 + vSeed * 2.0)), 90.0) * 0.7;
                float lines = f * smoothstep(1.0, 0.15, d) * step(0.12, d);
                float dent = smoothstep(0.45, 0.0, d + (n - 0.5) * 0.3) * 0.5;
                lines = max(lines, smoothstep(0.045, 0.0, abs(d + (n - 0.5) * 0.35 - 0.72)) * 0.55 * step(0.35, n));      // and a broken ring round it
                col = vec3(0.08, 0.065, 0.05); a = max(lines, dent) * 0.85;
            }
            a *= fade;
            if (a < 0.01) discard;
            gl_FragColor = vec4(col, a);
        }`,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
});

const _c = new THREE.Color(), _n = new THREE.Vector3();

export class Juice {
    /**
     * @param {object} o
     * @param {THREE.Scene} o.scene
     * @param {object} o.hero        PlayerController (position, anim)
     * @param {object} o.cam         CameraRig (its .cam is shaken)
     */
    constructor({ scene, hero, cam }) {
        Object.assign(this, { scene, hero, cam });
        this.t = 0;
        this.trauma = 0;
        this.stopT = 0;              // seconds of hitstop left (Game.js slows the frame while it runs)
        this.flares = new Quads(scene, JUICE.flares, flareMat());
        this.rings = new Quads(scene, JUICE.rings, ringMat());
        this.decals = new Quads(scene, JUICE.decals, decalMat());
        // Debris on the GPU particle engine (art/Particles.js): rock chips, dust, sparks, smoke.
        const P = Particles.current;
        this.chips = P?.pool(140, 'chip');
        this.dust = P?.pool(120, 'dust');
        this.sparks = P?.pool(100, 'spark');
        this.smoke = P?.pool(48, 'smoke');
        this.flashEl = document.getElementById('fx-flash') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'fx-flash' });
        this.flashT = 0;
        this.off = [
            EventBus.on(EV.IMPACT, e => this._impact(e)),
            EventBus.on(EV.EXPLOSION, e => e.pos && this._blast(e.pos, 1)),
            EventBus.on(EV.FIRESTORM, e => this._blast({ x: e.x, y: Ground.height(e.x, e.z), z: e.z }, 1.4)),
            EventBus.on(EV.SPLASH, e => this._splash(e)),
            EventBus.on(EV.EARTH_RAISED, e => this._earth(e, 1)),
            EventBus.on(EV.EARTH_PULLED, e => this._earth(e, 0.5)),
            EventBus.on(EV.ICE, e => { const p = this._ground(e.x, e.z); this.flare(p, 'ice', 2.2); this.ring(p, 'ice', 2.5); this.light(p, 0x9ae8ff, 34); this.crystals(p, 14); }),
            EventBus.on(EV.ICE_BROKEN, e => { if (e.x === undefined) return; const p = { x: e.x, y: e.y, z: e.z }; this.flare(p, 'ice', 2.4); this.crystals(p, 22); this.light(p, 0x9ae8ff, 30); this.stop('shatter', p); this.shake(0.2, p); }),
            EventBus.on(EV.CREATURE_HIT, e => { if (e.dmg > 24) this.stop('heavy'); this._creatureHit(e); }),
            EventBus.on(EV.CREATURE, e => { if (e.to === 'dead' && e.pos) this._creatureDied(e); }),
            EventBus.on(EV.WIND, e => { if (e.kind === 'gust') this.cam.kick?.(4); }),
            EventBus.on(EV.MUD, e => this.decal(this._ground(e.x, e.z), 'wet', 2.6)),
            EventBus.on(EV.LAVA, e => { const p = this._ground(e.x, e.z); this.decal(p, 'scorch', 2.8); this.shake(0.3, p); }),
            EventBus.on(EV.PIECE_BROKEN, e => { if (e.pos && e.cause !== 'environment') { this.shake(0.12, e.pos); this.flare(e.pos, 'dust', 1.2); this.debris(e.pos, 0.6, e.burned ? 0x2a2420 : 0x8a6a48); } }),
            EventBus.on(EV.STONE_CAUGHT, () => { const p = this.hero.position; this.flare({ x: p.x, y: p.y + 1.4, z: p.z }, 'earth', 1.6); this.ring({ x: p.x, y: p.y + 0.1, z: p.z }, 0xffb347, 2.6, 0.4); this.light({ x: p.x, y: p.y + 1.6, z: p.z }, 0xffb347, 30); this.stop('catch'); this.shake(0.16); }),
            EventBus.on(EV.HURT, e => this._hurt(e)),
            EventBus.on(EV.LANDED, e => { const p = { x: e.x, y: e.y, z: e.z }; this.ring(p, 'dust', 1.6 + e.k * 1.5); this.shake(0.12 + e.k * 0.3, p); this.puff(p, 4 + e.k * 6, 1.6 + e.k * 2); if (e.k > 0.5) this.decal(p, 'crack', 1.4); }),
            EventBus.on(EV.MOBILITY, e => this._mobility(e)),
            EventBus.on(EV.COMBO, e => this._combo(e)),
            EventBus.on(EV.SURGE_COMING, e => this._surgeComing(e)),
            EventBus.on(EV.LANDMARK, () => this.shake(1)),
            EventBus.on(EV.STONE_TOUCHED, () => { const p = this.hero.position; this.light({ x: p.x, y: p.y + 1.8, z: p.z }, 0xffd68a, 26, 1.4); }),
        ];
    }

    // ---- the pieces --------------------------------------------------------------------------

    /** Add trauma (0..1) from a blow at `at` (falls off with distance from the hero), or felt in full. */
    shake(amount, at = null) {
        let k = 1;
        if (at) { const h = this.hero.position; k = Math.max(0, 1 - Math.hypot(at.x - h.x, at.z - h.z) / JUICE.shake.far); }
        this.trauma = Math.min(1, this.trauma + amount * k);
    }

    /** Hold the world still a few hundredths of a second: a blow lands harder. Never adds up: the longest wins. */
    stop(kind, at = null) {
        if (at) { const h = this.hero.position; if (Math.hypot(at.x - h.x, at.z - h.z) > 14) return; }
        this.stopT = Math.max(this.stopT, (JUICE.stop[kind] || 25) / 1000);
    }

    /** A real light, for a moment (engine/Lights.js lends it). */
    light(p, color, power = 30, life = 0.4) { Lights.flash({ x: p.x, y: p.y + 0.5, z: p.z }, color, power, 11, life); }

    /** Splinters of ice. */
    crystals(p, n = 14) {
        if (!this.chips) return;
        for (let i = 0, m = this._n(n); i < m; i++) {
            const a = Math.random() * 6.283, v = 2 + Math.random() * 4;
            this.chips.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 4, vz: Math.sin(a) * v, max: 0.6 + Math.random() * 0.5, s0: 0.1 + Math.random() * 0.2, s1: 0.06, c0: 0xeafaff, c1: 0x8fd8f4 });
        }
    }

    flare(p, tint, size = 1.5, life = 0.32) {
        const k = Renderer.quality.fx ?? 1;
        _c.set(JUICE.tint[tint] ?? tint);
        this.flares.put(p, this.t, life, size * (0.6 + 0.4 * k), 0, _c);
    }

    ring(p, tint, size = 2, life = 0.55) {
        if ((Renderer.quality.fx ?? 1) < 0.5) return;                                    // the ladder sheds rings last but one
        _c.set(JUICE.tint[tint] ?? tint);
        this.rings.put({ x: p.x, y: p.y + 0.05, z: p.z }, this.t, life, size, 0, _c);
    }

    decal(p, kind, size = 1.6) {
        if ((Renderer.quality.fx ?? 1) < 0.75) return;                                   // the ladder sheds decals first
        const e = 0.6, gx = Ground.height(p.x + e, p.z) - Ground.height(p.x - e, p.z), gz = Ground.height(p.x, p.z + e) - Ground.height(p.x, p.z - e);
        _n.set(-gx, 2 * e, -gz).normalize();
        this.decals.put({ x: p.x, y: Ground.height(p.x, p.z), z: p.z }, this.t, JUICE.decalLife * (0.8 + Math.random() * 0.4), size, KIND[kind] ?? 0, _c.set(0), [_n.x, _n.y, _n.z, Math.random() * 6.28]);
    }

    // ---- debris (GPU particles) ---------------------------------------------------------------

    /** How many of something the ladder allows (it thins debris before frames go). */
    _n(n) { return Math.round(n * Math.max(0.35, Renderer.quality.fx ?? 1)); }

    /** Rock chips flung up and out of p, `k` 0..1 how hard, tinted `color`. */
    debris(p, k = 0.5, color = 0x8a7a64) {
        if (!this.chips) return;
        _c.set(color);
        for (let i = 0, n = this._n(4 + k * 12); i < n; i++) {
            const a = Math.random() * 6.283, v = 2 + Math.random() * 4 * (0.5 + k), s = 0.12 + Math.random() * 0.18 * (0.6 + k);
            this.chips.spawn({ x: p.x, y: p.y + 0.15, z: p.z, vx: Math.cos(a) * v, vy: 2.5 + Math.random() * 4 * (0.5 + k), vz: Math.sin(a) * v,
                max: 0.7 + Math.random() * 0.5, s0: s, s1: s * 0.8, c0: _c.getHex(), c1: _c.clone().multiplyScalar(0.7).getHex() });
        }
    }

    /** Dust rolling out along the ground from p. */
    puff(p, n = 6, spread = 2) {
        if (!this.dust) return;
        const gy = Ground.height(p.x, p.z);
        for (let i = 0, m = this._n(n); i < m; i++) {
            const a = (i / m) * 6.283 + Math.random() * 0.6, v = spread * (0.8 + Math.random() * 0.6);
            this.dust.spawn({ x: p.x + Math.cos(a) * 0.3, y: gy + 0.25, z: p.z + Math.sin(a) * 0.3, vx: Math.cos(a) * v, vy: 0.4 + Math.random() * 0.5, vz: Math.sin(a) * v,
                max: 1.0 + Math.random() * 0.8, s0: 0.6, s1: 1.8 + Math.random() * 0.8 });
        }
    }

    /** Hot sparks thrown out of p, then a little smoke. */
    blastFx(p, k = 1) {
        if (!this.sparks) return;
        for (let i = 0, n = this._n(14 + k * 16); i < n; i++) {
            const a = Math.random() * 6.283, u = Math.random() * 0.9 + 0.1, v = (5 + Math.random() * 7) * k;
            this.sparks.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: v * u, vz: Math.sin(a) * v * (1 - u * 0.5), max: 0.5 + Math.random() * 0.5, s0: 0.12, s1: 0.05 });
        }
        for (let i = 0, n = this._n(5 + k * 4); i < n; i++) {
            this.smoke.spawn({ x: p.x + (Math.random() - 0.5), y: p.y + 0.5, z: p.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 1.5, vy: 1 + Math.random(), vz: (Math.random() - 0.5) * 1.5,
                max: 1.6 + Math.random(), s0: 0.8, s1: 2.6 });
        }
    }

    /** A screen flash: `color` css, `peak` opacity, over `secs`. Hurt flashes the edges. */
    flash(color, peak = 0.35, secs = 0.35, edge = false) {
        const el = this.flashEl;
        el.style.background = edge ? `radial-gradient(ellipse at center, transparent 45%, ${color} 100%)` : color;
        el.style.transition = 'none';
        el.style.opacity = String(peak);
        void el.offsetWidth;                                                              // restart the fade
        el.style.transition = `opacity ${secs}s ease-out`;
        el.style.opacity = '0';
    }

    // ---- what each event looks like --------------------------------------------------------

    _ground(x, z) { return { x, y: Ground.height(x, z), z }; }

    _impact(e) {
        const energy = Math.min(1, (e.speed * Math.sqrt(e.mass || 1)) / 40);
        if (energy < 0.08) return;
        const p = { x: e.x, y: e.y, z: e.z }, tint = e.element === 'fire' ? 'fire' : e.element === 'water' ? 'water' : 'earth';
        this.flare(p, tint, 0.8 + energy * 2.2, 0.22 + energy * 0.2);
        if (energy > 0.25) this.ring({ x: e.x, y: Ground.height(e.x, e.z), z: e.z }, 'dust', 1 + energy * 2.5);
        if (tint === 'earth') { this.debris(p, energy); if (e.ground) this.puff(p, 2 + energy * 6, 1 + energy * 2); }
        else if (tint === 'fire') this.blastFx(p, 0.4 + energy * 0.4);
        if (energy > 0.45 && e.ground) this.decal(p, 'crack', 0.9 + energy * 1.4);
        this.shake(energy * 0.45, p);
        if (energy > 0.55 && e.cause === 'player') this.stop('heavy', p);
        if (tint === 'fire') this.light(p, 0xff7a34, 20 + energy * 30);
        ripple(e.x, e.z, 0.5 + energy);
    }

    _blast(p, k) {
        this.blastFx(p, k);
        this.flare({ x: p.x, y: p.y + 0.5, z: p.z }, 'fire', 3.2 * k, 0.45);
        this.ring(this._ground(p.x, p.z), 'fire', 3.5 * k, 0.6);
        this.decal(p, 'scorch', 2.4 * k);
        this.shake(0.5 * k, p);
        this.light(p, 0xff8a40, 70 * k, 0.55);
        const h = this.hero.position;
        if (Math.hypot(p.x - h.x, p.z - h.z) < 10) this.flash('rgba(255,190,120,1)', 0.22 * k, 0.4);
    }

    // The elements as ways of moving (elements/Mobility.js): each kicks the lens its own way.
    _mobility(e) {
        if (!e.on && e.phase !== 'land') return;
        const p = { x: e.x, y: e.y, z: e.z }, g = this._ground(e.x, e.z);
        if (e.kind === 'vault') { this.cam.kick?.(6); this.ring({ ...p, y: p.y - 0.5 }, 'air', 2.2, 0.45); this.flare({ ...p, y: p.y - 0.4 }, 0xa8f0d4, 1.8); }
        else if (e.kind === 'dash') { this.cam.kick?.(11); this.blastFx(g, 0.5); this.decal(g, 'scorch', 1.5); this.light(p, 0xff7a34, 46); this.shake(0.18); }
        else if (e.kind === 'surf') { this.cam.kick?.(6); this._earth({ x: e.x, z: e.z, cause: 'player' }, 0.4); }
        else if (e.kind === 'slide') { this.cam.kick?.(6); this.ring(g, 'water', 2.4); ripple(e.x, e.z, 1); }
        else if (e.kind === 'launch') { this.cam.kick?.(9); this.puff(g, 10, 3); this.debris(g, 0.6); this.ring(g, 0xffb347, 2.6); this.shake(0.25); }
        else if (e.kind === 'slam') {
            if (e.phase === 'dive') { this.cam.kick?.(8); return; }
            const k = e.k ?? 1, r = e.radius || 5;
            this.ring(g, 0xffb347, r * 1.05, 0.6); this.ring(g, 'dust', r * 0.7, 0.8);
            this.decal(g, 'crack', 2.6 + k * 1.6);
            this.puff(g, 14, 5); this.debris(g, 1, 0x8a7a64); this.debris(g, 0.5, 0xffb347);
            this.light(g, 0xffb347, 80, 0.6); this.flare({ ...g, y: g.y + 0.5 }, 0xffb347, 3.6, 0.4);
            this.stop('slam'); this.shake(0.75);
        }
    }

    // Two elements, or one used in full (elements/Combos.js).
    _combo(e) {
        const p = { x: e.x, y: e.y, z: e.z }, g = this._ground(e.x, e.z);
        if (e.kind === 'wave') { this.cam.kick?.(7); this.shake(0.4, p); this.light(p, 0x4fd6ff, 50, 0.8); this.ring(g, 'water', 4); }
        else if (e.kind === 'cyclone') { this.cam.kick?.(!e.on ? 10 : 4); this.ring(g, 'air', !e.on ? 9 : 5, 0.7); if (!e.on) { this.shake(0.4, p); this.puff(g, 12, 6); } }
        else if (e.kind === 'spear') { this.flare(p, 'ice', 2); this.light(p, 0x9ae8ff, 34); this.crystals(p, 8); }
        else if (e.kind === 'steam') { this.flare(p, 0xffffff, 2.6, 0.4); this.ring(g, 'water', 3.4); this.light(p, 0xdff4ff, 24); }
        else if (e.kind === 'brick') { this.puff(g, 8, 1.6); this.light(g, 0xff7a34, 26, 0.7); this.stop('heavy', p); }
        else if (e.kind === 'meteor') { this.cam.kick?.(6); this.light(p, 0xff5a2a, 60, 0.5); this.flare(p, 'fire', 2.6); }
        else if (e.kind === 'obsidian') { this.puff(g, 6, 1.4); this.shake(0.08, p); }
    }

    // Wild power about to go: the edges take its colour, and it crackles at the hands until it does (update).
    _surgeComing(e) {
        this.wildT = e.secs; this.wildEl = e.el;
        const c = _c.set({ earth: 0xffb347, water: 0x4fd6ff, fire: 0xff5a2a, air: 0xa8f0d4 }[e.el] || 0xffffff);
        this.flash(`rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},1)`, 0.3, e.secs, true);
        this.shake(0.15);
    }

    /** Sparks arcing off the hands in the element's colour: what is wild and in use, or about to surge. `el` or null. */
    wild(el, dt) {
        if (this.wildT > 0) { this.wildT -= dt; el = this.wildEl; }
        if (!el || !this.sparks || (this._arc = (this._arc || 0) - dt) > 0) return;
        this._arc = this.wildT > 0 ? 0.03 : 0.09;
        const h = this.hero.position, f = this.hero.facing, side = Math.random() < 0.5 ? 0.38 : -0.38, a = Math.random() * 6.283;
        const col = { earth: 0xffb347, water: 0x4fd6ff, fire: 0xff5a2a, air: 0xa8f0d4 }[el];
        this.sparks.spawn({ x: h.x + Math.cos(f) * side + Math.sin(f) * 0.3, y: h.y + 0.15, z: h.z - Math.sin(f) * side + Math.cos(f) * 0.3,
            vx: Math.cos(a) * 1.8, vy: 0.6 + Math.random() * 2, vz: Math.sin(a) * 1.8, max: 0.25 + Math.random() * 0.25, s0: 0.09, s1: 0.03, c0: 0xffffff, c1: col });
    }

    _splash(e) {
        const p = this._ground(e.x, e.z);
        this.flare({ x: e.x, y: e.y, z: e.z }, 'water', 1.2 + e.strength, 0.25);
        ripple(e.x, e.z, 0.6 + e.strength);
        this.light({ x: e.x, y: e.y, z: e.z }, 0x6adcff, 12 * e.strength, 0.3);
        this.ring(p, 'water', 1.5 + e.strength * 1.5);
        this.decal(p, 'wet', 1.2 + e.strength * 1.2);
    }

    _earth(e, k) {
        const p = this._ground(e.x, e.z);
        if (e.cause && e.cause !== 'player') return;
        this.debris(p, 0.3 + k * 0.4);
        this.puff(p, 4 + k * 6, 1.2 + k * 1.6);
        this.ring(p, 'dust', 1.4 + k * 1.6, 0.5);
        this.decal(p, 'crack', 1 + k * 1.2);
        this.flare({ x: p.x, y: p.y + 0.3, z: p.z }, 'dust', 0.8 + k, 0.25);
        this.shake(0.1 + k * 0.18, p);
    }

    /** A creature struck by the player: a flare of the element where it stands, at most every 0.15 s each (a stream hits every frame). */
    _creatureHit(e) {
        if (!e.pos) return;
        const last = (this._hitAt ||= new Map()), t = last.get(e.id) || -1;
        if (this.t - t < 0.15) return;
        last.set(e.id, this.t);
        if (last.size > 64) last.clear();
        const H = COMBAT.hit, size = Math.min(H.size[1], H.size[0] + e.dmg * H.perDmg);
        this.flare({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z }, HIT_TINT[e.kind] || 'dust', size, 0.22);
        if (e.dmg > 6) this.shake(Math.min(0.25, e.dmg / 10 * H.shake), e.pos);
    }

    /** A creature killed: dust where it falls, a ring on the ground, a light. */
    _creatureDied(e) {
        const K = COMBAT.kill, p = e.pos, g = { x: p.x, y: Ground.height(p.x, p.z), z: p.z };
        this.ring(g, HIT_TINT[e.kind] || 'dust', K.ring, 0.5);
        this.puff(g, K.puff, 1.4);
        this.light(p, 0xffe0b0, K.light, 0.35);
        this.shake(0.12, p);
    }

    _hurt(e) {
        const k = Math.min(1, (e.amount || 1) / 20);
        this.hero.anim?.flinch?.();
        this.shake(0.2 + k * 0.5);
        this.flash('rgba(200,20,20,0.9)', 0.35 + k * 0.4, 0.45, true);
    }

    // ---- per frame -------------------------------------------------------------------------

    update(dt) {
        if (!this._freeze) this.t += dt;                 // _freeze: hold every effect still (screenshots, QA)
        if (this.stopT > 0) this.stopT = Math.max(0, this.stopT - (this.rawDt ?? dt));
        for (const q of [this.flares, this.rings, this.decals]) { q.mat.uniforms.uTime.value = this.t; q.tick(this.t); }
        this.flares.mat.uniforms.uK.value = 0.6 + 0.4 * (Renderer.quality.fx ?? 1);
        this.trauma = Math.max(0, this.trauma - JUICE.shake.decay * dt);
    }

    /** After the camera rig has placed the camera: shake it (trauma², smooth noise). */
    apply(cam) {
        if (this.trauma <= 0) return;
        const S = JUICE.shake, a = this.trauma * this.trauma, f = this.t * S.freq;
        const nz = (o) => Math.sin(f + o) * 0.6 + Math.sin(f * 1.7 + o * 2.3) * 0.3 + Math.sin(f * 3.1 + o * 1.1) * 0.1;
        cam.position.x += nz(0.0) * S.offset * a;
        cam.position.y += nz(3.7) * S.offset * a * 0.7;
        cam.position.z += nz(7.1) * S.offset * a;
        cam.rotateZ(nz(11.3) * S.roll * a);
    }

    /** What's live, for tests and the debug readout. */
    stats() { return { flares: this.flares.live(this.t), rings: this.rings.live(this.t), decals: this.decals.live(this.t), trauma: +this.trauma.toFixed(3) }; }

    dispose() { this.off.forEach(f => f()); this.flares.dispose(); this.rings.dispose(); this.decals.dispose(); this.flashEl.style.opacity = '0'; }
}
