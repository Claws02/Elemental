// ============================================================
// COMBOS — two elements at once, or one used to its full (docs/ABILITIES.md)
// ============================================================
//
// Ice, lava, mud and the firestorm each have a file; these share one, because
// each is a short-lived thing in the world with a radius and an end:
//
//   TIDAL WAVE    a stream in hand and a second finger on the water, then both
//                 swept across the screen: a wall of water runs out that way,
//                 puts out every fire in its path and carries off what stands in it
//   CYCLONE PULL  a finger on the hero, drawn round them in a circle: a funnel
//                 that drags loose things and small creatures in, and throws
//                 them out when the finger lifts
//   FROST SPEAR   an orb in hand, a second finger on the hero (Water + Air):
//                 it freezes to a spear; flicked, it goes through what it hits
//   STEAM VEIL    water meeting fire or lava: a white cloud, blinding what is
//                 in it. On a lava FLOW the water leaves a step of black glass
//   BRICK         fire on mud: it bakes into a wall
//   METEOR        a stone heated until it runs, thrown: it trails embers, and
//                 where it lands is a lava pool (elements/Lava.js) and a blast
//
// Everything it does to the world goes through the systems that own it (fire is
// doused by FireSystem, timber worn by its owner), so the ledger sees it.
// ============================================================

import { THREE, CANNON } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { TIER } from '../engine/Physics.js';
import { Kit, at, seeded } from '../engine/Kit.js';
import { ELEMENT } from '../art/Palette.js';
import { EventBus, EV } from '../core/EventBus.js';
import { Particles } from '../art/Particles.js';
import { waveMaterial, funnelMaterial } from '../art/ElementFx.js';
import * as Lights from '../engine/Lights.js';
import { Ground } from '../world/Ground.js';
import { ripple } from '../world/WaterBodies.js';
import { COMBO } from '../data/elements.js';

const _lerp = (r, k) => r[0] + (r[1] - r[0]) * k;
const _v = new THREE.Vector3();

export class Combos {
    constructor({ scene, player, prog, fire, fx, water, creatures, mud, lava, waters, jet, interactables }) {
        Object.assign(this, { scene, player, prog, fire, fx, water, creatures, mud, lava, waters, jet, interactables });
        this.waves = []; this.spears = []; this.clouds = []; this.steps = []; this.bricks = []; this.meteors = []; this.twisters = [];
        this.cyclone = null;
        this.n = 0; this.steamT = 0; this.wetLava = 0;
        this.waveMat = waveMaterial(); this.funnelMat = funnelMaterial();
        this.glass = new THREE.MeshPhongMaterial({ color: 0x15131a, specular: 0x8a7aa8, shininess: 120, flatShading: true });
        this.waveGeo = waveGeometry(); this.funnelGeo = funnelGeometry(); this.spearGeo = _spearGeo();
        const P = Particles.current;
        this.mist = P?.pool(90, 'mist'); this.steamP = P?.pool(70, 'steam'); this.streak = P?.pool(90, 'streak'); this.leaf = P?.pool(40, 'chip'); this.mote = P?.pool(50, 'mote');
        this.off = [
            EventBus.on(EV.FIRE_OUT, e => { if (e.cause === 'player' && e.doused) this._steamAt(e.id); }),
            EventBus.on(EV.IMPACT, e => { if (e.element === 'fire') this._bakeAt(e.x, e.z, 1); }),
            EventBus.on(EV.FIRESTORM, e => { if (e.dx !== undefined) this._twister(e); }),
            EventBus.on(EV.LAVA, e => { const m = this.meteors.find(q => Math.hypot(q.p.x - e.x, q.p.z - e.z) < 3); if (m) this._crash(m); }),
            EventBus.on(EV.SPLASH, e => this._splash(e)),
        ];
    }

    _tell(kind, p, extra = {}) { EventBus.emit(EV.COMBO, { kind, x: p.x, y: p.y, z: p.z, cause: 'player', ...extra }); }

