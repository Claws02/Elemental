// ============================================================
// ARCHITECT — Master Thessaly, the last fight (Halcyra, the Great Rotunda)
// ============================================================
//
// He wears a RESONANCE SEAL: a shell of light with a ring of runes round it,
// one rune for each blow it can still take. While it holds, nothing hurts him.
// Ordinary force only chips it. What breaks it is what he says no one person
// should do: two elements at once, or one in full:
//
//   steam on him · ice (the spear, a freeze) · a tidal wave · a cyclone ·
//   a tectonic slam · a meteor or a firestorm · his own stone caught and returned
//
// Each takes a rune; the same thing twice running takes half (he reads you).
// The last rune gone, the seal BREAKS: he is down on one knee for
// SEAL.open seconds, and can be hurt. A third of his health gone, he
// rises, seals himself again, and brings out more:
//
//   1  Earth   pillars under your feet · stones to catch
//   2  + Water and Fire   a sweep to jump or stand behind stone for · a jet that turns
//   3  + Air   a cyclone that follows · everything quicker
//
// Every attack is drawn on the floor before it lands (`tell` seconds). He is
// never killed: beaten, he kneels ("yielded"), and the story decides.
// ============================================================

import { THREE } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import * as Lights from '../engine/Lights.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Ground } from '../world/Ground.js';
import { ELEMENT } from '../art/Palette.js';
import { waveMaterial, funnelMaterial } from '../art/ElementFx.js';
import { columnModel } from '../elements/Earthworks.js';
import { waveGeometry, funnelGeometry } from '../elements/Combos.js';

export const SEAL = { runes: [3, 4, 5], again: 2, open: 7, chip: 0.2, reach: 6.5, lock: 0.45, strong: 9 };
export const ATTACKS = {
    pillars: { tell: 1.1, radius: 1.35, damage: 17, stay: 1.4, count: [3, 4, 5] },
    stones:  { tell: 0.8, count: [2, 2, 3], gap: 0.55 },
    sweep:   { tell: 1.1, wide: 5.5, reach: 26, speed: 13, damage: 18, over: 1.15 },
    jet:     { tell: 1.0, secs: 2, turn: 1.1, reach: 12, half: 0.17, dps: 26 },
    cyclone: { tell: 0.9, secs: 6.5, speed: 3.6, pull: 6, core: 1.5, dps: 13 },
};
const PLAN = [['pillars', 'stones', 'pillars'], ['sweep', 'jet', 'stones', 'pillars', 'sweep'], ['cyclone', 'pillars', 'sweep', 'jet', 'stones']];
const HANDS = { pillars: { mode: 'raising', element: 'earth' }, stones: { mode: 'holding', element: 'earth' }, sweep: { mode: 'stream', element: 'water' }, jet: { mode: 'jet', element: 'fire' }, cyclone: { mode: 'wind', element: 'air' } };
const EVERY = [3.2, 2.8, 2.2], RANGE = 9;
const _v = new THREE.Vector3();

// ---- the marks on the floor, the shell, the runes (shared: built once) --------------------------------------
let _kit = null;
function _parts() {
    if (_kit) return _kit;
    const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.CircleGeometry(1, 14, Math.PI / 2 - ATTACKS.jet.half * 1.6, ATTACKS.jet.half * 3.2).rotateX(-Math.PI / 2).rotateY(Math.PI);   // toward +z
    return _kit = {
        ring: new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), disc: new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
        strip: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), cone,
        shell: new THREE.IcosahedronGeometry(1.15, 2), rune: new THREE.OctahedronGeometry(0.13, 0),
        wave: waveGeometry(), funnel: funnelGeometry(), waveMat: waveMaterial(), funnelMat: funnelMaterial(),
        earth: flat(ELEMENT.earth.rune, 0.5), water: flat(ELEMENT.water.rune, 0.42), fire: flat(ELEMENT.fire.rune, 0.45), air: flat(ELEMENT.air.rune, 0.42),
        shellMat: new THREE.MeshPhongMaterial({ color: 0xcfe0f0, emissive: 0x5a7a9a, emissiveIntensity: 0.6, transparent: true, opacity: 0.2, shininess: 120, flatShading: true, depthWrite: false }),
        runeMat: new THREE.MeshBasicMaterial({ color: 0xf0f8ff }),
    };
}
/** To compile while loading (Game.js warms them): the first attack mustn't stall a frame. */
export const architectMaterials = () => { const K = _parts(); return [K.earth, K.shellMat, K.runeMat, K.waveMat, K.funnelMat]; };

