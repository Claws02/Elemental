// ============================================================
// MATTER — what the Training Arena's elements are made of
// ============================================================
//
// Stone, fire, water and moving air as things that are there: they have a
// place, they fall, lie, burn, dry up, and act on each other. Moves.js and
// Stories.js put them into the world; this file keeps and draws them.
//
//   stones    loose chunks that fly, bounce, roll, lie and sink. One instanced mesh
//   slabs     the pieces of a stone wall
//   flames    tongues of fire on an axis (up for a fire, back along the flight for a
//             fireball), always turned to the camera. One instanced mesh
//   orbs      bodies of water, and the crowns water throws up
//   hoses     water with a length: a whip, a stream, a tendril drawn from a pool
//   pools     puddles, mud, ice and whirlpools lying on the ground
//   gusts     air: nothing to see but what it moves, so it moves all of the above,
//             the grass, the trees and everybody's cloak, and bends the light (Post.lenses)
//
// Fire's shader writes light AND cover (premultiplied), so it keeps its colour in
// daylight, where added light alone goes white. Nothing here is a physics body.
// ============================================================
import { THREE } from '../engine/lib.js';
import { bodyMaterial, sky, surfaceTile, wind } from '../engine/Kit.js';
import { lens } from '../engine/Post.js';
import { Ground } from '../world/Ground.js';
import { get as view, quality } from '../engine/Renderer.js';
import { MATTER } from '../data/training.js';
import { PUFF, Puffs, TRAIL, Trails, tideMaterial, tideShape } from './Bursts.js';

const N = { stone: 200, slab: 72, block: 90, blade: 40, rope: 10, flame: 230, veil: 120, leaf: 70, orb: 90, crown: 10, pool: 20, ice: 150 };
const DUST = 0, MIST = 1, AIR = 2;                              // what a veil is made of
const HOSES = 8, RINGS = 18, SIDES = 7, V = (RINGS + 1) * SIDES;
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color();
const rnd = k => (Math.random() - 0.5) * 2 * k;
const hash = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
const _qb = new THREE.Quaternion();
const COLD = new THREE.Color(1, 1, 1), HOT = new THREE.Color(3.6, 0.72, 0.1);