    // ---- tidal wave ----------------------------------------------------------------------------------

    /** Send a wave from `o` along `dir` (flattened). */
    wave(o, dir) {
        const d = dir.clone().setY(0);
        if (d.lengthSq() < 1e-6) return null;
        d.normalize();
        const mesh = new THREE.Mesh(this.waveGeo, this.waveMat);
        mesh.frustumCulled = false; mesh.renderOrder = 2;
        this.scene.add(mesh);
        const w = { id: `Wave_${++this.n}`, o: o.clone(), d, s: 0, reach: _lerp(COMBO.wave.reach, this.prog.power('water')), mesh, hit: new Set(), lit: 0 };
        this.waves.push(w);
        this._tell('wave', o, { dx: d.x, dz: d.z, reach: w.reach });
        return w;
    }

    _waves(dt) {
        const W = COMBO.wave;
        for (const w of this.waves.slice()) {
            const was = w.s;
            w.s += W.speed * dt * (w.s < 0.7 * w.reach ? 1 : 0.7);
            const k = w.s / w.reach, up = Math.min(1, w.s / 1.6) * Math.min(1, (1 - k) * 4), wide = W.width * (0.7 + 0.6 * k);
            const x = w.o.x + w.d.x * w.s, z = w.o.z + w.d.z * w.s, y = Math.max(Ground.height(x, z), Ground.water(x, z)?.level ?? -99);
            if (k >= 1 || y - (w.y ?? y) > 1.6) { this._waveEnds(w, x, y, z); continue; }
            w.y = y;
            w.mesh.position.set(x, y - 0.1, z);
            w.mesh.rotation.y = Math.atan2(w.d.x, w.d.z);
            w.mesh.scale.set(wide, 1.9 * Math.max(0.05, up), 1.4);
            // What it passes: out go the fires, off go the feet.
            const across = q => { const dx = q.x - w.o.x, dz = q.z - w.o.z, s = dx * w.d.x + dz * w.d.z; return s > was - 0.8 && s < w.s + 0.5 && Math.abs(dx * w.d.z - dz * w.d.x) < wide && q.y < y + 3.2 && q.y > y - 1.5; };
            for (const f of [...this.fire.flammables.values()]) {
                const q = f.thing.pos();
                if (!across(q)) continue;
                if (f.burning) { this.fire.douse(f.thing, 'player'); w.lit++; }
                else this.fire.wetten?.(f.thing, 0.5, 'player');
                const piece = f.thing.entry?.data.piece, owner = f.thing.entry?.data.owner;
                if (piece && owner?.wear && !piece.broken && !w.hit.has(f.thing)) { w.hit.add(f.thing); owner.wear(piece, W.wear, 'player', w.d.clone().multiplyScalar(4)); }
            }
            for (const e of Physics.all()) {
                const b = e.body;
                if (b.type !== CANNON.Body.DYNAMIC || e.tier === TIER.PLAYER || e.data.waterOrb || !across(b.position)) continue;
                const m = 1 / (1 + b.mass / 120), v = W.push * m;
                b.wakeUp();
                b.velocity.x += (w.d.x * v - b.velocity.x) * Math.min(1, dt * 14); b.velocity.z += (w.d.z * v - b.velocity.z) * Math.min(1, dt * 14);
                const c = e.data.creature;
                if (!w.hit.has(e)) { w.hit.add(e); b.velocity.y += 3.5 * m; if (c) { c.react('water', W.hit, 'player'); c.daze?.(0.8); } }
            }
            for (const p of this.lava?.pools || []) if (across({ x: p.p.x, y, z: p.p.z })) { p.age += 99; this.steam(p.p); }
            if (this.waters?.lavaAt(x, z)) { this._obsidian(x, z); }
            for (let i = 0; i < 46 * dt + Math.random(); i++) {
                const u = (Math.random() * 2 - 1) * wide, px = x + w.d.z * u, pz = z - w.d.x * u;
                this.mist?.spawn({ x: px, y: y + 1.5 * up, z: pz, vx: w.d.x * 7, vy: 1 + Math.random() * 1.5, vz: w.d.z * 7, max: 0.6, s0: 0.4, s1: 1.1 });
                this.water.drops?.spawn({ x: px, y: y + 1.6 * up, z: pz, vx: w.d.x * 9, vy: 2 + Math.random() * 2, vz: w.d.z * 9, max: 0.7, s0: 0.2, s1: 0.08, c0: 0xf0fbff });
            }
            w.rip = (w.rip || 0) - dt;
            if (w.rip <= 0) { w.rip = 0.2; ripple(x, z, 1.2); }
        }
    }
    _waveEnds(w, x, y, z) {
        this.scene.remove(w.mesh);
        this.waves.splice(this.waves.indexOf(w), 1);
        EventBus.emit(EV.SPLASH, { x, y, z, strength: 1.4 });
        if (w.lit) this.steam({ x, y, z });
    }

