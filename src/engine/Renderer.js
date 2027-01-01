// ============================================================
// RENDERER — scene, light, sky and the quality tier
// ============================================================
//
// One directional sun with a tight shadow frustum that follows the hero, a
// hemisphere fill, and fog that doubles as atmosphere and as a draw-distance
// limit. Quality is chosen at boot from the device (pixel ratio and shadow
// size), then the resolution ADAPTS (adapt()): when frames run long (a big
// fire, a crowded town) it renders fewer pixels, a step at a time, and goes
// back up when things are calm. Sharpness is what a busy moment can spare.
// ============================================================

import { THREE } from './lib.js';
import { wind, sky as air } from './Kit.js';
import * as Lights from './Lights.js';
import { Post } from './Post.js';
import { Pace } from './Pace.js';
import { watch } from '../core/Faults.js';

let renderer, scene, camera, sun, sunTarget, hemi, sky, post;
let mood = null;              // { from, to, t, dur } while a change of light is under way
export const quality = { tier: 'high', pixelRatio: 1, shadowSize: 1024, maxRatio: 1, minRatio: 1, adaptive: true, level: 0, fx: 1, viewK: 1, post: true };
// The QUALITY LADDER, taken in turn with the resolution (Pace.js) when frames run long. Level 0 is everything.
//   1  shadows drawn every other frame
//   2  shadows every third frame, a smaller shadow map, three-quarters of the flames
//   3  shadows every fourth frame, half the flames, no glow or grade (engine/Post.js)
export const LEVELS = [{ shadowEvery: 1, shadowSize: 1, fx: 1 }, { shadowEvery: 2, shadowSize: 1, fx: 1 }, { shadowEvery: 3, shadowSize: 0.75, fx: 0.75 }, { shadowEvery: 4, shadowSize: 0.5, fx: 0.5 }];
const _pace = new Pace({ ratio: 1, min: 1, max: 1 });          // which of it this device can hold

export function init(canvas) {
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
    quality.tier = mobile ? 'mobile' : 'high';
    // Phones start at 1.5× (a sharp picture for a third fewer pixels than 2×) and climb to 2× when there's room.
    const dpr = window.devicePixelRatio || 1;
    quality.maxRatio = Math.min(dpr, 2);
    quality.pixelRatio = mobile ? Math.min(dpr, 1.5) : quality.maxRatio;
    quality.minRatio = Math.min(quality.pixelRatio, mobile ? 0.85 : Math.max(0.6, quality.maxRatio * 0.5));
    quality.shadowSize = mobile ? 1024 : 2048;
    quality.viewK = mobile ? 0.85 : 1;           // phones see a little less far (the fog closes in to match)
    quality.level = 0; quality.fx = 1; quality.floor = 0;
    _frameNo = 0;
    _pace.set(_limits());

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    unwatch = watch(canvas);
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;    // r180+ removed PCFSoft; PCF is now the soft one
    renderer.shadowMap.autoUpdate = false;           // render() decides when the shadows are redrawn (the quality ladder)
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    // Drawn by the processor (no graphics chip): no finishing passes unless asked for.
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    quality.soft = /swiftshader|llvmpipe|software/i.test(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '');
    renderer.info.autoReset = false;                 // one frame's figures, every pass of it
    post = new Post(renderer);
    quality.post = !quality.soft;

    scene = new THREE.Scene();
    const m = MOODS.day;
    sky = _sky();
    scene.add(sky);
    scene.fog = new THREE.Fog(m.skyLow, m.fogNear, m.fogFar);

    camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);

    // Physically based light units (r155+): the r128 intensities times π.
    hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a4a38, 0.75 * Math.PI);
    scene.add(hemi);
    mood = null;
    setMood.current = 'day';
    view.k = 1;
    sun = new THREE.DirectionalLight(0xffe2b8, 1.9 * Math.PI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    const S = 18;
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 80 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sunTarget = new THREE.Object3D();
    scene.add(sun, sunTarget);
    sun.target = sunTarget;

    Lights.init(scene, mobile ? 3 : 5);
    _applyMood(m, m, 1);

    addEventListener('resize', resize);
    return { renderer, scene, camera };
}