const _yaw = c => Math.atan2(c.sys.player.position.x - c.pos.x, c.sys.player.position.z - c.pos.z);
const _mesh = (c, geo, mat, x, z, y = 0.06) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, Ground.height(x, z) + y, z); m.renderOrder = 4; c.sys.scene.add(m); return m; };
const _drop = m => m?.parent?.remove(m);
const _hurt = (c, dmg, x, z, knock, up = 0) => {
    c.sys.vitals.hurt(dmg * c.dmgK, c.sp.name, c.id);
    const b = c.sys.player.body, d = _v.set(b.position.x - x, 0, b.position.z - z);
    if (d.lengthSq() < 0.01) d.set(1, 0, 0);
    d.normalize();
    b.velocity.x += d.x * knock; b.velocity.z += d.z * knock; b.velocity.y += up;
};
// Stone the player raised, standing between (x, z) and them.
const _sheltered = (c, x, z) => {
    const h = c.sys.player.position, y = h.y + 0.7;
    return !!Physics.rayFirst({ x, y, z }, { x: h.x, y, z: h.z }, e => !e || !(e.data?.column || e.tier === TIER.STATIC) || !!e.data?.npc || e.tier === TIER.PLAYER);
};

// ---- his attacks: each returns a hazard { update(dt) → false when it's over, end() } ---------------------------
const MAKE = {
    pillars(c) {
        const A = ATTACKS.pillars, K = _parts(), h = c.sys.player.position, v = c.sys.player.body.velocity, tell = A.tell * c.pace;
        const spots = [[h.x, h.z], [h.x + v.x * 0.8, h.z + v.z * 0.8]];
        while (spots.length < A.count[c.phase - 1]) { const a = Math.random() * 6.283, r = 2.2 + Math.random() * 2.5; spots.push([h.x + Math.cos(a) * r, h.z + Math.sin(a) * r]); }
        const all = spots.map(([x, z], i) => ({ x, z, t: -i * 0.16, ring: _mesh(c, K.ring, K.earth, x, z), disc: _mesh(c, K.disc, K.earth, x, z, 0.05), col: null, up: false }));
        for (const s of all) s.ring.scale.setScalar(A.radius);
        const clear = s => { _drop(s.ring); _drop(s.disc); _drop(s.col); };
        return {
            kind: 'pillars', spots: all,
            update(dt) {
                let live = false;
                for (const s of all) {
                    s.t += dt;
                    if (s.t < tell) { s.disc.scale.setScalar(Math.max(0.01, s.t / tell) * A.radius); live = true; continue; }
                    if (!s.up) {
                        s.up = true;
                        _drop(s.ring); _drop(s.disc);
                        s.col = columnModel(++c.colN || (c.colN = 1), 1.5, 2.6);
                        c.sys.scene.add(s.col);
                        EventBus.emit(EV.IMPACT, { x: s.x, y: Ground.height(s.x, s.z), z: s.z, speed: 18, mass: 24, element: 'earth', ground: true, cause: 'architect' });
                        const p = c.sys.player.position;
                        if (Math.hypot(p.x - s.x, p.z - s.z) < A.radius + 0.2 && Ground.above(p) < 2.4) _hurt(c, A.damage, s.x, s.z, 5, 7);
                    }
                    const u = s.t - tell, k = Math.min(1, u / 0.12) * Math.min(1, Math.max(0, (A.stay - u) / 0.35));
                    if (u > A.stay) { _drop(s.col); s.col = null; continue; }
                    s.col.position.set(s.x, Ground.height(s.x, s.z) + 2.4 * k - 0.05, s.z);
                    live = true;
                }
                return live;
            },
            end: () => all.forEach(clear),
        };
    },

    stones(c) {
        const A = ATTACKS.stones, n = A.count[c.phase - 1];
        let i = 0, t = 0;
        c.lift = c.throws.lift(c);
        return {
            kind: 'stones',
            update(dt) {
                t += dt;
                const tell = i ? A.gap : A.tell * c.pace;
                if (!c.lift) c.lift = c.throws.lift(c);
                c.lift.position.set(c.pos.x, c.pos.y + 1.2 + Math.min(1, t / tell) * 0.9, c.pos.z);
                if (t < tell) return true;
                c.throws.fling(c, c.lift);
                c.lift = null; t = 0;
                return ++i < n;
            },
            end() { _drop(c.lift); c.lift = null; },
        };
    },

    sweep(c) {
        const A = ATTACKS.sweep, K = _parts(), yaw = _yaw(c), d = { x: Math.sin(yaw), z: Math.cos(yaw) }, o = { x: c.pos.x, z: c.pos.z }, tell = A.tell * c.pace;
        const mark = _mesh(c, K.strip, K.water, o.x, o.z), wave = new THREE.Mesh(K.wave, K.waveMat);
        mark.rotation.y = yaw; mark.scale.set(A.wide * 2, 1, 0.1);
        wave.frustumCulled = false; wave.renderOrder = 2; wave.rotation.y = yaw; wave.visible = false;
        c.sys.scene.add(wave);
        let t = 0, s = 0, hit = false;
        return {
            kind: 'sweep',
            update(dt) {
                t += dt;
                if (t < tell) { mark.scale.z = A.reach * Math.min(1, t / tell * 1.2); return true; }
                if (!wave.visible) { wave.visible = true; _drop(mark); EventBus.emit(EV.SOUND, { name: 'wave', k: 1, x: o.x, z: o.z }); }
                const was = s;
                s += A.speed * dt;
                const x = o.x + d.x * s, z = o.z + d.z * s, k = Math.min(1, s / 2) * Math.min(1, (A.reach - s) / 4);
                wave.position.set(x, Ground.height(x, z) - 0.1, z);
                wave.scale.set(A.wide, Math.max(0.05, 1.5 * k), 1.3);
                const p = c.sys.player.position, dx = p.x - o.x, dz = p.z - o.z, along = dx * d.x + dz * d.z, off = Math.abs(dx * d.z - dz * d.x);
                if (!hit && off < A.wide * 0.95 && along > was - 0.6 && along < s + 0.7) {
                    hit = true;
                    if (Ground.above(p) < A.over && !_sheltered(c, x - d.x, z - d.z)) _hurt(c, A.damage, o.x, o.z, 9, 3);
                    else EventBus.emit(EV.CREATURE, { id: c.id, species: 'architect', to: 'missed', kind: 'sweep' });
                }
                return s < A.reach;
            },
            end() { _drop(mark); _drop(wave); },
        };
    },

    jet(c) {
        const A = ATTACKS.jet, K = _parts(), tell = A.tell * c.pace;
        const mark = _mesh(c, K.cone, K.fire, c.pos.x, c.pos.z);
        mark.scale.set(A.reach, 1, A.reach);
        let yaw = _yaw(c), t = 0;
        return {
            kind: 'jet', get yaw() { return yaw; },
            update(dt) {
                t += dt;
                const want = _yaw(c), dy = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
                yaw += Math.sign(dy) * Math.min(Math.abs(dy), (t < tell ? 3 : A.turn) * dt);
                mark.position.set(c.pos.x, Ground.height(c.pos.x, c.pos.z) + 0.07, c.pos.z);
                mark.rotation.y = yaw;
                if (t < tell) return true;
                const dx = Math.sin(yaw), dz = Math.cos(yaw), y = c.pos.y + 0.7, fx = c.sys.fire.fx, p = c.sys.player.position;
                for (let n = 110 * dt + Math.random(); n >= 1; n--) {
                    const a = (Math.random() - 0.5) * A.half * 1.6;
                    fx?.flame?.spawn({ x: c.pos.x + dx * 0.6, y, z: c.pos.z + dz * 0.6, vx: (dx * Math.cos(a) + dz * Math.sin(a)) * 21, vy: (Math.random() - 0.4) * 1.6, vz: (dz * Math.cos(a) - dx * Math.sin(a)) * 21, max: 0.55, s0: 0.35, s1: 1.1 });
                }
                Lights.hold(c, { x: c.pos.x + dx * 3, y: y + 0.3, z: c.pos.z + dz * 3 }, ELEMENT.fire.rune, 22, 12);
                const px = p.x - c.pos.x, pz = p.z - c.pos.z, r = Math.hypot(px, pz), off = Math.abs(Math.atan2(Math.sin(Math.atan2(px, pz) - yaw), Math.cos(Math.atan2(px, pz) - yaw)));
                if (r < A.reach && off < A.half + 0.4 / Math.max(1, r) && Ground.above(p) < 2.6 && !_sheltered(c, c.pos.x + dx, c.pos.z + dz)) c.sys.vitals.hurt(A.dps * c.dmgK * dt, c.sp.name, c.id);
                return t < tell + A.secs;
            },
            end() { _drop(mark); },
        };
    },

    cyclone(c) {
        const A = ATTACKS.cyclone, K = _parts(), tell = A.tell * c.pace, at = { x: c.pos.x + Math.sin(_yaw(c)) * 2.5, z: c.pos.z + Math.cos(_yaw(c)) * 2.5 };
        const mark = _mesh(c, K.ring, K.air, at.x, at.z), m = new THREE.Mesh(K.funnel, K.funnelMat);
        mark.scale.setScalar(A.core);
        m.frustumCulled = false; m.renderOrder = 3; m.visible = false;
        c.sys.scene.add(m);
        let t = 0;
        return {
            kind: 'cyclone',
            update(dt) {
                t += dt;
                const p = c.sys.player.position, dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz) || 1;
                if (t > tell) { at.x += dx / d * A.speed * dt; at.z += dz / d * A.speed * dt; m.visible = true; }
                const y = Ground.height(at.x, at.z), k = Math.min(1, Math.max(0, t - tell) * 2) * Math.min(1, Math.max(0, (tell + A.secs - t) * 2));
                mark.position.set(at.x, y + 0.07, at.z);
                m.position.set(at.x, y - 0.1, at.z); m.scale.set(1.5 * k + 0.01, 6 * k + 0.01, 1.5 * k + 0.01); m.rotation.y -= dt * 8;
                if (t > tell) {
                    const b = c.sys.player.body;
                    if (d < A.pull) { b.velocity.x -= dx / d * 9 * dt; b.velocity.z -= dz / d * 9 * dt; }
                    if (d < A.core && Ground.above(p) < 4) c.sys.vitals.hurt(A.dps * c.dmgK * dt, c.sp.name, c.id);
                }
                return t < tell + A.secs;
            },
            end() { _drop(mark); _drop(m); },
        };
    },
};

