import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('..');
const PORT = 8768;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(PORT, r));
const errors = [];
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true, args: ['--no-sandbox', '--disable-gpu']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
const out = {};
const draw = () => page.evaluate(() => {
  const g = window.__HR.game;
  if (!g.state.level) return;
  g.renderer.render(g.state, 0.016);
  g.overlay.draw(0.016, g.state);
});
const step = (sec, autopilot) => page.evaluate(({ s, ap }) => {
  const sc = window.__HR.game.state, n = Math.round(s * 60);
  for (let i = 0; i < n && sc.running && !sc.paused; i++) {
    if (ap) {
      const w = sc.world, t = sc.truck;
      const target = w.roadCenter(t.y + 120);
      window.__HR.input.state.steer = Math.max(-1, Math.min(1, (target - t.x) / 140 - t.heading * 1.5));
      // dodge nearest traffic/barricade
      const hazards = [...sc.traffic.items, ...sc.police.barricades, ...sc.police.spikes];
      for (const h of hazards) {
        if (h.y > t.y && h.y - t.y < 220 && Math.abs(h.x - t.x) < 110) {
          window.__HR.input.state.steer = h.x > t.x ? -0.8 : 0.8;
          break;
        }
      }
      window.__HR.input.state.accel = 1;
      sc.police.busted = 0; // focus on escalation test, busted tested separately
    }
    sc.update(0, 1000 / 60, true);
  }
}, { s: sec, ap: autopilot });
try {
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForFunction(() => window.__HR && window.__HR.game.ready);
  await page.click('#btn-start');
  await page.click('#btn-go');
  out.features = await page.evaluate(() => window.__HR.game.state.world.features.map(f => f.type));
  await step(24, true);
  out.wantedAt24 = await page.evaluate(() => window.__HR.game.state.police.wanted);
  out.jeepsAt24 = await page.evaluate(() => window.__HR.game.state.police.jeeps.filter(j => j.active).length);
  await step(24, true);
  out.wantedAt48 = await page.evaluate(() => window.__HR.game.state.police.wanted);
  out.barricades = await page.evaluate(() => window.__HR.game.state.police.barricades.length);
  await draw(); await page.screenshot({ path: 'p2_barricade.png' });
  out.barricadeCount = await page.evaluate(() => window.__HR.game.state.police.barricadeCount);
  await page.evaluate(() => window.__HR.game.state.police.setWanted(5));
  await step(5, true);
  out.heliActive = await page.evaluate(() => !!window.__HR.game.state.police.heli);
  out.spikeCount = await page.evaluate(() => window.__HR.game.state.police.spikeCount);
  await draw(); await page.screenshot({ path: 'p2_heli.png' });

  // busted test: stop near police
  await page.evaluate(() => {
    const sc = window.__HR.game.state;
    window.__HR.input.state.accel = 0;
    window.__HR.input.state.brake = 1;
    sc.truck.speed = 0;
    sc.police.jeeps[0].x = sc.truck.x; sc.police.jeeps[0].y = sc.truck.y - 120;
    sc.police.jeeps[0].speed = 0;
  });
  await step(1.5, false);
  out.busted = await page.evaluate(() => +window.__HR.game.state.police.busted.toFixed(2));

  // hideout test
  await page.evaluate(() => {
    const sc = window.__HR.game.state;
    sc.police.busted = 0.6;
    const f = sc.world.features.find(f => f.type === 'hideout' && !f.used);
    sc.truck.y = f.y + 60;
    sc.truck.x = sc.world.roadCenter(sc.truck.y) + f.side * (sc.world.roadHalf() + 20);
    sc.truck.speed = 60;
    sc.police.setWanted(4);
  });
  await step(0.15, false);
  out.wantedAfterHide = await page.evaluate(() => window.__HR.game.state.police.wanted);
  out.bustedAfterHide = await page.evaluate(() => +window.__HR.game.state.police.busted.toFixed(2));

  // finish level & news bulletin
  await page.evaluate(() => { window.__HR.game.state.truck.y = window.__HR.game.state.level.distance * window.__HR.util.PPM + 10; });
  await step(1.2, false);
  out.resultVisible = await page.isVisible('#screen-result');
  out.unlocked = await page.evaluate(() => window.__HR.game.save.unlocked);
  await page.click('#btn-next-level');
  out.newsVisible = await page.isVisible('#screen-news');
  await draw(); await page.screenshot({ path: 'p2_news.png' });
  await page.click('#btn-news-next');
  out.brief2Visible = await page.isVisible('#screen-brief');
  out.brief2Title = await page.textContent('#brief-title');
} catch (e) { errors.push('TEST: ' + e.stack); }
console.log(JSON.stringify({ out, errors }, null, 2));
await browser.close();
server.close();
