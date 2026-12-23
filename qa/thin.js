// ============================================================
// THIN — the same probe, drawing about one picture a second (loaded by qa/run.sh)
// ============================================================
//
// A machine without a graphics card spends nearly all of a probe on pictures nobody looks at: a
// second each in the village. Dropped here is only what goes to the graphics chip (draws, clears,
// copies); the game, its physics and its timers run as they are, at 50 to 60 steps a second instead
// of 1 to 10, which is nearer to a phone. The last picture stays up, so a screenshot still shows one.
//
//   node -r ./qa/thin.js qa/yard.js        THIN_MS=1000 between pictures
//
// Not for a probe that reads its own pictures or times its frames (run.sh, FULL).
// ============================================================
const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node22/lib/node_modules/playwright'); } })();
const EVERY = +(process.env.THIN_MS || 1000);

function thin(every) {
    let last = -Infinity, on = true;
    const raf = window.requestAnimationFrame.bind(window), P = window.WebGL2RenderingContext?.prototype;
    if (!P) return;
    window.requestAnimationFrame = f => raf(t => { const now = performance.now(); if ((on = now - last >= every)) last = now; try { f(t); } finally { on = true; } });
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi', 'blitFramebuffer']) {
        const go = P[k];
        P[k] = function (...a) { if (on) return go.apply(this, a); };
    }
}

const launch = chromium.launch.bind(chromium);
chromium.launch = async o => {
    const b = await launch(o), page = b.newPage.bind(b), context = b.newContext.bind(b);
    b.newPage = async q => { const p = await page(q); await p.addInitScript(thin, EVERY); return p; };
    b.newContext = async q => { const c = await context(q); await c.addInitScript(thin, EVERY); return c; };
    return b;
};
