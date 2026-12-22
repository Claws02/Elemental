// ============================================================
// KIT — every model in Elemental is built in code with this
// ============================================================
//
// Adapted from Hundred Block Dash's src/engine/CityKit.js (commit 2b56ae8).
// The accumulator is the same; what changed is the world it builds.
//
// THE DRAW-CALL RULE carries over unchanged. A model is at most one mesh per layer
// however much detail it carries:
//
//   body   stone, wood, cloth, skin: vertex-coloured, lit, casts shadows
//   sheen  water, ice, crystal, metal: the same, but smooth and metallic
//   glow   runes, embers, elemental light: vertex-coloured, unlit
//   leaf   foliage and hanging cloth: the body's look, swaying in the wind (the
//          vertex shader moves it; only models that have any pay for the call)
//
// Surface, all in the one body shader (_dress): a tiny procedural tile (TILE)
// laid on the dominant axis breaks up flat colour and tilts the light a little,
// and an upright surface seen edge-on catches a soft rim of sky. Corners,
// undersides and the foot of anything standing on the ground are darkened, and
// tops warmed, once, into the vertex colours (_bake): no cost per frame.
//
// Colour lives in the vertices, so one material per layer is shared by every
// model in the world. Detail costs triangles, which phones have plenty of,
// and never draw calls, which they do not.
//
// Two exceptions, both deliberate:
//   - a model that must break apart is built as one Kit per PIECE (a plank,
//     a wall block), because each piece becomes its own physics body;
//   - a model whose material animates (a rock that highlights when Earth is
//     selected) gets its own material via `build({ own: true })`.
// ============================================================

import { THREE } from './lib.js';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export function seeded(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** A translation (and optional rotation / scale) as a matrix. */
export function at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
        _q.setFromEuler(_e.set(rx, ry, rz)).clone(), new THREE.Vector3(sx, sy, sz));
}

// Colours are authored in sRGB (what a colour picker shows) and stored in the
// vertices as linear. three.js r152+ does the conversion itself: with colour
// management on (the default), `new THREE.Color(0xffb347)` already holds the
// linear value, so the vertices get exactly that. Hundred Block Dash (r128)
// renders linear-out and authors to suit; Elemental does it the correct way so
// lighting and fog blend the way they look in the palette.
const _linCache = new Map();
function _lin(col) {
    if (col.isColor) return col;
    let c = _linCache.get(col);
    if (!c) { c = new THREE.Color(col); _linCache.set(col, c); }
    return c;
}

// The wind: a clock every swaying thing shares (Renderer.render moves it on), and how hard it blows.
/** The sky's colours now, as the screen shows them (sRGB): the water reflects them. Renderer keeps them; the editor's stay at day. */
export const sky = { high: { value: new THREE.Color().setHex(0x6f8fb0, THREE.LinearSRGBColorSpace) }, low: { value: new THREE.Color().setHex(0xd9c7a8, THREE.LinearSRGBColorSpace) }, sun: { value: new THREE.Color().setHex(0xffe2b8, THREE.LinearSRGBColorSpace) }, dir: { value: new THREE.Vector3(0.45, 0.8, 0.32) } };
export const wind = { time: { value: 0 }, force: { value: 1 }, hero: { value: new THREE.Vector3() } };

// ---- the surface tile -----------------------------------------------------------------------
// 64×64, tiling: rg = a small tilt of the normal, b = lightness. Shared by stone, wood, cloth and ground alike.
let _tile = null;
export function surfaceTile() {
    if (_tile) return _tile;
    const N = 64, h = new Float32Array(N * N);
    // Tiling value noise, four octaves, plus short grain strokes.
    for (let o = 0, f = 4, a = 0.5; o < 4; o++, f *= 2, a *= 0.55) {
        const g = i => seeded(o * 91.7 + ((i % (f * f)) + f * f) % (f * f));
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
            const su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv), q = (a2, b) => g((a2 % f) + (b % f) * f);
            h[y * N + x] += a * ((q(i, j) * (1 - su) + q(i + 1, j) * su) * (1 - sv) + (q(i, j + 1) * (1 - su) + q(i + 1, j + 1) * su) * sv);
        }
    }
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    const H = (x, y) => h[((y + N) % N) * N + (x + N) % N];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = (y * N + x) * 4;
        img.data[k] = Math.max(0, Math.min(255, 128 + (H(x + 1, y) - H(x - 1, y)) * 420));
        img.data[k + 1] = Math.max(0, Math.min(255, 128 + (H(x, y + 1) - H(x, y - 1)) * 420));
        img.data[k + 2] = Math.max(0, Math.min(255, 128 + (H(x, y) - 0.52) * 250));
        img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    _tile = new THREE.CanvasTexture(c);
    _tile.wrapS = _tile.wrapT = THREE.RepeatWrapping;
    _tile.generateMipmaps = true;
    _tile.minFilter = THREE.LinearMipmapLinearFilter;
    return _tile;
}

