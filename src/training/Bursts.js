// ============================================================
// BURSTS — what has volume, and what leaves a line behind it (Matter.js draws with these) (D-044)
// ============================================================
//
//   puffs    a ball that swells, breaks up and is gone: fire that turns to soot, dust with the sun on it, spray,
//            steam. Solid, its edge eaten away by noise, not see-through: a phone draws a pixel of it once,
//            where a cloud of soft sprites draws it twenty times over
//   trails   a ribbon along the way something has gone: a shot, a hand, a whole body. It is what makes speed
//            and the shape of a swing something you see
//
// Two draw calls, whatever there is of them.
// ============================================================
import { THREE } from '../engine/lib.js';
import { sky, surfaceTile, wind } from '../engine/Kit.js';
import { quality } from '../engine/Renderer.js';
import { Ground } from '../world/Ground.js';

export const PUFF = { fire: 0, dust: 1, spray: 2, steam: 3 }, TRAIL = { fire: 0, earth: 1, water: 2, air: 3, ice: 2 };
// Billows: the folds of a cloud are where two swellings meet. fold(): 0 deep in one … 1 out on a swelling.
const BIL = `float bil(vec3 p) { vec3 q = sin(p); return abs(q.x * q.y + q.y * q.z + q.z * q.x); }
                float fold(vec3 s) { return clamp(bil(s) * 0.55 + bil(s * 2.3 + 1.7) * 0.32, 0.0, 1.0); }`;
