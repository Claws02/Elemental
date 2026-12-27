// ============================================================
// HERO — the protagonist, modelled and rigged in code
// ============================================================
//
// Jointed, so the hero can reach for a boulder, hurl it and brace against the
// recoil:
//
//   root                world placement and facing (rotation.y)
//    ├ shadow           contact disc, stays on the ground
//    └ hips             bob, lean, squash and stretch
//       ├ pelvis, sash and tunic skirt
//       ├ thigh[L/R] → knee[L/R] → shin + boot
//       └ spine         twist and lean
//          ├ chest, mantle, belt, element stone
//          ├ cloak      pivots at the shoulders; a cloth of four sprung segments hangs from it
//          ├ neck → head
//          └ shoulder[L/R] → elbow[L/R] → forearm + hand (conduit veins glow on the forearms)
//
// Bodies are lofted (Kit.loft, Kit.limb): tapered, smooth-shaded, a few hundred
// triangles a part, about five thousand in all, in some sixteen draw calls.
// Rotations: a limb hangs along -Y from its joint, and the hero faces +Z, so a
// NEGATIVE rotation.x swings a limb forward.
//
// Everyone in the world is built here (story/Npc.js adds what they wear). Only
// a CONDUIT (the hero; a look with `conduit`) has the stone and the veins.
// Height: 1.8 units. The hips sit at 0.95.
// ============================================================

import { THREE } from '../engine/lib.js';
import { Kit, at, kitMaterials } from '../engine/Kit.js';
import { HERO, ELEMENT } from './Palette.js';
import { Ground } from '../world/Ground.js';
import { Face, buildFace } from './Face.js';

const HIP_Y = 0.95;

function _part(fn) {
    const k = new Kit();
    fn(k);
    return k.build();
}

function _joint(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
}

// ---- the cloak ------------------------------------------------------------------------------
// A cloth of ROWS segments × COLS columns, both faces and a trimmed hem in one mesh. Each row is a sprung hinge
// on the one above: it trails behind a run, lifts in a fall, snaps in a gust, and spreads into a wing in a glide.
const CLOTH = { rows: 5, cols: 7, len: 0.92, top: 0.4, foot: 0.68, k: 60, damp: 9 };

class Cloth {
    constructor(outer, inner, trim) {
        const { rows, cols } = CLOTH, n = rows * cols;
        this.pos = new Float32Array(n * 2 * 3); this.nor = new Float32Array(n * 2 * 3);
        const col = new Float32Array(n * 2 * 3), idx = [], c = [new THREE.Color(outer), new THREE.Color(inner), new THREE.Color(trim)];
        for (let f = 0; f < 2; f++) for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
            const q = r === rows - 1 ? c[2] : c[f], shade = (1 - 0.12 * r / rows) * (i % 2 ? 0.86 : 1.04), o = (f * n + r * cols + i) * 3;      // the folds: every other column in shade
            col[o] = q.r * shade; col[o + 1] = q.g * shade; col[o + 2] = q.b * shade;
            if (r < rows - 1 && i < cols - 1) {
                const a = f * n + r * cols + i, b = a + 1, d = a + cols, e = d + 1;
                if (f) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.setIndex(idx);
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.4, -0.3), 1.6);
        this.mesh = new THREE.Mesh(g, kitMaterials().body);
        this.mesh.castShadow = this.mesh.receiveShadow = true;
        this.mesh.name = 'cloth';
        this.a = new Float32Array(rows); this.v = new Float32Array(rows);           // each segment's bend, and how fast it's bending
        this.side = 0; this.sideV = 0; this.wing = 0; this.t = Math.random() * 9;
        this.write();
    }

    /** `lift` radians the hem wants to trail back, `sway` sideways, `wing` 0..1 spread for a glide, `flap` how lively. */
    update(dt, { lift = 0, sway = 0, wing = 0, flap = 0.3 }) {
        const { rows, k, damp } = CLOTH;
        dt = Math.min(dt, 0.05);
        this.t += dt;
        this.wing += (wing - this.wing) * Math.min(1, dt * 9);
        for (let r = 1; r < rows; r++) {
            const u = r / (rows - 1);
            const want = lift * 0.3 * (1.3 - u) + Math.sin(this.t * (3 + flap * 7) - r * 1.1) * 0.09 * flap * u;
            this.v[r] += ((want - this.a[r]) * k * (1.15 - 0.45 * u) - this.v[r] * damp) * dt;      // the hem is slowest: it follows
            this.a[r] = Math.max(-0.5, Math.min(0.9, this.a[r] + this.v[r] * dt));
        }
        this.sideV += ((sway - this.side) * 40 - this.sideV * 7) * dt;
        this.side = Math.max(-0.7, Math.min(0.7, this.side + this.sideV * dt));
        this.write();
    }

    write() {
        const { rows, cols, len, top, foot } = CLOTH, P = this.pos, N = this.nor, n = rows * cols, seg = len / (rows - 1), w = this.wing;
        let y = 0, z = -0.045, ang = 0;
        for (let r = 0; r < rows; r++) {
            if (r) { ang += this.a[r]; y -= Math.cos(ang) * seg; z -= Math.sin(ang) * seg; }
            const u = r / (rows - 1), half = (top + (foot - top) * u) / 2 * (1 + w * 1.7 * Math.min(1, u * 2.4)), dx = this.side * u * u * 0.6;
            for (let i = 0; i < cols; i++) {
                const s = i / (cols - 1) * 2 - 1, o = (r * cols + i) * 3;
                const fold = (i % 2 ? -0.022 : 0.012) * (0.3 + u) * (1 - w * 0.6);
                P[o] = s * half + dx;
                P[o + 1] = y - Math.abs(s) * 0.03 * u - w * s * s * 0.08;
                P[o + 2] = z + fold + s * s * 0.075 * (1 - u * 0.4) * (1 - w) - 0.035 * Math.sin(Math.min(1, u * 2.2) * Math.PI) * (1 - s * s);              // wrapped round the back
            }
        }
        // Normals from the neighbours; the inner face a hair inside the outer, facing the other way.
        for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
            const o = (r * cols + i) * 3, l = (r * cols + Math.max(0, i - 1)) * 3, q = (r * cols + Math.min(cols - 1, i + 1)) * 3, a = (Math.max(0, r - 1) * cols + i) * 3, b = (Math.min(rows - 1, r + 1) * cols + i) * 3;
            const ux = P[q] - P[l], uy = P[q + 1] - P[l + 1], uz = P[q + 2] - P[l + 2], vx = P[b] - P[a], vy = P[b + 1] - P[a + 1], vz = P[b + 2] - P[a + 2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
            N[o] = nx; N[o + 1] = ny; N[o + 2] = nz;
            const e = o + n * 3;
            N[e] = -nx; N[e + 1] = -ny; N[e + 2] = -nz;
            P[e] = P[o] - nx * 0.012; P[e + 1] = P[o + 1] - ny * 0.012; P[e + 2] = P[o + 2] - nz * 0.012;
        }
        const g = this.mesh?.geometry;
        if (g) { g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; }
    }
}

