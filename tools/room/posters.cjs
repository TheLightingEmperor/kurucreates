// Photographs the opening view for the loading screen and the share image.   node tools/room/posters.cjs [port] [wide|tall|og]
const { chromium } = require('playwright'), path = require('path'), { execFileSync } = require('child_process'), root = path.join(__dirname, '../..');
const shots = [['room/poster-wide.jpg', 1600, 913, ''], ['room/poster-tall.jpg', 900, 1600, ''], ['site/img/og.jpg', 1200, 630, '']].filter(([f]) => !process.argv[3] || f.includes(process.argv[3]));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  await Promise.all(shots.map(async ([file, w, h]) => {
    const pg = await b.newPage({ viewport: { width: w, height: h } }); await pg.goto(`http://localhost:${process.argv[2] || 4329}/?noraf&skip&q=1`); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 110000 });
    await pg.waitForFunction(() => __room.parts.scrambler, null, { timeout: 60000, polling: 500 }); // the motorcycle arrives late
    await pg.waitForTimeout(4000);
    await pg.addStyleTag({ content: '#top,#hud,#marks,#guide,#panel,#tip,#toast{display:none!important}' });
    await pg.evaluate(() => { const C = __room; for (let i = 0; i < 160; i++) { C.state.t += 0.05; for (const f of C.ticks) f(C.state.t, 0.05); C.nav.update(C.state.t, 0.05); } });
    await pg.waitForTimeout(2500); await pg.screenshot({ path: path.join(root, file), type: 'jpeg', quality: 84 }); await pg.close(); console.log(file);
  }));
  await b.close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
