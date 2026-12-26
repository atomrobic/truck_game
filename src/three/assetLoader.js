/* Highway Runner: Lorry Chase — optional Blender-exported GLB asset loader */
import { GLTFLoader } from '../../vendor/GLTFLoader.js';

function extractVehicleFromPack(scene, bodyName, targetLength, addLightbar) {
  const THREE = window.HR.THREE;
  scene.updateMatrixWorld(true);
  let bodyNode = null;
  scene.traverse(o => {
    if (!bodyNode && o.name && o.name.toLowerCase() === bodyName.toLowerCase()) bodyNode = o;
  });
  if (!bodyNode) return null;

  const bodyBox = new THREE.Box3().setFromObject(bodyNode);
  const bodyCenter = bodyBox.getCenter(new THREE.Vector3());
  const bodySize = bodyBox.getSize(new THREE.Vector3());
  const radius = Math.max(bodySize.x, bodySize.y, bodySize.z) * 1.15;

  const group = new THREE.Group();
  const cloneWithWorld = node => {
    const c = node.clone(true);
    c.applyMatrix4(node.matrixWorld);
    return c;
  };
  group.add(cloneWithWorld(bodyNode));

  // Grab nearby wheel nodes belonging to this vehicle
  scene.traverse(o => {
    if (!o.name || !/^Wheel_/i.test(o.name) || o.children.length === 0 && !o.isMesh) return;
    if (o.parent && /^Wheel_/i.test(o.parent.name)) return;
    const wb = new THREE.Box3().setFromObject(o);
    if (wb.isEmpty()) return;
    const wc = wb.getCenter(new THREE.Vector3());
    if (wc.distanceTo(bodyCenter) <= radius) {
      group.add(cloneWithWorld(o));
    }
  });

  // Normalize orientation so longest horizontal axis is Z, scaled to targetLength, grounded at y=0
  const rawBox = new THREE.Box3().setFromObject(group);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const inner = new THREE.Group();
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  group.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
  inner.add(group);
  if (rawSize.x > rawSize.z) {
    inner.rotation.y = Math.PI / 2;
  }
  const horizMax = Math.max(rawSize.x, rawSize.z, 0.001);
  const scale = targetLength / horizMax;
  inner.scale.setScalar(scale);

  const root = new THREE.Group();
  root.add(inner);
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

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

function normalizeModel(scene, cabTargetLength) {
  const THREE = window.HR.THREE;
  // Remove embedded lights/cameras that Sketchfab FBX exports sometimes include
  const toRemove = [];
  scene.traverse(o => {
    if (o.isLight || o.isCamera || /^(Light|Camera)$/i.test(o.name)) toRemove.push(o);
  });
  for (const r of toRemove) if (r.parent) r.parent.remove(r);

  scene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(scene);
  if (rawBox.isEmpty()) return null;
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawCenter = rawBox.getCenter(new THREE.Vector3());

  const inner = new THREE.Group();
  scene.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
  inner.add(scene);
  if (rawSize.x > rawSize.z) {
    inner.rotation.y = Math.PI / 2;
  }
  const horizMax = Math.max(rawSize.x, rawSize.z, 0.001);
  const horizMin = Math.max(Math.min(rawSize.x, rawSize.z), 0.001);
  const targetLen = (horizMax / horizMin > 2.4) ? 7.2 : cabTargetLength;
  inner.scale.setScalar(targetLen / horizMax);

  const root = new THREE.Group();
  root.add(inner);
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return root;
}

export async function loadAssets(builders) {
  const loader = new GLTFLoader();

  // Load Scania cab model if present
  const cabPromise = new Promise(resolve => {
    loader.load('assets/models/cab.glb', gltf => {
      const cabModel = normalizeModel(gltf.scene, 4.8);
      if (cabModel) builders.cab = () => cabModel.clone(true);
      resolve(true);
    }, undefined, () => resolve(false));
  });

  // Load generic passenger car pack if present
  const packPromise = new Promise(resolve => {
    loader.load('assets/models/car_pack.glb', gltf => {
      const jeepModel = extractVehicleFromPack(gltf.scene, 'Offroad Body', 4.2, true);
      if (jeepModel) builders.jeep = () => jeepModel.clone(true);
      const carModel = extractVehicleFromPack(gltf.scene, 'Sedan Body', 4.1, false);
      if (carModel) builders.car = () => carModel.clone(true);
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
