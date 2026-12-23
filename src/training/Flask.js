// ============================================================
// FLASK — the water a bender carries, in a gourd at the hip
// ============================================================
//
// Water with no pond, puddle or ice near it is poured from here (Stories.near
// looks for those first). Everyone in the arena who is a person wears one; it
// hangs from the hips, so it swings with the walk and falls with the body.
// ============================================================
import { THREE } from '../engine/lib.js';
import { Kit, at } from '../engine/Kit.js';
import { FLASK } from '../data/training.js';

/** Hang one on `rig` (once). */
export function wear(rig) {
    if (!rig?.hips || rig.flask) return;
    const k = new Kit(), g = new THREE.Group(), hide = 0xb8763a, dark = 0x5a3a20, cord = 0xe8d9b0;
    k.loft('body', [{ y: -0.15, r: 0.03 }, { y: -0.135, r: 0.066 }, { y: -0.085, r: 0.09 }, { y: -0.03, r: 0.076 }, { y: 0.01, r: 0.045 }, { y: 0.05, r: 0.052 }, { y: 0.085, r: 0.036 }, { y: 0.11, r: 0.024 }], 12, null, hide);
    k.loft('body', [{ y: -0.004, r: 0.05 }, { y: 0.012, r: 0.053 }, { y: 0.026, r: 0.05 }], 10, null, cord);
    k.loft('body', [{ y: 0.105, r: 0.029 }, { y: 0.135, r: 0.031 }], 8, null, dark);
    k.box('body', 0.018, 0.12, 0.012, at(0.05, 0.08, 0, 0, 0, -0.75), dark, { ch: 0.004 });
    g.add(k.build());
    g.position.set(...FLASK.at); g.rotation.set(...FLASK.lean);
    rig.hips.add(g);
    rig.flask = g;
}
/** Where water leaves it; null without one. */
export function mouth(rig, out) {
    if (!rig?.flask) return null;
    rig.flask.updateWorldMatrix(true, false);
    return out.set(0, 0.15, 0).applyMatrix4(rig.flask.matrixWorld);
}
/** The palm of the hand that throws; null without a person's arms. */
export function palm(rig, out, i = 1) {
    const e = rig?.elbow?.[i];
    if (!e) return null;
    e.updateWorldMatrix(true, false);
    return out.set(0, -0.32, 0.02).applyMatrix4(e.matrixWorld);
}
