// ============================================================
// HAND — what a controller makes of a fighter (D-064)
// ============================================================
//
// One for each of the two in Couch.js. Their fighter is a Wielder like any other in the ring (Fighters.js), with this for a mind:
// it reads a hand (input/Pads.js) and asks the same things of Moves.js that a thumb on a phone does.
//
//   left stick      runs; which way, as the button goes down, is the stance, and that changes the move
//   a face button   a stroke: B tap, Y up, X side, A circle; RB is the strike down
//   …kept down      the element is kept up, or for Y, ridden: the right stick climbs, LB is a burst
//   LT held         the stroke's special instead; or, with one of theirs close by in the air, it is taken: the right stick leads it, let go and it flies back
//   right stick     leads whatever they sent last, and draws a wall on
//   RT              the great move, once it is full: led by either stick, and let go
//   LB              jump
// ============================================================
import { THREE } from '../engine/lib.js';
import { JUMP, MOVE } from '../data/feel.js';
import { PAD } from '../data/couch.js';
import { SPECIAL, SUB_OF } from '../data/subtypes.js';
import { CAST, HOLDS, MOTIONS, TAKE, TEMPO } from '../data/training.js';
import { draws } from './Drawn.js';
import { elementFor, readStance } from './Motions.js';
import { moveAt } from './Sets.js';
import { breathe } from './Tempo.js';

const UP = Math.sqrt(2 * MOVE.gravity * JUMP.height), _a = new THREE.Vector3(), _w = new THREE.Vector3();
const long = q => Math.hypot(q.x, q.y);

export class Hand {
    /** `view`: { rig } of their half, for which way is up. */
    constructor(couch, seat) { Object.assign(this, { couch, seat, a: couch.a }); this.reset(null); }
    get hand() { return this.seat.hand; }
    get foe() { return this.a.fighters.find(q => q.human && q !== this.f) || null; }
    reset(f) { Object.assign(this, { f, want: null, bend: null, held: null, keep: null, rode: null, grab: null, great: null, jumpT: 0, airT: 0, side: 1, since: {}, tally: { casts: 0, landed: 0, harm: 0, best: 0, bestOf: '', used: new Map() } }); }
    get stance() { const s = this.hand?.stick || { x: 0, y: 0 }; return readStance(s, this.f.height > 0.25 ? this.f.height : 0); }
    el(m) { return elementFor(this.f.home, m, this.f.used); }
    /** What each stroke is now: [{ motion, el, name }], for the list in their half. */
    list() {
        const f = this.f, sub = this.special, st = this.stance;
        return MOTIONS.map(motion => { const el = this.el(motion), mv = moveAt(f.moves, el, motion, sub ? SUB_OF[el] : st); return { motion, el: mv.sub || el, name: mv.name }; });
    }
    get special() { return !!this.hand?.down.has(PAD.special) && !this.grab; }

    // ---- where they go: called as creatures are moved ----------------------------------------------------------------

    mind(c, dt) {
        const f = this.f, b = c.body, foe = this.foe, h = this.hand, off = this.couch.waiting || !h || !f.alive; c.foe = foe;
        const face = () => { if (foe) c._face(Math.atan2(foe.body.position.x - c.pos.x, foe.body.position.z - c.pos.z), MOVE.turn * dt); };
        this.airT = f.height < 0.12 ? 0 : this.airT + dt;
        if (off || f.leads) { b.velocity.x *= Math.exp(-9 * dt); b.velocity.z *= Math.exp(-9 * dt); if (!this.couch.posing) face(); return; }
        if (f.held || f.rootT > 0 || f.ride) return;
        if (f.rush || f.shove) { face(); return; }
        const y = this.couch.half(this.seat).rig.moveYaw, s = h.stick, sin = Math.sin(y), cos = Math.cos(y), ix = -s.x * cos + s.y * sin, iz = s.x * sin + s.y * cos, l = Math.min(1, long(s));
        const top = (l > 0.85 ? MOVE.run : MOVE.walk + (MOVE.run - MOVE.walk) * Math.max(0, (l - 0.3) / 0.55)) * (c.mired > 0 ? 0.55 : 1) * (f.boost?.pace || 1);
        const n = Math.hypot(ix, iz) || 1, tx = l > 0.05 ? ix / n * top * l : 0, tz = l > 0.05 ? iz / n * top * l : 0;
        const k = Math.min(1, (l > 0.05 ? MOVE.accel : MOVE.decel) * dt / Math.max(0.001, Math.hypot(tx - b.velocity.x, tz - b.velocity.z)));
        b.velocity.x += (tx - b.velocity.x) * k; b.velocity.z += (tz - b.velocity.z) * k;
        if (this.jumpT > 0) { this.jumpT -= dt; if (this.airT < JUMP.coyote && b.velocity.y < 2) { b.velocity.y = UP * (f.boost?.hop || 1); this.jumpT = 0; this.airT = 1; c.model.anim?.jump?.(); } }
        face();
    }

