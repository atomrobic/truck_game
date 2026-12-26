/* Highway Runner: Lorry Chase — projection & camera rig (top-down / chase / cabin / cinematic) */
(function (HR) {
  'use strict';

  const W = HR.CFG.W, H = HR.CFG.H;
  const damp = HR.util.damp;

  const CFG_MODES = {
    top:   { zoom: 0.72, anchorY: 360, back: 40 },
    chase: { horizon: 140, fx: 440, K: 120540, z0: 100, back: 430 },
    cabin: { horizon: 248, fx: 430, K: 63000, z0: 60, back: 10 },
    cinema:{ horizon: 140, fx: 440, K: 120540, z0: 100, back: 430, zoom: 1.26 }
  };

  class CameraRig {
    constructor() {
      this.mode = 1;            // 0 TOP, 1 CHASE, 2 CABIN, 3 CINEMA
      this.prevMode = 1;
      this.camX = 0; this.camY = 0;
      this.shake = 0;
      this.shakeX = 0; this.shakeY = 0;
      this.cinemaTimer = 0;
      this.horizon = 140;
    }

    setMode(m) {
      if (m === 3) {
        if (this.mode !== 3) this.prevMode = this.mode;
        this.mode = 3;
      } else {
        this.mode = m;
        this.prevMode = m;
      }
    }
    cycle() {
      const base = this.mode === 3 ? this.prevMode : this.mode;
      this.setMode((base + 1) % 3);
      return this.mode;
    }

    triggerCinematic(duration) {
      if (this.mode === 2) return;
      this.prevMode = this.mode === 3 ? this.prevMode : this.mode;
      this.mode = 3;
      this.cinemaTimer = Math.max(this.cinemaTimer, duration || 1.15);
    }

    addShake(v) { this.shake = Math.min(26, this.shake + v); }

    update(dt, truck, roadCenterFn) {
      const targetX = this.mode === 2
        ? truck.x - 22
        : HR.util.lerp(truck.x, roadCenterFn(truck.y), this.mode === 0 ? 0.42 : 0.55);
      const back = this.mode === 0 ? CFG_MODES.top.back
        : (this.mode === 2 ? CFG_MODES.cabin.back : CFG_MODES.chase.back);
      const targetY = truck.y - back;
      this.camX = damp(this.camX, targetX, 5.5, dt);
      this.camY = damp(this.camY, targetY, 7.5, dt);

      if (this.mode === 3 && this.cinemaTimer > 0) {
        this.cinemaTimer -= dt;
        if (this.cinemaTimer <= 0) this.mode = this.prevMode;
      }
      this.horizon = this.mode === 2 ? CFG_MODES.cabin.horizon : CFG_MODES.chase.horizon;

      this.shake = damp(this.shake, 0, 7, dt);
      this.shakeX = (Math.random() * 2 - 1) * this.shake;
      this.shakeY = (Math.random() * 2 - 1) * this.shake;
    }

    project(wx, wy) {
      const dx0 = wx - this.camX;
      const dy0 = wy - this.camY;
      let rx = dx0, ry = dy0, x, y, scale;

      if (this.mode === 0) {
        const m = CFG_MODES.top;
        x = W / 2 + rx * m.zoom;
        y = m.anchorY - ry * m.zoom;
        scale = m.zoom;
      } else {
        const isCabin = this.mode === 2;
        const m = isCabin ? CFG_MODES.cabin : CFG_MODES.chase;
        if (isCabin) {
          const rot = -truckHeadingCache * 0.72;
          const c = Math.cos(rot), s = Math.sin(rot);
          rx = dx0 * c - dy0 * s;
          ry = dx0 * s + dy0 * c;
        }
        const z = Math.max(28, ry + m.z0);
        scale = m.fx / z;
        x = W / 2 + rx * scale;
        y = m.horizon + m.K / z;

        if (this.mode === 3) {
          const z2 = CFG_MODES.cinema.zoom;
          x = W / 2 + (x - W / 2) * z2;
          y = 420 + (y - 420) * z2;
          scale *= z2;
        }
      }
      x += this.shakeX; y += this.shakeY;
      return { x, y, scale, visible: x > -500 && x < W + 500 && y > -400 && y < H + 500 };
    }

    visibleAhead() { return this.mode === 0 ? 700 : 3200; }
    visibleBehind() { return this.mode === 0 ? 420 : 620; }
  }

  let truckHeadingCache = 0;
  HR.setCameraHeading = h => { truckHeadingCache = h; };
  HR.CameraRig = CameraRig;
})(window.HR);
