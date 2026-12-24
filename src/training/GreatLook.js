// ============================================================
// GREAT LOOK — how the four great moves are drawn (Great.js says where they are)
// ============================================================
//
//   hand      stones of Matter's, laid along a shoulder, an arm and five fingers that bend
//   serpent   one skin over the way its head has gone, and a head with jaws
//   sun       a ball of fire that turns, its light round it, and the ray it looks down with
//   storm     two walls of wind that lean and sway, the cloud they hang from, and all they carry
//
// Each is made once and hidden, and compiled with the arena's other matter (Moves.warm): none may cost a frame
// when it first rises. Few triangles, large on screen: what a phone has least of is pixels drawn twice.
// ============================================================
import { THREE } from '../engine/lib.js';
import { sky, surfaceTile, wind } from '../engine/Kit.js';
import { Ground } from '../world/Ground.js';
import * as Lights from '../engine/Lights.js';
import { lens } from '../engine/Post.js';
import { AIR, DUST } from './Matter.js';

const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _g = new THREE.Vector3(), _n = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();
const rnd = k => (Math.random() - 0.5) * 2 * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const hash = i => { const s = Math.sin(i * 127.1 + 3.3) * 43758.5453; return s - Math.floor(s); };
const LIGHT = { uTile: { value: null }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir };
const lit = o => ({ ...LIGHT, uTile: { value: surfaceTile() }, ...o });
// Light AND cover, like Matter's flames: it keeps its colour before a bright sky.
const over = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// ---- the hand -----------------------------------------------------------------------------------------------

/** `o`: { S where the arm comes out of the ground, H the wrist, g the way the fingers point, b the back of the hand, k 0..1 how much of it is out, curl 0 open..1 a fist, still } */
export class Hand {
    constructor(M) { this.M = M; }
    get meshes() { return []; }
    hide() {}
    draw(o, dt) {
        const M = this.M, { k } = o, out = ease(clamp(k, 0, 1));
        if (out <= 0.01) return;
        // Up out of the ground, all of it at once.
        const sink = (1 - out) * 12, s = new THREE.Vector3(o.S.x, o.S.y - 1 - sink * 0.5, o.S.z), h = new THREE.Vector3(o.H.x, o.H.y - sink, o.H.z), d = h.clone().sub(s), D = d.length(), L = Math.max(5.2, D * 0.53), bend = Math.sqrt(Math.max(0.1, L * L - D * D / 4));
        const away = new THREE.Vector3(s.x - h.x, 0, s.z - h.z); if (away.lengthSq() < 0.01) away.set(0, 0, 1); away.normalize();
        const elbow = s.clone().lerp(h, 0.5).addScaledVector(UP, bend * 0.86).addScaledVector(away, bend * 0.3), hot = o.hot || 0, glow = 1.7 + 0.5 * Math.sin(M.t * 5) + hot * 2.6, tone = (k, e) => { const v = hash(e * 91 + 5), w = hot * (v < 0.4 ? 0 : 1), d = 1 - hot * 0.55; return w ? [k * (1 + 2.8 * w), k * (1 - 0.3 * w), k * (1 - 0.88 * w)] : [k * d, k * d * 0.9, k * d * 0.85]; };
        // An arm: long blocks, laid like muscle round a bone, and what holds them together shining between.
        const limb = (a, b, r0, r1, n, seed) => {
            _d.copy(b).sub(a); const l = _d.length() || 1; _d.divideScalar(l); _q.setFromUnitVectors(UP, _d); _e.crossVectors(_d, Z); if (_e.lengthSq() < 0.01) _e.set(1, 0, 0); _e.normalize(); _f.crossVectors(_d, _e);
            for (let i = 0; i < n; i++) {
                const u = (i + 0.5) / n, r = r0 + (r1 - r0) * u;
                for (let j = 0; j < 3; j++) { const w = j / 3 * 6.283 + i * 0.9 + seed, e = hash(seed + i * 3 + j); _a.copy(a).addScaledVector(_d, l * u + (e - 0.5) * 0.3).addScaledVector(_e, Math.cos(w) * r * 0.46).addScaledVector(_f, Math.sin(w) * r * 0.46); _r.setFromAxisAngle(UP, w); _r.premultiply(_q); M.block(_a, _r, r * (0.58 + e * 0.12), l / n * 0.56, r * (0.62 + e * 0.1), ...tone(0.86 + e * 0.28, e)); }
                if (i) { _a.copy(a).addScaledVector(_d, l * i / n); M.rock(_a, _q, r * 0.86, 0.16, r * 0.86, glow, glow * 0.62, glow * 0.18); }
            }
        };
        limb(s, elbow, 1.35, 1.05, 3, 3); limb(elbow, h, 1.1, 0.82, 3, 7);
        M.rock(elbow, _q.setFromAxisAngle(UP, 0.7), 1.2, 1.15, 1.2); M.rock(h, _q.setFromAxisAngle(UP, 2.1), 1, 0.95, 1);
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, e = hash(i + 60); M.rock(_a.set(s.x + Math.cos(a) * 1.7, o.S.y + 0.1 - sink * 0.1, s.z + Math.sin(a) * 1.7), _q.setFromAxisAngle(_b.set(-Math.sin(a), 0, Math.cos(a)), 0.5 + e * 0.4), 0.6 + e * 0.5, 0.9 + e * 0.6, 0.5); }
        const g = o.g.clone().normalize(), side = new THREE.Vector3().crossVectors(o.b, g); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize();
        const back = new THREE.Vector3().crossVectors(g, side).normalize(), curl = o.curl, turn = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(side.clone().negate(), g, back));
        // The palm: four long bones side by side, as in yours, and one plate over them.
        const P = h.clone().addScaledVector(g, 1.75), at = new THREE.Vector3(), to = new THREE.Vector3(), dir = new THREE.Vector3(), hinge = new THREE.Vector3();
        for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.92; M.block(_a.copy(P).addScaledVector(side, u * (0.93 + 0.07)).addScaledVector(back, -0.05 - Math.abs(u) * 0.09), turn, 0.5, 1.62 - Math.abs(i - 1.4) * 0.1, 0.52, ...tone(0.9 + hash(i + 31) * 0.2, i)); }
        M.block(_a.copy(P).addScaledVector(back, 0.36).addScaledVector(g, -0.25), turn, 1.05, 0.95, 0.34, ...tone(1.08, 0.5));
        M.rock(_a.copy(P).addScaledVector(back, 0.62).addScaledVector(g, -0.25), turn, 0.34, 0.34, 0.16, glow * 1.3, glow * 0.85, glow * 0.25);
        for (let i = 0; i < 5; i++) {
            const thumb = i === 4, u = (i - 1.5) * 0.92, long = thumb ? 1.25 : [1.45, 1.68, 1.6, 1.25][i], spread = thumb ? 0 : -(i - 1.5) * 0.15 * (1 - curl), n = thumb ? 2 : 3;
            if (thumb) { at.copy(P).addScaledVector(side, -1.75).addScaledVector(g, -0.75); dir.copy(g).multiplyScalar(0.75).addScaledVector(side, -0.85 + curl * 0.6).addScaledVector(back, -0.25 - curl * 0.4).normalize(); } else { at.copy(P).addScaledVector(side, u).addScaledVector(g, 1.6 - Math.abs(i - 1.4) * 0.12); dir.copy(g).applyAxisAngle(back, spread); }
            hinge.crossVectors(back, dir); if (hinge.lengthSq() < 0.01) hinge.copy(side); hinge.normalize();
            for (let j = 0; j < n; j++) {
                dir.applyAxisAngle(hinge, thumb ? 0.1 + curl * 0.5 : (j ? 0.2 : -0.06) + curl * (j ? 1.45 : 1.3));                          // toward the palm
                const l = long * (1 - j * 0.2), r = (thumb ? 0.5 : 0.44) * (1 - j * 0.12);
                M.rock(at, turn, r * 1.02, r * 1.02, r * 1.02, 0.9, 0.9, 0.9);
                M.rock(_a.copy(at).addScaledVector(dir, 0.12), _q.setFromUnitVectors(UP, dir), r * 1.12, 0.09, r * 1.12, glow, glow * 0.62, glow * 0.18);
                to.copy(at).addScaledVector(dir, l); _q.setFromUnitVectors(UP, dir);
                M.block(_a.copy(at).lerp(to, 0.53), _q, r, l * 0.46, r * 0.94, ...tone(0.88 + hash(i * 7 + j) * 0.24, i * 7 + j));
                at.copy(to);
            }
        }
        Lights.hold(o.key || o, _a.copy(P).addScaledVector(back, 1.4), hot ? 0xff7a2a : 0xffb050, ((o.still ? 6 : 26) + hot * 60) * out, 9);
        // It sheds what it was torn out of.
        if (!o.still && Math.random() < dt * 26) { const u = Math.random(); M.chunk(_a.copy(u < 0.5 ? s : elbow).lerp(u < 0.5 ? elbow : h, Math.random()), _b.set(rnd(1.4), rnd(1), rnd(1.4)), 0.07 + Math.random() * 0.13, { rest: 2.5 }); }
        if (!o.still && Math.random() < dt * 22) M.drift(_a.copy(elbow).lerp(h, Math.random()), _b.set(rnd(0.8), -1.5, rnd(0.8)), 0.9, 1.1, DUST, 0.6);
    }
}