const PUFFS = 90, TRAILS = 22, PTS = 16;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class Puffs {
    constructor(root) {
        this.live = [];
        const b = new THREE.IcosahedronGeometry(1, 6), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.attributes.position); g.instanceCount = 0;
        this.a = { aP: new Float32Array(PUFFS * 4), aK: new Float32Array(PUFFS * 4) };
        for (const k in this.a) g.setAttribute(k, new THREE.InstancedBufferAttribute(this.a[k], 4).setUsage(THREE.DynamicDrawUsage));
        this.material = new THREE.ShaderMaterial({
            uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir },
            vertexShader: /* glsl */`
                attribute vec4 aP, aK; varying vec3 vS, vN, vW; varying vec4 vK;
                ${BIL}
                void main() {
                    vec3 n = normalize(position); vS = n * clamp(1.05 + aP.w * 1.35, 1.5, 2.9) + aK.y * vec3(17.0, 31.0, 23.0) + vec3(0.0, -aK.x * 1.3, 0.0);
                    vec3 p = n * (0.5 + fold(vS) * 1.0 + (bil(vS * 3.1 + 5.0) - 0.6) * 0.16); vN = n; vK = aK; vW = aP.xyz + p * aP.w;
                    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun, uDir; varying vec3 vS, vN, vW; varying vec4 vK;
                ${BIL}
                void main() {
                    float k = vK.x, kind = vK.z, heat = vK.w, fine = bil(vS * 5.1 + 3.0), L = fold(vS) + (fine - 0.6) * 0.2, near = length(cameraPosition - vW);
                    float a = texture2D(uTile, vS.xy * 0.23 + vS.z * 0.17).b - 0.5, b = texture2D(uTile, vS.zy * 0.61 + vS.x * 0.3).b - 0.5;
                    float n = 0.3 + L * 0.75 + a * 0.75 + b * 0.5, gone = max((k - 0.12) * (kind < 0.5 ? 2.9 : kind < 1.5 ? 1.6 : 1.15), 2.3 - near * 0.42);       // eaten away from its folds; and never across the lens
                    if (n < gone) discard;
                    vec3 e = vec3(0.09, 0.0, 0.0), N = normalize(normalize(vN) - (vec3(fold(vS + e.xyy), fold(vS + e.yxy), fold(vS + e.yyx)) - fold(vS)) * 4.6 - (vec3(bil((vS + e.xyy) * 5.1 + 3.0), bil((vS + e.yxy) * 5.1 + 3.0), bil((vS + e.yyx) * 5.1 + 3.0)) - fine) * 0.55);
                    float edge = smoothstep(0.14, 0.0, n - gone), sun = clamp(dot(N, normalize(uDir)) * 0.62 + 0.38, 0.0, 1.0);
                    vec3 col;
                    if (kind < 0.5) {
                        // White at first, then hot in the folds; it is gone before it is all soot.
                        float h = heat * (1.2 - k * 1.1) + (0.5 - fold(vS)) * 1.25 + a * 1.25 + b * 0.9 + edge * 0.2 - 0.2;
                        col = mix(vec3(0.23, 0.15, 0.125) + 0.34 * sun * uSun * 0.6, vec3(0.74, 0.12, 0.015), smoothstep(-0.2, 0.1, h));
                        col = mix(col, vec3(1.0, 0.4, 0.04), smoothstep(0.08, 0.36, h)); col = mix(col, vec3(1.0, 0.74, 0.2), smoothstep(0.36, 0.7, h)); col = mix(col, vec3(1.0, 0.96, 0.78), smoothstep(0.74, 1.1, h));
                    } else {
                        vec3 body = kind < 1.5 ? vec3(0.52, 0.45, 0.37) : kind < 2.5 ? vec3(0.3, 0.62, 0.76) : vec3(0.82, 0.87, 0.92), amb = mix(uLow, uHigh, 0.5 + N.y * 0.35);
                        col = body * (0.5 * amb + 0.16 + uSun * sun * 0.68) * (0.5 + L * 1.05) * (1.0 + a * 0.35 + b * 0.5);
                        if (kind > 1.5 && kind < 2.5) { vec3 V = normalize(cameraPosition - vW); col = mix(vec3(0.34, 0.68, 0.78), vec3(0.93, 0.98, 1.0), clamp(0.25 + L * 0.8 + b * 0.5 + k * 0.4 + N.y * 0.2, 0.0, 1.0)) * (0.78 + 0.24 * sun) + uSun * pow(max(0.0, dot(reflect(-V, N), normalize(uDir))), 24.0) * 0.7; }
                        col += edge * uSun * 0.1;
                    }
                    gl_FragColor = vec4(col, 1.0);
                }`, toneMapped: false,
        });
        this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; root.add(this.mesh);
        this.t = 0;
    }
    /** One: from `p`, going `v`, to `r` m across its middle, over `secs`. `drag` 1/s, `rise` m/s². */
    add(kind, p, v, r, secs = 0.6, { heat = 1, drag = 4, rise = 0, wait = 0, from = 0.35 } = {}) {
        const most = PUFFS * Math.max(0.45, quality.fx ?? 1);
        if (this.live.length >= most) this.live.shift();
        this.live.push({ kind, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, r, secs, heat, drag, rise, from, t: -wait, s: Math.random() });
    }
    /** `n` of them out from `p`, `sp` m/s. `flat` 0..1: along the ground rather than up. */
    burst(kind, p, n, r, sp, secs, { flat = 0, dir = null, ...o } = {}) {
        for (let i = 0, a0 = Math.random() * 6.283; i < n; i++) {
            const a = a0 + (i + Math.random() * 0.6) / n * 6.283, u = 0.45 + Math.random() * 0.7, up = (1 - flat) * (0.25 + Math.random() * 0.9);
            _v.set(Math.cos(a) * sp * u + (dir ? dir.x * sp * 0.6 : 0), sp * up + (dir?.y || 0) * sp * 0.5, Math.sin(a) * sp * u + (dir ? dir.z * sp * 0.6 : 0));
            this.add(kind, _w.set(p.x + Math.cos(a) * r * 0.3, p.y + r * 0.15, p.z + Math.sin(a) * r * 0.3), _v, r * (0.55 + Math.random() * 0.6), secs * (0.7 + Math.random() * 0.6), o);
        }
    }
    draw(dt) {
        let n = 0; const A = this.a;
        for (const q of this.live) {
            q.t += dt; if (q.t < 0 || q.t >= q.secs) continue;
            const f = Math.exp(-q.drag * dt), k = q.t / q.secs, g = 1 - (1 - k) ** 3; q.vx *= f; q.vz *= f; q.vy = q.vy * f + q.rise * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
            const r = q.r * (q.from + (1 - q.from) * g) * (q.kind === PUFF.spray ? 0.62 * (1 - k ** 3) : 1), y = Math.max(q.y, Ground.height(q.x, q.z) + r * 0.3);
            A.aP.set([q.x, y, q.z, r], n * 4); A.aK.set([k, q.s, q.kind, q.heat], n * 4); n++;
        }
        this.live = this.live.filter(q => q.t < q.secs);
        this.mesh.visible = n > 0; this.mesh.geometry.instanceCount = n;
        if (n) for (const k in A) this.mesh.geometry.attributes[k].needsUpdate = true;
    }
    clear() { this.live = []; }
    dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

