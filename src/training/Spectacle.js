// ============================================================
// SPECTACLE — what the Training Arena's moves look like
// ============================================================
//
//   ribbons   a streak of light behind anything fast, a whip's curl, a blast's
//             spiral: up to 30 at once, all one mesh, always facing the camera
//   shells    moving energy on a shape: a shield, a wall, a column, a shockwave,
//             a swirl on the ground. One shader, one shared material per use
//   spikes    stone or ice driven up out of the ground: two instanced meshes
//
// Particles come from the pools the game has (Moves.puff); nothing here asks
// for more. Everything is built and compiled when the arena opens.
// ============================================================
import { THREE } from '../engine/lib.js';
import { NOISE, clock } from '../art/ElementFx.js';
import { Ground } from '../world/Ground.js';
import { LOOK } from '../data/training.js';

const RIB = 30, PTS = 16, ROCK = 80, ICE = 50;
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const rnd = k => (Math.random() - 0.5) * 2 * k;
const MODE = { ball: 0, wall: 1, tube: 1, disc: 2 };

function _shell(el, mode, alpha = 1) {
    const [body, hot] = LOOK[el];
    return new THREE.ShaderMaterial({
        uniforms: { uTime: clock, uBody: { value: new THREE.Color(body) }, uHot: { value: new THREE.Color(hot) }, uAlpha: { value: alpha }, uMode: { value: mode } },
        vertexShader: /* glsl */`
            varying vec2 vUv; varying vec3 vN, vW;
            void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */`
            uniform float uTime, uAlpha, uMode; uniform vec3 uBody, uHot;
            varying vec2 vUv; varying vec3 vN, vW;
            ${NOISE}
            void main() {
                float a, h;
                if (uMode < 0.5) {                       // a shell: bright at its edge, energy crawling over it
                    float f = 1.0 - abs(dot(normalize(cameraPosition - vW), normalize(vN)));
                    float n = fbm3(vec3(vUv.x * 12.0, vUv.y * 7.0 - uTime * 1.6, uTime * 0.7));
                    h = smoothstep(0.52, 0.72, n) * 0.7 + pow(f, 3.0) * 0.8;
                    a = 0.1 + pow(f, 2.0) * 0.75 + h * 0.3;
                } else if (uMode < 1.5) {                // a curtain: pouring upward, ragged at the top
                    float n = fbm3(vec3(vUv.x * 9.0, vUv.y * 2.5 - uTime * 3.0, uTime * 0.5));
                    a = smoothstep(0.0, 0.35, n + 0.55 - vUv.y) * (0.45 + 0.5 * n);
                    h = smoothstep(0.5, 0.75, n) * (1.0 - vUv.y * 0.6);
                } else {                                 // on the ground: arms turning inward
                    vec2 c = vUv * 2.0 - 1.0; float r = length(c), t = atan(c.y, c.x);
                    float arm = 0.5 + 0.5 * sin(t * 3.0 + r * 9.0 + uTime * 5.0), n = fbm3(vec3(c * 3.0, uTime * 0.8));
                    h = smoothstep(0.75, 1.0, arm * (0.6 + n * 0.8)) + smoothstep(0.86, 0.95, r) * 0.6;
                    a = (0.28 + 0.4 * arm * n + h * 0.35) * smoothstep(1.0, 0.95, r);
                }
                gl_FragColor = vec4(mix(uBody, uHot, clamp(h, 0.0, 1.0)), clamp(a, 0.0, 0.92) * uAlpha);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
}

export class Spectacle {
    constructor(root) {
        this.root = root;
        this.geo = {
            ball: new THREE.SphereGeometry(1, 20, 12), disc: new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
            wall: new THREE.PlaneGeometry(1, 1), tube: new THREE.CylinderGeometry(0.75, 1, 1, 18, 1, true).translate(0, 0.5, 0),
        };
        this.mats = {};                                          // the ones that stay: shared, one per shape and element
        for (const el of ['fire', 'water', 'earth', 'air']) for (const k of ['ball', 'wall', 'disc']) this.mats[`${k}.${el}`] = _shell(el, MODE[k], el === 'air' && k === 'wall' ? 0.55 : 1);
        this.bursts = Array.from({ length: 10 }, () => {         // the ones that flash and go: each fades by itself
            const mesh = new THREE.Mesh(this.geo.ball, _shell('fire', 0));
            mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3;
            root.add(mesh);
            return { mesh, t: 1, secs: 0 };
        });
        this._ribbons();
        this.spikes = { earth: this._spikes(ROCK, new THREE.MeshLambertMaterial({ color: 0x85745f, flatShading: true })), ice: this._spikes(ICE, new THREE.MeshPhongMaterial({ color: 0xd4f3ff, emissive: 0x2f86b4, emissiveIntensity: 0.55, transparent: true, opacity: 0.88, flatShading: true, shininess: 100 })) };
    }
    get materials() { return [...Object.values(this.mats), this.ribMat, this.spikes.earth.mesh.material, this.spikes.ice.mesh.material, this.bursts[0].mesh.material]; }

    // ---- shells -----------------------------------------------------------------------------------------

    /** A shape that stays until it is taken off `root`: the caster scales and moves it. */
    shape(kind, el) {
        const m = new THREE.Mesh(this.geo[kind], this.mats[`${kind}.${el}`]);
        m.frustumCulled = false; m.renderOrder = kind === 'disc' ? 1 : 3;
        this.root.add(m);
        return m;
    }
    _burst(kind, el, p, secs, size) {
        const b = this.bursts.reduce((a, q) => q.secs - q.t < a.secs - a.t ? q : a), u = b.mesh.material.uniforms;
        b.mesh.geometry = this.geo[kind]; b.mesh.visible = true; b.mesh.position.copy(p);
        u.uMode.value = MODE[kind]; u.uBody.value.set(LOOK[el][0]); u.uHot.value.set(LOOK[el][1]);
        Object.assign(b, { t: 0, secs, size });
    }
    /** A shockwave out to `r`. */
    dome(el, p, r, secs = 0.45) { this._burst('ball', el, p, secs, k => { const s = r * (1 - (1 - k) ** 3); return [s, s * 0.6, s]; }); }
    /** A column shooting up `h` high. */
    column(el, p, r, h, secs = 0.7) { this._burst('tube', el, p, secs, k => { const s = r * (0.7 + 0.5 * k); return [s, h * Math.min(1, k * 5), s]; }); }

    // ---- ribbons ------------------------------------------------------------------------------------------

    _ribbons() {
        const n = RIB * PTS * 2, g = new THREE.BufferGeometry(), idx = [];
        this.a = { position: new Float32Array(n * 3), aDir: new Float32Array(n * 3), aSide: new Float32Array(n * 2), aCol: new Float32Array(n * 4) };
        for (const [k, size] of [['position', 3], ['aDir', 3], ['aSide', 2], ['aCol', 4]]) g.setAttribute(k, new THREE.BufferAttribute(this.a[k], size).setUsage(THREE.DynamicDrawUsage));
        for (let r = 0; r < RIB; r++) for (let i = 0; i < PTS - 1; i++) { const o = (r * PTS + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        g.setIndex(idx);
        this.ribMat = new THREE.ShaderMaterial({
            vertexShader: /* glsl */`
                attribute vec3 aDir; attribute vec2 aSide; attribute vec4 aCol; varying vec4 vCol; varying float vS;
                void main() {
                    vCol = aCol; vS = sign(aSide.x);
                    vec3 side = cross(aDir, cameraPosition - position);
                    vec3 p = position + side / max(length(side), 1e-4) * aSide.x * aSide.y;
                    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
                }`,
            fragmentShader: /* glsl */`
                varying vec4 vCol; varying float vS;
                void main() {
                    float e = 1.0 - abs(vS);
                    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), smoothstep(0.55, 1.0, e) * 0.85), vCol.a * smoothstep(0.0, 0.45, e));
                    #include <colorspace_fragment>
                }`,
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
        });
        this.rib = new THREE.Mesh(g, this.ribMat);
        this.rib.frustumCulled = false; this.rib.renderOrder = 4; this.rib.visible = false;
        this.root.add(this.rib);
        this.live = []; this.byKey = new Map();
        this.tint = Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, new THREE.Color(v[0])]));
    }
    _add(r) { if (this.live.length >= RIB) { const o = this.live.shift(); if (o.key) this.byKey.delete(o.key); } this.live.push(r); return r; }
    /** Behind something moving: call each frame with where it is; left alone, it fades. */
    trail(key, p, w, el, life = 0.3) {
        const r = this.byKey.get(key) || this._add({ key, pts: [], w, el, life });
        this.byKey.set(key, r);
        const l = r.pts[r.pts.length - 1];
        if (!l || l.p.distanceToSquared(p) > 0.05) { r.pts.push({ p: p.clone(), t: 0 }); if (r.pts.length > PTS) r.pts.shift(); }
    }
    /** A line that is somewhere new each frame: `at(u, k, out)`, u along it 0..1, k its life 0..1. */
    line(el, w, secs, at) { this._add({ at, w, el, t: 0, life: secs, pts: Array.from({ length: PTS }, () => ({ p: new THREE.Vector3(), t: 0 })) }); }
    /** A whip from a to b: thrown out in a curl, cracked straight, let fall. */
    whip(el, a, b, w = 0.2) {
        const d = b.clone().sub(a), side = new THREE.Vector3().crossVectors(d, UP).normalize(), s = Math.random() < 0.5 ? 1 : -1, A = a.clone();
        for (const [k2, ww, lag] of [[1, w, 0], [0.7, w * 0.45, 0.6]]) this.line(el, ww, 0.42, (u, k, out) => {
            const out01 = Math.min(1, k * 3.6), v = u * out01, curl = (1 - Math.min(1, k * 2.4)) * 2.2 + 0.25;
            out.copy(A).addScaledVector(d, v).addScaledVector(side, s * k2 * Math.sin(u * 5 - k * 14 + lag) * curl * u).addScaledVector(UP, Math.sin(u * Math.PI) * curl * 0.8 - k * k * u * 0.6);
        });
    }
    /** Strands spiralling out along a cone. */
    spiral(el, o, d, len, tan, n = 5) {
        const O = o.clone(), D = d.clone(), X = new THREE.Vector3().crossVectors(D, UP).normalize(), Yy = new THREE.Vector3().crossVectors(X, D);
        for (let i = 0; i < n; i++) { const a0 = i / n * 6.283; this.line(el, 0.16, 0.45, (u, k, out) => {
            const s = Math.min(1, k * 2.2 + 0.1) * (0.35 + 0.65 * u) * (0.4 + k * 0.6) * len, r = 0.15 + s * tan * 0.85, a = a0 + s * 0.8 + k * 5;
            out.copy(O).addScaledVector(D, s).addScaledVector(X, Math.cos(a) * r).addScaledVector(Yy, Math.sin(a) * r);
        }); }
    }
    /** Rings of it winding up round (x, z). */
    coil(el, p, r, h, secs = 0.7, n = 3) {
        const P = { x: p.x, y: p.y, z: p.z };
        for (let i = 0; i < n; i++) { const a0 = i / n * 6.283; this.line(el, 0.17, secs, (u, k, out) => { const v = Math.max(0, k * 1.5 - 0.5 * (1 - u)), a = a0 + v * 9 + u * 1.5; out.set(P.x + Math.cos(a) * r * (1 - v * 0.3), P.y + 0.2 + Math.min(1, v) * h, P.z + Math.sin(a) * r * (1 - v * 0.3)); }); }
    }
    _drawRibbons(dt) {
        const A = this.a;
        for (const r of this.live.slice()) {
            if (r.at) { r.t += dt; if (r.t >= r.life) this.live.splice(this.live.indexOf(r), 1); else r.pts.forEach((q, i) => r.at(i / (PTS - 1), r.t / r.life, q.p)); continue; }
            for (const q of r.pts) q.t += dt;
            while (r.pts.length && r.pts[0].t > r.life) r.pts.shift();
            if (!r.pts.length) { this.live.splice(this.live.indexOf(r), 1); this.byKey.delete(r.key); }
        }
        this.rib.visible = this.live.length > 0;
        if (!this.rib.visible) return;
        this.live.forEach((r, j) => {
            const c = this.tint[r.el], n = r.pts.length;
            for (let i = 0; i < PTS; i++) {
                const q = r.pts[Math.min(i, n - 1)], b = r.pts[Math.min(i + 1, n - 1)], a = r.pts[Math.max(0, Math.min(i, n - 1) - 1)];
                _d.copy(b.p).sub(a.p);
                const u = i / (PTS - 1), k = r.at ? Math.sin(Math.min(1, u * 1.05) * Math.PI) ** 0.5 * Math.min(1, (1 - r.t / r.life) * 2.5) : i < n ? 1 - q.t / r.life : 0;
                for (let s = 0; s < 2; s++) {
                    const o = (j * PTS + i) * 2 + s;
                    A.position[o * 3] = q.p.x; A.position[o * 3 + 1] = q.p.y; A.position[o * 3 + 2] = q.p.z;
                    A.aDir[o * 3] = _d.x; A.aDir[o * 3 + 1] = _d.y; A.aDir[o * 3 + 2] = _d.z;
                    A.aSide[o * 2] = s ? 1 : -1; A.aSide[o * 2 + 1] = r.w * (r.at ? 0.4 + 0.6 * k : k * Math.min(1, 0.25 + (n - 1 - i) * 0.35));
                    A.aCol[o * 4] = c.r; A.aCol[o * 4 + 1] = c.g; A.aCol[o * 4 + 2] = c.b; A.aCol[o * 4 + 3] = k * 0.9;
                }
            }
        });
        const g = this.rib.geometry;
        for (const k in A) g.attributes[k].needsUpdate = true;
        g.setDrawRange(0, this.live.length * (PTS - 1) * 6);
    }

    // ---- spikes ---------------------------------------------------------------------------------------------

    _spikes(n, mat) {
        const g = new THREE.ConeGeometry(0.42, 1, 5, 2).translate(0, 0.5, 0), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const h = p.getY(i); if (h > 0.4 && h < 0.6) p.setX(i, p.getX(i) + 0.07); }
        g.computeVertexNormals();
        const mesh = new THREE.InstancedMesh(g, mat, n);
        mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false;
        this.root.add(mesh);
        return { mesh, n, live: [] };
    }
    /** One spike `h` tall at (x, z), leaning along (dx, dz), after `wait` s. */
    spike(kind, x, z, h, { dx = 0, dz = 0, wait = 0, hold = 0.5 } = {}) {
        const S = this.spikes[kind];
        if (S.live.length >= S.n) S.live.shift();
        S.live.push({ x, y: Ground.height(x, z) - 0.1, z, h, dx, dz, t: -wait, hold, yaw: Math.random() * 6 });
    }
    /** A crown of them round (x, z), leaning out. */
    crown(kind, x, z, r, n, h, o = {}) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(0.15), c = Math.cos(a), s = Math.sin(a); this.spike(kind, x + c * r, z + s * r, h * (0.7 + Math.random() * 0.5), { dx: c * 0.45, dz: s * 0.45, ...o }); } }
    _drawSpikes(dt) {
        for (const S of Object.values(this.spikes)) {
            for (const s of S.live) s.t += dt;
            if (S.live.length) S.live = S.live.filter(s => s.t < s.hold + 0.45);
            S.mesh.count = 0;
            for (const s of S.live) {
                if (s.t <= 0) continue;
                const up = s.t < 0.09 ? s.t / 0.09 * 1.12 : s.t < s.hold ? 1 : Math.max(0.01, 1 - (s.t - s.hold) / 0.45);
                _d.set(s.dx, 1, s.dz).normalize();
                _q.setFromAxisAngle(UP, s.yaw).premultiply(_q2.setFromUnitVectors(UP, _d));
                S.mesh.setMatrixAt(S.mesh.count++, _m.compose(_p.set(s.x, s.y, s.z), _q, _s.set(s.h * 0.75, s.h * up, s.h * 0.75)));
            }
            S.mesh.instanceMatrix.needsUpdate = true;
        }
    }

    // ---- --------------------------------------------------------------------------------------------------------

    update(dt) {
        for (const b of this.bursts) {
            if (!b.mesh.visible) continue;
            b.t += dt;
            const k = b.t / b.secs;
            if (k >= 1) { b.mesh.visible = false; continue; }
            b.mesh.scale.set(...b.size(k).map(v => Math.max(0.01, v)));
            b.mesh.material.uniforms.uAlpha.value = Math.min(1, (1 - k) * 1.6);
        }
        this._drawRibbons(dt); this._drawSpikes(dt);
    }
    clear() { this.live.length = 0; this.byKey.clear(); for (const S of Object.values(this.spikes)) S.live.length = 0; for (const b of this.bursts) b.mesh.visible = false; }
    dispose() {
        for (const m of Object.values(this.mats)) m.dispose();
        for (const b of this.bursts) b.mesh.material.dispose();
        for (const S of Object.values(this.spikes)) { S.mesh.geometry.dispose(); S.mesh.material.dispose(); S.mesh.dispose(); }
        this.rib.geometry.dispose(); this.ribMat.dispose();
        for (const g of Object.values(this.geo)) g.dispose();
    }
}
const _q2 = new THREE.Quaternion();