    // ---- cyclone ---------------------------------------------------------------------------------------

    startCyclone() {
        const p = this.player.position;
        const mesh = new THREE.Mesh(this.funnelGeo, this.funnelMat);
        mesh.frustumCulled = false; mesh.renderOrder = 3;
        this.scene.add(mesh);
        this.cyclone = { t: 0, r: _lerp(COMBO.cyclone.radius, this.prog.power('air')), mesh, caught: new Set() };
        this._tell('cyclone', p, { on: true, radius: this.cyclone.r });
    }
    _cyclone(dt) {
        const c = this.cyclone, C = COMBO.cyclone, p = this.player.position;
        if (!c) return;
        c.t += dt;
        const k = Math.min(1, c.t * 3);
        c.mesh.position.set(p.x, p.y - 0.1, p.z);
        c.mesh.scale.set(c.r * 0.42 * k, 5.5 * k, c.r * 0.42 * k);
        c.mesh.rotation.y -= dt * 7;
        for (const e of Physics.all()) {
            const b = e.body;
            if (b.type !== CANNON.Body.DYNAMIC || e.tier === TIER.PLAYER || b.mass > C.mass * 1.6) continue;
            const dx = p.x - b.position.x, dz = p.z - b.position.z, d = Math.hypot(dx, dz);
            if (d > c.r || Math.abs(b.position.y - p.y) > 7) continue;
            const m = 1 / (1 + b.mass / C.mass), near = d < 2.4 ? -0.6 : 1, a = C.pull * m * dt;
            b.wakeUp();
            b.velocity.x += (dx / (d || 1) * near + dz / (d || 1) * 0.7) * a;            // in, and round
            b.velocity.z += (dz / (d || 1) * near - dx / (d || 1) * 0.7) * a;
            if (b.position.y < p.y + 1.6) b.velocity.y += (22 * 0.8 + 6) * m * dt;
            c.caught.add(e);
            e.data.thrownBy = 'player'; e.data.thrownAt = performance.now();
            e.data.creature?.daze?.(0.35);
        }
        for (const f of this.fire.live) if (f.burning && f.thing.pos().distanceTo(p) < c.r * 0.6) this.fire.wind(f.thing, dt, _v.set(0, 1, 0), 'player');
        for (let i = 0; i < 90 * dt + Math.random(); i++) {
            const a = Math.random() * 6.283, r = (0.4 + Math.random() * 0.6) * c.r * 0.6, h = Math.random() * 3.5, q = { x: p.x + Math.cos(a) * r, y: p.y + h, z: p.z + Math.sin(a) * r, vx: -Math.sin(a) * 9 - Math.cos(a) * 3, vy: 1.5, vz: Math.cos(a) * 9 - Math.sin(a) * 3 };
            if (i % 4 === 0) this.leaf?.spawn({ ...q, g: 2, max: 0.7, s0: 0.14, s1: 0.1, c0: 0x8aa84a, c1: 0x9a8264 });
            else if (i % 4 === 1) this.mote?.spawn({ ...q, max: 0.6, s0: 0.1, s1: 0.03 });
            else this.streak?.spawn({ ...q, max: 0.35, s0: 0.35, s1: 0.1, c0: ELEMENT.air.rune, c1: 0xa8e8cc });
        }
        if (c.t > C.last) this.endCyclone();
    }
    /** Let go: everything it holds is thrown out. */
    endCyclone() {
        const c = this.cyclone;
        if (!c) return;
        const C = COMBO.cyclone, p = this.player.position;
        let hits = 0;
        for (const e of c.caught) {
            const b = e.body;
            if (!b.world || e.data.gone) continue;
            const dx = b.position.x - p.x, dz = b.position.z - p.z, d = Math.hypot(dx, dz) || 1, m = 1 / (1 + b.mass / C.mass);
            if (d > c.r + 2) continue;
            b.velocity.x += dx / d * C.out * m; b.velocity.y += C.out * 0.45 * m; b.velocity.z += dz / d * C.out * m;
            const q = e.data.creature;
            if (q) { q.react('wind', C.hit, 'player'); q.daze?.(0.9); hits++; }
        }
        this.scene.remove(c.mesh);
        this.cyclone = null;
        this._tell('cyclone', p, { on: false, hits, radius: c.r });
    }

