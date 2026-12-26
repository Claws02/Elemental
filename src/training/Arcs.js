// ============================================================
// ARCS — lightning, as seen: a crooked line that is never the same twice (D-050)
// ============================================================
//
// line(a, b) for as long as you say; each frame it is a ribbon turned to the camera, broken in the middle, and
// in the middle of each half, and so on; every `STEP` s it breaks another way. One mesh, one draw call, whatever
// there is of it. The shader writes light and cover, like fire's (Matter.js), so it is seen by day.
// ============================================================
import { THREE } from '../engine/lib.js';
import { get as view } from '../engine/Renderer.js';

const MOST = 40, SEG = 16, STEP = 0.045, V = (SEG + 1) * 2;
const _d = new THREE.Vector3(), _e = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();
// Always the same for the same number: a line holds its shape between two breaks.
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class Arcs {
    constructor(root) {
        this.live = []; this.now = []; this.t = 0; this.n = 0;
        const g = this.geo = new THREE.BufferGeometry(), idx = [];
        this.P = new Float32Array(MOST * V * 3); this.U = new Float32Array(MOST * V * 2); this.C = new Float32Array(MOST * V * 3);
        g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aU', new THREE.BufferAttribute(this.U, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.C, 3).setUsage(THREE.DynamicDrawUsage));
        for (let i = 0; i < MOST; i++) for (let j = 0; j < SEG; j++) { const a = i * V + j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
        g.setIndex(idx); g.setDrawRange(0, 0);
        this.material = new THREE.ShaderMaterial({
            vertexShader: /* glsl */`attribute vec2 aU; attribute vec3 aC; varying vec2 vU; varying vec3 vC; void main() { vU = aU; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
            fragmentShader: /* glsl */`
                varying vec2 vU; varying vec3 vC;
                void main() {
                    float x = abs(vU.x), core = smoothstep(0.24, 0.1, x), glow = pow(max(0.0, 1.0 - x), 2.2);
                    vec3 col = mix(vec3(0.5, 0.36, 1.0), vec3(1.0, 0.93, 0.42), smoothstep(0.75, 0.2, x)); if (vC.r + vC.g + vC.b > 0.0) col = vC; col = mix(col, vec3(1.0, 1.0, 0.96), core);
                    float a = clamp(core + glow * 0.75, 0.0, 1.0) * vU.y; if (a < 0.01) discard;
                    gl_FragColor = vec4(col * a * 1.15, a * 0.85);
                }`,
            transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; root.add(this.mesh);
    }
    /** From a to b, for `secs`. `w`: m across · `rough`: how crooked · `forks`: side branches · `tint`: [r, g, b], for light that is not lightning's. */
    line(a, b, { secs = 0.22, w = 0.34, rough = 1, forks = 0, tint = null } = {}) {
        if (this.live.length > MOST - 6) this.live.shift();
        const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z), L = A.distanceTo(B);
        this.live.push({ a: A, b: B, secs, w, rough, tint, t: 0, seed: ++this.n * 31 });
        for (let i = 0; i < forks; i++) { const u = 0.25 + 0.55 * Math.random(), p = A.clone().lerp(B, u), k = L * (0.12 + Math.random() * 0.16); this.live.push({ a: p, b: p.clone().addScaledVector(_d.copy(B).sub(A).normalize(), k * 0.8).add(_e.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k * 1.7)), secs: secs * 0.7, w: w * 0.5, rough, t: 0, seed: ++this.n * 31 }); }
    }
    /** The same for this one frame: what is there as long as you go on asking for it. `key`: a number, so that it keeps its shape. */
    held(a, b, key, w = 0.2, rough = 1, k = 1, tint = null) { if (this.now.length < MOST) this.now.push({ a: a.clone(), b: b.clone(), w, rough, seed: key * 17, k, tint }); }

    draw(dt) {
        this.t += dt;
        for (const l of this.live) l.t += dt;
        this.live = this.live.filter(l => l.t < l.secs);
        const all = [...this.now, ...this.live].slice(0, MOST), cam = view().camera.position, beat = Math.floor(this.t / STEP);
        all.forEach((l, i) => {
            const L = _d.copy(l.b).sub(l.a).length() || 0.01, amp = Math.min(1.1, 0.05 + L * 0.075) * l.rough, C = l.tint, k = l.k ?? Math.min(1, (1 - l.t / l.secs) * 2.2) * (0.75 + 0.25 * hash(beat + l.seed));
            _d.divideScalar(L); _e.set(-_d.z, 0, _d.x); if (_e.lengthSq() < 0.01) _e.set(1, 0, 0); _e.normalize(); _s.crossVectors(_d, _e);
            const at = i * V, X = [], n0 = beat * 7.13 + l.seed;
            for (let j = 0; j <= SEG; j++) {
                const u = j / SEG, end = Math.min(1, u * 5, (1 - u) * 5); let x = 0, y = 0;
                for (const [f, q] of [[4, 1], [8, 0.55], [16, 0.32]]) { const s = u * f, m = Math.floor(s), r = s - m, h = o => (hash(n0 + f * 3 + m + o) - 0.5) * (1 - r) + (hash(n0 + f * 3 + m + 1 + o) - 0.5) * r; x += h(0) * q; y += h(400) * q; }
                X.push(l.a.x + _d.x * L * u + (_e.x * x + _s.x * y) * amp * 2 * end, l.a.y + _d.y * L * u + (_e.y * x + _s.y * y) * amp * 2 * end, l.a.z + _d.z * L * u + (_e.z * x + _s.z * y) * amp * 2 * end);
            }
            for (let j = 0; j <= SEG; j++) {
                const p = Math.max(0, j - 1) * 3, q = Math.min(SEG, j + 1) * 3, o = j * 3, r = (at + j * 2) * 3, U = (at + j * 2) * 2, tip = j === 0 || j === SEG, wide = l.w * 0.5 * (tip && !C ? 0.35 : 1), lit = tip && C && j ? 0 : k;
                _s.set(X[q] - X[p], X[q + 1] - X[p + 1], X[q + 2] - X[p + 2]).cross(_c.set(cam.x - X[o], cam.y - X[o + 1], cam.z - X[o + 2])).normalize().multiplyScalar(wide);
                // (basis for the wobble is taken again for the next line)
                this.P[r] = X[o] - _s.x; this.P[r + 1] = X[o + 1] - _s.y; this.P[r + 2] = X[o + 2] - _s.z; this.P[r + 3] = X[o] + _s.x; this.P[r + 4] = X[o + 1] + _s.y; this.P[r + 5] = X[o + 2] + _s.z;
                for (let c = 0; c < 6; c++) this.C[r + c] = C ? C[c % 3] : 0;
                this.U[U] = -1; this.U[U + 1] = lit; this.U[U + 2] = 1; this.U[U + 3] = lit;
            }
        });
        this.now.length = 0;
        this.geo.setDrawRange(0, all.length * SEG * 6); this.mesh.visible = all.length > 0;
        if (all.length) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aU.needsUpdate = this.geo.attributes.aC.needsUpdate = true; }
    }
    clear() { this.live.length = this.now.length = 0; this.geo.setDrawRange(0, 0); }
    dispose() { this.geo.dispose(); this.material.dispose(); }
}