// ---- a wave that breaks -------------------------------------------------------------------------------------------
/** Its shape, a metre high, a metre to each side, going +z: up the back, over the lip, and down the hollow under it. */
export function tideShape() {
    const U = 44, V = 26, c = new THREE.CatmullRomCurve3([[-1.7, 0], [-1.05, 0.2], [-0.5, 0.62], [-0.08, 0.96], [0.34, 1.02], [0.72, 0.8], [0.8, 0.58], [0.55, 0.7], [0.2, 0.66], [0.02, 0.38], [0.2, 0.1], [0.62, 0]].map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), P = c.getSpacedPoints(V), pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const t = c.getTangentAt(j / V); pos.push(i / U * 2 - 1, P[j].y, P[j].z); nor.push(0, t.z, -t.y); uv.push(i / U * 2 - 1, j / V); }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export const tideMaterial = () => new THREE.ShaderMaterial({
    uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir },
    vertexShader: /* glsl */`
        uniform float uTime; varying vec3 vN, vW; varying vec2 vQ;
        void main() {
            float u = uv.x, s = modelMatrix[3].x + modelMatrix[3].z, w = sin(u * 5.0 + uTime * 2.1) * 0.5 + sin(u * 11.0 - uTime * 3.7) * 0.3 + sin(u * 23.0 + uTime * 6.0) * 0.12, end = 1.0 - pow(abs(u), 3.0);
            vec3 p = position; p.y *= end * (0.9 + 0.2 * w); p.z = p.z * (0.72 + 0.28 * end) + w * 0.13 - u * u * 0.75; p.y += 0.02;
            vec4 q = modelMatrix * vec4(p, 1.0); vW = q.xyz; vN = normalize(mat3(modelMatrix) * (normal + vec3(cos(u * 5.0 + uTime * 2.1) * 0.35 + cos(u * 11.0 - uTime * 3.7) * 0.4, 0.0, 0.0))); vQ = uv; gl_Position = projectionMatrix * viewMatrix * q;
        }`,
    fragmentShader: /* glsl */`
        uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun, uDir; varying vec3 vN, vW; varying vec2 vQ;
        void main() {
            vec3 V = normalize(cameraPosition - vW), n = normalize(vN), L = normalize(uDir); if (dot(n, V) < 0.0) n = -n;
            float v = vQ.y, run = v * 1.5 - uTime * 0.85;
            vec3 t = texture2D(uTile, vec2(vQ.x * 0.7, run * 0.8)).rgb - 0.5, t2 = texture2D(uTile, vec2(vQ.x * 1.9 + 0.4, run * 1.7)).rgb - 0.5;
            n = normalize(n + (t.rgb + t2.gbr * 0.8) * 0.8); vec3 r = reflect(-V, n), S = mix(uLow, uHigh, clamp(r.y * 1.2, 0.0, 1.0));
            float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 2.2), sun = pow(max(0.0, dot(r, L)), 40.0), thin = smoothstep(0.32, 0.55, v) * smoothstep(0.95, 0.6, v);
            vec3 col = mix(vec3(0.005, 0.15, 0.27), vec3(0.05, 0.5, 0.62), clamp(0.3 + n.y * 0.4 + t.b * 1.2, 0.0, 1.0)); col = mix(col, vec3(0.2, 0.86, 0.8), thin * (0.35 + 0.5 * pow(max(0.0, dot(-V, L)), 1.5)));     // light through the lip
            col = mix(col, S * 1.05, f * 0.55) + uSun * sun * 1.1;
            float lip = smoothstep(0.12, 0.0, abs(v - 0.46 - t.b * 0.24)), foot = smoothstep(0.13, 0.0, v + t.b * 0.2) + smoothstep(0.87, 1.0, v + t.b * 0.2), lace = smoothstep(0.17, 0.26, t2.b + t.b * 0.7) * (0.35 + smoothstep(0.1, 0.5, v));
            col = mix(col, vec3(0.95, 0.99, 1.0), clamp(lip * 0.95 + foot * 0.8 + lace * 0.55, 0.0, 1.0));
            float al = clamp(0.84 + f * 0.14 + lip, 0.0, 0.98) * smoothstep(1.0, 0.93, abs(vQ.x) + t2.b * 0.12); gl_FragColor = vec4(col * al, al);
        }`,
    transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

export class Trails {
    constructor(root) {
        this.live = new Map(); this.t = 0;
        const N = TRAILS * PTS * 2, g = new THREE.BufferGeometry(), idx = [];
        this.a = { position: new Float32Array(N * 3), aT: new Float32Array(N * 3), aQ: new Float32Array(N * 4) };
        for (const [k, w] of [['position', 3], ['aT', 3], ['aQ', 4]]) g.setAttribute(k, new THREE.BufferAttribute(this.a[k], w).setUsage(THREE.DynamicDrawUsage));
        for (let t = 0; t < TRAILS; t++) for (let i = 0; i < PTS - 1; i++) { const a = (t * PTS + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        g.setIndex(idx); g.setDrawRange(0, 0);
        this.material = new THREE.ShaderMaterial({
            uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun },
            // aQ: (which edge −1/1 × half its width, how far back 0..1, what it is, how much of it there is).
            vertexShader: /* glsl */`
                attribute vec3 aT; attribute vec4 aQ; varying vec4 vQ; varying vec3 vW;
                void main() {
                    vec3 V = normalize(cameraPosition - position), s = cross(V, aT); float l = length(s); s = l > 0.02 ? s / l : vec3(0.0, 1.0, 0.0);
                    vec3 p = position + s * aQ.x; vQ = vec4(sign(aQ.x), aQ.yzw); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun; varying vec4 vQ; varying vec3 vW;
                void main() {
                    float v = vQ.x, u = vQ.y, kind = vQ.z, d = 1.0 - abs(v), al; vec3 col;
                    vec2 W = vec2(vW.x + vW.z * 0.8, vW.y + vW.x * 0.3 - vW.z * 0.2);     // (torn where it hangs, not along the line: a long one is as rough as a short one)
                    float a = texture2D(uTile, W * 0.42 + vec2(u * 0.4 - uTime * 0.3, v * 0.1 + kind * 0.3)).b - 0.5, b = texture2D(uTile, W * 1.15 + vec2(-uTime * 0.7, v * 0.2 + 0.3)).b - 0.5;
                    if (kind < 0.5) {
                        float f = d * (1.25 - u * 0.55) + (a * 1.5 + b * 1.1) * (0.35 + u * 1.3) - u * 0.55, h = f * 1.25 - u * 0.4;
                        al = smoothstep(0.05, 0.3, f); col = mix(vec3(0.7, 0.12, 0.02), vec3(1.0, 0.45, 0.06), smoothstep(0.05, 0.35, h)); col = mix(col, vec3(1.0, 0.85, 0.4), smoothstep(0.4, 0.85, h));
                    } else if (kind < 1.5) {
                        float f = d + (a * 1.4 + b) * (0.5 + u) - u * 0.5; al = smoothstep(0.1, 0.8, f) * 0.62; col = vec3(0.56, 0.47, 0.37) * (0.55 * uLow + 0.35 + uSun * 0.3) * (1.0 + a);
                    } else if (kind < 2.5) {
                        float f = d + (a * 1.5 + b * 1.2) * (0.55 + u * 1.3) - u * 0.5, rim = smoothstep(0.42, 0.12, f), run = smoothstep(0.08, 0.2, b + a * 0.4);
                        al = smoothstep(0.02, 0.14, f) * (0.62 + 0.38 * max(rim, run)); col = mix(mix(vec3(0.07, 0.42, 0.58), uHigh, 0.25), vec3(0.93, 0.99, 1.0), clamp(rim * 0.8 + run * 0.5, 0.0, 1.0));
                    } else {
                        float line = smoothstep(0.16, 0.02, abs(abs(v + a * 0.5) - 0.55)) + smoothstep(0.1, 0.0, abs(v - b * 0.7)); al = (line * 0.75 + d * 0.16) * (0.7 + a * 1.6); col = mix(uLow, vec3(0.96, 1.0, 0.98), 0.75);
                    }
                    al = clamp(al, 0.0, 0.97) * vQ.w; gl_FragColor = vec4(col * al, al);
                }`,
            transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; root.add(this.mesh);
    }
    /** `key` is at `p` now, `w` m half its width; what it drew stays `secs`. Call it each frame. */
    add(key, p, w, kind, secs = 0.24, a = 1) {
        let L = this.live.get(key);
        if (!L) { if (this.live.size >= TRAILS) this.live.delete(this.live.keys().next().value); this.live.set(key, L = { pts: [], kind, secs, a }); }
        L.a = a; const q = L.pts[0];
        if (q && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.03) { q.t = this.t; return; }
        if (L.pts.length > 1 && this.t - L.pts[1].t < secs / (PTS - 3)) { Object.assign(L.pts[0], { x: p.x, y: p.y, z: p.z, w, t: this.t }); return; }
        L.pts.unshift({ x: p.x, y: p.y, z: p.z, w, t: this.t }); if (L.pts.length > PTS) L.pts.length = PTS;
    }
    draw(dt) {
        this.t += dt; let n = 0; const A = this.a;
        for (const [key, L] of this.live) {
            const P = L.pts; while (P.length && this.t - P[P.length - 1].t > L.secs) P.pop();
            if (P.length < 2) { if (!P.length) this.live.delete(key); continue; }
            for (let i = 0; i < PTS; i++) {
                const j = Math.min(i, P.length - 1), q = P[j], o = P[Math.max(0, j - 1)], e = P[Math.min(P.length - 1, j + 1)], u = Math.min(1, (this.t - q.t) / L.secs), c = (n * PTS + i) * 2;
                for (const s of [0, 1]) { const k = c + s; A.position.set([q.x, q.y, q.z], k * 3); A.aT.set([o.x - e.x, o.y - e.y, o.z - e.z], k * 3); A.aQ.set([(s ? 1 : -1) * Math.max(1e-3, q.w * (0.35 + 0.65 * Math.min(1, u * 5)) * (1 - u ** 1.4 * 0.8)), u, L.kind, L.a * (i >= P.length ? 0 : 1)], k * 4); }
            }
            n++;
        }
        this.mesh.visible = n > 0; this.mesh.geometry.setDrawRange(0, n * (PTS - 1) * 6);
        if (n) for (const k in A) this.mesh.geometry.attributes[k].needsUpdate = true;
    }
    clear() { this.live.clear(); }
    dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}