const _sway = blade => /* glsl */`
{   // Foliage and cloth on the wind: phase from where it stands, so a wood doesn't move as one.
    vec4 swayW = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    swayW = instanceMatrix * swayW;
    #endif
    swayW = modelMatrix * swayW;
    float swayP = swayW.x * 0.35 + swayW.z * 0.28;
    float swayK = ${blade ? 'position.y * position.y * 4.5' : '1.0'};${blade ? `
    vec2 away = swayW.xz - uHero.xz; float near = exp(-dot(away, away) * 2.2) * position.y;
    transformed.y -= near * 0.7;` : ''}
    transformed.x += swayK * (sin(uWind * 1.3 + swayP) * 0.055 + sin(uWind * 3.1 + swayP * 3.0 + swayW.y) * 0.02) * uGust;
    transformed.z += swayK * (cos(uWind * 1.1 + swayP * 1.2) * 0.045 + sin(uWind * 3.7 + swayP * 2.4 + swayW.y) * 0.02) * uGust;
}`;

/**
 * Give a lit material the kit's surface (tile, rim) and, with `sway`, the wind. `also(shader)` patches further
 * (world/Skin.js). Cloning a material drops onBeforeCompile, so copies are made with bodyMaterial(), not clone().
 */
export function dress(mat, { sway = false, rim = 0.1, tile = true, also = null, key = '' } = {}) {
    mat.onBeforeCompile = shader => {
        shader.uniforms.uTile = { value: surfaceTile() };
        shader.uniforms.uWind = wind.time;
        shader.uniforms.uGust = wind.force;
        shader.uniforms.uHero = wind.hero;
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
uniform float uWind, uGust; uniform vec3 uHero;
varying vec3 vKitP, vKitN;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
vKitP = position; vKitN = normal;${sway ? _sway(sway === 'blade') : ''}`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
uniform sampler2D uTile;
varying vec3 vKitP, vKitN;
vec3 kitTile;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 an = abs(vKitN);
  vec2 q = an.y > an.x && an.y > an.z ? vKitP.xz : an.x > an.z ? vKitP.zy : vKitP.xy;
  kitTile = texture2D(uTile, q * 0.62).rgb - 0.5;
  ${tile ? 'diffuseColor.rgb *= 1.0 + kitTile.b * 0.34;' : ''} }`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${tile ? 'normal = normalize(normal + vec3(kitTile.rg * 0.34, 0.0));' : ''}`)
            .replace('#include <opaque_fragment>', `{ float kf = 1.0 - saturate(dot(normalize(vViewPosition), normal));
  outgoingLight += (vec3(0.55, 0.7, 0.95) * 0.55 + diffuseColor.rgb) * (kf * kf * kf * ${rim.toFixed(3)} * (1.0 - vKitN.y * vKitN.y)); }
#include <opaque_fragment>`);
        also?.(shader);
    };
    mat.customProgramCacheKey = () => `kit${sway ? `-sway${sway}` : ''}-${rim}${tile ? '' : '-plain'}${key}`;
    return mat;
}

/** A material of its own that looks like the shared body. */
export const bodyMaterial = (o = {}) => dress(new THREE.MeshLambertMaterial({ vertexColors: true }), o);
const _sheenMaterial = () => dress(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 48, specular: 0x6a7480 }), { rim: 0.7, tile: false });

