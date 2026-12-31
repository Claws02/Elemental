// ============================================================
// PADS — controllers, and a keyboard that counts as one more (D-064)
// ============================================================
//
// poll() once a frame reads them all. Each is a hand:
//
//   { id, kind: 'pad' | 'keys' | 'phone', name, stick: { x, y }, lead: { x, y }, down: Set, pressed: [], released: [], nudge }
//
// `stick` moves (up is +y), `lead` is the other one, buttons are PAD's numbers (data/couch.js) whatever they come from, and
// `nudge` is 'left' | 'right' | 'up' | 'down' once for each push of a stick or a cross, for menus.
// A phone is a hand too: src/training/Phones.js puts it in `extra`.
//
// Some browsers keep controllers from a page inside another page: then there are none, and nothing breaks.
// ============================================================
import { KEYS, PAD, RUMBLE } from '../data/couch.js';

const DIR = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }, LEAD = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** A stick's reading with the middle taken out, and full a little before the rim. */
export function dead(x, y, d = PAD.dead) { const l = Math.hypot(x, y); if (l <= d) return { x: 0, y: 0 }; const k = Math.min(1, (l - d) / (0.95 - d)) / l; return { x: x * k, y: y * k }; }
export const newHand = (id, kind, name) => ({ id, kind, name, stick: { x: 0, y: 0 }, lead: { x: 0, y: 0 }, down: new Set(), pressed: [], released: [], nudge: null, _was: null, _again: 0, here: true });
/** What has changed since the last look: `now` is the set of buttons that are down. */
export function turn(h, now) {
    h.pressed = [...now].filter(b => !h.down.has(b)); h.released = [...h.down].filter(b => !now.has(b)); h.down = now;
    return h;
}
/** One push of a stick or a cross, once, and again if it is held there. */
export function nudge(h, dt) {
    const D = h.down, x = (D.has(PAD.right) ? 1 : 0) - (D.has(PAD.left) ? 1 : 0) || (Math.abs(h.stick.x) > 0.6 ? Math.sign(h.stick.x) : 0) || (Math.abs(h.lead.x) > 0.6 ? Math.sign(h.lead.x) : 0);
    const y = (D.has(PAD.up) ? 1 : 0) - (D.has(PAD.down) ? 1 : 0) || (Math.abs(h.stick.y) > 0.6 ? Math.sign(h.stick.y) : 0) || (Math.abs(h.lead.y) > 0.6 ? Math.sign(h.lead.y) : 0);
    const to = x ? x > 0 ? 'right' : 'left' : y ? y > 0 ? 'up' : 'down' : null;
    if (to !== h._was) { h._was = to; h._again = 0.45; h.nudge = to; } else if (to && (h._again -= dt) <= 0) { h._again = 0.14; h.nudge = to; } else h.nudge = null;
    return h.nudge;
}

export class Pads {
    constructor(root = window) {
        this.root = root; this.hands = new Map(); this.extra = []; this.held = new Set(); this.keyed = false; this.blocked = false;
        this._down = e => {
            if (e.target?.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
            if (!(e.code in KEYS) && !(e.code in DIR) && !(e.code in LEAD)) return;
            e.preventDefault(); this.keyed = true; this.held.add(e.code);
            if (e.code === 'Enter' || e.code === 'Escape') this.tapped = e.code;          // (gone again before a slow frame could see it)
        };
        this._up = e => { this.held.delete(e.code); };
        this._blur = () => this.held.clear();
        root.addEventListener('keydown', this._down); root.addEventListener('keyup', this._up); root.addEventListener('blur', this._blur);
    }
    /** Every hand there is, in the order they turned up. */
    get all() { return [...this.hands.values(), ...this.extra]; }
    poll(dt = 1 / 60) {
        let list = []; try { list = [...(navigator.getGamepads?.() || [])]; } catch (e) { this.blocked = true; }
        const seen = new Set();
        for (const g of list) {
            if (!g || !g.connected || g.buttons.length < 10) continue;
            const id = `pad${g.index}`; seen.add(id); let h = this.hands.get(id); if (!h) this.hands.set(id, h = newHand(id, 'pad', /playstation|dualsense|dualshock|054c/i.test(g.id) ? 'PlayStation controller' : 'Controller'));
            h.pad = g; h.here = true; const [x = 0, y = 0, rx = 0, ry = 0] = g.axes; h.stick = dead(x, -y); h.lead = dead(rx, -ry);
            turn(h, new Set(g.buttons.flatMap((b, i) => (i === PAD.special || i === PAD.great ? b.value > PAD.press || b.pressed : b.pressed) ? [i] : [])));
        }
        for (const [id, h] of this.hands) if (h.kind === 'pad' && !seen.has(id) && h.here) { h.here = false; h.pad = null; h.stick = { x: 0, y: 0 }; h.lead = { x: 0, y: 0 }; turn(h, new Set()); }
        if (this.keyed) {
            let h = this.hands.get('keys'); if (!h) this.hands.set('keys', h = newHand('keys', 'keys', 'Keyboard'));
            const sum = of => { let x = 0, y = 0; for (const [k, d] of Object.entries(of)) if (this.held.has(k)) { x += d[0]; y += d[1]; } const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y }; };
            h.stick = sum(DIR); h.lead = sum(LEAD);
            const now = new Set([...this.held].filter(k => k in KEYS).map(k => KEYS[k])); if (this.tapped) { now.add(KEYS[this.tapped]); this.tapped = null; } turn(h, now);
        }
        for (const h of this.extra) h.read?.(dt);
        for (const h of this.all) nudge(h, dt);
        return this.all;
    }
    /** A shake, in whoever's hands: `what` of RUMBLE. */
    shake(h, what) {
        const R = RUMBLE[what]; if (!h || !R) return; if (h.kind === 'phone') { h.shake?.(R); return; }
        try { h.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: R[0] * 1000, strongMagnitude: R[1], weakMagnitude: R[1] * 0.7 })?.catch?.(() => {}); } catch (e) { /* no motor in it */ }
    }
    dispose() { this.root.removeEventListener('keydown', this._down); this.root.removeEventListener('keyup', this._up); this.root.removeEventListener('blur', this._blur); }
}
