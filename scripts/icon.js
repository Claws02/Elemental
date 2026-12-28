// Draws the app's icon and the launch screen's mark from assets/icon.svg (needs Playwright's Chromium).
// usage: node scripts/icon.js
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), SET = path.join(ROOT, 'ios/App/App/Assets.xcassets'), svg = fs.readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf8');
(async () => {
    const b = await chromium.launch();
    const draw = async (size, out, bare) => {
        const p = await b.newPage({ viewport: { width: size, height: size } });
        await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}${bare ? '#ground{display:none}' : ''}</style>${svg}`);
        await p.screenshot({ path: out, omitBackground: bare }); await p.close(); console.log(path.relative(ROOT, out), size);
    };
    await draw(1024, path.join(SET, 'AppIcon.appiconset/AppIcon-512@2x.png'), false);
    await draw(480, path.join(SET, 'Splash.imageset/mark.png'), true);
    await b.close();
})();