// ---- the hair ---------------------------------------------------------------------------------
// `C.style`, on the neck: the crown is at 0.33, the brow at 0.27, the ears at 0.185, the shoulders at 0. Under a hood or a
// helm (`C.capped`) only what hangs below it is there. As everybody in the story has it: tied.
function _hair(k, C) {
    const style = C.style || 'tied', on = !C.capped;
    if (style === 'bald') return;
    const cap = () => k.loft('body', [{ y: 0.12, rx: 0.07, rz: 0.03, z: -0.105 }, { y: 0.18, rx: 0.112, rz: 0.09, z: -0.045 }, { y: 0.25, rx: 0.122, rz: 0.118, z: -0.018 }, { y: 0.31, rx: 0.108, rz: 0.112, z: -0.008 }, { y: 0.35, rx: 0.055, rz: 0.06, z: -0.014 }], 14, null, C.hair);
    const lock = (x, y, z, rx, rz, len, r) => k.loft('body', [{ y: 0, r }, { y: len * 0.5, r: r * 0.85, z: 0.008 }, { y: len, r: 0.003 }], 6, at(x, y, z, rx, 0, rz), C.hair);
    const brow = (l = 1) => { for (const [x, z, rx, rz, n] of [[-0.07, 0.085, 2.35, -0.5, 0.1], [-0.03, 0.105, 2.2, -0.35, 0.11], [0.02, 0.108, 2.15, -0.2, 0.1], [0.065, 0.09, 2.3, 0.3, 0.09]]) lock(x, 0.315, z, rx, rz, n * l, 0.028); };
    const sides = () => { for (const s of [-1, 1]) lock(s * 0.108, 0.255, 0.035, Math.PI - 0.1, s * 0.05, 0.11, 0.022); };
    const ball = (x, y, z, r, c = C.hair) => k.geo('body', new THREE.IcosahedronGeometry(r, 1), at(x, y, z), c);
    if (style !== 'crest') cap();
    switch (style) {
    case 'tied':          // locks swept over the brow and past the ears, a tied tuft behind
        if (on) brow(); sides();
        if (C.capped === 'cowl') break;
        for (let i = 0; i < 3; i++) lock((i - 1) * 0.02, 0.24, -0.115, -2.35 - i * 0.15, (i - 1) * 0.15, 0.14, 0.03);
        k.geo('body', new THREE.TorusGeometry(0.026, 0.008, 4, 9), at(0, 0.235, -0.126, 0.7), C.trim);
        break;
    case 'short': if (on) { brow(0.6); for (let i = 0; i < 5; i++) lock((i - 2) * 0.04, 0.325, 0.03 - Math.abs(i - 2) * 0.012, 0.9, (2 - i) * 0.25, 0.075, 0.026); } break;
    case 'long':          // parted, and down past the shoulders
        if (on) for (const s of [-1, 1]) { lock(s * 0.02, 0.33, 0.085, 2.3, s * 0.95, 0.13, 0.03); lock(s * 0.05, 0.322, 0.075, 2.5, s * 0.8, 0.13, 0.03); }
        if (C.capped !== 'cowl') k.loft('body', [{ y: -0.09, rx: 0.06, rz: 0.016, z: -0.165 }, { y: -0.02, rx: 0.115, rz: 0.034, z: -0.16 }, { y: 0.08, rx: 0.128, rz: 0.05, z: -0.115 }, { y: 0.18, rx: 0.13, rz: 0.075, z: -0.062 }, { y: 0.27, rx: 0.118, rz: 0.09, z: -0.035 }], 12, null, C.hair);
        for (const s of [-1, 1]) k.loft('body', [{ y: -0.03, r: 0.006, x: s * 0.125, z: 0.05 }, { y: 0.06, r: 0.024, x: s * 0.128, z: 0.03 }, { y: 0.17, r: 0.028, x: s * 0.12, z: 0.02 }, { y: 0.27, r: 0.02, x: s * 0.1, z: 0.03 }], 7, null, C.hair);
        break;
    case 'curls':         // all round, close and full
        for (let i = 0; i < 44; i++) {
            const y = 1 - i / 43 * 1.25, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
            if (z > 0.35 && y < 0.42 || !on && (y > -0.1 || z > -0.35)) continue;
            ball(x * 0.122, 0.235 + y * 0.118, z * 0.122 - 0.012, 0.036 + (i % 3) * 0.005);
        }
        break;
    case 'knot':          // drawn up tight
        if (on) { k.geo('body', new THREE.TorusGeometry(0.03, 0.011, 5, 10), at(0, 0.358, -0.03, Math.PI / 2 - 0.35), C.trim); ball(0, 0.405, -0.045, 0.056); ball(0.012, 0.425, -0.06, 0.036); }
        break;
    case 'braids':        // forward over each shoulder, a bead at the end
        if (on) brow(0.8);
        for (const s of [-1, 1]) {
            for (let i = 0; i < 8; i++) k.geo('body', new THREE.SphereGeometry(0.027 - i * 0.0013, 7, 5), at(s * (0.112 + Math.sin(i / 7 * 2.4) * 0.03), 0.18 - i * 0.043, 0.0 + i * 0.0225, 0, 0, s * (i % 2 ? 0.5 : -0.5), 1, 1.15, 0.85), C.hair);
            k.geo('body', new THREE.SphereGeometry(0.02, 7, 5), at(s * 0.132, -0.158, 0.178), C.trim);
        }
        break;
    case 'crest':         // the sides bare, a ridge from the brow to the neck
        if (on) for (let i = 0; i < 9; i++) { const a = 1.0 - i * 0.33, y = 0.215 + Math.cos(a) * 0.105, z = Math.sin(a) * 0.115 - 0.008; k.loft('body', [{ y: 0, rx: 0.026, rz: 0.03 }, { y: 0.045, rx: 0.02, rz: 0.027 }, { y: 0.105 - Math.abs(i - 3.5) * 0.007, rx: 0.003, rz: 0.006, z: -0.03 }], 6, at(0, y, z, a), C.hair); }
        break;
    }
}

/** Other clothes on a rig that is in use: what was built for it goes, `fresh`'s takes its place, and whoever holds the rig, or its root, goes on holding it. */
export function redress(rig, fresh) {
    const root = rig.root;
    for (const o of root.children.filter(o => o === rig.shadow || o === rig.hips || o.name === 'joined')) { root.remove(o); o.traverse(q => { q.geometry?.dispose(); q.skeleton?.dispose(); }); }
    root.add(...fresh.root.children);
    delete rig.flask;
    return Object.assign(rig, fresh, { root });
}

