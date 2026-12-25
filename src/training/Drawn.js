// ============================================================
// DRAWN — a wall, a line of fire, of wind or of ice goes on where the thumb draws it (D-045)
// ============================================================
//
// A wall stands up in front of you, as it always did. Keep the thumb down and
// draw: it goes on from its end, along the line you draw, up is away from you.
// Round them, across their way, or back round yourself. Every step of it is a
// short piece of wall like any other (Moves.walls), so it stops, burns, turns
// and breaks as they do; only thinner. Ice is no wall: teeth out of the
// ground that catch whoever stands there, and slick ground after.
//
// A pen: { by, mv, el, path, i, p, root, left }. `path` is the thumb's own
// line, in metres from where it began: { x: right, y: away }.
// Numbers: data/training.js DRAW.
// ============================================================
import { THREE } from '../engine/lib.js';
import { DRAW } from '../data/training.js';
import { Ground } from '../world/Ground.js';
import { breathe } from './Tempo.js';
import * as Steer from './Steer.js';

const rnd = k => (Math.random() - 0.5) * 2 * k;
/** Does this move go on where the thumb draws? */
export const draws = mv => mv.kind === 'wall' || (mv.kind === 'burst' && mv.el === 'water' && !!mv.freeze);

export class Drawn {
    constructor(moves) { this.m = moves; this.pens = []; }

