/* Highway Runner: Lorry Chase — optional Blender-exported GLB asset loader */
import { GLTFLoader } from '../../vendor/GLTFLoader.js';

export async function loadAssets(builders) {
  let keys = [];
  try {
    const res = await fetch('assets/models/manifest.json', { cache: 'no-store' });
    if (res.ok) keys = await res.json();
  } catch (e) { keys = []; }
  if (!keys.length) return;
  const loader = new GLTFLoader();
  await Promise.all(keys.map(key => new Promise(resolve => {
    if (!builders[key]) return resolve(false);
    loader.load('assets/models/' + key + '.glb', gltf => {
      const root = gltf.scene;
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      builders[key] = () => root.clone(true);
      resolve(true);
    }, undefined, () => resolve(false));
  })));
}