// A loose stone.
function _rock(detail, seed) { return cutStone(Array.from({ length: 15 }, (_, i) => { const y = 1 - (i + 0.5) / 15 * 2, a = i * 2.4 + seed, r = Math.sqrt(1 - y * y), e = (k) => (hash(i * 3 + k + seed) - 0.5) * 0.5; return [Math.cos(a) * r + e(0), y + e(1), Math.sin(a) * r + e(2), 0.78 + hash(i + seed * 7) * 0.2]; }), detail, seed, 0.21); }
/** Stone as it breaks: a lump cut by flat faces ([x, y, z, how far out]), its edges worn pale, no two faces the same shade. `tone`: how light. */
export function cutStone(planes, detail, seed = 0, tone = 0.2) {
    const P = planes.map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d]; });
    const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), face = [];
    for (let i = 0; i < p.count; i++) {
        _v.fromBufferAttribute(p, i).normalize(); let r = 9, r2 = 9, f = 0;
        P.forEach(([x, y, z, d], k) => { const c = _v.x * x + _v.y * y + _v.z * z, q = c > 0.05 ? d / c : 9; if (q < r) { r2 = r; r = q; f = k; } else if (q < r2) r2 = q; });
        const worn = Math.max(0, 1 - (r2 - r) / (0.09 * r)), n = Math.sin(_v.x * 9 + seed) * Math.sin(_v.y * 8 + seed * 2) * Math.sin(_v.z * 10); r *= 1 - worn * 0.035 + n * 0.02; face.push([f, worn, n]); p.setXYZ(i, _v.x * r, _v.y * r, _v.z * r);
    }
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) { const [f, worn, n] = face[i], l = tone * (0.74 + hash(f * 5 + seed) * 0.5 + n * 0.35) + worn * tone * 0.55 + g.attributes.normal.getY(i) * 0.03, w = hash(f + seed * 3); col.set([l * (1.02 + w * 0.12), l * 0.96, l * (0.88 - w * 0.12)], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}
// A piece of something carved: a block with its edges rounded off and a little chipped, as long as you make it.
function _block() {
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const m = 1 / (Math.abs(_v.x) ** 4 + Math.abs(_v.y) ** 4 + Math.abs(_v.z) ** 4) ** 0.25, n = Math.sin(_v.x * 5.1 + 1) * Math.sin(_v.y * 4.3 + 2) * Math.sin(_v.z * 4.7), k = m * (0.97 + n * 0.07); p.setXYZ(i, _v.x * k, _v.y * k, _v.z * k); }
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i += 3) { const l = 0.2 + g.attributes.normal.getY(i) * 0.04 + hash(i) * 0.055 - Math.max(0, Math.abs(p.getY(i)) - 0.8) * 0.28; for (let j = 0; j < 3; j++) col.set([l * 1.12, l * 0.96, l * 0.78], (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}
// ---- wind you can see: a blade of it, and a rope of it ------------------------------------------------------------
// A blade: an arc in its own x and z, its front edge forward (+z). A rope: a funnel, a metre high, as wide as `r` where it is widest.
function _blade() {
    const U = 18, V = 4, pos = [], uv = [], idx = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U * 2 - 1, v = j / V, a = u * 1.3, r = 1 - v * (0.62 * (1 - u * u) + 0.02); pos.push(Math.sin(a) * r, 0, Math.cos(a) * r - 0.6); uv.push(u, v); }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function _rope() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 22, 12, true).translate(0, 0.5, 0), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const v = p.getY(i), r = 0.24 + 0.3 * v + 0.46 * v * v * v; uv.setXY(i, uv.getX(i), v + 2); p.setXYZ(i, p.getX(i) * r, v, p.getZ(i) * r); }
    return g;
}
const _gale = () => new THREE.ShaderMaterial({
    uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uLow: sky.low },
    vertexShader: /* glsl */`
        uniform float uTime; varying vec2 vQ; varying vec3 vK; varying float vD;
        void main() {
            vQ = uv; vK = instanceColor; vec3 p = position;
            if (uv.y > 1.5) { float v = uv.y - 2.0; p.x += sin(v * 4.0 - uTime * 3.0 + vK.z) * 0.22 * v; p.z += cos(v * 3.4 - uTime * 2.4 + vK.z) * 0.22 * v; }
            vec4 w = instanceMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(instanceMatrix) * vec3(position.x, 0.0, position.z));
            vD = uv.y > 1.5 ? abs(dot(n, normalize(cameraPosition - w.xyz))) : 1.0; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
    fragmentShader: /* glsl */`
        uniform sampler2D uTile; uniform float uTime; uniform vec3 uLow; varying vec2 vQ; varying vec3 vK; varying float vD;
        void main() {
            float al; vec3 col = mix(uLow, vec3(0.9, 1.0, 0.96), 0.72);
            if (vQ.y < 1.5) {
                float t = texture2D(uTile, vec2(vQ.x * 0.5 + vK.z - uTime * 1.3, vQ.y * 0.35)).b - 0.5, ends = 1.0 - pow(abs(vQ.x), 3.0), front = smoothstep(0.2, 0.0, vQ.y);
                al = ends * (front + pow(1.0 - vQ.y, 1.7) * clamp(0.55 + t * 2.4, 0.0, 1.0) * 0.75); col = mix(col, vec3(1.0), front * 0.8);
            } else {
                float v = vQ.y - 2.0, t = texture2D(uTile, vec2(vQ.x * 2.0 + v * 1.4 + uTime * vK.y * 0.9, v * 0.8 - uTime * 0.2)).b - 0.5, t2 = texture2D(uTile, vec2(vQ.x * 4.0 + v * 3.0 + uTime * vK.y * 1.7, v * 2.1)).b - 0.5;
                al = smoothstep(-0.05, 0.4, t + t2 * 0.8 + 0.08) * smoothstep(0.0, 0.4, vD) * smoothstep(1.0, 0.7, v) * smoothstep(0.0, 0.05, v); col = mix(vec3(0.66, 0.58, 0.46), col, smoothstep(0.0, 0.4, v)) + smoothstep(0.12, 0.24, t2) * 0.25;
            }
            al = clamp(al * vK.x, 0.0, 0.96); gl_FragColor = vec4(col * al, al);
        }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
// One upright piece of a wall: split rock, wider at the foot, sheared off at the top. A metre each way, standing on 0.
function _slab() { return cutStone([[1, 0.06, 0.08, 0.5], [-1, 0.09, -0.06, 0.5], [0.05, 0.1, 1, 0.48], [-0.08, 0.12, -1, 0.48], [0.8, 0.1, 0.75, 0.6], [-0.8, 0.12, 0.7, 0.58], [0.7, 0.1, -0.8, 0.6], [0.25, 1, 0.1, 0.44], [-0.5, 0.8, 0.2, 0.55], [0, -1, 0, 0.5]], 6, 11, 0.2).translate(0, 0.5, 0); }

const FLAME = {
    v: /* glsl */`
        attribute vec4 aP, aX; attribute vec2 aH;
        varying vec2 vQ; varying vec3 vD;
        void main() {
            vec4 c = viewMatrix * vec4(aP.xyz, 1.0);
            vec2 ax = (viewMatrix * vec4(aX.xyz, 0.0)).xy;
            float L = length(ax); vec2 d = L > 1e-3 ? ax / L : vec2(0.0, 1.0);
            L = max(L, aP.w * 0.9);                              // seen end on, still a ball of fire
            c.xy += d * (position.y * (L + aP.w * 0.5) - aP.w * 0.5) + vec2(d.y, -d.x) * position.x * aP.w;
            c.z += aP.w * 0.25;
            vQ = vec2(position.x * 2.0, position.y); vD = vec3(aX.w, aH);
            gl_Position = projectionMatrix * c;
        }`,
    f: /* glsl */`
        uniform sampler2D uTile; uniform float uTime;
        varying vec2 vQ; varying vec3 vD;
        void main() {
            float v = vQ.y, s = vD.x;
            float a = texture2D(uTile, vec2(vQ.x * 0.11 + s, v * 0.16 - uTime * 0.42)).b - 0.5, b = texture2D(uTile, vec2(vQ.x * 0.24 - s * 1.7, v * 0.33 - uTime * 0.85)).b - 0.5, g = texture2D(uTile, vec2(vQ.x * 0.5 + s * 3.1, v * 0.55 - uTime * 1.5)).b - 0.5;
            float u = abs(vQ.x + a * 1.9 * v), w = sqrt(clamp(v * 5.0, 0.0, 1.0)) * pow(max(0.0, 1.0 - v), 0.75) * 0.82;
            float f = w - u + (a * 0.7 + b * 1.1 + g * 0.8) * (0.3 + v * 1.25);     // how deep inside the flame: torn, more so toward its tip
            float e = smoothstep(0.0, 0.16, f - smoothstep(0.72, 1.0, v) * 0.8 - smoothstep(0.75, 1.0, abs(vQ.x)) * 0.6);
            if (e < 0.01) discard;
            float hot = clamp(f * 1.35 - v * 0.45 + g * 0.5, 0.0, 1.0) * vD.y;
            vec3 col = mix(vec3(0.74, 0.13, 0.02), vec3(1.0, 0.42, 0.05), smoothstep(0.04, 0.3, hot));
            col = mix(col, vec3(1.0, 0.76, 0.24), smoothstep(0.3, 0.62, hot));
            col = mix(col, vec3(1.0, 0.95, 0.72), smoothstep(0.66, 0.95, hot));
            float k = e * vD.z;
            gl_FragColor = vec4(col * k, k * mix(0.62, 0.9, smoothstep(0.1, 0.5, hot)));
        }`,
};
// What the air carries: dust, mist, or only its own streaks. Drawn along its way like a flame, lit from above, in shreds.
const VEIL = /* glsl */`
        uniform sampler2D uTile; uniform float uTime;
        varying vec2 vQ; varying vec3 vD;
        void main() {
            float v = vQ.y, s = vD.x, k = vD.y;
            vec2 q = vec2(vQ.x, v * 2.0 - 1.0);
            float a = texture2D(uTile, vec2(vQ.x * 0.16 + s, v * 0.2 - uTime * 0.13)).b - 0.5, b = texture2D(uTile, vec2(vQ.x * 0.37 - s * 1.7, v * 0.42 - uTime * 0.3)).b - 0.5;
            float al, lit;
            if (k < 1.5) { float f = 1.0 - dot(q, q) + (a * 1.5 + b * 1.2) * 1.1; al = smoothstep(0.05, 0.75, f) * (k < 0.5 ? 0.62 : 0.55); lit = 0.82 + a * 0.9 + b * 0.5; }
            else { float l = abs(vQ.x + a * 1.2), w = sin(v * 3.1416); al = (smoothstep(0.16, 0.0, abs(l - 0.45)) * 0.75 + smoothstep(0.7, 0.0, l) * 0.22) * w * (0.75 + b * 1.5); lit = 1.0; }
            if (al < 0.01) discard;
            vec3 c = k < 0.5 ? vec3(0.6, 0.49, 0.35) : k < 1.5 ? vec3(0.86, 0.91, 0.94) : vec3(0.94, 0.98, 0.98);
            al *= vD.z;
            gl_FragColor = vec4(c * lit * al, al);
        }`;
// Ice: knocked into facets, no two limbs of it alike. instanceColor = (how much of it is there, how cracked, what: 0 ice · 1 only wet · 2 the clear block).
function _shard() {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const k = 0.95 + 0.22 * hash(Math.round(_v.x * 9) * 7 + Math.round(_v.y * 9) * 13 + Math.round(_v.z * 9) * 31); p.setXYZ(i, _v.x * k, _v.y * (0.94 + k * 0.06), _v.z * k); }
    return g;
}
const _ice = () => new THREE.ShaderMaterial({
    uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir },
    vertexShader: /* glsl */`
        varying vec3 vW, vP, vK;
        void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; vK = instanceColor;
            vP = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceMatrix[0].x; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
        uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun, uDir;
        varying vec3 vW, vP, vK;
        void main() {
            vec3 V = normalize(cameraPosition - vW), n = normalize(cross(dFdx(vW), dFdy(vW)));
            if (dot(n, V) < 0.0) n = -n;
            bool wet = vK.z > 0.5 && vK.z < 1.5;
            vec3 t = texture2D(uTile, vP.xy * 1.7 + vP.z).rgb - 0.5, t2 = texture2D(uTile, wet ? vec2(vP.x * 3.0 + vP.z * 2.0, vP.y * 0.7 + uTime * 0.35) : vP.zy * 2.9).rgb - 0.5;
            n = normalize(n + (wet ? vec3(t2.r, 0.0, t2.g) * 1.3 : vec3(t.r, t2.r, t.g) * 0.5));
            float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 2.0), sun = pow(max(0.0, dot(reflect(-V, n), normalize(uDir))), wet ? 26.0 : 34.0);
            vec3 S = mix(uLow, uHigh, clamp(reflect(-V, n).y * 1.2, 0.0, 1.0)); vec3 col; float a;
            if (wet) { col = S + uSun * sun; a = (0.1 + f * 0.3 + sun * 0.8 + smoothstep(0.1, 0.25, t2.b) * 0.22) * vK.x; }
            else {
                float line = min(abs(t.b), abs(t2.b)), w = 0.004 + vK.y * 0.035, cr = smoothstep(w, w * 0.35, line) * (0.1 + vK.y * 1.1), milk = smoothstep(-0.12, 0.3, t.b + t2.g * 0.6);
                float lit = 0.5 + 0.5 * dot(n, normalize(uDir)); col = mix(vec3(0.2, 0.55, 0.8), vec3(0.78, 0.93, 1.0), clamp(0.1 + milk * 0.45 + f * 0.6, 0.0, 1.0)) * (0.5 + 0.6 * lit) + S * (0.08 + f * 0.25) + uSun * sun * 0.9 + cr;
                a = vK.z > 1.5 ? 0.34 + f * 0.5 + sun + cr * 0.6 + milk * 0.16 : 0.58 + milk * 0.24 + f * 0.35 + sun + cr * 0.5;
                a *= min(1.0, vK.x * 1.6);
            }
            gl_FragColor = vec4(min(col, vec3(1.25)), clamp(a, 0.0, 0.96));
        }`,
    transparent: true, depthWrite: false,
});
// Water: clear in the middle, the sky at its edges, the sun on it. Colours as the screen shows them, like the sky's.
const _water = hose => new THREE.ShaderMaterial({
    uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir },
    vertexShader: /* glsl */`
        ${hose ? 'attribute float aFade;' : ''}
        varying vec3 vN, vW; varying vec2 vF; uniform float uTime;
        void main() {
            vec3 p = position, n = normal; float seed = 0.0; vF = vec2(1.0, 0.0);
            #ifdef USE_INSTANCING
            seed = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z;
            p += n * (sin(p.y * 4.0 + uTime * 11.0 + seed) + sin(p.x * 5.0 - uTime * 9.0) + sin(p.z * 4.5 + uTime * 13.0)) * 0.045;
            mat3 im = mat3(instanceMatrix); n = im * (n / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
            vec4 w = instanceMatrix * vec4(p, 1.0);
            #ifdef USE_INSTANCING_COLOR
            vF = instanceColor.rg;
            #endif
            #else
            vec4 w = vec4(p, 1.0);
            ${hose ? 'vF.x = aFade;' : ''}
            #endif
            vN = normalize(n); vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
        }`,
    fragmentShader: /* glsl */`
        uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun, uDir;
        varying vec3 vN, vW; varying vec2 vF;
        void main() {
            vec3 V = normalize(cameraPosition - vW), n = normalize(vN);
            if (dot(n, V) < 0.0) n = -n;
            vec3 t = texture2D(uTile, vW.xy * 0.5 + vec2(uTime * 0.21, -uTime * 0.34)).rgb - 0.5, t2 = texture2D(uTile, vW.zy * 0.8 - uTime * 0.27).rgb - 0.5;
            n = normalize(n + vec3(t.rg + t2.gr, t2.r).xzy * 0.55);
            float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 2.2);
            vec3 r = reflect(-V, n), S = mix(uLow, uHigh, clamp(r.y * 1.2, 0.0, 1.0));
            vec3 L = normalize(uDir); float back = pow(max(0.0, dot(-V, normalize(L + n * 0.35))), 3.0);                     // the sun behind it lights it through
            vec3 col = mix(vec3(0.01, 0.23, 0.36), vec3(0.08, 0.62, 0.72), clamp(0.38 + n.y * 0.35 + t.b * 1.3, 0.0, 1.0)) + vec3(0.1, 0.55, 0.5) * back * 0.55;
            col = mix(col, S * 1.05 + 0.06, f * 0.7);
            float sun = pow(max(0.0, dot(r, L)), 44.0), vein = smoothstep(0.09, 0.2, t2.b + t.b * 0.6), foam = smoothstep(0.2, 0.34, t.b + t2.b * 0.6 + vF.y * 0.35 - 0.05);
            col += vec3(0.3, 0.8, 0.82) * vein * 0.16 + uSun * sun * 1.2; col = mix(col, vec3(0.94, 0.99, 1.0), foam * (0.4 + vF.y * 0.55));
            gl_FragColor = vec4(col, clamp(0.62 + f * 0.36 + sun + foam * 0.35, 0.0, 0.97) * vF.x);
        }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
// On the ground: instanceColor = (how much of it is there, what: 0 water · 1 mud · 2 ice · 3 sand · 4 molten stone, how fast it turns).
const _ground = () => new THREE.ShaderMaterial({
    uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time, uHigh: sky.high, uLow: sky.low, uSun: sky.sun, uDir: sky.dir },
    vertexShader: /* glsl */`
        varying vec2 vQ; varying vec3 vW, vK; varying float vS;
        void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vQ = position.xz; vW = w.xyz; vK = instanceColor; vS = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
        uniform sampler2D uTile; uniform float uTime; uniform vec3 uHigh, uLow, uSun, uDir;
        varying vec2 vQ; varying vec3 vW, vK; varying float vS;
        void main() {
            float r = length(vQ), k = vK.y;
            float e = (0.8 + (texture2D(uTile, vQ * 0.17 + vS).b - 0.5) * 0.75) * sqrt(vK.x) - r;
            if (e < 0.0) discard;
            float edge = smoothstep(0.0, 0.05, e), turn = abs(vK.z), way = vK.z < 0.0 ? -1.0 : 1.0, c = cos(turn * uTime * 1.6 / (0.35 + r)), s = sin(turn * uTime * 1.6 / (0.35 + r));
            // Turning water is drawn as arms wound inward; still water as slow ripples.
            float a = atan(vQ.y * way, vQ.x), arm = 0.5 + 0.5 * sin(a * 3.0 + log(r + 0.05) * 5.0 + uTime * turn * 4.0);
            vec3 t = texture2D(uTile, turn > 0.0 ? vec2(a * 0.32 + log(r + 0.05) * 0.5 + uTime * turn * 0.22, r * 0.7 + uTime * turn * 0.2) : vW.xz * 0.35 + vec2(uTime * 0.03, 0.0) * step(k, 0.5)).rgb - 0.5;
            vec3 n = normalize(vec3(t.r * 0.9 + vQ.x * turn * 0.7, 1.0, t.g * 0.9 + vQ.y * turn * 0.7)), V = normalize(cameraPosition - vW), R = reflect(-V, n);
            float f = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 3.0), sun = pow(max(0.0, dot(R, normalize(uDir))), 60.0);
            vec3 S = mix(uLow, uHigh, clamp(R.y * 1.3, 0.0, 1.0)), col; float al;
            if (k < 0.5) { float deep = turn * smoothstep(0.9, 0.05, r); col = mix(mix(vec3(0.07, 0.3, 0.38), vec3(0.03, 0.42, 0.55), min(1.0, turn)), S, 0.25 * (1.0 - 0.6 * min(1.0, turn)) + f * 0.7) + uSun * sun; col *= 1.0 - 0.72 * deep; float fm = smoothstep(0.86, 1.06, arm + t.b * 1.9) + smoothstep(0.12, 0.02, e) * 0.6; col = mix(col, vec3(0.9, 0.98, 1.0), min(1.0, turn) * min(1.0, fm) * (0.35 + 0.65 * smoothstep(0.1, 0.5, r))); al = 0.5 + f * 0.4 + turn * 0.34 + sun; }
            else if (k < 1.5) { col = vec3(0.23, 0.16, 0.1) * (0.8 + t.b * 1.6 + arm * turn * 0.5) + S * (0.07 + f * 0.35) + uSun * sun * 0.35; al = 0.93; }
            else if (k < 2.5) { float cr = smoothstep(0.05, 0.0, abs(t.b)); col = mix(vec3(0.3, 0.56, 0.7), vec3(0.84, 0.94, 0.98), clamp(0.3 + t.b * 2.0 + cr * 0.5 + f, 0.0, 1.0)) + uSun * sun; al = 0.72 + cr * 0.2; }
            else if (k > 3.5) { vec3 u = texture2D(uTile, vW.xz * 0.23 + vec2(uTime * 0.012, 0.0)).rgb - 0.5; float cr = smoothstep(0.13, 0.0, abs(u.b + t.b * 0.35)); col = mix(vec3(0.13, 0.08, 0.07) * (1.0 + t.b * 2.0), mix(vec3(0.95, 0.24, 0.03), vec3(1.0, 0.82, 0.3), cr * cr), cr * (0.8 + 0.2 * sin(uTime * 3.0 + vW.x * 2.0))); al = 0.97;  float h = k - 4.0; col = mix(col, mix(vec3(1.0, 0.33, 0.04), vec3(1.0, 0.85, 0.42), smoothstep(-0.1, 0.45, u.b + t.b + h * 0.5 - r * 0.35)), clamp(h * 1.35 - smoothstep(0.55, 1.1, r) * 0.6 + cr * h, 0.0, 1.0)); }
            else { col = vec3(0.56, 0.46, 0.32) * (0.72 + t.b * 1.3 + arm * 0.28) * smoothstep(0.02, 0.5, r); al = 0.95; }      // sand running into a hole
            gl_FragColor = vec4(clamp(col, 0.0, 1.0), al * edge * min(1.0, vK.x * 3.0));
        }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

