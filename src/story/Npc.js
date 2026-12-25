// ============================================================
// NPC — a character standing in a scene (placeholder models until Phase 6)
// ============================================================
//
// Built with the hero's jointed rig in their own colours. Cael is the first:
// ash hair, slate tunic, a long deep-green cloak, silver trim, a little
// taller, and still: he uses exactly as much as he needs (§46), so even idle
// he moves less than the player.
//
// A character turns to watch the player, and can point toward something
// (the stone to lift, the plate to use). A character can also have a ROLE:
//
//   idle      stands, watches you
//   walk      walks to a point, then idles there
//   brigade   carries water from the nearest well or basin to the nearest
//             fire in someone's house and throws it (the Veyra fire)
//   cower     keeps away from creatures
//   patrol    walks its route (scene prop `route`: "x,z; x,z; …"), pausing at each point
//   follow    walks with the player: keeps a step or two to their side
//   cast      holds a working of stone toward `target` (Cael's rampart, a seal)
//   down      lies where they fell
//   lead      walks a route ahead of the player (Cael showing the way): waits when they fall behind
//
// Anyone caught in one of the player's surges flinches away (startle()).
//
// Characters walk in straight lines (no pathfinding yet): scenes lay out
// their routes in the open.
// ============================================================

import { bakeStill, fuse } from '../engine/Kit.js';
import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { buildHero, HeroAnimator } from '../art/HeroModel.js';
import { Ground } from '../world/Ground.js';
import { Kit, at } from '../engine/Kit.js';
import { CHARACTER_LOOKS } from '../data/characters.js';

export const LOOKS = {
    cael: {
        scale: 1.06, conduit: true,
        skin: 0xb98b68, hair: 0x9a9a94, tunic: 0x2f3a36, trim: 0xb8bcc0,
        cloak: 0x2c4a3a, cloakIn: 0x1e3328, belt: 0x2a2420, trouser: 0x34302a,
        boot: 0x241c16, bracer: 0x4a4238,
    },
    villager: {
        scale: 0.98,
        skin: 0xd0a07a, hair: 0x5a3a22, tunic: 0x8a6a3a, trim: 0xc9b98a,
        cloak: 0x6a5a3a, cloakIn: 0x4a3e28, belt: 0x3a2a1a, trouser: 0x5a4a38,
        boot: 0x3a2a1e, bracer: 0x6a5238,
    },
    elder: {
        scale: 0.96,
        skin: 0xc49a7a, hair: 0xd8d4cc, tunic: 0x5a3a4a, trim: 0xd8c07a,
        cloak: 0x3a2a3a, cloakIn: 0x2a1e2a, belt: 0x2a2420, trouser: 0x3a3430,
        boot: 0x2a2018, bracer: 0x4a3a38,
    },
    smith: {
        scale: 1.08,
        skin: 0xa87858, hair: 0x2a1c14, tunic: 0x5a4a3e, trim: 0x8a6a4a,
        cloak: 0x3a2a20, cloakIn: 0x2a1e18, belt: 0x241a14, trouser: 0x3a3028,
        boot: 0x221810, bracer: 0x5a4030,
    },
    baker: {
        scale: 0.97,
        skin: 0xd8aa86, hair: 0x8a4a2a, tunic: 0xc8b89a, trim: 0x9a5a3a,
        cloak: 0x8a3a2a, cloakIn: 0x5a2a1e, belt: 0x5a3a24, trouser: 0x6a5a48,
        boot: 0x3a2a1e, bracer: 0x8a6a50,
    },
    youth: {
        scale: 1.0,
        skin: 0xc49070, hair: 0x6a4020, tunic: 0x4a6a4a, trim: 0xb8a070,
        cloak: 0x7a5030, cloakIn: 0x4a3020, belt: 0x3a2a1a, trouser: 0x4a4038,
        boot: 0x3a2a1e, bracer: 0x6a5238,
    },
    guard: {
        scale: 1.04,
        skin: 0xb88a66, hair: 0x2a2018, tunic: 0x4a4e56, trim: 0x9aa2aa,
        cloak: 0x6a2a24, cloakIn: 0x4a1e1a, belt: 0x2a2420, trouser: 0x3a3a3e,
        boot: 0x222226, bracer: 0x6a6e76,
    },
};

Object.assign(LOOKS, CHARACTER_LOOKS);