    // ---- frost spear -----------------------------------------------------------------------------------

    /** The held orb freezes into a spear. Returns the thing now in the hand, or null. */
    freezeOrb(entry) {
        const orb = [...this.water.orbs].find(o => o.entry === entry);
        if (!orb) return null;
        const p = entry.mesh.position.clone();
        this.water.orbs.delete(orb);
        entry.data.gone = true;
        this.interactables.remove(orb.thing);
        Physics.remove(entry);
        entry.mesh.geometry.dispose();
        const mesh = new THREE.Mesh(this.spearGeo, this.iceMat || this.glass);
        mesh.castShadow = true;
        mesh.position.copy(p);
        this.scene.add(mesh);
        const body = new CANNON.Body({ mass: 1.5, linearDamping: 0 });
        body.addShape(new CANNON.Sphere(0.18));
        body.collisionResponse = false; body.allowSleep = false;
        body.position.set(p.x, p.y, p.z);
        const e = Physics.add({ body, mesh: null, tier: TIER.ELEMENTAL, id: `Spear_${++this.n}`, data: { radius: 0.2, spear: true } });
        e.mesh = mesh; e.data.ownPose = true;
        const thing = this.interactables.add({ id: e.id, mesh, entry: e, material: 'waterOrb' });
        const s = { entry: e, thing, mesh, t: 0, flying: false, hit: new Set(), last: p.clone(), dir: new THREE.Vector3(0, 0, 1) };
        this.spears.push(s);
        this._tell('spear', p, { phase: 'made' });
        return thing;
    }
    _spears(dt, held) {
        const S = COMBO.spear;
        for (const s of this.spears.slice()) {
            const b = s.entry.body, p = b.position;
            s.mesh.position.set(p.x, p.y, p.z);
            if (held === s.entry) {
                // Pointing where the camera looks: ready.
                s.t = 0; s.flying = false; s.last.copy(p);
                const y = this.player.facing;
                s.mesh.quaternion.slerp(_q.setFromUnitVectors(_z, _v.set(Math.sin(y), 0.05, Math.cos(y)).normalize()), Math.min(1, dt * 10));
                if (Math.random() < dt * 20) this.mist?.spawn({ x: p.x, y: p.y, z: p.z, vx: 0, vy: -0.4, vz: 0, max: 0.9, s0: 0.15, s1: 0.5 });
                continue;
            }
            s.t += dt;
            const v = b.velocity.length();
            if (!s.flying) {
                if (s.entry.data.thrownBy !== 'player' || v < 6) { this._shatter(s, false); continue; }        // let go of: it falls to bits
                s.flying = true;
                s.dir.copy(b.velocity).normalize();
            }
            b.velocity.set(s.dir.x * S.speed, s.dir.y * S.speed, s.dir.z * S.speed);
            b.velocity.y += 22 * dt;                                                       // it flies flat
            s.mesh.quaternion.setFromUnitVectors(_z, s.dir);
            // Along the way it just came: creatures it goes through, the solid thing that stops it.
            const a = s.last, L = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
            for (const c of this.creatures?.all || []) {
                if (c.state === 'dead' || c.gone || s.hit.has(c)) continue;
                const q = c.pos, u = L > 0.01 ? Math.max(0, Math.min(1, ((q.x - a.x) * (p.x - a.x) + (q.y - a.y) * (p.y - a.y) + (q.z - a.z) * (p.z - a.z)) / (L * L))) : 0;
                if (Math.hypot(a.x + (p.x - a.x) * u - q.x, a.y + (p.y - a.y) * u - q.y, a.z + (p.z - a.z) * u - q.z) > S.reach + c.entry.data.radius) continue;
                s.hit.add(c);
                c.react('impact', S.hit, 'player');
                c.freeze(S.freeze, 'player');
                EventBus.emit(EV.ICE_BROKEN, { id: s.entry.id, x: q.x, y: q.y, z: q.z });
            }
            const wall = L > 0.01 && Physics.rayFirst({ x: a.x, y: a.y, z: a.z }, { x: p.x + s.dir.x * 0.5, y: p.y + s.dir.y * 0.5, z: p.z + s.dir.z * 0.5 }, e => !e || e === s.entry || e.tier === TIER.PLAYER || e.data?.creature || e.tier === TIER.DEBRIS || e.data?.ice);
            s.last.set(p.x, p.y, p.z);
            for (let i = 0; i < 2; i++) this.mist?.spawn({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0.2, vz: 0, max: 0.5, s0: 0.2, s1: 0.6, c0: 0xc8f4ff });
            if (wall || p.y < Ground.height(p.x, p.z) + 0.1 || s.t > S.life) {
                const d = wall?.entry?.data;
                if (d?.piece && d.owner?.wear) d.owner.wear(d.piece, S.wear, 'player', s.dir.clone().multiplyScalar(5));
                this._shatter(s, true);
            }
        }
    }
    _shatter(s, loud) {
        const p = s.mesh.position;
        this.spears.splice(this.spears.indexOf(s), 1);
        s.entry.data.gone = true;
        this.interactables.remove(s.thing);
        Physics.remove(s.entry);
        this.scene.remove(s.mesh);
        if (loud) EventBus.emit(EV.ICE_BROKEN, { id: s.entry.id, x: p.x, y: p.y, z: p.z });
        for (const f of this.fire.live) if (f.burning && f.thing.pos().distanceTo(p) < 1.5) this.fire.douse(f.thing, 'player');
    }

