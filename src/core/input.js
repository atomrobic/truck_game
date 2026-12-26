/* Highway Runner: Lorry Chase — touch wheel, pedals, switches & keyboard */
(function (HR) {
  'use strict';

  const state = {
    steer: 0, accel: 0, brake: 0, handbrake: false,
    horn: false, indicator: 0, headlights: false, wipers: false,
    orbitYaw: 0, orbitPitch: 0, orbitZoom: 0
  };
  const keys = {};
  let touchAccel = 0, touchBrake = 0, touchHandbrake = false;
  let wheelEl, wheelAngle = 0, dragPointer = null, lastDragX = 0;
  let orbitPointer = null, orbitLastX = 0, orbitLastY = 0;
  const pressedPointers = {};
  const cb = { camera: null, pause: null, hornDown: null };

  function $(id) { return document.getElementById(id); }

  function setWheelVisual(angle) {
    wheelAngle = angle;
    if (wheelEl) wheelEl.style.transform = 'rotate(' + angle.toFixed(1) + 'deg)';
  }

  const releasers = [];
  function bindHold(el, onDown, onUp) {
    if (!el) return;
    let pid = null;
    const release = () => { pid = null; el.classList.remove('pressed'); delete el.dataset.active; onUp(); };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); HR.audio.unlock();
      pid = e.pointerId;
      try { el.setPointerCapture(pid); } catch (_) {}
      el.classList.add('pressed'); el.dataset.active = '1';
      onDown();
    });
    const up = e => { if (e.pointerId === pid) release(); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up);
    releasers.push(release);
  }

  // Let go of everything (pause, app switch, new level) so nothing stays stuck
  function releaseAll() {
    for (const r of releasers) r();
    for (const k in keys) keys[k] = false;
    dragPointer = null; orbitPointer = null;
    state.accel = 0; state.brake = 0; state.handbrake = false; state.horn = false;
  }

  function init() {
    wheelEl = $('steering-wheel');
    // Stop the phone from scrolling, zooming or long-press selecting while playing
    const css = document.createElement('style');
    css.textContent = '#app,#app *{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}#screen-garage,#screen-garage *,#screen-levels,#screen-levels *,#screen-brief,#screen-news,#screen-result{touch-action:pan-y}';
    document.head.appendChild(css);
    document.addEventListener('contextmenu', e => e.preventDefault());
    if (wheelEl) {
      wheelEl.addEventListener('pointerdown', e => {
        e.preventDefault(); HR.audio.unlock();
        dragPointer = e.pointerId;
        lastDragX = e.clientX;
        wheelEl.setPointerCapture && wheelEl.setPointerCapture(e.pointerId);
      });
      wheelEl.addEventListener('pointermove', e => {
        if (e.pointerId !== dragPointer) return;
        e.preventDefault();
        const dx = e.clientX - lastDragX;
        lastDragX = e.clientX;
        state.steer = HR.util.clamp(state.steer + dx / 90, -1, 1);
        setWheelVisual(state.steer * 140);
      });
      const release = e => { if (e.pointerId === dragPointer) dragPointer = null; };
      wheelEl.addEventListener('pointerup', release);
      wheelEl.addEventListener('pointercancel', release);
      wheelEl.addEventListener('lostpointercapture', release);
    }

    state.touchSteer = 0;
    bindHold($('steer-left'), () => state.touchSteer = -1, () => { if (state.touchSteer === -1) state.touchSteer = 0; });
    bindHold($('steer-right'), () => state.touchSteer = 1, () => { if (state.touchSteer === 1) state.touchSteer = 0; });
    bindHold($('pedal-accel'), () => touchAccel = 1, () => touchAccel = 0);
    bindHold($('pedal-brake'), () => touchBrake = 1, () => touchBrake = 0);
    bindHold($('btn-horn'), () => { state.horn = true; HR.audio.unlock(); HR.audio.horn(); cb.hornDown && cb.hornDown(); },
      () => state.horn = false);
    bindHold($('pedal-handbrake'), () => { touchHandbrake = true; $('pedal-handbrake').classList.add('active'); },
      () => { touchHandbrake = false; $('pedal-handbrake').classList.remove('active'); });

    const indL = $('btn-ind-left'), indR = $('btn-ind-right');
    indL && indL.addEventListener('pointerdown', e => { e.preventDefault(); toggleIndicator(-1); });
    indR && indR.addEventListener('pointerdown', e => { e.preventDefault(); toggleIndicator(1); });
    const lights = $('btn-lights');
    lights && lights.addEventListener('pointerdown', e => { e.preventDefault(); state.headlights = !state.headlights; lights.classList.toggle('active', state.headlights); });
    const wipers = $('btn-wipers');
    wipers && wipers.addEventListener('pointerdown', e => { e.preventDefault(); state.wipers = !state.wipers; wipers.classList.toggle('active', state.wipers); });
    const cam = $('btn-camera');
    cam && cam.addEventListener('pointerdown', e => { e.preventDefault(); state.orbitYaw = 0; state.orbitPitch = 0; state.orbitZoom = 0; cb.camera && cb.camera(); });
    const pause = $('btn-pause');
    pause && pause.addEventListener('pointerdown', e => { e.preventDefault(); cb.pause && cb.pause(); });

    // 360-degree mouse & touch orbit around the truck on the 3D viewport
    const rootEl = $('game-root');
    if (rootEl) {
      rootEl.addEventListener('pointerdown', e => {
        if (orbitPointer !== null || e.pointerType === 'touch') return;
        orbitPointer = e.pointerId;
        orbitLastX = e.clientX;
        orbitLastY = e.clientY;
        rootEl.setPointerCapture && rootEl.setPointerCapture(e.pointerId);
      });
      rootEl.addEventListener('pointermove', e => {
        if (e.pointerId !== orbitPointer) return;
        const dx = e.clientX - orbitLastX;
        const dy = e.clientY - orbitLastY;
        orbitLastX = e.clientX;
        orbitLastY = e.clientY;
        state.orbitYaw -= dx * 0.008;
        state.orbitPitch = HR.util.clamp(state.orbitPitch + dy * 0.006, -0.18, 0.85);
      });
      const endOrbit = e => { if (e.pointerId === orbitPointer) orbitPointer = null; };
      rootEl.addEventListener('pointerup', endOrbit);
      rootEl.addEventListener('pointercancel', endOrbit);
      rootEl.addEventListener('dblclick', () => { state.orbitYaw = 0; state.orbitPitch = 0; state.orbitZoom = 0; });
      rootEl.addEventListener('wheel', e => {
        state.orbitZoom = HR.util.clamp(state.orbitZoom + e.deltaY * 0.006, -3.5, 8);
      }, { passive: true });
    }

    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      HR.audio.unlock();
      if (k === 'h' && !e.repeat) { HR.audio.horn(); cb.hornDown && cb.hornDown(); }
      if (k === 'q' && !e.repeat) toggleIndicator(-1);
      if (k === 'e' && !e.repeat) toggleIndicator(1);
      if (k === 'l' && !e.repeat && lights) { state.headlights = !state.headlights; lights.classList.toggle('active', state.headlights); }
      if (k === 'p' && !e.repeat && wipers) { state.wipers = !state.wipers; wipers.classList.toggle('active', state.wipers); }
      if (k === 'c' && !e.repeat) cb.camera && cb.camera();
      if (k === 'escape' && !e.repeat) cb.pause && cb.pause();
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
    document.addEventListener('visibilitychange', releaseAll);
    window.addEventListener('blur', () => {
      releaseAll();
      for (const k in keys) keys[k] = false;
      touchAccel = 0; touchBrake = 0; touchHandbrake = false;
      state.accel = 0; state.brake = 0; state.handbrake = false; state.horn = false;
    });
  }

  function toggleIndicator(dir) {
    state.indicator = state.indicator === dir ? 0 : dir;
    const l = $('btn-ind-left'), r = $('btn-ind-right');
    l && l.classList.toggle('active', state.indicator === -1);
    r && r.classList.toggle('active', state.indicator === 1);
    HR.audio.click(1250, 0.03, 0.05);
  }

  function update(dt) {
    // Keyboard steers smoothly; drag input holds its own wheel angle
    let kSteer = state.touchSteer || 0;
    if (keys['arrowleft'] || keys['a']) kSteer -= 1;
    if (keys['arrowright'] || keys['d']) kSteer += 1;
    if (kSteer !== 0) {
      state.steer = HR.util.clamp(state.steer + kSteer * dt * 5.5, -1, 1);
      setWheelVisual(state.steer * 140);
    } else if (dragPointer === null) {
      state.steer = HR.util.damp(state.steer, 0, 8.0, dt);
      setWheelVisual(state.steer * 140);
    }
    const keyAccel = (keys['arrowup'] || keys['w']) ? 1 : 0;
    const keyBrake = (keys['arrowdown'] || keys['s']) ? 1 : 0;
    state.accel = Math.max(touchAccel, keyAccel);
    state.brake = Math.max(touchBrake, keyBrake);
    state.handbrake = touchHandbrake || !!keys[' '];
  }

  function reset() {
    releaseAll();
    touchAccel = 0; touchBrake = 0; touchHandbrake = false;
    orbitPointer = null;
    state.steer = 0; state.accel = 0; state.brake = 0; state.handbrake = false;
    state.indicator = 0; state.horn = false;
    state.orbitYaw = 0; state.orbitPitch = 0; state.orbitZoom = 0;
    setWheelVisual(0);
    for (const id of ['btn-ind-left', 'btn-ind-right', 'pedal-handbrake']) {
      const el = $(id); el && el.classList.remove('active');
    }
  }

  HR.input = { releaseAll, state, init, update, reset, cb, setWheelVisual };
})(window.HR);
