// PINWHEEL_A3_M2_ENVIRONMENT_V1
import { MeshBuilder, StandardMaterial, Color3, Vector3, PointLight, TransformNode } from '@babylonjs/core/Legacy/legacy';
export function installEnvironment(scene) {
  const root = new TransformNode('A3-M2 environment', scene);
  function material(name, hex, glow = 0) {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(.12, .12, .12);
    if (glow) m.emissiveColor = m.diffuseColor.scale(glow);
    return m;
  }
  const concrete = material('M2 graphite polished concrete', '#35313b');
  const carpet = material('M2 patterned arcade carpet', '#282039');
  const timber = material('M2 walnut slats', '#6d4935');
  const brass = material('M2 brass', '#c18c4b');
  const neon = material('M2 neon rose', '#e5489e', .85);
  const cyan = material('M2 neon cyan', '#38c3dd', .75);
  const warm = material('M2 pendant diffuser', '#ffe0a3', .35);
  function box(name, w, h, d, x, y, z, mat) {
    const m = MeshBuilder.CreateBox(name, {width:w,height:h,depth:d}, scene);
    m.position.set(x,y,z);m.material=mat;m.parent=root;m.isPickable=false;return m;
  }
  // World decoration only: no changes to authoritative placement or simulation.
  // M4: static arcade carpet removed; attraction-driven zone is rendered by main.js.

  for (let x=-10.8;x<=10.8;x+=.72) {
    box('rear timber slat',.37,2.15,.07,x,1.05,9.78,timber);
  }
  box('rear crown trim',23,.12,.14,0,2.72,9.7,brass);
  box('left crown trim',.14,.12,19,-11.78,2.72,0,brass);
  for (const [x,z] of [[-7,-2],[0,-2],[6,-2]]) {
    box('pendant stem',.045,.65,.045,x,2.55,z,brass);
    box('pendant lamp',.76,.16,.76,x,2.18,z,warm);
    const light = new PointLight('warm pendant light',new Vector3(x,2.05,z),scene);
    light.diffuse = Color3.FromHexString('#ffd2a1');light.intensity=.32;light.range=6;light.parent=root;
  }
  box('reception underglow',3.2,.045,.06,0,.12,-7.6,neon);
  box('snack bar underglow',3.2,.045,.06,-6,.12,-6.8,cyan);
  for (const [x,z] of [[-9,-6.8],[-3,-6.8],[9,-6.8]]) {
    box('lounge table',.95,.12,.65,x,.47,z,timber);
    box('lounge table base',.11,.43,.11,x,.22,z,brass);
  }
  // Ambient display material is intentionally brighter than the current black void.
  scene.clearColor.set(.075,.055,.09,1);
  return root;
}