/* Highway Runner: Lorry Chase — synthesized Web Audio engine */
(function (HR) {
  'use strict';

  let ctx = null, master = null, engine = null, siren = null, rain = null, heli = null;
  let muted = false, paused = false, unlocked = false, hornGain = null;
  let sirenPhase = 0, indPhase = 0, skidCooldown = 0;

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);

      // Diesel engine: low saw + sub triangle through resonant lowpass
      const eGain = ctx.createGain(); eGain.gain.value = 0;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 260; filter.Q.value = 2.4;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 48;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 24;
      const g1 = ctx.createGain(); g1.gain.value = 0.42;
      const g2 = ctx.createGain(); g2.gain.value = 0.58;
      o1.connect(g1).connect(filter); o2.connect(g2).connect(filter);
      filter.connect(eGain).connect(master);
      o1.start(); o2.start();
      engine = { o1, o2, filter, gain: eGain.gain };

      // Police siren (two-tone wail)
      const sGain = ctx.createGain(); sGain.gain.value = 0;
      const sOsc = ctx.createOscillator(); sOsc.type = 'sawtooth'; sOsc.frequency.value = 660;
      const sFilt = ctx.createBiquadFilter(); sFilt.type = 'bandpass'; sFilt.frequency.value = 900; sFilt.Q.value = 1.2;
      sOsc.connect(sFilt).connect(sGain).connect(master); sOsc.start();
      siren = { osc: sOsc, gain: sGain.gain };

      // Rain loop
      const rSrc = ctx.createBufferSource(); rSrc.buffer = noiseBuffer(2); rSrc.loop = true;
      const rFilt = ctx.createBiquadFilter(); rFilt.type = 'bandpass'; rFilt.frequency.value = 1600; rFilt.Q.value = 0.6;
      const rGain = ctx.createGain(); rGain.gain.value = 0;
      rSrc.connect(rFilt).connect(rGain).connect(master); rSrc.start();
      rain = { gain: rGain.gain };

      // Helicopter rotor thump
      const hGain = ctx.createGain(); hGain.gain.value = 0;
      const hOsc = ctx.createOscillator(); hOsc.type = 'triangle'; hOsc.frequency.value = 14;
      hOsc.connect(hGain).connect(master); hOsc.start();
      heli = { gain: hGain.gain };
    } catch (e) { ctx = null; }
  }

  function unlock() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
  }
  function setMuted(m) {
    muted = m;
    if (master && ctx) master.gain.setTargetAtTime((muted || paused) ? 0 : 0.55, ctx.currentTime, 0.05);
  }
  function setPaused(p) {
    paused = !!p;
    if (!ctx) return;
    if (paused) {
      if (master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.05);
    }
  }
  function isMuted() { return muted; }

  function update(dt, st) {
    if (!ctx || !unlocked) return;
    const t = ctx.currentTime;
    const rpm = HR.util.clamp(st.rpm || 0, 0, 1);
    const freq = 38 + rpm * 96 + (st.throttle || 0) * 12;
    engine.o1.frequency.setTargetAtTime(freq, t, 0.06);
    engine.o2.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
    engine.filter.frequency.setTargetAtTime(180 + rpm * 520 + (st.throttle || 0) * 200, t, 0.08);
    engine.gain.setTargetAtTime(st.running ? (0.09 + rpm * 0.10 + (st.throttle || 0) * 0.06) : 0, t, 0.08);

    // siren wail by nearest police distance
    const pd = st.policeDist == null ? 9999 : st.policeDist;
    const sVol = pd < 900 ? HR.util.clamp((900 - pd) / 900, 0, 1) * 0.14 : 0;
    sirenPhase += dt * 2.4;
    siren.osc.frequency.setTargetAtTime(620 + Math.sin(sirenPhase) * 210, t, 0.03);
    siren.gain.setTargetAtTime(sVol, t, 0.08);

    rain.gain.setTargetAtTime(st.rain ? st.rain * 0.16 : 0, t, 0.25);
    heli.gain.setTargetAtTime(st.heliDist != null && st.heliDist < 900 ? 0.06 : 0, t, 0.15);

    // indicator tick
    if (st.indicator !== 0) {
      indPhase += dt;
      if (indPhase > 0.44) { indPhase = 0; click(1100, 0.025, 0.045); }
    } else indPhase = 0;

    skidCooldown = Math.max(0, skidCooldown - dt);
    if (st.skidding && skidCooldown <= 0) { skid(); skidCooldown = 0.22; }
  }

  function burst(duration, freq, q, gainVal, type) {
    if (!ctx || !unlocked) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(duration);
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(f).connect(g).connect(master);
    src.start(t); src.stop(t + duration + 0.02);
  }
  function click(freq, dur, vol) {
    if (!ctx || !unlocked) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.01);
  }
  function horn() {
    if (!ctx || !unlocked) return;
    const t = ctx.currentTime;
    [305, 385].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.03);
      g.gain.setValueAtTime(0.11, t + 0.42);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1200;
      o.connect(flt).connect(g).connect(master); o.start(t); o.stop(t + 0.65);
    });
  }
  function skid() { burst(0.24, 1400, 2.2, 0.09); }
  function crash(intensity) {
    const v = HR.util.clamp(intensity || 1, 0.3, 1.5);
    burst(0.42, 260, 0.7, 0.35 * v, 'lowpass');
    if (ctx && unlocked) {
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(32, t + 0.35);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.38 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.4);
    }
    HR.util.phoneVibrate([60, 30, 90]);
  }
  function spikeHit() { burst(0.18, 2200, 1.2, 0.22); HR.util.phoneVibrate([40, 25, 40]); }
  function chime() {
    if (!ctx || !unlocked) return;
    const t = ctx.currentTime;
    [523, 659, 784].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); const s = t + i * 0.12;
      g.gain.setValueAtTime(0.001, s); g.gain.linearRampToValueAtTime(0.12, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.42);
      o.connect(g).connect(master); o.start(s); o.stop(s + 0.45);
    });
  }

  HR.audio = { init, unlock, setMuted, setPaused, isMuted, update, horn, skid, crash, spikeHit, chime, click };
})(window.HR);
