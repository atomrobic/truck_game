/* Highway Runner: Lorry Chase — shared math & utility helpers */
window.HR = window.HR || {};

(function (HR) {
  'use strict';

  const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const sign = v => v < 0 ? -1 : (v > 0 ? 1 : 0);
  const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const fmtTime = s => {
    s = Math.max(0, Math.floor(s));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };

  // Deterministic PRNG (mulberry32)
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Smooth, continuous pseudo-noise for road curvature
  function hash1(n, seed) {
    let h = Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise1(x, seed) {
    const i = Math.floor(x), f = x - i;
    const u = f * f * (3 - 2 * f);
    return lerp(hash1(i, seed), hash1(i + 1, seed), u) * 2 - 1;
  }

  const SAVE_KEY = 'highway_runner_lorry_chase_v1';
  function loadSave() {
    const base = {
      coins: 150,
      unlocked: 1,
      stars: [],
      bestTimes: [],
      upgrades: { engine: 0, brakes: 0, tyres: 0, suspension: 0, tank: 0 },
      condition: { fuel: 100, engine: 100, tyres: 100, brakes: 100, body: 100 },
      muted: false
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      const data = JSON.parse(raw);
      return Object.assign(base, data, {
        upgrades: Object.assign(base.upgrades, data.upgrades || {}),
        condition: Object.assign(base.condition, data.condition || {})
      });
    } catch (e) {
      return base;
    }
  }
  function writeSave(save) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ }
  }

  function phoneVibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  }

  HR.util = { clamp, lerp, damp, smoothstep, sign, wrapAngle, rand, pick, fmtTime, rng, noise1,
    loadSave, writeSave, phoneVibrate, PPM: 10 };
})(window.HR);
