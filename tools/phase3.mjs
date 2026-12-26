import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('..');
const PORT = 8769;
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
const step = sec => page.evaluate(s => {
  const sc = window.__HR.game.state, n = Math.round(s * 60);
  for (let i = 0; i < n && sc.running && !sc.paused; i++) sc.update(0, 1000 / 60, true);
}, sec);
try {
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForFunction(() => window.__HR && window.__HR.game.ready);
  await page.click('#btn-levels-title');
  out.levelCards = await page.locator('.lvl-card').count();
  out.lockedCards = await page.locator('.lvl-card.locked').count();
  await draw(); await page.screenshot({ path: 'p3_levels.png' });
  await page.click('#btn-levels-back');
  await page.click('#btn-start');
  await page.click('#btn-go');

  // Cabin view
  await page.evaluate(() => window.__HR.game.state.cam.setMode(2));
  await step(1.5);
  out.cabinMode = await page.evaluate(() => window.__HR.game.state.cam.mode);
  await draw(); await page.screenshot({ path: 'p3_cabin.png' });
  // Cinematic zoom from chase view
  await page.evaluate(() => { window.__HR.game.state.cam.setMode(1); window.__HR.game.state.cam.triggerCinematic(3); });
  await step(0.2);
  out.cinemaMode = await page.evaluate(() => window.__HR.game.state.cam.mode);
  await draw(); await page.screenshot({ path: 'p3_cinema.png' });
  await page.evaluate(() => window.__HR.game.state.cam.setMode(1));

  // Touch controls
  await page.dispatchEvent('#pedal-accel', 'pointerdown', { pointerId: 1 });
  const wheel = await page.locator('#steering-wheel').boundingBox();
  await page.mouse.move(wheel.x + wheel.width / 2, wheel.y + wheel.height / 2);
  await page.mouse.down();
  await page.mouse.move(wheel.x + wheel.width / 2 + 55, wheel.y + wheel.height / 2, { steps: 4 });
  await step(0.4);
  out.touch = await page.evaluate(() => ({ accel: window.__HR.input.state.accel, steer: +window.__HR.input.state.steer.toFixed(2) }));
  await page.mouse.up();
  await page.dispatchEvent('#pedal-accel', 'pointerup', { pointerId: 1 });

  // Garage mechanics
  await page.evaluate(() => {
    const g = window.__HR.game;
    g.save.coins = 800;
    g.save.condition.fuel = 40;
    g.save.condition.body = 50;
    window.__HR.screens.showGarage();
  });
  out.garageItems = await page.locator('.g-item').count();
  await draw(); await page.screenshot({ path: 'p3_garage.png' });
  await page.locator('.g-item').first().locator('button').click(); // refill fuel
  out.fuelAfterBuy = await page.evaluate(() => window.__HR.game.save.condition.fuel);
  out.coinsAfterBuy = await page.evaluate(() => window.__HR.game.save.coins);
  await page.locator('.g-item').nth(5).locator('button').click(); // turbo tune
  out.turboLevel = await page.evaluate(() => window.__HR.game.save.upgrades.engine);

  // All 10 levels boot & render
  out.levels = [];
  for (let i = 0; i < 10; i++) {
    await page.evaluate(idx => { window.__HR.screens.hideAll(); window.__HR.game.startLevel(idx); }, i);
    await step(0.4);
    const info = await page.evaluate(() => {
      const sc = window.__HR.game.state;
      return { id: sc.level.id, env: sc.level.env, lanes: sc.level.lanes, traffic: sc.traffic.items.length,
        features: sc.world.features.length, wanted: sc.police.wanted, palette: !!window.__HR.PALETTES[sc.level.env] };
    });
    out.levels.push(info);
    if ([3, 5, 9].includes(i)) await draw(); await page.screenshot({ path: `p3_level${i + 1}.png` });
  }
  out.savedInStorage = await page.evaluate(() => !!localStorage.getItem('highway_runner_lorry_chase_v1'));
} catch (e) { errors.push('TEST: ' + e.stack); }
console.log(JSON.stringify({ out, errors }, null, 2));
await browser.close();
server.close();