// ---- the serpent --------------------------------------------------------------------------------------------

const RINGS = 60, SIDES = 14;
// Deep, and lit from within: a body and not a film. vF: how far along (0 the head), foam.
const BODY = /* glsl */`
        uniform sampler2D uTile; uniform float uTime, uA, uIce; uniform vec3 uHigh, uLow, uSun, uDir;
        varying vec3 vN, vW; varying vec3 vF;
        void main() {
            vec3 V = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
            vec3 t = texture2D(uTile, vec2(vF.z * 0.9 + vF.x * 0.3, vF.x * 3.4 - uTime * 1.15)).rgb - 0.5, t2 = texture2D(uTile, vec2(vF.z * 1.7 - vF.x, vF.x * 6.5 - uTime * 2.1)).rgb - 0.5;
            n = normalize(n + (t.rgb + t2.gbr * 0.7) * 0.75);
            float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 2.0), sun = pow(max(0.0, dot(reflect(-V, n), normalize(uDir))), 34.0);
            vec3 r = reflect(-V, n), S = mix(uLow, uHigh, clamp(r.y * 1.2, 0.0, 1.0));
            vec3 col = mix(vec3(0.01, 0.2, 0.33), vec3(0.06, 0.62, 0.72), clamp(0.35 + n.y * 0.35 + t.b * 1.4, 0.0, 1.0));
            col = mix(col, S * 1.05 + 0.08, f * 0.72) + uSun * sun * 1.1;
            float scale = smoothstep(0.1, 0.24, t2.b + t.b * 0.6), foam = smoothstep(0.5, 0.95, vF.y + t.b * 1.7 + t2.b * 0.6);
            col += vec3(0.25, 0.75, 0.78) * scale * 0.3; col = mix(col, vec3(0.94, 0.99, 1.0), foam);
            col = mix(col, mix(vec3(0.5, 0.78, 0.92), vec3(0.96, 0.99, 1.0), clamp(0.35 + t.b * 2.2 + smoothstep(0.03, 0.0, abs(t2.b)) * 0.7 + f * 0.5, 0.0, 1.0)) + uSun * sun, uIce * 0.85);
            float a = clamp(0.8 + f * 0.2 + foam + sun, 0.0, 0.97) * uA;
            gl_FragColor = vec4(col * a, a);
        }`;
