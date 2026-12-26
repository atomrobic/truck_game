/* Highway Runner: Lorry Chase — simulation state & Three.js game loop */
(function (HR) {
  'use strict';

  const CFG = HR.CFG, U = HR.util, clamp = U.clamp;

  class GameState {
    constructor() {
      this.world = new HR.World(null);
      this.truck = new HR.Truck(null);
      this.traffic = new HR.Traffic(null);
      this.police = new HR.PoliceForce(null);
      this.cam = new HR.CameraRig();
      this.cam.mode = 1; // angled chase default
      this.running = false;
      this.paused = false;
      this.nearMissed = new Set();
      this.nearMissCount = 0;
      this.elapsed = 0;
      this.hiding = false;
      this.finishCooldown = 0;
    }

    startLevel(levelIndex) {
      const level = HR.LEVELS[levelIndex];
      this.level = level;
      this.world.configure(level);
      this.truck.reset(level, HR.game.save);
      this.truck.x = this.world.roadCenter(0);
      this.cam.mode = 1; this.cam.prevMode = 1; this.cam.shake = 0;
      this.traffic.reset(level, this.world);
      this.police.reset(level.startWanted, level.id === 0 ? 6 : 2.5);
      this.nearMissed.clear();
      this.nearMissCount = 0;
      this.elapsed = 0;
      this.hiding = false;
      this.finishCooldown = 0;
      this.running = true;
      this.paused = false;
      HR.input.reset();
      HR.hud.toast('LEVEL ' + (levelIndex + 1) + ' — ' + level.name.toUpperCase(), 2.5);
      document.getElementById('hud').classList.remove('hidden');
    }

    update(time, deltaMs, skipRender) {
      const dt = Math.min(deltaMs / 1000, 0.2);
      if (this.running && !this.paused && this.level) {
        // Fixed 60 Hz physics steps keep real-time speed steady even when 3D FPS dips
        this.simAcc = (this.simAcc || 0) + dt;
        let steps = 0;
        while (this.simAcc >= 1 / 60 && steps < 6) {
          this.stepSim(1 / 60);
          this.simAcc -= 1 / 60;
          steps++;
        }
        if (steps === 6) this.simAcc = 0;
      }
      if (this.level) {
        this.cam.update(dt, this.truck, y => this.world.roadCenter(y));
        if (!skipRender) {
          HR.game.renderer.render(this, dt);
          // redraw the cabin canvas only in cabin/cinema view (plus once to clear it)
          if (this.cam.mode >= 2 || this.overlayMode >= 2) HR.game.overlay.draw(dt, this);
          this.overlayMode = this.cam.mode;
        }
        HR.audio.update(dt, {
          rpm: this.truck.rpm, throttle: HR.input.state.accel, speed: this.truck.speed,
          running: this.truck.running, rain: this.level.rain || 0,
          policeDist: this.police.policeDist, indicator: this.truck.indicator,
          skidding: this.truck.skidding
        });
        this.hudDt = (this.hudDt || 0) + dt;
        if (this.hudDt >= 0.05) {
        HR.hud.update(this.hudDt, {
          truck: this.truck, level: this.level, police: this.police,
          traffic: this.traffic, world: this.world, elapsed: this.elapsed, cam: this.cam
        });
        this.hudDt = 0;
        }
      }
    }

    stepSim(dt) {
      this.elapsed += dt;
      HR.input.update(dt);
      const input = HR.input.state;
      HR.setCameraHeading(this.truck.heading);
      this.world.update(dt, this.truck);

      if (this.finishCooldown > 0) {
        this.finishCooldown -= dt;
        if (this.finishCooldown <= 0) this.running = false;
      }

      if (this.finishCooldown <= 0) {
        this.truck.update(dt, input, this.world, this.level);
        this.traffic.update(dt, this.world, this.truck, input, this.level);
        const feat = this.checkEscape(dt);
        this.updateWanted();
        this.police.update(dt, this.world, this.truck, this.level, this.traffic, feat.hiding, feat);
        const hazardMsg = this.police.checkHazards(this.truck, this.world);
        if (hazardMsg) {
          this.cam.addShake(16);
          this.cam.triggerCinematic(1.0);
          HR.hud.toast(hazardMsg, 2.0);
        }
        if (this.traffic.items.length) this.checkInteractions(input);
        this.checkEnd();
      }
    }

    updateWanted() {
      const cap = Math.min(5, this.level.startWanted + 2);
      const target = clamp(this.level.startWanted + Math.floor(this.elapsed / 22), 1, cap);
      if (target > this.police.wanted) {
        this.police.setWanted(target);
        HR.hud.toast('WANTED LEVEL ' + target + ' ★', 2.2);
      }
    }

    checkEscape(dt) {
      const t = this.truck, w = this.world;
      let hiding = false, inTunnel = false, sideRoad = false;
      for (const f of w.features) {
        if (t.y < f.y - 40 || t.y > f.y + f.len) continue;
        const rc = w.roadCenter(t.y);
        const lat = t.x - rc;
        const half = w.roadHalf();
        if (f.type === 'hideout') {
          if (Math.sign(lat) === f.side && Math.abs(lat) > half - 55 && t.speed < 150) {
            hiding = true;
            if (!f.used) {
              f.used = true;
              t.fuel = Math.min(t.maxFuel, t.fuel + 14);
              this.police.reduceWanted();
              this.police.busted = 0;
              HR.hud.toast('FUEL STATION HIDEOUT — HEAT REDUCED', 2.2);
              HR.audio.click(660, 0.08, 0.08);
            }
          }
        } else if (f.type === 'sideroad') {
          if (Math.sign(lat) === f.side && Math.abs(lat) > half - 20) {
            sideRoad = true;
            if (!f.used) {
              f.used = true;
              this.police.reduceWanted();
              HR.hud.toast('SIDE ROAD — LOST THE TAIL', 2.0);
            }
          }
        } else if (f.type === 'tunnel') {
          inTunnel = true;
          if (!f.used && t.y > f.y + f.len * 0.6) {
            f.used = true;
            this.police.busted = Math.max(0, this.police.busted - 0.35);
            HR.hud.toast('TUNNEL — SPOTLIGHT LOST', 1.6);
          }
        }
      }
      this.hiding = hiding;
      return { hiding, inTunnel, sideRoad };
    }

    checkInteractions(input) {
      const t = this.truck;
      const tc = t.trailerCenter;
      for (const v of this.traffic.items) {
        if (v.hitCooldown > 0) continue;
        const dxC = Math.abs(v.x - t.x), dyC = Math.abs(v.y - t.y);
        const dxT = Math.abs(v.x - tc.x), dyT = Math.abs(v.y - tc.y);
        const hitCab = dxC < (CFG.TRUCK_W + v.spec.w) * 0.44 && dyC < (CFG.CAB_L + v.spec.l) * 0.44;
        const hitTrailer = dxT < (CFG.TRUCK_W + v.spec.w) * 0.44 && dyT < (CFG.TRAILER_L + v.spec.l) * 0.44;
        if (hitCab || hitTrailer) {
          const sev = clamp((v.spec.w + 30) / 110 * (0.5 + t.speed / 200), 0.5, 2.2);
          t.damage(sev * 10, this.world, true);
          v.speed *= 0.35;
          v.x += (v.x > t.x ? 1 : -1) * 42;
          v.hitCooldown = 1.2;
          this.cam.addShake(14);
          this.cam.triggerCinematic(1.05);
          HR.hud.toast('COLLISION — CARGO AT RISK', 1.8);
        } else if (!this.nearMissed.has(v) && dyC < 90 && dxC < (CFG.TRUCK_W + v.spec.w) * 0.62 + 32 && t.speed > 90) {
          this.nearMissed.add(v);
          this.nearMissCount++;
          this.cam.triggerCinematic(0.75);
          HR.hud.toast('NEAR MISS! +₹20', 1.2);
          HR.game.addCoins(20);
        }
      }
    }

    checkEnd() {
      const t = this.truck;
      const target = this.level.distance * U.PPM;
      if (t.y >= target) {
        this.finishCooldown = 1.0;
        HR.game.completeLevel(this.level.id, false);
        return;
      }
      if (this.police.busted >= 1) {
        this.finishCooldown = 0.6;
        HR.game.completeLevel(this.level.id, true, 'BUSTED');
        return;
      }
      if (t.fuel <= 0 && t.speed < 4) {
        this.finishCooldown = 0.6;
        HR.game.completeLevel(this.level.id, true, 'OUT OF DIESEL');
      }
    }
  }

  const Game = {
    save: U.loadSave(),
    state: null,
    renderer: null,
    overlay: null,
    ready: false,
    currentLevel: 0,

    boot() {
      HR.audio.setMuted(this.save.muted);
      HR.input.init();
      HR.hud.init();
      this.renderer = new HR.Renderer3D(document.getElementById('game-root'));
      this.overlay = new HR.CabinOverlay(document.getElementById('app'));
      this.state = new GameState();
      HR.input.cb.camera = () => {
        if (!this.state.running) return;
        const m = this.state.cam.cycle();
        HR.hud.toast('CAMERA: ' + CFG.CAMERA_MODES[m], 1.1);
      };
      HR.input.cb.pause = () => this.togglePause();
      const onResize = () => this.resize();
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
      document.addEventListener('fullscreenchange', () => setTimeout(onResize, 60));
      document.addEventListener('webkitfullscreenchange', () => setTimeout(onResize, 60));
      window.addEventListener('keydown', e => {
        if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          this.toggleFullscreen();
        }
      });
      this.resize();
      let last = performance.now();
      const loop = now => {
        const dt = now - last; last = now;
        this.state.update(now, dt, !!this.testing);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      this.ready = true;
    },

    resize() {
      if (!this.renderer) return;
      const w = window.innerWidth || CFG.W, h = window.innerHeight || CFG.H;
      this.renderer.renderer.setSize(w, h, false);
      this.renderer.camera.aspect = w / h;
      this.renderer.camera.updateProjectionMatrix();
    },

    isFullscreen() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    },

    enterFullscreen() {
      if (this.isFullscreen()) return;
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        try {
          const p = req.call(el);
          if (p && p.then) {
            p.then(() => {
              if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => {});
              }
            }).catch(() => {});
          }
        } catch (_) {}
      }
    },

    toggleFullscreen() {
      if (this.isFullscreen()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) try { exit.call(document); } catch (_) {}
      } else {
        this.enterFullscreen();
      }
    },

    startLevel(idx) {
      this.currentLevel = idx;
      this.save.unlocked = Math.max(this.save.unlocked, idx + 1);
      U.writeSave(this.save);
      HR.audio.setPaused(false);
      this.state.startLevel(idx);
    },

    addCoins(n) { this.save.coins += n; U.writeSave(this.save); },

    computeStars(level, elapsed, truck) {
      let stars = 5;
      if (elapsed > level.parTime * 1.12) stars--;
      if (elapsed > level.parTime * 1.38) stars--;
      if (truck.body < 55) stars--;
      if (truck.cargo < 60) stars--;
      if (truck.fuel < 8) stars--;
      return clamp(stars, 1, 5);
    },

    completeLevel(idx, failed, reason) {
      const sc = this.state, lvl = HR.LEVELS[idx];
      let stars = 0, coins = 0;
      if (!failed) {
        HR.audio.chime();
        stars = this.computeStars(lvl, sc.elapsed, sc.truck);
        coins = 60 + stars * 35 + sc.nearMissCount * 10 - Math.round((100 - sc.truck.body) * 0.4);
        coins = Math.max(35, coins);
        this.addCoins(coins);
        this.save.stars[idx] = Math.max(this.save.stars[idx] || 0, stars);
        this.save.bestTimes[idx] = Math.min(this.save.bestTimes[idx] || 9999, Math.round(sc.elapsed));
        this.save.unlocked = Math.max(this.save.unlocked, Math.min(HR.LEVELS.length, idx + 2));
        this.save.condition = {
          fuel: Math.round(sc.truck.fuel), engine: Math.round(sc.truck.engine),
          tyres: Math.round(sc.truck.tyres), brakes: Math.round(sc.truck.brakes),
          body: Math.round(sc.truck.body)
        };
        U.writeSave(this.save);
      } else {
        coins = Math.max(0, 10 + sc.nearMissCount * 5);
        this.addCoins(coins);
      }
      HR.screens.showResult({ level: lvl, failed, reason, stars, coins,
        time: sc.elapsed, damage: 100 - sc.truck.body, cargo: sc.truck.cargo, fuel: sc.truck.fuel });
    },

    togglePause() {
      if (!this.state || !this.state.running) return;
      this.state.paused = !this.state.paused;
      HR.input.releaseAll();
      HR.audio.setPaused(this.state.paused);
      HR.screens.showPause(this.state.paused);
    }
  };

  HR.game = Game;
  HR.GameState = GameState;
})(window.HR);
