// ============================================================
// FACES — small pictures of the fighters, for the tournament's board (Board.js)
// ============================================================
//
// Each is taken once, of the real model (story/Npc.js), and kept as a picture. One a frame, on a renderer of its own that
// is let go of as soon as the last is taken: a phone has few of these to give (MyLook.js).
// ============================================================
import { THREE } from '../engine/lib.js';
import { HeroAnimator } from '../art/HeroModel.js';
import { fighterLook } from '../data/looks.js';
import { npcModel } from '../story/Npc.js';

const SIZE = 132, kept = new Map(), key = a => (a || []).join();
let gl = null, scene = null, cam = null, queue = [], raf = 0;

/** The picture of look `a` (data/looks.js FIGHTER's numbers), or null while it is still to be taken; `then()` once it is. */
export function face(a, then) {
    const k = key(a), at = kept.get(k); if (at) return at;
    const q = queue.find(q => q.k === k); if (q) { if (then) q.then.add(then); } else { queue.push({ k, a, then: new Set(then ? [then] : []) }); raf ||= requestAnimationFrame(_next); }
    return null;
}
function _open() {
    if (gl) return true;
    try { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { console.warn('[faces] no pictures', e); return false; }
    gl.setSize(SIZE, SIZE, false); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20); cam.position.set(0.5, 1.72, 2.05); cam.lookAt(0, 1.54, 0);
    const sun = new THREE.DirectionalLight(0xffe2bc, 6.4), rim = new THREE.DirectionalLight(0x9ec4ff, 3.4); sun.position.set(1.6, 2.2, 3); rim.position.set(-2.4, 1.8, -2.2);
    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5a4a38, 2.5), sun, rim);
    return true;
}
function _next() {
    raf = 0; const q = queue.shift();
    if (!q || !_open()) { queue.length = 0; return _close(); }
    try {
        const rig = npcModel(fighterLook(q.a)), anim = new HeroAnimator(rig); anim.update(0.016, {}); rig.root.rotation.y = 0.1; scene.add(rig.root);
        gl.render(scene, cam); kept.set(q.k, gl.domElement.toDataURL('image/png'));
        scene.remove(rig.root); rig.root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); });
    } catch (e) { console.warn('[faces]', e); kept.set(q.k, 'data:,'); }
    q.then.forEach(f => f());
    if (queue.length) raf = requestAnimationFrame(_next); else _close();
}
function _close() { if (gl) { gl.dispose(); gl.forceContextLoss(); } gl = scene = cam = null; }
/** Nobody is looking any more. */
export function hush() { queue.length = 0; cancelAnimationFrame(raf); raf = 0; _close(); }