export class Serpent {
    constructor(M, root) {
        this.M = M;
        const g = new THREE.BufferGeometry(), idx = [], n = (RINGS + 1) * (SIDES + 1);
        this.a = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), aF: new Float32Array(n * 3) };
        for (const k in this.a) g.setAttribute(k, new THREE.BufferAttribute(this.a[k], 3).setUsage(THREE.DynamicDrawUsage));
        for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        g.setIndex(idx);
        const v = (local, f) => /* glsl */`${local ? '' : 'attribute vec3 aF;'} varying vec3 vN, vW, vF; void main() { vec4 w = ${local ? 'modelMatrix * ' : ''}vec4(position, 1.0); vW = w.xyz; vN = ${local ? 'mat3(modelMatrix) * ' : ''}normal; vF = ${f}; gl_Position = projectionMatrix * viewMatrix * w; }`;
        this.uA = { value: 1 };
        this.mat = new THREE.ShaderMaterial({ uniforms: lit({ uA: this.uA, uIce: this.uIce = { value: 0 } }), vertexShader: v(false, 'aF'), fragmentShader: BODY, ...over, side: THREE.FrontSide, depthWrite: true });
        this.headMat = new THREE.ShaderMaterial({ uniforms: this.mat.uniforms, vertexShader: v(true, 'vec3(0.02 - position.z * 0.05, uv.y, atan(position.y, position.x) * 0.16)'), fragmentShader: BODY, ...over, depthWrite: true });
        this.skin = new THREE.Mesh(g, this.mat);
        // The head: a long skull and a jaw under it, horns of spray laid back, two eyes.
        const skull = new THREE.SphereGeometry(1, 20, 14), p = skull.attributes.position, uv = skull.attributes.uv;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, z), brow = Math.exp(-((z - 0.15) ** 2) * 14) * Math.max(0, y) * 0.24; p.setXYZ(i, x * (0.92 - k * 0.42), (y < 0 ? y * 0.34 : y * (0.74 - k * 0.4)) + brow, z * 1.55 + 0.25); uv.setXY(i, 0, y > 0.55 && z < 0.2 ? 0.55 : k > 0.86 ? 0.5 : 0.1); }
        skull.computeVertexNormals();
        const jaw = new THREE.SphereGeometry(1, 16, 10), jp = jaw.attributes.position;
        for (let i = 0; i < jp.count; i++) { const x = jp.getX(i), y = jp.getY(i), z = jp.getZ(i), k = Math.max(0, z); jp.setXYZ(i, x * (0.72 - k * 0.32), y > 0 ? y * 0.06 : y * 0.3, z * 1.12 + 0.95); jaw.attributes.uv.setXY(i, 0, 0.12 + k * 0.3); }
        jaw.computeVertexNormals();
        const fin = (pts, w) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), t = new THREE.TubeGeometry(c, 12, w, 6), q = t.attributes.position, u = t.attributes.uv, m = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { const s = u.getX(i); c.getPoint(s, m); const e = 1 - s * 0.94; q.setXYZ(i, m.x + (q.getX(i) - m.x) * e, m.y + (q.getY(i) - m.y) * e, m.z + (q.getZ(i) - m.z) * e); u.setXY(i, 0, 0.25 + s * 0.8); } return t; };
        this.head = new THREE.Group();
        this.jaw = new THREE.Mesh(jaw, this.headMat); this.jaw.position.set(0, -0.2, -0.15);
        const horns = [1, -1].flatMap(s => [fin([[s * 0.42, 0.52, -0.1], [s * 0.85, 1.05, -0.9], [s * 0.95, 1.2, -2.1], [s * 0.6, 1.65, -3]], 0.2), fin([[s * 0.72, 0.05, -0.2], [s * 1.5, 0.2, -0.9], [s * 1.9, -0.05, -1.9]], 0.17), fin([[s * 0.68, -0.18, 0], [s * 1.15, -0.5, -0.8], [s * 1.25, -0.9, -1.6]], 0.12)]).map(q => new THREE.Mesh(q, this.headMat));
        this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false });
        const eyes = [1, -1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.eyeMat); e.position.set(s * 0.6, 0.4, 0.75); e.scale.set(0.6, 0.8, 1.4); return e; });
        this.head.add(new THREE.Mesh(skull, this.headMat), this.jaw, ...horns, ...eyes);
        this.group = new THREE.Group(); this.group.add(this.skin, this.head);
        this.group.traverse(q => { q.frustumCulled = false; q.renderOrder = 2; });
        this.group.visible = false; root.add(this.group);
    }
    get meshes() { return [this.group]; }
    get materials() { return [this.mat, this.headMat, this.eyeMat]; }
    hide() { this.group.visible = false; }
    /** `o`: { way: [{x,y,z}], the newest first and `gap` m apart; v its head's way; k how much of it there is; open 0..1; full: where on it somebody is (0..1, or -1) } */
    draw(o, dt) {
        const { way, k } = o, A = this.a, N = way.length;
        if (N < 4) { this.hide(); return; }
        this.group.visible = true; this.uA.value = Math.min(1, k * 1.4); this.uIce.value = o.ice || 0;
        const at = (u, out) => { const f = clamp(u, 0, 1) * (N - 1), i = Math.min(N - 2, f | 0), t = f - i, a = way[i], b = way[i + 1]; return out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); };
        const T = this.M.t, side = this.side ||= new THREE.Vector3(1, 0, 0);
        for (let i = 0; i <= RINGS; i++) {
            const u = i / RINGS;
            at(u, _a); at(u + 0.015, _b); at(u - 0.015, _c);
            _d.copy(_c).sub(_b); if (_d.lengthSq() < 1e-6) _d.copy(Z); _d.normalize();                          // toward the head
            _e.crossVectors(UP, _d); if (_e.lengthSq() < 0.02) _e.copy(side); _e.normalize(); side.copy(_e); _f.crossVectors(_d, _e).normalize();
            const r = (0.72 + 0.42 * Math.sin(Math.min(1, u * 2.6) * Math.PI * 0.5)) * (1 - Math.max(0, u - 0.34) / 0.66) ** 0.8 * k * (1 + 0.09 * Math.sin(u * 34 - T * 11)) + (o.full >= 0 ? 0.62 * Math.exp(-(((u - o.full) * 13) ** 2)) : 0) + 0.02;
            for (let j = 0; j <= SIDES; j++) {
                const b = j / SIDES * 6.2832, c = Math.cos(b), s = Math.sin(b), ridge = Math.max(0, s) ** 10, q = (i * (SIDES + 1) + j) * 3, w = r * (1 + ridge * (0.75 + 0.3 * Math.sin(u * 60 - T * 7)) * (1 - u * 0.5));
                const nx = _e.x * c + _f.x * s, ny = _e.y * c + _f.y * s, nz = _e.z * c + _f.z * s;
                A.position[q] = _a.x + nx * w; A.position[q + 1] = _a.y + ny * w * (s < 0 ? 0.86 : 1); A.position[q + 2] = _a.z + nz * w;
                A.normal[q] = nx; A.normal[q + 1] = ny; A.normal[q + 2] = nz;
                A.aF[q] = u; A.aF[q + 1] = ridge * 0.9 + Math.max(0, u - 0.7) * 0.9 + (1 - k) * 0.6; A.aF[q + 2] = j / SIDES;
            }
        }
        for (const n in A) this.skin.geometry.attributes[n].needsUpdate = true;
        // The head looks where it goes.
        _d.copy(o.v).normalize(); _e.crossVectors(UP, _d); if (_e.lengthSq() < 0.02) _e.set(1, 0, 0); _e.normalize(); _f.crossVectors(_d, _e).normalize();
        this.head.position.set(way[0].x, way[0].y, way[0].z).addScaledVector(_d, 0.35);
        this.head.quaternion.setFromRotationMatrix(_m.makeBasis(_e, _f, _d)); this.head.scale.setScalar(1.12 * Math.max(0.01, k));
        this.jaw.rotation.x = 0.1 + o.open * 0.75;
        lens(this.head.position, 1.8, 0.012);
        Lights.hold(this, _a.set(way[0].x, way[0].y + 1, way[0].z), 0x6fe0f0, 16 * k, 9);
    }
}

