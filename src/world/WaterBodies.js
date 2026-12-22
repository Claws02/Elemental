// ============================================================
// WATER BODIES — lakes, rivers and the sea (phase 5)
// ============================================================
//
// A `water` object is a flat sheet of water at an absolute `level` (metres),
// a rectangle (`width` × `depth`, turned by rotY) or an ellipse (`round`).
// Where the terrain is below the level, there is water.
//
//   a source      touch it and Water draws a stream from the nearest point of
//                 its surface (like a basin, but it never runs dry)
//   wading        shallow water slows the hero
//   swimming      past WADE.deep the hero floats, head and shoulders out, and
//                 swims slowly anywhere (PlayerController). Out at a shelving
//                 bank by swimming until the feet find the bottom, or at a
//                 wall, dock or steep bank by climbing (a longer reach from
//                 the water). In deep water Fire won't come, stone won't rise
//                 from the bed, and the other elements are weaker (SWIM.weak)
//   ice           a stream frozen where it lands on open water leaves an ice
//                 floe you can stand on (elements/Ice.js): an ice bridge, a
//                 floe at a time
// ============================================================

import { THREE } from '../engine/lib.js';
import { Ground } from './Ground.js';
import { wind, sky } from '../engine/Kit.js';

export const WADE = { slow: 0.6, deep: 1.25 };
export const SWIM = {
    float: 1.2,        // the feet hang this far under the surface (just above WADE.deep: wading turns into swimming smoothly)
    speed: 2.2,        // m/s, whatever the stick says
    reach: 0.6,        // added to the climbing reach: a kick and a pull gets onto a bank or a dock
    weak: 0.6,         // throws, streams and wind, while swimming
};
export const LAVA_FLOW = { burn: 35 };

export class WaterBodies {
    constructor() {
        this.bodies = [];
    }

    /** A body from a scene item: { id, x, z, rotY, width, depth, round, level }. */
    add(it, mesh) {
        const b = { id: it.id, x: it.x, z: it.z, rot: it.rotY || 0, w: it.width / 2, d: it.depth / 2, round: !!it.round, level: it.level, mesh, lava: it.kind === 'lava' };
        this.bodies.push(b);
        return b;
    }

    // Local coordinates of (x, z) in body b.
    _local(b, x, z) {
        const dx = x - b.x, dz = z - b.z, c = Math.cos(-b.rot), s = Math.sin(-b.rot);
        return [dx * c + dz * s, -dx * s + dz * c];
    }
    _in(b, x, z) {
        const [u, v] = this._local(b, x, z);
        return b.round ? (u / b.w) ** 2 + (v / b.d) ** 2 <= 1 : Math.abs(u) <= b.w && Math.abs(v) <= b.d;
    }

    /** The body with water over (x, z), or null. */
    at(x, z) {
        for (const b of this.bodies) if (!b.lava && this._in(b, x, z) && b.level > Ground.height(x, z)) return b;
        return null;
    }

    /** A lava flow over (x, z) (Emberwall's channels), or null. */
    lavaAt(x, z) {
        for (const b of this.bodies) if (b.lava && this._in(b, x, z) && b.level > Ground.height(x, z) - 0.05) return b;
        return null;
    }

    /** Lava burns what it touches: the hero, creatures, and anything that burns (once a second or so). */
    burn(dt, { vitals, creatures, fire }) {
        if (!this.bodies.some(b => b.lava)) return;
        const p = vitals.player.body.position, L = this.lavaAt(p.x, p.z);
        if (L && p.y - 0.45 < L.level + 0.3 && !this.safe?.(p)) vitals.hurt(LAVA_FLOW.burn * dt, 'lava');
        for (const c of creatures?.all || []) { const q = c.pos, l = this.lavaAt(q.x, q.z); if (l && q.y < l.level + 1) c.react('fire', LAVA_FLOW.burn * dt, 'environment'); }
        if ((this._lt = (this._lt || 0) - dt) > 0) return;
        this._lt = 1;
        for (const f of fire.flammables.values()) { if (f.burning || f.burned) continue; const q = f.thing.pos(), l = this.lavaAt(q.x, q.z); if (l && q.y < l.level + 1.5) fire.ignite(f.thing, 'environment'); }
    }

    /** How deep the water is at (x, z) (0 if none). */
    depth(x, z) { const b = this.at(x, z); return b ? b.level - Ground.height(x, z) : 0; }

    /** The point on b's surface nearest p (where a stream is drawn from). */
    nearest(b, p) {
        let [u, v] = this._local(b, p.x, p.z);
        if (b.round) { const k = Math.hypot(u / b.w, v / b.d); if (k > 1) { u /= k; v /= k; } }
        else { u = Math.max(-b.w, Math.min(b.w, u)); v = Math.max(-b.d, Math.min(b.d, v)); }
        // A little way in from the edge, so the stream comes up out of the water.
        u *= 0.97; v *= 0.97;
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        return new THREE.Vector3(b.x + u * c + v * s, b.level, b.z - u * s + v * c);
    }

