// ============================================================
// STEER — the thumb stays down, and what it sent goes where it leads (D-036)
// ============================================================
//
// A move is cast with a `bend`: { x, y, on }, across and up, -1..1, against
// where the thumb was when the stroke ended. Whoever casts owns it: your thumb
// (Training.js), a bot's mind (Fighters.js), the other phone (Versus.js). The
// move only reads it. Across and up are the caster's own, looking at the target.
//
//   thrown      bends across, lifts, slows, stops, comes back; let go, it turns in at them
//   along the ground   turns · slows and comes back
//   on the ground, or falling   drifts
//   a whip      is kept going, and swung · a breath is turned once
//   themselves  a rush turns and climbs; in the air, they drift
//
// Numbers: data/training.js STEER.
// ============================================================
import { THREE } from '../engine/lib.js';
import { STEER } from '../data/training.js';
import { heft } from './Tempo.js';

const _f = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Is it leading now? */
export const led = B => !!B?.on && Math.hypot(B.x, B.y) > STEER.slack;
/** From the caster to the target, along the ground, into `out`. */
export function ahead(by, target, out) {
    const p = by.body.position, q = target?.body?.position;
    if (q) out.set(q.x - p.x, 0, q.z - p.z);
    if (!q || out.lengthSq() < 0.04) out.set(Math.sin(by.facing), 0, Math.cos(by.facing));
    return out.normalize();
}
/** Where a bend pushes along the ground: m/s at `k`, into `out`. */
export function drift(by, target, B, k, out) {
    const f = ahead(by, target, _f);
    return out.set((-f.z * B.x + f.x * B.y) * k, 0, (f.x * B.x + f.z * B.y) * k);
}
/** `d` turned a rad to the caster's right (and `up` rad up). */
export function turned(d, a, up = 0) {
    d.applyAxisAngle(Y, -a);
    if (up) { const h = Math.hypot(d.x, d.z) || 1e-3, t = clamp(Math.atan2(d.y, h) + up, -1.2, 1.3), l = d.length(); d.set(d.x / h * Math.cos(t), Math.sin(t), d.z / h * Math.cos(t)).multiplyScalar(l); }
    return d;
}
/** v toward `to` at 1/s `rate`, and never slower than `speed`. */
export function seek(v, to, speed, rate, dt) { v.lerp(to.normalize().multiplyScalar(speed), 1 - Math.exp(-rate * dt)); if (v.length() < speed) v.setLength(speed); }

/** A shot in the air, before it moves this frame. */
export function shot(m, s, dt) {
    const B = s.mv.bend, sp = s.mv.speed || s.v.length();
    if (s.mv.seek && s.t > 0.06 && s.to?.alive && !s.steered && s.t < s.life * 0.75) seek(s.v, s.to.at(_w).sub(s.p), sp, s.mv.seek, dt);
    if (!B) return;
    if (s.v.y < -6 && s.g === 0 && s.blast) {                       // falling: it drifts, and its mark goes with it
        if (!led(B)) return;
        drift(s.by, s.to, B, STEER.fall, _w);
        s.p.x += _w.x * dt; s.p.z += _w.z * dt;
        if ((s.markT = (s.markT ?? 0.2) - dt) <= 0) { s.markT = 0.2; m.mark(s); }
        return;
    }
    if (led(B)) {
        const f = ahead(s.by, s.to, _f), on = 1 + Math.min(0, B.y) * 2;
        // Slower than it flew, so there is time to lead it; stopped or turned back, slower or faster with the thumb.
        _w.set(f.x * on - f.z * B.x * 1.2, Math.max(0, B.y) * 0.95, f.z * on + f.x * B.x * 1.2); if (_w.length() > 1) _w.normalize(); _w.multiplyScalar(sp * STEER.slow);
        const was = s.v.x * f.x + s.v.z * f.z;
        s.v.lerp(_w, 1 - Math.exp(-(STEER.shot[heft(s.mv)] ?? STEER.shot.mid) * dt));
        s.v.y += s.g * dt;                                           // held up, while it is led
        if (was > 0 !== s.v.x * f.x + s.v.z * f.z > 0) s.hit.clear();         // coming back, it can meet them again
        if (!s.steered) { s.steered = true; m.tell(s.mv, 'steer', 'led by the thumb'); }
        s.homeT = STEER.home; s.life = Math.min(STEER.most, Math.max(s.life, s.t + 0.9));
    } else if (s.homeT > 0) {
        s.homeT -= dt;
        // The nearer, the tighter: it would circle them otherwise.
        if (s.to?.alive) { const d = s.to.at(_w).sub(s.p).length(); seek(s.v, _w, sp * STEER.slow, Math.max(STEER.turn, 2.2 * sp * STEER.slow / Math.max(0.5, d)), dt); s.v.y += s.g * dt; }
    }
}
/** A wave along the ground: its heading, and → the share of its speed it goes at (below 0: back). */
export function wave(m, w, dt) {
    const B = w.mv.bend;
    if (w.mv.seek && w.to?.alive && !w.steered) {
        const p = w.to.body.position, dx = p.x - w.x, dz = p.z - w.z, a = Math.atan2(w.d.x * dz - w.d.z * dx, dx * w.d.x + dz * w.d.z);       // + : it must turn right
        if (Math.abs(a) < 1.6) w.d.applyAxisAngle(Y, -clamp(a, -w.mv.seek * dt, w.mv.seek * dt));
    }
    if (led(B)) { if (!w.steered) { w.steered = true; m.tell(w.mv, 'steer', 'led by the thumb'); } w.d.applyAxisAngle(Y, -B.x * STEER.wave * dt); }
    const want = led(B) ? 1 + (B.y < 0 ? B.y * 1.8 : B.y * 0.4) : 1, was = w.k ?? 1;
    w.k = was + (want - was) * (1 - Math.exp(-6 * dt));
    if (was > 0 !== w.k > 0) w.hit.clear();
    return w.k;
}
/** Something lying on the ground, or a wall, moved: { x, z } this frame, or null. */
export function ground(q, k, dt) {
    const B = q.mv.bend;
    if (!led(B)) return null;
    if (!q.steered) q.steered = true;
    return drift(q.by, q.to, B, k * dt, _p);
}
/** Somebody rushing: turned, and lifted. */
export function rush(by, r, dt) {
    const B = r.mv.bend;
    if (!led(B)) return;
    if (Math.abs(B.x) > STEER.slack) { r.led = true; r.d.applyAxisAngle(Y, -B.x * STEER.rush * dt).normalize(); }
    if (B.y > 0.3) by.body.velocity.y = Math.max(by.body.velocity.y, B.y * 7);
}
/** Up in the air on a move of their own. */
export function body(by, B, target, dt) { if (!led(B) || by.net) return; drift(by, target, B, STEER.body, _q); const v = by.body.velocity, k = 1 - Math.exp(-5 * dt); v.x += (_q.x - v.x) * k; v.z += (_q.z - v.z) * k; }
