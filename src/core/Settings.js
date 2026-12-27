// ============================================================
// SETTINGS — what the player chose for this device (never part of a save)
// ============================================================
//
//   volume    0..1                               (audio/AudioSystem.js)
//   music     0..1, beside everything else        (audio/Score.js)
//   quality   'auto' | 'high' | 'battery'        (engine/Renderer.js setQuality)
//
// Aim assist keeps its own key (input/AimAssist.js).
// ============================================================

const KEY = 'elemental.settings', DEFAULTS = { volume: 0.8, music: 0.8, quality: 'auto' };
const _heard = new Set();
let _now = null;

function _load() {
    if (_now) return _now;
    try { _now = { ...DEFAULTS, ...JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}') }; } catch { _now = { ...DEFAULTS }; }
    return _now;
}

export const Settings = {
    get(key) { return _load()[key]; },
    set(key, value) {
        _load()[key] = value;
        try { globalThis.localStorage?.setItem(KEY, JSON.stringify(_now)); } catch { /* private browsing: it lasts the session */ }
        _heard.forEach(f => f(key, value));
    },
    /** Told of every change: f(key, value). Returns the way to stop. */
    on(f) { _heard.add(f); return () => _heard.delete(f); },
};