// ---- the sun ------------------------------------------------------------------------------------------------

const ROUND = /* glsl */`varying vec3 vN, vW, vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Fire running outward over the ground, all round. */
export class Nova {
    constructor(M, root) {
        this.mat = new THREE.ShaderMaterial({ uniforms: lit({ uK: { value: 0 } }), vertexShader: ROUND, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK; varying vec3 vN, vW, vP;
            void main() {
                float d = abs(dot(normalize(vN), normalize(cameraPosition - vW))), t = texture2D(uTile, vec2(atan(vP.z, vP.x) * 0.6, vP.y * 0.8 - uTime * 0.5)).b - 0.5;
                float a = atan(vP.z, vP.x), t2 = texture2D(uTile, vec2(a * 1.6, vP.y * 2.1 - uTime * 0.9)).b - 0.5, low = smoothstep(0.75, 0.0, abs(vP.y));
                float e = smoothstep(1.0, 0.25, vP.y) * smoothstep(0.1, 0.75, 0.62 - d * 0.55 + t * 1.5 + t2 * 1.1 + low * 0.25 - (1.0 - uK) * 0.75) * smoothstep(0.0, 0.25, uK);
                gl_FragColor = vec4(mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.84, 0.42), smoothstep(0.35, 1.0, e)) * e, e * 0.7);
            }`, ...over, toneMapped: false });
        this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), this.mat);
        this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; root.add(this.mesh);
    }
    get meshes() { return [this.mesh]; }
    get materials() { return [this.mat]; }
    hide() { this.mesh.visible = false; }
    /** `q`: { x, y, z, r how far, t, secs } */
    draw(q) { const k = Math.min(1, q.t / q.secs); this.mesh.visible = k > 0; this.mesh.position.set(q.x, q.y, q.z); this.mesh.scale.setScalar(Math.max(0.1, q.r * (1 - (1 - k) ** 3))); this.mat.uniforms.uK.value = (1 - k) ** 1.3; }
}
export class Sun {
    constructor(M, root) {
        this.M = M;
        this.u = lit({ uK: { value: 1 }, uCam: { value: 1 } });
        const V = ROUND;
        this.ballMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK; varying vec3 vN, vW, vP;
            void main() {
                vec3 V = normalize(cameraPosition - vW), p = vP; float d = clamp(dot(normalize(vN), V), 0.0, 1.0);
                vec2 q = vec2(atan(p.z, p.x) * 0.48 + uTime * 0.05, p.y * 0.62);
                float a = texture2D(uTile, q + vec2(0.0, uTime * 0.07)).b - 0.5, b = texture2D(uTile, q * 2.3 + vec2(a * 0.5 - uTime * 0.12, a)).b - 0.5, c = texture2D(uTile, q * 5.1 - vec2(uTime * 0.2, b * 0.4)).b - 0.5;
                float h = 0.5 + a * 1.5 + b * 1.25 + c * 0.6 + (d - 0.45) * 0.55;
                vec3 col = mix(vec3(0.72, 0.1, 0.01), vec3(1.0, 0.4, 0.04), smoothstep(0.02, 0.36, h)); col = mix(col, vec3(1.0, 0.78, 0.24), smoothstep(0.36, 0.68, h)); col = mix(col, vec3(1.0, 0.97, 0.8), smoothstep(0.68, 1.0, h));
                gl_FragColor = vec4(col * 1.08, 1.0);
            }`, toneMapped: false });
        this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.ballMat);
        const flat = /* glsl */`varying vec2 vQ; void main() { vQ = position.xy; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.0); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`;
        this.haloMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: flat, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK; varying vec2 vQ;
            void main() {
                float r = length(vQ), a = atan(vQ.y, vQ.x);
                float t = texture2D(uTile, vec2(a * 0.32 + uTime * 0.03, r * 0.45 - uTime * 0.38)).b - 0.5, t2 = texture2D(uTile, vec2(a * 0.95 - uTime * 0.05, r * 0.7 - uTime * 0.62)).b - 0.5;
                float body = 0.3, tongue = smoothstep(0.0, 0.22, body + 0.2 + (t * 0.6 + t2 * 0.5) * 0.62 - r) * smoothstep(body - 0.06, body + 0.01, r), glow = pow(max(0.0, 1.0 - r), 3.2) * 0.62;
                vec3 col = mix(vec3(0.95, 0.24, 0.02), vec3(1.0, 0.76, 0.25), smoothstep(0.56, 0.3, r + t * 0.4));
                gl_FragColor = vec4(col * tongue + vec3(1.0, 0.45, 0.14) * glow, tongue * 0.75 + glow * 0.18) * uK;
            }`, ...over, toneMapped: false });
        this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.haloMat);
        this.rayMat = new THREE.ShaderMaterial({ uniforms: { ...this.u, uK: { value: 1 } }, vertexShader: V, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK; varying vec3 vN, vW, vP;
            void main() {
                vec3 V = normalize(cameraPosition - vW); float d = abs(dot(normalize(vN), normalize(vec3(V.x, 0.0, V.z)))), a = atan(vP.z, vP.x);
                float t = texture2D(uTile, vec2(a * 0.32, vP.y * 0.9 + uTime * 1.9)).b - 0.5, t2 = texture2D(uTile, vec2(a * 0.7, vP.y * 2.4 + uTime * 3.4)).b - 0.5;
                float e = smoothstep(0.08, 0.95, d + (t + t2) * 0.5), core = smoothstep(0.62, 1.0, d + t * 0.45);
                gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.93, 0.66), core) * e * 1.15, e * 0.7) * uK;
            }`, ...over, toneMapped: false });
        this.ray = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, true).translate(0, 0.5, 0), this.rayMat);
        this.group = new THREE.Group(); this.group.add(this.ball, this.halo, this.ray);
        this.group.traverse(q => { q.frustumCulled = false; }); this.halo.renderOrder = 3; this.ray.renderOrder = 3;
        this.group.visible = false; root.add(this.group);
    }
    get meshes() { return [this.group]; }
    get materials() { return [this.ballMat, this.haloMat, this.rayMat]; }
    hide() { this.group.visible = false; }
    /** `o`: { p where it stands, r how big, ray 0..1, to { x, y, z } where it looks } */
    draw(o, dt) {
        this.group.visible = true;
        const on = o.r > 0.02;
        this.ball.visible = this.halo.visible = on; this.ray.visible = on && o.ray > 0.02;
        if (on) {
            this.ball.position.copy(o.p); this.ball.scale.setScalar(o.r); this.ball.rotation.y += dt * 0.5;
            this.halo.position.copy(o.p); this.halo.scale.setScalar(o.r * 3.35);
            Lights.hold(this, o.p, 0xffa050, 340 * Math.min(1.3, o.r / 1.7) ** 2, 34);
            lens(o.p, o.r * 2.4, 0.016);
        }
        if (this.ray.visible) {
            _a.copy(o.p); const h = _a.y - o.to.y, w = 1.35 * o.ray * (1 + 0.08 * Math.sin(this.M.t * 31));
            this.ray.position.set(o.to.x, o.to.y, o.to.z); _b.set(o.p.x - o.to.x, h, o.p.z - o.to.z); this.ray.quaternion.setFromUnitVectors(UP, _c.copy(_b).normalize()); this.ray.scale.set(w, _b.length(), w);
            this.rayMat.uniforms.uK.value = o.ray;
            Lights.hold(this.ray, _a.set(o.to.x, o.to.y + 0.8, o.to.z), 0xff7a2a, 60 * o.ray, 9);
        }
    }
}

// ---- the storm ----------------------------------------------------------------------------------------------

export class Storm {
    constructor(M, root) {
        this.M = M;
        const g = new THREE.CylinderGeometry(1, 1, 1, 30, 22, true).translate(0, 0.5, 0);
        const V = /* glsl */`
            uniform float uTime, uR, uH, uK; uniform vec4 uSway; varying vec3 vN, vW; varying vec2 vQ;
            void main() {
                float v = position.y, r = uR * (0.34 + 0.5 * v + 2.7 * v * v * v) * (1.0 + 0.09 * sin(v * 19.0 - uTime * 7.0));
                vec2 s = vec2(sin(v * 3.1 - uTime * 1.9), cos(v * 2.6 - uTime * 1.5)) * v * (1.1 + v) + uSway.xy * v * (1.4 - v);
                vec3 p = vec3(position.x * r + s.x, v * uH, position.z * r + s.y); vQ = vec2(atan(position.z, position.x), v);
                vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(vec3(position.x, 0.25 - v, position.z)); gl_Position = projectionMatrix * viewMatrix * w;
            }`;
        const F = /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK, uSpin; uniform vec2 uFed; uniform vec3 uHigh, uLow, uSun, uDir; varying vec3 vN, vW; varying vec2 vQ;
            void main() {
                float a = vQ.x * 0.159, v = vQ.y, d = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
                float t = texture2D(uTile, vec2(a * 2.0 + v * 1.3 + uTime * uSpin, v * 1.1 - uTime * 0.16)).b - 0.5, t2 = texture2D(uTile, vec2(a * 5.0 + v * 3.1 + uTime * uSpin * 2.1, v * 3.4 - uTime * 0.3)).b - 0.5, t3 = texture2D(uTile, vec2(a * 3.0 + v * 5.5 + uTime * uSpin * 1.6, v * 0.8)).b - 0.5;
                float al = smoothstep(-0.12, 0.42, t * 1.1 + t2 * 0.9 + 0.16 + 0.22 * (1.0 - v)) * smoothstep(0.0, 0.45, d) * smoothstep(1.0, 0.72, v) * smoothstep(0.0, 0.03, v) * uK;
                vec3 dust = vec3(0.5, 0.42, 0.32), air = mix(uLow, vec3(0.82, 0.86, 0.84), 0.4) * 0.92;
                float side = 0.5 + 0.5 * dot(normalize(vN.xz + 1e-4), normalize(uDir.xz + 1e-4));
                vec3 col = mix(dust, air, smoothstep(0.02, 0.5, v)) * (0.6 + 0.5 * side + t * 0.9 + t2 * 0.6) + uSun * 0.05; col += smoothstep(0.17, 0.26, t3) * 0.28;
                float h = 0.55 + t * 1.6 + t2 * 1.3 - v * 0.35; vec3 fire = mix(mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.34, 0.04), smoothstep(0.0, 0.45, h)), vec3(1.0, 0.86, 0.42), smoothstep(0.45, 0.95, h));
                vec3 wet = mix(vec3(0.05, 0.36, 0.5), vec3(0.85, 0.97, 1.0), smoothstep(-0.05, 0.5, t + t2 * 0.8 + (1.0 - d) * 0.4)) + uSun * smoothstep(0.2, 0.3, t3) * 0.4;
                col = mix(mix(col, wet, uFed.y), fire, uFed.x); al = mix(al, min(1.0, al * 1.5), max(uFed.x, uFed.y));
                al *= 0.8; gl_FragColor = vec4(col * al, al);
            }`;
        this.uFed = { value: new THREE.Vector2() };
        const mat = spin => new THREE.ShaderMaterial({ uniforms: lit({ uR: { value: 2 }, uH: { value: 15 }, uK: { value: 1 }, uSway: { value: new THREE.Vector4() }, uSpin: { value: spin }, uFed: this.uFed }), vertexShader: V, fragmentShader: F, ...over });
        this.mats = [mat(0.55), mat(0.95)];
        this.walls = this.mats.map(m => new THREE.Mesh(g, m));
        // What it hangs from.
        this.cloudMat = new THREE.ShaderMaterial({ uniforms: lit({ uK: { value: 1 } }), vertexShader: /* glsl */`varying vec2 vQ; varying vec3 vW; void main() { vQ = position.xz; float r = length(position.xz); vec4 w = modelMatrix * vec4(position.x, -exp(-r * r * 22.0) * 0.16 + r * 0.05, position.z, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK; uniform vec3 uHigh, uLow, uSun; varying vec2 vQ; varying vec3 vW;
            void main() {
                float r = length(vQ), a = atan(vQ.y, vQ.x) * 0.159, w = a + 0.3 * log(r + 0.05) + uTime * 0.07;
                float t = texture2D(uTile, vec2(w * 2.0, r * 0.9 - uTime * 0.04)).b - 0.5, t2 = texture2D(uTile, vec2(w * 5.0, r * 2.2 - uTime * 0.08)).b - 0.5;
                float al = smoothstep(1.0, 0.35, r + t * 0.7) * uK * 0.94;
                vec3 col = mix(uHigh * 0.55, uLow * 0.9, clamp(0.35 + t * 1.6 + t2 * 0.9 + r * 0.3, 0.0, 1.0));
                gl_FragColor = vec4(col * al, al);
            }`, ...over });
        this.cloud = new THREE.Mesh(new THREE.RingGeometry(0.01, 1, 40, 8).rotateX(Math.PI / 2), this.cloudMat);
        this.group = new THREE.Group(); this.group.add(this.cloud, ...this.walls);
        this.group.traverse(q => { q.frustumCulled = false; q.renderOrder = 3; }); this.cloud.renderOrder = 2;
        this.group.visible = false; root.add(this.group);
        this.bits = Array.from({ length: 34 }, (_, i) => ({ s: hash(i) * 6.28, v: hash(i + 50), r: 0.09 + hash(i + 90) ** 3 * 0.5, w: 3 + hash(i + 20) * 3 }));
    }
    get meshes() { return [this.group]; }
    get materials() { return [...this.mats, this.cloudMat]; }
    hide() { this.group.visible = false; }
    /** `o`: { p its foot, k 0..1, sx, sz how it leans } */
    draw(o, dt) {
        const M = this.M, { p, k } = o, H = 17;
        this.uFed.value.set(o.fire || 0, o.wet || 0); if (o.fire) Lights.hold(this, _a.set(p.x, p.y + 4, p.z), 0xff7a2a, 220 * o.fire, 26);
        this.group.visible = k > 0.01; if (!this.group.visible) return;
        this.group.position.set(p.x, p.y, p.z);
        this.walls.forEach((w, i) => { const U = this.mats[i].uniforms; U.uR.value = (i ? 1.05 : 1.75) * (0.5 + 0.5 * k); U.uH.value = H; U.uK.value = k * (i ? 0.9 : 0.72); U.uSway.value.set(o.sx, o.sz, 0, 0); });
        this.cloud.position.y = H * 0.93; this.cloud.scale.set(30, 30, 30); this.cloudMat.uniforms.uK.value = k;
        // What it carries, round and up, and out at the top.
        for (const b of this.bits) {
            b.v += dt * (0.12 + 0.1 * (1 - b.r)); if (b.v > 0.72) { b.v = 0; b.s = Math.random() * 6.28; }
            const r = 1.9 * (0.5 + 0.5 * b.v + 2.7 * b.v ** 3) + 0.4, a = b.s + M.t * b.w * (1.3 - b.v), y = b.v * H;
            _a.set(p.x + Math.cos(a) * r + o.sx * b.v, p.y + 0.3 + y, p.z + Math.sin(a) * r + o.sz * b.v);
            M.stone(_a, _q.setFromAxisAngle(_b.set(Math.sin(b.s), 1, Math.cos(b.s)).normalize(), M.t * b.w * 2), b.r * k);
        }
        M.whirl(p.x, p.y, p.z, 2.6 * k + 0.4, 2.2, k, dt, { n: 22, wide: 1.1, lift: 1.6 });
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 20) { const a = Math.random() * 6.28; M.leaf({ x: p.x + Math.cos(a) * 2.5, y: p.y + 0.2, z: p.z + Math.sin(a) * 2.5 }, _b.set(-Math.sin(a) * 6, 7, Math.cos(a) * 6)); }
        lens(_a.set(p.x, p.y + 4, p.z), 4, 0.02);
    }
}
export { AIR };

