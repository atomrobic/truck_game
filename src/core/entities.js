/* Highway Runner: Lorry Chase — heavy truck physics & reactive traffic */
(function (HR) {
  'use strict';

  const CFG = HR.CFG, U = HR.util, clamp = U.clamp, damp = U.damp;

  class Truck {
    constructor(scene) {
      if (scene) {
        this.sprites = new HR.SpritePool(scene, 500);
        this.lightGfx = scene.add.graphics().setDepth(860);
      }
    }

    reset(level, save) {
      const cond = save.condition;
      this.x = level ? 0 : 0;
      this.y = 0;
      this.heading = 0;
      this.trailerAngle = 0;
      this.trailerRate = 0;
      this.speed = 0;
      this.steer = 0;
      this.slide = 0;
      this.rpm = 0;
      this.gear = 0;
      this.fuel = cond.fuel;
      this.engine = cond.engine;
      this.tyres = cond.tyres;
      this.brakes = cond.brakes;
      this.body = cond.body;
      this.cargo = 100;
      this.load = level.load;
      this.upgrades = save.upgrades;
      this.headlights = false;
      this.wipers = false;
      this.indicator = 0;
      this.indBlink = 0;
      this.braking = false;
      this.skidding = false;
      this.offroad = false;
      this.spikeTimer = 0;
      this.running = true;
      this.crashCooldown = 0;
      this.maxFuel = 100 + save.upgrades.tank * 25;
    }

    get hitch() {
      return { x: this.x - Math.sin(this.heading) * CFG.CAB_L * 0.5,
               y: this.y - Math.cos(this.heading) * CFG.CAB_L * 0.5 };
    }
    get trailerCenter() {
      const h = this.hitch, a = this.trailerAngle;
      return { x: h.x - Math.sin(a) * CFG.TRAILER_L * 0.5,
               y: h.y - Math.cos(a) * CFG.TRAILER_L * 0.5 };
    }

    update(dt, input, world, level) {
      const up = this.upgrades, load = this.load;
      const engF = (0.45 + 0.55 * this.engine / 100) * (1 + up.engine * 0.09);
      const brkF = (0.32 + 0.68 * this.brakes / 100) * (1 + up.brakes * 0.11);
      const rain = level.rain || 0;
      const off = level.isMap3D ? false : (Math.abs(this.x - world.roadCenter(this.y)) > (world.roadHalf() - CFG.TRUCK_W * 0.38));
      this.offroad = off;
      const grip = (0.42 + 0.58 * this.tyres / 100) * (1 + up.tyres * 0.07)
        * (1 - rain * 0.26) * (off ? 0.62 : 1) * (this.spikeTimer > 0 ? 0.68 : 1);
      const loadF = 1 / (1 + load * 0.55);
      const maxSpeed = CFG.MAX_SPEED * Math.min(1.12, engF) * (0.86 + 0.14 * loadF);

      const throttle = input.accel * (this.fuel > 0 ? 1 : 0) * (this.running ? 1 : 0);
      const accel = CFG.BASE_ACCEL * engF * loadF * clamp(1 - 0.48 * this.speed / maxSpeed, 0.05, 1);
      let decel = input.brake * CFG.BASE_BRAKE * brkF + (input.handbrake ? CFG.BASE_BRAKE * 0.62 * brkF : 0);
      const drag = CFG.ENGINE_DRAG * (1 - throttle * 0.7) + CFG.ROLL_DRAG + this.speed * this.speed * 0.00010;
      const offDrag = off ? (28 + rain * 10) : 0;
      const spikeDrag = this.spikeTimer > 0 ? 34 : 0;
      const slope = world.roadSlope ? world.roadSlope(this.y) : 0;
      const slopeForce = -Math.sin(Math.atan(slope)) * 18;

      if (level.isMap3D) {
        if (input.brake > 0 && this.speed <= 2) {
          this.speed = clamp(this.speed - input.brake * 28 * dt, -75, maxSpeed);
        } else {
          this.speed = clamp(this.speed + (accel * throttle - decel - drag) * dt, -75, maxSpeed);
        }
      } else {
        this.speed = clamp(this.speed + (accel * throttle - decel - drag - offDrag - spikeDrag + slopeForce) * dt, 0, maxSpeed);
      }
      this.braking = decel > 1;
      this.spikeTimer = Math.max(0, this.spikeTimer - dt);
      this.crashCooldown = Math.max(0, this.crashCooldown - dt);

      // Fuel and mechanical wear
      this.fuel = Math.max(0, this.fuel - (0.06 + throttle * 0.44 + this.speed / CFG.MAX_SPEED * 0.14) * dt / (1 + up.tank * 0.06));
      this.engine = Math.max(5, this.engine - (throttle * 0.06 + this.rpm * 0.04) * dt);
      this.tyres = Math.max(5, this.tyres - (this.speed / CFG.MAX_SPEED * 0.05 + (decel > 1 ? 0.09 : 0) + (off ? 0.08 : 0)) * dt);
      this.brakes = Math.max(5, this.brakes - (decel > 1 ? 0.13 : 0.008) * dt);

      // Steering: responsive at both low and highway speeds
      const steerTarget = clamp(input.steer, -1, 1);
      this.steer = damp(this.steer, steerTarget, CFG.STEER_RATE / (1 + load * 0.25), dt);
      const absSpd = Math.abs(this.speed);
      const speedFactor = absSpd < 1.5 ? 0 : clamp(absSpd / 28, 0.35, 1) / (1 + absSpd / 340);
      const revSign = this.speed < -1 ? -1 : 1;
      const yaw = this.steer * CFG.MAX_YAW * speedFactor * grip * revSign
        * (1 - load * 0.18) * (input.handbrake ? 1.35 : 1);
      this.heading = U.wrapAngle(this.heading + yaw * dt);
      if (!level.isMap3D) {
        // Gentle power-steering assist follows road curvature without fighting player
        const tangent = Math.atan2(world.roadCenter(this.y + 80) - world.roadCenter(this.y - 40), 120);
        this.heading = U.wrapAngle(this.heading + (tangent - this.heading) * 0.55 * dt);
        // Keep one-way forward alignment (prevent spinning backwards)
        this.heading = clamp(this.heading, tangent - 0.85, tangent + 0.85);
      }

      // Lateral slip & motion
      const slipForce = (yaw * this.speed * 0.22) + (input.handbrake ? -this.steer * this.speed * 0.16 : 0);
      this.slide = damp(this.slide, slipForce, 4.2 * grip + 1.0, dt);
      const vx = Math.sin(this.heading) * this.speed + this.slide;
      const vy = Math.cos(this.heading) * this.speed;
      this.x += vx * dt;
      this.y += vy * dt;

      // Trailer spring-damper (swing increases with load, decreases with grip/suspension)
      const k = 7.6 * grip / (1 + load * 0.52) * (1 + up.suspension * 0.10);
      const c = (input.handbrake ? 2.1 : 4.6) * (1 + up.suspension * 0.14);
      this.trailerRate += (k * (this.heading - this.trailerAngle) - c * this.trailerRate) * dt;
      this.trailerAngle = clamp(this.trailerAngle + this.trailerRate * dt, -0.95, 0.95);
      const articulation = Math.abs(this.heading - this.trailerAngle);
      if (articulation > 0.62 && this.speed > 90) {
        this.cargo = Math.max(0, this.cargo - (articulation - 0.62) * 12 * dt / (1 + up.suspension * 0.25));
        this.body = Math.max(0, this.body - 0.4 * dt);
      }
      if (off && this.speed > 25) {
        this.body = Math.max(0, this.body - 0.35 * dt);
        this.cargo = Math.max(0, this.cargo - 0.25 * dt / (1 + up.suspension * 0.2));
      }

      // Skids, tyre smoke & dust
      this.skidding = (input.handbrake && this.speed > 40)
        || (articulation > 0.34 && this.speed > 80)
        || (off && this.speed > 60);
      if (this.skidding) {
        const h = this.hitch;
        const tf = this.trailerAngle;
        const rx = h.x - Math.sin(tf) * (CFG.TRAILER_L * 0.82);
        const ry = h.y - Math.cos(tf) * (CFG.TRAILER_L * 0.82);
        const nx = rx - vx * dt, ny = ry - vy * dt;
        world.addSkid(nx - 34, ny, rx - 34, ry, 0.36);
        world.addSkid(nx + 34, ny, rx + 34, ry, 0.36);
        if (Math.random() < 0.45) world.burstSmoke(rx, ry, 1, off ? '#9d8764' : '#c4ccd4');
      }

      // Gear & RPM
      const th = [0, 48, 96, 145, 195, 245, 320];
      this.gear = Math.min(5, Math.floor(this.speed / 48) + 1);
      const lo = th[this.gear - 1] || 0, hi = th[this.gear] || 320;
      this.rpm = clamp((this.speed - lo) / (hi - lo) * 0.78 + throttle * 0.22, 0, 1);

      this.headlights = input.headlights;
      this.wipers = input.wipers;
      this.indicator = input.indicator;
      this.indBlink += dt;
    }

    damage(amount, world, heavy) {
      if (this.crashCooldown > 0 && !heavy) return;
      this.crashCooldown = 0.35;
      this.body = Math.max(0, this.body - amount * 0.7);
      this.cargo = Math.max(0, this.cargo - amount * (heavy ? 0.85 : 0.35) / (1 + this.upgrades.suspension * 0.18));
      this.speed *= heavy ? 0.68 : 0.88;
      this.trailerRate += HR.util.rand(-1.2, 1.2);
      this.crashFlash = 0.25;
      HR.audio.crash(amount / 14);
      world.burstSparks(this.x, this.y, heavy ? 12 : 5);
      world.burstSmoke(this.x, this.y - 40, heavy ? 5 : 2, '#4a4f56');
    }

    draw(cam, world) {
      const mode = cam.mode;
      this.sprites.begin();
      if (mode === 2) { this.sprites.end(); this.lightGfx.clear(); return; }
      const h = this.hitch, tc = this.trailerCenter;
      const S = HR.art.S;

      if (mode === 0) {
        // Top-down: cab then trailer (trailer is nearer/lower)
        const pc = cam.project(h.x + Math.sin(this.heading) * CFG.CAB_L * 0.5, h.y + Math.cos(this.heading) * CFG.CAB_L * 0.5);
        this.sprites.get('cab_top', pc.x, pc.y, pc.scale / S, this.heading, 1, 200000 - this.y, 0.5);
        const pt = cam.project(tc.x, tc.y);
        this.sprites.get('trailer_top', pt.x, pt.y, pt.scale / S, this.trailerAngle, 1, 200000 - tc.y + 1, 0.5);
      } else {
        // Chase / cabin / cinematic: billboard rear views with articulation offset
        const pc = cam.project(this.x, this.y);
        const pt = cam.project(tc.x, tc.y);
        this.sprites.get('cab_rear', pc.x, pc.y, pc.scale / S, -this.heading * 0.12, 1, 200000 - this.y, 1);
        this.sprites.get('trailer_rear', pt.x, pt.y, pt.scale / S, -this.trailerAngle * 0.16, 1, 200000 - tc.y + 1, 1, pt.scale / S * 0.88);
      }
      this.sprites.end();

      // Lights, indicators, brake glow
      const g = this.lightGfx;
      g.clear();
      const blink = Math.floor(this.indBlink * 2.2) % 2 === 0;
      const a = this.heading, tf = this.trailerAngle;
      const tc2 = this.trailerCenter;
      const lx = tc2.x - Math.cos(tf) * 44, rx = tc2.x + Math.cos(tf) * 44;
      const ly = tc2.y + Math.sin(tf) * 44, ry = tc2.y - Math.sin(tf) * 44;
      if (this.braking) {
        for (const [x, y] of [[lx, ly], [rx, ry]]) {
          const p = cam.project(x, y);
          if (p.visible) { g.fillStyle(0xff2436, 0.35); g.fillCircle(p.x, p.y, Math.max(2, 16 * p.scale)); }
        }
      }
      if (this.indicator !== 0 && blink) {
        const x = this.indicator < 0 ? lx : rx, y = this.indicator < 0 ? ly : ry;
        const p = cam.project(x, y);
        if (p.visible) { g.fillStyle(0xffb326, 0.7); g.fillCircle(p.x, p.y, Math.max(2, 14 * p.scale)); }
      }
      if (this.crashFlash > 0) {
        this.crashFlash -= 0.016;
        g.fillStyle(0xff6a3c, Math.max(0, this.crashFlash) * 0.5);
        g.fillRect(0, 0, CFG.W, CFG.H);
      }
    }
  }

  // ---------------- Traffic ----------------
  const TRAFFIC_TYPES = {
    car:  { w: 70, l: 128, speed: [120, 185], key: 'car' },
    bus:  { w: 84, l: 210, speed: [100, 145], key: 'bus' },
    auto: { w: 54, l: 88,  speed: [75, 115],  key: 'auto' },
    bike: { w: 30, l: 70,  speed: [130, 200], key: 'bike' }
  };

  class Traffic {
    constructor(scene) {
      if (scene) this.pool = new HR.SpritePool(scene, 400);
      this.items = [];
      this.rng = HR.util.rng(777);
    }
    reset(level, world) {
      this.items = [];
      this.level = level;
    }
    spawn(world, y, initial) {
      const keys = Object.keys(TRAFFIC_TYPES);
      const type = keys[Math.floor(this.rng() * keys.length)];
      const spec = TRAFFIC_TYPES[type];
      const lane = Math.floor(this.rng() * this.level.lanes);
      const laneX = world.laneX(lane);
      const dir = 1; // strictly one-way
      const targetSpeed = U.rand(spec.speed[0], spec.speed[1]);
      this.items.push({
        type, spec, lane, x: world.roadCenter(y) + laneX,
        y, dir, speed: targetSpeed,
        targetSpeed, yieldTimer: 0, wobble: this.rng() * 6.28,
        hitCooldown: 0
      });
    }
    update(dt, world, truck, input, level) {
      // Traffic disabled (one-way open highway)
      this.items = [];
      return;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const v = this.items[i];
        if (v.y < truck.y - 520 || v.y > truck.y + ahead + 500) { this.items.splice(i, 1); continue; }
        v.hitCooldown = Math.max(0, v.hitCooldown - dt);
        v.wobble += dt * 1.2;

        // Follow vehicle ahead in same lane
        let blockAhead = null;
        for (const o of this.items) {
          if (o === v || o.dir !== v.dir || Math.abs(o.lane - v.lane) > 0) continue;
          const dy = (o.y - v.y) * v.dir;
          if (dy > 0 && dy < 230) { blockAhead = o; break; }
        }
        let desired = v.targetSpeed;
        if (blockAhead) desired = Math.min(desired, blockAhead.speed * 0.88);

        // Horn reaction: yield / move aside
        const dToTruck = Math.hypot(v.x - truck.x, (v.y - truck.y));
        if (input.horn && v.dir > 0 && v.y > truck.y && v.y - truck.y < 480 && dToTruck < 500) {
          v.yieldTimer = 1.4;
        }
        if (v.yieldTimer > 0) {
          v.yieldTimer -= dt;
          desired *= 0.68;
          const dirSign = v.x > truck.x ? 1 : -1;
          v.x += dirSign * 46 * dt;
        }
        v.speed = damp(v.speed, Math.max(25, desired), 2.2, dt);
        v.y += v.dir * v.speed * dt;

        // Stay near lane center with gentle wander
        const center = world.roadCenter(v.y) + world.laneX(v.lane) * (v.dir > 0 ? 1 : -1);
        if (v.yieldTimer <= 0) {
          v.x = damp(v.x, center + Math.sin(v.wobble) * 8, 2.6, dt);
        }
      }
    }

    draw(cam, world, mode) {
      this.pool.begin();
      const S = HR.art.S;
      const list = this.items.slice().sort((a, b) => b.y - a.y);
      for (const v of list) {
        const p = cam.project(v.x, v.y);
        if (!p.visible) continue;
        const key = mode === 0 ? v.spec.key + '_top' : v.spec.key + '_rear';
        const ang = mode === 0 ? (v.dir > 0 ? 0 : Math.PI) : 0;
        this.pool.get(key, p.x, p.y, p.scale / S, ang, 1, 200000 - v.y, mode === 0 ? 0.5 : 1);
      }
      this.pool.end();
    }
  }

  HR.Truck = Truck;
  HR.Traffic = Traffic;
  HR.TRAFFIC_TYPES = TRAFFIC_TYPES;
})(window.HR);
