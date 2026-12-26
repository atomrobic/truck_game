/* Highway Runner: Lorry Chase — cabin dashboard, mirrors, wipers & cinematic bars over 3D view */
(function (HR) {
  'use strict';

  const W = HR.CFG.W, H = HR.CFG.H, clamp = HR.util.clamp;

  class CabinOverlay {
    constructor(parent) {
      const c = document.createElement('canvas');
      c.id = 'cabin-overlay';
      c.width = W; c.height = H;
      c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
      parent.appendChild(c);
      this.ctx = c.getContext('2d');
      this.wiperPhase = 0;
      this.drops = [];
      for (let i = 0; i < 48; i++) this.drops.push({ x: 190 + Math.random() * 900, y: 70 + Math.random() * 470, r: 1.5 + Math.random() * 3 });
    }

    draw(dt, state) {
      const c = this.ctx, { cam, truck, police, level } = state;
      c.clearRect(0, 0, W, H);
      const rain = level.rain || 0;
      const wipersOn = truck.wipers || rain > 0.5;
      if (wipersOn) this.wiperPhase += dt * (rain > 0.5 ? 5.2 : 3.6);
      const sweep = Math.sin(this.wiperPhase);

      if (cam.mode === 2) {
        // Rain on glass
        if (rain > 0.05) {
          c.fillStyle = 'rgba(207,230,245,' + (0.2 + rain * 0.22) + ')';
          for (const d of this.drops) {
            d.y += dt * (40 + rain * 90);
            if (d.y > 550) { d.y = 70; d.x = 190 + Math.random() * 900; }
            c.beginPath(); c.arc(d.x, d.y, d.r, 0, Math.PI * 2); c.fill();
          }
        }
        // Wiper blades
        if (wipersOn) {
          c.strokeStyle = 'rgba(10,14,19,.9)'; c.lineWidth = 5;
          for (const base of [430, 850]) {
            const a = -2.25 + sweep * 0.85;
            c.beginPath(); c.moveTo(base, 555);
            c.lineTo(base + Math.cos(a) * 320, 555 + Math.sin(a) * 320);
            c.stroke();
          }
        }
        // Windshield pillars & header
        c.fillStyle = '#0b0f15';
        c.fillRect(0, 0, W, 62);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 0); c.lineTo(230, H); c.lineTo(0, H); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(W - 150, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(W - 230, H); c.closePath(); c.fill();
        c.fillStyle = 'rgba(10,20,32,.22)'; c.fillRect(150, 62, W - 300, 36);

        this.drawMirror(168, 76, 175, 74, truck, police);
        this.drawMirror(W - 343, 76, 175, 74, truck, police);

        // Dashboard
        c.fillStyle = '#11161e';
        c.beginPath();
        c.moveTo(180, 568);
        c.quadraticCurveTo(W / 2, 522, W - 180, 568);
        c.lineTo(W - 120, H); c.lineTo(120, H); c.closePath(); c.fill();
        c.strokeStyle = '#2a3442'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(180, 568); c.quadraticCurveTo(W / 2, 522, W - 180, 568); c.stroke();
        c.fillStyle = 'rgba(141,81,29,.72)'; c.fillRect(210, 596, W - 420, 5);

        c.fillStyle = '#080c12';
        this.roundRect(470, 588, 340, 108, 12); c.fill();
        c.strokeStyle = '#354355'; c.lineWidth = 2; this.roundRect(470, 588, 340, 108, 12); c.stroke();
        this.gauge(560, 668, clamp(truck.speed * 0.36 / 100, 0, 1), Math.round(truck.speed * 0.36), 'KM/H');
        this.gauge(720, 668, truck.rpm, Math.round(truck.rpm * 100) + '%', 'LOAD');
        const blink = Math.floor(truck.indBlink * 2.2) % 2 === 0;
        if (truck.indicator === -1 && blink) { c.fillStyle = '#ffb226'; c.beginPath(); c.moveTo(495, 620); c.lineTo(515, 610); c.lineTo(515, 630); c.fill(); }
        if (truck.indicator === 1 && blink) { c.fillStyle = '#ffb226'; c.beginPath(); c.moveTo(785, 620); c.lineTo(765, 610); c.lineTo(765, 630); c.fill(); }
        if (truck.braking) { c.fillStyle = '#ff3340'; c.beginPath(); c.arc(640, 608, 6, 0, Math.PI * 2); c.fill(); }

        // Steering wheel
        const cx = 360, cy = 700, r = 122;
        c.save(); c.translate(cx, cy); c.rotate(truck.steer * 1.9);
        c.strokeStyle = '#1e2631'; c.lineWidth = 22;
        c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#3e4c5c'; c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, r + 11, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#283341'; c.lineWidth = 15;
        for (const a of [Math.PI / 2, -Math.PI / 6, Math.PI * 7 / 6]) {
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); c.stroke();
        }
        c.fillStyle = '#1b232e'; c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f6a623'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('HR', 0, 5);
        c.restore();

        // Gear readout
        c.fillStyle = '#080c12'; this.roundRect(850, 600, 180, 92, 8); c.fill();
        c.fillStyle = '#f6a623'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
        c.fillText(truck.speed < 2 ? 'N' : String(truck.gear || 1), 940, 650);
        c.fillStyle = '#93a3b8'; c.font = 'bold 10px sans-serif'; c.fillText('GEAR', 940, 672);
        if (truck.fuel < 20) {
          c.fillStyle = '#ff4054'; c.beginPath(); c.arc(995, 616, 5, 0, Math.PI * 2); c.fill();
        }
      }

      if (cam.mode === 3) {
        c.fillStyle = 'rgba(5,7,11,.92)';
        c.fillRect(0, 0, W, 46); c.fillRect(0, H - 46, W, 46);
      }
    }

    roundRect(x, y, w, h, r) {
      const c = this.ctx;
      c.beginPath(); c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r); c.closePath();
    }
    gauge(x, y, val, text, label) {
      const c = this.ctx, s = Math.PI * 0.78, e = Math.PI * 2.22;
      c.lineWidth = 6; c.strokeStyle = '#263342';
      c.beginPath(); c.arc(x, y, 40, s, e); c.stroke();
      c.strokeStyle = val > 0.82 ? '#ff4054' : '#f6a623';
      c.beginPath(); c.arc(x, y, 40, s, s + (e - s) * val); c.stroke();
      const a = s + (e - s) * val;
      c.strokeStyle = '#ff4d5e'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); c.stroke();
      c.fillStyle = '#eef2f7'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center';
      c.fillText(text, x, y - 14);
      c.fillStyle = '#8fa3b8'; c.font = 'bold 7px sans-serif'; c.fillText(label, x, y - 3);
    }
    drawMirror(x, y, w, h, truck, police) {
      const c = this.ctx;
      c.fillStyle = '#2b3440'; this.roundRect(x - 5, y - 5, w + 10, h + 10, 8); c.fill();
      c.fillStyle = '#18242f'; this.roundRect(x, y, w, h, 5); c.fill();
      c.fillStyle = '#3c4a3d'; c.fillRect(x + 2, y + 2, w - 4, h - 4);
      const cx = x + w / 2;
      c.fillStyle = '#323840';
      c.beginPath(); c.moveTo(cx - 14, y + h); c.lineTo(cx + 14, y + h);
      c.lineTo(cx + 48, y + 16); c.lineTo(cx - 48, y + 16); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(216,200,149,.5)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(cx, y + h); c.lineTo(cx, y + 16); c.stroke();
      for (const j of police.jeeps) {
        if (!j.active || j.y > truck.y - 30) continue;
        const dy = truck.y - j.y;
        if (dy > 700) continue;
        const t = 1 - dy / 700;
        const px = cx + (j.x - truck.x) * 0.09 * t;
        const py = y + h - 6 - t * (h - 22);
        const sz = 3 + t * 9;
        c.fillStyle = '#e6eef5'; c.fillRect(px - sz / 2, py - sz, sz, sz);
        c.fillStyle = Math.floor(police.sirenFlash) % 2 ? '#ff3044' : '#2d90ff';
        c.beginPath(); c.arc(px, py - sz, sz * 0.32, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x + 3, y + 3, w - 6, h * 0.35);
    }
  }

  HR.CabinOverlay = CabinOverlay;
})(window.HR);