    /** Per frame: is the hero wading (and how deep), or swimming (and in what)? PlayerController acts on it. */
    update(player) {
        const b = player.body, w = this.at(b.position.x, b.position.z);
        // Standing on something above the water (an ice floe, a bridge): not in it.
        const d = w && b.position.y - 0.45 < w.level - 0.15 ? w.level - Ground.height(b.position.x, b.position.z) : 0;
        player.wading = d > 0.35 ? d : 0;
        player.swimming = d > WADE.deep && !player.mobility?.afloat ? w : null;
        player.water = d > 0.35 ? w : null;
        // Rings off whoever wades or swims, one a stride.
        if (d > 0.05) { this._step = (this._step || 0) + Math.hypot(b.velocity.x, b.velocity.z) + 0.5; if (this._step > 90) { this._step = 0; ripple(b.position.x, b.position.z, 0.7); } }
    }
}

// ---- how it looks --------------------------------------------------------------------------------------------------

const RINGS = 8;
const ripples = { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) };     // x, z, born, strength
let _ri = 0;
/** A ring spreading over the water from (x, z). Harmless on dry ground (nothing there draws it). */
export function ripple(x, z, k = 1) { ripples.value[_ri = (_ri + 1) % RINGS].set(x, z, wind.time.value, k); }

const NOISE = /* glsl */`
    float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float vn(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const VERT = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    varying vec3 vW; varying vec2 vUv;
    void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }`;

/** Water: clear and cyan over the shallows, indigo where it's deep, the sky at a glancing angle, foam along the shore. */
export function waterMaterial(colour = 0x2f7fa8) {
    return new THREE.ShaderMaterial({
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: wind.time, uRip: ripples, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir,
            uDepth: { value: _flatDepth() }, uTint: { value: new THREE.Color().setHex(colour, THREE.SRGBColorSpace).convertLinearToSRGB() } },
        vertexShader: VERT,
        fragmentShader: /* glsl */`
            #include <common>
            #include <fog_pars_fragment>
            uniform float uTime; uniform vec4 uRip[${RINGS}]; uniform vec3 uHigh, uLow, uSun, uDir, uTint; uniform sampler2D uDepth;
            varying vec3 vW; varying vec2 vUv;
            ${NOISE}
            float wave(vec2 p) { return vn(p * 0.55 + uTime * vec2(0.22, 0.13)) * 0.6 + vn(p * 1.7 - uTime * vec2(0.31, 0.24)) * 0.3; }
            void main() {
                vec2 p = vW.xz;
                float dist = length(cameraPosition - vW), calm = 1.0 / (1.0 + dist * 0.03);
                float e = 0.12, h0 = wave(p);
                vec2 g = vec2(wave(p + vec2(e, 0.0)) - h0, wave(p + vec2(0.0, e)) - h0) / e * 0.34 * calm;
                float ring = 0.0;
                for (int i = 0; i < ${RINGS}; i++) {
                    float t = uTime - uRip[i].z;
                    if (t < 0.0 || t > 2.4) continue;
                    vec2 q = p - uRip[i].xy; float d = length(q) + 1e-4, w = d - t * 2.1, k = uRip[i].w * exp(-t * 1.5) * exp(-w * w * 9.0);
                    g += q / d * cos(w * 13.0) * k * 0.8; ring += k * smoothstep(0.35, 1.0, sin(w * 13.0 + 1.2));
                }
                vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - vW);
                float depth = texture2D(uDepth, vUv).r * 6.0;
                float lum = clamp(dot(uLow + uHigh, vec3(0.24)), 0.12, 1.0) + 0.1;
                // Light dies on the way down: cyan first, then indigo.
                vec3 shallow = mix(vec3(0.30, 0.74, 0.78), uTint, 0.35), deep = mix(vec3(0.07, 0.13, 0.34), uTint, 0.3);
                vec3 col = mix(shallow, deep, 1.0 - exp(-depth * 0.75)) * lum;
                float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
                vec3 r = reflect(-v, n);
                vec3 skyc = mix(uLow, uHigh, smoothstep(0.0, 0.6, abs(r.y)));
                col = mix(col, skyc, clamp(fres, 0.0, 0.85));
                float spec = pow(max(dot(r, normalize(uDir)), 0.0), 140.0);
                col += uSun * (spec * 0.9 + 0.05 * smoothstep(0.62, 0.8, h0) * calm);
                // Caustic light over the shallows.
                float ca = 1.0 - abs(vn(p * 2.3 + uTime * 0.5) - vn(p * 2.1 - uTime * 0.43 + 5.0));
                col += vec3(0.5, 0.85, 0.8) * pow(ca, 12.0) * 0.16 * exp(-depth * 1.4) * lum;
                // Foam: two octaves of it, breaking up, running in and out with the swell.
                float swell = 0.16 + 0.07 * sin(uTime * 0.9 + p.x * 0.35 + p.y * 0.28);
                float fo = vn(p * 3.1 + uTime * vec2(0.18, -0.14)) * 0.65 + vn(p * 8.3 - uTime * vec2(0.3, 0.2)) * 0.35;
                float shore = smoothstep(swell + 0.22, 0.0, depth), foam = smoothstep(0.62, 0.8, fo * 0.72 + shore * 0.56) * step(0.001, depth + 0.02);
                float line = smoothstep(0.05, 0.0, abs(depth - swell * 1.9 - (fo - 0.5) * 0.12)) * 0.4;
                foam = clamp(foam * smoothstep(0.0, 0.25, shore) + line + ring * 0.7, 0.0, 1.0);
                col = mix(col, vec3(0.95, 0.99, 1.0) * min(1.0, lum + 0.25), foam * 0.85);
                float a = mix(0.42, 0.93, 1.0 - exp(-depth * 1.5));
                gl_FragColor = vec4(col, max(max(a, fres * 0.9), foam * 0.9));
                #include <fog_fragment>
            }`,
        transparent: true, depthWrite: false, fog: true,
    });
}