// One material per layer for the whole world. Cheap lighting on purpose (phones): Lambert at a fraction of a
// physically based material's cost per pixel; metal and glass keep a Phong highlight and a bright edge.
let _mats = null;
export function kitMaterials() {
    if (_mats) return _mats;
    _mats = {
        body:  bodyMaterial(),
        sheen: _sheenMaterial(),
        glow:  new THREE.MeshBasicMaterial({ vertexColors: true }),
        leaf:  bodyMaterial({ sway: true }),
    };
    return _mats;
}

// ------------------------------------------------------------
// The accumulator: triangles in, one mesh per layer out.
// ------------------------------------------------------------
export class Kit {
    constructor() {
        this.L = { body: [], sheen: [], glow: [], leaf: [] };   // flat arrays: x y z nx ny nz r g b per vertex
        this.tris = 0;
        this.shadows = true;
    }

    vert(layer, p, n, c) { this.L[layer].push(p.x, p.y, p.z, n.x, n.y, n.z, c.r, c.g, c.b); }

    /** A convex polygon, wound outward from `centre` (local coordinates), then moved by `m`. */
    poly(layer, pts, col, centre, m) {
        const c = _lin(col);
        // Wind it so the face points away from the solid's centre.
        _a.subVectors(pts[1], pts[0]); _b.subVectors(pts[2], pts[0]); _n.crossVectors(_a, _b);
        const cen = _v.set(0, 0, 0); pts.forEach(p => cen.add(p)); cen.divideScalar(pts.length);
        if (_n.dot(cen.sub(centre)) < 0) pts = pts.slice().reverse();
        const w = m ? pts.map(p => p.clone().applyMatrix4(m)) : pts;
        _a.subVectors(w[1], w[0]); _b.subVectors(w[2], w[0]);
        const nrm = new THREE.Vector3().crossVectors(_a, _b);
        if (nrm.lengthSq() < 1e-12) return;
        nrm.normalize();
        for (let i = 1; i < w.length - 1; i++) {
            this.vert(layer, w[0], nrm, c); this.vert(layer, w[i], nrm, c); this.vert(layer, w[i + 1], nrm, c);
            this.tris++;
        }
    }

