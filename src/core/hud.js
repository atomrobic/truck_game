/* Highway Runner: Lorry Chase — DOM HUD, minimap & dashboard */
(function (HR) {
  'use strict';

  const $ = id => document.getElementById(id);
  let mini, mctx, spd, sctx, toastTimer = 0;

  function init() {
    mini = $('minimap'); mctx = mini.getContext('2d');
    spd = $('speedo'); sctx = spd.getContext('2d');
  }

  function toast(msg, seconds) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    toastTimer = seconds || 2.2;
  }

  function update(dt, st) {
    const { truck, level, police, traffic, world, elapsed, cam } = st;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $('toast').classList.add('hidden');
    }

    $('level-name').textContent = level.place;
    $('hud').classList.toggle('cabin', cam.mode === 2);
    $('timer').textContent = HR.util.fmtTime(elapsed);
    const left = Math.max(0, Math.ceil(level.distance - truck.y / HR.util.PPM));
    $('distance-left').textContent = left + ' m to ' + (level.id === 9 ? 'PORT GATE' : 'checkpoint');
    $('progress-fill').style.width = HR.util.clamp(truck.y / (level.distance * HR.util.PPM) * 100, 0, 100) + '%';
    $('wanted-stars').textContent = '★'.repeat(police.wanted) + '☆'.repeat(5 - police.wanted);
    $('cam-name').textContent = HR.CFG.CAMERA_MODES[cam.mode];

    setBar('fuel-bar', truck.fuel / truck.maxFuel * 100, '#f6a623');
    setBar('engine-bar', truck.engine, '#7bd389');
    setBar('tyres-bar', truck.tyres, '#9cb4c8');
    setBar('brakes-bar', truck.brakes, '#ff8b6b');
    setBar('cargo-bar', truck.cargo, '#51d98a');
    $('gear-label').textContent = truck.speed < 2 ? 'N' : (truck.gear === 0 ? '1' : String(truck.gear));

    const bw = $('busted-wrap');
    if (police.busted > 0.01) {
      bw.classList.remove('hidden');
      $('busted-fill').style.width = (police.busted * 100).toFixed(1) + '%';
    } else bw.classList.add('hidden');

    drawSpeedo(truck);
    drawMinimap(truck, world, police, traffic, level);
  }

  function setBar(id, pct, color) {
    const el = $(id);
    el.style.width = HR.util.clamp(pct, 0, 100) + '%';
    el.style.background = pct < 22 ? '#ff4054' : color;
  }

  function drawSpeedo(truck) {
    const c = sctx, w = spd.width, h = spd.height;
    c.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h - 6, r = 82;
    const start = Math.PI * 1.08, end = Math.PI * 1.92;
    c.lineWidth = 9; c.strokeStyle = '#1e2836';
    c.beginPath(); c.arc(cx, cy, r, start, end); c.stroke();
    const kmh = truck.speed * 0.36;
    const t = HR.util.clamp(kmh / 100, 0, 1);
    c.strokeStyle = kmh > 82 ? '#ff4054' : '#f6a623';
    c.beginPath(); c.arc(cx, cy, r, start, start + (end - start) * t); c.stroke();
    // ticks
    for (let i = 0; i <= 10; i++) {
      const a = start + (end - start) * (i / 10);
      c.strokeStyle = i % 2 === 0 ? '#d6e2ee' : '#688095';
      c.lineWidth = i % 2 === 0 ? 2 : 1;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      c.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      c.stroke();
    }
    // needle
    const na = start + (end - start) * t;
    c.strokeStyle = '#ff4d5e'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14)); c.stroke();
    c.fillStyle = '#e6edf5'; c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fill();
    c.font = 'bold 30px Segoe UI, sans-serif'; c.textAlign = 'center';
    c.fillStyle = '#fff'; c.fillText(Math.round(kmh), cx, cy - 34);
    c.font = 'bold 9px Segoe UI, sans-serif'; c.fillStyle = '#8da2b8';
    c.fillText('KM/H', cx, cy - 20);
  }

  function drawMinimap(truck, world, police, traffic, level) {
    const c = mctx, w = mini.width, h = mini.height;
    c.clearRect(0, 0, w, h);
    const scaleX = 0.095, scaleY = 0.115, anchorY = 128;
    const mx = wx => w / 2 + (wx - truck.x) * scaleX;
    const my = wy => anchorY - (wy - truck.y) * scaleY;

    // road ribbon
    c.beginPath();
    for (let wy = truck.y - 350; wy <= truck.y + 1400; wy += 40) {
      const x = mx(world.roadCenter(wy) - world.roadHalf());
      const y = my(wy);
      if (wy === truck.y - 350) c.moveTo(x, y); else c.lineTo(x, y);
    }
    for (let wy = truck.y + 1400; wy >= truck.y - 350; wy -= 40) {
      c.lineTo(mx(world.roadCenter(wy) + world.roadHalf()), my(wy));
    }
    c.closePath(); c.fillStyle = '#2a3441'; c.fill();
    c.strokeStyle = '#68798c'; c.lineWidth = 1; c.stroke();

    // center line
    c.strokeStyle = '#d5c48f'; c.lineWidth = 0.8; c.setLineDash([4, 5]);
    c.beginPath();
    for (let wy = truck.y - 350; wy <= truck.y + 1400; wy += 40) {
      const x = mx(world.roadCenter(wy)), y = my(wy);
      if (wy === truck.y - 350) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke(); c.setLineDash([]);

    // escape features
    for (const f of world.features) {
      const y = my(f.y), y2 = my(f.y + f.len);
      if (y2 > h - 12 || y < 0) continue;
      c.fillStyle = f.type === 'hideout' ? '#51d98a' : (f.type === 'tunnel' ? '#7e8ea0' : '#84c9a0');
      c.fillRect(w / 2 + (f.side > 0 ? 14 : -20), y - 3, 6, Math.max(4, y - y2));
    }
    // traffic
    c.fillStyle = '#9bb0c4';
    for (const v of traffic.items) {
      const x = mx(v.x), y = my(v.y);
      if (y < 0 || y > h - 12) continue;
      c.fillRect(x - 1.5, y - 2, 3, 4);
    }
    // police
    for (const j of police.jeeps) {
      if (!j.active) continue;
      const x = mx(j.x), y = my(j.y);
      if (y < 0 || y > h - 12) continue;
      c.fillStyle = '#ff3b4e'; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3b9dff'; c.fillRect(x - 1, y - 1, 2, 2);
    }
    // helicopter blip
    if (police.heli) {
      const hx = mx(police.heli.x), hy = my(police.heli.y);
      if (hy > 0 && hy < h - 12) {
        c.strokeStyle = '#ffe08a'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(hx, hy, 5, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(hx - 7, hy); c.lineTo(hx + 7, hy); c.stroke();
      }
    }
    // truck arrow
    c.save(); c.translate(w / 2, anchorY); c.rotate(truck.heading);
    c.fillStyle = '#f6a623';
    c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6); c.closePath(); c.fill();
    c.restore();
  }

  HR.hud = { init, update, toast };
})(window.HR);
