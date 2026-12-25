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
export const sky = { high: { value: new THREE.Color().setHex(0x2f74c0, THREE.LinearSRGBColorSpace) }, low: { value: new THREE.Color().setHex(0xc4dbe6, THREE.LinearSRGBColorSpace) }, sun: { value: new THREE.Color().setHex(0xffe6b4, THREE.LinearSRGBColorSpace) }, dir: { value: new THREE.Vector3(0.45, 0.8, 0.32) } };
export const wind = { time: { value: 0 }, force: { value: 1 }, hero: { value: new THREE.Vector3() }, blast: { value: new THREE.Vector4(0, 0, 1, 0) } };      // blast: a gust at (x, z), how far, how hard (training/Matter.js)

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
    vec2 from = swayW.xz - uBlast.xy; vec2 blown = from / max(length(from), 0.1) * (exp(-dot(from, from) / (uBlast.z * uBlast.z)) * uBlast.w * swayK * 0.45);
    transformed.xz += blown;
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
        shader.uniforms.uBlast = wind.blast;
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
uniform float uWind, uGust; uniform vec3 uHero; uniform vec4 uBlast;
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
/** A tree's: leaves drawn over the mass (dappled, brighter where the sun is), its outline eaten into so it never reads as a ball. */
const _crownMaterial = () => dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: true, tile: false, rim: 0.25, key: '-crown', also: sh => {
    sh.uniforms.uSunDir = sky.dir;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDir;').replace('#include <color_fragment>', `#include <color_fragment>
{   vec3 cn = normalize(vKitN), ca = abs(cn);
    vec2 cq = ca.y > ca.x && ca.y > ca.z ? vKitP.xz : ca.x > ca.z ? vKitP.zy : vKitP.xy;
    float leaf = texture2D(uTile, cq * 0.9).b - 0.5, tuft = texture2D(uTile, cq.yx * 0.31 + 0.4).b - 0.5;
    float edge = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));
    if (edge + leaf * 0.9 + tuft * 0.5 > 0.9) discard;
    float sunny = clamp(dot(cn, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), top = smoothstep(-0.02, 0.2, leaf + tuft * 0.6);
    diffuseColor.rgb *= (0.58 + 0.5 * sunny) * (0.72 + 0.75 * top);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.22, 0.7), top * sunny * 0.75);
}`);
} });
/** A floor laid in rings: uRing (x, z, how far, on); uPulse (x, z, how far out it has run, how bright) and its colour. Off everywhere but the arena (training/Stage.js). */
export const inlay = { uRing: { value: new THREE.Vector4(0, 0, 1, 0) }, uPulse: { value: new THREE.Vector4(0, 0, 0, 0) }, uPulseCol: { value: new THREE.Color(1, 1, 1) } };
/**
 * The ground's: vertex colours, with what the land is made of drawn in from where it lies. `aKind` (per corner):
 * x paving, y sand and snow (wind ripples), z how green. A steep face shows the rock's layers. Texture reads only.
 */
const _groundMaterial = () => dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { tile: false, rim: 0.05, key: '-ground', also: sh => {
    Object.assign(sh.uniforms, inlay);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aKind; varying vec3 vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vKind; vec3 gTilt; uniform vec4 uRing, uPulse; uniform vec3 uPulseCol;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }`).replace('#include <color_fragment>', `#include <color_fragment>
{   vec2 w = vKitP.xz; float cliff = smoothstep(0.74, 0.56, abs(normalize(vKitN).y));
    vec3 far = texture2D(uTile, w * 0.013).rgb - 0.5, mid = texture2D(uTile, w.yx * 0.071 + 0.3).rgb - 0.5;
    vec3 near = texture2D(uTile, w * 0.43).rgb - 0.5, grit = texture2D(uTile, mat2(0.8, 0.6, -0.6, 0.8) * w * 1.9).rgb - 0.5;
    float green = vKind.z * (1.0 - cliff), flat1 = 1.0 - cliff;
    // Patches: sunburnt here, deep green there; dirt lighter and darker.
    diffuseColor.rgb *= 1.0 + far.b * 0.75 + mid.b * 0.6 + near.b * 0.4 + grit.b * 0.35;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.74, 0.96, 0.78), vec3(1.26, 1.06, 0.72), clamp(0.5 + far.b * 1.8 + mid.b * 1.2, 0.0, 1.0)), green * 0.75);
    gTilt = vec3(near.r + grit.r * 0.8, 0.0, near.g + grit.g * 0.8) * 0.5 * flat1;
    // Paving: rows of worn stones, no two the same length or shade, moss and dirt in the joints.
    float pave = vKind.x * flat1;
    float inR = length(w - uRing.xy), inside = uRing.w * flat1 * smoothstep(uRing.z + 0.15, uRing.z - 0.15, inR);
    if (inside > 0.01) {
        // Laid in rings, each its own number of stones, cut to fit; two bands of paler stone with signs let into them.
        vec2 o = w - uRing.xy; float R = inR + near.r * 0.05, ring = floor(R / 1.24), f1 = fract(R / 1.24), an = atan(o.y, o.x) / 6.2832 + 0.5, cnt = max(5.0, floor((ring + 0.5) * 1.24 * 6.2832 / (1.5 + 0.7 * gHash(vec2(ring, 4.0)))));
        float s1 = an * cnt + gHash(vec2(ring, 9.0)), id1 = mod(floor(s1), cnt), f2 = fract(s1), wide = (ring + 0.5) * 7.79 / cnt, aa = length(fwidth(w)) + 0.012;
        float e = min(min(f1, 1.0 - f1) * 1.24, min(f2, 1.0 - f2) * wide), r = gHash(vec2(id1, ring)), joint = smoothstep(0.028 + aa * 0.8, 0.008, e) * smoothstep(0.7, 0.15, aa);
        float b1 = smoothstep(0.62, 0.56, abs(inR - uRing.z * 0.33)), b2 = smoothstep(0.8, 0.74, abs(inR - uRing.z * 0.89)), band = max(b1, b2);
        vec3 slab = mix(vec3(0.078, 0.084, 0.08), vec3(0.15, 0.146, 0.125), r) * (1.0 + near.b * 0.4 + grit.b * 0.6 + mid.b * 0.3 + far.b * 0.5);
        slab *= mix(vec3(1.0), mix(vec3(0.86, 0.98, 1.0), vec3(1.1, 1.0, 0.84), gHash(vec2(id1, ring + 40.0))), 0.8);
        slab *= 1.0 - 0.62 * joint; slab += vec3(0.05, 0.045, 0.036) * smoothstep(0.085, 0.04, e) * (1.0 - joint);      // worn edges catch the light
        slab = mix(slab, vec3(0.03, 0.045, 0.018), joint * smoothstep(0.02, 0.22, far.b + mid.b) * 0.8);
        // The bands: a sign every so often, of strokes chosen by where it is.
        float bw = b2 > b1 ? 0.8 : 0.62, br = b2 > b1 ? uRing.z * 0.89 : uRing.z * 0.33, bn = floor(br * 6.2832 / (bw * 1.7)), bs = an * bn, bi = floor(bs); vec2 q = vec2((fract(bs) - 0.5) * 1.7, (inR - br) / bw) * 1.1;
        float h1 = gHash(vec2(bi, bn)), h2 = gHash(vec2(bi, bn + 3.0)), h3 = gHash(vec2(bi, bn + 7.0));
        float g1 = min(abs(q.x) + max(0.0, abs(q.y) - 0.5) * 3.0, abs(q.y - (h1 - 0.5) * 0.7) + max(0.0, abs(q.x) - 0.34) * 3.0);
        float g2 = abs(length(q - vec2(0.0, (h2 - 0.5) * 0.4)) - 0.2 - 0.14 * h3), g3 = abs(abs(q.x) - 0.36 + abs(q.y) * (h3 - 0.2)) + max(0.0, abs(q.y) - 0.5) * 3.0;
        float gl = h1 < 0.4 ? min(g1, g2) : h1 < 0.7 ? min(g2, g3) : min(g1, g3), sign = smoothstep(0.075 + aa, 0.03, gl) * step(abs(q.x), 0.72) * smoothstep(0.5, 0.1, aa);
        vec3 pale = vec3(0.3, 0.27, 0.22) * (0.85 + 0.3 * h2 + near.b * 0.7 + grit.b * 0.6) * (1.0 - 0.5 * smoothstep(0.05 + aa, 0.02, abs(abs(inR - br) - bw + 0.07))) * (1.0 - 0.72 * sign);
        slab = mix(slab, pale, band);
        diffuseColor.rgb = mix(diffuseColor.rgb, slab, inside);
        gTilt += (vec3(gHash(vec2(id1, ring + 1.0)) - 0.5, 0.0, gHash(vec2(id1, ring + 2.0)) - 0.5) * 0.16 + vec3(near.r, 0.0, near.g) * 0.7) * inside;
        // What a strong blow leaves running outward: a line of light in every joint and sign it passes.
        float pd = length(w - uPulse.xy) - uPulse.z, wave = uPulse.w * smoothstep(-5.0, 0.0, pd) * smoothstep(0.5, 0.0, pd);
        totalEmissiveRadiance += (uPulseCol * wave * (joint * 1.5 + sign * band * 4.0 + 0.045) + vec3(1.0, 0.62, 0.26) * sign * band * 0.16) * inside;
        pave *= 1.0 - inside;
    }
    if (pave > 0.01) {
        vec2 s = w * 0.95 + near.rg * 0.16; float row = floor(s.y), len = 0.62 + 0.3 * gHash(vec2(row, 3.0));
        s.x = s.x * len + gHash(vec2(row, 7.0)) * 9.0; vec2 id = vec2(floor(s.x), row), f = fract(s);
        float e = min(min(f.x, 1.0 - f.x) / len, min(f.y, 1.0 - f.y)), aa = length(fwidth(w)) + 0.02, r = gHash(id);
        float joint = smoothstep(0.075 + aa, 0.03, e) * smoothstep(0.55, 0.12, aa), k = smoothstep(0.45, 0.75, pave + mid.b * 0.5);
        diffuseColor.rgb *= mix(1.0, (0.8 + 0.42 * r) * (1.0 - 0.58 * joint), k);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 1.02, 0.62), joint * k * smoothstep(-0.1, 0.15, far.b + mid.b));
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.06, 0.99, 0.9), vec3(0.92, 0.99, 1.08), gHash(id + 5.0)), k * 0.8);
        gTilt += vec3(gHash(id + 1.0) - 0.5, 0.0, gHash(id + 2.0) - 0.5) * 0.3 * k + vec3(f.x - 0.5, 0.0, f.y - 0.5) * smoothstep(0.2, 0.05, e) * 0.7 * k;
    }
    // Sand and snow: the wind's ripples.
    if (vKind.y > 0.01) {
        float ph = dot(w, vec2(0.8, 0.6)) * 5.2 + (far.b + mid.b) * 14.0, fade = vKind.y * flat1 * smoothstep(0.6, 0.1, length(fwidth(w)));
        diffuseColor.rgb *= 1.0 + sin(ph) * 0.045 * fade; gTilt += vec3(0.8, 0.0, 0.6) * cos(ph) * 0.13 * fade;
    }
    // A cliff: layers, some proud and pale, some cut back and dark, streaked by rain.
    if (cliff > 0.01) {
        float side = abs(vKitN.x) > abs(vKitN.z) ? w.y : w.x;
        vec3 lay = texture2D(uTile, vec2(side * 0.022, vKitP.y * 0.16 + mid.b * 0.25)).rgb - 0.5, rough = texture2D(uTile, vec2(side, vKitP.y) * 0.24).rgb - 0.5, wet = texture2D(uTile, vec2(side * 0.31, vKitP.y * 0.02)).rgb - 0.5;
        // Beds of uneven thickness, each its own shade, with a ledge of light above and a dark cut under.
        float bed = vKitP.y * 0.62 + side * 0.05 + lay.b * 1.1 + far.b * 1.6 + rough.b * 0.55, b0 = floor(bed), bf = bed - b0, bw = fwidth(bed) + 0.02;
        float tone = gHash(vec2(b0, 2.0)), bare = 1.0 - 0.8 * vKind.y, cut = smoothstep(0.26 + bw, 0.0, bf) * smoothstep(1.2, 0.3, bw), lip = smoothstep(0.8 - bw, 0.97, bf);
        // Broken across into blocks.
        float blk = side * (0.16 + 0.16 * gHash(vec2(b0, 5.0))) + gHash(vec2(b0, 8.0)) * 7.0 + rough.b * 0.35, bk = fract(blk), kw = fwidth(blk) + 0.012;
        float crack = smoothstep(0.03 + kw, 0.0, min(bk, 1.0 - bk)) * smoothstep(0.5, 0.1, kw), face = gHash(vec2(floor(blk), b0));
        diffuseColor.rgb *= mix(1.0, (0.98 + 0.4 * tone + 0.2 * (face - 0.5) + rough.b * 0.9 + wet.b * 0.5) * (1.0 - 0.45 * cut) * (1.0 - 0.34 * crack) * (1.0 + 0.24 * lip), cliff * bare);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.9, 0.96, 1.08), vec3(1.14, 1.0, 0.82), tone), cliff * bare);
        gTilt += vec3(rough.r * 1.4 + (face - 0.5) * 0.5, rough.g * 1.2 - lip * 0.5 + cut * 0.5, rough.r * 1.4 + (face - 0.5) * 0.5) * 0.8 * cliff;
    } }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(-gTilt, 0.0)).xyz);');
} });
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
        crown: _crownMaterial(),
        ground: _groundMaterial(),
        // The same two for a jointed model (fuse): a material used both ways is looked up again at every change.
        bodyJ: bodyMaterial(), sheenJ: _sheenMaterial(),
    };
    return _mats;
}

// ------------------------------------------------------------
// The accumulator: triangles in, one mesh per layer out.
// ------------------------------------------------------------
export class Kit {
    constructor() {
        this.L = { body: [], sheen: [], glow: [], leaf: [], crown: [] };   // flat arrays: x y z nx ny nz r g b per vertex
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
        const M = own ? { body: bodyMaterial(), sheen: _sheenMaterial(), glow: shared.glow.clone(), leaf: bodyMaterial({ sway: true }), crown: shared.crown } : shared;
        const grp = new THREE.Group();
        for (const layer of ['body', 'sheen', 'glow', 'leaf', 'crown']) {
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
            if (layer !== 'glow') { mesh.castShadow = this.shadows && layer !== 'sheen'; mesh.receiveShadow = true; }
            grp.add(mesh);
        }
        grp.userData.kitTris = this.tris;
        if (own) grp.userData.ownMaterials = M;
        return grp;
    }
}

/**
 * A model of many parts on moving joints, made one: every kit part under `root` goes into one mesh per material, each corner
 * remembering its joint, and the graphics chip moves them. The joints (the groups) stay and are turned as before; only the parts
 * in them are gone. A person is drawn in 3 or 4 calls, not 20, and as much less again in the shadows. For parts that never
 * move against their own joint. What is added to a joint afterwards is drawn on its own, as ever.
 */
export function fuse(root) {
    const M = kitMaterials(), joined = new Map([[M.body, M.bodyJ], [M.sheen, M.sheenJ]]), byMat = new Map(), bones = [], gone = [];
    root.updateMatrixWorld(true);
    root.traverse(o => {
        if (!o.isMesh || o.isSkinnedMesh || !o.name.startsWith('kit-') || !o.visible) return;
        let joint = o.parent; const local = new THREE.Matrix4().copy(o.matrix);
        while (joint !== root && joint.userData.kitTris !== undefined) { local.premultiply(joint.matrix); joint = joint.parent; }      // (a part's own group is no joint)
        if (!bones.includes(joint)) bones.push(joint);
        if (!byMat.has(o.material)) byMat.set(o.material, []);
        byMat.get(o.material).push({ o, local, bone: bones.indexOf(joint) });
        gone.push(o);
    });
    if (gone.length < 2) return root;
    const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), same = new THREE.Matrix4();
    for (const [mat, parts] of byMat) {
        const n = parts.reduce((k, q) => k + q.o.geometry.attributes.position.count, 0), g = new THREE.BufferGeometry();
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), at4 = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
        let i = 0;
        for (const { o, local, bone } of parts) {
            const s = o.geometry; if (!local.equals(same)) s.applyMatrix4(local);
            pos.set(s.attributes.position.array, i * 3); nor.set(s.attributes.normal.array, i * 3); col.set(s.attributes.color.array, i * 3);
            for (let k = 0; k < s.attributes.position.count; k++, i++) { at4[i * 4] = bone; w[i * 4] = 255; }
            s.dispose();
        }
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(at4, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
        const m = new THREE.SkinnedMesh(g, joined.get(mat) || mat);
        m.name = 'joined'; m.castShadow = parts.some(q => q.o.castShadow); m.receiveShadow = parts.some(q => q.o.receiveShadow);
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9);         // any pose, lying down too
        m.bind(skeleton, same);
        root.add(m);
    }
    for (const o of gone) { let q = o; do { const up = q.parent; up.remove(q); q = up; } while (q !== root && q.userData.kitTris !== undefined && !q.children.length); }
    return root;
}

// A joined mesh's corners where its joints have them now, in the frame `inv` leads into.
function _posed(o, g, inv) {
    const P = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, M = o.skeleton.bones.map(b => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld)), R = M.map(m => new THREE.Matrix3().getNormalMatrix(m)), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
        const b = I.getX(i);
        v.fromBufferAttribute(P, i).applyMatrix4(M[b]); P.setXYZ(i, v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(R[b]).normalize(); N.setXYZ(i, v.x, v.y, v.z);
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
        if (o.isSkinnedMesh) _posed(o, g, inv); else g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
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
        const K = kitMaterials(), m = new THREE.Mesh(geo, mat === K.bodyJ ? K.body : mat === K.sheenJ ? K.sheen : mat);
        m.castShadow = true;
        out.add(m);
    }
    return out;
}