// ---- a great splash -----------------------------------------------------------------------------------------

/** Water thrown up all round, as high as a house: a sheet that climbs, opens, tears into fingers and falls. */
export class Splash {
    constructor(M, root) {
        this.M = M; this.t = 9; this.secs = 1;
        this.u = lit({ uT: { value: 0 }, uR: { value: 5 }, uH: { value: 6 }, uA: { value: 1 }, uIce: { value: 0 } });
        const g = new THREE.CylinderGeometry(1, 1, 1, 72, 14, true).translate(0, 0.5, 0);
        this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: /* glsl */`
            uniform float uT, uR, uH, uTime; varying vec3 vN, vW, vF; varying float vV;
            float n1(float a) { return sin(a * 5.0 + 1.3) * 0.5 + sin(a * 11.0 + 4.0) * 0.3 + sin(a * 23.0) * 0.2; }
            void main() {
                float a = atan(position.z, position.x), v = position.y, open = 1.0 - pow(1.0 - uT, 2.5), rise = sin(min(1.0, uT * 1.25 + 0.08) * 2.7), f = n1(a);
                float y = uH * v * max(0.02, rise) * (0.72 + 0.34 * f * v), r = uR * (0.3 + 0.55 * open) * (1.0 + 0.85 * pow(v, 1.7) * (0.35 + open)) + f * 0.25 * v; y -= uH * 0.22 * pow(v, 4.0) * open;
                vec4 w = modelMatrix * vec4(position.x * r, y, position.z * r, 1.0); vW = w.xyz; vN = normalize(vec3(position.x, 0.55 - v * 0.9, position.z)); vF = vec3(v * 0.28, 0.12 + pow(v, 2.2) * 0.75 + uT * 0.35, a * 0.955); vV = v + f * 0.1;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`, fragmentShader: BODY.replace('varying vec3 vN, vW; varying vec3 vF;', 'uniform float uT; varying vec3 vN, vW, vF; varying float vV;').replace('gl_FragColor = vec4(col * a, a);', 'float tear = texture2D(uTile, vec2(vF.z * 1.1, vV * 0.6 - uTime * 0.35)).b - 0.5; a *= smoothstep(0.0, 0.12, 1.02 - vV * (0.72 + uT * 0.75) + tear * 0.9) * smoothstep(1.0, 0.72, uT); gl_FragColor = vec4(col * a, a);'), ...over });
        this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; root.add(this.mesh);
    }
    get meshes() { return [this.mesh]; }
    get materials() { return [this.mat]; }
    hide() { this.mesh.visible = false; this.t = 9; }
    begin(p, r, h, secs) { this.t = 0; this.secs = secs; this.u.uR.value = r; this.u.uH.value = h; this.mesh.position.set(p.x, p.y - 0.1, p.z); }
    draw(dt) { this.t += dt; const k = this.t / this.secs; this.mesh.visible = k < 1; this.u.uT.value = Math.min(1, k); }
}

