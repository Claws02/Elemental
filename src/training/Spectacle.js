// ============================================================
// SPECTACLE — what the Training Arena's moves look like
// ============================================================
//
//   spikes    stone, ice or crystal driven up out of the ground: three instanced meshes
//   air wall  the faint sheet a wall of wind is seen by
//
// The rest of a move's look is matter: Matter.js, Stories.js.
// ============================================================
import { THREE } from '../engine/lib.js';
import { NOISE, clock } from '../art/ElementFx.js';
import { Ground } from '../world/Ground.js';
import { LOOK } from '../data/training.js';
import { bodyMaterial } from '../engine/Kit.js';
import { cutStone } from './Matter.js';
import { gemMaterial, prism } from './Subtypes.js';

const ROCK = 80, ICE = 50, GEM = 50;
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const rnd = k => (Math.random() - 0.5) * 2 * k;

function _sheet() {
    const [body, hot] = LOOK.air;
    return new THREE.ShaderMaterial({
        uniforms: { uTime: clock, uBody: { value: new THREE.Color(body) }, uHot: { value: new THREE.Color(hot) } },
        vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`
            uniform float uTime; uniform vec3 uBody, uHot;
            varying vec2 vUv;
            ${NOISE}
            void main() {                                // a curtain: pouring upward, ragged at the top
                float n = fbm3(vec3(vUv.x * 9.0, vUv.y * 2.5 - uTime * 3.0, uTime * 0.5));
                float a = smoothstep(0.0, 0.35, n + 0.55 - vUv.y) * (0.45 + 0.5 * n), h = smoothstep(0.5, 0.75, n) * (1.0 - vUv.y * 0.6);
                gl_FragColor = vec4(mix(uBody, uHot, clamp(h, 0.0, 1.0)), clamp(a, 0.0, 0.92) * 0.55);
                #include <colorspace_fragment>
            }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
}

export class Spectacle {
    constructor(root) {
        this.root = root;
        this.plane = new THREE.PlaneGeometry(1, 1); this.sheet = _sheet();
        this.spikes = { earth: this._spikes(ROCK, bodyMaterial({ rim: 0.16, key: '-stone' })), ice: this._spikes(ICE, new THREE.MeshPhongMaterial({ color: 0x86c6e2, emissive: 0x1c6c98, emissiveIntensity: 0.5, transparent: true, opacity: 0.88, flatShading: true, shininess: 100 })), crystal: this._spikes(GEM, gemMaterial(), prism()) };
    }
    get materials() { return [this.sheet, this.spikes.earth.mesh.material, this.spikes.ice.mesh.material, this.spikes.crystal.mesh.material]; }

    /** A wall of wind; stays until it is taken off `root`. The caster scales and turns it. */
    airWall() {
        const m = new THREE.Mesh(this.plane, this.sheet);
        m.frustumCulled = false; m.renderOrder = 3;
        this.root.add(m);
        return m;
    }

    // ---- spikes ---------------------------------------------------------------------------------------------

    _spikes(n, mat, geo = null) {
        // A tooth of it: long faces that lean together, sheared off across the top, never the same twice round.
        const g = geo || cutStone([[1, 0.16, 0.1, 0.27], [0.3, 0.2, 1, 0.24], [-0.8, 0.14, 0.7, 0.28], [-0.9, 0.22, -0.5, 0.25], [0.1, 0.12, -1, 0.27], [0.8, 0.2, -0.7, 0.26], [0.75, 0.6, 0.2, 0.6], [-0.5, 0.55, 0.6, 0.63], [-0.2, 0.7, -0.7, 0.72], [0, 1, 0, 0.98], [0, -1, 0, 0.3]], 6, 5, 0.2).translate(0, 0.02, 0);
        const mesh = new THREE.InstancedMesh(g, mat, n);
        mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mat.transparent !== true; mesh.receiveShadow = mesh.castShadow;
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

    update(dt) { this._drawSpikes(dt); }
    clear() { for (const S of Object.values(this.spikes)) S.live.length = 0; }
    dispose() {
        this.plane.dispose(); this.sheet.dispose();
        for (const S of Object.values(this.spikes)) { S.mesh.geometry.dispose(); S.mesh.material.dispose(); S.mesh.dispose(); }
    }
}
const _q2 = new THREE.Quaternion();
