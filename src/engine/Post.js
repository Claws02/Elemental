// ============================================================
// POST — the finished picture: glow, shafts of light, colour
// ============================================================
//
// Works on the frame as drawn (tone-mapped, on the canvas), so no material
// needs to know about it: the canvas is copied to a texture, what is bright
// AND colourful (fire, runes, lightning, water's glint; not a white wall or a
// pale sky) is blurred at a quarter, an eighth and a sixteenth of the size,
// and one last pass puts it back with the colour grade:
//
//   glow       round anything that burns or shines
//   shafts     from the sun, when it is in view and something stands in its way
//   grade      deeper contrast, richer colour, warm lights and cool shadows
//   vignette   the corners fall away a little
//   lenses     places where light bends: hard-pressed air, a shockwave, the heat
//              over a fire, the inside of a ball of water. Anyone may ask for one
//              with lens(); it costs one shifted texture read, not another pass
//
// Seven small passes. The quality ladder drops it at its last rung
// (Renderer.LEVELS), and 'battery' never has it.
// ============================================================
import { THREE } from './lib.js';
import { POST } from '../data/look.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const _mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const _v = new THREE.Vector3(), _size = new THREE.Vector2();

const LENSES = 6;
const lenses = [];
/** Bend the light at `p`, `r` m across, by `k` (0.02 is plain to see), for `secs` (0: this frame). `ring`: a wave going out, not a lump. */
export function lens(p, r, k, { secs = 0, ring = false } = {}) { if (lenses.length < 24) lenses.push({ p: new THREE.Vector3(p.x, p.y, p.z), r, k, secs, ring, t: 0 }); }

