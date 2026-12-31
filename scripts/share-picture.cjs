// Makes assets/share/home.jpg and arena.jpg, the 1200x630 pictures that show with a link to the game or to one of the arena's games: the real thing.
// Playwright, in GitHub Actions (.github/workflows/business.yml, a push whose message says [pictures]).   node scripts/share-picture.cjs
const path = require('path'), { chromium } = require('playwright'), { card } = require('../qa/biz/card.cjs');
const at = f => path.join(__dirname, '..', f), BASE = process.env.QA_BASE || 'http://127.0.0.1:8140/', HIDE = '#hud, #title, .tr-screens { visibility: hidden !important; } #hud *, #title * { visibility: hidden !important; }';
(async () => {
    const b = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), shots = {};
    const open = async q => { const p = await (await b.newContext({ viewport: { width: 1640, height: 630 } })).newPage(); p.setDefaultTimeout(150000); p.on('pageerror', e => console.log(`  page: ${e.message}`)); await p.goto(BASE + q); await p.addStyleTag({ content: HIDE }); return p; }, shoot = async (p, name) => { shots[name] = await p.screenshot({ type: 'jpeg', quality: 92 }); };
    const t = await open('?mute'); await t.waitForFunction(() => document.getElementById('title').classList.contains('on'), null, { polling: 300 }); await t.waitForTimeout(9000); await shoot(t, 'title'); await t.close();
    const a = await open('?scene=training&mute'); await a.waitForFunction(() => window.__EL?.ready && window.__EL.lab, null, { polling: 300 }); await a.evaluate(() => { const L = window.__EL.lab; Object.assign(L.set, { opponent: 'duel', lock: 'on' }); L.start(); }); await a.waitForTimeout(4000);
    const cast = (el, m, s, foe) => a.evaluate(([el, m, s, foe]) => { const L = window.__EL.lab, F = L.fighters.find(f => !f.hero); foe ? L.cast(F, el, m, s, L.hero) : L.cast(L.hero, el, m, s, F); }, [el, m, s, foe]);
    for (const [k, [el, m, s, foe]] of Object.entries({ fire: ['fire', 'side', 'still'], lob: ['fire', 'up', 'back'], water: ['water', 'up', 'still'], earth: ['earth', 'up', 'still'], air: ['air', 'side', 'still'], both: ['fire', 'up', 'still', true] })) { await cast(el, m, s, foe).catch(e => console.log(`  (${k}) ${e.message.split('\n')[0]}`)); for (const ms of [350, 500]) { await a.waitForTimeout(ms); await shoot(a, `${k}${ms}`); } await a.waitForTimeout(1500); }
    if (process.env.QA_LOG_PICS === '1') for (const [k, s] of Object.entries(shots)) console.log(`PIC share-${k} ${s.toString('base64')}`);
    // No two duels go the same way, so the arena's picture is a moment picked by eye from an earlier run; ARENA_SHOT=lob350 (or any name above) takes a new one.
    shots.kept = require('fs').readFileSync(at('scripts/arena-shot.jpg'));
    const look = { font: at('assets/fonts/Nunito-Variable.woff2'), ink: '#fff2dc', accent: '#ffb347', dark: '#17110d', focus: '0% 50%' }, make = async (f, shot, title, line, size) => console.log(`ok   ${f} ${Math.round(await card(b, { ...look, file: at(f), picture: shots[shot], title, line, size }) / 1024)} KB`);
    await make('assets/share/home.jpg', process.env.HOME_SHOT || 'title', ['ELEMENTAL'], 'Move fire, water, earth and air with your thumbs.', 104); await make('assets/share/arena.jpg', process.env.ARENA_SHOT || 'kept', ['ELEMENTAL', 'The Arena'], 'Alone, with a friend, or eight in a tournament.', 100);
    await b.close();
})();