    // ---- steam, and glass --------------------------------------------------------------------------------

    /** A cloud of steam at p: what breathes in it is blind for a moment. */
    steam(p) {
        const S = COMBO.steam;
        const near = this.clouds.find(c => Math.hypot(c.p.x - p.x, c.p.z - p.z) < S.radius * 0.8);
        if (near) { near.t = Math.min(near.t, 1); return near; }
        if (!this.prog.can('steam')) return null;
        const c = { p: new THREE.Vector3(p.x, p.y, p.z), t: 0, seen: new Set() };
        this.clouds.push(c);
        if (this.clouds.length > S.most) this.clouds.shift();
        this._tell('steam', c.p);
        return c;
    }
    _steamAt(id) {
        if (this.steamT > 0) return;
        const t = this.interactables.things.find(q => q.id === id);
        if (!t) return;
        this.steamT = COMBO.steam.every;
        this.steam(t.pos());
    }
    _splash(e) {
        const L = this.waters?.lavaAt(e.x, e.z);
        if (L && e.y < L.level + 1.5) this._obsidian(e.x, e.z);
        for (const p of this.lava?.pools || []) if (Math.hypot(p.p.x - e.x, p.p.z - e.z) < p.r + 0.8) { p.age += 4; this.steam(p.p); }
    }
    _clouds(dt) {
        const S = COMBO.steam;
        for (const c of this.clouds.slice()) {
            c.t += dt;
            if (c.t > S.last) { this.clouds.splice(this.clouds.indexOf(c), 1); continue; }
            for (let i = 0; i < 16 * dt + Math.random() * 0.6; i++) {
                const a = Math.random() * 6.283, r = Math.random() * S.radius * 0.7;
                this.steamP?.spawn({ x: c.p.x + Math.cos(a) * r, y: c.p.y + 0.2 + Math.random(), z: c.p.z + Math.sin(a) * r, vx: Math.cos(a) * 0.7, vy: 0.5, vz: Math.sin(a) * 0.7, max: 1.6 + Math.random(), s0: 0.9, s1: 2.6 });
            }
            for (const q of this.creatures?.all || []) {
                if (c.seen.has(q) || Math.hypot(q.pos.x - c.p.x, q.pos.z - c.p.z) > S.radius || Math.abs(q.pos.y - c.p.y) > 4) continue;
                c.seen.add(q);
                q.daze?.(S.daze, 'blind');
            }
        }
    }

