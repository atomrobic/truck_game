/* Highway Runner: Lorry Chase — optional Blender-exported GLB asset loader */
import { GLTFLoader } from '../../vendor/GLTFLoader.js';

function extractVehicleFromPack(scene, bodyName, targetLength, addLightbar) {
  const THREE = window.HR.THREE;
  scene.updateMatrixWorld(true);
  const normName = s => s.replace(/[_ ]+/g, ' ').trim().toLowerCase();
  const targetNorm = normName(bodyName);
  let bodyNode = null;
  scene.traverse(o => {
    if (!bodyNode && o.name && normName(o.name) === targetNorm) bodyNode = o;
  });
  if (!bodyNode) return null;

  const bodyBox = new THREE.Box3().setFromObject(bodyNode);
  const bodyCenter = bodyBox.getCenter(new THREE.Vector3());
  const bodySize = bodyBox.getSize(new THREE.Vector3());
  const searchBox = bodyBox.clone().expandByScalar(Math.max(bodySize.x, bodySize.z) * 0.08);

  const cloneWithWorld = node => {
    const c = node.clone(true);
    if (node.parent) c.applyMatrix4(node.parent.matrixWorld);
    return c;
  };

  // Find the 4 wheels that actually sit inside/adjacent to this car's bounding box
  const candidates = [];
  scene.traverse(o => {
    if (!o.name || !/^Wheel_/i.test(o.name) || (o.children.length === 0 && !o.isMesh)) return;
    if (o.parent && /^Wheel_/i.test(o.parent.name)) return;
    const wb = new THREE.Box3().setFromObject(o);
    if (wb.isEmpty() || !searchBox.intersectsBox(wb)) return;
    const wc = wb.getCenter(new THREE.Vector3());
    candidates.push({ node: o, center: wc, dist: wc.distanceTo(bodyCenter) });
  });
  candidates.sort((a, b) => a.dist - b.dist);
  const pickedWheels = candidates.slice(0, 4);

  const group = new THREE.Group();
  group.add(cloneWithWorld(bodyNode));
  for (const w of pickedWheels) group.add(cloneWithWorld(w.node));

  // Align car along Z using the longest side of its 4-wheel rectangle (wheelbase)
  const inner = new THREE.Group();
  inner.add(group);
  if (pickedWheels.length === 4) {
    const p0 = pickedWheels[0].center;
    let bestDx = 0, bestDz = -1, bestD = 0;
    for (let i = 1; i < 4; i++) {
      const dx = pickedWheels[i].center.x - p0.x;
      const dz = pickedWheels[i].center.z - p0.z;
      const d = Math.hypot(dx, dz);
      // Pick the wheelbase pair (longest, or second-longest diagonal's adjacent side)
      if (d > bestD) { bestD = d; bestDx = dx; bestDz = dz; }
    }
    // Find the two shortest edges from p0 (axle width), then the medium edge is the wheelbase
    const edges = pickedWheels.slice(1).map(w => ({
      dx: w.center.x - p0.x,
      dz: w.center.z - p0.z,
      d: Math.hypot(w.center.x - p0.x, w.center.z - p0.z)
    })).sort((a, b) => a.d - b.d);
    const wbEdge = edges[1]; // edges[0]=track width, edges[1]=wheelbase, edges[2]=diagonal
    inner.rotation.y = Math.atan2(wbEdge.dx, -wbEdge.dz);
  }

  inner.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inner);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  const horizMax = Math.max(rawSize.x, rawSize.z, 0.001);
  const scale = targetLength / horizMax;

  const aligned = new THREE.Group();
  inner.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
  aligned.add(inner);
  aligned.scale.setScalar(scale);

  const root = new THREE.Group();
  const bodyWrap = new THREE.Group();
  bodyWrap.add(aligned);
  root.add(bodyWrap);
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // Extract the 4 Wheel_* pivots around their exact centers so they spin cleanly inside the wheel wells
  root.updateMatrixWorld(true);
  const wheelNodes = [];
  aligned.traverse(o => {
    if (o.name && /^Wheel_/i.test(o.name) && o.parent && !/^Wheel_/i.test(o.parent.name)) {
      wheelNodes.push(o);
    }
  });
  const wheels = [];
  for (const wn of wheelNodes) {
    const wb = new THREE.Box3().setFromObject(wn);
    if (wb.isEmpty()) continue;
    const wc = wb.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wc.y, wc.z);
    wn.applyMatrix4(wn.parent.matrixWorld);
    wn.parent.remove(wn);
    wn.position.sub(wc);
    pivot.add(wn);
    root.add(pivot);
    wheels.push(pivot);
  }
  root.userData.wheels = wheels;
  root.userData.body = bodyWrap;

  if (addLightbar) {
    const fitBox = new THREE.Box3().setFromObject(root);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: '#171e28', roughness: 0.6, metalness: 0.3 })
    );
    bar.position.set(0, fitBox.max.y + 0.04, 0.05);
    const red = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#ff2a3d', emissive: '#ff2a3d', emissiveIntensity: 2.5 })
    );
    red.position.set(-0.32, fitBox.max.y + 0.05, 0.05);
    const blue = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#2b8fff', emissive: '#2b8fff', emissiveIntensity: 2.5 })
    );
    blue.position.set(0.32, fitBox.max.y + 0.05, 0.05);
    root.add(bar, red, blue);
  }

  return root;
}

