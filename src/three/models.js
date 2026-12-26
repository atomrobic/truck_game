/* Highway Runner: Lorry Chase — procedural 3D vehicle & scenery models (Three.js) */
const HR = window.HR;
const THREE = HR.THREE;
export const S3 = 0.03; // world units -> metres
  const M = v => v * S3;

  const texCache = {};
  function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    texCache[key] = tex;
    return tex;
  }
  function noiseFill(ctx, w, h, base, speck, seed) {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const rnd = HR.util.rng(seed || 17);
    for (let i = 0; i < w * h * 0.012; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)';
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }

  function mat(color, roughness, metalness, extra) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color, roughness: roughness == null ? 0.65 : roughness,
      metalness: metalness == null ? 0.2 : metalness
    }, extra || {}));
  }
  function box(w, h, d, material) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  }
  function cyl(rt, rb, h, seg, material) {
    return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), material);
  }
  function add(parent, mesh, x, y, z, rx, ry, rz) {
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function wheel(parent, x, y, z, r, w) {
    const g = new THREE.Group();
    const rubber = mat('#14171b', 0.9, 0.05);
    const rim = mat('#aab6c2', 0.35, 0.75);
    add(g, cyl(r, r, w, 14, rubber), 0, 0, 0, 0, 0, Math.PI / 2);
    add(g, cyl(r * 0.55, r * 0.55, w + 0.02, 12, rim), 0, 0, 0, 0, 0, Math.PI / 2);
    add(g, cyl(r * 0.18, r * 0.18, w + 0.05, 8, mat('#3c4652', 0.4, 0.7)), 0, 0, 0, 0, 0, Math.PI / 2);
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function lamp(parent, x, y, z, w, h, color, intensity) {
    const m = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: intensity == null ? 2.2 : intensity,
      roughness: 0.2, metalness: 0.1
    });
    return add(parent, box(w, h, 0.06, m), x, y, z);
  }

  // ---------- Textures ----------
  function containerSideTex() {
    return canvasTex('containerSide', 512, 256, (c, w, h) => {
      noiseFill(c, w, h, '#cdd7dd', 1, 31);
      // corrugation shading
      for (let x = 0; x < w; x += 16) {
        c.fillStyle = 'rgba(255,255,255,.20)'; c.fillRect(x, 0, 4, h);
        c.fillStyle = 'rgba(24,36,46,.20)'; c.fillRect(x + 8, 0, 4, h);
      }
      c.fillStyle = '#d97f1c'; c.fillRect(0, h * 0.36, w, 40);
      c.fillStyle = '#176650'; c.fillRect(0, h * 0.36 + 40, w, 10);
      c.fillStyle = '#f8ecd0'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center';
      c.fillText('KERALA PORT LINE', w / 2, h * 0.36 + 28);
      // rust & grime along bottom
      const gr = c.createLinearGradient(0, h * 0.7, 0, h);
      gr.addColorStop(0, 'rgba(80,55,35,0)'); gr.addColorStop(1, 'rgba(70,48,28,.42)');
      c.fillStyle = gr; c.fillRect(0, h * 0.7, w, h * 0.3);
      const rnd = HR.util.rng(55);
      for (let i = 0; i < 40; i++) {
        c.strokeStyle = 'rgba(120,62,28,.25)'; c.lineWidth = 1 + rnd() * 2;
        const x = rnd() * w, y = h * 0.45 + rnd() * h * 0.3;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y + 20 + rnd() * 50); c.stroke();
      }
    });
  }
  function containerRearTex() {
    return canvasTex('containerRear', 256, 256, (c, w, h) => {
      noiseFill(c, w, h, '#d5dfe5', 1, 32);
      for (let x = 8; x < w - 8; x += 12) {
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, 8, 3, h - 16);
        c.fillStyle = 'rgba(20,32,42,.18)'; c.fillRect(x + 5, 8, 3, h - 16);
      }
      c.fillStyle = '#d97f1c'; c.fillRect(4, 36, w - 8, 36);
      c.fillStyle = '#176650'; c.fillRect(4, 72, w - 8, 9);
      c.fillStyle = '#f8ecd0'; c.font = 'bold 19px sans-serif'; c.textAlign = 'center';
      c.fillText('KERALA PORT LINE', w / 2, 60);
      // customs seal
      c.fillStyle = '#f3ebd8'; c.fillRect(w / 2 - 36, 100, 72, 52);
      c.strokeStyle = '#a8382a'; c.lineWidth = 2; c.strokeRect(w / 2 - 33, 103, 66, 46);
      c.fillStyle = '#7c2a20'; c.font = 'bold 12px sans-serif';
      c.fillText('CUSTOMS', w / 2, 124); c.fillText('SEALED', w / 2, 140);
      // reflective chevrons
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#d63b2b' : '#f0e7d2';
        c.beginPath(); c.moveTo(8 + i * 40, 202); c.lineTo(28 + i * 40, 202);
        c.lineTo(18 + i * 40, 232); c.lineTo(-2 + i * 40, 232); c.closePath(); c.fill();
      }
      c.fillStyle = '#1c2530'; c.fillRect(w / 2 - 52, 236, 104, 18);
      c.fillStyle = '#f0e9d7'; c.font = 'bold 12px sans-serif'; c.fillText('KL 01 HR 447', w / 2, 249);
    });
  }
  function policeTex() {
    return canvasTex('policeDecal', 256, 64, (c, w, h) => {
      c.fillStyle = '#e9eef3'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#162a44'; c.fillRect(0, 0, w, 10);
      c.fillStyle = '#162a44'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
      c.fillText('POLICE', w / 2, 46);
    });
  }
  function asphaltTex() {
    return canvasTex('asphalt', 256, 256, (c, w, h) => {
      noiseFill(c, w, h, '#3a4048', 4, 91);
      const rnd = HR.util.rng(92);
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = rnd() > 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.04)';
        c.lineWidth = 0.6 + rnd() * 1.2;
        const x = rnd() * w, y = rnd() * h;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 24 - 12, y + rnd() * 30); c.stroke();
      }
    });
  }
  function grassTex() {
    return canvasTex('grass', 256, 256, (c, w, h) => {
      noiseFill(c, w, h, '#3b5638', 4, 95);
      const rnd = HR.util.rng(96);
      for (let i = 0; i < 180; i++) {
        c.fillStyle = rnd() > 0.5 ? 'rgba(90,130,70,.22)' : 'rgba(20,45,25,.25)';
        c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5);
      }
    });
  }
  function signTex(text, bg, fg) {
    return canvasTex('sign_' + text, 256, 64, (c, w, h) => {
      c.fillStyle = bg || '#e8b23a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = fg || '#20180d'; c.font = 'bold 24px sans-serif'; c.textAlign = 'center';
      c.fillText(text, w / 2, 42);
    });
  }

  // ---------- Vehicles ----------
  export function makeLorryCab() {
    const g = new THREE.Group();
    const W = M(HR.CFG.TRUCK_W), L = M(HR.CFG.CAB_L);
    const orange = mat('#c96c28', 0.42, 0.35);
    const dark = mat('#1a212b', 0.6, 0.3);
    const chrome = mat('#c5d0da', 0.22, 0.85);
    const glass = mat('#2b4a62', 0.12, 0.65, { transparent: true, opacity: 0.88 });

    // chassis & lower cab
    add(g, box(W * 0.96, 1.4, L * 0.96, dark), 0, 0.95, 0);
    add(g, box(W, 1.75, L * 0.78, orange), 0, 1.95, L * 0.03);
    // sleeper / upper cab with aerodynamic fairing
    add(g, box(W * 0.94, 1.35, L * 0.68, orange), 0, 3.35, -L * 0.06);
    const fairing = add(g, box(W * 0.88, 0.55, L * 0.56, mat('#df8c3d', 0.4, 0.3)), 0, 4.12, -L * 0.1);
    fairing.rotation.x = -0.08;
    // windshield & side windows
    add(g, box(W * 0.84, 1.02, 0.06, glass), 0, 3.25, -L * 0.37, -0.16);
    add(g, box(0.06, 0.85, L * 0.38, glass), -W * 0.49, 3.2, -L * 0.08);
    add(g, box(0.06, 0.85, L * 0.38, glass), W * 0.49, 3.2, -L * 0.08);
    // rear cab window
    add(g, box(W * 0.7, 0.62, 0.06, glass), 0, 3.35, L * 0.28);
    // grille & chrome bumper
    add(g, box(W * 0.8, 0.95, 0.08, dark), 0, 1.55, -L * 0.49);
    for (let i = 0; i < 5; i++) add(g, box(W * 0.76, 0.06, 0.1, chrome), 0, 1.2 + i * 0.18, -L * 0.50);
    add(g, box(W * 1.02, 0.34, 0.22, chrome), 0, 0.85, -L * 0.52);
    // headlamps + roof markers
    lamp(g, -W * 0.35, 1.45, -L * 0.51, 0.42, 0.24, '#fff3c4', 2.5);
    lamp(g, W * 0.35, 1.45, -L * 0.51, 0.42, 0.24, '#fff3c4', 2.5);
    lamp(g, -W * 0.3, 4.3, -L * 0.3, 0.12, 0.1, '#ffb42e', 1.5);
    lamp(g, W * 0.3, 4.3, -L * 0.3, 0.12, 0.1, '#ffb42e', 1.5);
    lamp(g, 0, 4.36, -L * 0.32, 0.12, 0.1, '#ffb42e', 1.5);
    // mirrors & exhaust stacks
    for (const s of [-1, 1]) {
      add(g, box(0.08, 0.08, 0.65, chrome), s * (W * 0.55), 3.0, -L * 0.32, 0, 0, s * 0.05);
      add(g, box(0.12, 0.55, 0.28, dark), s * (W * 0.6), 2.9, -L * 0.45);
      add(g, cyl(0.09, 0.09, 3.1, 8, chrome), s * (W * 0.48), 2.6, L * 0.32);
    }
    // wheels: front + dual rear drive axles
    for (const s of [-1, 1]) {
      wheel(g, s * (W * 0.47), 0.56, -L * 0.32, 0.56, 0.34);
      wheel(g, s * (W * 0.47), 0.56, L * 0.22, 0.56, 0.32);
    }
    return g;
  }

  export function makeTrailer() {
    const g = new THREE.Group();
    const W = M(98), L = M(HR.CFG.TRAILER_L);
    const sideTex = containerSideTex(), rearTex = containerRearTex();
    const sideMat = mat('#e0e8ec', 0.55, 0.3, { map: sideTex, bumpMap: sideTex, bumpScale: 0.045 });
    const rearMat = mat('#e0e8ec', 0.55, 0.3, { map: rearTex });
    const dark = mat('#1b2129', 0.75, 0.3);
    const chrome = mat('#aebac5', 0.3, 0.8);

    // chassis rails & underride guard
    add(g, box(W * 0.9, 0.35, L * 0.98, dark), 0, 1.05, 0);
    add(g, box(W * 0.9, 0.24, 0.14, chrome), 0, 0.68, L * 0.52);
    // container box (custom 6-material array)
    const bodyMats = [sideMat, sideMat, mat('#9aa8b3', 0.6, 0.3), dark, rearMat, mat('#9aa8b3', 0.6, 0.3)];
    add(g, box(W, 3.15, L, bodyMats), 0, 2.85, 0);
    // corner castings & locking bars on rear doors
    for (const s of [-1, 1]) {
      add(g, box(0.16, 3.3, 0.16, chrome), s * W * 0.48, 2.85, L * 0.5);
      add(g, box(0.045, 3.0, 0.045, chrome), s * W * 0.41, 2.85, L * 0.52);
      add(g, box(0.04, 3.0, 0.04, chrome), s * W * 0.32, 2.85, L * 0.52);
    }
    add(g, box(0.028, 3.0, 0.028, chrome), 0, 2.85, L * 0.52);
    // tail lamps & mudflaps
    lamp(g, -W * 0.38, 1.45, L * 0.52, 0.42, 0.24, '#ff2332', 2.4);
    lamp(g, W * 0.38, 1.45, L * 0.52, 0.42, 0.24, '#ff2332', 2.4);
    lamp(g, -W * 0.25, 1.45, L * 0.52, 0.18, 0.18, '#fff0c0', 1.3);
    lamp(g, W * 0.25, 1.45, L * 0.52, 0.18, 0.18, '#fff0c0', 1.3);
    for (const s of [-1, 1]) add(g, box(0.65, 0.7, 0.04, dark), s * W * 0.38, 0.55, L * 0.51);
    // dual rear axles
    for (const s of [-1, 1]) {
      wheel(g, s * W * 0.46, 0.55, L * 0.28, 0.55, 0.28);
      wheel(g, s * W * 0.46, 0.55, L * 0.38, 0.55, 0.28);
    }
    return g;
  }

  export function makeJeep() {
    const g = new THREE.Group();
    const W = M(70), L = M(126);
    const white = mat('#dfe7ee', 0.35, 0.35);
    const navy = mat('#1f3552', 0.5, 0.25);
    const dark = mat('#171e28', 0.7, 0.2);
    const glass = mat('#2d4d68', 0.1, 0.6, { transparent: true, opacity: 0.85 });
    add(g, box(W, 0.85, L, white), 0, 0.9, 0);
    add(g, box(W * 0.92, 0.9, L * 0.55, navy), 0, 1.72, L * 0.06);
    add(g, box(W * 0.84, 0.68, 0.05, glass), 0, 1.75, -L * 0.22, -0.14);
    add(g, box(W * 0.8, 0.55, 0.05, glass), 0, 1.75, L * 0.34);
    add(g, box(W * 0.94, 0.22, 0.18, dark), 0, 0.68, -L * 0.51);
    add(g, box(W * 0.94, 0.22, 0.18, dark), 0, 0.68, L * 0.51);
    // lightbar
    add(g, box(W * 0.62, 0.12, 0.2, dark), 0, 2.24, 0.05);
    lamp(g, -W * 0.18, 2.34, 0.05, 0.42, 0.18, '#ff2a3d', 3);
    lamp(g, W * 0.18, 2.34, 0.05, 0.42, 0.18, '#2b8fff', 3);
    // decal panel on doors
    const decal = mat('#ffffff', 0.4, 0.2, { map: policeTex() });
    add(g, box(0.03, 0.38, L * 0.34, decal), -W * 0.51, 1.22, 0);
    add(g, box(0.03, 0.38, L * 0.34, decal), W * 0.51, 1.22, 0);
    lamp(g, -W * 0.36, 1.05, L * 0.52, 0.28, 0.2, '#ff2332', 2);
    lamp(g, W * 0.36, 1.05, L * 0.52, 0.28, 0.2, '#ff2332', 2);
    // spare wheel on rear
    add(g, cyl(0.36, 0.36, 0.16, 12, dark), 0, 1.35, L * 0.54, Math.PI / 2);
    for (const s of [-1, 1]) {
      wheel(g, s * W * 0.48, 0.42, -L * 0.32, 0.42, 0.24);
      wheel(g, s * W * 0.48, 0.42, L * 0.32, 0.42, 0.24);
    }
    return g;
  }

  export function makeCar(color) {
    const g = new THREE.Group();
    const W = M(70), L = M(128);
    const paint = mat(color || '#b83b42', 0.3, 0.45);
    const glass = mat('#2a465e', 0.1, 0.6, { transparent: true, opacity: 0.86 });
    const dark = mat('#181e26', 0.75, 0.2);
    add(g, box(W, 0.62, L, paint), 0, 0.72, 0);
    add(g, box(W * 0.86, 0.58, L * 0.5, paint), 0, 1.28, L * 0.04);
    add(g, box(W * 0.8, 0.44, 0.04, glass), 0, 1.3, -L * 0.21, -0.2);
    add(g, box(W * 0.78, 0.4, 0.04, glass), 0, 1.3, L * 0.29, 0.18);
    lamp(g, -W * 0.35, 0.78, L * 0.51, 0.3, 0.18, '#ff2332', 2);
    lamp(g, W * 0.35, 0.78, L * 0.51, 0.3, 0.18, '#ff2332', 2);
    lamp(g, -W * 0.35, 0.78, -L * 0.51, 0.28, 0.16, '#fff4cc', 1.6);
    lamp(g, W * 0.35, 0.78, -L * 0.51, 0.28, 0.16, '#fff4cc', 1.6);
    for (const s of [-1, 1]) {
      wheel(g, s * W * 0.47, 0.36, -L * 0.3, 0.36, 0.2);
      wheel(g, s * W * 0.47, 0.36, L * 0.3, 0.36, 0.2);
    }
    return g;
  }

  export function makeBus() {
    const g = new THREE.Group();
    const W = M(84), L = M(210);
    const teal = mat('#2a8b77', 0.4, 0.3);
    const cream = mat('#d9e2e2', 0.5, 0.2);
    const glass = mat('#29485e', 0.1, 0.6, { transparent: true, opacity: 0.85 });
    const dark = mat('#161d25', 0.75, 0.2);
    add(g, box(W, 2.4, L, teal), 0, 1.7, 0);
    add(g, box(W * 0.98, 0.28, L * 0.98, cream), 0, 3.0, 0);
    add(g, box(W * 0.88, 0.7, 0.05, glass), 0, 2.1, -L * 0.5);
    add(g, box(W * 0.88, 0.6, 0.05, glass), 0, 2.1, L * 0.5);
    for (const s of [-1, 1]) {
      for (let i = -3; i <= 3; i++) add(g, box(0.04, 0.72, 0.72, glass), s * W * 0.5, 2.15, i * 0.85);
    }
    add(g, box(W * 0.7, 0.22, 0.04, mat(signTex('KERALA RTC', '#e8b23a'))), 0, 1.05, L * 0.51);
    lamp(g, -W * 0.36, 0.85, L * 0.51, 0.3, 0.22, '#ff2332', 2);
    lamp(g, W * 0.36, 0.85, L * 0.51, 0.3, 0.22, '#ff2332', 2);
    for (const s of [-1, 1]) {
      wheel(g, s * W * 0.47, 0.48, -L * 0.34, 0.48, 0.26);
      wheel(g, s * W * 0.47, 0.48, L * 0.34, 0.48, 0.26);
    }
    return g;
  }

  export function makeAuto() {
    const g = new THREE.Group();
    const W = M(54), L = M(88);
    const yellow = mat('#e6b92e', 0.4, 0.3);
    const dark = mat('#181d24', 0.7, 0.2);
    add(g, box(W * 0.9, 0.75, L * 0.92, yellow), 0, 0.65, 0);
    add(g, box(W * 0.9, 0.95, L * 0.62, dark), 0, 1.45, L * 0.1);
    add(g, box(W * 0.88, 0.12, L * 0.66, yellow), 0, 1.98, L * 0.1);
    add(g, box(W * 0.72, 0.5, 0.04, mat('#2b485e', 0.1, 0.5)), 0, 1.32, L * 0.42);
    lamp(g, 0, 1.0, L * 0.47, 0.18, 0.16, '#ff2332', 1.6);
    lamp(g, 0, 0.85, -L * 0.47, 0.2, 0.15, '#fff3c0', 1.4);
    wheel(g, 0, 0.32, -L * 0.36, 0.32, 0.16);
    for (const s of [-1, 1]) wheel(g, s * W * 0.42, 0.32, L * 0.28, 0.32, 0.16);
    return g;
  }

  export function makeBike() {
    const g = new THREE.Group();
    const dark = mat('#202a35', 0.5, 0.4);
    add(g, box(0.38, 0.45, 1.5, dark), 0, 0.72, 0);
    add(g, cyl(0.12, 0.12, 0.6, 8, mat('#2b3542')), 0, 1.1, -0.42, -0.35);
    add(g, new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mat('#e6e9ee', 0.35, 0.2)), 0, 1.42, -0.1);
    lamp(g, 0, 0.95, 1.1, 0.16, 0.12, '#ff2332', 1.8);
    wheel(g, 0, 0.32, -0.68, 0.32, 0.12);
    wheel(g, 0, 0.32, 0.68, 0.32, 0.12);
    return g;
  }

  export function makeHelicopter() {
    const g = new THREE.Group();
    const body = mat('#1d2c40', 0.4, 0.45);
    const glass = mat('#8ab6d2', 0.1, 0.6, { transparent: true, opacity: 0.8 });
    const fus = add(g, new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), body), 0, 0, 0);
    fus.scale.set(0.9, 0.8, 1.7);
    add(g, new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), glass), 0, 0.2, -1.0);
    add(g, box(0.25, 0.25, 4.2, body), 0, 0.3, 3.2);
    add(g, box(0.1, 0.9, 0.7, body), 0, 0.7, 5.1);
    add(g, cyl(0.08, 0.08, 0.9, 8, mat('#39485a')), 0, 1.4, 0);
    const rotor = new THREE.Group();
    add(rotor, box(8.5, 0.07, 0.28, mat('#222c38', 0.5, 0.5)), 0, 1.9, 0);
    add(rotor, box(0.28, 0.07, 8.5, mat('#222c38', 0.5, 0.5)), 0, 1.9, 0);
    g.add(rotor);
    g.userData.rotor = rotor;
    lamp(g, 0, -1.1, 0, 0.2, 0.2, '#fff4cc', 3);
    return g;
  }

  // ---------- Obstacles & scenery ----------
  export function makeBarricade() {
    const g = new THREE.Group();
    const board = canvasTex('barricade', 256, 64, (c, w, h) => {
      c.fillStyle = '#d95526'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4ead4';
      for (let x = -40; x < w + 40; x += 48) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 24, 0); c.lineTo(x - 4, h); c.lineTo(x - 28, h); c.closePath(); c.fill();
      }
    });
    add(g, box(3.6, 0.72, 0.14, mat('#ffffff', 0.5, 0.2, { map: board })), 0, 0.85, 0);
    for (const s of [-1, 1]) add(g, box(0.12, 0.9, 0.12, mat('#9ba7b2', 0.4, 0.6)), s * 1.6, 0.45, 0);
    lamp(g, -1.4, 1.28, 0, 0.16, 0.16, '#ff3044', 3);
    lamp(g, 1.4, 1.28, 0, 0.16, 0.16, '#ff3044', 3);
    return g;
  }
  export function makeSpikes() {
    const g = new THREE.Group();
    add(g, box(3.9, 0.14, 0.45, mat('#1b2028', 0.6, 0.5)), 0, 0.07, 0);
    const steel = mat('#c8d3dc', 0.25, 0.85);
    for (let i = -6; i <= 6; i++) {
      const cone = add(g, new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), steel), i * 0.29, 0.22, 0);
      cone.rotation.z = (i % 2 ? 0.12 : -0.12);
    }
    return g;
  }
  export function makePalm() {
    const g = new THREE.Group();
    const trunk = cyl(0.16, 0.28, 7.5, 8, mat('#6b5035', 0.9, 0.05));
    add(g, trunk, 0, 3.75, 0);
    const frondMat = mat('#2c6d3e', 0.85, 0.02, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const leaf = add(g, box(0.48, 0.04, 3.4, frondMat), Math.sin(a) * 1.5, 7.3 - (i % 2) * 0.25, Math.cos(a) * 1.5, 0.25, a, 0);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = 0.28;
    }
    return g;
  }
  export function makeTree() {
    const g = new THREE.Group();
    add(g, cyl(0.2, 0.32, 3.2, 8, mat('#5a4028', 0.9, 0.02)), 0, 1.6, 0);
    const leaf = mat('#2b5e37', 0.9, 0.02);
    for (const [x, y, z, r] of [[0, 4.2, 0, 1.7], [1.1, 3.7, 0.6, 1.2], [-0.9, 3.9, -0.5, 1.3], [0.3, 5.1, 0.4, 1.2]]) {
      add(g, new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), leaf), x, y, z);
    }
    return g;
  }
  export function makeShop() {
    const g = new THREE.Group();
    const W = 6, H = 4.2, D = 5;
    const body = mat('#c7b397', 0.85, 0.05, { map: canvasTex('shopWall', 128, 128, (c, w, h) => noiseFill(c, w, h, '#cdb99c', 2, 41)) });
    add(g, box(W, H, D, body), 0, H / 2, 0);
    const roof = add(g, box(W + 0.6, 0.24, D + 0.6, mat('#9b3c2b', 0.75, 0.1)), 0, H + 0.45, 0);
    roof.rotation.z = 0.08;
    add(g, box(W * 0.9, 0.7, 0.1, mat(signTex('HOTEL • TEA • FUEL', '#e8b23a'))), 0, 3.35, D / 2 + 0.06);
    add(g, box(W * 0.86, 0.9, 0.06, mat('#24313c', 0.6, 0.2)), 0, 2.1, D / 2 + 0.04);
    add(g, box(W + 0.2, 0.12, 1.1, mat('#e8d8b4', 0.8, 0.05)), 0, 2.9, D / 2 + 0.55);
    return g;
  }
  export function makeLamp() {
    const g = new THREE.Group();
    add(g, cyl(0.07, 0.11, 7.5, 8, mat('#4b5662', 0.5, 0.6)), 0, 3.75, 0);
    add(g, box(1.2, 0.08, 0.08, mat('#4b5662', 0.5, 0.6)), 0.55, 7.45, 0);
    lamp(g, 1.05, 7.35, 0, 0.36, 0.16, '#ffe6a6', 1.8);
    return g;
  }
  export function makeTollBooth() {
    const g = new THREE.Group();
    add(g, box(3.6, 3.4, 3.2, mat('#d6dee3', 0.55, 0.2)), 0, 1.7, 0);
    add(g, box(3.8, 0.7, 3.4, mat('#176949', 0.5, 0.2)), 0, 3.6, 0);
    add(g, box(3.2, 0.6, 0.06, mat(signTex('TOLL PLAZA', '#176949', '#fff1cc'))), 0, 3.6, 1.72);
    add(g, box(2.4, 1.0, 0.06, mat('#8bbcd4', 0.15, 0.6)), 0, 2.1, 1.62);
    return g;
  }
  export function makeCrane() {
    const g = new THREE.Group();
    const steel = mat('#e0a52c', 0.45, 0.5);
    add(g, box(0.45, 14, 0.45, steel), 0, 7, 0);
    add(g, box(9, 0.4, 0.4, steel), 3.5, 14, 0);
    add(g, box(2.4, 1.2, 1.4, mat('#c44a36', 0.5, 0.3)), 6.5, 12.5, 0);
    add(g, box(3.2, 2.2, 6, mat('#2f6b7d', 0.6, 0.3)), -2.5, 1.1, 0);
    add(g, box(3.2, 2.2, 6, mat('#d96a37', 0.6, 0.3)), -2.5, 3.3, 0);
    return g;
  }
  export function makeCliff() {
    const g = new THREE.Group();
    const rock = mat('#6f6554', 0.95, 0.02);
    add(g, new THREE.Mesh(new THREE.ConeGeometry(4.5, 10, 6), rock), 0, 5, 0);
    return g;
  }
  export function makeHideout() {
    const g = new THREE.Group();
    add(g, box(7, 0.4, 8, mat('#e4ebee', 0.5, 0.25)), 0, 4.0, 0);
    add(g, box(7.1, 0.7, 0.2, mat(signTex('FUEL • HIDE', '#1d7557', '#f7e7bc'))), 0, 4.3, 4.05);
    for (const x of [-2.6, 2.6]) add(g, box(0.24, 4, 0.24, mat('#5b6875', 0.5, 0.6)), x, 2, -3.4);
    for (const x of [-1.5, 1.5]) {
      add(g, box(0.9, 1.8, 0.7, mat('#e0e7eb', 0.4, 0.3)), x, 0.9, 0);
      add(g, box(0.6, 0.3, 0.1, mat('#f0a62a', 0.3, 0.4)), x, 1.55, 0.36);
    }
    return g;
  }

  export function makeSkid() {
    const g = new THREE.Group();
    add(g, box(0.28, 0.008, 2.0, new THREE.MeshStandardMaterial({
      color: 0x0b0d10, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false
    })), 0, 0, 0);
    return g;
  }
  export function makeTunnel() {
    const g = new THREE.Group();
    const concrete = mat('#6f7984', 0.85, 0.08);
    const dark = mat('#161c24', 0.9, 0.05);
    add(g, box(1.2, 5.4, 13, concrete), -5.6, 2.7, 0);
    add(g, box(1.2, 5.4, 13, concrete), 5.6, 2.7, 0);
    add(g, box(12.4, 0.7, 13, dark), 0, 5.5, 0);
    add(g, box(12.4, 0.7, 0.35, concrete), 0, 5.3, -6.5);
    return g;
  }

  export const ASSET_BUILDERS = {
    cab: makeLorryCab, trailer: makeTrailer, jeep: makeJeep, car: makeCar, bus: makeBus,
    auto: makeAuto, bike: makeBike, heli: makeHelicopter, barricade: makeBarricade,
    spikes: makeSpikes, palm: makePalm, tree: makeTree, shop: makeShop, lamp: makeLamp,
    toll_booth: makeTollBooth, crane: makeCrane, cliff: makeCliff, hideout: makeHideout,
    skid: makeSkid, tunnel: makeTunnel
  };
export { canvasTex, mat, box, asphaltTex, grassTex, signTex, noiseFill };
HR.Models = { ASSET_BUILDERS, S3 };
