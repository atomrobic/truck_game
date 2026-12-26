/* Highway Runner: Lorry Chase — police pursuit AI, blockades, spikes & helicopter */
(function (HR) {
  'use strict';

  const CFG = HR.CFG, U = HR.util, clamp = U.clamp, damp = U.damp;

  class PoliceForce {
    constructor(scene) {
      if (scene) {
        this.pool = new HR.SpritePool(scene, 480);
        this.propPool = new HR.SpritePool(scene, 470);
        this.lightGfx = scene.add.graphics().setDepth(870);
        this.heliGfx = scene.add.graphics().setDepth(60);
      }
      this.reset(1, 6);
    }

    reset(wanted, delay) {
      this.wanted = wanted || 1;
      this.baseWanted = this.wanted;
      this.delay = delay == null ? 6 : delay;
      this.elapsed = 0;
      this.escalation = 0;
      this.jeeps = [];
      this.barricades = [];
      this.spikes = [];
      this.heli = null;
      this.busted = 0;
      this.sirenFlash = 0;
      this.nextBarricade = 2;
      this.nextSpike = 4;
      this.barricadeCount = 0;
      this.spikeCount = 0;
      this.policeDist = 9999;
    }

    setWanted(n) {
      const prev = this.wanted;
      this.wanted = clamp(n, 1, 5);
      if (this.wanted >= 3 && prev < 3) this.nextBarricade = Math.min(this.nextBarricade, 1.5);
      if (this.wanted >= 4 && prev < 4) this.nextSpike = Math.min(this.nextSpike, 2.5);
      this.ensureUnits();
    }
    reduceWanted() {
      this.setWanted(this.wanted - 1);
      this.escalation = 0;
    }

    ensureUnits() {
      const count = this.wanted >= 4 ? 3 : (this.wanted >= 2 ? 2 : 1);
      while (this.jeeps.length < count) {
        const idx = this.jeeps.length;
        this.jeeps.push({
          x: 0, y: -500 - idx * 180, heading: 0, speed: 160,
          role: idx === 0 ? 'tail' : (idx === 1 ? 'flank' : 'block'),
          lane: idx, cooldown: 0, active: false, flash: idx * 0.5
        });
      }
    }

    spawnBarricade(world, truck, level, withRoadblock) {
      const y = truck.y + U.rand(950, 1350);
      const rc = world.roadCenter(y);
      const lanes = level.lanes;
      const gapLane = Math.floor(Math.random() * lanes);
      for (let l = 0; l < lanes; l++) {
        if (l === gapLane) continue;
        const x = rc + world.laneX(l);
        this.barricades.push({ x, y, lane: l, hit: false });
      }
      if (withRoadblock) {
        const j = this.jeeps[2] || this.jeeps[this.jeeps.length - 1];
        if (j) { j.active = false; j.role = 'block'; j.forceY = y + 55; j.forceX = rc + world.laneX(gapLane); }
      }
    }

    spawnSpikes(world, truck, level) {
      const y = truck.y + U.rand(900, 1300);
      const rc = world.roadCenter(y);
      const lane = Math.floor(Math.random() * level.lanes);
      this.spikes.push({ x: rc + world.laneX(lane), y, lane, hit: false });
      if (this.wanted >= 5 && Math.random() < 0.5) {
        const lane2 = (lane + 1) % level.lanes;
        this.spikes.push({ x: rc + world.laneX(lane2), y: y + 70, lane: lane2, hit: false });
      }
    }

    update(dt, world, truck, level, traffic, hiding, tunnels) {
      this.elapsed += dt;
      this.sirenFlash += dt * 8;
      this.ensureUnits();
      if (this.elapsed < this.delay) return;

      const inTunnel = tunnels && tunnels.inTunnel;
      // Cleanup old static hazards
      this.barricades = this.barricades.filter(b => b.y > truck.y - 350 && !b.expired);
      this.spikes = this.spikes.filter(s => s.y > truck.y - 350 && !s.expired);

      // Wanted-driven hazard spawning
      if (this.wanted >= 3) {
        this.nextBarricade -= dt;
        if (this.nextBarricade <= 0) {
          this.spawnBarricade(world, truck, level, this.wanted >= 4 && Math.random() < 0.5);
          this.barricadeCount += level.lanes - 1;
          this.nextBarricade = U.rand(9, 14) - this.wanted * 0.7;
        }
      }
      if (this.wanted >= 4) {
        this.nextSpike -= dt;
        if (this.nextSpike <= 0) {
          this.spawnSpikes(world, truck, level);
          this.spikeCount += 1;
          this.nextSpike = U.rand(10, 15) - this.wanted * 0.6;
        }
      }
      if (this.wanted >= 5 && !this.heli) {
        this.heli = { x: truck.x, y: truck.y + 70, rotor: 0 };
      } else if (this.wanted < 5) this.heli = null;
      if (this.heli) {
        this.heli.rotor += dt * 22;
        this.heli.x = damp(this.heli.x, truck.x, 2.2, dt);
        this.heli.y = damp(this.heli.y, truck.y + 70, 2.4, dt);
      }

      let nearest = 9999;
      const roadAhead = world.roadCenter(truck.y + 40);
      const latVel = Math.sin(truck.heading) * truck.speed;

      for (let i = 0; i < this.jeeps.length; i++) {
        const j = this.jeeps[i];
        if (!j.active) {
          j.y = j.forceY != null ? j.forceY : truck.y - 420 - i * 170;
          j.x = j.forceX != null ? j.forceX : world.roadCenter(j.y) + world.laneX(i % level.lanes);
          j.forceY = j.forceX = null;
          j.active = true;
          j.speed = Math.min(truck.speed + 50, 210);
        }
        j.flash += dt * 10;
        j.cooldown = Math.max(0, j.cooldown - dt);

        const roadHere = world.roadCenter(j.y);
        let tx, ty;
        if (j.role === 'tail') {
          tx = truck.x + latVel * 0.2;
          ty = truck.y - 125;
        } else if (j.role === 'flank') {
          // Overtake on the open side, then squeeze
          const side = truck.x >= roadAhead ? -1 : 1;
          tx = truck.x + side * 108;
          ty = truck.y + (this.wanted >= 2 ? 35 : -25);
        } else {
          // Predict truck's lateral path (heading + curve) and block lane
          const predictedX = truck.x + latVel * 0.65 + (world.roadCenter(truck.y + 180) - roadAhead) * 0.5;
          tx = predictedX;
          ty = truck.y + 175;
        }
        tx = clamp(tx, roadHere - world.roadHalf() + 40, roadHere + world.roadHalf() - 40);

        const dx = tx - j.x, dy = ty - j.y;
        const dist = Math.hypot(dx, dy);
        const offRoad = Math.abs(j.x - roadHere) > world.roadHalf() - 10;
        const maxSpd = (250 + this.wanted * 8) * (offRoad ? 0.58 : 1) * (hiding ? 0.72 : 1);
        const desiredSpeed = clamp(truck.speed + (dy > 15 ? 65 : (dy < -40 ? -40 : 5)), 60, maxSpd);
        j.speed = damp(j.speed, desiredSpeed, 2.8, dt);

        const steer = clamp(dx / 120, -1, 1);
        j.heading = damp(j.heading, steer * 0.42, 5, dt);
        j.x += (dx / Math.max(60, dist)) * Math.min(Math.abs(dx), 200 * dt) + Math.sin(j.heading) * j.speed * dt * 0.12;
        j.y += j.speed * dt;

        const dTruck = Math.hypot(j.x - truck.x, j.y - truck.y);
        nearest = Math.min(nearest, dTruck);
        if (j.role === 'tail' && dTruck < 155 && j.cooldown <= 0 && truck.speed > 20) {
          j.cooldown = 2.6;
          truck.trailerRate += U.rand(-0.8, 0.8);
          truck.speed *= 0.94;
          truck.body = Math.max(0, truck.body - 1.2);
          HR.audio.crash(0.45);
          HR.util.phoneVibrate(35);
        }
        if (j.y < truck.y - 1400 || j.y > truck.y + 1500) j.active = false;
      }

      // Busted meter: fills when stopped/slow near police or under helicopter spotlight
      const close = nearest < CFG.BUST_DISTANCE && truck.speed < CFG.BUST_SPEED;
      const heliPressure = (this.heli && !inTunnel && !hiding) ? 0.08 : 0;
      if (hiding || inTunnel) {
        this.busted = clamp(this.busted - 0.48 * dt, 0, 1);
      } else if (close || (this.heli && truck.speed < 75)) {
        this.busted = clamp(this.busted + (0.22 + heliPressure) * dt, 0, 1);
      } else {
        this.busted = clamp(this.busted - (0.16 + truck.speed / 600) * dt, 0, 1);
      }
      this.policeDist = nearest;
    }

    checkHazards(truck, world) {
      // Returns event string or null
      for (const b of this.barricades) {
        if (b.hit) continue;
        if (Math.abs(truck.x - b.x) < 66 && Math.abs(truck.y - b.y) < 42) {
          b.hit = true; b.expired = true;
          truck.damage(13, world, true);
          return 'BARRICADE SMASH — CARGO DAMAGED';
        }
      }
      for (const s of this.spikes) {
        if (s.hit) continue;
        if (Math.abs(truck.x - s.x) < 64 && Math.abs(truck.y - s.y) < 34) {
          s.hit = true; s.expired = true;
          truck.tyres = Math.max(5, truck.tyres - 16 / (1 + truck.upgrades.tyres * 0.2));
          truck.spikeTimer = 2.6;
          truck.speed *= 0.78;
          HR.audio.spikeHit();
          return 'SPIKE STRIP! TYRES DAMAGED';
        }
      }
      return null;
    }

    draw(cam, mode, truck) {
      const S = HR.art.S;
      this.pool.begin();
      // Static hazards sorted far-to-near
      const statics = [];
      for (const b of this.barricades) statics.push({ x: b.x, y: b.y, key: 'barricade', scale: 1.15 });
      for (const s of this.spikes) statics.push({ x: s.x, y: s.y, key: 'spikes', scale: 1.25 });
      for (const j of this.jeeps) if (j.active) statics.push({ x: j.x, y: j.y, key: mode === 0 ? 'jeep_top' : 'jeep_rear', jeep: j });
      statics.sort((a, b) => b.y - a.y);

      for (const o of statics) {
        const p = cam.project(o.x, o.y);
        if (!p.visible) continue;
        const isTop = mode === 0;
        if (o.jeep) {
          this.pool.get(o.key, p.x, p.y, p.scale / S, isTop ? o.jeep.heading : -o.jeep.heading * 0.12,
            1, 200000 - o.y, isTop ? 0.5 : 1);
        } else {
          this.pool.get(o.key, p.x, p.y, p.scale / S * (o.scale || 1), 0, 1,
            200000 - o.y, isTop ? 0.5 : 1);
        }
      }
      this.pool.end();

      // Flashing siren glow
      const g = this.lightGfx;
      g.clear();
      for (const j of this.jeeps) {
        if (!j.active) continue;
        const p = cam.project(j.x, j.y);
        if (!p.visible) continue;
        const red = Math.floor(j.flash) % 2 === 0;
        const rad = Math.max(3, 26 * p.scale);
        const yy = p.y - (mode === 0 ? 0 : 80 * p.scale / S);
        g.fillStyle(red ? 0xff3044 : 0x2d90ff, 0.45);
        g.fillCircle(p.x + (red ? -rad * 0.4 : rad * 0.4), yy, rad);
      }

      // Helicopter + spotlight
      const hg = this.heliGfx;
      hg.clear();
      if (this.heli && this.wanted >= 5) {
        const gp = cam.project(truck.x, truck.y + 80);
        const hp = cam.project(this.heli.x, this.heli.y + 220);
        const rad = Math.max(24, 125 * gp.scale);
        // spotlight cone from sky to ground
        hg.fillStyle(0xfff6cc, mode === 0 ? 0.12 : 0.16);
        hg.fillPoints([
          { x: hp.x - 10, y: hp.y }, { x: hp.x + 10, y: hp.y },
          { x: gp.x + rad, y: gp.y }, { x: gp.x - rad, y: gp.y }
        ], true);
        hg.fillStyle(0xfff6cc, 0.24);
        hg.fillEllipse(gp.x, gp.y, rad * 2, rad * 0.7);
        // helicopter body in the sky
        this.propPool.begin();
        const sy = Math.max(46, cam.horizon + 30 + Math.sin(this.heli.rotor * 0.1) * 6);
        this.propPool.get('heli', hp.x, sy, 0.62, 0, 0.95, 1000, 0.5);
        this.propPool.end();
      }
    }
  }

  HR.PoliceForce = PoliceForce;
})(window.HR);