export class Post {
    constructor(renderer) {
        this.r = renderer;
        this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
        this.quad.frustumCulled = false;
        this.scene = new THREE.Scene();
        this.scene.add(this.quad);
        const t = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
        this.bright = _mat(/* glsl */`
            uniform sampler2D tMap; uniform vec2 uPx;
            vec3 pick(vec2 o) {
                vec3 c = texture2D(tMap, vUv + o * uPx).rgb;
                float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, 1e-3);
                return c * smoothstep(0.78, 1.0, hi) * (0.05 + smoothstep(0.25, 0.7, sat));
            }
            void main() { gl_FragColor = vec4((pick(vec2(-1.0, -1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0, 1.0))) * 0.25, 1.0); }`, { tMap: t(), uPx: px() });
        this.blur = _mat(/* glsl */`
            uniform sampler2D tMap; uniform vec2 uPx;
            void main() {
                vec3 c = texture2D(tMap, vUv).rgb * 0.227;
                c += (texture2D(tMap, vUv + uPx * 1.385).rgb + texture2D(tMap, vUv - uPx * 1.385).rgb) * 0.316;
                c += (texture2D(tMap, vUv + uPx * 3.231).rgb + texture2D(tMap, vUv - uPx * 3.231).rgb) * 0.0705;
                gl_FragColor = vec4(c, 1.0);
            }`, { tMap: t(), uPx: px() });
        // The sun's light smeared away from it: what stands in front leaves its shadow in the smear.
        this.rays = _mat(/* glsl */`
            uniform sampler2D tMap; uniform vec2 uSun; uniform float uK;
            void main() {
                vec2 d = (uSun - vUv) / 14.0, p = vUv; float sum = 0.0, w = 1.0;
                for (int i = 0; i < 14; i++) { p += d; float l = dot(texture2D(tMap, clamp(p, 0.0, 1.0)).rgb, vec3(0.333)); sum += smoothstep(0.62, 0.95, l) * w * smoothstep(0.55, 0.0, distance(p, uSun)); w *= 0.93; }
                gl_FragColor = vec4(vec3(sum / 9.0 * uK), 1.0);
            }`, { tMap: t(), uSun: px(), uK: { value: 0 } });
        this.final = _mat(/* glsl */`
            uniform sampler2D tMap, tA, tB, tC, tR; uniform vec3 uSunCol; uniform float uGlow, uShafts, uSat, uCon, uVig;
            uniform vec4 uLens[${LENSES}]; uniform float uRing[${LENSES}], uAspect, uTime; uniform int uLenses;
            void main() {
                vec2 uv = vUv;
                for (int i = 0; i < ${LENSES}; i++) {
                    if (i >= uLenses) break;
                    vec4 L = uLens[i]; vec2 d = (vUv - L.xy) * vec2(uAspect, 1.0); float q = length(d) / L.z;
                    if (q < 1.0) uv -= d / max(length(d), 1e-4) / vec2(uAspect, 1.0) * L.w * (uRing[i] > 0.5 ? smoothstep(0.55, 0.85, q) * smoothstep(1.0, 0.85, q) : (q * (1.0 - q * q) * 2.4 + sin(q * 15.0 - uTime * 21.0) * (1.0 - q) * 0.35));
                }
                vec3 c = texture2D(tMap, uv).rgb;
                vec3 g = texture2D(tA, vUv).rgb * 0.5 + texture2D(tB, vUv).rgb * 0.75 + texture2D(tC, vUv).rgb;
                g += uSunCol * texture2D(tR, vUv).r * uShafts;
                c = mix(c, c * c * (3.0 - 2.0 * c), uCon * smoothstep(0.0, 0.35, max(c.r, max(c.g, c.b))));                                  // contrast, without clipping either end
                float l = dot(c, vec3(0.299, 0.587, 0.114));
                c = mix(vec3(l), c, uSat);
                c *= mix(vec3(0.94, 0.98, 1.08), vec3(1.045, 1.01, 0.965), smoothstep(0.1, 0.6, l) * smoothstep(1.0, 0.75, l));    // cool shadows, warm lights
                c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(g * uGlow, 0.0, 1.0));             // light on light, never past white
                vec2 q = vUv - 0.5;
                c *= 1.0 - uVig * smoothstep(0.18, 0.62, dot(q, q) * 1.5);
                gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, 1.0);
            }`, { tMap: t(), tA: t(), tB: t(), tC: t(), tR: t(), uSunCol: { value: new THREE.Color() }, uGlow: { value: POST.glow }, uShafts: { value: POST.shafts }, uSat: { value: POST.saturation }, uCon: { value: POST.contrast }, uVig: { value: POST.vignette },
                uLens: { value: Array.from({ length: LENSES }, () => new THREE.Vector4()) }, uRing: { value: new Array(LENSES).fill(0) }, uLenses: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 } });
        this.w = this.h = 0;
    }

    _resize(w, h) {
        this._free();
        this.w = w; this.h = h;
        // The scene is drawn here, its edges smoothed by the chip as it goes, and read once by the passes. Drawn to the screen and
        // copied from it (until 2026-12-23), a phone's chip had to put the whole frame away and fetch it back in the middle.
        this.whole = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true, internalFormat: 'RGBA8', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
        this.whole.texture.colorSpace = THREE.SRGBColorSpace; this.whole.texture.internalFormat = 'RGBA8';
        this.whole.isXRRenderTarget = true;                // three's word for "this is a screen": the colours come out finished, as they would there
        this.frame = this.whole.texture;
        const rt = k => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { depthBuffer: false });
        this.levels = [4, 8, 16].map(k => [rt(k), rt(k)]);
        this.ray = rt(8);
    }
    _pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }

    /** Where to draw the scene, so that render() can finish it: as big as the screen, or `w` by `h` pixels of it. */
    target(w = 0, h = 0) { if (w) _size.set(w, h); else this.r.getDrawingBufferSize(_size); if (_size.x !== this.w || _size.y !== this.h) this._resize(_size.x, _size.y); return this.whole; }
    /** After the scene has been drawn to target(). `sun`: where it stands from here (a direction), and its colour on screen. */
    render(camera, sunDir, sunCol) {
        const r = this.r, clear = r.autoClear;
        r.autoClear = false;
        const B = this.bright.uniforms, U = this.blur.uniforms;
        let from = this.frame, fw = this.w, fh = this.h, mat = this.bright;
        for (const [a, b] of this.levels) {
            if (mat === this.bright) { B.tMap.value = from; B.uPx.value.set(1 / fw, 1 / fh); this._pass(this.bright, a); }
            else { U.tMap.value = from; U.uPx.value.set(0.5 / fw, 0.5 / fh); this._pass(this.blur, a); }
            U.tMap.value = a.texture; U.uPx.value.set(1 / a.width, 0); this._pass(this.blur, b);
            U.tMap.value = b.texture; U.uPx.value.set(0, 1 / a.height); this._pass(this.blur, a);
            from = a.texture; fw = a.width; fh = a.height; mat = this.blur;
        }
        // Shafts: only with the sun ahead and near the picture.
        _v.copy(sunDir).multiplyScalar(100).add(camera.position).project(camera);
        const away = Math.max(Math.abs(_v.x), Math.abs(_v.y)), k = _v.z < 1 ? Math.max(0, Math.min(1, (1.7 - away) / 0.7)) : 0;
        this.rays.uniforms.uK.value = k;
        if (k > 0 || this.lit) { this.rays.uniforms.tMap.value = this.frame; this.rays.uniforms.uSun.value.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5); this._pass(this.rays, this.ray); }
        this.lit = k > 0;
        const F = this.final.uniforms;
        F.tMap.value = this.frame; F.tA.value = this.levels[0][0].texture; F.tB.value = this.levels[1][0].texture; F.tC.value = this.levels[2][0].texture; F.tR.value = this.ray.texture;
        F.uSunCol.value.copy(sunCol);
        this._lenses(camera, F);
        this._pass(this.final, null);
        r.autoClear = clear;
    }
    // The nearest few, as circles on the screen. A lens for this frame only is dropped once drawn.
    _lenses(camera, F) {
        let n = 0;
        const up = camera.projectionMatrix.elements[5] * 0.5;
        for (const l of lenses) {
            const k = l.secs ? 1 - l.t / l.secs : 1, z = -_v.copy(l.p).applyMatrix4(camera.matrixWorldInverse).z;
            if (n >= LENSES || k <= 0 || z < 1) continue;
            const r = l.r * (l.ring ? 0.25 + 0.75 * Math.sqrt(1 - k) : 1) * up / z;
            _v.applyMatrix4(camera.projectionMatrix);
            F.uRing.value[n] = l.ring ? 1 : 0;
            F.uLens.value[n++].set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5, r, l.k * k * Math.min(1, r * 6));
        }
        F.uLenses.value = n; F.uAspect.value = this.w / this.h; F.uTime.value = performance.now() / 1000 % 100;
    }
    /** Time goes on for the lenses, whether or not they are drawn (Renderer.render). */
    static tick(dt) { for (let i = lenses.length - 1; i >= 0; i--) { const l = lenses[i]; if ((l.t += dt) >= l.secs) lenses.splice(i, 1); } }
    _free() { this.whole?.dispose(); this.levels?.flat().forEach(t => t.dispose()); this.ray?.dispose(); }
    dispose() { this._free(); for (const m of [this.bright, this.blur, this.rays, this.final]) m.dispose(); this.quad.geometry.dispose(); }
}
