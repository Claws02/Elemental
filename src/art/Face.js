// ============================================================
// FACE — what everybody's face does: it blinks, its eyes go somewhere, it speaks, and it feels something (D-054)
// ============================================================
//
// Six joints on the neck, joined into the body like every other (Kit.fuse), so a face costs nothing to draw:
//
//   lids      both at once, down over the eyes: a blink, a squint, half shut
//   eyes      both pupils, a little to where they look
//   mouth     two halves, each turning about the middle: up at the corners, down, and open as wide as the sound
//   brows     each up, down, and turned
//
// Nobody writes a face by hand. Words move the mouth as they are typed (vowels open it, m b p shut it); how a line
// ends says how it was meant (? ! …), and what happens to a body does the rest: struck, straining, afraid, falling.
// HeroAnimator runs it for the hero, for people, and for every Wielder.
// ============================================================
import { Kit, at } from '../engine/Kit.js';
import { THREE } from '../engine/lib.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** The parts of it, on joint `neck` (its colours `C`). `joint(parent, x, y, z)`. → the joints */
export function buildFace(neck, C, joint) {
    const part = (g, fn) => { const k = new Kit(); fn(k); g.add(k.build()); return g; }, shade = (c, k) => new THREE.Color(c).multiplyScalar(k);
    const lids = part(joint(neck, 0, 0.197, 0.105), k => { for (const s of [-1, 1]) k.geo('body', new THREE.SphereGeometry(0.0245, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), at(s * 0.045, 0, 0, 0, s * 0.3, 0, 1.16, 0.92, 0.98), shade(C.skin, 0.9)); });
    const eyes = part(joint(neck, 0, 0.197, 0.1075), k => { for (const s of [-1, 1]) { k.geo('body', new THREE.SphereGeometry(0.0125, 8, 6), at(s * 0.045, 0, 0.0085, 0, s * 0.3, 0, 1, 1.15, 0.5), 0x2c2018); k.geo('body', new THREE.SphereGeometry(0.0034, 5, 4), at(s * 0.045 + 0.004, 0.005, 0.0146, 0, 0, 0, 1, 1, 0.5), 0xffffff); } });
    const mouth = [-1, 1].map(s => part(joint(neck, 0, 0.1065, 0.1215), k => { k.geo('body', new THREE.SphereGeometry(0.0175, 9, 6), at(s * 0.0085, 0, 0.0005, 0, s * 0.12, 0, 1.12, 0.27, 0.42), new THREE.Color(0x4a1c16).lerp(shade(C.skin, 0.3), 0.45)); }));
    const brows = [-1, 1].map(s => part(joint(neck, s * 0.046, 0.23, 0.121), k => { k.box('body', 0.054, 0.0125, 0.014, at(0, 0, 0, 0, s * 0.34, 0), C.hair, { ch: 0.003 }); }));
    return { lids, eyes, mouth, brows };
}

/** How it feels: brows [up, turned in], mouth corners up, eyes shut by, mouth open by. */
const MOODS = {
    calm: [0, 0, 0.08, 0, 0], ask: [0.8, -0.1, 0.05, -0.1, 0], loud: [0.15, 0.5, -0.1, -0.12, 0.25], soft: [0.25, -0.45, -0.18, 0.28, 0], glad: [0.35, -0.05, 0.55, 0.12, 0.05],
    strain: [-0.3, 0.75, -0.25, 0.3, 0.12], hurt: [0.2, -0.6, -0.5, 0.75, 0.5], afraid: [0.9, -0.65, -0.35, -0.25, 0.35], fierce: [-0.35, 0.8, -0.2, 0.08, 0.1],
};
const VOWEL = { a: 1, o: 0.8, e: 0.6, i: 0.45, u: 0.5, y: 0.4 };

export class Face {
    constructor(j) { this.j = j; this.t = Math.random() * 9; this.next = 1 + Math.random() * 3; this.shut = 0; this.look = { x: 0, y: 0 }; this.to = { x: 0, y: 0 }; this.goT = 0; this.mood = 'calm'; this.moodT = 0; this.v = [0, 0, 0.08, 0, 0]; this.open = 0; this.line = null; this.blinks = 0; }
    /** Speak `line` at `cps` letters a second (null: stop). */
    say(line, cps = 42) { this.line = line || null; this.at = 0; this.cps = cps; if (line) this.feel(/\?\W*$/.test(line) ? 'ask' : /!/.test(line) ? 'loud' : /^\W*…|…\W*$/.test(line) ? 'soft' : /\b(ha|haha|laugh|thank|glad|good)\b/i.test(line) ? 'glad' : 'calm', line.length / cps + 1.4); }
    /** For `secs`, it shows `mood`. */
    feel(mood, secs = 1.2) { this.mood = mood; this.moodT = secs; }
    /** `gaze`: where to look, −1..1 to its left and up, or null: wherever. */
    update(dt, { gaze = null, base = 'calm' } = {}) {
        this.t += dt; if ((this.moodT -= dt) <= 0) this.mood = base;
        // Blinks: a tenth of a second each, a few seconds apart, now and then two.
        if ((this.next -= dt) <= 0) { this.shut = 0.16; this.blinks++; this.next = Math.random() < 0.18 ? 0.28 : 1.8 + Math.random() * 3.6; }
        this.shut = Math.max(0, this.shut - dt);
        const want = MOODS[this.mood] || MOODS.calm, k = 1 - Math.exp(-11 * dt); for (let i = 0; i < 5; i++) this.v[i] += (want[i] - this.v[i]) * k;
        // Eyes go in jumps, and rest.
        if ((this.goT -= dt) <= 0) { this.goT = 0.7 + Math.random() * 2.4; const away = Math.random() < 0.3 ? 1 : 0.25; this.to = { x: (Math.random() - 0.5) * 1.4 * away, y: (Math.random() - 0.5) * 0.8 * away }; }
        const x = clamp((gaze?.x || 0) + this.to.x, -1, 1), y = clamp((gaze?.y || 0) + this.to.y, -1, 1), e = 1 - Math.exp(-34 * dt); this.look.x += (x - this.look.x) * e; this.look.y += (y - this.look.y) * e;
        // The mouth, after the letters.
        let open = this.v[4];
        if (this.line) { this.at += dt * this.cps; const i = this.at | 0; if (i >= this.line.length) this.line = null; else { const c = this.line.slice(Math.max(0, i - 3), i + 2).toLowerCase(); let o = 0.08; for (const q of c) o = Math.max(o, VOWEL[q] || 0); if (/[mbp]/.test(c[2] || '')) o *= 0.25; open = Math.max(open, o * (0.55 + 0.45 * Math.abs(Math.sin(this.t * 17)))); } }
        this.open += (open - this.open) * (1 - Math.exp(-26 * dt));
        const J = this.j, blink = this.shut > 0 ? Math.sin(Math.min(1, (0.16 - this.shut) / 0.16) * Math.PI) : 0, lid = clamp(Math.max(blink, 0.13 + this.v[3] * 0.8), 0, 1);
        J.lids.rotation.x = -0.72 + lid * 2.2;
        J.eyes.position.x = this.look.x * 0.0072; J.eyes.position.y = 0.197 + this.look.y * 0.0045;
        J.mouth.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.z = s * this.v[2] * 0.75; m.scale.set(1 - this.open * 0.2, 1 + this.open * 2.6, 1); m.position.y = 0.1065 - this.open * 0.006; });
        J.brows.forEach((b, i) => { const s = i ? 1 : -1; b.position.y = 0.23 + this.v[0] * 0.011; b.rotation.z = s * (0.14 + this.v[1] * 0.42); });
    }
}
