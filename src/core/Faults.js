// ============================================================
// FAULTS — when something breaks: write it down, and give a way on
// ============================================================
//
//   an error        noted: the last ten, with when and where (localStorage 'elemental.faults'; nothing is sent
//                   anywhere). The game goes on: Game.js asks for its next frame before it does this one.
//   the picture     iOS can take the graphics away from a game that was in the background, or when memory is
//   gone, or a      short. Nothing can be drawn on that canvas again, so say so and start over from the last
//   storm of them   checkpoint. The same if errors come faster than thirty a second for three seconds.
// ============================================================

const KEY = 'elemental.faults', MOST = 10, STORM = 90, SPAN = 3000;
let times = [], last = '', shown = false;

export function note(what, where = '') {
    const text = String(what?.message || what).slice(0, 200); times.push(performance.now()); if (times.length > STORM) times.shift();
    if (times.length === STORM && times[STORM - 1] - times[0] < SPAN) way('Something broke.');
    if (text === last) return; last = text;              // the same one sixty times a second is one
    try { const was = JSON.parse(localStorage.getItem(KEY)) || []; localStorage.setItem(KEY, JSON.stringify([{ at: new Date().toISOString(), text, where: String(where).slice(0, 120), scene: globalThis.__EL?.data?.id || '' }, ...was].slice(0, MOST))); } catch (e) { /* no room: it is in the console */ }
}

/** What went wrong, in a line, and a button that starts the page again. */
export function way(why) {
    if (shown) return; shown = true;
    const d = document.createElement('div'), b = document.createElement('button'), p = document.createElement('p');
    d.id = 'fault'; d.setAttribute('role', 'alertdialog'); p.textContent = `${why} Your story is kept up to the last checkpoint.`; b.textContent = 'Go on';
    b.onclick = () => location.reload(); d.append(p, b); document.body.append(d); b.focus?.();
}

/** The canvas the game draws on: told when its graphics are taken. → call it before letting them go on purpose. */
export function watch(canvas) {
    const gone = e => { e.preventDefault(); note('the graphics were taken away', 'webgl'); way('The picture was lost.'); };
    canvas.addEventListener('webglcontextlost', gone); return () => canvas.removeEventListener('webglcontextlost', gone);
}

export function listen() {
    addEventListener('error', e => { if (e.error || e.message) note(e.error || e.message, `${e.filename || ''}:${e.lineno || ''}`); });
    addEventListener('unhandledrejection', e => note(e.reason, 'promise'));
}