    // A step of black glass where water met a lava flow: a way across.
    _obsidian(x, z) {
        const L = this.waters?.lavaAt(x, z), O = COMBO.obsidian;
        if (!L || this.steps.some(s => Math.hypot(s.x - x, s.z - z) < O.radius * 1.15)) return null;
        const g = new THREE.CylinderGeometry(O.radius, O.radius * 0.85, 0.4, 9);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && Math.hypot(pos.getX(i), pos.getZ(i)) > 0.1) pos.setY(i, 0.2 - 0.07 * seeded(Math.round(pos.getX(i) * 9) + this.n));
        g.computeVertexNormals();
        const mesh = new THREE.Mesh(g, this.glass);
        mesh.position.set(x, L.level + 0.02, z);
        mesh.rotation.y = this.n * 1.3;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Box(new CANNON.Vec3(O.radius * 0.85, 0.35, O.radius * 0.85)));
        body.position.set(x, L.level - 0.13, z);
        const entry = Physics.add({ body, tier: TIER.STATIC, id: `Obsidian_${++this.n}`, data: { obsidian: true } });
        const s = { x, z, y: L.level, mesh, entry, t: 0 };
        this.steps.push(s);
        if (this.steps.length > O.most) this._sinkStep(this.steps[0]);
        this.steam({ x, y: L.level, z });
        this._tell('obsidian', { x, y: L.level, z });
        return s;
    }
    _sinkStep(s) { Physics.remove(s.entry); this.scene.remove(s.mesh); s.mesh.geometry.dispose(); this.steps.splice(this.steps.indexOf(s), 1); }
    /** Standing on glass, not in the lava: Vitals' lava leaves the hero be (WaterBodies asks by height; this is for the edges). */
    onGlass(p) { return this.steps.some(s => Math.hypot(s.x - p.x, s.z - p.z) < COMBO.obsidian.radius); }

    // ---- brick -------------------------------------------------------------------------------------------

    _bakeAt(x, z, amount) {
        const pt = this.mud?.patches.find(q => Math.hypot(q.p.x - x, q.p.z - z) < q.r);
        if (!pt) return;
        pt.baked = (pt.baked || 0) + amount;
        if (pt.baked < COMBO.brick.bake) return;
        const B = COMBO.brick, h = this.player.position, a = Math.atan2(pt.p.x - h.x, pt.p.z - h.z), y = Ground.height(pt.p.x, pt.p.z);
        this.mud._dry(pt);
        const k = new Kit(), cols = [0x9a5a3a, 0x8a4c30, 0xa8684a, 0x7c452e];
        for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) k.box('body', 0.62, B.height / 5 - 0.03, 0.5, at(-1.6 + i * 0.64 + (r % 2 ? 0.16 : -0.1), (r + 0.5) * B.height / 5, (seeded(r * 7 + i) - 0.5) * 0.06, 0, (seeded(r + i * 3) - 0.5) * 0.08, 0), cols[(r * 3 + i) % 4], { ch: 0.03 });
        const mesh = k.build();
        mesh.position.set(pt.p.x, y - B.height, pt.p.z);
        mesh.rotation.y = a;
        this.scene.add(mesh);
        const body = new CANNON.Body({ mass: 0 });
        body.addShape(new CANNON.Box(new CANNON.Vec3(1.95, B.height / 2, 0.27)));
        body.position.set(pt.p.x, y + B.height / 2, pt.p.z);
        body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), a);
        const w = { mesh, y, t: 0, entry: Physics.add({ body, tier: TIER.STATIC, id: `Brick_${++this.n}`, data: { brick: true } }) };
        this.bricks.push(w);
        if (this.bricks.length > B.most) this._crumble(this.bricks[0]);
        this.steam({ x: pt.p.x, y: y + 0.5, z: pt.p.z });
        this._tell('brick', { x: pt.p.x, y, z: pt.p.z });
    }
    _crumble(w) { Physics.remove(w.entry); this.scene.remove(w.mesh); this.bricks.splice(this.bricks.indexOf(w), 1); }

    // ---- meteor, and the firestorm's column --------------------------------------------------------------

    /** A molten stone has left the hand (Channel.throwEntry tells the bus; Game.js passes it here). */
    meteor(entry) {
        if (!entry?.data.molten) return;
        this.meteors.push({ entry, p: new THREE.Vector3().copy(entry.body.position), t: 0 });
        this._tell('meteor', entry.body.position, { phase: 'thrown' });
    }
    _meteors(dt) {
        for (const m of this.meteors.slice()) {
            m.t += dt;
            if (m.t > 4 || !m.entry.body.world || !m.entry.data.molten) { this.meteors.splice(this.meteors.indexOf(m), 1); continue; }
            m.p.copy(m.entry.body.position);
            this.fx?.trail?.(m.p, dt); this.fx?.trail?.(m.p, dt);
            Lights.hold(m, m.p, 0xff7a2a, 40, 12);
        }
    }
    _crash(m) {
        this.meteors.splice(this.meteors.indexOf(m), 1);
        for (const c of this.creatures?.all || []) {
            const d = Math.hypot(c.pos.x - m.p.x, c.pos.z - m.p.z);
            if (d < COMBO.meteor.radius) { c.react('fire', COMBO.meteor.hit * (1 - 0.6 * d / COMBO.meteor.radius), 'player'); c.daze?.(0.7); }
        }
        this._tell('meteor', m.p, { phase: 'crash' });
    }
    _twister(e) { this.twisters.push({ x: e.x, z: e.z, dx: e.dx, dz: e.dz, t: 0, reach: e.reach }); }
    _twisters(dt) {
        for (const w of this.twisters.slice()) {
            w.t += dt;
            if (w.t > 0.95) { this.twisters.splice(this.twisters.indexOf(w), 1); continue; }
            const s = 1 + (w.reach - 1) * (w.t / 0.95), x = w.x + w.dx * s, z = w.z + w.dz * s, y = Ground.height(x, z);
            Lights.hold(w, { x, y: y + 1.5, z }, 0xff7028, 45, 14);
            for (let i = 0; i < 150 * dt; i++) {
                const h = Math.random() * 3.6, a = w.t * 16 + h * 2.2 + (i % 3) * 2.09, r = 0.35 + h * 0.38;
                this.fx?.flame?.spawn({ x: x + Math.cos(a) * r, y: y + h, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 7 + w.dx * 5, vy: 2.5, vz: Math.cos(a) * 7 + w.dz * 5, max: 0.4, s0: 0.65, s1: 0.2 });
            }
        }
    }

    // ---- per frame -------------------------------------------------------------------------------------------

    update(dt, held = null) {
        this.steamT = Math.max(0, this.steamT - dt);
        this._waves(dt); this._cyclone(dt); this._spears(dt, held); this._clouds(dt); this._meteors(dt); this._twisters(dt);
        for (const s of this.steps.slice()) {
            s.t += dt;
            const left = COMBO.obsidian.last - s.t;
            if (left < 2) s.mesh.position.y = s.y + 0.02 - (2 - left) * 0.22;
            if (left <= 0) this._sinkStep(s);
        }
        for (const w of this.bricks.slice()) {
            w.t += dt;
            w.mesh.position.y = w.y - COMBO.brick.height * Math.max(0, 1 - w.t * 4);
            if (w.t > COMBO.brick.last) this._crumble(w);
        }
        // A stream held on a lava flow; a jet held on mud.
        const st = this.water.stream;
        if (st && this.waters?.lavaAt(st.cur.x, st.cur.z) && st.cur.y < this.waters.lavaAt(st.cur.x, st.cur.z).level + 1) {
            this.wetLava += dt;
            if (this.wetLava > COMBO.obsidian.after) { this.wetLava = 0; this._obsidian(st.cur.x, st.cur.z); }
        } else this.wetLava = 0;
        if (st) for (const p of this.lava?.pools || []) if (Math.hypot(st.cur.x - p.p.x, st.cur.z - p.p.z) < p.r + 0.5) this.steam(p.p);
        if (this.jet?.on) { const e = this.jet.end(); if (e) this._bakeAt(e.x, e.z, dt); }
    }

    get materials() { return [this.waveMat, this.funnelMat, this.glass]; }
    dispose() {
        this.off.forEach(f => f());
        for (const m of [...this.waves, ...this.steps, ...this.bricks, ...this.spears, this.cyclone].filter(Boolean)) this.scene.remove(m.mesh);
        for (const m of [...this.materials, this.waveGeo, this.funnelGeo, this.spearGeo]) m.dispose();
    }
}

