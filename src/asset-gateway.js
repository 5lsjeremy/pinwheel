// PINWHEEL_A3_ASSET_GATEWAY_V1
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF/2.0';
const definitions = {
  Bowling: 'bowling-lane.glb',
  Arcade: 'arcade-cabinet.glb'
};
const missing = new Set();
export async function hydrateAsset(kind, root, scene) {
  const file = definitions[kind];
  if (!file) return;
  try {
    const response = await fetch('/assets/' + file, { method: 'HEAD' });
    if (!response.ok) { if (!missing.has(file)) { console.info('Pinwheel A3: placeholder retained; awaiting', file); missing.add(file); } return; }
    const result = await SceneLoader.ImportMeshAsync('', '/assets/', file, scene);
    if (root.isDisposed()) { result.meshes.forEach(m => m.dispose()); return; }
    const imported = result.meshes.filter(m => !m.parent || !result.meshes.includes(m.parent));
    for (const mesh of imported) mesh.parent = root;
    for (const mesh of result.meshes) mesh.metadata = { root };
    for (const child of root.getChildMeshes()) {
      if (!result.meshes.includes(child)) child.setEnabled(false);
    }
    console.info('Pinwheel A3: mesh loaded', kind, file);
  } catch (error) {
    console.warn('Pinwheel A3: import failed, placeholder retained', file, error);
  }
}