    // ---- what they do: once a frame ------------------------------------------------------------------------------------

    tick(dt) {
        const f = this.f, h = this.hand, M = this.a.moves; if (!f || !h) return;
        if (!f.alive || this.couch.waiting) { this.drop(); this.want = null; return; }
        this._lead(h, dt);
        for (const b of h.pressed) {
            if (b === PAD.jump) { if (f.ride) M.rides.boost(f); else this.jumpT = 0.12; } else if (b === PAD.special) this._take(); else if (b === PAD.great) this._great(h);
            else if (PAD.motions[b]) { this.since[PAD.motions[b]] = 0; this._ask(PAD.motions[b], { sub: this.special }); }
        }
        // A phone's strokes come made (pad/Strokes.js), and what is kept up is said.
        for (const s of h.strokes?.splice(0) || []) this._ask(s.m, s);
        if (h.kind === 'phone' && !h.hold) { if (this.held) this._letHold(); if (this.rode) { this.rode = null; if (f.ride) M.rides.off(f, 'let'); } }
        for (const b of h.released) {
            const m = PAD.motions[b]; if (m) { delete this.since[m]; if (this.held?.m === m) this._letHold(); if (this.rode === m) { this.rode = null; if (f.ride) M.rides.off(f, 'let'); } }
            if (b === PAD.special && this.grab) { const G = M.take.of(f); this.grab = null; if (G) M.take.let(G); }
            if (b === PAD.great && this.great) { const G = M.great.of(f); this.great = null; if (G) M.great.let(G); }
        }
        // Asked for, and made at the first moment it can be.
        if (this.want && (this.want.t -= dt) <= 0) this.want = null; else if (this.want && f.ready && !this.grab) { const w = this.want; this.want = null; this._cast(w); }
        for (const m of Object.keys(this.since)) this.since[m] += dt;
        // Kept down: kept up.
        const keep = !this.want && !this.held && !this.rode && !this.grab && !f.ride && f.ready && !f.winded && (h.hold || Object.keys(this.since).find(m => this.since[m] > PAD.hold && m !== 'down' && h.down.has(+Object.keys(PAD.motions).find(b => PAD.motions[b] === m))));
        if (keep) { if (keep === 'up') { const foe = this.foe, el = this._ridden(); if (foe && M.rides.start(f, el, foe)) { this.rode = 'up'; this.couch.said(f, null, el, 'ride'); } } else this._hold(keep); }
        if (this.held) { const o = this.held.o; breathe(f, (TEMPO.hold.cost + TEMPO.back) * dt); if (!o.target.alive || f.held) this._letHold(); else { M.holding(o, dt); if (f.breath <= 0) { this._letHold(); this.since = {}; this.couch.said(f, 'Out of breath'); } } }
        if (f.ride) this._steer(h);
        if (this.grab) this._leads(h);
    }
    // The right stick: what they sent last goes where it leads.
    _lead(h, dt) {
        const B = this.bend, q = h.lead, on = long(q) > 0.15;
        if (this.great) { const s = on ? q : h.stick; this.great.x += (s.x - this.great.x) * Math.min(1, dt * 9); this.great.y += (s.y - this.great.y) * Math.min(1, dt * 9); }
        if (!B) return; B.on = on; B.x = q.x; B.y = q.y;
        if (!on || !B.path) return;
        const p = B.path.at(-1) || { x: 0, y: 0 }; B.path.push({ x: p.x + q.x * PAD.lead * dt, y: p.y + q.y * PAD.lead * dt }); if (B.path.length > 600) B.path.shift();
    }
    _ask(m, { sub = false, way = 0, swing = null }) { const f = this.f, M = this.a.moves; if (f.held) { M.states.struggle(f); M.states.escape(f, this.el(m)); } else if (!f.ride && !f.leads) this.want = { m, stance: this.stance, sub, way, swing, t: CAST.buffer * 0.6 }; }
    _new() { if (this.bend) { this.bend.on = false; this.bend.x = this.bend.y = 0; } return this.bend = { x: 0, y: 0, on: false, path: [] }; }
    _cast({ m, stance, sub, way: said = 0, swing = null }) {
        const f = this.f, foe = this.foe, el = this.el(m); if (!foe) return;
        if (sub && (f.winded || f.breath < SPECIAL.least)) { this.couch.said(f, 'Catch your breath first'); return; }
        if (sub) stance = SUB_OF[el];
        const mv = moveAt(f.moves, el, m, stance), x = this.hand.stick.x || this.hand.lead.x;
        const way = said || (Math.abs(x) > 0.3 ? Math.sign(x) : (this.side = -this.side)), B = this._new(); if (!draws(mv)) delete B.path;
        // A dash goes where they are running.
        let dir = null; if (mv.kind === 'rush' && !mv.skates && long(this.hand.stick) > 0.5 && stance !== 'toward') { const v = f.body.velocity; if (Math.hypot(v.x, v.z) > 1) dir = _w.set(v.x, 0, v.z).normalize().clone(); }
        this.tally.casts++; this.tally.used.set(mv.name, (this.tally.used.get(mv.name) || 0) + 1);
        this.a.cast(f, el, m, stance, foe, { bend: B, way, dir, swing: this.a.set.swing === 'on' ? swing : null }); this.couch.said(f, mv.name, mv.sub || el);
    }
    _hold(m) { const f = this.f, el = this.el(m), foe = this.foe; if (!foe) return; const B = this._new(); delete B.path; this.held = { m, o: this.a.moves.hold(f, HOLDS[el], el, foe, B) }; this.held.o.tag = this.a.onCast(f, HOLDS[el]); this.couch.said(f, HOLDS[el].name, el); }
    _letHold() { if (!this.held) return; this.a.moves.letGo(this.held.o); this.held = null; this.f.restT = Math.max(this.f.restT, TEMPO.hold.rest); }
    _ridden() { return this.a.rideOf(this.f); }
    _steer(h) {
        const r = this.f.ride, y = this.couch.half(this.seat).rig.moveYaw, s = h.stick, l = Math.max(1, long(s)); r.target = this.foe;
        r.steer.x = (-s.x * Math.cos(y) + s.y * Math.sin(y)) / l; r.steer.z = (s.x * Math.sin(y) + s.y * Math.cos(y)) / l; r.lift = Math.abs(h.lead.y) > 0.2 ? h.lead.y : 0;
    }
    /** The nearest of theirs in the air, near enough to take. */
    near() {
        const T = this.a.moves.take, f = this.f; if (!T.can(f)) return null;
        let best = null, bd = TAKE.reach; for (const o of T.all(f)) { const d = o.p.distanceTo(f.body.position); if (d < bd) { bd = d; best = o; } } return best;
    }
    _take() { const o = this.near(); if (!o) return; const G = this.a.moves.take.start(this.f, o.q, o.wave); if (G) { this.want = null; this.grab = { x: 0, y: 0, d: Math.max(2.5, o.p.distanceTo(this.f.body.position)) }; this._leads(this.hand); } }
    // Held in front of them, between the two; the stick swings it round, and further off or nearer.
    _leads(h) {
        const G = this.a.moves.take.of(this.f), foe = this.foe, g = this.grab; if (!G) { this.grab = null; return; }
        const p = this.f.body.position, q = foe?.body.position || p, x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 1, fx = x / l, fz = z / l, s = long(h.lead) > 0.15 ? h.lead : { x: 0, y: 0 };
        g.x += (s.x - g.x) * 0.2; g.y += (s.y - g.y) * 0.2;
        const d = 2.6 + Math.max(0, g.y) * Math.max(0, l - 2.6), r = g.x * 3.2; G.goal.set(p.x + fx * d - fz * r, p.y + 0.9 + Math.min(1, Math.max(0, -g.y)) * 1.6, p.z + fz * d + fx * r);
    }
    _great() {
        const f = this.f, foe = this.foe, M = this.a.moves; if (this.great || !foe) return;
        if ((f.will || 0) < 1) { this.couch.said(f, 'Not full yet'); return; }
        this.drop(); const B = { x: 0, y: 0 }; if (M.great.start(f, this.greatEl, foe, B)) this.great = B;
    }
    get greatEl() { const f = this.f; return Object.values(f.home).includes(f.used) ? f.used : f.home.up; }
    /** Whatever is in their hands goes. */
    drop() { const f = this.f, M = this.a.moves; if (this.held) this._letHold(); if (this.grab) { const G = M.take.of(f); this.grab = null; if (G) M.take.let(G, 'lost'); } if (f?.ride && this.rode) M.rides.off(f, 'lost'); this.rode = null; if (this.bend) this.bend.on = false; }
}
