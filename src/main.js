/* Highway Runner: Lorry Chase — ES module entry point (Three.js + Blender GLB assets) */
import './three/setup.js';
import './core/utils.js';
import './core/config.js';
import './core/audio.js';
import './core/input.js';
import './core/camera.js';
import './core/world.js';
import './core/entities.js';
import './core/police.js';
import './core/hud.js';
import './three/renderer.js';
import './three/cabinOverlay.js';
import './core/game.js';
import './core/screens.js';

window.addEventListener('DOMContentLoaded', function () {
  HR.game.boot();
  HR.screens.wire();
  HR.screens.refreshTitle();
  window.__HR = HR;
});
