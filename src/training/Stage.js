// ============================================================
// STAGE — the Training Arena's own look: its light, its floor, the stones round it (D-044)
// ============================================================
//
//   light    late in the day, the sun low beyond the ring (MOODS.arena): whoever you fight stands against it,
//            shadows run toward you, and anything that burns or shines is the brightest thing there is
//   floor    laid in rings (Kit.js `inlay`), dark, with two bands of runes. A strong blow runs outward through
//            them in the colour of whatever struck: pulse()
//   stones   eight gates of standing stone round the edge, some broken, solid; a bowl of fire beside each
//   air      motes that hang in the light and go with every gust
//
// All of it is drawn: nothing here changes a rule, but for a stone somebody brings down (Topple.js). Three draw calls, and one more for the motes.
// ============================================================
import { CANNON, THREE } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import * as Renderer from '../engine/Renderer.js';
import * as Lights from '../engine/Lights.js';
import { bodyMaterial, inlay, wind } from '../engine/Kit.js';
import { quality } from '../engine/Renderer.js';
import { Ground } from '../world/Ground.js';
import { STAGE } from '../data/training.js';
import { GROUND } from '../data/battle.js';

const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const hash = i => { const s = Math.sin(i * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };

// A stone set up by hand long ago: a tall block, narrower to the top, its edges worn round, streaked by rain.
function _stone() {
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 14, 4).toNonIndexed().translate(0, 0.5, 0), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
        let x = p.getX(i) * 2, y = p.getY(i), z = p.getZ(i) * 2;
        const k = 1 / Math.pow(Math.pow(Math.abs(x), 7) + Math.pow(Math.abs(z), 7) || 1e-9, 1 / 7), m = Math.max(Math.abs(x), Math.abs(z)); if (m > 1e-6) { x *= k * m; z *= k * m; }
        const n = Math.sin(y * 9 + x * 2.1) * 0.05 + Math.sin(y * 21 + z * 3.7 + 1) * 0.03, w = (1.04 - y * 0.18 + n) / 2;
        p.setXYZ(i, x * w, y - (y > 0.99 ? (x * x + z * z) * 0.018 + 0.006 * Math.sin(x * 5) : 0), z * w);
    }
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i += 3) { const y = p.getY(i), l = 0.15 + y * 0.05 + hash(i) * 0.045 - Math.max(0, 0.12 - y) * 0.5; for (let j = 0; j < 3; j++) col.set([l * 1.02, l * 0.98, l * 0.94], (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}
function _bowl() {
    const pts = [[0.34, 0], [0.42, 0.06], [0.2, 0.16], [0.16, 0.95], [0.3, 1.05], [0.62, 1.22], [0.74, 1.42], [0.68, 1.44], [0.5, 1.28], [0, 1.24]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(pts, 14).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3);
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) { const l = p.getY(i) > 1 ? 0.045 : 0.13, r = Math.hypot(p.getX(i), p.getZ(i)); if (p.getY(i) < 1.3 && p.getY(i) > 1.2 && r < 0.45) col.set([0.5, 0.12, 0.02], i * 3); else col.set([l * 1.08, l, l * 0.9], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}

export class Stage {
    constructor(arena) {
        this.arena = arena; this.g = arena.g;
        const big = !!this.g.battle, G = big ? GROUND.gates : STAGE.gates, N = big ? G.n : 8, floor = big ? GROUND.floor : STAGE.floor, B = big ? GROUND.bowls : { n: 8, r: STAGE.bowls };
        this.root = new THREE.Group(); this.g.scene.add(this.root);
        this.entries = []; this.fires = []; this.t = 0; this.pulses = [];
        this.was = Renderer.setMood.current; Renderer.setMood('arena');
        inlay.uRing.value.set(0, 0, floor, 1); this.plate = this.g.elementFx.plates.mat.color.getHex(); this.g.elementFx.plates.mat.color.setHex(0x57504a);
        this.posts = [];                                       // every stone that stands: { x, y, z, h, n: which instance, m: how it stood, entry, lintel, blocks } (Topple.js)
        const stones = [], bowls = [], R = G.r, H = G.h;
        for (let i = 0; i < N; i++) {
            const a = (i + 0.5) / N * 6.283, c = Math.cos(a), s = Math.sin(a), broken = G.broken[i], pair = [];
            for (const u of [-1, 1]) {
                const x = c * R - s * u * G.gap, z = s * R + c * u * G.gap, y = Ground.height(x, z) - 0.4, n = hash(i * 2 + u), h = (broken === u ? 0.36 + n * 0.2 : 1) * H + 0.4;
                _q.setFromEuler(_e.set((n - 0.5) * 0.05, -a + (n - 0.5) * 0.14, (hash(i + u * 9) - 0.5) * 0.05));
                stones.push(_m.compose(_v.set(x, y, z), _q, _s.set(1.35, h, 2.15)).clone());
                const body = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(x, y + h / 2, z) });
                body.addShape(new CANNON.Box(new CANNON.Vec3(0.66, h / 2, 1.05))); body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), -a);
                this.entries.push(Physics.add({ body, tier: Physics.TIER.STATIC, id: `Gate_${i}_${u}` }));
                if (broken !== u) { pair.push({ x, y: y + 0.4, z, h: h - 0.4, n: stones.length - 1, m: stones.at(-1).clone(), entry: this.entries.at(-1), lintel: null, down: false }); this.posts.push(pair.at(-1)); }
                if (broken === u) stones.push(_m.compose(_v.set(x + c * 1.7, y + 0.95, z + s * 1.7), _q.setFromEuler(_e.set(0, -a + 0.5, 1.5)), _s.set(1.2, H * 0.5, 1.9)).clone());
            }
            // Across the top.
            if (!broken) { const y = Ground.height(c * R, s * R) + H - 0.55; stones.push(_m.compose(_v.set(c * R + s * (G.gap + 1.7), y + 0.62, s * R - c * (G.gap + 1.7)), _q.setFromEuler(_e.set(Math.PI / 2, 0, a, 'YXZ')), _s.set(1.5, (G.gap + 1.7) * 2, 1.25)).clone()); const top = { x: c * R, y, z: s * R, t: { x: -s, z: c }, n: stones.length - 1, m: stones.at(-1).clone(), down: false }; for (const p of pair) p.lintel = top; }
        }
        for (let i = 0; i < B.n; i++) {
            const b = i / B.n * 6.283 + 0.13, x = Math.cos(b) * B.r, z = Math.sin(b) * B.r, y = Ground.height(x, z);
            bowls.push(_m.compose(_v.set(x, y - 0.02, z), _q.identity(), _s.set(1.15, 1.15, 1.15)).clone()); this.fires.push({ x, y: y + 1.45, z, s: hash(i + 40) });
            const post = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(x, y + 0.75, z) }); post.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.75, 0.4))); this.entries.push(Physics.add({ body: post, tier: Physics.TIER.STATIC, id: `Bowl_${i}` }));
        }
        // In the battle's ring, some that stand alone inside: to fight round, and to bring down.
        for (let i = 0; big && i < GROUND.stones.n; i++) {
            const Q = GROUND.stones, a = (i + 0.2) / Q.n * 6.283, x = Math.cos(a) * Q.r, z = Math.sin(a) * Q.r, y = Ground.height(x, z) - 0.4, h = Q.h * (0.86 + 0.28 * hash(i * 5 + 2)) + 0.4, turn = -a + 0.6 * hash(i);
            _q.setFromEuler(_e.set(0.03, turn, (hash(i * 3) - 0.5) * 0.06)); stones.push(_m.compose(_v.set(x, y, z), _q, _s.set(1.35, h, 2.15)).clone());
            const body = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(x, y + h / 2, z) }); body.addShape(new CANNON.Box(new CANNON.Vec3(0.66, h / 2, 1.05))); body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), turn);
            this.entries.push(Physics.add({ body, tier: Physics.TIER.STATIC, id: `Stone_${i}` })); this.posts.push({ x, y: y + 0.4, z, h: h - 0.4, n: stones.length - 1, m: stones.at(-1).clone(), entry: this.entries.at(-1), lintel: null, down: false });
        }
        // Room for what a fallen one breaks into.
        for (const p of this.posts) { p.blocks = stones.length; for (let j = 0; j < 4; j++) stones.push(new THREE.Matrix4().makeScale(0, 0, 0)); }
        const mat = this.mat = bodyMaterial({ rim: 0.3, key: '-stone' });
        const inst = (geo, all) => { const m = new THREE.InstancedMesh(geo, mat, all.length); all.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); return m; };
        this.meshes = [inst(_stone(), stones), inst(_bowl(), bowls)];
        this._motes();
    }
    // Specks in the light: brightest looking toward the sun. They live in a box round the hero and wrap.
    _motes() {
        const n = STAGE.motes, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4);
        for (let i = 0; i < n * 4; i++) a[i] = Math.random();
        g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
        const u = this.mu = { uTime: wind.time, uHero: { value: new THREE.Vector3() }, uGo: { value: new THREE.Vector3() } };
        this.motes = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: /* glsl */`
            attribute vec4 aS; uniform float uTime; uniform vec3 uHero, uGo; varying vec2 vQ; varying float vA;
            void main() {
                vec3 B = vec3(26.0, 7.0, 26.0), p = aS.xyz * B + uGo + vec3(uTime * 0.35 + sin(uTime * 0.6 + aS.w * 40.0) * 0.5, sin(uTime * 0.4 + aS.w * 60.0) * 0.4, cos(uTime * 0.5 + aS.w * 50.0) * 0.5);
                p = mod(p - uHero + B * 0.5, B) - B * 0.5 + uHero; p.y += 2.6;
                vec4 c = viewMatrix * vec4(p, 1.0); vQ = position.xy; vA = (0.35 + 0.65 * sin(uTime * 1.3 + aS.w * 90.0)) * smoothstep(2.0, 4.0, -c.z) * smoothstep(18.0, 9.0, -c.z);
                c.xy += position.xy * (0.018 + 0.022 * aS.w); gl_Position = projectionMatrix * c;
            }`, fragmentShader: 'varying vec2 vQ; varying float vA; void main() { float k = max(0.0, 1.0 - dot(vQ, vQ)) * max(0.0, vA); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * k * 0.8, k * 0.25); }',
            transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
        this.motes.frustumCulled = false; this.motes.renderOrder = 5; this.root.add(this.motes);
    }
    get materials() { return [this.motes.material]; }
    /** A strong blow at `p`, `k` 0..1: the runes answer it, outward, in `colour`. */
    pulse(p, colour, k = 1) { const P = inlay.uPulse.value; if (P.w > k * 1.2 && this.age < 0.25) return; this.age = 0; this.k = Math.min(1.4, k); P.set(p.x, p.z, 0.5, this.k); inlay.uPulseCol.value.setHex(colour); }
    /** The bowls burn. `M`: Matter. */
    draw(M) {
        const cam = this.g.cam.cam.position;
        for (const f of this.fires) { const d = Math.hypot(f.x - cam.x, f.z - cam.z), n = quality.fx < 0.7 ? 1 : 2; if (d > 46) continue; for (let i = 0; i < n; i++) M.stand(f.x + (i - 0.5) * 0.26, f.y - 0.2, f.z, 1.15 - i * 0.25, 0.95 - i * 0.2, 1, 1, f.s + i * 0.31); if (d < 24) Lights.hold(f, { x: f.x, y: f.y + 0.5, z: f.z }, 0xff8a3c, 9 + 1.5 * Math.sin(this.t * 11 + f.s * 9), 9); }
    }
    update(dt) {
        this.t += dt; this.age = (this.age ?? 9) + dt;
        const P = inlay.uPulse.value; if (P.w > 0.004) { P.z += STAGE.pulse.speed * dt; P.w = this.k * Math.max(0, 1 - this.age / STAGE.pulse.secs) ** 1.5; } else P.w = 0;
        const b = wind.blast.value, h = this.g.player.position; this.mu.uHero.value.set(h.x, h.y, h.z);
        if (b.w > 0.05) { this.mu.uGo.value.x += (h.x - b.x) * b.w * dt * 0.7; this.mu.uGo.value.z += (h.z - b.y) * b.w * dt * 0.7; }
    }
    dispose() {
        inlay.uRing.value.w = 0; inlay.uPulse.value.w = 0; this.g.elementFx.plates.mat.color.setHex(this.plate); for (const e of this.entries) Physics.remove(e);
        this.g.scene.remove(this.root); for (const m of [...this.meshes, this.motes]) m.geometry.dispose(); this.motes.material.dispose(); this.mat.dispose();
    }
}