/** Lava: a black skin over a white-hot run, splitting along its cracks. `heat` (0..1) cools it to crust. */
export function lavaMaterial(heat = 1) {
    return new THREE.ShaderMaterial({
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: wind.time, uHeat: { value: heat } },
        vertexShader: VERT,
        fragmentShader: /* glsl */`
            #include <common>
            #include <fog_pars_fragment>
            uniform float uTime, uHeat; varying vec3 vW; varying vec2 vUv;
            ${NOISE}
            void main() {
                vec2 p = vW.xz * 1.1; float t = uTime * 0.12;
                p += 0.45 * vec2(vn(p * 0.9 + t), vn(p * 0.9 - t + 7.0));
                float a = vn(p * 1.6 + t * 1.6), b = vn(p * 3.7 - t * 2.0), crack = 1.0 - abs(a * 0.65 + b * 0.35 - 0.5) * 2.0;
                float hot = smoothstep(0.62, 1.0, crack) * uHeat + smoothstep(0.55, 0.9, vn(p * 0.7 + t)) * 0.5 * uHeat;
                vec3 col = mix(vec3(0.10, 0.055, 0.045), vec3(0.78, 0.13, 0.02), smoothstep(0.05, 0.4, hot + 0.22 * uHeat));
                col = mix(col, vec3(1.0, 0.45, 0.10), smoothstep(0.3, 0.7, hot));
                col = mix(col, vec3(1.0, 0.92, 0.62), smoothstep(0.75, 1.1, hot));
                gl_FragColor = vec4(col * (0.94 + 0.06 * sin(uTime * 3.0 + p.x)), 1.0);
                #include <fog_fragment>
            }`,
        fog: true, side: THREE.DoubleSide,
    });
}

let _flat = null;
function _flatDepth() {
    if (_flat) return _flat;
    _flat = new THREE.DataTexture(new Uint8Array([90, 0, 0, 255]), 1, 1);
    _flat.needsUpdate = true;
    return _flat;
}

/** How deep it is all over the sheet, 0..6 m, read from the ground once: the foam and the colour follow the real shore. */
function _depthMap(it) {
    const W = Math.max(8, Math.min(128, Math.round(it.width / 0.8))), D = Math.max(8, Math.min(128, Math.round(it.depth / 0.8)));
    const px = new Uint8Array(W * D * 4), c = Math.cos(it.rotY || 0), s = Math.sin(it.rotY || 0);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
        const u = ((i + 0.5) / W - 0.5) * it.width, v = (0.5 - (j + 0.5) / D) * it.depth;
        const d = it.level - Ground.height(it.x + u * c + v * s, it.z - u * s + v * c);
        px[(j * W + i) * 4] = Math.max(0, Math.min(255, d / 6 * 255));
    }
    const t = new THREE.DataTexture(px, W, D);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
}

/** The sheet itself: a flat plane or an ellipse, `it.width` × `it.depth`. */
export function waterSheet(it) {
    const geo = it.round ? new THREE.CircleGeometry(1, 48) : new THREE.PlaneGeometry(2, 2, 1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.scale(it.width / 2, 1, it.depth / 2);
    const lava = it.kind === 'lava';
    const m = new THREE.Mesh(geo, lava ? lavaMaterial() : waterMaterial(it.colour));
    m.renderOrder = lava ? 0 : 1;
    if (!lava) m.onBeforeRender = () => { m.material.uniforms.uDepth.value = _depthMap(it); m.onBeforeRender = () => {}; };      // the ground is up by the first frame
    return m;
}