// ---- the seal --------------------------------------------------------------------------------------------------
function _seal(c, runes) {
    c.runes = c.of = runes; c.open = 0; c.lastKind = null;
    c._to('circle');
}
function _chip(c, kind, k = 1) {
    if (c.open > 0 || c.yielded || c.lock > 0 || !c.engaged) return;
    if (k >= 1) { c.lock = SEAL.lock; if (kind === c.lastKind) k = 0.5; c.lastKind = kind; }
    c.runes = Math.max(0, c.runes - k);
    c.flash = 0.15; c.shellHit = 1;
    const broken = c.runes <= 0.01;
    if (k >= 0.5 || broken) EventBus.emit(EV.SEAL, { id: c.id, left: c.runes, of: c.of, kind, broken, x: c.pos.x, y: c.pos.y, z: c.pos.z });
    if (!broken) return;
    c.open = SEAL.open;
    for (const h of c.hazards.splice(0)) h.end();
    c.opened = true;
    c._to('stunned');
    Lights.flash(c.pos, 0xe8f4ff, 60, 16, 0.6);
    EventBus.emit(EV.CREATURE, { id: c.id, species: 'architect', to: 'open', phase: c.phase, cause: 'player' });
}

/** His behaviour (Behaviours.js registers it). `throws`: the Stonebound's stones { lift, fling, age }; `kneel(c, cause)`: how a Wielder yields. */
export const architect = ({ throws, kneel }) => ({
    own: true,
    init: c => {
        const K = _parts();
        Object.assign(c, { throws, stones: [], hazards: [], phase: 1, pace: 1, lock: 0, shellHit: 0, planI: 0, nextAttack: 2.5, opened: false });
        c.shell = new THREE.Mesh(K.shell, K.shellMat.clone()); c.shell.renderOrder = 5;
        c.ringOf = Array.from({ length: 5 }, () => new THREE.Mesh(K.rune, K.runeMat));
        c.sys.scene.add(c.shell, ...c.ringOf);
        _seal(c, SEAL.runes[0]);
        // What arrives as a state, not a blow.
        c.daze = (secs, why) => { if (why === 'blind') _chip(c, 'steam'); };
        c.freeze = () => _chip(c, 'ice');
        EventBus.on(EV.STONE_CAUGHT, () => { c.caughtAt = c.sys.time; });
    },
    hold: (c, dt) => {
        throws.age(c, dt);
        c.lock = Math.max(0, c.lock - dt);
        if (c.yielded) { c.body.velocity.x *= 0.8; c.body.velocity.z *= 0.8; return true; }
        if (c.open <= 0) return false;
        c.body.velocity.x *= 0.7; c.body.velocity.z *= 0.7;
        c.open -= dt;
        if (c.open <= 0) _seal(c, SEAL.again);          // he gets up before you finish: a thinner seal
        return true;
    },
    update: (c, dt, move, speed, dist) => {
        const hero = c.sys.player.position, b = c.body;
        if (!c.engaged) { b.velocity.x *= 0.85; b.velocity.z *= 0.85; c._face(_yaw(c), 2 * dt); return; }
        // Hold the range, circling; never far from the middle of the floor.
        const dx = hero.x - b.position.x, dz = hero.z - b.position.z, d = Math.max(0.01, dist), u = { x: dx / d, z: dz / d };
        const hx = c.home.x - b.position.x, hz = c.home.z - b.position.z, hl = Math.hypot(hx, hz);
        const busy = c.hazards.some(h => h.kind === 'jet' || h.kind === 'stones');
        _v.set(-u.z * c.orbitDir * 0.7 + u.x * (d - RANGE) * 0.4, 0, u.x * c.orbitDir * 0.7 + u.z * (d - RANGE) * 0.4);
        if (hl > 9) _v.set(hx / hl, 0, hz / hl);
        if (busy) { b.velocity.x *= 0.8; b.velocity.z *= 0.8; } else if (_v.lengthSq() > 0.01) move(_v.normalize(), speed * (c.phase === 3 ? 1.3 : 1));
        const jet = c.hazards.find(h => h.kind === 'jet');
        c._face(jet ? jet.yaw : Math.atan2(u.x, u.z), 7 * dt);
        // One thing after another; at the last, sometimes two.
        c.nextAttack -= dt;
        if (c.nextAttack <= 0 && !busy) {
            const plan = PLAN[c.phase - 1], kind = plan[c.planI++ % plan.length];
            c.hazards.push(MAKE[kind](c));
            EventBus.emit(EV.CREATURE, { id: c.id, species: 'architect', to: 'attack', kind });
            c.nextAttack = EVERY[c.phase - 1] * (0.85 + Math.random() * 0.3);
        }
        for (const h of c.hazards.slice()) if (!h.update(dt)) { h.end(); c.hazards.splice(c.hazards.indexOf(h), 1); }
    },
    react: (c, kind, amount, cause) => {
        if (cause !== 'player' || c.yielded) return null;
        c.engaged = true; c.hitBy = 'player';
        if (c.open <= 0) {
            // His own stone, caught and sent back, is worth a rune whatever its weight.
            const back = kind === 'impact' && c.sys.time - (c.caughtAt ?? -99) < 5;
            if (back) { c.caughtAt = -99; _chip(c, 'return'); }
            else if (amount >= SEAL.strong && kind !== 'fire') _chip(c, kind === 'impact' && amount < 40 ? 'impact' : { impact: 'slam', water: 'wave', wind: 'cyclone' }[kind], kind === 'impact' && amount < 40 ? 0.5 : 1);
            else if (kind === 'fire' && amount >= SEAL.strong) _chip(c, 'firestorm');
            else if (amount > 0.01) _chip(c, kind, Math.min(SEAL.chip, SEAL.chip * amount / 4));
            return null;
        }
        // Open: he can be hurt, down to the end of this phase.
        const floor = c.maxHp * (1 - c.phase / 3), dmg = amount * (c.sp.weak[kind] ?? 1);
        c.hp = Math.max(floor, c.hp - dmg); c.flash = 0.15;
        if (c.hp > floor + 0.5) return null;
        if (c.phase === 3) { c.hp = 1; _fall(c); kneel(c, 'player'); return null; }
        c.phase++;
        c.pace = c.phase === 3 ? 0.82 : 0.92; c.planI = 0; c.nextAttack = 2.2;
        _seal(c, SEAL.runes[c.phase - 1]);
        EventBus.emit(EV.CREATURE, { id: c.id, species: 'architect', to: 'phase', phase: c.phase, cause: 'player' });
        return null;
    },
    channel: c => c.open > 0 || c.yielded || !c.hazards.length ? null : { pitch: 0.15, yaw: 0, ...HANDS[c.hazards.at(-1).kind] },
    tell: c => c.open > 0 || c.yielded ? 0 : c.nextAttack < 0.5 ? 1 - Math.max(0, c.nextAttack) / 0.5 : 0,
    pose: (c, dt, T) => {
        const r = c.model.root, down = c.open > 0 || c.yielded, y = r.position.y + 1.05;
        if (down) { r.position.y -= 0.32; r.rotation.x = 0.28; r.rotation.z = 0; }
        else if (c.phase === 3) r.position.y += 0.35 + Math.sin(T * 2) * 0.1;         // off the ground, at the last
        c.shellHit = Math.max(0, c.shellHit - dt * 3);
        const on = !down && c.engaged;
        c.shell.visible = on;
        c.shell.position.set(r.position.x, y + (c.phase === 3 ? 0.35 : 0), r.position.z);
        c.shell.rotation.y = T * 0.5;
        c.shell.material.opacity = 0.12 + 0.07 * (c.runes / c.of) + c.shellHit * 0.4;
        c.shell.scale.setScalar(1 + c.shellHit * 0.12);
        c.ringOf.forEach((m, i) => {
            m.visible = on && i < Math.ceil(c.runes - 0.01);
            const a = T * 1.3 + i / c.of * 6.283;
            m.position.set(r.position.x + Math.cos(a) * 1.5, y + 0.25 * Math.sin(T * 2 + i), r.position.z + Math.sin(a) * 1.5);
            const k = i === Math.ceil(c.runes - 0.01) - 1 ? c.runes - Math.floor(c.runes - 0.01) : 1;      // the last one, worn
            m.scale.setScalar(0.5 + 0.7 * Math.min(1, k)); m.rotation.y = T * 3;
        });
    },
});
function _fall(c) { for (const h of c.hazards.splice(0)) h.end(); c.shell.visible = false; for (const m of c.ringOf) m.visible = false; c.open = 0; c._to('circle'); }