export function buildHero(look = null) {
    const C = { ...HERO, ...look }, conduit = !look || !look.scale || !!look.conduit;       // (a creator look has colours only; a person has a scale)
    const root = new THREE.Group();
    root.name = 'hero';
    const veinMat = new THREE.MeshBasicMaterial({ color: ELEMENT.earth.deep });
    const vein = (parent, fn) => {
        if (!conduit) return;
        const k = new Kit(); k.shadows = false; fn(k);
        const m = k.build().children[0];
        m.material = veinMat;
        parent.add(m);
    };

    // Contact shadow: cheap, always readable, even with shadows off.
    const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 20),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    const dark = c => new THREE.Color(c).multiplyScalar(0.72);
    const hips = _joint(root, 0, HIP_Y, 0);
    hips.add(_part(k => {
        k.loft('body', [{ y: -0.1, rx: 0.15, rz: 0.1 }, { y: -0.02, rx: 0.178, rz: 0.125 }, { y: 0.08, rx: 0.17, rz: 0.118 }], 14, null, C.trouser);
        // Tunic skirt: overlapping panels that hang from the belt and flare over the thighs.
        for (let i = 0; i < 6; i++) {
            const a = (i + 0.5) / 6 * Math.PI * 2, front = Math.sin(a) > 0.3 ? 0.04 : 0;
            const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).multiply(at(0, -0.06 - front / 2, 0.142, -0.2));
            k.box('body', 0.19, 0.26 + front, 0.02, m, i % 2 ? C.tunic : dark(C.tunic), { ch: 0.008, skipBottom: false });
            k.box('body', 0.192, 0.022, 0.024, m.clone().multiply(at(0, -0.12 - front / 2, 0.001)), C.trim);
        }
        // The sash: wound twice, its ends hanging at the left hip.
        k.loft('body', [{ y: 0.0, rx: 0.184, rz: 0.134 }, { y: 0.03, rx: 0.194, rz: 0.144 }, { y: 0.075, rx: 0.186, rz: 0.136 }], 16, at(0, 0, 0, 0, 0, 0.05), C.cloak);
        k.box('body', 0.07, 0.3, 0.018, at(0.165, -0.13, 0.07, -0.06, 0.9, 0.1), C.cloak, { ch: 0.007, skipBottom: false });
        k.box('body', 0.055, 0.23, 0.016, at(0.18, -0.1, 0.035, -0.02, 1.25, 0.16), dark(C.cloak), { ch: 0.006, skipBottom: false });
        k.geo('body', new THREE.IcosahedronGeometry(0.036, 1), at(0.165, 0.03, 0.09), C.cloak);
    }));

    // Legs: a full thigh, a tapering calf, wrapped boots with a turned cuff and a sole.
    const thigh = [], knee = [];
    for (const side of [-1, 1]) {
        const t = _joint(hips, side * 0.1, -0.05, 0);
        t.add(_part(k => { k.limb('body', 0.094, 0.066, 0.45, null, C.trouser, { swell: 0.1, seg: 11 }); }));
        const kn = _joint(t, 0, -0.43, 0);
        kn.add(_part(k => {
            k.geo('body', new THREE.SphereGeometry(0.066, 10, 7), at(0, 0, 0.004), C.trouser);
            k.limb('body', 0.064, 0.05, 0.3, null, C.trouser, { swell: 0.12, seg: 10 });
            k.loft('body', [{ y: -0.44, rx: 0.056, rz: 0.066, z: 0.004 }, { y: -0.36, rx: 0.056, rz: 0.062 }, { y: -0.26, rx: 0.066, rz: 0.07 }, { y: -0.2, rx: 0.072, rz: 0.075 }], 11, null, C.boot);
            k.loft('body', [{ y: -0.245, r: 0.078 }, { y: -0.225, r: 0.084 }, { y: -0.19, r: 0.08 }], 11, null, C.bracer);
            for (let i = 0; i < 2; i++) k.loft('body', [{ y: -0.335 - i * 0.055, rx: 0.062, rz: 0.069 }, { y: -0.315 - i * 0.055, rx: 0.064, rz: 0.071 }], 10, at(0, 0, 0, 0, 0, (i ? 1 : -1) * 0.12), C.belt);
            // The foot: heel to toe, a rounded cap, a sole.
            k.loft('body', [{ y: -0.05, rx: 0.05, rz: 0.04 }, { y: 0.0, rx: 0.058, rz: 0.046 }, { y: 0.08, rx: 0.062, rz: 0.044 }, { y: 0.15, rx: 0.052, rz: 0.034 }, { y: 0.185, rx: 0.03, rz: 0.02 }], 10, at(0, -0.44, 0.02, Math.PI / 2), C.boot);
            k.box('body', 0.12, 0.022, 0.25, at(0, -0.482, 0.075), C.belt, { ch: 0.009, skipBottom: false });
        }));
        thigh.push(t); knee.push(kn);
    }

    const spine = _joint(hips, 0, 0.06, 0);
    spine.add(_part(k => {
        // The torso: waist, ribs, chest, shoulders, sculpted in one loft; a shoulder yoke over it.
        k.loft('body', [{ y: 0, rx: 0.168, rz: 0.118 }, { y: 0.1, rx: 0.17, rz: 0.118 }, { y: 0.2, rx: 0.193, rz: 0.13, z: 0.006 }, { y: 0.31, rx: 0.216, rz: 0.142, z: 0.01 }, { y: 0.39, rx: 0.222, rz: 0.13 }, { y: 0.455, rx: 0.16, rz: 0.1 }, { y: 0.5, rx: 0.075, rz: 0.072 }], 18, null, C.tunic);
        k.loft('body', [{ y: 0.335, rx: 0.236, rz: 0.156 }, { y: 0.36, rx: 0.238, rz: 0.158 }, { y: 0.43, rx: 0.2, rz: 0.128 }, { y: 0.475, rx: 0.12, rz: 0.098 }], 16, null, dark(C.tunic));
        for (const s of [-1, 1]) k.box('body', 0.012, 0.3, 0.016, at(s * 0.035, 0.19, 0.133, -0.05), C.trim, { ch: 0.004 });     // the tunic's worked edge
        k.box('body', 0.14, 0.012, 0.016, at(0, 0.335, 0.155), C.trim);
        // Belt, buckle, crossed strap.
        k.loft('body', [{ y: 0.0, rx: 0.178, rz: 0.13 }, { y: 0.045, rx: 0.18, rz: 0.132 }], 16, null, C.belt);
        k.geo('body', new THREE.TorusGeometry(0.038, 0.011, 5, 12), at(0, 0.022, 0.138), C.trim);
        k.box('body', 0.06, 0.47, 0.018, at(0.02, 0.225, 0.146, -0.06, 0, 0.62), C.belt, { ch: 0.007 });
        k.box('body', 0.03, 0.03, 0.012, at(0.085, 0.31, 0.16, 0, 0, 0.62), C.trim, { ch: 0.005 });
        // The collar: a folded roll, and the clasp the cloak hangs from.
        k.loft('body', [{ y: 0.44, rx: 0.135, rz: 0.115 }, { y: 0.47, rx: 0.145, rz: 0.122 }, { y: 0.515, rx: 0.1, rz: 0.092 }], 14, null, C.trim);
        for (const s of [-1, 1]) k.geo('body', new THREE.SphereGeometry(0.022, 7, 5), at(s * 0.11, 0.425, 0.135), C.trim);
        // The lead shoulder in layered leather: asymmetry reads as "adventurer".
        for (let i = 0; i < 3; i++) k.geo('body', new THREE.SphereGeometry(0.105 - i * 0.012, 11, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), at(0.255 + i * 0.022, 0.41 - i * 0.045, 0, 0, 0, -0.55 - i * 0.18, 1, 0.75, 1.12), i % 2 ? dark(C.bracer) : C.bracer);
        k.geo('body', new THREE.SphereGeometry(0.018, 6, 5), at(0.29, 0.478, 0.0), C.trim);
        // A pouch, a rolled map, a waterskin's cord at the back.
        k.box('body', 0.085, 0.095, 0.05, at(-0.15, -0.035, 0.095, 0, -0.6), C.bracer, { ch: 0.02, skipBottom: false });
        k.box('body', 0.088, 0.035, 0.054, at(-0.15, -0.002, 0.097, 0, -0.6), dark(C.bracer), { ch: 0.012 });
        k.cyl('body', 0.02, 0.02, 0.2, 7, at(-0.03, 0.0, -0.15, 0, 0, 1.45), 0xd8c8a0);
    }));

    // The element stone on the buckle, and the veins it feeds: they take the acting element's colour.
    const stoneMat = new THREE.MeshBasicMaterial({ color: ELEMENT.earth.rune });
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), stoneMat);
    stone.position.set(0, 0.022, 0.155);
    stone.visible = conduit;
    spine.add(stone);
    vein(spine, k => {
        for (const s of [-1, 1]) {
            k.box('body', 0.1, 0.007, 0.008, at(s * 0.09, 0.024, 0.126, 0, s * 0.5, 0), 0xffffff);
            k.box('body', 0.008, 0.13, 0.008, at(s * 0.055, 0.42, 0.112, -0.75, 0, s * -0.5), 0xffffff);
        }
    });

    // Cloak: pivots at the shoulders, a folded hood on top, and the cloth.
    const cloak = _joint(spine, 0, 0.44, -0.12);
    cloak.add(_part(k => {
        k.loft('body', [{ y: -0.1, rx: 0.215, rz: 0.06, z: 0.06 }, { y: -0.03, rx: 0.225, rz: 0.075, z: 0.045 }, { y: 0.03, rx: 0.19, rz: 0.085, z: 0.03 }, { y: 0.065, rx: 0.115, rz: 0.06, z: 0.045 }], 14, null, C.cloak);
        k.loft('body', [{ y: -0.12, rx: 0.02, rz: 0.012, z: -0.03 }, { y: -0.05, rx: 0.1, rz: 0.045, z: -0.02 }, { y: 0.03, rx: 0.135, rz: 0.06, z: -0.005 }, { y: 0.065, rx: 0.12, rz: 0.045, z: 0.015 }], 12, null, C.cloak);      // the hood, down
        k.loft('body', [{ y: 0.056, rx: 0.1, rz: 0.03, z: 0.014 }, { y: 0.07, rx: 0.095, rz: 0.028, z: 0.014 }], 10, null, C.cloakIn);
    }));
    const cloth = new Cloth(C.cloak, C.cloakIn, C.trim);
    cloak.add(cloth.mesh);

    const neck = _joint(spine, 0, 0.5, 0);
    neck.add(_part(k => {
        k.cyl('body', 0.047, 0.056, 0.1, 10, at(0, 0.02, 0), C.skin);
        // The head: chin, jaw, cheekbones, brow, crown.
        k.loft('body', [{ y: 0.055, rx: 0.034, rz: 0.034, z: 0.052 }, { y: 0.08, rx: 0.07, rz: 0.082, z: 0.03 }, { y: 0.13, rx: 0.098, rz: 0.112, z: 0.012 }, { y: 0.19, rx: 0.11, rz: 0.124, z: 0.006 }, { y: 0.25, rx: 0.11, rz: 0.124, z: 0 }, { y: 0.3, rx: 0.09, rz: 0.1, z: -0.008 }, { y: 0.325, rx: 0.045, rz: 0.05, z: -0.012 }], 16, null, C.skin);
        k.loft('body', [{ y: 0.135, rx: 0.02, rz: 0.018, z: 0.128 }, { y: 0.15, rx: 0.019, rz: 0.022, z: 0.128 }, { y: 0.21, rx: 0.011, rz: 0.012, z: 0.122 }], 6, null, C.skin);      // nose
        for (const s of [-1, 1]) {
            k.geo('body', new THREE.SphereGeometry(0.021, 8, 6), at(s * 0.045, 0.197, 0.107, 0, s * 0.3, 0, 1.15, 0.75, 0.55), 0xf0ece2);
            k.geo('body', new THREE.SphereGeometry(0.03, 7, 5), at(s * 0.109, 0.185, -0.004, 0, 0, 0, 0.4, 1, 0.7), C.skin);
        }
        _hair(k, C);
    }));
    const face = buildFace(neck, C, _joint);          // the eyes, the lids, the brows and the mouth: they move

    // Arms: a deltoid and sleeve, a bare forearm in a laced bracer, a hand with fingers.
    const shoulder = [], elbow = [];
    for (const side of [-1, 1]) {
        const sh = _joint(spine, side * 0.25, 0.4, 0);
        sh.add(_part(k => {
            k.geo('body', new THREE.SphereGeometry(0.076, 11, 8), at(side * -0.012, 0.004, 0, 0, 0, 0, 1, 0.95, 1.02), C.tunic);
            k.limb('body', 0.07, 0.054, 0.3, null, C.tunic, { swell: 0.14, seg: 10 });
            k.loft('body', [{ y: -0.29, r: 0.058 }, { y: -0.262, r: 0.061 }], 10, null, C.trim);
        }));
        const el = _joint(sh, 0, -0.29, 0);
        el.add(_part(k => {
            k.limb('body', 0.05, 0.034, 0.26, null, C.skin, { swell: 0.14, seg: 10 });
            k.loft('body', [{ y: -0.235, r: 0.044 }, { y: -0.225, r: 0.049 }, { y: -0.14, r: 0.054 }, { y: -0.075, r: 0.061 }, { y: -0.065, r: 0.056 }], 11, null, C.bracer);
            for (const y of [-0.1, -0.205]) k.loft('body', [{ y: y - 0.008, r: 0.058 - (y < -0.15 ? 0.007 : 0) }, { y: y + 0.008, r: 0.06 - (y < -0.15 ? 0.007 : 0) }], 10, null, C.trim);
            // Palm, four fingers a little curled, a thumb.
            k.geo('body', new THREE.SphereGeometry(0.036, 8, 6), at(0, -0.285, 0.002, 0, 0, 0, 0.62, 1.15, 1.05), C.skin);
            for (let i = 0; i < 4; i++) k.loft('body', [{ y: -0.075 + Math.abs(i - 1.4) * 0.006, r: 0.007 }, { y: -0.035, r: 0.0105, x: side * 0.004 }, { y: 0, r: 0.011 }], 5, at(-side * 0.004, -0.31, -0.024 + i * 0.0165, 0.06, 0, side * -0.12), C.skin);
            k.loft('body', [{ y: -0.055, r: 0.008 }, { y: 0, r: 0.013 }], 5, at(-side * 0.018, -0.275, 0.032, -0.55, 0, side * -0.25), C.skin);
        }));
        vein(el, k => {
            for (let i = 0; i < 3; i++) {
                const a = -0.7 + i * 0.7;
                k.box('body', 0.006, 0.1 + (i === 1 ? 0.03 : 0), 0.006, at(Math.sin(a) * 0.057, -0.15, Math.cos(a) * 0.057, 0.07, a, 0.1 * (i - 1)), 0xffffff);
            }
            k.geo('body', new THREE.OctahedronGeometry(0.014, 0), at(0, -0.215, 0.053), 0xffffff);
        });
        shoulder.push(sh); elbow.push(el);
    }

    const want = new THREE.Color(ELEMENT.earth.rune), have = want.clone(), state = { active: 0, progress: 0, wild: false };
    const rig = {
        root, shadow, hips, spine, neck, face, cloak, cloth, thigh, knee, shoulder, elbow, conduit,
        stone, stoneMat, veinMat, height: 1.8,
        /** The acting element: the stone and the veins cross-fade to it. `active` 0..1 how hard it's being used, `progress` a hold filling, `wild` untamed. */
        setElement(key, { active = 0, progress = 0, wild = false, now = false } = {}) {
            want.setHex(ELEMENT[key].rune);
            Object.assign(state, { active, progress, wild });
            if (now || !conduit) { have.copy(want); stoneMat.color.copy(want); }
        },
        /** Per frame: the colours on their way, the glow for how hard the element is worked. */
        glow(dt, t) {
            if (!conduit) return;
            have.lerp(want, Math.min(1, dt * 9));
            const jitter = state.wild ? 0.7 + 0.6 * Math.abs(Math.sin(t * 23) * Math.sin(t * 7.3 + 1)) : 1;
            const k = (0.28 + 0.9 * state.active + 0.9 * state.progress) * jitter * (1 + 0.12 * Math.sin(t * (3 + 9 * state.active)));
            veinMat.color.copy(have).multiplyScalar(k);
            stoneMat.color.copy(have).multiplyScalar(0.75 + 0.7 * Math.max(state.active, state.progress) * jitter);
        },
    };
    return rig;
}