/** The model alone (the editor shows this). `look`: a name, or all of one (data/looks.js). */
export function npcModel(look = 'cael') {
    const L = typeof look === 'object' ? look : LOOKS[look] || LOOKS.cael;
    const rig = buildHero(L);
    rig.root.scale.setScalar(L.scale);
    rig.setElement('earth');
    addExtras(rig, L);
    fuse(rig.root);
    return rig;
}

// What a person wears and carries, on the rig's joints: neck (head height ~0.19), spine (chest), elbow (hand).
function addExtras(rig, L) {
    const ex = L.extras || [];
    if (!ex.length) return;
    const head = new Kit(), body = new Kit(), hand = new Kit();
    const gold = 0xc8a85a, iron = 0x5a5e66;
    for (const e of ex) {
        switch (e) {
        case 'circlet': head.box('body', 0.27, 0.035, 0.29, at(0, 0.29, 0), gold); break;
        case 'crown':
            head.box('body', 0.27, 0.05, 0.29, at(0, 0.3, 0), gold);
            for (let i = 0; i < 5; i++) head.box('body', 0.03, 0.07, 0.03, at(-0.1 + i * 0.05, 0.36, 0.13), gold);
            head.box('glow', 0.03, 0.03, 0.02, at(0, 0.32, 0.15), 0x7ad0ff);
            break;
        case 'ironcrown':
            head.box('body', 0.28, 0.06, 0.3, at(0, 0.3, 0), iron);
            for (let i = 0; i < 4; i++) head.geo('body', new THREE.ConeGeometry(0.025, 0.1, 4), at(-0.09 + i * 0.06, 0.38, 0.12), iron, { flat: true });
            break;
        case 'shellcirclet': head.box('body', 0.27, 0.03, 0.29, at(0, 0.29, 0), 0xe8dcc8); head.geo('body', new THREE.ConeGeometry(0.04, 0.07, 6), at(0, 0.33, 0.14, Math.PI / 2, 0, 0), 0xf0c8b0, { flat: true }); break;
        case 'hood':          // up: a cowl round the face, deep at the back, shadowed inside
            head.loft('body', [{ y: -0.02, rx: 0.17, rz: 0.14, z: -0.03 }, { y: 0.08, rx: 0.15, rz: 0.15, z: -0.035 }, { y: 0.2, rx: 0.145, rz: 0.165, z: -0.03 }, { y: 0.3, rx: 0.13, rz: 0.165, z: -0.03 }, { y: 0.38, rx: 0.07, rz: 0.1, z: -0.06 }, { y: 0.4, rx: 0.02, rz: 0.03, z: -0.1 }], 14, null, L.cloak);
            for (const s of [-1, 1]) head.loft('body', [{ y: 0.02, r: 0.02, x: s * 0.1, z: 0.12 }, { y: 0.16, r: 0.022, x: s * 0.125, z: 0.115 }, { y: 0.3, r: 0.022, x: s * 0.09, z: 0.125 }, { y: 0.355, r: 0.018, x: 0, z: 0.13 }], 6, null, L.trim);
            break;
        case 'silvermask':    // a face with nothing on it: smooth metal, two dark slits
            head.loft('sheen', [{ y: 0.05, rx: 0.03, rz: 0.03, z: 0.085 }, { y: 0.09, rx: 0.075, rz: 0.09, z: 0.055 }, { y: 0.16, rx: 0.105, rz: 0.125, z: 0.03 }, { y: 0.24, rx: 0.108, rz: 0.13, z: 0.024 }, { y: 0.3, rx: 0.085, rz: 0.1, z: 0.02 }], 16, null, 0xc8ced6);
            for (const s of [-1, 1]) head.box('body', 0.05, 0.007, 0.01, at(s * 0.045, 0.2, 0.148, 0, s * 0.32, s * -0.08), 0x08080a);
            break;
        case 'halfmask':      // a Wielder's: bone or bronze over the brow and eyes, in their order's metal
            head.loft('sheen', [{ y: 0.165, rx: 0.108, rz: 0.13, z: 0.016 }, { y: 0.22, rx: 0.114, rz: 0.134, z: 0.014 }, { y: 0.27, rx: 0.106, rz: 0.122, z: 0.012 }], 14, null, L.trim);
            for (const s of [-1, 1]) { head.box('body', 0.045, 0.014, 0.01, at(s * 0.045, 0.2, 0.143, 0, s * 0.32), 0x120e0a); head.geo('body', new THREE.ConeGeometry(0.018, 0.12, 5), at(s * 0.085, 0.31, 0.07, 0.3, 0, s * -0.35), L.trim, { flat: true }); }
            break;
        // ---- a fighter's own (data/looks.js): these fit close, over any hair
        case 'cowl':          // a hood up, the face clear of it
            head.loft('body', [{ y: -0.1, rx: 0.2, rz: 0.12, z: -0.06 }, { y: -0.04, rx: 0.186, rz: 0.13, z: -0.055 }, { y: 0.03, rx: 0.15, rz: 0.135, z: -0.055 }, { y: 0.12, rx: 0.138, rz: 0.142, z: -0.058 }, { y: 0.22, rx: 0.138, rz: 0.146, z: -0.05 }, { y: 0.3, rx: 0.122, rz: 0.142, z: -0.036 }, { y: 0.355, rx: 0.08, rz: 0.108, z: -0.04 }, { y: 0.385, rx: 0.03, rz: 0.05, z: -0.06 }], 18, null, L.cloak);
            for (const s of [-1, 1]) head.loft('body', [{ y: 0.0, r: 0.014, x: s * 0.075, z: 0.07 }, { y: 0.08, r: 0.015, x: s * 0.108, z: 0.05 }, { y: 0.18, r: 0.015, x: s * 0.118, z: 0.048 }, { y: 0.26, r: 0.015, x: s * 0.098, z: 0.072 }, { y: 0.305, r: 0.015, x: s * 0.052, z: 0.098 }, { y: 0.32, r: 0.013, x: 0, z: 0.104 }], 7, null, L.trim);
            break;
        case 'band':          // a circlet, and a stone at the brow
            head.loft('sheen', [{ y: 0.262, rx: 0.127, rz: 0.134, z: -0.006 }, { y: 0.27, rx: 0.133, rz: 0.14, z: -0.006 }, { y: 0.288, rx: 0.132, rz: 0.139, z: -0.007 }, { y: 0.296, rx: 0.125, rz: 0.132, z: -0.008 }], 22, null, L.trim);
            head.geo('sheen', new THREE.OctahedronGeometry(0.026, 0), at(0, 0.284, 0.138, 0, 0, 0, 0.8, 1.35, 0.6), L.trim);
            break;
        case 'wrap':          // cloth wound round, its ends down behind
            for (let i = 0; i < 4; i++) head.loft('body', [{ y: -0.024, rx: 0.12, rz: 0.13 }, { y: 0, rx: 0.14 - i * 0.012, rz: 0.15 - i * 0.012 }, { y: 0.03, rx: 0.118 - i * 0.02, rz: 0.128 - i * 0.02 }], 16, at(0, 0.268 + i * 0.031, -0.012, i % 2 ? 0.1 : -0.12, 0, i % 2 ? 0.12 : -0.1), i % 2 ? new THREE.Color(L.trim).multiplyScalar(0.86) : L.trim);
            head.geo('body', new THREE.SphereGeometry(0.03, 8, 6), at(0.03, 0.275, -0.15), L.trim);
            for (const s of [-1, 1]) head.box('body', 0.045, 0.2, 0.014, at(0.03 + s * 0.022, 0.17, -0.165, 0.12, 0, s * 0.12), L.trim, { ch: 0.005, skipBottom: false });
            break;
        case 'mask':          // the brow and the eyes, in their metal; no order's
            head.loft('sheen', [{ y: 0.16, rx: 0.107, rz: 0.112, z: 0.03 }, { y: 0.17, rx: 0.113, rz: 0.117, z: 0.03 }, { y: 0.22, rx: 0.116, rz: 0.12, z: 0.028 }, { y: 0.262, rx: 0.113, rz: 0.114, z: 0.026 }, { y: 0.27, rx: 0.106, rz: 0.106, z: 0.026 }], 18, null, L.trim);
            for (const s of [-1, 1]) { head.geo('body', new THREE.SphereGeometry(0.024, 9, 6), at(s * 0.047, 0.203, 0.136, 0, s * 0.36, s * 0.16, 1.15, 0.5, 0.35), 0x120e0a); head.loft('sheen', [{ y: 0, rx: 0.02, rz: 0.008 }, { y: 0.05, rx: 0.013, rz: 0.006 }, { y: 0.1, r: 0.002 }], 6, at(s * 0.098, 0.235, 0.075, -0.25, 0, s * -0.5), L.trim); }
            break;
        case 'lenses':        // round glasses for dust and glare, on a strap
            head.loft('body', [{ y: 0.186, rx: 0.121, rz: 0.124, z: -0.004 }, { y: 0.196, rx: 0.125, rz: 0.128, z: -0.002 }, { y: 0.212, rx: 0.124, rz: 0.127, z: -0.002 }], 20, null, 0x3a2a1e);
            for (const s of [-1, 1]) { head.geo('sheen', new THREE.CylinderGeometry(0.036, 0.034, 0.02, 14), at(s * 0.046, 0.2, 0.13, Math.PI / 2, 0, s * -0.32), 0x8fc4d8); head.geo('sheen', new THREE.TorusGeometry(0.037, 0.0095, 6, 16), at(s * 0.048, 0.2, 0.139, 0, s * 0.32), L.trim); }
            break;
        case 'paint':         // two strokes on each cheek and one on the brow, in their metal's colour
            for (const s of [-1, 1]) { head.box('body', 0.05, 0.016, 0.008, at(s * 0.066, 0.158, 0.106, 0, s * 0.62, s * -0.22), L.trim, { ch: 0.002 }); head.box('body', 0.044, 0.012, 0.008, at(s * 0.064, 0.134, 0.1, 0, s * 0.62, s * -0.22), L.trim, { ch: 0.002 }); }
            head.box('body', 0.014, 0.045, 0.008, at(0, 0.262, 0.118, -0.2), L.trim, { ch: 0.002 });
            break;
        case 'headwrap': head.box('body', 0.29, 0.13, 0.31, at(0, 0.31, -0.01), L.trim, { ch: 0.05 }); head.box('body', 0.08, 0.2, 0.05, at(0.05, 0.18, -0.15), L.trim); break;
        case 'helm': head.loft('sheen', [{ y: 0.23, rx: 0.132, rz: 0.148 }, { y: 0.26, rx: 0.135, rz: 0.15 }, { y: 0.33, rx: 0.112, rz: 0.13 }, { y: 0.39, rx: 0.045, rz: 0.055 }], 14, null, iron); head.box('body', 0.04, 0.1, 0.04, at(0, 0.2, 0.15), iron); break;
        case 'plumedhelm': head.loft('sheen', [{ y: 0.23, rx: 0.132, rz: 0.148 }, { y: 0.26, rx: 0.135, rz: 0.15 }, { y: 0.33, rx: 0.112, rz: 0.13 }, { y: 0.39, rx: 0.045, rz: 0.055 }], 14, null, gold); head.box('body', 0.05, 0.12, 0.26, at(0, 0.43, -0.02), 0xb8302a); break;
        case 'goggles': head.box('body', 0.26, 0.05, 0.03, at(0, 0.22, 0.135), 0x4a3a2a); for (const s of [-1, 1]) head.box('sheen', 0.07, 0.05, 0.02, at(s * 0.055, 0.22, 0.15), 0x9ad0e8); break;
        case 'beard': head.loft('body', [{ y: -0.03, rx: 0.02, rz: 0.015, z: 0.1 }, { y: 0.03, rx: 0.06, rz: 0.045, z: 0.085 }, { y: 0.095, rx: 0.088, rz: 0.085, z: 0.045 }, { y: 0.115, rx: 0.07, rz: 0.075, z: 0.05 }], 10, null, L.hair); break;
        case 'tail': head.box('body', 0.06, 0.22, 0.05, at(0, 0.08, -0.16, 0.25), L.hair); break;
        case 'robe': body.loft('body', [{ y: -0.84, rx: 0.3, rz: 0.24 }, { y: -0.5, rx: 0.25, rz: 0.19 }, { y: -0.15, rx: 0.205, rz: 0.158 }, { y: 0.03, rx: 0.186, rz: 0.14 }], 16, null, L.tunic); body.loft('body', [{ y: -0.85, rx: 0.306, rz: 0.246 }, { y: -0.79, rx: 0.3, rz: 0.24 }], 16, null, L.trim); break;
        case 'apron': body.box('body', 0.27, 0.36, 0.02, at(0, 0.15, 0.158, -0.05), 0x6a4a30, { ch: 0.008 }); body.box('body', 0.32, 0.36, 0.02, at(0, -0.17, 0.165, -0.12), 0x634428, { ch: 0.008, skipBottom: false }); break;
        case 'badge': body.box('glow', 0.05, 0.065, 0.02, at(-0.12, 0.31, 0.145, -0.05, -0.4), 0xffd68a); body.box('body', 0.08, 0.1, 0.015, at(-0.12, 0.31, 0.138, -0.05, -0.4), gold); break;
        case 'pauldrons': for (const s of [-1, 1]) for (let i = 0; i < 2; i++) body.geo('sheen', new THREE.SphereGeometry(0.125 - i * 0.015, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), at(s * (0.255 + i * 0.025), 0.41 - i * 0.05, 0, 0, 0, -s * (0.5 + i * 0.2), 1, 0.75, 1.1), iron); break;
        case 'scarf': body.loft('body', [{ y: 0.42, rx: 0.15, rz: 0.13 }, { y: 0.47, rx: 0.165, rz: 0.145 }, { y: 0.53, rx: 0.12, rz: 0.11 }], 12, at(0, 0, 0, 0, 0, 0.08), L.trim); body.box('body', 0.07, 0.32, 0.025, at(0.08, 0.28, 0.165, 0.02, 0, 0.08), L.trim, { ch: 0.01, skipBottom: false }); break;
        case 'staff': hand.cyl('body', 0.022, 0.026, 1.7, 6, at(0, -0.1, 0.03), 0x6a4a2a, { flat: true }); hand.geo('glow', new THREE.OctahedronGeometry(0.06, 0), at(0, 0.78, 0.03), L.trim, { flat: true }); break;
        // ---- the rulers' signs: one each, big enough to tell them apart across a square ----
        case 'widehat': head.box('body', 0.52, 0.025, 0.52, at(0, 0.3, 0), 0x4a3a28, { ch: 0.01 }); head.box('body', 0.27, 0.12, 0.29, at(0, 0.37, 0), 0x4a3a28, { ch: 0.03 }); head.box('body', 0.28, 0.03, 0.3, at(0, 0.33, 0), L.trim); break;
        case 'veil': head.box('body', 0.2, 0.09, 0.02, at(0, 0.1, 0.14), L.trim); head.box('body', 0.26, 0.5, 0.04, at(0, 0.02, -0.17, 0.12, 0, 0), L.trim, { ch: 0.02 }); break;
        case 'train': body.box('body', 0.46, 1.2, 0.04, at(0, -0.22, -0.18, 0.08, 0, 0), L.cloak, { ch: 0.02 }); body.box('body', 0.5, 0.03, 0.7, at(0, -0.84, -0.52), L.cloak); body.box('body', 0.5, 0.035, 0.05, at(0, -0.82, -0.86), L.trim); break;
        case 'ledger': hand.box('body', 0.06, 0.26, 0.2, at(0.04, -0.04, 0.06), 0x6a3a22, { ch: 0.01 }); hand.box('body', 0.05, 0.24, 0.17, at(0.045, -0.04, 0.075), 0xe8dcc0); break;
        case 'hammer': hand.cyl('body', 0.022, 0.026, 0.95, 6, at(0, -0.3, 0.04), 0x5a4030, { flat: true }); hand.box('body', 0.16, 0.16, 0.34, at(0, -0.78, 0.04), iron, { ch: 0.03 }); break;
        case 'tidestaff':
            hand.cyl('body', 0.02, 0.024, 1.8, 6, at(0, -0.05, 0.03), 0xd8ccb0, { flat: true });
            hand.box('body', 0.26, 0.03, 0.03, at(0, 0.86, 0.03), 0xd8ccb0);
            for (const x of [-0.12, 0, 0.12]) hand.geo('body', new THREE.ConeGeometry(0.025, x ? 0.18 : 0.24, 4), at(x, x ? 0.96 : 0.99, 0.03), 0xe8e0cc, { flat: true });
            break;
        case 'bellstaff':
            hand.cyl('body', 0.022, 0.026, 1.8, 6, at(0, -0.05, 0.03), 0x6a4a2a, { flat: true });
            hand.box('body', 0.22, 0.03, 0.03, at(0, 0.84, 0.03), 0x6a4a2a);
            hand.cyl('body', 0.025, 0.07, 0.12, 8, at(0, 0.76, 0.03), 0xa8823a, { flat: true });
            break;
        case 'lantern':
            hand.box('body', 0.015, 0.14, 0.015, at(0, -0.06, 0.06), iron);
            hand.box('body', 0.15, 0.03, 0.15, at(0, -0.14, 0.06), gold);
            for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) hand.box('body', 0.02, 0.16, 0.02, at(x * 0.06, -0.23, 0.06 + z * 0.06), gold);
            hand.box('glow', 0.09, 0.13, 0.09, at(0, -0.23, 0.06), 0xffd38a);
            hand.box('body', 0.15, 0.03, 0.15, at(0, -0.32, 0.06), gold);
            break;
        case 'spear': hand.cyl('body', 0.018, 0.02, 2.0, 6, at(0, 0.05, 0.03), 0x5a4030, { flat: true }); hand.geo('body', new THREE.ConeGeometry(0.04, 0.2, 4), at(0, 1.15, 0.03), iron, { flat: true }); break;
        }
    }
    if (head.tris) rig.neck.add(head.build());
    if (body.tris) rig.spine.add(body.build());
    if (hand.tris) { const h = hand.build(); h.position.set(0, -0.3, 0); rig.elbow[0].add(h); }
}