const _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);

// The wave: a curl across x (-1..1), up y, its lip thrown forward along +z.
export function waveGeometry() {
    const U = 22, V = 12, pos = [], uv = [], idx = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
        const u = i / U * 2 - 1, v = j / V, edge = 1 - u * u * 0.55, a = v * 2.5;
        pos.push(u, edge * (v < 0.7 ? v / 0.7 : 1 - (v - 0.7) * 0.55) * 1, -1.1 * (1 - v) * (1 - v) + Math.sin(a) * 0.15 + (v > 0.55 ? (v - 0.55) * 1.5 * edge : 0) - Math.abs(u) * 0.5);
        uv.push(i / U, v);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}
// The funnel: narrow at the foot, wide and ragged at the top; unit tall, unit wide.
export function funnelGeometry() {
    const g = new THREE.CylinderGeometry(1, 0.16, 1, 26, 10, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) + 0.5, k = 0.16 + 0.84 * h ** 1.7, l = Math.hypot(p.getX(i), p.getZ(i)) || 1; p.setXYZ(i, p.getX(i) / l * k, h, p.getZ(i) / l * k); }
    g.computeVertexNormals();
    return g;
}
// The spear, along +z: a long six-sided crystal with splinters at its base.
function _spearGeo() {
    const parts = [new THREE.ConeGeometry(0.09, 1.1, 6).translate(0, 0.75, 0), new THREE.CylinderGeometry(0.09, 0.03, 0.55, 6).translate(0, -0.07, 0)];
    for (let i = 0; i < 4; i++) parts.push(new THREE.ConeGeometry(0.045, 0.42, 5).translate(0, 0.21, 0).rotateZ(0.5).rotateY(i * 1.571).translate(0, -0.1, 0));
    const pos = [], nor = [];
    for (const q of parts) { const g = q.toNonIndexed(); g.computeVertexNormals(); g.rotateX(Math.PI / 2); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); g.dispose(); q.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
}

