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
//
// Seven small passes. The quality ladder drops it at its last rung
// (Renderer.LEVELS), and 'battery' never has it.
// ============================================================
import { THREE } from './lib.js';
import { POST } from '../data/look.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const _mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const _v = new THREE.Vector3(), _size = new THREE.Vector2();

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
            void main() {
                vec3 c = texture2D(tMap, vUv).rgb;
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
            }`, { tMap: t(), tA: t(), tB: t(), tC: t(), tR: t(), uSunCol: { value: new THREE.Color() }, uGlow: { value: POST.glow }, uShafts: { value: POST.shafts }, uSat: { value: POST.saturation }, uCon: { value: POST.contrast }, uVig: { value: POST.vignette } });
        this.w = this.h = 0;
    }

    _resize(w, h) {
        this._free();
        this.w = w; this.h = h;
        this.frame = new THREE.FramebufferTexture(w, h);
        this.frame.minFilter = this.frame.magFilter = THREE.LinearFilter; this.frame.generateMipmaps = false;
        const rt = k => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { depthBuffer: false });
        this.levels = [4, 8, 16].map(k => [rt(k), rt(k)]);
        this.ray = rt(8);
    }
    _pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }

    /** After the scene has been drawn to the canvas. `sun`: where it stands from here (a direction), and its colour on screen. */
    render(camera, sunDir, sunCol) {
        const r = this.r, clear = r.autoClear;
        r.getDrawingBufferSize(_size);
        if (_size.x !== this.w || _size.y !== this.h) this._resize(_size.x, _size.y);
        r.copyFramebufferToTexture(this.frame);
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
        this._pass(this.final, null);
        r.autoClear = clear;
    }
    _free() { this.frame?.dispose(); this.levels?.flat().forEach(t => t.dispose()); this.ray?.dispose(); }
    dispose() { this._free(); for (const m of [this.bright, this.blur, this.rays, this.final]) m.dispose(); this.quad.geometry.dispose(); }
}