function normalizeModel(scene, cabTargetLength, alignByAxles) {
  const THREE = window.HR.THREE;
  // Remove embedded lights/cameras that Sketchfab FBX exports sometimes include
  const toRemove = [];
  scene.traverse(o => {
    if (o.isLight || o.isCamera || /^(Light|Camera)$/i.test(o.name)) toRemove.push(o);
  });
  for (const r of toRemove) if (r.parent) r.parent.remove(r);

  scene.updateMatrixWorld(true);
  const inner = new THREE.Group();
  inner.add(scene);

  if (alignByAxles) {
    let front = null, rear = null;
    scene.traverse(o => {
      if (!front && o.name === 'kerek_elso_gumi') front = o;
      if (!rear && o.name === 'kerek_hatso_kulso') rear = o;
    });
    if (front && rear) {
      const fc = new THREE.Box3().setFromObject(front).getCenter(new THREE.Vector3());
      const rc = new THREE.Box3().setFromObject(rear).getCenter(new THREE.Vector3());
      const dx = fc.x - rc.x, dz = fc.z - rc.z;
      inner.rotation.y = Math.atan2(dx, -dz);
    }
  } else {
    const preBox = new THREE.Box3().setFromObject(scene);
    const preSize = preBox.getSize(new THREE.Vector3());
    if (preSize.x > preSize.z) inner.rotation.y = Math.PI / 2;
  }

  inner.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inner);
  if (rawBox.isEmpty()) return null;
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawCenter = rawBox.getCenter(new THREE.Vector3());

  const horizMax = Math.max(rawSize.x, rawSize.z, 0.001);
  const horizMin = Math.max(Math.min(rawSize.x, rawSize.z), 0.001);
  const targetLen = (horizMax / horizMin > 2.4) ? 7.2 : cabTargetLength;
  const scale = targetLen / horizMax;

  const aligned = new THREE.Group();
  inner.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
  aligned.add(inner);
  aligned.scale.setScalar(scale);

  const root = new THREE.Group();
  const bodyWrap = new THREE.Group();
  bodyWrap.add(aligned);
  root.add(bodyWrap);
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // Extract wheel axle groups into root.userData.wheels so they spin cleanly around their axle
  root.updateMatrixWorld(true);
  const wheelNodes = [];
  aligned.traverse(o => {
    if (o.name && /^kerek_/i.test(o.name) && o.parent && !/^kerek_/i.test(o.parent.name)) {
      wheelNodes.push(o);
    }
  });
  const wheels = [];
  for (const wn of wheelNodes) {
    const wb = new THREE.Box3().setFromObject(wn);
    if (wb.isEmpty()) continue;
    const wc = wb.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.position.set(0, wc.y, wc.z);
    wn.applyMatrix4(wn.parent.matrixWorld);
    wn.parent.remove(wn);
    wn.position.y -= wc.y;
    wn.position.z -= wc.z;
    pivot.add(wn);
    root.add(pivot);
    wheels.push(pivot);
  }
  root.userData.wheels = wheels;
  root.userData.body = bodyWrap;
  return root;
}