// ============================================================
// THE ANIMATOR — procedural, like HBD's CharacterAnimator
// ============================================================
//
// No clips, no skeleton, no loader. Each frame writes a target pose from the
// hero's state (speed, channelling, throwing) and damps the joints toward it,
// so every change of state blends on its own.
//
// Legs are driven by DISTANCE travelled, not time, so the feet never skate
// whatever speed the stick asks for.
// ============================================================

const DAMP = 14;
// A move, by the way the element will go (data/training.js wayOf): the wind-up, then the follow-through. Left and right: shoulders (-1.57 level ahead,
// -3 overhead, above 0 behind), elbows, spine [lean, twist], how far the hips sink. A stroke to the other side is the mirror of it.
const _WINDS = {
    tap: { shX: [-1.45, -0.5], shZ: [-0.1, 1.75], elX: [-0.05, -0.75], spine: [-0.15, 0.35], neck: 0, sink: 0.05, thigh: [-0.55, 0.4], knee: [0.4, 0.35] },             // one arm at you, the other far back
    up: { shX: [-0.75, -0.75], shZ: [-0.55, 0.55], elX: [-0.1, -0.1], spine: [0.6, 0], neck: -0.45, sink: 0.3, thigh: [-1.15, -1.15], knee: [1.7, 1.7] },                // squatting, both hands to the ground
    side: { shX: [-0.35, 0.45], shZ: [0.45, 0.2], elX: [-1.5, -1.25], spine: [0.1, 0.8], neck: 0, sink: 0.14, thigh: [-0.7, 0.4], knee: [0.8, 0.6] },                    // both hands at one hip
    circle: { shX: [-0.9, -0.9], shZ: [-1.3, 1.3], elX: [-0.1, -0.1], spine: [0, 0], neck: 0, sink: 0.08, thigh: [-0.3, 0.25], knee: [0.4, 0.35], turn: 7 },            // arms wide, going round
    down: { shX: [-2.6, -2.6], shZ: [0.1, -0.1], elX: [-1.5, -1.5], spine: [-0.32, 0], neck: -0.3, sink: 0, thigh: [-1.05, 0.12], knee: [1.45, 0.1] },                       // both hands back over the head, a knee up
};
const _ENDS = {
    tap: { shX: [0.35, -1.62], shZ: [-0.35, 0.05], elX: [-1.5, -0.02], spine: [0.2, -0.45], neck: 0, sink: 0.12, thigh: [0.45, -0.75], knee: [0.3, 0.7] },               // that arm driven at them
    up: { shX: [-2.75, -2.75], shZ: [-0.6, 0.6], elX: [-0.05, -0.05], spine: [-0.32, 0], neck: -0.4, sink: -0.03, thigh: [-0.1, 0.12], knee: [0.05, 0.05] },             // both flung up
    side: { shX: [-1.35, -1.5], shZ: [-1.2, -0.75], elX: [-0.1, -0.1], spine: [0.1, -0.95], neck: 0, sink: 0.12, thigh: [0.35, -0.7], knee: [0.35, 0.75] },             // both swept across, the body after them
    circle: { shX: [0.15, 0.15], shZ: [-1.5, 1.5], elX: [-0.05, -0.05], spine: [-0.18, 0], neck: -0.1, sink: 0.05, thigh: [-0.3, 0.3], knee: [0.3, 0.3], turn: 3 }, // thrown open
    down: { shX: [-1.05, -1.05], shZ: [-0.05, 0.05], elX: [-0.05, -0.05], spine: [0.95, 0], neck: -0.5, sink: 0.36, thigh: [-1.6, 0.6], knee: [1.7, 1.1] },               // brought down to the ground, on one knee
};
// How they stand to it, over that: with it, behind it, in the air. And whose element it is: planted, or light on the feet.
const _LEANS = { toward: { spine: 0.24, elX: 0, sink: 0.03, thigh: [-0.3, 0.25], knee: [0.1, 0.2] }, back: { spine: -0.2, elX: -0.6, sink: 0.08, thigh: [0.12, -0.12], knee: [0.25, 0.25] }, air: { spine: 0.08, elX: 0, sink: 0, thigh: [-0.75, -0.35], knee: [1.05, 0.85] } };
const _WEIGHT = { earth: 0.08, fire: 0.02, water: 0, air: -0.05 };
const _lerp = (a, b, k) => a + (b - a) * k;