    /**
     * A box of w×h×d centred on the origin of `m`, with its edges chamfered by
     * `ch`: flat faces, flat 45° bevels and corner facets, so every edge
     * catches a highlight. `top` colours the upward face differently.
     */
    box(layer, w, h, d, m, col, { ch = 0, top = null, skipBottom = true } = {}) {
        const a = w / 2, b = h / 2, e = d / 2;
        ch = Math.max(0, Math.min(ch, a * 0.45, b * 0.45, e * 0.45));
        const O = new THREE.Vector3();
        const P = (x, y, z) => new THREE.Vector3(x, y, z);
        const ext = [a, b, e];
        const inset = [a - ch, b - ch, e - ch];
        // Main faces: one per axis and sign.
        for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
            if (skipBottom && ax === 1 && s < 0) continue;
            const u = (ax + 1) % 3, v = (ax + 2) % 3;
            const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => {
                const p = [0, 0, 0]; p[ax] = s * ext[ax]; p[u] = su * inset[u]; p[v] = sv * inset[v];
                return P(p[0], p[1], p[2]);
            });
            this.poly(layer, q, (ax === 1 && s > 0 && top !== null) ? top : col, O, m);
        }
        if (ch <= 0) return;
        // Edge bevels: between axis i (sign si) and axis j (sign sj), running along k.
        const corner = (sx, sy, sz, which) => {   // the corner facet's vertex nearest axis `which`
            const s = [sx, sy, sz], p = [0, 0, 0];
            for (let k = 0; k < 3; k++) p[k] = s[k] * (k === which ? ext[k] : inset[k]);
            return P(p[0], p[1], p[2]);
        };
        for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
            const k = 3 - i - j;
            for (const si of [-1, 1]) for (const sj of [-1, 1]) {
                if (skipBottom && ((i === 1 && si < 0) || (j === 1 && sj < 0))) continue;
                const s0 = [0, 0, 0], s1 = [0, 0, 0];
                s0[i] = si; s0[j] = sj; s0[k] = -1;
                s1[i] = si; s1[j] = sj; s1[k] = 1;
                const q = [corner(...s0, i), corner(...s0, j), corner(...s1, j), corner(...s1, i)];
                this.poly(layer, q, col, O, m);
            }
        }
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
            if (skipBottom && sy < 0) continue;
            this.poly(layer, [corner(sx, sy, sz, 0), corner(sx, sy, sz, 1), corner(sx, sy, sz, 2)], col, O, m);
        }
    }

    /** A prism: a triangle in the XY plane (x from -w/2..w/2, apex at `apexX`), extruded d along Z. */
    prism(layer, w, h, d, m, col, apexX = 0) {
        const a = w / 2, e = d / 2;
        const O = new THREE.Vector3(apexX / 3, h / 3, 0);
        const P = (x, y, z) => new THREE.Vector3(x, y, z);
        const f = [P(-a, 0, e), P(a, 0, e), P(apexX, h, e)], k = [P(-a, 0, -e), P(a, 0, -e), P(apexX, h, -e)];
        this.poly(layer, f, col, O, m); this.poly(layer, k, col, O, m);
        this.poly(layer, [f[0], f[2], k[2], k[0]], col, O, m);
        this.poly(layer, [f[1], f[2], k[2], k[1]], col, O, m);
    }

    /**
     * Any three.js geometry, keeping its own (smooth) normals, or with `flat`
     * one normal per face: faceted stone, hewn wood, cut crystal.
     */
    geo(layer, geometry, m, col, { flat = false } = {}) {
        const c = _lin(col);
        const g = geometry.index ? geometry.toNonIndexed() : geometry;
        if (m) g.applyMatrix4(m);
        if (flat) g.computeVertexNormals();   // non-indexed, so every face keeps its own normal
        const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) {
            this.L[layer].push(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c.r, c.g, c.b);
        }
        this.tris += p.count / 3;
        if (g !== geometry) g.dispose();
        geometry.dispose();
    }

    cyl(layer, rTop, rBot, h, seg, m, col, opts) { this.geo(layer, new THREE.CylinderGeometry(rTop, rBot, h, seg), m, col, opts); }

    /**
     * A tube lofted through rings, bottom to top or along any path: limbs, trunks, horns, sculpted bodies.
     * rings: [{ x, y, z, r | rx, rz }] (each ring lies flat in XZ, `tilt` leans it about X), smooth-shaded, both ends closed.
     */
    loft(layer, rings, seg, m, col, { flat = false, caps = true } = {}) {
        const pos = [], idx = [], n = rings.length;
        for (const g of rings) for (let i = 0; i < seg; i++) {
            const a = (i / seg) * Math.PI * 2, px = Math.cos(a) * (g.rx ?? g.r), pz = Math.sin(a) * (g.rz ?? g.r), t = g.tilt || 0;
            pos.push((g.x || 0) + px, (g.y || 0) + pz * Math.sin(t), (g.z || 0) + pz * Math.cos(t));
        }
        const up = (rings[n - 1].y || 0) >= (rings[0].y || 0);
        const tri = (a, b, c) => up ? idx.push(a, b, c) : idx.push(a, c, b);
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
            const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg;
            tri(a, c, b); tri(b, c, d);
        }
        if (caps) for (const [j, flip] of [[0, false], [n - 1, true]]) {
            const g = rings[j], at0 = pos.length / 3;
            pos.push(g.x || 0, g.y || 0, g.z || 0);
            for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; if (flip) tri(at0, b, a); else tri(at0, a, b); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        this.geo(layer, geo, m, col, { flat });
    }

    /** A limb: tapered from rA at the top (y = 0) to rB at y = -len, with a swell (muscle, or a sleeve) a third of the way. */
    limb(layer, rA, rB, len, m, col, { swell = 0.12, seg = 9 } = {}) {
        const R = (t, k = 0) => (rA + (rB - rA) * t) * (1 + k);
        this.loft(layer, [{ y: -len, r: R(1) }, { y: -len * 0.8, r: R(0.8, swell * 0.2) }, { y: -len * 0.55, r: R(0.55, swell * 0.7) }, { y: -len * 0.3, r: R(0.3, swell) }, { y: -len * 0.08, r: R(0.08, swell * 0.4) }, { y: 0, r: R(0, -0.25) }], seg, m, col);
    }

    // Light that never changes, worked into the colours once: undersides and the foot of anything that stands on
    // the ground darker, tops a touch warmer. (A piece built round its own middle, a plank or a block, has no foot.)
    _bake(nor, pos, col, n) {
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
        const stands = lo > -0.35 && lo < 0.3 && hi - lo > 0.6, foot = Math.min(1.1, (hi - lo) * 0.4);
        for (let i = 0; i < n; i++) {
            const ny = nor[i * 3 + 1], y = pos[i * 3 + 1];
            let k = ny < 0 ? 1 + ny * 0.38 : 1;
            if (stands) { const t = Math.min(1, Math.max(0, (y - Math.max(0, lo)) / foot)); k *= 0.7 + 0.3 * t * (2 - t); }
            const w = ny > 0.35 && stands ? (ny - 0.35) * 0.12 : 0;
            col[i * 3] *= k * (1 + w); col[i * 3 + 1] *= k * (1 + w * 0.55); col[i * 3 + 2] *= k * (1 - w * 0.4);
        }
    }

    /**
     * The layers' meshes, as one group. `own: true` gives this model its own
     * copies of the layer materials, for a model that animates its material.
     */
    build({ own = false } = {}) {
        const shared = kitMaterials();
        const M = own ? { body: bodyMaterial(), sheen: _sheenMaterial(), glow: shared.glow.clone(), leaf: bodyMaterial({ sway: true }) } : shared;
        const grp = new THREE.Group();
        for (const layer of ['body', 'sheen', 'glow', 'leaf']) {
            const arr = this.L[layer];
            if (!arr.length) continue;
            const n = arr.length / 9;
            const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) {
                pos[i * 3] = arr[i * 9];     pos[i * 3 + 1] = arr[i * 9 + 1]; pos[i * 3 + 2] = arr[i * 9 + 2];
                nor[i * 3] = arr[i * 9 + 3]; nor[i * 3 + 1] = arr[i * 9 + 4]; nor[i * 3 + 2] = arr[i * 9 + 5];
                col[i * 3] = arr[i * 9 + 6]; col[i * 3 + 1] = arr[i * 9 + 7]; col[i * 3 + 2] = arr[i * 9 + 8];
            }
            if (layer !== 'glow' && this.shadows) this._bake(nor, pos, col, n);
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
            g.setAttribute('color', new THREE.BufferAttribute(col, 3));
            g.computeBoundingSphere();
            const mesh = new THREE.Mesh(g, M[layer]);
            mesh.name = 'kit-' + layer;
            if (layer !== 'glow') { mesh.castShadow = this.shadows && (layer === 'body' || layer === 'leaf'); mesh.receiveShadow = true; }
            grp.add(mesh);
        }
        grp.userData.kitTris = this.tris;
        if (own) grp.userData.ownMaterials = M;
        return grp;
    }
}

/**
 * A still copy of `root` as it stands now: every vertex-coloured mesh under it merged, one mesh per material,
 * in root's own frame. For far-off characters (a frozen pose costs one or two draw calls, not fifteen).
 * `skip(mesh)` leaves a mesh out.
 */
export function bakeStill(root, skip = () => false) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const byMat = new Map();
    root.traverse(o => {
        if (!o.isMesh || !o.geometry.attributes.color || skip(o)) return;
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(g);
    });
    const out = new THREE.Group();
    out.name = 'still';
    for (const [mat, gs] of byMat) {
        const n = gs.reduce((a, g) => a + g.attributes.position.count, 0);
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        let off = 0;
        for (const g of gs) {
            pos.set(g.attributes.position.array, off * 3);
            if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3);
            col.set(g.attributes.color.array, off * 3);
            off += g.attributes.position.count;
            g.dispose();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        out.add(m);
    }
    return out;
}