// ---- the flood ----------------------------------------------------------------------------------------------

const CELLS = 72, SPAN = 34;
/**
 * What the serpent leaves: water over the whole ring, and it is water. A height for every half metre of it, and each pulls at the next
 * (the wave equation), so whoever runs through it, falls in it or sends a move over it leaves waves that go out, cross and come back.
 * Frozen, it stops as it stands.
 */
export class Flood {
    constructor(M, root) {
        this.M = M; this.q = null;
        const n = CELLS + 1, g = new THREE.PlaneGeometry(SPAN, SPAN, CELLS, CELLS).rotateX(-Math.PI / 2);
        this.h = new Float32Array(n * n); this.v = new Float32Array(n * n); this.g = g; g.setAttribute('aH', new THREE.BufferAttribute(this.h, 1).setUsage(THREE.DynamicDrawUsage));
        this.u = lit({ uK: { value: 0 }, uIce: { value: 0 }, uR: { value: 13 } });
        this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: /* glsl */`varying vec3 vW, vN; varying vec2 vQ; varying float vH; attribute float aH; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vQ = position.xz; vH = aH; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: /* glsl */`
            uniform sampler2D uTile; uniform float uTime, uK, uIce, uR; uniform vec3 uHigh, uLow, uSun, uDir; varying vec3 vW, vN; varying vec2 vQ; varying float vH;
            void main() {
                float r = length(vQ), s = texture2D(uTile, vQ * 0.05).b - 0.5, e = uR * (0.25 + 0.75 * sqrt(uK)) + s * 4.0 - r; if (e < 0.0) discard;
                float edge = smoothstep(0.0, 0.9, e), still = 1.0 - uIce;
                vec3 t = texture2D(uTile, vW.xz * 0.21 + vec2(uTime * 0.03, uTime * 0.017) * still).rgb - 0.5, t2 = texture2D(uTile, vW.zx * 0.47 - vec2(uTime * 0.05, 0.0) * still).rgb - 0.5;
                vec3 n = normalize(normalize(vN) * vec3(1.6, 1.0, 1.6) + vec3(t.r + t2.g, 0.0, t.g + t2.r) * mix(0.4, 0.22, uIce)), V = normalize(cameraPosition - vW), R = reflect(-V, n);
                float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 3.0), sun = pow(max(0.0, dot(R, normalize(uDir))), 70.0);
                vec3 S = mix(uLow, uHigh, clamp(R.y * 1.3, 0.0, 1.0)), col = mix(vec3(0.05, 0.3, 0.38), S, 0.2 + f * 0.8) + uSun * sun * 1.2;
                float foam = smoothstep(0.1, 0.26, vH + t2.b * 0.1) * 0.85 + smoothstep(0.5, 0.0, e) * 0.7; col = mix(col, vec3(0.93, 0.98, 1.0), clamp(foam, 0.0, 1.0));
                float cr = smoothstep(0.035, 0.0, abs(t.b)) + smoothstep(0.02, 0.0, abs(t2.b)) * 0.6, milk = smoothstep(-0.2, 0.35, t.g + t2.b);
                vec3 ice = mix(vec3(0.42, 0.7, 0.84), vec3(0.93, 0.98, 1.0), clamp(milk * 0.6 + cr * 0.8 + f * 0.5, 0.0, 1.0)) * (0.72 + 0.35 * max(0.0, dot(n, normalize(uDir)))) + uSun * sun * 1.5;
                gl_FragColor = vec4(mix(col, ice, uIce), clamp(mix(0.6 + f * 0.35 + foam * 0.4 + sun, 0.84 + cr * 0.1, uIce), 0.0, 0.95) * edge * smoothstep(0.0, 0.12, uK));
            }`, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
        this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.visible = false; root.add(this.mesh);
    }
    get meshes() { return [this.mesh]; }
    get materials() { return [this.mat]; }
    hide() { this.mesh.visible = false; this.q = null; }
    begin(q) { this.q = q; this.h.fill(0); this.v.fill(0); this.u.uIce.value = 0; this.mesh.position.set(q.x, q.y, q.z);
        // It lies on the ground as the ground is, as deep in one place as another.
        const P = this.g.attributes.position.array; this.lie ||= new Float32Array(this.h.length); for (let i = 0; i < this.h.length; i++) { const x = q.x + P[i * 3], z = q.z + P[i * 3 + 2]; this.lie[i] = clamp(Math.max(Ground.height(x, z), Ground.water(x, z)?.level ?? -99) - q.y, 0, 1.5) + 0.17; }
    }
    /** Something strikes the water at (x, z), `r` m wide: down by `k` m/s. */
    strike(x, z, r, k) {
        if (!this.q || this.q.kind === 'ice') return;
        const n = CELLS + 1, c = SPAN / CELLS, i0 = (x - this.q.x + SPAN / 2) / c, j0 = (z - this.q.z + SPAN / 2) / c, R = Math.max(1, r / c);
        for (let j = Math.max(1, Math.ceil(j0 - R)); j <= Math.min(CELLS - 1, j0 + R); j++) for (let i = Math.max(1, Math.ceil(i0 - R)); i <= Math.min(CELLS - 1, i0 + R); i++) { const d = Math.hypot(i - i0, j - j0) / R; if (d < 1) this.v[j * n + i] -= k * (1 - d * d) ** 2; }
    }
    draw(dt, fighters) {
        const q = this.q;
        if (!q || q.t >= q.life || !this.M.pools.includes(q)) { this.hide(); return; }
        const n = CELLS + 1, { h, v } = this, ice = q.kind === 'ice', P = this.g.attributes.position.array, U = this.u;
        q.y0 ??= q.y; U.uK.value = Math.min(1, q.t * 1.6) * Math.min(1, (q.life - q.t) / 3.5); U.uIce.value += ((ice ? 1 : 0) - U.uIce.value) * Math.min(1, dt * 7); U.uR.value = q.r;
        if (!ice) {
            for (const f of fighters) { const p = f.body.position, s = Math.hypot(f.body.velocity.x, f.body.velocity.z); if (f.height < 0.4 && s > 1) this.strike(p.x, p.z, 0.9, s * dt * 3.2); }
            // Two short steps are truer than a long one, and never fly apart.
            for (let s = 0, D = Math.min(dt, 0.05) / 2; s < 2; s++) {
                const c2 = 46 * D, damp = Math.exp(-0.75 * D);
                for (let j = 1; j < CELLS; j++) for (let i = j * n + 1, e = j * n + CELLS; i < e; i++) v[i] = (v[i] + (h[i - 1] + h[i + 1] + h[i - n] + h[i + n] - 4 * h[i]) * c2) * damp;
                for (let i = 0; i < h.length; i++) h[i] = clamp(h[i] + v[i] * D, -0.5, 0.9);
            }
        }
        for (let i = 0, k = 1; i < h.length; i++, k += 3) P[k] = this.lie[i] + Math.max(-0.08, h[i]);
        this.g.attributes.position.needsUpdate = this.g.attributes.aH.needsUpdate = true;
        // The slope of it is all the light needs.
        const N = this.g.attributes.normal.array, w = CELLS / SPAN / 2;
        for (let j = 1; j < CELLS; j++) for (let i = 1; i < CELLS; i++) { const a = j * n + i, x = (h[a - 1] - h[a + 1]) * w, z = (h[a - n] - h[a + n]) * w, l = 1 / Math.sqrt(x * x + z * z + 1); N[a * 3] = x * l; N[a * 3 + 1] = l; N[a * 3 + 2] = z * l; }
        this.g.attributes.normal.needsUpdate = true;
        this.mesh.visible = true;
    }
}