export class HeroAnimator {
    constructor(rig) {
        this.rig = rig;
        this.phase = 0;
        this.clock = 0;
        this.speed = 0;          // current horizontal speed, units/s
        this.channel = null;     // { pitch, yaw } toward a held object, local to the hero, or null
        this.throwT = -1;        // seconds since a throw began, -1 when not throwing
        this.jumpT = -1;         // seconds since a jump began
        this.climbT = -1;        // seconds into a climb (of climbDur)
        this.touchT = -1;        // seconds into a touch (of touchDur)
        this.climbDur = 1;
        this.liftT = -1;         // seconds into a lift (stone pulled up, a column raised): both arms come up
        this.flinchT = -1;       // seconds into a flinch (hurt)
        this.landT = -1;         // seconds into a landing; landK how hard
        this.landK = 0;
        this.mode = null;        // what the hands are doing (Intent's state), and for how long
        this.modeT = 0;
        this.p = {};             // current joint angles
        this.stance = null;      // a way of moving: glide, surf, slide, slam, dash (PlayerController, elements/Mobility.js)
        this.stanceT = 0;
        this.was = null;         // where the root was last frame (the cloak trails behind real movement)
        this.squash = 0; this.squashV = 0;
        this.face = rig.face ? new Face(rig.face) : null;
        this.feet = [0, 0];      // how much lower the ground is under each foot than under the hero
    }

    throw() { this.throwT = 0; this.squashV -= 1.2; }
    /** Both arms up from low: the ground answering (a stone pulled, a column raised). */
    lift() { this.liftT = 0; }
    /** Struck: knocked back a step, guard up. */
    /** Struck: `k` how hard (1 as ever), `turn` −1..1 the side it came from. */
    flinch(k = 1, turn = 0) { this.face?.feel('hurt', 0.45 + 0.2 * k); this.flinchT = 0; this.flinchK = k; this.flinchY = turn; }
    /** Feet down after a fall at `v` m/s: the knees take it. */
    land(v) { if (v < 3.5) return; this.landT = 0; this.landK = Math.min(1, (v - 3.5) / 8); this.squashV -= 1.5 + this.landK * 3.5; }
    jump() { this.jumpT = 0; this.squashV += 2.4; }
    climb(dur) { this.climbT = 0; this.climbDur = dur; }
    /** A hand laid on something in front, held there a moment (the standing stone). */
    touch(dur = 1.6) { this.touchT = 0; this.touchDur = dur; }

    update(dt, { speed = 0, channel = null, swim = false, stance = null } = {}) {
        this.clock += dt;
        this.speed = speed;
        this.channel = channel;
        const r = this.rig;
        if (this.face) { if (this.face.j !== r.face) this.face.j = r.face; this.face.update(dt, { gaze: channel ? { x: channel.yaw * 0.8, y: channel.pitch * 0.8 } : this.gaze, base: stance === 'slam' || channel?.mode?.includes?.('.') ? 'fierce' : channel ? 'strain' : this.base || 'calm' }); }
        const run = Math.min(1, speed / 6.5);           // 0 idle … 1 flat-out run
        const stride = 1.35 + run * 0.5;                // metres per full cycle
        this.phase += (speed * dt / stride) * Math.PI * 2;
        const s = Math.sin(this.phase), c = Math.cos(this.phase);
        const moving = Math.min(1, speed / 0.6);
        const breath = Math.sin(this.clock * 2.1);

        const T = {
            hipsY: 0.95 + Math.abs(c) * 0.045 * moving - run * 0.03 + breath * 0.004,
            hipsRy: s * 0.1 * moving,
            spineX: 0.04 + run * 0.22 + breath * 0.01,
            spineY: -s * 0.14 * moving,
            neckX: -run * 0.15,
            neckY: 0,
            cloakX: 0.08 + run * 0.75 + moving * 0.12 + Math.sin(this.clock * 3 + this.phase) * 0.04 * (0.3 + moving),
            thighX: [s * 0.55 * moving * (0.7 + run * 0.4), -s * 0.55 * moving * (0.7 + run * 0.4)],
            kneeX: [Math.max(0, -c) * (0.4 + run * 0.9) * moving + 0.05, Math.max(0, c) * (0.4 + run * 0.9) * moving + 0.05],
            shX: [s * 0.5 * moving * (0.6 + run * 0.6), -s * 0.5 * moving * (0.6 + run * 0.6)],   // arms swing opposite the legs
            shZ: [-0.12 - run * 0.1, 0.12 + run * 0.1],
            elX: [-0.25 - run * 0.9, -0.25 - run * 0.9],
        };
        // Legs: thighX is applied with the forward = negative convention.
        T.thighX = T.thighX.map(v => -v);

        // Swimming: a slow breaststroke, leaning into it when going somewhere; treading water when not.
        if (swim) {
            const w = this.clock * (2.4 + moving * 1.2), sw = Math.sin(w), cw = Math.cos(w);
            T.hipsY = 0.95; T.hipsRy = 0; T.spineY = 0;
            T.spineX = 0.1 + moving * 0.45; T.neckX = -0.1 - moving * 0.4;
            T.thighX = [-0.35 - 0.35 * sw, -0.35 - 0.35 * sw];
            T.kneeX = [0.5 + 0.6 * Math.max(0, cw), 0.5 + 0.6 * Math.max(0, cw)];
            T.shX = [-1.5 + 0.45 * sw, -1.5 + 0.45 * sw];
            T.shZ = [-0.35 - 0.45 * Math.max(0, cw), 0.35 + 0.45 * Math.max(0, cw)];
            T.elX = [-0.5 - 0.5 * Math.max(0, -cw), -0.5 - 0.5 * Math.max(0, -cw)];
            T.cloakX = 0.35 + moving * 0.3;
        }

        // What the hands are doing, and for how long (a stance eases in, a flow keeps time).
        const mode = channel ? (channel.mode || 'holding') + ':' + (channel.element || '') : null;
        if (mode !== this.mode) { this.mode = mode; this.modeT = 0; } else this.modeT += dt;
        T.neckY = channel ? Math.max(-0.6, Math.min(0.6, channel.yaw * 0.5)) : 0;
        let snap = 1;                                    // how sharply joints follow this frame (punches are quick)

        // Channelling: the lead arm reaches toward the held object, the other
        // braces. Pitch 0 is level; positive pitch is up. Each element has its own stance.
        if (channel && this._stance(T, channel, run)) { T.spineY += channel.yaw * 0.35; snap = channel.mode === 'jet' ? 2.6 : channel.mode?.includes('.end') ? 3 : channel.mode?.includes('.wind') ? 2.2 : 1.3; }
        else if (channel) {
            const reach = -(Math.PI / 2) - channel.pitch;
            T.shX[1] = reach;
            T.shZ[1] = 0.1;
            T.elX[1] = -0.15;
            T.shX[0] = -0.9;
            T.shZ[0] = -0.35;
            T.elX[0] = -1.1;
            T.spineY += channel.yaw * 0.35;
            T.spineX -= 0.08;
            T.neckX = -channel.pitch * 0.5;
        }

        // A way of moving, over whatever the legs were doing.
        if (stance !== this.stance) { this.stance = stance; this.stanceT = 0; } else this.stanceT += dt;
        if (stance) { snap = Math.max(snap, this._moving(T, stance, channel)); }

        // Jumping: knees tuck, arms lift and spread, for the hang of the hop.
        if (this.jumpT >= 0) {
            this.jumpT += dt;
            const t = this.jumpT, k = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.4);
            T.thighX = T.thighX.map((v, i) => _lerp(v, i ? -0.5 : -0.9, k));
            T.kneeX = T.kneeX.map((v, i) => _lerp(v, i ? 0.9 : 1.3, k));
            T.shX = T.shX.map(v => _lerp(v, -0.9, k)); T.shZ = [_lerp(T.shZ[0], -0.6, k), _lerp(T.shZ[1], 0.6, k)];
            if (t > 0.55) this.jumpT = -1;
        }
        // Climbing: both hands up onto the edge, haul, a knee over, stand.
        if (this.climbT >= 0) {
            this.climbT += dt;
            const u = Math.min(1, this.climbT / this.climbDur);
            if (u < 0.55) {
                const k = Math.min(1, u / 0.2);
                T.shX = [_lerp(T.shX[0], -2.9, k), _lerp(T.shX[1], -2.9, k)]; T.shZ = [-0.15, 0.15]; T.elX = [-0.25, -0.25];
                T.spineX = 0.15; T.neckX = -0.35; T.hipsY = 0.9;
                T.thighX = [-0.3 - u * 0.6, 0.2]; T.kneeX = [0.6 + u, 0.3];
            } else {
                const k = (u - 0.55) / 0.45;
                T.shX = [_lerp(-2.9, -0.4, k), _lerp(-2.9, -0.4, k)]; T.elX = [_lerp(-0.25, -1.3, k), _lerp(-0.25, -1.3, k)];
                T.spineX = _lerp(0.5, 0.05, k); T.hipsY = _lerp(0.8, 0.95, k);
                T.thighX = [_lerp(-1.5, 0, k), _lerp(0.3, 0, k)]; T.kneeX = [_lerp(1.9, 0.05, k), _lerp(0.4, 0.05, k)];
            }
            if (u >= 1) this.climbT = -1;
        }