    /** `mv` has just been made by `by`, and the thumb (mv.bend.path) may go on. `root`: the wall it goes on from, or null. */
    begin(by, mv, target, root = null) {
        if (by.net || !mv.bend?.path) return;
        const f = Steer.ahead(by, target, new THREE.Vector3()), r = new THREE.Vector3(-f.z, 0, f.x), b = by.body.position;
        this.pens = this.pens.filter(q => q.by !== by);
        this.pens.push({ by, mv, to: target, el: mv.freeze ? 'ice' : mv.el, path: mv.bend.path, B: mv.bend, f, r, root, i: 0, o: null, from: root ? { x: root.x, z: root.z } : { x: b.x + f.x * 1.3, z: b.z + f.z * 1.3 }, p: null, left: DRAW.long, t: 0, hit: new Set() });
    }
    drawing(by) { return this.pens.some(q => q.by === by && q.p); }
    update(dt) {
        for (const q of this.pens.slice()) {
            q.t += dt;
            const P = q.path, done = !q.B.on && q.i >= P.length, wall = q.root;
            if (!q.by.alive || q.by.held || done || q.left <= 0 || q.t > DRAW.most || (wall && !this.m.walls.includes(wall))) { this.pens.splice(this.pens.indexOf(q), 1); continue; }
            if (!P.length) continue;
            // From the end of the wall that is on the side the thumb sets out to.
            if (!q.p) {
                const a = P[0], s = Math.abs(a.x) > 0.3 * Math.abs(a.y) ? Math.sign(a.x) : q.mv.way || 1, w = wall ? wall.mv.wide / 2 : 0;
                q.o = { x: q.from.x + q.r.x * s * w, z: q.from.z + q.r.z * s * w }; q.p = { ...q.o }; q.run = 0;
                this.m.tell(q.mv, 'steer', 'drawn by the thumb'); this.m.arena.onDraw?.(q.by, q);
            }
            q.run += DRAW.speed * dt;
            while (q.run >= DRAW.step && q.i < P.length && q.left > 0) {
                const a = P[q.i], x = q.o.x + q.r.x * a.x + q.f.x * a.y, z = q.o.z + q.r.z * a.x + q.f.z * a.y, dx = x - q.p.x, dz = z - q.p.z, d = Math.hypot(dx, dz);
                if (d < DRAW.step) { q.i++; continue; }
                const n = { x: q.p.x + dx / d * DRAW.step, z: q.p.z + dz / d * DRAW.step };
                if (Math.hypot(n.x, n.z) > DRAW.within || q.by.breath <= 0.02) { q.left = 0; break; }
                this.piece(q.by, q.mv, q.p, n, q.root, q.hit);
                this.m.arena.onPiece?.(q.by, q.mv, q.p, n);
                q.p = n; q.run -= DRAW.step; q.left -= DRAW.step; breathe(q.by, DRAW.breath * DRAW.step);
            }
            q.run = Math.min(q.run, DRAW.step);
        }
        for (const w of this.m.walls) if (w.soft) this._solid(w);
    }
    /** One step of it, from `a` to `b`: `mv` is the move it goes on from. `hit`: whom this line has struck already. */
    piece(by, mv, a, b, root = null, hit = (by.drew ||= new Set())) {
        const m = this.m, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = Ground.height(x, z), L = Math.hypot(b.x - a.x, b.z - a.z) || 1, at = { x, y, z }, d = new THREE.Vector3(-(b.z - a.z) / L, 0, (b.x - a.x) / L), c = by.body.position;
        if ((x - c.x) * d.x + (z - c.z) * d.z < 0) d.negate();
        if (mv.freeze) { this._ice(by, mv, at, hit, d); return null; }
        const full = (root?.whole ?? root?.full ?? 40) * DRAW.tough, w = { by, to: root?.to, mv: { ...mv, wide: L + 0.24, bend: null, dps: mv.dps, chain: null }, line: root || true, x, y, z, d, t: 0, tick: Math.random() * 0.3, H: (root?.tall || root?.H || 2.3) * (0.86 + 0.1 * Math.sin(x * 3 + z)), mesh: null, entry: null, hp: full, full, seed: Math.random() * 9 };
        if (mv.el === 'air') { w.mesh = m.look.airWall(); w.mesh.scale.set(w.mv.wide, w.H, 1); w.mesh.rotation.y = Math.atan2(d.x, d.z); }
        if (mv.el === 'earth') {
            w.soft = true; m.g.elementFx.plates.burst(x, z, 0.5); m.story._dust(at, 3, 1.4); if (Math.random() < 0.5) m.sound('rise', 0.4, at);
            // Up from under somebody: it throws them aside.
            for (const f of m.foes(by)) if (!hit.has(f) && Math.hypot(f.body.position.x - x, f.body.position.z - z) < L / 2 + f.radius && f.height < 1.5) { hit.add(f); const s = Math.sign((f.body.position.x - x) * d.x + (f.body.position.z - z) * d.z) || 1; m.hit(by, f, DRAW.stone, 'earth', { name: mv.name, up: 5, push: 7, dir: d.clone().multiplyScalar(s) }); }
        }
        if (mv.el === 'fire') { m.story.stain(at, 'scorch', 0.8); m.M.lick({ x, y: y + 0.2, z }, new THREE.Vector3(0, 5, 0), 0.6, 0.35, 1.2); }
        m.walls.push(w);
        return w;
    }
    // Teeth of ice, a step of them: they catch whoever is there, once a line; the ground is slick after.
    _ice(by, mv, at, hit, d) {
        const m = this.m, k = mv.power || 1;
        m.look.spike('ice', at.x, at.z, 1.7 + rnd(0.35), { dx: rnd(0.25), dz: rnd(0.25), hold: DRAW.ice.stands });
        for (const s of [-1, 1]) m.look.spike('ice', at.x + d.x * s * 0.45 + rnd(0.2), at.z + d.z * s * 0.45 + rnd(0.2), 0.9 + rnd(0.3), { dx: d.x * s * 0.5, dz: d.z * s * 0.5, hold: DRAW.ice.stands });
        m.M.pool(at.x, at.z, DRAW.ice.r, { kind: 'ice', secs: DRAW.ice.secs });
        for (let i = 0; i < 3; i++) m.puff('ice', at, new THREE.Vector3(rnd(1.5), 2, rnd(1.5)), 0.8);
        if (Math.random() < 0.5) m.sound('freeze', 0.5, at);
        for (const f of m.foes(by)) { const p = f.body.position; if (!hit.has(f) && Math.hypot(p.x - at.x, p.z - at.z) < DRAW.ice.r + f.radius && f.height < 1.3) { hit.add(f); m.hit(by, f, DRAW.ice.dmg * k, 'water', { name: mv.name, freeze: DRAW.ice.freeze, dir: d.clone() }); } }
    }
    // Stone is solid as soon as nobody stands in it.
    _solid(w) {
        const r = w.mv.wide / 2;
        if (w.t < 0.08 || this.m.arena.fighters.some(f => { const p = f.body.position, dx = p.x - w.x, dz = p.z - w.z; return f.alive && Math.abs(dx * w.d.x + dz * w.d.z) < 0.35 + f.radius && Math.abs(dx * w.d.z - dz * w.d.x) < r + f.radius && p.y - w.y < w.H + 0.5; })) return;
        w.soft = false; w.entry = this.m._block(w);
    }
    clear() { this.pens.length = 0; }
}
