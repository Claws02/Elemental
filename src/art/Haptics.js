// ============================================================
// HAPTICS — the hand feels what the eye sees
// ============================================================
//
// Light ticks for a grab, a throw and a hold ring starting; a firmer one when
// a ring fills; heavy for impacts, catches and raised earth near the hero;
// a pattern for a lesson learned or something too heavy. Like Juice and
// Sound, it answers events and changes no rules.
//
// Native app: Capacitor's Haptics plugin (impact, notification), reached
// through window.Capacitor.Plugins so the browser build needs no import; it
// works once @capacitor/haptics (in package.json) is synced into the native
// project with `npx cap sync`. Browser: vibrate()
// where it exists (Android Chrome). iOS Safari has neither, so it's silent
// there. `?nohaptics` turns it off. Tuning: data/sound.js HAPTICS. D-019.
// ============================================================

import { EventBus, EV } from '../core/EventBus.js';
import { HAPTICS as H, impactVoice } from '../data/sound.js';

function _native() {
    const C = typeof window !== 'undefined' && window.Capacitor;
    return C?.isNativePlatform?.() ? C.Plugins?.Haptics || null : null;
}

export class Haptics {
    constructor({ hero, intent }) {
        Object.assign(this, { hero, intent });
        this.disabled = typeof location !== 'undefined' && /[?&]nohaptics(=|&|$)/.test(location.search);
        this.plugin = _native();
        this.canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
        this.t = 0; this.lastAt = -1;
        this.felt = {};                   // kind → count (stats, the probe)
        this.ringOn = false; this.ringFull = false;
        const near = e => e?.x == null || Math.hypot(e.x - hero.position.x, e.z - hero.position.z) < H.near;
        const on = (type, fn) => EventBus.on(type, e => { try { fn(e); } catch (err) { console.error('[Haptics]', type, err); } });
        this.off = [
            on(EV.OBJECT_GRABBED, () => this.impact('LIGHT', 'grab')),
            on(EV.OBJECT_THROWN, () => this.impact('LIGHT', 'throw')),
            on(EV.STONE_CAUGHT, () => this.impact('HEAVY', 'caught')),
            on(EV.IMPACT, e => near(e) && this.impact(impactVoice(e.mass, e.speed).loud >= H.heavyAt ? 'HEAVY' : 'MEDIUM', 'impact')),
            on(EV.EARTH_RAISED, e => near(e) && this.impact('HEAVY', 'raise')),
            on(EV.EXPLOSION, e => near(e.pos) && this.impact('HEAVY', 'blast')),
            on(EV.HURT, () => this.impact('HEAVY', 'hurt')),
            on(EV.LANDED, e => e.k > H.landAt && this.impact('MEDIUM', 'land')),
            on(EV.TOO_HEAVY, () => this.notify('WARNING', 'heavy')),
            on(EV.LESSON, e => e.step === 'done' && this.notify('SUCCESS', 'lesson')),
        ];
    }

    _ok() {
        if (this.disabled || (!this.plugin && !this.canVibrate)) return false;
        if (this.t - this.lastAt < H.gap) return false;
        this.lastAt = this.t;
        return true;
    }

    impact(style, kind = style) {
        this.felt[kind] = (this.felt[kind] || 0) + 1;
        if (!this._ok()) return;
        if (this.plugin) this.plugin.impact({ style }).catch(() => {});
        else navigator.vibrate(H.ms[style] || 10);
    }

    notify(type, kind = type) {
        this.felt[kind] = (this.felt[kind] || 0) + 1;
        if (!this._ok()) return;
        if (this.plugin) this.plugin.notification({ type }).catch(() => {});
        else navigator.vibrate(type === 'SUCCESS' ? [12, 60, 24] : [30, 50, 30]);
    }

    update(dt) {
        this.t += dt;
        const r = this.intent?.ring?.();
        if (r && !this.ringOn) this.impact('LIGHT', 'ring');
        if (r && r.progress >= 1 && !this.ringFull) this.impact('MEDIUM', 'ringFull');
        this.ringOn = !!r;
        this.ringFull = !!r && r.progress >= 1;
    }

    stats() { return { native: !!this.plugin, vibrate: this.canVibrate, off: this.disabled, felt: { ...this.felt } }; }

    dispose() { this.off.forEach(f => f()); }
}