// The sky: a dome that follows the camera. Warm haze at the horizon (the fog's own colour, so land fades into it),
// cooler above, the sun's glow and disc where the light comes from, slow clouds lit from the sun's side, and stars
// once it is dark. One draw call; drawn last of what is solid, behind everything.
function _sky() {
    const mat = new THREE.ShaderMaterial({
        uniforms: { uHigh: air.high, uLow: air.low, uSun: air.sun, uDir: air.dir, uTime: wind.time, uCloud: { value: 0.4 }, uStars: { value: 0 }, uFlare: { value: 0 } },
        vertexShader: /* glsl */`
            varying vec3 vD;
            void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: /* glsl */`
            uniform vec3 uHigh, uLow, uSun, uDir; uniform float uTime, uCloud, uStars, uFlare;
            varying vec3 vD;
            float h(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
            float n(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
            float ridge(vec2 a) { float r = 0.0, k = 0.55, f = 2.3; for (int i = 0; i < 4; i++) { r += k * (1.0 - abs(2.0 * n(a * f + 11.0) - 1.0)); f *= 2.3; k *= 0.46; } return r; }
            void main() {
                vec3 d = normalize(vD), s = normalize(uDir);
                float up = max(d.y, 0.0), toSun = max(dot(d, s), 0.0);
                vec3 col = mix(uLow, uHigh, 1.0 - pow(1.0 - min(up * 1.35, 1.0), 2.4));
                float low = 1.0 - smoothstep(0.1, 0.7, s.y);
                col += uSun * (pow(toSun, 6.0) * (0.10 + 0.22 * low) + pow(toSun, 60.0) * 0.3 + smoothstep(0.9988, 0.9994, toSun) * 0.8);
                if (d.y > 0.02) {
                    vec2 q = d.xz / (d.y + 0.18) * 1.5 + uTime * 0.006;
                    float c = n(q) * 0.55 + n(q * 2.1 + 3.7) * 0.28 + n(q * 4.7 + 9.1) * 0.17;
                    float m = smoothstep(0.62 - uCloud * 0.3, 0.86 - uCloud * 0.2, c) * smoothstep(0.02, 0.16, d.y);
                    vec3 lit = mix(uLow, vec3(1.0), 0.55) + uSun * (0.08 + 0.3 * pow(toSun, 3.0));
                    // Thicker toward the sun: that side is lit, the other in its own shade.
                    vec2 q2 = q + normalize(s.xz + 1e-4) * 0.22;
                    float c2 = n(q2) * 0.55 + n(q2 * 2.1 + 3.7) * 0.28 + n(q2 * 4.7 + 9.1) * 0.17;
                    vec3 shade = mix(uLow, uHigh, 0.3) * 0.9;
                    col = mix(col, mix(shade, lit, clamp(0.62 + (c - c2) * 3.2, 0.0, 1.0)), m * 0.88);
                    if (uStars > 0.01) {
                        vec2 g = d.xz / (d.y + 0.35) * 60.0, id = floor(g);
                        float r = h(id), b = step(0.972, r) * smoothstep(0.42, 0.0, length(fract(g) - 0.5));
                        col += vec3(0.85, 0.9, 1.0) * b * uStars * (1.0 - m) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 400.0));
                    }
                }
                // Mountains, a long way off: two ranges, each its own blue, lost in the haze at their feet.
                if (d.y < 0.3 && d.y > -0.05) {
                    vec2 a = normalize(d.xz + 1e-5), sd = normalize(s.xz + 1e-4) * 0.03;
                    for (int i = 0; i < 2; i++) {
                        float I = float(i), top = ridge(a * (1.0 + I * 0.7) + I * 5.3) * (0.21 - I * 0.08) - 0.012, k = smoothstep(top + 0.003, top - 0.003, d.y);
                        float lit = clamp(0.5 + (ridge(a * (1.0 + I * 0.7) + I * 5.3 - vec2(sd.y, -sd.x) - vec2(0.0, d.y * 0.6)) - ridge(a * (1.0 + I * 0.7) + I * 5.3 + vec2(sd.y, -sd.x) - vec2(0.0, d.y * 0.6))) * 2.2, 0.0, 1.0);
                        vec3 rock = mix(uHigh, uLow, 0.55 - I * 0.2) * (0.72 + 0.26 * lit);
                        rock = mix(rock, mix(uLow, vec3(1.0), 0.4), smoothstep(0.085, 0.13, d.y + (lit - 0.5) * 0.05) * 0.6);      // snow on the high ones
                        col = mix(col, mix(uLow, rock, smoothstep(-0.01, 0.1, d.y) * 0.8), k);
                    }
                }
                // Something burning beyond the eastern ridge (the prologue).
                float east = smoothstep(0.86, 1.0, dot(normalize(d.xz + 1e-5), vec2(1.0, 0.0))) * smoothstep(0.3, 0.0, abs(d.y - 0.03));
                col += vec3(1.0, 0.36, 0.1) * east * uFlare * (0.7 + 0.3 * sin(uTime * 7.0) * sin(uTime * 3.1));
                gl_FragColor = vec4(col, 1.0);
            }`,
        side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    m.name = 'Sky';
    m.frustumCulled = false; m.renderOrder = 100;          // after everything solid: only the sky you can see is worked out
    return m;
}

/** A glow over the eastern horizon, 0..1 (something burning a long way off). */
export function setHorizonFire(k) { if (sky) sky.material.uniforms.uFlare.value = k; }

export function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
}

// ---- the time of day ---------------------------------------------------------------
//
// A scene sets its light (settings.mood), and the story can change it
// (the prologue's morning turning to dusk, then night after the fire).

export const MOODS = {
    // cloud 0..1, stars 0..1, dir where the sun stands (a low sun, long shadows).
    day:   { skyHigh: 0x2f74c0, skyLow: 0xc4dbe6, fogNear: 34, fogFar: 95, sun: 0xffe6b4, sunI: 2.15, hemiSky: 0xc4d8ff, hemiGround: 0x8a7450, hemiI: 0.92, exposure: 1.03, cloud: 0.62 },
    dusk:  { skyHigh: 0x4a4a78, skyLow: 0xe0905a, fogNear: 24, fogFar: 80, sun: 0xff9a5a, sunI: 1.25, hemiSky: 0x8a86b8, hemiGround: 0x4a3428, hemiI: 0.6, exposure: 1.0, cloud: 0.6, dir: [22, 12, 8] },
    // The prologue's evening, one light running into the next (golden hour → twilight → ember night → dawn).
    golden:   { skyHigh: 0x6a86ac, skyLow: 0xf0bc7c, fogNear: 30, fogFar: 100, sun: 0xffc070, sunI: 2.05, hemiSky: 0xd8c8c8, hemiGround: 0x6a4c34, hemiI: 0.72, exposure: 1.08, cloud: 0.55, dir: [22, 13, 9] },
    twilight: { skyHigh: 0x2c3260, skyLow: 0xb8688a, fogNear: 24, fogFar: 84, sun: 0xff8a6a, sunI: 0.85, hemiSky: 0x7a78b8, hemiGround: 0x3c2c34, hemiI: 0.58, exposure: 1.08, cloud: 0.5, stars: 0.45, dir: [24, 9, 10] },
    embernight: { skyHigh: 0x140e1c, skyLow: 0x5a2c24, fogNear: 18, fogFar: 72, sun: 0xff9466, sunI: 0.5, hemiSky: 0x6c6490, hemiGround: 0x4a2a20, hemiI: 0.68, exposure: 1.14, cloud: 0.75, stars: 0.35, dir: [16, 22, -8] },
    dawn:     { skyHigh: 0x7c94b4, skyLow: 0xe8cfc0, fogNear: 22, fogFar: 88, sun: 0xffdcc0, sunI: 1.35, hemiSky: 0xcdd4e6, hemiGround: 0x5a4e4a, hemiI: 0.76, exposure: 1.05, cloud: 0.65, dir: [-22, 11, 12] },
    // The Great Rotunda, lit from its own lamps; the hours after.
    rotunda:  { skyHigh: 0x1c2038, skyLow: 0x6a6484, fogNear: 30, fogFar: 100, sun: 0xd8dcff, sunI: 1.05, hemiSky: 0x9a9cc8, hemiGround: 0x4a4038, hemiI: 0.66, exposure: 1.1, cloud: 0.8, stars: 0.3, dir: [8, 28, 6] },
    // Each kingdom's own light (the region scenes open in these).
    ember: { skyHigh: 0x6a4460, skyLow: 0xf0a468, fogNear: 30, fogFar: 100, sun: 0xffc890, sunI: 2.0, hemiSky: 0xe0c0a8, hemiGround: 0x9a6248, hemiI: 1.5, exposure: 1.15, cloud: 0.7 },
    sea:   { skyHigh: 0x2f82c4, skyLow: 0xc8e6ec, fogNear: 30, fogFar: 105, sun: 0xfff0d8, sunI: 1.8, hemiSky: 0xd8ecff, hemiGround: 0x6a7a7a, hemiI: 0.74, exposure: 1.0, cloud: 0.65 },
    peaks: { skyHigh: 0x2a68b8, skyLow: 0xcfe2f2, fogNear: 34, fogFar: 115, sun: 0xfff6e8, sunI: 2.1, hemiSky: 0xe4eef8, hemiGround: 0xa0a8ac, hemiI: 0.78, exposure: 0.98, cloud: 0.6 },
    glare: { skyHigh: 0x3c8cd0, skyLow: 0xf2dcb4, fogNear: 34, fogFar: 115, sun: 0xfff2d8, sunI: 2.2, hemiSky: 0xd8e2f0, hemiGround: 0x9a7a50, hemiI: 0.66, exposure: 0.82, cloud: 0.3 },
    // The Training Arena (training/Stage.js): the end of a clear day, the sun low beyond whoever you face.
    arena: { skyHigh: 0x27477c, skyLow: 0xf2b27a, fogNear: 38, fogFar: 135, sun: 0xffbe7c, sunI: 2.35, hemiSky: 0xb4c2e6, hemiGround: 0x7a604c, hemiI: 1.0, exposure: 1.08, cloud: 0.62, dir: [-22, 14, -13] },
    // While a great move stands over the Training Arena (training/Great.js): everything else steps back for it.
    greatfire:  { skyHigh: 0x1c1022, skyLow: 0x7a3420, fogNear: 26, fogFar: 92, sun: 0xff8a50, sunI: 0.42, hemiSky: 0x7a5a72, hemiGround: 0x54281c, hemiI: 0.42, exposure: 1.06, cloud: 0.9, stars: 0.2 },
    greatwater: { skyHigh: 0x14384e, skyLow: 0x6fa6ae, fogNear: 24, fogFar: 88, sun: 0xcfeef0, sunI: 1.0, hemiSky: 0x9cc8d8, hemiGround: 0x3c5458, hemiI: 0.74, exposure: 1.02, cloud: 0.95 },
    greatair:   { skyHigh: 0x2a3438, skyLow: 0x8c9a8e, fogNear: 22, fogFar: 84, sun: 0xe8eee0, sunI: 0.72, hemiSky: 0xaab8ba, hemiGround: 0x54564a, hemiI: 0.72, exposure: 1.0, cloud: 1.0 },
    greatearth: { skyHigh: 0x5a5a62, skyLow: 0xd8b078, fogNear: 26, fogFar: 88, sun: 0xffd08a, sunI: 1.7, hemiSky: 0xd8c8a8, hemiGround: 0x6a5438, hemiI: 0.66, exposure: 1.02, cloud: 0.8, dir: [20, 13, 12] },
    night: { skyHigh: 0x0e1426, skyLow: 0x2a2c44, fogNear: 18, fogFar: 64, sun: 0x8aa0d0, sunI: 0.35, hemiSky: 0x6076b0, hemiGround: 0x2c2a34, hemiI: 0.8, exposure: 1.1, cloud: 0.35, stars: 1 },
};

const SUN = [14, 26, 10];
const _c = new THREE.Color(), _c2 = new THREE.Color(), _dir = new THREE.Vector3().fromArray(SUN), _v = new THREE.Vector3();
function _applyMood(a, b, k) {
    const mix = (x, y) => _c.setHex(x).lerp(_c2.setHex(y), k);
    sun.color.copy(mix(a.sun, b.sun));
    sun.intensity = (a.sunI + (b.sunI - a.sunI) * k) * Math.PI;
    hemi.color.copy(mix(a.hemiSky, b.hemiSky));
    hemi.groundColor.copy(mix(a.hemiGround, b.hemiGround));
    hemi.intensity = (a.hemiI + (b.hemiI - a.hemiI) * k) * Math.PI;
    scene.fog.color.copy(mix(a.skyLow, b.skyLow));
    scene.fog.near = (a.fogNear + (b.fogNear - a.fogNear) * k) * view.k;
    scene.fog.far = (a.fogFar + (b.fogFar - a.fogFar) * k) * view.k;
    renderer.toneMappingExposure = a.exposure + (b.exposure - a.exposure) * k;
    // The sky, in screen colours (like the fog, it skips tone mapping, so the horizon and the haze are one).
    const U = sky.material.uniforms, set = (u, x, y) => _c.setHex(x).lerp(_c2.setHex(y), k).getRGB(u.value, THREE.SRGBColorSpace);
    set(U.uHigh, a.skyHigh, b.skyHigh); set(U.uLow, a.skyLow, b.skyLow); set(U.uSun, a.sun, b.sun);
    U.uSun.value.multiplyScalar(Math.min(1, (a.sunI + (b.sunI - a.sunI) * k) / 1.6));
    U.uCloud.value = (a.cloud ?? 0.4) + ((b.cloud ?? 0.4) - (a.cloud ?? 0.4)) * k;
    U.uStars.value = (a.stars || 0) + ((b.stars || 0) - (a.stars || 0)) * k;
    _dir.fromArray(a.dir || SUN).lerp(_v.fromArray(b.dir || SUN), k);
    U.uDir.value.copy(_dir).normalize();
}

// How far the scene can be seen: the moods' fog is for a courtyard; a region on terrain sees further.
const view = { k: 1, far: 95 };
/** How far the scene is drawn (after the device's share): culling follows it. */
export const viewFar = () => view.far;
/** Set how far the world is visible (metres to the far fog at day; 95 is the courtyard). */
export function setView(far = 95) {
    far *= quality.viewK;
    view.far = far;
    view.k = Math.max(0.5, far / MOODS.day.fogFar);
    camera.far = Math.max(200, far * 1.6);
    camera.updateProjectionMatrix();
    const m = MOODS[setMood.current] || MOODS.day;
    _applyMood(m, m, 1);
}

/** Change the light to `name` over `dur` seconds (0: at once). */
export function setMood(name, dur = 0) {
    const to = MOODS[name] || MOODS.day;
    const from = mood?.to || MOODS[setMood.current] || MOODS.day;
    setMood.current = name;
    if (!dur) { _applyMood(to, to, 1); mood = null; return; }
    mood = { from, to, t: 0, dur };
}

export function updateMood(dt) {
    if (!mood) return;
    mood.t = Math.min(mood.dur, mood.t + dt);
    _applyMood(mood.from, mood.to, mood.t / mood.dur);
    if (mood.t >= mood.dur) mood = null;
}

/** Keep the sun's shadow box centred on what matters. */
export function followSun(p) {
    sun.position.copy(p).add(_dir);
    sunTarget.position.copy(p);
}

/** Let the GPU go (the editor's Play mode starts and stops the game). */
export function dispose() {
    removeEventListener('resize', resize);
    scene?.traverse(o => { o.geometry?.dispose(); });
    post?.dispose();
    unwatch?.(); unwatch = null;                     // on purpose: not a fault
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = scene = camera = post = null;
}

let _frameNo = 0, unwatch = null;
/**
 * Draw. `dt`: how far the wind (foliage, clouds, cloth) moves on. `views`: several pictures side by side instead of one: [{ camera, x, y, w, h }],
 * each one's share of the screen from the top left, 0..1 (training/Halves.js). The shadows are the same for all of them, and drawn once.
 */
export function render(dt = 0, views = null) {
    if (renderer.getContext().isContextLost()) return;                    // taken away, and the canvas is told a moment later (Faults.js): three would throw in between
    wind.time.value += dt;
    if (_frameNo++ % LEVELS[quality.level].shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
    renderer.info.reset();
    const finish = quality.post && quality.level < LEVELS.length - 1;
    if (views) _views(views, finish);
    else {
        renderer.setRenderTarget(finish ? post.target() : null);
        renderer.render(scene, camera);
        if (finish) post.render(camera, air.dir.value, air.sun.value);
    }
    Post.tick(dt);
}

function _views(views, finish) {
    const W = innerWidth, H = innerHeight, r = renderer.getPixelRatio();
    for (const v of views) {
        const x = Math.round(v.x * W), y = Math.round(v.y * H), w = Math.round((v.x + v.w) * W) - x, h = Math.round((v.y + v.h) * H) - y;
        renderer.setViewport(x, H - y - h, w, h); renderer.setScissor(x, H - y - h, w, h); renderer.setScissorTest(true);
        renderer.setRenderTarget(finish ? post.target(Math.floor(w * r), Math.floor(h * r)) : null);
        renderer.render(scene, v.camera);
        if (finish) post.render(v.camera, air.dir.value, air.sun.value);
    }
    renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
}

function _setLevel(n) {
    quality.level = n;
    const L = LEVELS[n];
    quality.fx = L.fx;
    const size = Math.round(quality.shadowSize * L.shadowSize);
    if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;                       // three makes a new one at the new size
    }
    renderer.shadowMap.needsUpdate = true;
}

/** The player's choice: 'auto' trades sharpness for frames as it goes; 'high' holds everything; 'battery' draws less, always. */
export function setQuality(mode) {
    if (!renderer) return;
    quality.adaptive = mode !== 'high';
    quality.maxRatio = mode === 'battery' ? Math.min(1, devicePixelRatio || 1) : Math.min(devicePixelRatio || 1, 2);
    quality.minRatio = Math.min(quality.maxRatio, mode === 'battery' ? 0.7 : quality.tier === 'mobile' ? 0.85 : Math.max(0.6, quality.maxRatio * 0.5));
    quality.pixelRatio = mode === 'auto' && quality.tier === 'mobile' ? Math.min(quality.maxRatio, 1.5) : quality.maxRatio;
    if (quality.soft && mode === 'auto') quality.pixelRatio = quality.minRatio = Math.min(quality.minRatio, 0.6);
    quality.floor = mode === 'battery' ? 2 : 0;                    // the best rung of the ladder it may climb back to
    quality.post = mode === 'high' || (mode !== 'battery' && !quality.soft);
    _setLevel(quality.floor);
    _pace.set(_limits());
    renderer.setPixelRatio(quality.pixelRatio); renderer.setSize(innerWidth, innerHeight);
}

/** Compile every material in the scene (and `extra` ones the effects will use) now, while loading, not mid-fight. */
export function warm(extra = []) {
    const holder = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    for (const m of new Set(extra)) holder.add(m.isSpriteMaterial ? new THREE.Sprite(m) : new THREE.Mesh(geo, m));
    holder.position.copy(camera.position).add(new THREE.Vector3(0, 0, -2).applyQuaternion(camera.quaternion));
    scene.add(holder);
    try { renderer.compile(scene, camera); } catch (e) { /* compiling ahead is an optimisation only */ }
    scene.remove(holder);
    geo.dispose();
}

/** Hold the frame rate (Pace.js): call once a frame with the real (unclamped) frame time. */
export function adapt(frameSecs) {
    if (!quality.adaptive || !renderer || !_pace.frame(frameSecs)) return;
    if (_pace.level !== quality.level) _setLevel(_pace.level);
    if (_pace.ratio !== quality.pixelRatio) { quality.pixelRatio = _pace.ratio; renderer.setPixelRatio(quality.pixelRatio); }     // sizes the canvas too
}
const _limits = () => ({ ratio: quality.pixelRatio, min: quality.minRatio, max: quality.maxRatio, level: quality.level, floor: quality.floor || 0, last: LEVELS.length - 1 });
export function info() { return renderer.info.render; }
export function get() { return { renderer, scene, camera }; }