        // Touching: the lead hand out, flat against what's in front, and held.
        if (this.touchT >= 0) {
            this.touchT += dt;
            const u = this.touchT / this.touchDur, k = Math.min(1, u * 4, (1 - u) * 4);
            T.shX[1] = _lerp(T.shX[1], -1.45, k); T.elX[1] = _lerp(T.elX[1], -0.15, k); T.shZ[1] = _lerp(T.shZ[1], 0.05, k);
            T.spineX = _lerp(T.spineX, 0.12, k); T.neckX = _lerp(T.neckX, -0.1, k);
            if (u >= 1) this.touchT = -1;
        }
        // Throwing: a snap of wind-up, the lead arm whipped through with the body behind it,
        // a step onto the front foot, and a follow-through that carries the arm across.
        if (this.throwT >= 0) {
            this.throwT += dt;
            const t = this.throwT;
            snap = Math.max(snap, 2.2);
            if (t < 0.07) {
                T.shX[1] = 0.9; T.elX[1] = -1.4; T.spineY = 0.55; T.spineX = -0.05; T.hipsY -= 0.05;
                T.thighX = [-0.35, 0.2]; T.kneeX = [0.35, 0.3];
            } else if (t < 0.24) {
                const k = (t - 0.07) / 0.17;
                T.shX[1] = _lerp(-2.6, -1.1, k); T.elX[1] = -0.05; T.shZ[1] = 0.15;
                T.spineY = _lerp(-0.25, -0.55, k); T.spineX = 0.28; T.hipsRy = -0.25;
                T.shX[0] = 0.4; T.elX[0] = -1.2;                         // the off arm pulls back for balance
                T.thighX = [-0.55, 0.35]; T.kneeX = [0.45, 0.2]; T.hipsY -= 0.06;
            } else if (t < 0.5) {
                const k = (t - 0.24) / 0.26;                              // follow through, then ease back
                T.shX[1] = _lerp(-0.7, T.shX[1], k); T.shZ[1] = _lerp(-0.35, T.shZ[1], k); T.elX[1] = _lerp(-0.3, T.elX[1], k);
                T.spineX = _lerp(0.35, T.spineX, k); T.spineY = _lerp(-0.45, T.spineY, k);
                T.thighX = [_lerp(-0.45, T.thighX[0], k), _lerp(0.3, T.thighX[1], k)];
            } else {
                this.throwT = -1;
            }
        }
        // Lifting: crouched low, palms up, then both arms drive up as the ground answers.
        if (this.liftT >= 0) {
            this.liftT += dt;
            const t = this.liftT, k = Math.min(1, t / 0.18), back = Math.max(0, (t - 0.3) / 0.25);
            snap = Math.max(snap, 2);
            const up = _lerp(-2.5, T.shX[1], back);
            T.shX = [_lerp(0.2, up, k), _lerp(0.2, up, k)]; T.shZ = [-0.3, 0.3]; T.elX = [-0.35, -0.35];
            T.hipsY += _lerp(-0.12, 0.03, k) * (1 - back); T.kneeX = T.kneeX.map(v => v + _lerp(0.6, 0, k) * (1 - back));
            T.spineX = _lerp(0.35, -0.12, k) * (1 - back) + T.spineX * back; T.neckX = -0.2 * (1 - back);
            if (t > 0.55) this.liftT = -1;
        }
        // Flinching: knocked back, head snapped, the guard thrown up; it passes.
        if (this.flinchT >= 0) {
            this.flinchT += dt;
            const t = this.flinchT, F = this.flinchK ?? 1, long = 0.3 * Math.max(1, F * 1.25), k = (t < 0.06 ? t / 0.06 : Math.max(0, 1 - (t - 0.06) / long)) * Math.min(1, F), more = Math.max(0, F - 1) * k;
            snap = Math.max(snap, 2.4);
            T.spineX = _lerp(T.spineX, -0.32, k) - 0.42 * more; T.neckX = _lerp(T.neckX, 0.35, k) + 0.3 * more; T.hipsY -= 0.05 * k + 0.16 * more; T.spineY = (T.spineY || 0) + (this.flinchY || 0) * (0.35 * k + 0.5 * more);
            T.shX = T.shX.map(v => _lerp(v, -1.3, k)); T.elX = T.elX.map(v => _lerp(v, -1.7, k)); T.shZ = [_lerp(T.shZ[0], -0.25, k), _lerp(T.shZ[1], 0.25, k)];
            if (t > 0.06 + long) this.flinchT = -1;
        }
        // Landing: the knees take it, deeper the harder the fall, and spring back.
        if (this.landT >= 0) {
            this.landT += dt;
            const t = this.landT, k = (t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.28)) * this.landK;
            snap = Math.max(snap, 2.4);
            T.hipsY -= 0.22 * k; T.kneeX = T.kneeX.map(v => v + 0.9 * k); T.thighX = T.thighX.map(v => v - 0.45 * k);
            T.spineX += 0.3 * k; T.shZ = [T.shZ[0] - 0.35 * k, T.shZ[1] + 0.35 * k];
            if (t > 0.33) this.landT = -1;
        }

        const k = 1 - Math.exp(-DAMP * snap * dt);
        const P = this.p;
        const d = (key, v) => { P[key] = P[key] === undefined ? v : _lerp(P[key], v, k); return P[key]; };
        // Standing on a slope or a step: each foot finds its own ground, and the hips settle to the lower one.
        if (r.conduit && moving < 0.2 && !swim && !stance && this.climbT < 0 && r.root.parent) {
            const p = r.root.position, f = r.root.rotation.y, g0 = Ground.height(p.x, p.z), onGround = Math.abs(p.y - g0) < 0.12;
            for (let i = 0; i < 2; i++) {
                const sx = (i ? 1 : -1) * 0.12, g = onGround ? Ground.height(p.x + Math.cos(f) * sx, p.z - Math.sin(f) * sx) - g0 : 0;
                this.feet[i] += (Math.max(-0.16, Math.min(0.16, g)) - this.feet[i]) * Math.min(1, dt * 10);
            }
            const low = Math.min(0, this.feet[0], this.feet[1]);
            T.hipsY += low;
            for (let i = 0; i < 2; i++) { const up = this.feet[i] - low; T.thighX[i] -= up * 2.6; T.kneeX[i] += up * 5; }
        }
        // Squash and stretch: a spring the jumps, landings and throws knock.
        this.squashV += (-this.squash * 190 - this.squashV * 17) * Math.min(dt, 0.04);
        this.squash = Math.max(-0.16, Math.min(0.14, this.squash + this.squashV * Math.min(dt, 0.04)));
        r.hips.scale.set(1 - this.squash * 0.5, 1 + this.squash, 1 - this.squash * 0.5);
        this._cloak(dt, T, stance, run);

        r.hips.position.y = d('hipsY', T.hipsY);
        r.hips.rotation.y = d('hipsRy', T.hipsRy);
        r.spine.rotation.x = d('spineX', T.spineX);
        r.spine.rotation.y = d('spineY', T.spineY);
        r.neck.rotation.x = d('neckX', T.neckX);
        r.neck.rotation.y = d('neckY', T.neckY);
        r.cloak.rotation.x = d('cloakX', T.cloakX);
        for (let i = 0; i < 2; i++) {
            r.thigh[i].rotation.x = d('thX' + i, T.thighX[i]);
            r.knee[i].rotation.x = d('knX' + i, T.kneeX[i]);
            r.shoulder[i].rotation.x = d('shX' + i, T.shX[i]);
            r.shoulder[i].rotation.z = d('shZ' + i, T.shZ[i]);
            r.elbow[i].rotation.x = d('elX' + i, T.elX[i]);
        }
        // The element stone pulses gently, faster while channelling.
        const pulse = 1 + Math.sin(this.clock * (channel ? 12 : 3)) * (channel ? 0.25 : 0.1);
        r.stone.scale.setScalar(pulse);
        r.stone.rotation.y += dt * 1.5;
        r.glow?.(dt, this.clock);
    }

    // The cloth follows what the body really does: back from a run, up in a fall, sideways in a turn.
    _cloak(dt, T, stance, run) {
        const r = this.rig, p = r.root.position;
        if (!r.cloth) return;
        let vx = 0, vy = 0, vz = 0;
        if (this.was && dt > 0) {
            const f = r.root.rotation.y, dx = (p.x - this.was.x) / dt, dz = (p.z - this.was.z) / dt;
            if (Math.abs(dx) + Math.abs(dz) < 60) { vz = dx * Math.sin(f) + dz * Math.cos(f); vx = dx * Math.cos(f) - dz * Math.sin(f); vy = (p.y - this.was.y) / dt; }
        }
        (this.was ||= new THREE.Vector3()).copy(p);
        const cl = (v, m) => Math.max(-m, Math.min(m, v));
        r.cloth.update(dt, {
            lift: cl(vz * 0.05, 0.5) + cl(-vy * 0.09, 1.1) + (stance === 'dash' || stance === 'surf' || stance === 'slide' ? 0.5 : 0),
            sway: cl(-vx * 0.08, 0.6), wing: stance === 'glide' ? 1 : 0, flap: 0.25 + run * 0.6 + (stance ? 0.5 : 0),
        });
    }

    // Moving on an element: how the body carries it. Returns how sharply the joints follow.
    _moving(T, stance, channel) {
        const t = this.stanceT, w = this.clock, sway = Math.sin(w * 2.2);
        switch (stance) {
        case 'glide':                                   // laid out on the wind, arms wide, the cloak a wing
            T.spineX = 0.75; T.neckX = -0.6; T.hipsY = 0.95; T.hipsRy = sway * 0.08; T.spineY = sway * 0.1;
            T.thighX = [0.25 + sway * 0.06, 0.35 - sway * 0.06]; T.kneeX = [0.35, 0.2]; T.cloakX = 0.95;
            if (!channel) { T.shX = [-0.35, -0.35]; T.shZ = [-1.35 + sway * 0.06, 1.35 + sway * 0.06]; T.elX = [-0.2, -0.2]; }
            return 1;
        case 'surf':                                    // wide and low on the stone wedge, side-on, arms for balance
            T.hipsY = 0.74 + Math.abs(Math.sin(w * 9)) * 0.012; T.hipsRy = 0.75; T.spineY = -0.45 + sway * 0.12; T.spineX = 0.22; T.neckY = -0.2;
            T.thighX = [-0.85, 0.42]; T.kneeX = [1.05, 0.62]; T.cloakX = 0.9;
            if (!channel) { T.shX = [-0.5, 0.35]; T.shZ = [-0.95 + sway * 0.1, 0.95 + sway * 0.1]; T.elX = [-0.55, -0.45]; }
            return 1.3;
        case 'slide':                                   // a low crouch, one hand trailing in the water
            T.hipsY = 0.64; T.hipsRy = 0.4; T.spineX = 0.5; T.spineY = -0.3 + sway * 0.1; T.neckX = -0.45;
            T.thighX = [-1.35, 0.1]; T.kneeX = [1.6, 1.0]; T.cloakX = 0.95;
            if (!channel) { T.shX = [-0.9, 0.2]; T.shZ = [-0.45, 0.85]; T.elX = [-0.6, -0.1]; }
            return 1.3;
        case 'jet':                                     // stood up on water, knees soft, arms out and working it
            T.hipsY = 0.88 + Math.sin(w * 3.4) * 0.025; T.spineX = 0.16; T.neckX = -0.12; T.spineY = sway * 0.16; T.hipsRy = 0.2;
            T.thighX = [-0.5 + sway * 0.08, -0.12 - sway * 0.08]; T.kneeX = [0.75, 0.45]; T.cloakX = 0.5;
            if (!channel) { T.shX = [-0.75 + sway * 0.25, -0.75 - sway * 0.25]; T.shZ = [-0.8, 0.8]; T.elX = [-0.35, -0.35]; }
            return 1.2;
        case 'thrust':                                  // hung from the fire under palms and feet: arms straight down, legs trailing
            T.hipsY = 0.95; T.spineX = 0.3; T.neckX = -0.35; T.thighX = [0.2 + sway * 0.05, 0.42 - sway * 0.05]; T.kneeX = [0.25, 0.5]; T.cloakX = 0.85;
            T.shX = [0.12, 0.12]; T.shZ = [-0.42 + sway * 0.05, 0.42 + sway * 0.05]; T.elX = [-0.08, -0.08];
            return 1.8;
        case 'ball':                                    // low on top of a rolling thing, feet always moving
            T.hipsY = 0.7 + Math.abs(Math.sin(w * 11)) * 0.03; T.spineX = 0.3; T.neckX = -0.25; T.spineY = sway * 0.2; T.hipsRy = sway * 0.15;
            T.thighX = [-0.95 + Math.sin(w * 11) * 0.22, -0.95 - Math.sin(w * 11) * 0.22]; T.kneeX = [1.35, 1.35]; T.cloakX = 0.8;
            if (!channel) { T.shX = [-0.3 + sway * 0.2, -0.3 - sway * 0.2]; T.shZ = [-1.1 + sway * 0.15, 1.1 + sway * 0.15]; T.elX = [-0.4, -0.4]; }
            return 1.6;
        case 'dash':                                    // thrown forward by the fire behind
            T.spineX = 0.72; T.neckX = -0.5; T.hipsY = 0.84; T.shX = [0.95, 0.95]; T.shZ = [-0.35, 0.35]; T.elX = [-0.15, -0.15];
            T.thighX = [-0.95, 0.75]; T.kneeX = [0.9, 0.4]; T.cloakX = 1.1;
            return 2.6;
        case 'slam': {                                  // fists over the head, knees up, then driven down
            const k = Math.min(1, t / 0.14);
            T.shX = [_lerp(-1.2, -2.9, k), _lerp(-1.2, -2.9, k)]; T.shZ = [-0.1, 0.1]; T.elX = [-0.5, -0.5];
            T.spineX = _lerp(-0.25, 0.35, k); T.thighX = [-1.2, -0.8]; T.kneeX = [1.5, 1.3]; T.neckX = 0.2; T.cloakX = 1.2;
            return 2.4;
        }
        }
        return 1;
    }

    /**
     * An element's stance while channelling (channel: { pitch, yaw, element, mode }). Writes the
     * targets T; returns false to leave it to the plain reach. `mode` is Intent's state:
     * holding · stream · jet · wind · raising · ground (the hold before a stone comes up).
     */
    // Winding up a move (data/training.js WINDUP): held big and still enough to be known by its outline, straining as it fills.
    // `mode`: 'side.back.wind', or '.end', and '.l' to the left.
    _move(T, mode, el, low) {
        const [m, stance, part, left] = mode.split('.'), W = (part === 'end' ? _ENDS : _WINDS)[m], L = _LEANS[stance], w = this.clock, q = part === 'end' ? 0 : Math.sin(w * 24) * 0.03, turn = W.turn ? w * W.turn * (left ? -1 : 1) : 0, o = left ? 1 : 0, g = left ? -1 : 1;
        const sway = W.turn ? 0.5 : 0, in_ = L && (m !== 'up' || part === 'end') ? L.elX : 0;
        for (let i = 0; i < 2; i++) {
            const k = i ^ o;
            T.shX[i] = W.shX[k] + q + Math.sin(turn + i * Math.PI) * sway; T.shZ[i] = W.shZ[k] * g; T.elX[i] = W.elX[k] + in_;
            T.thighX[i] = _lerp(T.thighX[i], W.thigh[k] + (L ? L.thigh[k] : 0), low); T.kneeX[i] = _lerp(T.kneeX[i], W.knee[k] + (L ? L.knee[k] : 0), low);
        }
        T.spineX = W.spine[0] + (L ? L.spine : 0); T.spineY += W.spine[1] * g; T.neckX = W.neck; T.hipsY -= (W.sink + (L ? L.sink : 0) + (_WEIGHT[el] || 0)) * low;
        return true;
    }
    _stance(T, ch, run) {
        const reach = -(Math.PI / 2) - ch.pitch, t = this.modeT, w = this.clock, low = 1 - run;
        const ease = Math.min(1, t / 0.2);
        const brace = (front, back, knee) => { T.thighX = [_lerp(T.thighX[0], front, low), _lerp(T.thighX[1], back, low)]; T.kneeX = T.kneeX.map(v => Math.max(v, knee * low)); };
        if (ch.mode?.includes('.')) return this._move(T, ch.mode, ch.element, low);
        switch (ch.mode) {
        case 'ground': {                                 // bent to the ground, the lead hand down on it
            T.shX[1] = _lerp(T.shX[1], -0.55, ease); T.elX[1] = -0.1; T.shZ[1] = 0.1;
            T.shX[0] = -0.6; T.elX[0] = -1.2;
            T.spineX = _lerp(T.spineX, 0.55, ease); T.neckX = -0.35; T.hipsY -= 0.14 * ease * low;
            brace(-0.45, 0.25, 0.75);
            return true;
        }
        case 'raising': {                                // both palms lifting the column, legs driving
            const u = Math.min(1, t / 0.9);
            T.shX = [_lerp(-0.5, -2.2, u) + Math.sin(w * 9) * 0.03, _lerp(-0.5, -2.2, u) + Math.sin(w * 9 + 1) * 0.03];
            T.shZ = [-0.35, 0.35]; T.elX = [-0.5, -0.5];
            T.spineX = _lerp(0.2, -0.1, u); T.hipsY -= _lerp(0.12, 0.02, u) * low; brace(-0.3, 0.3, _lerp(0.7, 0.2, u));
            return true;
        }
        case 'jet': {                                    // fire: quick alternating punches, the body behind each
            const p = w * 9, a = Math.max(0, Math.sin(p)), b = Math.max(0, -Math.sin(p));
            
            const cocked = -0.5, lead = [b, a];
            for (let i = 0; i < 2; i++) { T.shX[i] = _lerp(cocked, reach, lead[i]); T.elX[i] = _lerp(-1.8, -0.05, lead[i]); T.shZ[i] = i ? 0.12 : -0.12; }
            T.spineY += (a - b) * 0.3; T.spineX = 0.02 - 0.16 * Math.max(a, b); T.hipsY -= 0.1 * low; brace(-0.62, 0.5, 0.42);        // leaning back into the recoil
            return true;
        }
        case 'stream': {                                 // water: both arms flow with the stream, the hips sway
            const f = Math.sin(w * 2.4), g = Math.cos(w * 2.4);
            T.shX = [reach + 0.25 * f, reach + 0.25 * f]; T.shZ = [-0.4 - 0.2 * g, 0.4 + 0.2 * g]; T.elX = [-0.35 + 0.15 * g, -0.35 + 0.15 * g];
            T.hipsRy += 0.15 * f; T.spineY += 0.18 * f; T.spineX = 0.08; T.hipsY -= 0.05 * low; brace(-0.3, 0.25, 0.3);
            return true;
        }
        case 'wind': {                                   // air: wide circles of the arms, light on the feet
            const a = w * 4;
            T.shX = [-1.2 + 0.6 * Math.sin(a), -1.2 + 0.6 * Math.sin(a + Math.PI)];
            T.shZ = [-0.5 - 0.4 * Math.cos(a), 0.5 + 0.4 * Math.cos(a + Math.PI)]; T.elX = [-0.3, -0.3];
            T.spineY += 0.3 * Math.sin(a); T.hipsY += 0.02 * Math.sin(a * 2); brace(-0.2, 0.2, 0.2);
            return true;
        }
        case 'holding': {
            if (ch.element === 'earth') {               // a weight: low and wide, both hands on it, straining
                const quiver = Math.sin(w * 23) * 0.025;
                T.shX = [reach + 0.15 + quiver, reach + quiver]; T.shZ = [-0.3, 0.25]; T.elX = [-0.45, -0.3];
                T.spineX = -0.04; T.hipsY -= 0.09 * low; brace(-0.35, 0.3, 0.45);
                return true;
            }
            if (ch.element === 'fire') {                // a fireball cupped up front, the other fist cocked back
                T.shX[1] = reach; T.elX[1] = -0.35; T.shZ[1] = 0.15;
                T.shX[0] = 0.35; T.elX[0] = -1.6; T.shZ[0] = -0.25;
                T.spineY += 0.25; T.hipsY -= 0.05 * low; brace(-0.45, 0.3, 0.35);
                return true;
            }
            if (ch.element === 'water' || ch.element === 'air') {   // both hands round it, turning
                const f = Math.sin(w * 3);
                T.shX = [reach + 0.1 * f, reach - 0.1 * f]; T.shZ = [-0.25, 0.25]; T.elX = [-0.55, -0.55];
                T.hipsY -= 0.04 * low; brace(-0.25, 0.2, 0.25);
                return true;
            }
            return false;
        }
        }
        return false;
    }
}
