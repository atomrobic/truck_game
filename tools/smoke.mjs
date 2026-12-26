import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('..');
const PORT = 8765;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(PORT, r));

const errors = [];
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--disable-gpu']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

const out = {};
const step = sec => page.evaluate(s => {
  const sc = window.__HR.game.state, n = Math.round(s / (1 / 60));
  for (let i = 0; i < n && sc.running && !sc.paused; i++) sc.update(0, 1000 / 60, true);
}, sec);
const draw = () => page.evaluate(() => {
  const g = window.__HR.game;
  if (!g.state.level) return;
  g.renderer.render(g.state, 0.016);
  g.overlay.draw(0.016, g.state);
});

try {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__HR && window.__HR.game.ready, { timeout: 15000 });
  await page.evaluate(() => { window.__HR.game.testing = true; });
  out.boot = true;
  await draw(); await page.screenshot({ path: 'shot_title.png' });

  await page.click('#btn-start');
  out.briefVisible = await page.isVisible('#screen-brief');
  await page.click('#btn-go');
  await page.waitForTimeout(150);
  out.hudVisible = await page.isVisible('#hud');
  await draw(); await page.screenshot({ path: 'shot_chase.png' });

  // Drive forward with deterministic simulation steps
  await page.keyboard.down('ArrowUp');
  await step(9);
  out.speedAfterGas = await page.evaluate(() => Math.round(window.__HR.game.state.truck.speed));
  out.distanceAfterGas = await page.evaluate(() => Math.round(window.__HR.game.state.truck.y));
  out.fuelAfterGas = await page.evaluate(() => Math.round(window.__HR.game.state.truck.fuel));
  await page.keyboard.press('h');
  await page.keyboard.press('q');
  await page.keyboard.press('l');
  await page.keyboard.press('p');
  out.switches = await page.evaluate(() => ({
    indicator: window.__HR.input.state.indicator,
    headlights: window.__HR.input.state.headlights,
    wipers: window.__HR.input.state.wipers
  }));
  await page.keyboard.down('ArrowRight');
  await step(1.2);
  await page.keyboard.up('ArrowRight');
  out.headingAfterRight = await page.evaluate(() => +window.__HR.game.state.truck.heading.toFixed(3));
  out.trailerAngle = await page.evaluate(() => +window.__HR.game.state.truck.trailerAngle.toFixed(3));
  out.policeActive = await page.evaluate(() => window.__HR.game.state.police.jeeps.filter(j => j.active).length);
  out.policeDist = await page.evaluate(() => Math.round(window.__HR.game.state.police.policeDist));
  await draw(); await page.screenshot({ path: 'shot_gameplay.png' });

  // camera cycle button
  out.camCycle = await page.evaluate(() => {
    const c = window.__HR.game.state.cam;
    const seq = [];
    for (let i = 0; i < 3; i++) seq.push(c.cycle());
    c.setMode(1);
    return seq;
  });
  // explicit mode screenshots
  await page.evaluate(() => window.__HR.game.state.cam.setMode(0));
  await step(0.25);
  await draw(); await page.screenshot({ path: 'shot_top.png' });
  await page.evaluate(() => window.__HR.game.state.cam.setMode(1));
  await step(0.25);
  await draw(); await page.screenshot({ path: 'shot_cabin.png' });

  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await step(2.5);
  await page.keyboard.up('ArrowDown');
  out.speedAfterBrake = await page.evaluate(() => Math.round(window.__HR.game.state.truck.speed));
  out.trafficCount = await page.evaluate(() => window.__HR.game.state.traffic.items.length);

  // High speed handbrake turn -> skid marks, smoke & trailer swing
  await page.evaluate(() => { window.__HR.game.state.truck.speed = 190; });
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down(' ');
  await step(1.4);
  await page.keyboard.up(' ');
  await page.keyboard.up('ArrowLeft');
  out.skidCount = await page.evaluate(() => window.__HR.game.state.world.skids.length);
  out.trailerSwing = await page.evaluate(() => +Math.abs(window.__HR.game.state.truck.heading - window.__HR.game.state.truck.trailerAngle).toFixed(3));
  await page.keyboard.up('ArrowUp');

  // Test completion / result screen
  await page.evaluate(() => { window.__HR.game.state.truck.y = window.__HR.game.state.level.distance * window.__HR.util.PPM + 10; });
  await step(1.4);
  out.resultVisible = await page.isVisible('#screen-result');
  out.stars = await page.textContent('#result-stars');
  await draw(); await page.screenshot({ path: 'shot_result.png' });
} catch (e) {
  errors.push('TEST: ' + e.stack);
}
console.log(JSON.stringify({ out, errors }, null, 2));
await browser.close();
server.close();