export class Npc {
    constructor(scene, { id, name, look, pos, facing = 0 }) {
        Object.assign(this, { id, name });
        this.rig = npcModel(look);
        this.rig.root.position.copy(pos);
        this.rig.root.rotation.y = facing;
        scene.add(this.rig.root);
        this.anim = new HeroAnimator(this.rig);
        this.facing = facing;
        this.point = null;          // a world point they are pointing at, or null
        // Solid: the player walks around them.
        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Sphere(0.45));
        body.position.set(pos.x, pos.y + 0.45, pos.z);
        this.entry = Physics.add({ body, tier: TIER.STATIC, id, data: { npc: this } });
        this.role = 'idle';
        this.sys = null;           // { fire, world }, set when wired
        this.task = null;          // brigade: 'fetch' | 'carry' | 'throw'
        this.t = 0;
        this.speed = 0;
    }

    /** Stand at (x, z) at once (the story puts them where the scene needs them, e.g. coming back to a checkpoint). */
    placeAt(x, z) {
        const r = this.rig.root.position;
        r.set(x, Ground.height(x, z), z);
        this.entry.body.position.set(x, r.y + 0.45, z);
        this.entry.body.aabbNeedsUpdate = true;
    }

    /** Stop and face the player for `secs` (they're being talked to). */
    hold(secs) { this.held = secs; }

    setRole(role, target = null, route = null) {
        this.role = role;
        this.target = target ? new THREE.Vector3(target.x, 0, target.z) : null;
        if (route) { this.route = parseRoute(route); this.leg = 0; this.waiting = false; }
        this.task = null;
        this.t = 0;
    }

    // Walk toward p at v m/s; true when there.
    _walk(p, dt, v = 2.6) {
        const r = this.rig.root.position;
        const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { this.speed = 0; return true; }
        const step = Math.min(d, v * dt);
        r.x += dx / d * step; r.z += dz / d * step;
        r.y = this._floor(r.x, r.z, r.y);
        this.entry.body.position.set(r.x, r.y + 0.45, r.z);
        this.entry.body.aabbNeedsUpdate = true;
        this.speed = v;
        this._turn(Math.atan2(dx, dz), dt, 8);
        return false;
    }

    // Lead the player along the route: walk ahead; stop and look back when they fall behind, go on when they come;
    // hurry when they're ahead. At the route's end, wait there facing them.
    _lead(hero, dt) {
        const pts = this.route || [];
        this.leg ??= 0;
        if (this.leg >= pts.length) return;
        const p = this.position, next = pts[this.leg], d = Math.hypot(hero.x - p.x, hero.z - p.z);
        if (d > LEAD.wait) this.waiting = true;
        else if (d < LEAD.resume) this.waiting = false;
        if (this.waiting) return;
        // How far the player is ahead of us along the way we're going.
        const nx = next.x - p.x, nz = next.z - p.z, nl = Math.hypot(nx, nz) || 1, ahead = ((hero.x - p.x) * nx + (hero.z - p.z) * nz) / nl;
        if (this._walk(next, dt, ahead > 1 ? 6.4 : LEAD.pace)) this.leg++;
    }

    // Walk with the player: beside them (not behind, where the camera looks from), on whichever side they're on.
    // Close the gap when it opens, at a run when it's wide; far behind (out of sight), catch up at once.
    _follow(hero, dt) {
        const p = this.position, last = this._heroWas;
        this._heroWas = { x: hero.x, z: hero.z };
        if (last) {
            const mx = hero.x - last.x, mz = hero.z - last.z, m = Math.hypot(mx, mz);
            if (m > 1e-3) {
                this._side = { x: -mz / m, z: mx / m };
                this._sign = (p.x - hero.x) * this._side.x + (p.z - hero.z) * this._side.z >= 0 ? 1 : -1;
            }
        }
        const k0 = (this._sign || 1) * FOLLOW.beside, at = this._side ? { x: hero.x + this._side.x * k0, z: hero.z + this._side.z * k0 } : hero;
        const d = Math.hypot(at.x - p.x, at.z - p.z);
        if (d > FOLLOW.lost) { this._walk(at, 1, 1e6); return; }
        this.following = d > FOLLOW.far || (this.following && d > FOLLOW.near);
        if (this.following) this._walk(at, dt, d > FOLLOW.run ? 7 : 3.6);
    }

    // What they stand on at (x, z): the ground, or a deck or floor up to a step above where they are (a bridge, a dock).
    _floor(x, z, y) {
        const g = Ground.height(x, z), top = Math.max(g, y) + 1;
        const hit = Physics.rayFirst({ x, y: top, z }, { x, y: g - 0.1, z }, e => !e || e === this.entry || e.data?.npc || e.data?.creature || e.tier === TIER.DEBRIS || e.tier === TIER.INTERACTIVE);
        return hit && hit.normal.y > 0.7 ? Math.max(g, hit.point.y) : g;
    }

    _turn(want, dt, k = 3) {
        let d = want - this.facing;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.facing += d * Math.min(1, k * dt);
        this.rig.root.rotation.y = this.facing;
    }

    _nearestFire() {
        const f = this.sys?.fire;
        if (!f) return null;
        const p = this.position;
        let best = null, bd = 30;
        for (const x of f.flammables.values()) {
            if (!x.burning) continue;
            const q = x.thing.pos(), d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < bd) { bd = d; best = x.thing; }
        }
        return best;
    }

    _nearestWater() {
        const src = this.sys?.world?.basins || [];
        const p = this.position;
        return src.slice().sort((a, b) => a.surface.distanceTo(p) - b.surface.distanceTo(p))[0]?.surface || null;
    }

    _brigade(dt) {
        this.t += dt;
        if (!this.task) this.task = 'fetch';
        if (this.task === 'fetch') {
            const w = this._nearestWater();
            if (!w || this._walk(w, dt, 3)) { this.task = 'fill'; this.t = 0; }
        } else if (this.task === 'fill') {
            this.speed = 0;
            if (this.t > 1.0) { this.task = 'carry'; this.fireTarget = this._nearestFire(); if (!this.fireTarget) this.task = 'wait'; }
        } else if (this.task === 'carry') {
            if (!this.fireTarget || !this.sys.fire.isBurning(this.fireTarget)) this.fireTarget = this._nearestFire();
            if (!this.fireTarget) { this.task = 'wait'; return; }
            const q = this.fireTarget.pos();
            const p = this.position;
            if (Math.hypot(q.x - p.x, q.z - p.z) < 2.2 || this._walk(q, dt, 3)) { this.task = 'throw'; this.t = 0; }
        } else if (this.task === 'throw') {
            this.speed = 0;
            if (this.t > 0.6) {
                if (this.fireTarget) { this.sys.fire.douse(this.fireTarget, 'villager'); this.sys.fx?.steam?.(this.fireTarget.pos(), 8); }
                this.task = 'fetch';
            }
        } else if (this.task === 'wait') {
            this.speed = 0;
            if (this._nearestFire()) this.task = 'fetch';
        }
    }

    _cower(dt) {
        const c = this.sys?.world?.creatures?.all || [];
        const p = this.position;
        const near = c.find(x => x.state !== 'dead' && !x.gone && Math.hypot(x.pos.x - p.x, x.pos.z - p.z) < 6);
        if (near) {
            const away = new THREE.Vector3(p.x - near.pos.x, 0, p.z - near.pos.z).normalize().multiplyScalar(4).add(p);
            this._walk(away, dt, 4);
        } else this.speed = 0;
    }

    /** Caught in a surge: stagger back from `from` and keep away a moment, then carry on. */
    startle(from) {
        const p = this.position;
        const d = new THREE.Vector3(p.x - from.x, 0, p.z - from.z);
        if (d.lengthSq() < 0.01) d.set(1, 0, 0);
        this.flinch = { to: d.normalize().multiplyScalar(3.5).add(p), t: 2.5 };
    }

    get position() { return this.rig.root.position; }

    /** Do their role; turn toward the player (or what they point at) and breathe. */
    update(dt, hero) {
        this.speed = 0;
        if (this.held > 0) this.held -= dt;            // talking: stand, face the player
        else if (this.flinch) {
            this.flinch.t -= dt;
            if (this.flinch.t <= 0 || this._walk(this.flinch.to, dt, 4.5)) this.flinch = null;
        } else if (this.role === 'brigade') this._brigade(dt);
        else if (this.role === 'cower') this._cower(dt);
        else if (this.role === 'walk' && this.target) { if (this._walk(this.target, dt)) this.role = 'idle'; }
        else if (this.role === 'follow' && hero) this._follow(hero, dt);
        else if (this.role === 'lead' && hero) this._lead(hero, dt);
        else if (this.role === 'patrol' && this.route?.length) {
            // Walk the route, point to point, pausing a moment at each.
            this.leg ??= 0;
            this.pause = Math.max(0, (this.pause || 0) - dt);
            if (!this.pause && this._walk(this.route[this.leg % this.route.length], dt, 1.6)) { this.leg++; this.pause = 1.5; }
        }
        const p = this.position, t = this.point || hero;
        if (this.role === 'cast' && this.target) this._turn(Math.atan2(this.target.x - p.x, this.target.z - p.z), dt, 6);
        else if (!this.speed && this.role !== 'down') this._turn(Math.atan2(t.x - p.x, t.z - p.z), dt, 3);
        let channel = this.role === 'cast' && !this.speed ? { mode: 'raising', element: 'earth', pitch: 0.1, yaw: 0 } : null;
        // Down: laid on their back, and still.
        const lie = this.role === 'down' ? 1 : 0;
        this.lie = (this.lie || 0) + (lie - (this.lie || 0)) * Math.min(1, dt * 5);
        if (this.lie > 0.001 || lie) { this.rig.root.rotation.x = -this.lie * 1.5; p.y = Ground.height(p.x, p.z) + this.lie * 0.22; }
        if (this.point) {
            const dx = this.point.x - p.x, dz = this.point.z - p.z;
            channel = { pitch: Math.atan2(this.point.y - 1.4, Math.max(0.3, Math.hypot(dx, dz))) * 0.6, yaw: 0 };
        }
        // Far off: a still, baked pose (one or two draw calls, no animation work). Near: the full rig.
        const d = Math.hypot((hero?.x ?? p.x) - p.x, (hero?.z ?? p.z) - p.z);
        const far = this.far ? d > NPC_LOD.near : d > NPC_LOD.far;
        if (far !== !!this.far) this._lod(far);
        if (!far) this.anim.update(dt, { speed: this.speed, channel });
    }

    _lod(far) {
        this.far = far;
        const root = this.rig.root;
        if (far && !this.still) {
            this.still = bakeStill(root, o => o.material?.transparent);      // (the contact shadow stays as it is)
            root.add(this.still);
        }
        for (const c of root.children) {
            if (c === this.still) c.visible = far;
            else if (!(c.isMesh && c.material?.transparent)) c.visible = !far;
        }
    }
}

/** People further than `far` from the hero go still (baked); they come alive again inside `near`. */
/** "x,z; x,z; …" (or [{x, z}] / [[x, z]]) → [{ x, z }]. */
export function parseRoute(r) {
    if (!r) return [];
    if (Array.isArray(r)) return r.map(p => Array.isArray(p) ? { x: +p[0], z: +p[1] } : { x: +p.x, z: +p.z });
    return String(r).split(';').map(s => s.split(',').map(Number)).filter(a => a.length === 2 && a.every(Number.isFinite)).map(([x, z]) => ({ x, z }));
}

export const NPC_LOD = { far: 22, near: 19 };
/** follow: keep `beside` m to one side of the player; walk when `far` from there, stop at `near`, run past `run`; past `lost`, catch up at once. */
/** lead: walk at `pace`; stop to wait when the player is `wait` m away, go on once they're within `resume`. */
export const LEAD = { pace: 3.6, wait: 9, resume: 5 };
export const FOLLOW = { beside: 1.8, near: 1, far: 3, run: 5, lost: 40 };
