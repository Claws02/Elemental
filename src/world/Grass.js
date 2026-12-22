// ============================================================
// GRASS — tufts round the hero, where the ground is grass
// ============================================================
//
// A square patch of tufts that travels with the hero: each tuft stands at a
// fixed spot in the world, and the spots left behind come round again in
// front (a torus), so nothing pops where you look and the count never grows.
// One instanced mesh, one draw call. Tufts shrink to nothing at the patch's
// edge, bend in the wind (engine/Kit.js `wind`), and part round the hero.
// Only on terrain; none on a courtyard's paving. The quality ladder thins them.
// ============================================================

import { THREE, CANNON } from '../engine/lib.js';
import { dress, seeded, wind } from '../engine/Kit.js';
import * as Renderer from '../engine/Renderer.js';
import { Ground } from './Ground.js';
import * as Physics from '../engine/Physics.js';

const GRASS = { side: { high: 72, mobile: 46 }, step: 0.5 };
const KINDS = {                                    // surface → tint (sRGB), height, share of spots that carry a tuft
    grass: { col: [0x7d9a4c, 0x9ab450, 0x5f8a42, 0xa8b85a], h: 0.32, fill: 0.92, flowers: [0xfff2d8, 0xffd24a, 0xd88aff, 0xff8a7a] },
    moss:  { col: [0x5a7a40, 0x668848], h: 0.26, fill: 0.7 },
    sand:  { col: [0xb8a868, 0xa89a5a], h: 0.34, fill: 0.08 },
    snow:  { col: [0xa8b0a0], h: 0.22, fill: 0.05 },
    ash:   { col: [0x5a4a40], h: 0.22, fill: 0.06 },
};

export class Grass {
    constructor(scene, terrain) {
        this.terrain = terrain;
        this.taken = _footprints();
        this.n = GRASS.side[Renderer.quality.tier] || GRASS.side.high;
        const N = this.n * this.n;
        this.mat = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 'blade', tile: false, key: '-grass', also: sh => {
            // Lit as the ground is, whichever side of a blade you see.
            sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
        } });
        this.mesh = new THREE.InstancedMesh(_tuft(), this.mat, N);
        this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
        this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'Grass';
        scene.add(this.mesh);
        this.at = new Int32Array(N * 2).fill(1 << 30);         // the world spot each tuft stands on now
        this.k = new Float32Array(N);                          // its full size, 0 where nothing grows
        this._o = new THREE.Object3D(); this._c = new THREE.Color();
    }

    update(p) {
        wind.hero.value.set(p.x, p.y, p.z);
        const S = GRASS.step, n = this.n, ci = Math.round(p.x / S), cj = Math.round(p.z / S), R = n * S / 2;
        if (ci === this.ci && cj === this.cj) return;
        this.ci = ci; this.cj = cj;
        const O = this._o, half = n >> 1, thin = Renderer.quality.fx ?? 1;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
            const s = a * n + b;
            // The spot of this row and column nearest the hero.
            const i = ci - half + ((a - ci + half) % n + n) % n, j = cj - half + ((b - cj + half) % n + n) % n;
            const r1 = seeded(i * 12.9 + j * 78.2), r2 = seeded(i * 39.3 + j * 11.1), x = (i + r1 - 0.5) * S, z = (j + r2 - 0.5) * S;
            if (this.at[s * 2] !== i || this.at[s * 2 + 1] !== j) {
                this.at[s * 2] = i; this.at[s * 2 + 1] = j;
                const kind = this.terrain.inside(x, z) ? KINDS[this.terrain.surface(x, z).key] : null, r3 = seeded(i * 5.7 + j * 3.3);
                const w = kind && Ground.water(x, z);
                this.k[s] = kind && r3 < kind.fill && !(w && w.level > Ground.height(x, z)) && !this.taken.has(_cell(x, z)) ? kind.h * (0.65 + r1 * 0.8) : 0;
                if (this.k[s]) {
                    const bloom = kind.flowers && r1 > 0.955 && Math.sin(x * 0.31) + Math.sin(z * 0.27) > -0.2;      // in drifts, not everywhere
                    this._c.setHex(bloom ? kind.flowers[Math.floor(r2 * 4)] : kind.col[Math.floor(r2 * kind.col.length)]).multiplyScalar(bloom ? 1.15 : 0.72).toArray(this.mesh.instanceColor.array, s * 3); }
            }
            const d = Math.hypot(x - p.x, z - p.z), edge = Math.min(1, Math.max(0, (R - d) / 5)) * (r2 < thin ? 1 : 0), k = this.k[s] * edge;
            if (k > 0.02) { O.position.set(x, Ground.height(x, z) - 0.02, z); O.rotation.set(0, r1 * 6.28, 0); O.scale.set(k * 1.5, k, k * 1.5); } else { O.position.set(x, -80, z); O.scale.setScalar(0.0001); }
            O.updateMatrix();
            this.mesh.setMatrixAt(s, O.matrix);
        }
        this.mesh.instanceMatrix.needsUpdate = true;
        this.mesh.instanceColor.needsUpdate = true;
    }

    dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

// Where something fixed stands (a floor, a wall, a road's kerb): nothing grows there.
const _cell = (x, z) => (Math.round(x / 0.6) + 4096) * 8192 + Math.round(z / 0.6) + 4096;
function _footprints() {
    const out = new Set();
    for (const e of Physics.all()) {
        const b = e.body;
        if (b.type === CANNON.Body.DYNAMIC || e.data?.ground || e.id === 'Edge' || !b.shapes.length || b.shapes[0] instanceof CANNON.Plane) continue;
        b.updateAABB();
        const { lowerBound: l, upperBound: u } = b.aabb;
        if (u.x - l.x > 60 || l.y > Ground.height((l.x + u.x) / 2, (l.z + u.z) / 2) + 1) continue;
        for (let x = l.x; x <= u.x + 0.3; x += 0.6) for (let z = l.z; z <= u.z + 0.3; z += 0.6) out.add(_cell(x, z));
    }
    return out;
}

// Five blades leaning out of one root: dark at the foot, light at the tip.
function _tuft() {
    const pos = [], col = [], nor = [];
    for (let i = 0; i < 5; i++) {
        const a = i / 5 * 6.283 + i, r = 0.1 + 0.12 * seeded(i), lean = 0.22 + 0.25 * seeded(i + 4), h = 0.7 + 0.3 * seeded(i + 9), w = 0.05;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
        pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, tx, h, tz);
        col.push(0.52, 0.52, 0.5, 0.52, 0.52, 0.5, 1.12, 1.12, 1.0);
        for (let q = 0; q < 3; q++) nor.push(0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
}