export class Matter {
    constructor(root) {
        this.root = root;
        this.t = 0;
        const inst = (geo, mat, n, o = {}) => {
            const m = new THREE.InstancedMesh(geo, mat, n);
            m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
            m.count = 0; m.visible = false; m.frustumCulled = false;
            root.add(Object.assign(m, o));
            return m;
        };
        const stone = bodyMaterial({ rim: 0.16, key: '-stone' });
        const crown = new THREE.CylinderGeometry(1, 0.62, 1, 22, 5, true).translate(0, 0.5, 0), cp = crown.attributes.position;
        for (let i = 0; i < cp.count; i++) { const y = cp.getY(i), a = Math.atan2(cp.getZ(i), cp.getX(i)), k = 1 + y * y * 0.35; cp.setXYZ(i, cp.getX(i) * k, y * (0.72 + 0.28 * Math.sin(a * 9 + Math.sin(a * 4) * 2)), cp.getZ(i) * k); }
        crown.computeVertexNormals();
        this.mesh = {
            stone: inst(_rock(4, 3), stone, N.stone, { castShadow: true, receiveShadow: true }),
            slab: inst(_slab(), stone, N.slab, { castShadow: true, receiveShadow: true }),
            block: inst(_block(), stone, N.block, { castShadow: true, receiveShadow: true }),
            blade: inst(_blade(), _gale(), N.blade, { renderOrder: 3 }),
            rope: inst(_rope(), _gale(), N.rope, { renderOrder: 3 }),
            ice: inst(_shard(), _ice(), N.ice, { renderOrder: 2 }),
            pool: inst(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), _ground(), N.pool, { renderOrder: 1 }),
            orb: inst(new THREE.SphereGeometry(1, 16, 12), _water(false), N.orb, { renderOrder: 2 }),
        };
        const leaf = new THREE.BufferGeometry();                                  // folded along its spine
        leaf.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -1.3, 0.62, 0.22, 0, 0, 0, 1.3, 0, 0, -1.3, 0, 0, 1.3, -0.62, 0.22, 0]), 3));
        leaf.computeVertexNormals();
        this.mesh.leaf = inst(leaf, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), N.leaf);
        this.mesh.crown = inst(crown, this.mesh.orb.material, N.crown, { renderOrder: 2 });
        this.flame = this._streams(N.flame, FLAME.f, 3); this.veils = this._streams(N.veil, VEIL, 2); this._hoses(); this.tide = { geo: tideShape(), mat: tideMaterial() }; this.puffs = new Puffs(root); this.trails = new Trails(root);
        this.loose = []; this.fires = []; this.pools = []; this.crowns = []; this.licks = []; this.gusts = []; this.drifts = []; this.leaves = []; this.slashes = []; this.gouts = []; this.roofs = []; this.hoses = new Map();
    }
    get materials() { return [this.flame.material, this.veils.material, this.hose.material, this.puffs.material, this.trails.material, this.tide.mat]; }
    /** The instanced ones compile only as they are: Moves.warm shows each once. */
    get meshes() { return Object.values(this.mesh); }

    // ---- drawn afresh each frame: whoever owns one says where it is ---------------------------------------------

    _put(m, p, q, s, c) {
        if (m.count >= m.instanceMatrix.count) return;
        m.setMatrixAt(m.count, _m.compose(p, q, s));
        m.instanceColor.setXYZ(m.count++, c.r, c.g, c.b);
    }
    /** One as long, high and wide as you like, of any colour (1, 1, 1: the stone's own). */
    rock(p, q, x, y, z, r = 1, g = 1, b = 1) { this._put(this.mesh.stone, p, q, _s.set(x, y, z), _c.setRGB(r, g, b)); }
    block(p, q, x, y, z, r = 1, g = r, b = r) { this._put(this.mesh.block, p, q, _s.set(x, y, z), _c.setRGB(r, g, b)); }
    /** A stone of radius `r`, `hot` 0..1. */
    stone(p, q, r, hot = 0) { this._put(this.mesh.stone, p, q, _s.set(r, r, r), hot ? _c.copy(COLD).lerp(HOT, Math.min(1, hot)) : COLD); }
    slab(p, q, w, h, d, hot = 0) { this._put(this.mesh.slab, p, q, _s.set(w, h, d), hot ? _c.copy(COLD).lerp(HOT, hot * 0.6) : COLD); }
    // Whole matrices, for what is fitted to a limb: earth on it, or ice (`cracked` 0..1; kind 1 only wet, 2 the clear block round it all).
    _fit(m, x, r, g, b) { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, x); m.instanceColor.setXYZ(m.count++, r, g, b); }
    clod(x, c) { this._fit(this.mesh.stone, x, c.r / 0.2, c.g / 0.17, c.b / 0.13); }
    ice(x, k = 1, cracked = 0, kind = 0) { this._fit(this.mesh.ice, x, k, cracked, kind); }
    /** A body of water, drawn out along its flight `v`. */
    orb(p, r, v = null, fade = 1, foam = 0) {
        const L = v ? Math.min(1.9, 1 + v.length() * 0.028) : 1;
        if (v && L > 1.01) _q.setFromUnitVectors(Z, _v.copy(v).normalize()); else _q.identity();
        this._put(this.mesh.orb, p, _q, _s.set(r / Math.sqrt(L), r / Math.sqrt(L), r * L), _c.setRGB(fade, foam, 0));
    }
    /** A tongue of fire from `p` along `ax` (its length is the flame's), `w` wide. `heat` 0..1.3, `a` how much of it there is. */
    fire(p, ax, w, heat = 1, a = 1, seed = 0) { this._stream(this.flame, p, ax, w, heat, a, seed); }
    /** Dust, mist or a streak of wind (DUST, MIST, AIR) lying along `ax` from p. */
    veil(p, ax, w, a = 1, kind = DUST, seed = 0) { this._stream(this.veils, p, ax, w, kind, a, seed); }
    /** A blade of wind at `p`, its edge toward `d`, `r` across, turned `roll` about the way it goes. */
    blade(p, d, r, a = 1, roll = 0) { _qb.setFromUnitVectors(Z, _v.copy(d).normalize()).multiply(_q.setFromAxisAngle(Z, roll)); this._put(this.mesh.blade, p, _qb, _s.set(r, r, r), _c.setRGB(a, 1, roll * 0.16)); }
    /** …let go, `v` m/s, and gone in `secs`: it widens to `grow` times itself. */
    slash(p, d, r, v = 8, { secs = 0.3, roll = 0, grow = 1.8, a = 1 } = {}) { if (this.slashes.length < 40) this.slashes.push({ p: new THREE.Vector3(p.x, p.y, p.z), d: new THREE.Vector3(d.x, d.y || 0, d.z).normalize(), r, v, secs, roll, grow, a, t: 0 }); }
    /** …all round `p`, `n` of them. */
    blast(p, r, n = 8, secs = 0.34) { for (let i = 0; i < n; i++) { const a = (i + Math.random() * 0.5) / n * 6.283; this.slash(p, { x: Math.cos(a), z: Math.sin(a) }, r * 0.34, r * 2.1 / secs * 0.42, { secs: secs * (0.8 + Math.random() * 0.5), roll: (Math.random() - 0.5) * 1.1 }); } }
    /** A rope of wind standing at (x, y, z). */
    rope(x, y, z, r, h, a = 1, way = 1) { this._put(this.mesh.rope, _v.set(x, y, z), _q.identity(), _s.set(r, h, r), _c.setRGB(a, way, x * 0.7)); }
    /** Wind going round (x, z), `r` wide and `h` high, with what it picks up: it takes loose stones and leaves with it. */
    whirl(x, y, z, r, h, a, dt, { kind = DUST, wide = 0.75, n = 14, lift = 1, way = 1 } = {}) {
        for (let i = 0; i < n; i++) {
            const v = (i + 0.5) / n, b = i * 2.4 + way * this.t * (8 - v * 3), q = r * (0.45 + wide * v), k = i % 3 ? kind : AIR, L = q * (k === AIR ? 1.5 : 0.9);
            _w.set(x + Math.cos(b) * q, y + 0.12 + v * h, z + Math.sin(b) * q);
            this.veil(_w, _x.set(-way * Math.sin(b) * L - Math.cos(b) * L * 0.35, 0.25, way * Math.cos(b) * L - Math.sin(b) * L * 0.35), (k === AIR ? 0.3 : 0.55) * (0.6 + r * 0.35), a * (k === AIR ? 0.8 : 1 - v * 0.6), k, i * 0.37);
        }
        for (const L of [this.loose, this.leaves]) for (const c of L) if (!c.to) {
            const dx = x - c.p.x, dz = z - c.p.z, d = Math.hypot(dx, dz);
            if (d > r * 2 || c.p.y > y + h * 1.2) continue;
            const k = (c.r ? 4 / (1 + c.r * 2) : 9) * dt * lift;
            c.v.x += (dx * 6 + way * dz * 9) / (d + 0.3) * k; c.v.z += (dz * 6 - way * dx * 9) / (d + 0.3) * k; c.v.y += 7 * k; c.down = false;
        }
    }
    /** One standing up, flickering, leaning with the wind there. */
    stand(x, y, z, h, w, heat = 1, a = 1, seed = 0) {
        const g = this.windAt(x, z, _w), f = 0.86 + 0.2 * Math.sin(this.t * 13 + seed * 40) + 0.1 * Math.sin(this.t * 23 + seed * 71);
        this.fire(_v.set(x, y, z), _x.set(g.x * 0.12 + Math.sin(this.t * 3 + seed * 20) * 0.08 * h, h * f, g.z * 0.12 + Math.cos(this.t * 2.6 + seed * 31) * 0.08 * h), w, heat, a, seed);
    }
    /** Water with a length: `at(u, k, out)` along it 0..1, `w(u, k)` how thick; over `secs`, or while asked for each frame by the same key. */
    tube(key, secs, at, w) { if (this.hoses.size >= HOSES && !this.hoses.has(key)) this.hoses.delete(this.hoses.keys().next().value); const h = this.hoses.get(key); if (h) Object.assign(h, { at, w, seen: 0 }); else this.hoses.set(key, { t: 0, secs, at, w, seen: 0 }); }

    // ---- put into the world, and left there -----------------------------------------------------------------------

    /** A loose stone. `to`: a function giving where it is pulled, for `pull` s; then it's gone (whoever pulled it has it). */
    chunk(p, v, r, o = {}) {
        if (this.loose.length > 120) this.loose.splice(this.loose.findIndex(c => !c.to), 1);
        const c = { p: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(v.x, v.y, v.z), r, q: new THREE.Quaternion().random(), ax: new THREE.Vector3(rnd(1), rnd(1), rnd(1)).normalize(), w: 4 + Math.random() * 8, t: 0, rest: MATTER.rest * (0.7 + Math.random() * 0.6), hot: 0, down: false, from: new THREE.Vector3(p.x, p.y, p.z), pull: 0.12, ...o };
        this.loose.push(c);
        return c;
    }
    /** `n` pieces of something broken at `p`, thrown up to `sp` m/s, more along `dir`. */
    shatter(p, n, r, sp, dir = null, hot = 0, o = {}) {
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = 0.35 + Math.random() * 0.65; this.chunk({ x: p.x + rnd(r), y: p.y + rnd(r * 0.5), z: p.z + rnd(r) }, { x: Math.cos(a) * sp * u + (dir ? dir.x * sp * 0.6 : 0), y: sp * (0.4 + Math.random() * 0.7), z: Math.sin(a) * sp * u + (dir ? dir.z * sp * 0.6 : 0) }, r * (0.3 + Math.random() * 0.45), { hot, ...o }); }
    }
    /** Fire left burning on the ground, `r` across. On water it only hisses. → false if it went out at once */
    burn(x, z, r, secs = MATTER.ember, k = 1) {
        const w = this.poolAt(x, z);
        if (Ground.water(x, z) || (w && w.kind !== 'mud')) { if (w && w.kind !== 'lava') w.t += w.life * 0.4; return false; }
        if (this.fires.length > 12) this.fires.shift();
        this.fires.push({ x, y: Ground.height(x, z), z, r, t: 0, life: secs * (0.8 + Math.random() * 0.4), k, n: Math.max(2, Math.min(7, Math.round(r * 4))), s: Math.random() });
        return true;
    }
    /** A puddle ('water'), 'mud', 'ice' or 'sand'. Water on water runs together. */
    pool(x, z, r, { kind = 'water', secs = MATTER.puddle, turn = 0, hot = 0, apart = false, flat = false, rise = 0 } = {}) {
        const was = !turn && !apart && this.pools.find(p => p.kind === kind && !p.turn && !p.flood && Math.hypot(p.x - x, p.z - z) < p.r * 0.7);
        if (was) { was.r = Math.min(3.2, Math.hypot(was.r, r * 0.6)); was.t = Math.min(was.t, 0.4); return was; }
        if (this.pools.length >= N.pool) this.pools.splice(this.pools.findIndex(p => !p.turn && !p.flood), 1);
        const p = { x, y: Math.max(Ground.height(x, z), Ground.water(x, z)?.level ?? -99) + rise, z, r, kind, turn, hot, flat, t: 0, life: secs };
        this.pools.push(p);
        return p;
    }
    poolAt(x, z) { return this.pools.find(p => Math.hypot(p.x - x, p.z - z) < p.r * 0.8 && p.t < p.life) || null; }
    /** Water thrown: `n` bodies of it out of `p`, `sp` m/s, that draw out as they fly, break up, and splash where they come down. */
    gout(p, n, r, sp, dir = null, up = 1) {
        for (let i = 0, a0 = Math.random() * 6.283; i < n * 1.4 && this.gouts.length < 56; i++) { const a = a0 + (i + Math.random() * 0.7) / n * 6.283, u = 0.35 + Math.random() * 0.8; this.gouts.push({ p: new THREE.Vector3(p.x + Math.cos(a) * r * 0.4, p.y + rnd(r * 0.3), p.z + Math.sin(a) * r * 0.4), v: new THREE.Vector3(Math.cos(a) * sp * u + (dir ? dir.x * sp * 0.55 : 0), sp * (0.45 + Math.random() * 0.75) * up, Math.sin(a) * sp * u + (dir ? dir.z * sp * 0.55 : 0)), r: r * (0.16 + Math.random() ** 2 * 0.6), t: 0 }); }
    }
    /** Water thrown up in a ring. */
    crown(p, r, h, secs = 0.55) { if (this.crowns.length >= N.crown) this.crowns.shift(); this.crowns.push({ x: p.x, y: p.y, z: p.z, r, h, t: 0, secs }); }
    /** Fire on the move: it rushes out, slows, swells and goes out. */
    /** A shred of dust, mist or wind on its way. */
    drift(p, v, w, secs = 0.6, kind = DUST, a = 1) { if (this.drifts.length < 90 * (quality.fx ?? 1)) this.drifts.push({ p: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(v.x, v.y, v.z), w, t: 0, secs, kind, a, s: Math.random() }); }
    /** A leaf off the ground (or down from a tree), into the wind. */
    leaf(p, v) {
        if (this.leaves.length >= N.leaf) this.leaves.shift();
        this.leaves.push({ p: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(v.x, v.y, v.z), s: Math.random() * 6.283, t: 0, life: 7 + Math.random() * 4, down: false, c: [0x7d9a45, 0xb98f3c, 0x9a5a2c, 0x5f8a3e][Math.random() * 4 | 0], k: 0.11 + Math.random() * 0.07 });
    }
    lick(p, v, w, secs = 0.4, heat = 1) { if (this.licks.length < 90) this.licks.push({ p: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(v.x, v.y, v.z), w, t: 0, secs, heat, s: Math.random() }); }

    // ---- air ------------------------------------------------------------------------------------------------------

    /** Air moving at `p`, `r` across, `k` m/s: along `d`, or outward. It reaches everything loose. */
    gust(p, r, k, d = null, fighters = []) {
        this.gusts.push({ x: p.x, z: p.z, r, k, d: d ? { x: d.x, z: d.z } : null, t: 0 });
        if (this.gusts.length > 8) this.gusts.shift();
        wind.blast.value.set(p.x, p.z, r * 1.5, Math.min(1.6, k * 0.12)); this.blastT = 0;
        let moved = 0;
        for (const c of this.loose) { if (c.to) continue; const f = this._from(this.gusts[this.gusts.length - 1], c.p.x, c.p.z, _v); if (!f) continue; const m = k * f * MATTER.gust.stone / (0.4 + c.r * 3); c.v.x += _v.x * m; c.v.z += _v.z * m; c.v.y += m * 0.45; c.down = false; moved++; }
        const G = this.gusts[this.gusts.length - 1], push = Math.abs(k), y0 = Ground.height(p.x, p.z), low = !p.y || p.y - y0 < 2.6;
        for (const c of this.leaves) { const f = this._from(G, c.p.x, c.p.z, _v); if (f) { c.v.x += _v.x * k * f * 1.3; c.v.z += _v.z * k * f * 1.3; c.v.y += push * f * 0.55; c.down = false; moved++; } }
        // What it picks up as it goes over: dust, and the odd leaf; and its own streaks.
        for (let i = 0, n = Math.min(16, Math.round(3 + r * 2.4)); i < n; i++) {
            const b = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r * 0.8, x = p.x + Math.cos(b) * q, z = p.z + Math.sin(b) * q, u = d ? d.x : Math.cos(b), w = d ? d.z : Math.sin(b), s = k * (0.7 + Math.random() * 0.7), h = Ground.height(x, z);
            if (low) this.drift({ x, y: h + 0.15 + Math.random() * 0.25, z }, _x.set(u * s, 0.3 + Math.random() * 0.5, w * s), 0.45 + Math.random() * 0.25 + r * 0.08, 0.55 + Math.random() * 0.4, Ground.water(x, z) ? MIST : DUST, Math.min(1, 0.35 + push * 0.09));
            if (i % 2) this.drift({ x, y: (p.y || h + 1) + rnd(0.8), z }, _x.set(u * s * 1.7, rnd(0.6), w * s * 1.7), 0.2 + r * 0.05, 0.3, AIR, Math.min(1, push * 0.13));
            if (low && i % 3 === 0) this.leaf({ x, y: h + 0.1, z }, _x.set(u * s * 0.9 + rnd(1), 1.5 + Math.random() * 2.5, w * s * 0.9 + rnd(1)));
        }
        for (const q of this.fires) if (this._from(this.gusts[this.gusts.length - 1], q.x, q.z, _v) > 0.2) { if (k > 6 && q.r < 0.8) q.t = Math.max(q.t, q.life - 0.25); else q.k = Math.min(1.6, q.k + 0.35); moved++; }       // a breath feeds a fire; a blast puts a small one out
        for (const f of fighters) {
            const b = f.body.position, on = this._from(this.gusts[this.gusts.length - 1], b.x, b.z, _v), cl = f.cloth;
            if (on && cl) { for (let i = 1; i < cl.v.length; i++) cl.v[i] += on * k * MATTER.gust.cloth * 0.12 * (0.5 + i / cl.v.length); cl.sideV += rnd(k * 0.4) * on; moved++; }
        }
        return moved;
    }
    // How much of gust g is at (x, z), 0..1, and which way (into out).
    _from(g, x, z, out) {
        const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), f = 1 - d / (g.r * 1.15);
        if (f <= 0) return 0;
        if (g.d) out.set(g.d.x, 0, g.d.z); else out.set(dx / (d || 1), 0, dz / (d || 1));
        return Math.min(1, f * 1.6);
    }
    windAt(x, z, out) {
        let sx = 0, sz = 0;
        for (const g of this.gusts) { const f = this._from(g, x, z, _y); if (f) { const k = f * g.k * (1 - g.t / MATTER.gust.secs); sx += _y.x * k; sz += _y.z * k; } }
        return out.set(sx, 0, sz);
    }

    // ---- how it is all drawn ----------------------------------------------------------------------------------------

    // Drawn along an axis, facing the camera: flames, and what the wind carries.
    _streams(n, fragmentShader, order) {
        const g = new THREE.InstancedBufferGeometry(), a = { aP: new Float32Array(n * 4), aX: new Float32Array(n * 4), aH: new Float32Array(n * 2) };
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
        for (const [k, w] of [['aP', 4], ['aX', 4], ['aH', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a[k], w).setUsage(THREE.DynamicDrawUsage));
        g.instanceCount = 0;
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
            uniforms: { uTile: { value: surfaceTile() }, uTime: wind.time }, vertexShader: FLAME.v, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        }));
        m.frustumCulled = false; m.renderOrder = order; m.visible = false;
        this.root.add(m);
        return Object.assign(m, { a, n: 0, most: n });
    }
    _stream(m, p, ax, w, x, a, seed) {
        const i = m.n;
        if (i >= m.most * Math.max(0.5, quality.fx ?? 1) || a < 0.02) return;              // the quality ladder thins them: overdraw is a phone's limit
        m.n++;
        const F = m.a;
        F.aP[i * 4] = p.x; F.aP[i * 4 + 1] = p.y; F.aP[i * 4 + 2] = p.z; F.aP[i * 4 + 3] = w;
        F.aX[i * 4] = ax.x; F.aX[i * 4 + 1] = ax.y; F.aX[i * 4 + 2] = ax.z; F.aX[i * 4 + 3] = seed;
        F.aH[i * 2] = x; F.aH[i * 2 + 1] = a;
    }
    _hoses() {
        const g = new THREE.BufferGeometry(), idx = [];
        this.ha = { position: new Float32Array(HOSES * V * 3), normal: new Float32Array(HOSES * V * 3), aFade: new Float32Array(HOSES * V) };
        for (const [k, w] of [['position', 3], ['normal', 3], ['aFade', 1]]) g.setAttribute(k, new THREE.BufferAttribute(this.ha[k], w).setUsage(THREE.DynamicDrawUsage));
        for (let h = 0; h < HOSES; h++) for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = h * V + i * SIDES + j, b = h * V + i * SIDES + (j + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
        g.setIndex(idx);
        this.hose = new THREE.Mesh(g, _water(true));
        this.hose.frustumCulled = false; this.hose.renderOrder = 2; this.hose.visible = false;
        this.root.add(this.hose);
    }
    _drawHoses(dt) {
        let n = 0;
        for (const [key, h] of this.hoses) {
            h.t += dt;
            if (h.t >= h.secs || h.seen++ > 1 && h.secs > 100) { this.hoses.delete(key); continue; }
            const k = Math.min(1, h.t / h.secs), A = this.ha;
            for (let i = 0; i <= RINGS; i++) {
                const u = i / RINGS;
                h.at(u, k, _v); h.at(Math.min(1, u + 0.03), k, _x); h.at(Math.max(0, u - 0.03), k, _y);
                _x.sub(_y); if (_x.lengthSq() < 1e-8) _x.set(0, 0.01, 0); _x.normalize();
                _y.crossVectors(_x, Math.abs(_x.y) > 0.9 ? Z : UP).normalize(); _w.crossVectors(_x, _y);
                const r = Math.max(0.004, h.w(u, k) * (1 + Math.sin(u * 17 - this.t * 26) * 0.13 + Math.sin(u * 31 + this.t * 17) * 0.07));
                for (let j = 0; j < SIDES; j++) {
                    const a = j / SIDES * 6.283, c = Math.cos(a), s = Math.sin(a), o = n * V + i * SIDES + j;
                    const nx = _y.x * c + _w.x * s, ny = _y.y * c + _w.y * s, nz = _y.z * c + _w.z * s;
                    A.position[o * 3] = _v.x + nx * r; A.position[o * 3 + 1] = _v.y + ny * r; A.position[o * 3 + 2] = _v.z + nz * r;
                    A.normal[o * 3] = nx; A.normal[o * 3 + 1] = ny; A.normal[o * 3 + 2] = nz; A.aFade[o] = Math.min(1, (1 - k) * 4);
                }
            }
            n++;
        }
        this.hose.visible = n > 0;
        this.hose.geometry.setDrawRange(0, n * RINGS * SIDES * 6);
        if (n) for (const k in this.ha) this.hose.geometry.attributes[k].needsUpdate = true;
    }

    // ---- per frame ------------------------------------------------------------------------------------------------------

    /** Before anyone draws. */
    begin() { for (const m of this.meshes) m.count = 0; this.flame.n = this.veils.n = 0; }
    /** After everyone has: move what's loose, and send it all to the GPU. */
    end(dt, feet = []) {
        this.t += dt;
        this.blastT = (this.blastT ?? 1) + dt; wind.blast.value.w *= Math.exp(-4 * dt);
        this.gusts = this.gusts.filter(g => (g.t += dt) < MATTER.gust.secs);
        this._stones(dt, feet); this._fires(dt); this._carried(dt); this._pools(dt);
        for (const c of this.crowns) { c.t += dt; const k = c.t / c.secs; if (k < 1) this._put(this.mesh.crown, _v.set(c.x, c.y - 0.05, c.z), _q.identity(), _s.set(c.r * (0.35 + 0.65 * Math.sqrt(k)), Math.max(0.02, c.h * Math.sin(Math.min(1, k * 1.05 + 0.08) * Math.PI)), c.r * (0.35 + 0.65 * Math.sqrt(k))), _c.setRGB(Math.min(1, (1 - k) * 2), 0.45, 0)); }
        this.crowns = this.crowns.filter(c => c.t < c.secs);
        this._drawHoses(dt); this.puffs.draw(dt); this.trails.draw(dt);
        for (const m of this.meshes) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
        for (const m of [this.flame, this.veils]) { m.visible = m.n > 0; m.geometry.instanceCount = m.n; if (m.n) for (const k in m.a) m.geometry.attributes[k].needsUpdate = true; }
    }
    _stones(dt, feet) {
        for (const c of this.loose) {
            c.t += dt;
            if (c.down && c.p.y > Ground.height(c.p.x, c.p.z) + c.r + 0.5 && !this.floor?.(this.roofs, c.p)) { c.down = false; c.v.set(0, 0, 0); }
            if (c.to) {                                          // pulled by someone: up out of the ground and into the hand
                const k = Math.min(1, c.t / c.pull), to = c.to();
                c.p.set(c.from.x + (to.x - c.from.x) * k * k, c.from.y + (to.y - c.from.y) * k + Math.sin(k * Math.PI) * 0.35, c.from.z + (to.z - c.from.z) * k * k);
                c.q.multiply(_q.setFromAxisAngle(c.ax, c.w * dt));
                this._loose(c, c.p, c.r * Math.min(1, 0.5 + k));
                continue;
            }
            if (!c.down) {
                c.v.y -= MATTER.gravity * dt;
                c.p.addScaledVector(c.v, dt);
                c.q.multiply(_q.setFromAxisAngle(c.ax, c.w * dt));
                const y = (this.roofs.length && this.floor(this.roofs, c.p) || Ground.height(c.p.x, c.p.z)) + c.r * 0.55;
                if (c.p.y < y) {
                    c.p.y = y;
                    const wet = this.poolAt(c.p.x, c.p.z);
                    if (c.v.y < -1.2 && !(wet && wet.kind === 'mud')) { c.v.y *= -MATTER.bounce; c.v.x *= 0.62; c.v.z *= 0.62; }
                    else { c.v.y = 0; const f = Math.exp(-MATTER.roll * (wet?.kind === 'ice' ? 0.2 : 1) * dt); c.v.x *= f; c.v.z *= f; c.w = Math.hypot(c.v.x, c.v.z) / c.r * 0.8; if (Math.hypot(c.v.x, c.v.z) > 0.05) c.ax.set(c.v.z, 0, -c.v.x).normalize(); if (c.v.x ** 2 + c.v.z ** 2 < 0.04) c.down = true; }
                    if (wet && wet.kind === 'water') c.hot *= Math.exp(-9 * dt);
                }
            } else for (const f of feet) { const dx = c.p.x - f.x, dz = c.p.z - f.z, d = dx * dx + dz * dz; if (d < 0.25 && f.v > 1.5) { const l = Math.sqrt(d) || 1; c.v.set(dx / l * f.v * 0.5, 1.2, dz / l * f.v * 0.5); c.down = false; } }       // walked into: kicked
            c.hot = Math.max(0, c.hot - dt * 0.45);
            const out = Math.max(0, (c.t - c.rest) / 0.7);
            this._loose(c, _w.copy(c.p).setY(c.p.y - out * c.r * 1.8), c.r * (c.ice ? 1 - 0.5 * Math.min(1, c.t / c.rest) : 1));
            if (c.ice && out >= 1) this.pool(c.p.x, c.p.z, 0.22, { secs: 4 });
        }
        this.loose = this.loose.filter(c => c.to ? c.t < c.pull : c.t < c.rest + 0.7);
    }
    // What a loose piece is made of: stone, stone with a colour (clay), or ice, which melts as it lies.
    _loose(c, p, r) { if (c.ice) this.ice(_m.compose(p, c.q, _s.set(r * 0.55, r * 1.7, r * 0.5)), 1, 0.2); else if (c.tint) this.clod(_m.compose(p, c.q, _s.set(r, r * 0.6, r)), c.tint); else this.stone(p, c.q, r, c.hot); }
    _fires(dt) {
        for (const q of this.fires) {
            q.t += dt;
            const wet = this.poolAt(q.x, q.z);
            if (wet && wet.kind !== 'mud' && q.t < q.life - 0.2) { q.t = q.life - 0.2; this.onDoused?.(q); }
            const a = Math.min(1, q.t * 8) * Math.min(1, (q.life - q.t) * 1.4);
            for (let i = 0; i < q.n; i++) { const b = i * 2.4 + q.s * 9, r = i ? q.r * (0.35 + 0.6 * hash(i + q.s)) : 0; this.stand(q.x + Math.cos(b) * r, q.y, q.z + Math.sin(b) * r, (0.75 - 0.35 * r / (q.r || 1)) * (0.5 + 0.5 * a) * q.k * Math.min(1.5, 0.6 + q.r), 0.5 * q.k * Math.min(1.3, 0.6 + q.r * 0.6), 0.9, a, hash(i * 3 + q.s)); }
        }
        this.fires = this.fires.filter(q => q.t < q.life);
        for (const l of this.licks) {
            l.t += dt;
            const k = l.t / l.secs, f = Math.exp(-2.6 * dt);
            l.v.multiplyScalar(f); l.v.y += 3.4 * dt;
            l.p.addScaledVector(l.v, dt);
            const y = Ground.height(l.p.x, l.p.z) + 0.15; if (l.p.y < y) { l.p.y = y; l.v.y = Math.abs(l.v.y) * 0.3; }
            if (k < 1) this.fire(l.p, _x.copy(l.v).multiplyScalar(-0.07).setY(-l.v.y * 0.05 + 0.25 * k + 0.12), l.w * (0.5 + k * 0.9), l.heat * (1.15 - k * 0.8), Math.min(1, (1 - k) * 1.8), l.s);
        }
        this.licks = this.licks.filter(l => l.t < l.secs);
    }
    // On the wind: shreds thin and spread as they slow; leaves turn over and over, and lie where they come down.
    _carried(dt) {
        for (const l of this.drifts) {
            l.t += dt;
            const k = l.t / l.secs, f = Math.exp(-(l.kind === AIR ? 1.5 : 3) * dt);
            l.v.multiplyScalar(f); l.p.addScaledVector(l.v, dt);
            if (k < 1) this.veil(l.p, _x.copy(l.v).multiplyScalar(l.kind === AIR ? 0.13 : 0.09), l.w * (0.7 + k * (l.kind === AIR ? 0.2 : 1.5)), l.a * Math.min(1, k * 8) * (1 - k), l.kind, l.s);
        }
        this.drifts = this.drifts.filter(l => l.t < l.secs);
        for (const s of this.slashes) { s.t += dt; const k = s.t / s.secs; if (k >= 1) continue; s.p.addScaledVector(s.d, s.v * (1 - k * 0.6) * dt); this.blade(s.p, s.d, s.r * (1 + (s.grow - 1) * k), s.a * (1 - k * k), s.roll); }
        this.slashes = this.slashes.filter(s => s.t < s.secs);
        for (const g of this.gouts) {
            g.t += dt; g.v.y -= MATTER.gravity * dt; g.p.addScaledVector(g.v, dt); g.r *= Math.exp(-0.9 * dt);
            const y = Ground.height(g.p.x, g.p.z), L = 1 + Math.min(0.9, g.v.length() * 0.09) + 0.22 * Math.sin(g.t * 26 + g.r * 90);
            if (g.p.y < y + g.r * 0.4) { g.t = 9; if (g.r > 0.12) { this.crown({ x: g.p.x, y, z: g.p.z }, g.r * 2.2, g.r * 1.7, 0.32); this.pool(g.p.x, g.p.z, g.r * 1.9, { secs: 5 }); } continue; }
            _q.setFromUnitVectors(Z, _v.copy(g.v).normalize()); const c = Math.min(1, Math.max(0, _v.copy(g.p).distanceTo(view().camera.position) - 1.6) / 3), r = g.r * c / Math.sqrt(L); if (c > 0.05) this._put(this.mesh.orb, g.p, _q, _s.set(r, r, g.r * c * L), _c.setRGB(1, 0.25, 0));     // (not across the lens)
        }
        this.gouts = this.gouts.filter(g => g.t < 3);
        for (const c of this.leaves) {
            c.t += dt;
            if (!c.down) {
                const f = Math.exp(-1.5 * dt), g = Ground.height(c.p.x, c.p.z) + 0.03, a = this.t * 7 + c.s;
                c.v.x = c.v.x * f + Math.sin(a) * 4 * dt; c.v.z = c.v.z * f + Math.cos(a * 0.8) * 4 * dt; c.v.y = c.v.y * f - 3.6 * dt;
                c.p.addScaledVector(c.v, dt);
                if (c.p.y < g) { c.p.y = g; c.v.multiplyScalar(0.3); if (Math.hypot(c.v.x, c.v.z) < 0.6) { c.down = true; c.v.set(0, 0, 0); } }
                _q.setFromAxisAngle(_y.set(Math.sin(c.s), 0.6, Math.cos(c.s)).normalize(), a * 1.4);
            } else _q.setFromAxisAngle(UP, c.s);
            this._put(this.mesh.leaf, c.p, _q, _s.setScalar(c.k * Math.min(1, (c.life - c.t) * 2)), _c.setHex(c.c));
        }
        this.leaves = this.leaves.filter(c => c.t < c.life);
    }
    _pools(dt) {
        for (const p of this.pools) {
            p.t += dt;
            const k = Math.min(1, p.t * 4) * Math.min(1, (p.life - p.t) / (p.turn ? 0.4 : p.life * 0.4)), e = 0.5;
            if (k <= 0 || p.flood) continue;                               // (a flood is drawn by itself: GreatLook.js)
            _y.set(Ground.height(p.x - e, p.z) - Ground.height(p.x + e, p.z), 1, Ground.height(p.x, p.z - e) - Ground.height(p.x, p.z + e)).normalize(); if (p.flat) _y.set(0, 1, 0);
            this._put(this.mesh.pool, _v.set(p.x, p.y + 0.045, p.z), _q.setFromUnitVectors(UP, _y), _s.set(p.r * 1.25, 1, p.r * 1.25), _c.setRGB(k, { water: 0, mud: 1, ice: 2, sand: 3, lava: 4 + (p.hot ? 0.9 * Math.exp(-p.t / p.hot) : 0) }[p.kind], p.turn));
        }
        this.pools = this.pools.filter(p => p.t < p.life);
    }
    /** What there is now, for the probe. */
    get count() { return { stones: this.loose.length, fires: this.fires.length, licks: this.licks.length, pools: this.pools.length, crowns: this.crowns.length, drifts: this.drifts.length, leaves: this.leaves.length, hoses: this.hoses.size, gusts: this.gusts.length }; }
    clear() { for (const k of ['loose', 'fires', 'pools', 'crowns', 'licks', 'gusts', 'drifts', 'leaves', 'slashes', 'gouts']) this[k] = []; this.hoses.clear(); this.puffs.clear(); this.trails.clear(); wind.blast.value.w = 0; }
    dispose() {
        this.clear(); this.tide.geo.dispose(); this.tide.mat.dispose(); this.puffs.dispose(); this.trails.dispose();
        for (const m of [...this.meshes, this.flame, this.veils, this.hose]) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); }
    }
}
export { lens, DUST, MIST, AIR, PUFF, TRAIL };
