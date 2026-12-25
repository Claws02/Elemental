// ============================================================
// TOPPLE — a standing stone, brought down where you point (D-045)
// ============================================================
//
// The stones round the ring (Stage.js) are seven metres tall and only stand
// there. Rest the thumb on one and it trembles; drag, and a line on the ground
// shows where it will lie; let go and it goes over. Whoever is under it is
// struck to the ground. It breaks as it lands: two blocks lie where they fell
// and two roll on across the ring, slower and slower, and lie where they stop. All of them are
// solid, and stay for the round. A new round finds every stone standing.
//
// It takes earth: without it among your elements, a finger there is a stroke like any other.
// Everyone does it the same way: { by, i, d }, who, which stone, which way.
// Numbers: data/training.js TOPPLE.
// ============================================================
import { CANNON, THREE } from '../engine/lib.js';
import * as Physics from '../engine/Physics.js';
import { Ground } from '../world/Ground.js';
import { TOPPLE } from '../data/training.js';
import { breathe } from './Tempo.js';
import { PUFF } from './Bursts.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const rnd = k => (Math.random() - 0.5) * 2 * k;

export class Topple {
    constructor(arena) { this.arena = arena; this.g = arena.g; this.holds = []; this.falls = []; this.blocks = []; this.used = 0; }
    get stage() { return this.arena.stage; }
    get posts() { return this.stage.posts; }
    get moves() { return this.arena.moves; }

    /** Stone answers to whoever has earth among their elements. */
    has(by) { return Object.values(by.home || this.arena.home).includes('earth'); }
    can(by) { return this.has(by) && by.alive && !by.held && !by.casting && !by.winded && !by.ride && !by.leads && by.breath > TOPPLE.breath * 0.8 && this.used < TOPPLE.most && !this.holds.some(h => h.by === by); }
    /** The standing stone at (x, y) on the glass, or -1. */
    at(x, y) {
        const cam = this.g.cam.cam; let best = -1, bd = Infinity;
        for (const [i, p] of this.posts.entries()) {
            if (p.down) continue;
            const s = this._screen(p, cam, 0), t = this._screen(p, cam, p.h);
            if (!s || !t) continue;
            const w = Math.max(TOPPLE.pad, Math.abs(t.y - s.y) / p.h * 1.25), u = Math.max(0, Math.min(1, (s.y - y) / ((s.y - t.y) || 1))), dx = Math.abs(x - (s.x + (t.x - s.x) * u));
            if (dx < w && y < s.y + 6 && y > t.y - 10) { const d = cam.position.distanceTo(_a.set(p.x, p.y, p.z)); if (d < bd) { bd = d; best = i; } }
        }
        return best;
    }
    _screen(p, cam, up) { _b.set(p.x, p.y + up, p.z).project(cam); return _b.z > 1 ? null : { x: (_b.x + 1) / 2 * innerWidth, y: (1 - _b.y) / 2 * innerHeight }; }
    /** Which way the stone goes if nobody says: at `f`, or into the ring. */
    toward(i, f = null) { const p = this.posts[i], q = f?.body.position || { x: 0, z: 0 }; return new THREE.Vector3(q.x - p.x, 0, q.z - p.z).normalize(); }

