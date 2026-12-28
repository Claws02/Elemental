// ============================================================
// KEEP — in the iPhone app, a second copy of every save, where iOS doesn't clear it
// ============================================================
//
// The game saves in localStorage. In a browser that is the right place. In an app, iOS may empty it when the
// phone is short of room (capacitorjs.com, Preferences), and a story of many hours would go with it. So in the
// app every `elemental.` key is copied to Capacitor's Preferences (the phone's own UserDefaults), and put back
// before anything reads it if it has gone. In a browser this does nothing.
// ============================================================

const MINE = k => k.startsWith('elemental.'), EVERY = 4000, PATIENCE = 2500;      // ms: between looks · for the phone's answer at the start
const kept = new Map();                  // key → what the second copy holds
let store = null, turning = null;

export const native = () => !!globalThis.Capacitor?.isNativePlatform?.();
const mine = () => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MINE(k)) out.push(k); } return out; };

/** Put back what has gone, then keep copying. → how many were put back. Never throws, and never holds the game up for long. */
export async function restore() {
    store = native() ? globalThis.Capacitor.Plugins?.Preferences || null : null;
    if (!store) return 0;
    let back = 0;
    const read = async () => {
        for (const key of (await store.keys()).keys) if (MINE(key)) {
            const { value } = await store.get({ key }); if (value == null) continue;
            kept.set(key, value);
            if (localStorage.getItem(key) === null) { localStorage.setItem(key, value); back++; }
        }
    };
    try { await Promise.race([read(), new Promise((_, no) => setTimeout(() => no(new Error('the phone took too long')), PATIENCE))]); } catch (e) { console.warn('[keep]', e.message); }
    setInterval(mirror, EVERY); document.addEventListener('visibilitychange', () => { if (document.hidden) mirror(); });
    await mirror();
    return back;
}

/** Copy what has changed. One at a time: a second call while one runs waits for it and looks again. */
export function mirror() { return turning = (turning || Promise.resolve()).then(_mirror).catch(e => console.warn('[keep]', e.message)); }
async function _mirror() {
    if (!store) return;
    const now = mine();
    // Everything gone at once is the phone clearing up, not somebody deleting a save: put it back.
    if (!now.length && kept.size) { for (const [k, v] of kept) localStorage.setItem(k, v); return; }
    for (const key of now) { const value = localStorage.getItem(key); if (value !== null && kept.get(key) !== value) { await store.set({ key, value }); kept.set(key, value); } }
    for (const key of [...kept.keys()]) if (localStorage.getItem(key) === null) { await store.remove({ key }); kept.delete(key); }
}
