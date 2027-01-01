// ============================================================
// APP CHECK — runs inside the built iPhone app, in Apple's simulator (.github/workflows/ios.yml)
// ============================================================
//
// The workflow puts this file into www/ and a line for it into index.html; the shipped app has neither. What
// it finds goes to the app's console, which the simulator prints. It loads the page twice:
//   first    the app is an app, its plugins answer, a save gets its second copy; then every save is cleared, as iOS may
//   second   the save is back before the title reads it; the server lets the app in; a friend's link is the
//            website's; a tournament begins and its fight runs
// ============================================================
const say = (ok, what) => console.log(`APPCHECK ${ok ? 'ok  ' : 'FAIL'} ${what}`), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch (e) { /* not yet */ } await wait(200); } return false; };
const errors = []; addEventListener('error', e => errors.push(`${e.message} ${String(e.error?.stack || '').split('\n').slice(0, 9).map(l => l.replace(/capacitor:\/\/localhost\//, '')).join(' < ')}`.slice(0, 900))); addEventListener('unhandledrejection', e => errors.push(String(e.reason?.message || e.reason)));
const P = window.Capacitor?.Plugins?.Preferences, SAVE = JSON.stringify({ cups: { played: 5, won: 3, best: 1, name: 'App' } }), KEY = 'elemental.training';
const press = async (sel, text) => { let b; const ok = await until(() => (b = [...document.querySelectorAll(sel)].find(x => x.offsetParent && x.textContent.includes(text)))); if (ok) b.click(); return ok; };

(async () => {
    const phase = P ? (await P.get({ key: 'check.phase' })).value : null;
    if (!phase) {
        say(window.Capacitor?.isNativePlatform?.() && Capacitor.getPlatform() === 'ios', `it is an app (${location.origin}, ${innerWidth}×${innerHeight} at ${devicePixelRatio})`);
        say(!!P && !!Capacitor.Plugins.Haptics, 'the phone answers: Preferences and Haptics'); if (!P) return console.log('APPCHECK END');
        await Capacitor.Plugins.Haptics.impact({ style: 'LIGHT' }).then(() => say(true, 'a tap can be felt (the call goes through; the simulator has nothing to shake)'), e => say(false, `haptics: ${e.message}`));
        say(await until(() => document.querySelector('#title-menu .ways button')), 'the title is up'); await wait(1500); console.log('APPCHECK SHOT title'); await wait(6000);
        localStorage.setItem(KEY, SAVE); say(await until(async () => (await P.get({ key: KEY })).value === SAVE, 12000), 'a save gets its second copy');
        await P.set({ key: 'check.phase', value: 'cleared' }); localStorage.clear(); location.reload(); return;
    }
    await until(() => document.querySelector('#title-menu .ways button'));
    await press('#title-menu button', 'Arena'); await until(() => /Tournament/.test(document.querySelector('#title-menu').textContent), 3000);
    say(localStorage.getItem(KEY) === SAVE && /3 of 5 won/.test(document.querySelector('#title-menu').textContent), `cleared, and back before the title read it (${document.querySelector('#title-menu').textContent.slice(0, 60)})`);
    const { invite, status } = await import('./src/net/Link.js'), s = await status(true).catch(e => e.message); say(s === 'open', `the server lets the app in (${s})`);
    say(/^https:\/\/[^/]+\.github\.io\/Elemental\/\?scene=training&cup=BCDFG$/.test(invite('cup', 'BCDFG')), `a friend's link is the website's (${invite('cup', 'BCDFG')}); sharing: ${!!navigator.share}, copying: ${!!navigator.clipboard}`);
    await press('#title-menu button', 'Tournament'); say(await until(() => document.querySelector('.tr-cup.on')), 'the tournament opens'); await wait(1500); console.log('APPCHECK SHOT cups'); await wait(5000);
    await press('.tr-cup.on button', 'Begin'); await wait(1500); await press('.tr-cup.on button', 'Fight'); const E = () => window.__EL; await until(() => E()?.lab?.cup && !document.querySelector('.tr-cup.on')); await wait(5000);
    const p = E().perf, from = p.frames, at = performance.now(); console.log('APPCHECK SHOT fight'); await wait(6000); const fps = (p.frames - from) / (performance.now() - at) * 1000;
    say(p.frames > from + 20 && E().lab.fighters.length > 1, `a fight runs (${fps.toFixed(0)} pictures a second here; a simulator is no measure of a phone)`);
    const faults = JSON.parse(localStorage.getItem('elemental.faults') || '[]').map(f => `${f.scene}: ${f.text}`); say(!faults.length && !document.getElementById('fault'), `nothing was taken away, and nothing broke (${faults.join(' | ')}; the picture ${document.getElementById('game').getContext('webgl2')?.isContextLost() ? 'is gone' : 'is there'})`);
    say(!errors.length, `no errors (${errors.slice(0, 3).join(' | ')})`);
    console.log('APPCHECK END');
})().catch(e => { say(false, `the check itself: ${e.message}`); console.log('APPCHECK END'); });
