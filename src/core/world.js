/* Highway Runner: Lorry Chase — road, parallax scenery, decals, particles & weather */
(function (HR) {
  'use strict';

  const CFG = HR.CFG, clamp = HR.util.clamp, lerp = HR.util.lerp;
  const NOISE = HR.util.noise1;
  const hex = c => Phaser.Display.Color.HexStringToColor(c).color;

  class SpritePool {
    constructor(scene, startDepth) {
      this.scene = scene;
      this.items = [];
      this.cursor = 0;
      this.startDepth = startDepth || 1000;
    }
    begin() { this.cursor = 0; }
    get(key, x, y, scale, rotation, alpha, depth, originY, scaleY) {
      let s = this.items[this.cursor];
      if (!s) {
        s = this.scene.add.image(0, 0, key);
        s.setOrigin(0.5, originY == null ? 0.5 : originY);
        this.items.push(s);
      }
      s.setTexture(key);
      s.setPosition(x, y);
      s.setScale(scale, scaleY == null ? scale : scaleY);
      s.setRotation(rotation || 0);
      s.setAlpha(alpha == null ? 1 : alpha);
      s.setDepth(this.startDepth + (depth || 0));
      s.setVisible(true);
      s.setOrigin(0.5, originY == null ? 0.5 : originY);
      this.cursor++;
      return s;
    }
    end() {
      for (let i = this.cursor; i < this.items.length; i++) this.items[i].setVisible(false);
    }
  }

  class World {
    constructor(scene) {
      this.scene = scene;
      if (scene) {
        this.gfxRoad = scene.add.graphics().setDepth(0);
        this.gfxDecal = scene.add.graphics().setDepth(20);
        this.gfxFx = scene.add.graphics().setDepth(900);
        this.props = new SpritePool(scene, 100);
      }
      this.skids = [];
      this.particles = [];
      this.rainDrops = [];
      for (let i = 0; i < 190; i++) this.rainDrops.push({ x: Math.random() * CFG.W, y: Math.random() * CFG.H, len: 14 + Math.random() * 24, sp: 520 + Math.random() * 280 });
      this.seed = 11;
      this.curveAmp = 140;
      this.level = HR.LEVELS[0];
    }

    configure(level) {
      this.level = level;
      this.seed = 101 + level.id * 37;
      this.curveAmp = level.env === 'ghat' ? 340 : (level.env === 'town' || level.env === 'market' ? 95 : 190);
      this.skids = [];
      this.particles = [];
      this.features = [];
      let y = 680;
      let idx = 0;
      const target = level.distance * HR.util.PPM + 600;
      while (y < target) {
        const h = HR.util.noise1(idx * 4.3, this.seed + 91);
        const types = ['hideout', 'sideroad', 'tunnel'];
        const type = types[(idx + (this.level.id % 2)) % 3];
        this.features.push({
          type, y, len: type === 'tunnel' ? 430 : 280,
          side: h > 0 ? 1 : -1, used: false
        });
        y += 1150 + Math.abs(h) * 420;
        idx++;
      }
    }

    roadCenter(y) {
      const s = this.seed;
      const f = 0.00042;
      return (NOISE(y * f, s) * 0.7 + NOISE(y * f * 2.3, s + 9) * 0.3) * this.curveAmp;
    }
    roadElevation(y) {
      if (y <= 0) return 0;
      const env = this.level ? this.level.env : 'town';
      const amp = env === 'ghat' ? 145 : (env === 'bridge' ? 68 : (env === 'town' || env === 'market' || env === 'city' || env === 'toll' ? 20 : 48));
      const ramp = clamp(y / 380, 0, 1);
      const s = this.seed + 313;
      const n = NOISE(y * 0.00036, s) * 0.7 + NOISE(y * 0.0009, s + 17) * 0.3;
      return n * amp * ramp * ramp;
    }
    roadSlope(y) {
      return (this.roadElevation(y + 40) - this.roadElevation(y - 40)) / 80;
    }
    roadHalf() { return (this.level.lanes * CFG.LANE) / 2 + CFG.SHOULDER; }
    laneX(lane) {
      const n = this.level.lanes;
      return (lane - (n - 1) / 2) * CFG.LANE;
    }

    addSkid(x1, y1, x2, y2, alpha) {
      this.skids.push({ x1, y1, x2, y2, alpha: alpha || 0.4 });
      if (this.skids.length > 360) this.skids.shift();
    }
    addParticle(x, y, vx, vy, life, size, color, kind) {
      if (this.particles.length > 220) this.particles.shift();
      this.particles.push({ x, y, vx, vy, life, max: life, size, color, kind: kind || 'smoke' });
    }
    burstSmoke(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        this.addParticle(x + HR.util.rand(-24, 24), y + HR.util.rand(-20, 20),
          HR.util.rand(-45, 45), HR.util.rand(-20, 40), HR.util.rand(0.5, 1.3),
          HR.util.rand(8, 22), color || '#9aa6b2', 'smoke');
      }
    }
    burstSparks(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.addParticle(x, y, HR.util.rand(-140, 140), HR.util.rand(-120, 140),
          HR.util.rand(0.25, 0.55), HR.util.rand(2, 5), i % 2 ? '#ffd36e' : '#ff8b3d', 'spark');
      }
    }

    update(dt, truck) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'smoke') { p.vx *= 0.97; p.vy *= 0.97; p.size += dt * 18; }
        else p.vy += 180 * dt;
      }
      if (this.skids.length > 300 && Math.random() < 0.1) this.skids.shift();
      const rain = this.level.rain || 0;
      if (rain > 0) {
        for (const d of this.rainDrops) {
          d.y += d.sp * dt * (0.6 + rain * 0.6);
          d.x -= d.sp * dt * 0.18;
          if (d.y > CFG.H) { d.y = -20; d.x = Math.random() * (CFG.W + 200); }
          if (d.x < -40) d.x = CFG.W + 40;
        }
      }
    }

    draw(gfx, cam, level, truck, traffic) {
      const pal = HR.PALETTES[level.env];
      const mode = cam.mode;
      const g = this.gfxRoad;
      g.clear();
      this.gfxDecal.clear();
      this.props.begin();

      const ahead = cam.visibleAhead();
      const behind = cam.visibleBehind();
      const y0 = Math.floor((cam.camY - behind) / 46) * 46;
      const y1 = cam.camY + ahead;
      const half = this.roadHalf();

      // --- Background sky / hills / ground base ---
      if (mode === 0) {
        g.fillStyle(hex(pal.ground), 1);
        g.fillRect(0, 0, CFG.W, CFG.H);
        // subtle field bands
        g.fillStyle(hex(pal.groundAlt), 0.45);
        for (let i = -8; i < 22; i++) {
          const y = (i * 90 - (cam.camY % 90));
          g.fillRect(0, y, CFG.W, 30);
        }
      } else {
        // sky gradient bands
        const horizon = Math.max(0, cam.horizon - cam.shakeY);
        const bands = 12;
        const cTop = Phaser.Display.Color.HexStringToColor(pal.skyTop);
        const cBot = Phaser.Display.Color.HexStringToColor(pal.skyBot);
        for (let i = 0; i < bands; i++) {
          const t = i / (bands - 1);
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(cTop, cBot, 1, t);
          g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
          g.fillRect(0, horizon * (i / bands), CFG.W, horizon / bands + 2);
        }
        // parallax hill layers
        this.drawHills(g, horizon, pal.hillFar, cam.camX * 0.04 + cam.camY * 0.006, 55, 0.0009, 7);
        this.drawHills(g, horizon + 8, pal.hillNear, cam.camX * 0.10 + cam.camY * 0.012, 34, 0.0016, 23);
        // ground below horizon
        g.fillStyle(hex(pal.ground), 1);
        g.fillRect(0, horizon, CFG.W, CFG.H - horizon);
        for (let k = 0; k < 14; k++) {
          const wy = Math.floor((cam.camY + k * 240) / 240) * 240;
          const p1 = cam.project(this.roadCenter(wy) - half - 900, wy);
          const p2 = cam.project(this.roadCenter(wy + 120) - half - 900, wy + 120);
          if (p1.visible || p2.visible) {
            g.fillStyle(hex(pal.groundAlt), 0.22);
            g.fillRect(0, p1.y, CFG.W, Math.max(2, p2.y - p1.y));
          }
        }
      }

      // --- Road strips (far to near) ---
      const step = 46;
      for (let y = y1; y >= y0; y -= step) {
        const ya = y - step, yb = y;
        const ca = this.roadCenter(ya), cb = this.roadCenter(yb);
        const A = cam.project(ca - half - 28, ya), B = cam.project(ca + half + 28, ya);
        const C = cam.project(cb + half + 28, yb), D = cam.project(cb - half - 28, yb);
        if (B.y < -30 || D.y > CFG.H + 30) continue;

        // gravel shoulder with subtle alternating tone
        g.fillStyle(hex(Math.floor(y / step) % 2 ? pal.roadEdge : pal.groundAlt), 1);
        g.fillPoints([A, B, C, D], true);

        const A2 = cam.project(ca - half, ya), B2 = cam.project(ca + half, ya);
        const C2 = cam.project(cb + half, yb), D2 = cam.project(cb - half, yb);
        const shade = (Math.floor(y / step) % 2) ? 0.035 : 0;
        g.fillStyle(hex(pal.road), 1 - shade);
        g.fillPoints([A2, B2, C2, D2], true);

        // worn wheel tracks & asphalt grain on nearby strips
        const near = y < cam.camY + 1400;
        if (near) {
          for (let l = 0; l < level.lanes; l++) {
            const lx = -half + CFG.SHOULDER + l * CFG.LANE + CFG.LANE * 0.5;
            for (const off of [-36, 36]) {
              const t1 = cam.project(ca + lx + off - 14, ya), t2 = cam.project(ca + lx + off + 14, ya);
              const t3 = cam.project(cb + lx + off + 14, yb), t4 = cam.project(cb + lx + off - 14, yb);
              g.fillStyle(0x0e1218, 0.13);
              g.fillPoints([t1, t2, t3, t4], true);
            }
          }
          // tar patch / texture variation
          const h = HR.util.noise1(y * 0.031, this.seed + 7);
          if (h > 0.45) {
            const px = ca + h * 120;
            const q1 = cam.project(px - 26, ya), q2 = cam.project(px + 26, ya);
            const q3 = cam.project(cb + h * 120 + 26, yb), q4 = cam.project(cb + h * 120 - 26, yb);
            g.fillStyle(0x1a2027, 0.22); g.fillPoints([q1, q2, q3, q4], true);
          }
        }

        // kerb stones
        const kerb = Math.floor(y / step) % 2 ? '#b8ae97' : '#8e8573';
        this.quadLine(g, cam, ca - half - 1, ya, cb - half - 1, yb, 3.2, kerb, 0.8);
        this.quadLine(g, cam, ca + half + 1, ya, cb + half + 1, yb, 3.2, kerb, 0.8);
        // edge lines
        this.quadLine(g, cam, ca - half + 7, ya, cb - half + 7, yb, 2.6, '#e9e0c4', 0.63);
        this.quadLine(g, cam, ca + half - 7, ya, cb + half - 7, yb, 2.6, '#e9e0c4', 0.63);

        // dashed lane dividers
        if (Math.floor(y / step) % 3 === 0) {
          for (let l = 1; l < level.lanes; l++) {
            const lx = -half + l * CFG.LANE + CFG.SHOULDER;
            this.quadLine(g, cam, ca + lx, ya, cb + lx, yb, 2.4, pal.lane, 0.78);
          }
        }
        // ghat/bridge guardrails
        if (level.env === 'ghat' || level.env === 'bridge') {
          this.quadLine(g, cam, ca - half - 26, ya, cb - half - 26, yb, 4, '#b6afa0', 0.9);
          this.quadLine(g, cam, ca + half + 26, ya, cb + half + 26, yb, 4, '#b6afa0', 0.9);
        }
      }

      // Atmospheric haze blending distant road into horizon
      if (mode !== 0) {
        for (let i = 0; i < 6; i++) {
          const a = 0.20 * (1 - i / 6);
          g.fillStyle(hex(pal.fog), a);
          g.fillRect(0, cam.horizon + i * 15, CFG.W, 16);
        }
      }

      // --- Escape features: side roads, tunnels, fuel-station hideouts ---
      const featureSprites = [];
      for (const f of this.features) {
        if (f.y + f.len < y0 - 100 || f.y > y1) continue;
        const rc = this.roadCenter(f.y), rc2 = this.roadCenter(f.y + f.len);
        const half = this.roadHalf();
        if (f.type === 'sideroad') {
          const s = f.side;
          const a = cam.project(rc + s * (half - 10), f.y);
          const b = cam.project(rc + s * (half + 260), f.y + 30);
          const c = cam.project(rc2 + s * (half + 260), f.y + f.len);
          const d = cam.project(rc2 + s * (half - 10), f.y + f.len - 20);
          if (a.visible || b.visible) {
            g.fillStyle(hex('#2d333c'), 1); g.fillPoints([a, b, c, d], true);
            g.lineStyle(2, hex('#d8c58c'), 0.55);
            g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(c.x, c.y); g.strokePath();
          }
          featureSprites.push({ x: rc + s * (half + 46), y: f.y + 10, kind: 'exit_sign' });
        } else if (f.type === 'tunnel') {
          const pA = cam.project(rc - half - 24, f.y), pB = cam.project(rc + half + 24, f.y);
          const pC = cam.project(rc2 + half + 24, f.y + f.len), pD = cam.project(rc2 - half - 24, f.y + f.len);
          g.fillStyle(0x0b1018, 0.84);
          g.fillPoints([pA, pB, pC, pD], true);
          // tunnel side walls
          for (const side of [-1, 1]) {
            const w1 = cam.project(rc + side * (half + 24), f.y);
            const w2 = cam.project(rc + side * (half + 52), f.y);
            const w3 = cam.project(rc2 + side * (half + 52), f.y + f.len);
            const w4 = cam.project(rc2 + side * (half + 24), f.y + f.len);
            g.fillStyle(hex('#626c76'), 0.92); g.fillPoints([w1, w2, w3, w4], true);
          }
          // portal arch at entrance
          const pp = cam.project(rc, f.y);
          if (pp.visible) {
            const key = 'tunnel_portal';
            this.props.get(key, pp.x, pp.y, pp.scale / HR.art.S * 1.05, 0, 1, 200000 - f.y + 3, 1);
          }
        } else if (f.type === 'hideout') {
          featureSprites.push({ x: rc + f.side * (half + 110), y: f.y + f.len * 0.5, kind: 'hideout' });
        }
      }

      // --- Skid marks ---
      const dg = this.gfxDecal;
      for (const s of this.skids) {
        if (s.y1 < y0 - 100 || s.y1 > y1 + 100) continue;
        const p1 = cam.project(s.x1, s.y1), p2 = cam.project(s.x2, s.y2);
        if (!p1.visible && !p2.visible) continue;
        dg.lineStyle(Math.max(1, 6 * p1.scale), 0x101317, s.alpha);
        dg.beginPath(); dg.moveTo(p1.x, p1.y); dg.lineTo(p2.x, p2.y); dg.strokePath();
      }

      // --- Roadside props (sorted far to near by y) ---
      const propStep = 220;
      const pi0 = Math.floor((cam.camY - behind) / propStep);
      const pi1 = Math.ceil((cam.camY + ahead) / propStep);
      const drawList = [];
      for (let i = pi0; i <= pi1; i++) {
        const y = i * propStep;
        const rc = this.roadCenter(y);
        for (let side = -1; side <= 1; side += 2) {
          const h = HR.util.noise1(i * 3.7 + side * 51.3, this.seed);
          if (h < -0.18) continue;
          const off = half + 62 + (h + 1) * 72;
          const x = rc + side * off;
          const kind = this.pickProp(i, side, level);
          drawList.push({ x, y, kind, side });
        }
      }
      for (const f of featureSprites) {
        drawList.push({ x: f.x, y: f.y, kind: f.kind === 'hideout'
          ? { top: 'hideout_top', side: 'hideout_side' }
          : { top: 'exit_sign', side: 'exit_sign' } });
      }
      drawList.sort((a, b) => b.y - a.y);
      for (const p of drawList) {
        const pr = cam.project(p.x, p.y);
        if (!pr.visible || pr.scale < 0.04) continue;
        const key = mode === 0 ? p.kind.top : p.kind.side;
        const sc = pr.scale / HR.art.S;
        this.props.get(key, pr.x, pr.y, sc, 0, clamp(pr.scale * 1.35, 0.25, 1),
          200000 - p.y, mode === 0 ? 0.5 : 1);
      }
      this.props.end();

      // --- Particles & effects ---
      const fx = this.gfxFx;
      fx.clear();
      for (const p of this.particles) {
        const pr = cam.project(p.x, p.y);
        if (!pr.visible) continue;
        const a = clamp(p.life / p.max, 0, 1);
        if (p.kind === 'smoke') {
          fx.fillStyle(Phaser.Display.Color.HexStringToColor(p.color).color, a * 0.42);
          fx.fillCircle(pr.x, pr.y - p.size * pr.scale * 0.5, Math.max(1, p.size * pr.scale));
        } else {
          fx.fillStyle(0xffc052, a);
          fx.fillCircle(pr.x, pr.y, Math.max(1, p.size * pr.scale));
        }
      }

      // Night tint + headlight cone
      const night = pal.night || 0;
      if (night > 0.02) {
        fx.fillStyle(0x050b18, night * 0.72);
        fx.fillRect(0, 0, CFG.W, CFG.H);
        if (truck.headlights) {
          const tp = cam.project(truck.x, truck.y + 80);
          const far = cam.project(truck.x, truck.y + (mode === 0 ? 420 : 1100));
          const spread = (mode === 0 ? 150 : 240) * far.scale;
          fx.fillStyle(0xffe9a8, 0.13 * night + 0.06);
          fx.fillPoints([
            { x: tp.x - 34 * tp.scale, y: tp.y },
            { x: tp.x + 34 * tp.scale, y: tp.y },
            { x: far.x + spread, y: far.y },
            { x: far.x - spread, y: far.y }
          ], true);
        }
      }

      // Wet road sheen & reflected vehicle lamps
      if (level.rain > 0) {
        fx.lineStyle(2, 0xa9c4d4, 0.10 + level.rain * 0.10);
        fx.beginPath();
        for (let i = 0; i < 26; i++) {
          const wy = cam.camY + 40 + i * 70;
          const p1 = cam.project(this.roadCenter(wy) - half * 0.75, wy);
          const p2 = cam.project(this.roadCenter(wy) + half * 0.75, wy);
          if (p1.y < cam.horizon || p1.y > CFG.H) continue;
          fx.moveTo(p1.x + (i * 37) % 60, p1.y);
          fx.lineTo(p2.x - (i * 53) % 60, p1.y + 1);
        }
        fx.strokePath();
        if (traffic) {
          for (const v of traffic.items) {
            const p = cam.project(v.x, v.y);
            if (!p.visible || p.y < cam.horizon + 10 || p.y > CFG.H) continue;
            const len = 36 * p.scale;
            fx.fillStyle(0xff2c3a, 0.10 + level.rain * 0.08);
            fx.fillRect(p.x - 22 * p.scale, p.y, 14 * p.scale, len);
            fx.fillRect(p.x + 8 * p.scale, p.y, 14 * p.scale, len);
          }
        }
      }

      // Bridge water shimmer
      if (level.env === 'bridge' && mode !== 0) {
        fx.lineStyle(2, 0xd9eef5, 0.18);
        fx.beginPath();
        for (let i = 0; i < 24; i++) {
          const sy = cam.horizon + 20 + ((i * 37 + (cam.camY * 0.2) % 37));
          const sx = (i * 193 + cam.camX * 0.3) % CFG.W;
          if (sx < CFG.W * 0.24 || sx > CFG.W * 0.76) { fx.moveTo(sx, sy); fx.lineTo(sx + 28, sy); }
        }
        fx.strokePath();
      }

      // Rain streaks & occasional monsoon lightning
      if (level.rain > 0) {
        fx.lineStyle(1.8, 0xd8edf8, 0.28 + level.rain * 0.34);
        fx.beginPath();
        for (const d of this.rainDrops) { fx.moveTo(d.x, d.y); fx.lineTo(d.x - d.len * 0.2, d.y + d.len); }
        fx.strokePath();
        if (level.rain > 0.6) {
          this.lightning = (this.lightning || 0) - 0.016;
          if (this.lightning <= 0 && Math.random() < 0.0018) this.lightning = 0.18;
          if (this.lightning > 0) { fx.fillStyle(0xe8f4ff, this.lightning * 2.2); fx.fillRect(0, 0, CFG.W, CFG.H); }
        }
      }

      // Cinematic letterbox
      if (mode === 3) {
        fx.fillStyle(0x05070b, 0.92);
        fx.fillRect(0, 0, CFG.W, 46);
        fx.fillRect(0, CFG.H - 46, CFG.W, 46);
      }

      // Subtle lens vignette
      for (let i = 0; i < 3; i++) {
        fx.lineStyle(34, 0x05080e, 0.045);
        fx.strokeRect(-18 + i * 4, -18 + i * 4, CFG.W + 36 - i * 8, CFG.H + 36 - i * 8);
      }
    }

    drawHills(g, horizon, color, offset, height, freq, seed) {
      const c = Phaser.Display.Color.HexStringToColor(color).color;
      g.fillStyle(c, 1);
      g.beginPath();
      g.moveTo(0, horizon + 6);
      for (let sx = 0; sx <= CFG.W; sx += 24) {
        const n = NOISE((sx + offset) * freq, seed) * 0.5 + NOISE((sx + offset) * freq * 2.7, seed + 3) * 0.25 + 0.5;
        g.lineTo(sx, horizon - n * height);
      }
      g.lineTo(CFG.W, horizon + 6);
      g.closePath();
      g.fillPath();
    }

    quadLine(g, cam, x1, y1, x2, y2, width, color, alpha) {
      const p1 = cam.project(x1, y1), p2 = cam.project(x2, y2);
      if (!p1.visible && !p2.visible) return;
      g.lineStyle(Math.max(0.8, width * Math.min(1.6, p1.scale)), Phaser.Display.Color.HexStringToColor(color).color, alpha);
      g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.strokePath();
    }

    pickProp(i, side, level) {
      const h = HR.util.noise1(i * 7.1 + side * 19, this.seed + 55);
      const env = level.env;
      if (env === 'toll') {
        if (h > -0.2) return { top: 'shop_top', side: 'toll_booth' };
        return { top: 'tree_top', side: 'lamp_side' };
      }
      if (env === 'port') {
        if (h > 0.25) return { top: 'shop_top', side: 'crane_side' };
        if (h > -0.2) return { top: 'shop_top', side: 'lamp_side' };
        return { top: 'tree_top', side: 'tree_side' };
      }
      if (env === 'ghat') {
        if (h > 0.2) return { top: 'tree_top', side: 'cliff_side' };
        if (h > -0.2) return { top: 'palm_top', side: 'palm_side' };
        return { top: 'tree_top', side: 'tree_side' };
      }
      if (env === 'town' || env === 'market' || env === 'city') {
        if (h > 0.42) return { top: 'shop_top', side: 'shop_side' };
        if (h > 0.05) return { top: 'tree_top', side: 'lamp_side' };
        return { top: 'palm_top', side: 'palm_side' };
      }
      if (h > 0.35) return { top: 'tree_top', side: 'tree_side' };
      if (h > -0.1) return { top: 'palm_top', side: 'palm_side' };
      return { top: 'tree_top', side: 'lamp_side' };
    }
  }

  HR.SpritePool = SpritePool;
  HR.World = World;
})(window.HR);
