/* Highway Runner: Lorry Chase — Three.js 3D world renderer */
import { ASSET_BUILDERS, S3, mat, asphaltTex, grassTex } from './models.js';
import { loadAssets } from './assetLoader.js';

const HR = window.HR;
const THREE = HR.THREE;
  const clamp = HR.util.clamp, damp = HR.util.damp, lerp = HR.util.lerp;
  const W = HR.CFG.W, H = HR.CFG.H;

  class Renderer3D {
    constructor(container) {
      const THREE = HR.THREE;
      const vw = window.innerWidth || W, vh = window.innerHeight || H;
      const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || vw < 900;
      this.renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(vw, vh, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      container.appendChild(this.renderer.domElement);
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.display = 'block';

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(58, vw / vh, 0.3, 520);

      // Lighting
      this.hemi = new THREE.HemisphereLight(0xbcd7ee, 0x3b4d36, 1.0);
      this.scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xffdfb0, 1.7);
      this.sun.castShadow = true;
      const sm = isMobile ? 512 : 1024;
      this.sun.shadow.mapSize.set(sm, sm);
      this.sun.shadow.camera.near = 1;
      this.sun.shadow.camera.far = 180;
      const b = 48;
      this.sun.shadow.camera.left = -b; this.sun.shadow.camera.right = b;
      this.sun.shadow.camera.top = b; this.sun.shadow.camera.bottom = -b;
      this.sun.shadow.bias = -0.0004;
      this.scene.add(this.sun);
      this.scene.add(this.sun.target);

      // Distant 3D mountain/hill horizon ring & sun/moon disc
      const hillGeo = new THREE.CylinderGeometry(185, 195, 28, 48, 1, true);
      const hPos = hillGeo.attributes.position;
      for (let i = 0; i < hPos.count; i++) {
        if (hPos.getY(i) > 0) {
          const ang = Math.atan2(hPos.getZ(i), hPos.getX(i));
          const peak = 8 + Math.sin(ang * 5) * 6 + Math.cos(ang * 11) * 4 + Math.sin(ang * 19) * 2.5;
          hPos.setY(i, peak);
        }
      }
      hillGeo.computeVertexNormals();
      this.hillRing = new THREE.Mesh(hillGeo, new THREE.MeshBasicMaterial({
        color: '#3c5260', side: THREE.BackSide, fog: true
      }));
      this.scene.add(this.hillRing);

      this.sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(9, 24),
        new THREE.MeshBasicMaterial({ color: '#ffe5a8', fog: false })
      );
      this.scene.add(this.sunDisc);

      // Ground
      const gTex = grassTex(); gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.repeat.set(60, 60);
      this.ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600),
        mat('#ffffff', 0.94, 0.02, { map: gTex }));
      this.ground.rotation.x = -Math.PI / 2;
      this.ground.receiveShadow = true;
      this.scene.add(this.ground);

      // Dynamic road ribbon (asphalt + shoulders + kerbs)
      this.ROAD_STEP = 45;
      this.ROAD_N = 120;
      this.roadMesh = this.makeRibbon(this.ROAD_N, mat('#ffffff', 0.78, 0.12, { map: asphaltTex() }), 0.02);
      this.shoulderMesh = this.makeRibbon(this.ROAD_N, mat('#8f8674', 0.9, 0.05), 0.0);
      this.kerbL = this.makeRibbon(this.ROAD_N, mat('#b8ae97', 0.8, 0.1), 0.05);
      this.kerbR = this.makeRibbon(this.ROAD_N, mat('#b8ae97', 0.8, 0.1), 0.05);

      // Lane dashes (instanced)
      this.dashMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.14, 0.02, 1.6),
        mat('#ece0b4', 0.7, 0.05), 90);
      this.dashMesh.castShadow = false; this.dashMesh.receiveShadow = true;
      this.scene.add(this.dashMesh);

      // Roadside reflector bollards for 3D depth & speed feel
      this.postMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.12, 0.65, 0.12),
        mat('#f5b942', 0.35, 0.25, { emissive: '#ff9818', emissiveIntensity: 0.35 }), 120);
      this.postMesh.castShadow = true; this.postMesh.receiveShadow = true;
      this.scene.add(this.postMesh);
      this.dummy = new THREE.Object3D();

      // Guardrails for ghat/bridge
      this.railL = this.makeRibbon(this.ROAD_N, mat('#a9a496', 0.45, 0.6), 0.6);
      this.railR = this.makeRibbon(this.ROAD_N, mat('#a9a496', 0.45, 0.6), 0.6);

      // Pools
      this.pools = {};
      this.builders = Object.assign({}, ASSET_BUILDERS);
      this.skyCache = {};
      this.envCache = {};
      this.pmrem = new THREE.PMREMGenerator(this.renderer);
      this.pmrem.compileEquirectangularShader();

      // Additive glow sprites for headlights, brake lights & sirens
      const glowTex = (() => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const x = c.getContext('2d');
        const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 64, 64);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })();
      const makeHalo = (color, scale) => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sp.scale.setScalar(scale);
        sp.visible = false;
        this.scene.add(sp);
        return sp;
      };
      this.haloHeadL = makeHalo(0xffe8a6, 2.6);
      this.haloHeadR = makeHalo(0xffe8a6, 2.6);
      this.haloBrakeL = makeHalo(0xff2838, 1.5);
      this.haloBrakeR = makeHalo(0xff2838, 1.5);
      this.haloSiren = makeHalo(0xff263d, 3.2);

      // Vehicle lighting
      this.headL = new THREE.SpotLight(0xffe9b0, 0, 65, 0.52, 0.45, 1.4);
      this.headR = new THREE.SpotLight(0xffe9b0, 0, 65, 0.52, 0.45, 1.4);
      this.scene.add(this.headL, this.headL.target, this.headR, this.headR.target);
      this.sirenLight = new THREE.PointLight(0xff263d, 0, 18, 1.5);
      this.scene.add(this.sirenLight);
      this.heliSpot = new THREE.SpotLight(0xfff6cc, 0, 60, 0.4, 0.5, 1.2);
      this.scene.add(this.heliSpot, this.heliSpot.target);

      // Rain particles
      const rn = 450;
      this.rainPos = new Float32Array(rn * 3);
      for (let i = 0; i < rn; i++) {
        this.rainPos[i * 3] = (Math.random() - 0.5) * 70;
        this.rainPos[i * 3 + 1] = Math.random() * 28;
        this.rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
      this.rain = new THREE.Points(rg, new THREE.PointsMaterial({
        color: 0xd4eaf7, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false
      }));
      this.rain.visible = false;
      this.scene.add(this.rain);

      // Camera smoothing state
      this.camPos = new THREE.Vector3(0, 8, 14);
      this.camLook = new THREE.Vector3(0, 2, -3);
      this.raycaster = new THREE.Raycaster();
      this.rayDown = new THREE.Vector3(0, -1, 0);
      this.rayOrigin = new THREE.Vector3();
      this.map3d = null;
      this.lastTy = 0;
      this.lastRayX = 1e9;
      this.lastRayZ = 1e9;
      this.lastPitch = 0;
      this.lightning = 0;
      this.assetsReady = false;

      loadAssets(this.builders).then(() => {
        this.assetsReady = true;
        for (const k in this.pools) {
          for (const o of this.pools[k]) this.scene.remove(o);
        }
        this.pools = {};
      });
    }

    makeRibbon(n, material, yOff) {
      const THREE = HR.THREE;
      const geom = new THREE.BufferGeometry();
      const positions = new Float32Array((n + 1) * 2 * 3);
      const uvs = new Float32Array((n + 1) * 2 * 2);
      const indices = [];
      for (let i = 0; i < n; i++) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const normals = new Float32Array((n + 1) * 2 * 3);
      for (let i = 0; i < (n + 1) * 2; i++) normals[i * 3 + 1] = 1;
      geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geom.setIndex(indices);
      geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1000);
      const mesh = new THREE.Mesh(geom, material);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.userData.yOff = yOff || 0;
      this.scene.add(mesh);
      return mesh;
    }

    updateRibbon(mesh, world, yStart, step, widthL, widthR, yOff) {
      const pos = mesh.geometry.attributes.position.array;
      const uv = mesh.geometry.attributes.uv.array;
      for (let i = 0; i <= this.ROAD_N; i++) {
        const wy = yStart + i * step;
        const c = world.roadCenter(wy);
        const ey = (world.roadElevation ? world.roadElevation(wy) : 0) * S3 + yOff;
        const z = -wy * S3;
        const k = i * 6;
        pos[k] = (c + widthL) * S3; pos[k + 1] = ey; pos[k + 2] = z;
        pos[k + 3] = (c + widthR) * S3; pos[k + 4] = ey; pos[k + 5] = z;
        const u = i * 2 * 2;
        uv[u] = 0; uv[u + 1] = wy * 0.03;
        uv[u + 2] = 1; uv[u + 3] = wy * 0.03;
      }
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.attributes.uv.needsUpdate = true;
    }

    get(key, x, y, z, rotY, scale) {
      let pool = this.pools[key];
      if (!pool) { pool = this.pools[key] = []; }
      let obj = pool.find(o => !o.visible);
      if (!obj) {
        const builder = this.builders[key] || this.builders.shop;
        obj = builder();
        const cast = !['lamp', 'palm', 'skid', 'spikes', 'barricade'].includes(key);
        obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; } });
        this.scene.add(obj);
        pool.push(obj);
      }
      obj.visible = true;
      obj.position.set(x, y, z);
      obj.rotation.set(0, rotY || 0, 0);
      obj.scale.setScalar(scale == null ? 1 : scale);
      return obj;
    }
    hidePool(key) {
      const pool = this.pools[key];
      if (pool) for (const o of pool) o.visible = false;
    }
    hideAllPools() { for (const k in this.pools) this.hidePool(k); }

    setPalette(level, dt) {
      const pal = HR.PALETTES[level.env];
      if (this.currentEnv !== level.env) {
        this.currentEnv = level.env;
        const key = level.env;
        if (!this.skyCache[key]) {
          const c = document.createElement('canvas'); c.width = 64; c.height = 256;
          const x = c.getContext('2d');
          const g = x.createLinearGradient(0, 0, 0, 256);
          g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyBot); g.addColorStop(0.68, pal.fog);
          g.addColorStop(1, pal.ground);
          x.fillStyle = g; x.fillRect(0, 0, 64, 256);
          // Warm sun/moon reflection spot for PBR environment map
          const sg = x.createRadialGradient(22, 86, 1, 22, 86, 26);
          sg.addColorStop(0, (pal.night || 0) > 0.45 ? 'rgba(220,235,255,0.8)' : 'rgba(255,240,190,0.95)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = sg; x.fillRect(0, 50, 64, 80);
          const t = new THREE.CanvasTexture(c);
          t.colorSpace = THREE.SRGBColorSpace;
          t.mapping = THREE.EquirectangularReflectionMapping;
          this.skyCache[key] = t;
          this.envCache[key] = this.pmrem.fromEquirectangular(t).texture;
        }
        this.scene.background = this.skyCache[key];
        this.scene.environment = this.envCache[key];
        this.scene.fog = new THREE.Fog(pal.fog, 38, 195);
        this.hillRing.material.color.set(pal.hillFar);
        this.sunDisc.material.color.set((pal.night || 0) > 0.45 ? '#e6eefc' : '#ffe29a');
        this.ground.material.color.set('#ffffff').lerp(new THREE.Color(pal.ground), 0.35);
        this.roadMesh.material.color.set(level.rain > 0 ? '#2b323b' : '#ffffff');
        this.roadMesh.material.roughness = level.rain > 0 ? 0.16 : 0.72;
        this.roadMesh.material.metalness = level.rain > 0 ? 0.48 : 0.14;
        this.roadMesh.material.envMapIntensity = level.rain > 0 ? 1.8 : 0.55;
        this.shoulderMesh.material.color.set(pal.roadEdge);
      }
      // time of day lighting
      const night = pal.night || 0;
      this.hemi.intensity = lerp(1.35, 0.36, night);
      this.sun.intensity = lerp(2.1, 0.26, night) + this.lightning;
      this.sun.color.set(pal.fog);
      this.sun.position.set(-28, lerp(46, 22, night), -36);
    }

    sampleMapHeight(x, z, fallback) {
      if (!this.map3d || !this.map3d.userData.rayMeshes) return fallback;
      this.rayOrigin.set(x, 400, z);
      this.raycaster.set(this.rayOrigin, this.rayDown);
      const hits = this.raycaster.intersectObjects(this.map3d.userData.rayMeshes, false);
      return hits.length ? hits[0].point.y : fallback;
    }

    findFlatMapSpawn() {
      if (!this.map3d || !this.map3d.userData.rayMeshes) return { x: 0, z: 0, y: 0 };
      const step = 20, N = 9, off = 4; // -80 to +80 in 20m steps (81 raycasts)
      const h = [];
      for (let ix = 0; ix < N; ix++) {
        h[ix] = [];
        for (let iz = 0; iz < N; iz++) {
          h[ix][iz] = this.sampleMapHeight((ix - off) * step, (iz - off) * step, null);
        }
      }
      let best = { x: 0, z: 0, y: h[off][off] || 0, score: 99999 };
      for (let ix = 1; ix < N - 1; ix++) {
        for (let iz = 1; iz < N - 1; iz++) {
          const c = h[ix][iz];
          if (c === null || h[ix - 1][iz] === null || h[ix + 1][iz] === null || h[ix][iz - 1] === null || h[ix][iz + 1] === null) continue;
          const slope = Math.abs(h[ix + 1][iz] - h[ix - 1][iz]) + Math.abs(h[ix][iz + 1] - h[ix][iz - 1]);
          const gx = (ix - off) * step, gz = (iz - off) * step;
          const score = slope + Math.abs(gx) * 0.05 + Math.abs(gz) * 0.05;
          if (score < best.score) best = { x: gx, z: gz, y: c, score };
        }
      }
      return best;
    }

    render(state, dt) {
      const { truck, traffic, police, world, level, cam } = state;
      this.setPalette(level, dt);
      this.hideAllPools();

      const isMap3D = !!level.isMap3D;
      if (isMap3D && !this.map3d && this.builders.map_mountain_road) {
        this.map3d = this.builders.map_mountain_road();
        this.scene.add(this.map3d);
        this.map3dSpawn = this.findFlatMapSpawn();
      }
      if (isMap3D && this.map3dSpawn && state.elapsed < 0.15 && Math.abs(truck.x) < 1 && Math.abs(truck.y) < 1) {
        truck.x = this.map3dSpawn.x / S3;
        truck.y = -this.map3dSpawn.z / S3;
        this.lastTy = this.map3dSpawn.y;
      }
      if (this.map3d) this.map3d.visible = isMap3D;
      this.ground.visible = !isMap3D;
      this.roadMesh.visible = !isMap3D;
      this.shoulderMesh.visible = !isMap3D;
      this.kerbL.visible = !isMap3D;
      this.kerbR.visible = !isMap3D;
      this.dashMesh.visible = !isMap3D;
      this.postMesh.visible = !isMap3D;

      // Place ground, horizon hills, sun disc & sun relative to truck
      const tx = truck.x * S3, tz = -truck.y * S3;
      let ty;
      if (isMap3D) {
        if (Math.hypot(tx - this.lastRayX, tz - this.lastRayZ) > 0.25) {
          this.lastTy = this.sampleMapHeight(tx, tz, this.lastTy);
          const fwdH = this.sampleMapHeight(tx + Math.sin(truck.heading) * 1.8, tz - Math.cos(truck.heading) * 1.8, this.lastTy);
          this.lastPitch = clamp(Math.atan2(fwdH - this.lastTy, 1.8), -0.32, 0.32);
          this.lastRayX = tx;
          this.lastRayZ = tz;
        }
        ty = this.lastTy;
      } else {
        ty = (world.roadElevation ? world.roadElevation(truck.y) : 0) * S3;
        this.lastTy = ty;
      }
      this.ground.position.set(tx, ty - 0.14, tz - 20);
      this.hillRing.position.set(tx, ty + 6, tz);
      const nightVal = HR.PALETTES[level.env].night || 0;
      this.sunDisc.position.set(tx - 45, ty + lerp(48, 56, nightVal), tz - 165);
      this.sunDisc.lookAt(tx, ty + 2, tz);
      this.sun.position.set(tx - 28, ty + (this.currentEnv === 'night' ? 24 : 46), tz - 36);
      this.sun.target.position.set(tx, ty, tz - 12);
      this.sun.target.updateMatrixWorld();

      if (!isMap3D) {
        // Road ribbons
        const yStart = Math.floor((truck.y - 1200) / this.ROAD_STEP) * this.ROAD_STEP;
        const step = this.ROAD_STEP;
        const half = world.roadHalf();
        this.updateRibbon(this.shoulderMesh, world, yStart, step, -half - 3.4, half + 3.4, -0.02);
        this.updateRibbon(this.roadMesh, world, yStart, step, -half, half, 0.01);
        this.updateRibbon(this.kerbL, world, yStart, step, -half - 0.32, -half + 0.08, 0.055);
        this.updateRibbon(this.kerbR, world, yStart, step, half - 0.08, half + 0.32, 0.055);
        const guard = level.env === 'ghat' || level.env === 'bridge';
        this.railL.visible = this.railR.visible = guard;
        if (guard) {
          this.updateRibbon(this.railL, world, yStart, step, -half - 0.9, -half - 0.65, 0.55);
          this.updateRibbon(this.railR, world, yStart, step, half + 0.65, half + 0.9, 0.55);
        }
        // Lane dashes
        let di = 0;
        for (let y = yStart; y < yStart + this.ROAD_N * step && di < 90; y += step) {
          const c = world.roadCenter(y);
          const ey = (world.roadElevation ? world.roadElevation(y) : 0) * S3;
          const sl = world.roadSlope ? Math.atan(world.roadSlope(y)) : 0;
          for (let l = 1; l < level.lanes; l++) {
            const lx = -half + l * HR.CFG.LANE + HR.CFG.SHOULDER;
            this.dummy.position.set((c + lx) * S3, ey + 0.035, -y * S3);
            this.dummy.rotation.set(sl, 0, 0);
            this.dummy.scale.set(1, 1, 1);
            this.dummy.updateMatrix();
            this.dashMesh.setMatrixAt(di++, this.dummy.matrix);
          }
        }
        this.dashMesh.count = di;
        this.dashMesh.instanceMatrix.needsUpdate = true;

        // Roadside reflector bollards
        let pi = 0;
        for (let y = yStart; y < yStart + this.ROAD_N * step && pi < 118; y += step * 2) {
          const c = world.roadCenter(y);
          const ey = (world.roadElevation ? world.roadElevation(y) : 0) * S3;
          for (const side of [-1, 1]) {
            this.dummy.position.set((c + side * (half + 0.55)) * S3, ey + 0.32, -y * S3);
            this.dummy.rotation.set(0, 0, 0);
            this.dummy.scale.set(1, 1, 1);
            this.dummy.updateMatrix();
            this.postMesh.setMatrixAt(pi++, this.dummy.matrix);
          }
        }
        this.postMesh.count = pi;
        this.postMesh.instanceMatrix.needsUpdate = true;

        // Roadside scenery
        this.renderScenery(world, level, truck);

        // Escape features
        this.renderFeatures(world, truck);

        // Skid marks (as dark flat strips)
        this.renderSkids(world, truck);
      } else {
        this.railL.visible = this.railR.visible = false;
      }

      // Traffic
      for (const v of traffic.items) {
        const col = { car: '#b83b42', bus: null, auto: null, bike: null }[v.type];
        const key = v.type === 'car' ? 'car' : v.type;
        if (key === 'car') {
          const obj = this.get('car', v.x * S3, 0, -v.y * S3, v.dir > 0 ? 0 : Math.PI);
          // per-vehicle paint variation via userData not needed; keep shared material
        } else if (isMap3D) {
        // Free-roam 3D map chase camera directly behind vehicle heading
        const dist = cam.mode === 3 ? 9.2 : 10.6;
        px = tx - Math.sin(truck.heading) * dist;
        py = ty + (cam.mode === 3 ? 2.9 : 3.25);
        pz = tz + Math.cos(truck.heading) * dist;
        lx = tx + Math.sin(truck.heading) * 20;
        ly = ty + 1.5;
        lz = tz - Math.cos(truck.heading) * 20;
        fov = (cam.mode === 3 ? 44 : 58) + speedRatio * 10;
      } else {
          this.get(key, v.x * S3, 0, -v.y * S3, v.dir > 0 ? 0 : Math.PI);
        }
      }

      // Police & hazards
      const elev = y => (world.roadElevation ? world.roadElevation(y) : 0) * S3;
      const pitch = y => world.roadSlope ? Math.atan(world.roadSlope(y)) : 0;
      for (const j of police.jeeps) {
        if (!j.active) continue;
        const jo = this.get('jeep', j.x * S3, elev(j.y), -j.y * S3, -j.heading);
        jo.rotation.x = pitch(j.y);
      }
      for (const b of police.barricades) {
        if (b.hit) continue;
        this.get('barricade', b.x * S3, elev(b.y), -b.y * S3, 0);
      }
      for (const s of police.spikes) {
        if (s.hit) continue;
        this.get('spikes', s.x * S3, elev(s.y), -s.y * S3, 0);
      }

      // Player vehicle (Scania truck or selected car)
      const selVeh = (HR.game && HR.game.save && HR.game.save.vehicle) || 'cab';
      const vehKey = this.builders[selVeh] ? selVeh : 'cab';
      const cab = this.get(vehKey, tx, ty, tz, -truck.heading);
      if (isMap3D) {
        cab.rotation.x = damp(cab.rotation.x, this.lastPitch, 10, dt);
      } else {
        cab.rotation.x = pitch(truck.y);
      }
      const speedRatio = clamp(truck.speed / HR.CFG.MAX_SPEED, 0, 1);
      if (cab.userData.wheels) {
        const spin = (truck.speed * S3 * dt) / 0.52;
        for (const w of cab.userData.wheels) w.rotation.x -= spin;
      }
      if (cab.userData.body) {
        const b = cab.userData.body;
        b.rotation.z = damp(b.rotation.z, -truck.steer * speedRatio * 0.06, 8, dt);
        const pitchTilt = truck.braking ? -0.025 : (truck.speed > 5 ? 0.012 : 0);
        b.rotation.x = damp(b.rotation.x, pitchTilt, 6, dt);
        b.position.y = truck.speed > 2 ? Math.sin(state.elapsed * 26) * (0.008 + speedRatio * 0.016) : 0;
      }
      // brake / indicator emissive pulse
      const braking = truck.braking;
      cab.userData.braking = braking;

      // Lights & additive glow halos
      const night = HR.PALETTES[level.env].night || 0;
      const headOn = truck.headlights || night > 0.45;
      const hl = headOn ? (2.4 + night * 2.8) : 0;
      const fwdX = Math.sin(truck.heading), fwdZ = -Math.cos(truck.heading);
      const rightX = Math.cos(truck.heading), rightZ = Math.sin(truck.heading);
      const hlY = ty + 1.4, targetY = elev(truck.y + 28 / S3);
      this.headL.position.set(tx + rightX * -0.95 + fwdX * 1.9, hlY, tz + rightZ * -0.95 + fwdZ * 1.9);
      this.headL.target.position.set(tx + fwdX * 28, targetY, tz + fwdZ * 28);
      this.headR.position.set(tx + rightX * 0.95 + fwdX * 1.9, hlY, tz + rightZ * 0.95 + fwdZ * 1.9);
      this.headR.target.position.set(tx + fwdX * 28, targetY, tz + fwdZ * 28);
      this.headL.intensity = this.headR.intensity = hl;
      this.headL.target.updateMatrixWorld(); this.headR.target.updateMatrixWorld();

      this.haloHeadL.visible = this.haloHeadR.visible = headOn;
      if (headOn) {
        this.haloHeadL.position.set(tx + rightX * -0.95 + fwdX * 2.15, ty + 1.15, tz + rightZ * -0.95 + fwdZ * 2.15);
        this.haloHeadR.position.set(tx + rightX * 0.95 + fwdX * 2.15, ty + 1.15, tz + rightZ * 0.95 + fwdZ * 2.15);
      }
      const showBrake = braking || night > 0.35;
      this.haloBrakeL.visible = this.haloBrakeR.visible = showBrake;
      if (showBrake) {
        const bx = tx - fwdX * 2.35, bz = tz - fwdZ * 2.35;
        this.haloBrakeL.position.set(bx - rightX * 0.9, ty + 0.9, bz - rightZ * 0.9);
        this.haloBrakeR.position.set(bx + rightX * 0.9, ty + 0.9, bz + rightZ * 0.9);
        const bScale = braking ? 1.85 : 0.95;
        this.haloBrakeL.scale.setScalar(bScale);
        this.haloBrakeR.scale.setScalar(bScale);
      }

      // Police siren glow on nearest active jeep
      let nearestJ = null, nd = 9999;
      for (const j of police.jeeps) {
        if (!j.active) continue;
        const d = Math.hypot(j.x - truck.x, j.y - truck.y);
        if (d < nd) { nd = d; nearestJ = j; }
      }
      if (nearestJ && nd < 60) {
        const jElev = elev(nearestJ.y);
        const sCol = Math.floor(nearestJ.flash) % 2 ? 0xff263d : 0x2b8fff;
        this.sirenLight.position.set(nearestJ.x * S3, jElev + 2.4, -nearestJ.y * S3);
        this.sirenLight.color.set(sCol);
        this.sirenLight.intensity = 3.6;
        this.haloSiren.visible = true;
        this.haloSiren.position.set(nearestJ.x * S3, jElev + 2.05, -nearestJ.y * S3);
        this.haloSiren.material.color.setHex(sCol);
      } else {
        this.sirenLight.intensity = 0;
        this.haloSiren.visible = false;
      }

      // Helicopter + spotlight
      if (police.heli) {
        const heli = this.get('heli', police.heli.x * S3, ty + 19, -police.heli.y * S3, 0);
        if (heli.userData.rotor) heli.userData.rotor.rotation.y += dt * 24;
        this.heliSpot.position.set(police.heli.x * S3, ty + 18, -police.heli.y * S3);
        this.heliSpot.target.position.set(tx, ty, tz - 2);
        this.heliSpot.intensity = 5.5;
        this.heliSpot.target.updateMatrixWorld();
      } else this.heliSpot.intensity = 0;

      // Rain & lightning
      this.rain.visible = (level.rain || 0) > 0.05;
      if (this.rain.visible) this.updateRain(dt, level.rain, tx, ty, tz);
      if (level.rain > 0.6) {
        this.lightning = Math.max(0, this.lightning - dt * 3.5);
        if (this.lightning <= 0 && Math.random() < 0.002) this.lightning = 1.6;
      } else this.lightning = 0;

      // Camera
      this.updateCamera(state, dt);

      this.renderer.render(this.scene, this.camera);
    }

    renderScenery(world, level, truck) {
      const half = world.roadHalf();
      const ahead = 1500, behind = 300;
      const step = 220;
      const i0 = Math.floor((truck.y - behind) / step);
      const i1 = Math.ceil((truck.y + ahead) / step);
      for (let i = i0; i <= i1; i++) {
        const y = i * step;
        const rc = world.roadCenter(y);
        for (let side = -1; side <= 1; side += 2) {
          const h = HR.util.noise1(i * 3.7 + side * 51.3, world.seed);
          if (h < -0.18) continue;
          const off = half + 150 + (h + 1) * 95;
          const x = rc + side * off;
          const key = this.sceneryKey(i, side, level);
          const sc = key === 'shop' ? 0.62 : (key === 'palm' ? 0.85 : (key === 'tree' ? 0.8 : 1));
          const ey = (world.roadElevation ? world.roadElevation(y) : 0) * S3;
          this.get(key, x * S3, ey, -y * S3, (i * 1.7 + side) % 6.28, sc);
        }
      }
    }
    sceneryKey(i, side, level) {
      const h = HR.util.noise1(i * 7.1 + side * 19, worldSeed(level));
      const env = level.env;
      if (env === 'toll') return h > -0.2 ? 'toll_booth' : 'lamp';
      if (env === 'port') return h > 0.25 ? 'crane' : (h > -0.2 ? 'lamp' : 'tree');
      if (env === 'ghat') return h > 0.2 ? 'cliff' : (h > -0.2 ? 'palm' : 'tree');
      if (env === 'town' || env === 'market' || env === 'city') {
        return h > 0.42 ? 'shop' : (h > 0.05 ? 'lamp' : 'palm');
      }
      return h > 0.35 ? 'tree' : (h > -0.1 ? 'palm' : 'lamp');
    }
    renderFeatures(world, truck) {
      const half = world.roadHalf();
      for (const f of world.features) {
        if (f.y < truck.y - 300 || f.y > truck.y + 1500) continue;
        const rc = world.roadCenter(f.y);
        const ey = (world.roadElevation ? world.roadElevation(f.y + f.len * 0.5) : 0) * S3;
        if (f.type === 'hideout') {
          this.get('hideout', (rc + f.side * (half + 110)) * S3, ey, -(f.y + f.len * 0.5) * S3, f.side > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
        // side road / tunnel darkening represented via world road material + markers
        if (f.type === 'tunnel') {
          const t = this.get('tunnel', rc * S3, ey, -(f.y + f.len * 0.5) * S3, 0);
          t.scale.set((half + 55) / 165, 1, 1);
        }
      }
    }
    renderSkids(world, truck) {
      // simple dark quads on road at skid segment midpoints
      let n = 0;
      for (const s of world.skids) {
        if (s.y1 < truck.y - 200 || s.y1 > truck.y + 700 || n > 50) continue;
        const mx = (s.x1 + s.x2) * 0.5, my = (s.y1 + s.y2) * 0.5;
        const ey = (world.roadElevation ? world.roadElevation(my) : 0) * S3;
        this.get('skid', mx * S3, ey + 0.025, -my * S3, 0, 1);
        n++;
      }
    }
    updateRain(dt, intensity, tx, ty, tz) {
      const p = this.rainPos;
      const sp = 22 + intensity * 18;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= sp * dt;
        p[i] -= 4 * dt;
        if (p[i + 1] < ty) {
          p[i] = tx + (Math.random() - 0.5) * 70;
          p[i + 1] = ty + 22 + Math.random() * 6;
          p[i + 2] = tz + (Math.random() - 0.5) * 90;
        }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rain.material.opacity = 0.32 + intensity * 0.38;
    }

    updateCamera(state, dt) {
      const { truck, world, cam, level } = state;
      const isMap3D = !!(level && level.isMap3D);
      const tx = truck.x * S3, tz = -truck.y * S3;
      const ty = isMap3D ? this.lastTy : (world.roadElevation ? world.roadElevation(truck.y) : 0) * S3;
      const lookTy = isMap3D ? this.lastTy : (world.roadElevation ? world.roadElevation(truck.y + 34 / S3) : 0) * S3;
      const rc = world.roadCenter(truck.y) * S3;
      const speedRatio = clamp(truck.speed / HR.CFG.MAX_SPEED, 0, 1);
      const orbitYaw = HR.input ? (HR.input.state.orbitYaw || 0) : 0;
      const orbitPitch = HR.input ? (HR.input.state.orbitPitch || 0) : 0;
      const orbitZoom = HR.input ? (HR.input.state.orbitZoom || 0) : 0;
      const orbiting = Math.abs(orbitYaw) > 0.01 || Math.abs(orbitPitch) > 0.01 || Math.abs(orbitZoom) > 0.01;
      let px, py, pz, lx, ly, lz, fov;
      if (cam.mode === 0) {
        // Top-down (slightly angled 2.5D)
        px = lerp(tx, rc, 0.35); py = ty + 30; pz = tz + 14;
        lx = px; ly = ty; lz = tz - 40;
        fov = 52;
      } else if (cam.mode === 2) {
        // Cabin view (driver seat, supports left/right look)
        px = tx - 0.75 + Math.sin(truck.heading) * 0.9;
        py = ty + 2.65; pz = tz - 1.05;
        const lookAng = truck.heading - orbitYaw;
        lx = px + Math.sin(lookAng) * 24;
        ly = lookTy + 2.2 - orbitPitch * 8; lz = pz - Math.cos(lookAng) * 24;
        fov = 66 + speedRatio * 8;
      } else if (orbiting) {
        // 360-degree free orbit around the truck (mouse & touch drag)
        const dist = (cam.mode === 3 ? 9.2 : 10.6) + orbitZoom;
        const pitchAng = clamp(0.28 + orbitPitch, 0.06, 1.15);
        const yawAng = truck.heading - orbitYaw;
        const horiz = Math.cos(pitchAng) * dist;
        px = tx - Math.sin(yawAng) * horiz;
        py = ty + 1.3 + Math.sin(pitchAng) * dist;
        pz = tz + Math.cos(yawAng) * horiz;
        lx = tx;
        ly = ty + 1.45;
        lz = tz;
        fov = (cam.mode === 3 ? 44 : 58) + speedRatio * 8;
      } else if (isMap3D) {
        // Free-roam 3D map chase camera directly behind vehicle heading
        const dist = cam.mode === 3 ? 9.2 : 10.6;
        px = tx - Math.sin(truck.heading) * dist;
        py = ty + (cam.mode === 3 ? 2.9 : 3.25);
        pz = tz + Math.cos(truck.heading) * dist;
        lx = tx + Math.sin(truck.heading) * 20;
        ly = ty + 1.5;
        lz = tz - Math.cos(truck.heading) * 20;
        fov = (cam.mode === 3 ? 44 : 58) + speedRatio * 10;
      } else {
        // Dynamic 3D chase / cinematic behind the Scania truck
        const cine = cam.mode === 3;
        const blend = cine ? 0.5 : 0.35;
        px = lerp(tx, rc, blend) - Math.sin(truck.heading) * 1.2;
        py = ty + (cine ? 2.9 : 3.25);
        pz = tz + (cine ? 9.2 : 10.6);
        lx = lerp(tx, rc, 0.25) + Math.sin(truck.heading) * 3.5;
        ly = lookTy + (cine ? 1.8 : 1.75);
        lz = tz - 32;
        fov = (cine ? 44 : 58) + speedRatio * 10;
      }
      const rate = cam.mode === 2 ? 18 : (orbiting ? 18 : 7.5);
      this.camPos.x = damp(this.camPos.x, px, rate, dt);
      this.camPos.y = damp(this.camPos.y, py, rate, dt);
      this.camPos.z = damp(this.camPos.z, pz, rate, dt);
      this.camLook.x = damp(this.camLook.x, lx, rate, dt);
      this.camLook.y = damp(this.camLook.y, ly, rate, dt);
      this.camLook.z = damp(this.camLook.z, lz, rate, dt);
      this.camera.position.copy(this.camPos);
      this.camera.position.x += cam.shakeX * 0.008;
      this.camera.position.y += cam.shakeY * 0.008;
      this.camera.lookAt(this.camLook);
      if (cam.mode !== 0) {
        this.camera.rotation.z += clamp(-truck.steer * speedRatio * 0.035, -0.04, 0.04);
      }
      if (Math.abs(this.camera.fov - fov) > 0.05) {
        this.camera.fov = damp(this.camera.fov, fov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    }
  }

  function worldSeed(level) { return 101 + level.id * 37 + 55; }

HR.Renderer3D = Renderer3D;
export default Renderer3D;