    /** `by` has a hand on stone `i`: it trembles. → the hold: turn `d` to aim it */
    grip(by, i, d = this.toward(i)) {
        const h = { by, i, d, t: 0, mark: 0 };
        this.holds.push(h); by.act(true);
        this.moves.sound('crack', 0.6, this.posts[i]);
        return h;
    }
    drop(h) { const i = this.holds.indexOf(h); if (i >= 0) { this.holds.splice(i, 1); this._stand(h.i); } }
    /** Over it goes. */
    let(h) { this.drop(h); return this.fell(h.by, h.i, h.d); }
    fell(by, i, d) {
        const p = this.posts[i]; if (!p || p.down) return null;
        for (const h of this.holds.filter(h => h.i === i)) this.drop(h);
        p.down = true; this.used++;
        if (!by.net) breathe(by, TOPPLE.breath);
        by.act(true);
        const f = { by, i, d: d.clone(), a: 0.02, w: 0, t: 0, axis: new THREE.Vector3().crossVectors(UP, d).normalize() };
        this.falls.push(f);
        if (p.entry) { Physics.remove(p.entry); p.off = true; }
        this.moves.sound('crack', 1, p); this.g.juice.shake(0.4, p); this.moves.M.shatter({ x: p.x, y: p.y + 0.5, z: p.z }, 8, 0.4, 4);
        this.arena.onTopple?.(by, i, d);
        return f;
    }
    /** Where `by`'s stone is, for the camera: { x, z, k } how much it draws the eye, or null. */
    view(by) {
        const h = this.holds.find(h => h.by === by), f = this.falls.find(f => f.by === by), p = this.posts[h?.i ?? f?.i];
        if (p) { const d = (f || h).d, s = f ? p.h * Math.sin(f.a) : 0; return { x: p.x + d.x * s, z: p.z + d.z * s, k: h ? Math.min(1, h.t * 2) : 1 }; }
        const w = this.moves.waves.find(w => w.mv.block && w.by === by); return w ? { x: w.x, z: w.z, k: 0.8 } : null;
    }
    update(dt) {
        const M = this.moves.M;
        for (const h of this.holds.slice()) {
            const p = this.posts[h.i]; h.t += dt;
            if (!h.by.alive || h.by.held || p.down) { this.drop(h); continue; }
            const k = Math.min(1, h.t / 0.5) * 0.012, T = h.t * 47;
            this._tip(h.i, _s.crossVectors(UP, h.d).normalize(), k * (1 + Math.sin(T)) + 0.01, k * Math.sin(T * 0.77));
            if (Math.random() < dt * 30) { this.moves.story._dust({ x: p.x + rnd(1), z: p.z + rnd(1) }, 2, 1.4); M.chunk({ x: p.x + rnd(0.8), y: p.y + Math.random() * p.h, z: p.z + rnd(0.8) }, _a.set(rnd(1), 0, rnd(1)), 0.07 + Math.random() * 0.08); }
            // Where it will lie.
            if ((h.mark -= dt) <= 0) { h.mark = 0.22; this._mark(p, h.d, p.h, 0.3); }
            h.by.face(_a.set(p.x - h.by.body.position.x, 0, p.z - h.by.body.position.z).normalize());
        }
        for (const f of this.falls.slice()) {
            const p = this.posts[f.i]; f.t += dt;
            f.w += TOPPLE.fall * Math.sin(f.a + 0.09) * dt; f.a += f.w * dt;
            if ((f.mark = (f.mark || 0) - dt) <= 0) { f.mark = 0.2; this._mark(p, f.d, p.h, 0.25); }
            if (Math.random() < dt * 40) this.moves.story._dust({ x: p.x + rnd(1.2), z: p.z + rnd(1.2) }, 3, 2);
            if (f.a >= TOPPLE.flat) { this.falls.splice(this.falls.indexOf(f), 1); this._land(f, p); } else this._tip(f.i, f.axis, f.a);
        }
        for (const b of this.blocks) if (b.soft) this._solid(b);
    }
    _mark(p, d, h, secs) { for (let i = 1; i <= 4; i++) { const s = h * i / 4, x = p.x + d.x * s, z = p.z + d.z * s; this.g.juice.ring({ x, y: Ground.height(x, z), z }, 0xffb04a, 0.5 + i * 0.22, secs); } }
    // The stone tipped `a` about its foot on that side (and `b` the other way).
    _tip(i, axis, a, b = 0) {
        const p = this.posts[i], e = 0.62;
        _a.set(p.x + axis.z * -e, p.y + 0.35, p.z + axis.x * e);                         // the edge it goes over: axis = up × d, so d = axis × up
        _q.setFromAxisAngle(axis, a);
        _m.makeTranslation(_a.x, _a.y, _a.z).multiply(_n.makeRotationFromQuaternion(_q)).multiply(_n.makeTranslation(-_a.x, -_a.y, -_a.z)).multiply(p.m);
        if (b) { _q.setFromAxisAngle(UP, b); _m.multiply(_n.makeRotationFromQuaternion(_q)); }
        this._set(p.n, _m);
    }
    _stand(i) { const p = this.posts[i]; if (!p.down) this._set(p.n, p.m); }
    _set(n, m) { const I = this.stage.meshes[0]; I.setMatrixAt(n, m); I.instanceMatrix.needsUpdate = true; }
    // Down: whoever is under it, and then the pieces.
    _land(f, p) {
        const { by, d } = f, m = this.moves, T = TOPPLE, h = p.h, side = { x: -d.z, z: d.x };
        this._set(p.n, GONE);
        if (p.lintel && !p.lintel.down) this._lintel(p.lintel);
        for (const q of m.foes(by)) {
            const b = q.body.position, x = b.x - p.x, z = b.z - p.z, s = x * d.x + z * d.z, c = x * side.x + z * side.z;
            if (s > -0.5 && s < h + 0.8 && Math.abs(c) < T.wide + q.radius && b.y - p.y < 3.5) m.hit(by, q, T.dmg, 'earth', { name: 'Falling Stone', push: 8, up: 6, fells: 1, dir: _a.set(side.x * (Math.sign(c) || 1), 0, side.z * (Math.sign(c) || 1)).clone() });
        }
        const at = s => ({ x: p.x + d.x * s, y: Ground.height(p.x + d.x * s, p.z + d.z * s), z: p.z + d.z * s });
        for (let i = 1; i <= 4; i++) { const q = at(h * (i - 0.5) / 4); m.M.shatter({ ...q, y: q.y + 0.6 }, 9, 0.55, 7); m.story._dust(q, 16, 5); this.g.elementFx.plates.burst(q.x, q.z, 1); m.story.stain(q, 'crack', 1.8); }
        this.g.juice.shake(1, at(h * 0.6)); m.sound('slam', 1, at(h * 0.6)); m.sound('boom', 0.7, at(h));
        for (let i = 0; i < 4; i++) m.M.puffs.burst(PUFF.dust, { ...at(h * (0.2 + i * 0.26)) }, 5, 1.7, 5.5, 1.3, { flat: 0.8, rise: 0.5 });
        this.stage.pulse(at(h), 0xffb04a, 1.2); m.M.gust(at(h * 0.6), 7, 9, null, this.arena.fighters); this.g.juice.ring({ ...at(h * 0.7) }, 0xffd9a0, 7, 0.6); this.g.juice.stop?.('heavy', at(h * 0.6));
        const n = p.blocks, yaw = Math.atan2(d.x, d.z);
        for (let j = 0; j < 2; j++) this._rest(n + j, at(h * (0.16 + j * 0.27)), yaw + rnd(0.3), h * 0.24);
        // The top of it goes on.
        for (const [j, turn, len] of [[2, T.fan, T.rolls[0]], [3, -T.fan, T.rolls[1]]]) {
            const q = at(h * (0.72 + (j - 2) * 0.2)), D = d.clone().applyAxisAngle(UP, turn * (f.i % 2 ? 1 : -1));
            m._wave(by, { name: 'Falling Stone', el: 'earth', kind: 'wave', up: 3, speed: T.speed, eases: T.eases, len, wide: 1.1, dmg: T.roll, push: 9, power: 1, block: true, tale: null }, m.foes(by)[0] || by, D);
            const w = m.waves[m.waves.length - 1]; w.x = q.x; w.z = q.z; w.s = 1.6;
            w.rests = e => this._rest(n + j, { x: e.x, y: Ground.height(e.x, e.z), z: e.z }, Math.atan2(e.d.x, e.d.z) + rnd(0.5), 1.7);
        }
    }
    _lintel(l) { l.down = true; this._set(l.n, GONE); for (let i = -1; i <= 1; i++) this.moves.M.shatter({ x: l.x - l.t.x * i * 1.6, y: l.y, z: l.z - l.t.z * i * 1.6 }, 7, 0.45, 3); this.moves.sound('crack', 1, l); }
    // A block of it lies there from now on, and is solid when nobody stands in it.
    _rest(n, at, yaw, long) {
        const b = { n, x: at.x, y: at.y, z: at.z, yaw, long, soft: true, entry: null };
        _q.setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(_s.set(1, 0, 0), Math.PI / 2)).multiply(new THREE.Quaternion().setFromAxisAngle(_s.set(0, 1, 0), rnd(0.12)));
        this._set(n, _m.compose(_a.set(at.x - Math.sin(yaw) * long / 2, at.y + 0.48, at.z - Math.cos(yaw) * long / 2), _q, _s.set(1.5, long, 1.25)));
        this.blocks.push(b); this.moves.story._dust(at, 6, 2);
    }
    _solid(b) {
        if (this.arena.fighters.some(f => { const p = f.body.position; return f.alive && Math.hypot(p.x - b.x, p.z - b.z) < b.long / 2 + 0.5 + f.radius && p.y - b.y < 2.4; })) return;
        b.soft = false;
        const body = new CANNON.Body({ mass: 0, material: Physics.material('stone'), position: new CANNON.Vec3(b.x, b.y + 0.5, b.z) });
        body.addShape(new CANNON.Box(new CANNON.Vec3(0.72, 0.58, b.long / 2))); body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), b.yaw);
        b.entry = Physics.add({ body, tier: Physics.TIER.STATIC, id: `Block_${b.n}_${++this.count || (this.count = 1)}` });
    }
    /** A new round: every stone stands, and nothing lies about. */
    stand() {
        this.holds.length = this.falls.length = 0; this.used = 0;
        for (const b of this.blocks) { if (b.entry) Physics.remove(b.entry); this._set(b.n, GONE); }
        this.blocks.length = 0;
        for (const p of this.posts) { if (p.lintel?.down) { p.lintel.down = false; this._set(p.lintel.n, p.lintel.m); } if (!p.down) { this._set(p.n, p.m); continue; } p.down = false; this._set(p.n, p.m); if (p.off) { p.off = false; p.entry = Physics.add({ body: p.entry.body, tier: Physics.TIER.STATIC, id: p.entry.id }); this.stage.entries.push(p.entry); } }
    }
    dispose() { for (const b of this.blocks) if (b.entry) Physics.remove(b.entry); this.blocks.length = 0; }
}