export function loadMountainMap(builders) {
  if (builders.map_mountain_road) return Promise.resolve(true);
  const loader = new GLTFLoader();
  return new Promise(resolve => {
    loader.load('assets/models/mountain_road.glb', gltf => {
      const THREE = window.HR.THREE;
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(root);
      if (rawBox.isEmpty()) return resolve(false);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const rawCenter = rawBox.getCenter(new THREE.Vector3());
      const horizMax = Math.max(rawSize.x, rawSize.z, 0.001);
      const scale = 280 / horizMax;
      const wrap = new THREE.Group();
      root.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
      wrap.add(root);
      wrap.scale.setScalar(scale);
      wrap.position.y = -4;
      const meshes = [];
      wrap.traverse(o => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = true;
          meshes.push(o);
        }
      });
      wrap.userData.rayMeshes = meshes;
      builders.map_mountain_road = () => wrap;
      resolve(true);
    }, undefined, () => resolve(false));
  });
}

export async function loadAssets(builders) {
  const loader = new GLTFLoader();

  // Load Scania cab model if present (alignByAxles=true so front grille faces -Z down the road)
  const cabPromise = new Promise(resolve => {
    loader.load('assets/models/cab.glb', gltf => {
      const cabModel = normalizeModel(gltf.scene, 4.8, true);
      if (cabModel) builders.cab = () => {
        const c = cabModel.clone(true);
        // Re-link userData references to cloned children
        c.userData.body = c.children[0];
        c.userData.wheels = c.children.slice(1);
        return c;
      };
      resolve(true);
    }, undefined, () => resolve(false));
  });

  // Load generic passenger car pack if present
  const packPromise = new Promise(resolve => {
    loader.load('assets/models/car_pack.glb', gltf => {
      const cloneVehicle = model => () => {
        const c = model.clone(true);
        c.userData.body = c.children[0];
        c.userData.wheels = c.children.slice(1);
        return c;
      };
      const packMap = [
        ['veh_sport', 'Sport body', 4.3],
        ['veh_suv', 'SUV Body', 4.5],
        ['veh_offroad', 'Offroad Body', 4.4],
        ['veh_sedan', 'Sedan Body', 4.4],
        ['veh_pickup', 'Pickup Body', 4.7],
        ['veh_hatchback', 'Hatchback Body', 3.9],
        ['veh_coupe', 'Coupe Body', 4.2],
        ['veh_minivan', 'minivan body', 4.6],
        ['veh_wagon', 'Wagon Body', 4.5]
      ];
      for (const [id, nodeName, len] of packMap) {
        const m = extractVehicleFromPack(gltf.scene, nodeName, len, false);
        if (m) builders[id] = cloneVehicle(m);
      }
      if (builders.veh_offroad) builders.jeep = builders.veh_offroad;
      if (builders.veh_sedan) builders.car = builders.veh_sedan;
      resolve(true);
    }, undefined, () => resolve(false));
  });

  let keys = [];
  try {
    const res = await fetch('assets/models/manifest.json', { cache: 'no-store' });
    if (res.ok) keys = await res.json();
  } catch (e) { keys = []; }

  const manifestPromise = Promise.all(keys.map(key => new Promise(resolve => {
    if (!builders[key]) return resolve(false);
    loader.load('assets/models/' + key + '.glb', gltf => {
      const root = gltf.scene;
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      builders[key] = () => root.clone(true);
      resolve(true);
    }, undefined, () => resolve(false));
  })));

  await Promise.all([cabPromise, packPromise, manifestPromise]);
}
