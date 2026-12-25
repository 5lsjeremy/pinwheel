// PINWHEEL_P2G2_SCENE_SANDBOX_V1
import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.getElementById("c");
const statusEl = document.getElementById("status");
const focusEl = document.getElementById("focus");
const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);
scene.clearColor = new BABYLON.Color4(0.06, 0.07, 0.1, 1);

const hemi = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), scene);
hemi.intensity = 0.6;
const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.4, -1, -0.3), scene);
sun.intensity = 1.2;
try {
  scene.environmentTexture = BABYLON.CubeTexture.CreateFromPrefilteredData(
    "https://assets.babylonjs.com/environments/environmentSpecular.env", scene);
  scene.environmentIntensity = 0.6;
} catch (e) { /* offline: lights only */ }
const glow = new BABYLON.GlowLayer("glow", scene);
glow.intensity = 0.6;

const ground = BABYLON.MeshBuilder.CreateGround("floor", { width: 60, height: 60 }, scene);
const gm = new BABYLON.StandardMaterial("floorMat", scene);
gm.diffuseColor = new BABYLON.Color3(0.18, 0.18, 0.2);
gm.specularColor = BABYLON.Color3.Black();
ground.material = gm;

const camera = new BABYLON.ArcRotateCamera("cam", -Math.PI / 2, 1.0, 45, new BABYLON.Vector3(2, 0, 0), scene);
camera.attachControl(canvas, true);
camera.lowerRadiusLimit = 1.5; camera.upperRadiusLimit = 90;
camera.lowerBetaLimit = 0.15; camera.upperBetaLimit = 1.45;
camera.wheelPrecision = 20; camera.minZ = 0.05;
const lockBox = document.getElementById("lock");
const applyLock = () => { camera.panningSensibility = lockBox.checked ? 0 : 1000; };
lockBox.onchange = applyLock; applyLock();

// ---- Layout data (meters; x/z = footprint centre; y = base height; drop = sit on surface below) ----
const DX = "/assets/dexsoft-bowling/", BB = "/assets/barrel-and-bark/", FD = "/assets/foundry/arcade/Meshes/";
const LAYOUT = [];
for (let i = 0; i < 4; i++) {
  LAYOUT.push({ id: `Lane ${i + 1}`, path: DX + "SM_BowlingLane.glb", x: i * 2.006, z: 0, longAxis: "z", area: "Lanes" });
}
const LATE = [];
LATE.push(
  { id: "Billiard balls", path: BB + "SM_BilliardBalls_01.glb", x: -10, z: 10.9, drop: "Pool table", area: "Pool" },
  { id: "Cue stick", path: BB + "SM_CueStick_01.glb", x: -10.45, z: 9.6, scale: 0.65, longAxis: "z", drop: "Pool table", area: "Pool" }
);
for (let i = 0; i < 4; i++) {
  LATE.push({ id: `Pins ${i + 1}`, path: DX + "SM_BowlingPins.glb", x: i * 2.006, z: -10.8, drop: true, area: "Lanes" });
  LATE.push({ id: `Ball ${i + 1}`, path: DX + "SM_Ball.glb", x: i * 2.006, z: 10.5, drop: true, area: "Lanes" });
}
LAYOUT.push(
  { id: "Bowling sign", path: DX + "SM_BowlingSign1.glb", x: 3, z: -13.5, y: 3.0, longAxis: "x", rotY: 180, area: "Lanes" },
  { id: "Front desk", path: DX + "SM_Reception.glb", x: -10, z: -9, area: "Front desk" },
  { id: "Bar", path: DX + "SM_Bar.glb", x: -10, z: 1, area: "Bar" },
  { id: "Pool table", path: BB + "SM_Pool_Table_01.glb", x: -10, z: 10, longAxis: "z", area: "Pool" },
  { id: "Pool lamp", path: BB + "SM_PoolBall_Light_01.glb", x: -10, z: 10, y: 1.8, longAxis: "z", area: "Pool" },
  { id: "Pool rack", path: BB + "SM_PoolBall_Rack_01.glb", x: -13, z: 10, area: "Pool" },
  { id: "B&B claw", path: BB + "SM_Claw_Machine_01.glb", x: 12, z: -6, area: "Arcade" },
  { id: "Foundry claw x1.2", path: FD + "ClawMachine1.glb", x: 13.6, z: -6, scale: 1.2, area: "Arcade" },
  { id: "Arcade 1", path: BB + "SM_GameArcade_01a.glb", x: 12, z: -2.5, area: "Arcade" },
  { id: "Retro arcade", path: BB + "SM_RetroArcade_01.glb", x: 13.5, z: -2.5, area: "Arcade" },
  { id: "Sport arcade", path: BB + "SM_SportArcade_01.glb", x: 15, z: -2.5, area: "Arcade" },
  { id: "Air hockey", path: BB + "SM_Air_Hockey_01.glb", x: 13.5, z: 2, area: "Arcade" },
  { id: "Foosball", path: BB + "SM_Football_Table_01.glb", x: 13.5, z: 6, area: "Arcade" },
  { id: "Darts", path: BB + "SM_DartsBoard_01.glb", x: 16.5, z: 9, rotY: 180, area: "Arcade" }
);

// ---- Placement by measured bounds (ignores model pivots) ----
const placed = [];
const warnings = [];
function hierarchyBounds(root) {
  root.computeWorldMatrix(true);
  for (const n of root.getDescendants(false)) n.computeWorldMatrix(true);
  let min = new BABYLON.Vector3(Infinity, Infinity, Infinity), max = min.scale(-1);
  for (const m of root.getChildMeshes(false)) {
    if (!m.getTotalVertices || m.getTotalVertices() === 0) continue;
    m.refreshBoundingInfo();
    const b = m.getBoundingInfo().boundingBox;
    min = BABYLON.Vector3.Minimize(min, b.minimumWorld);
    max = BABYLON.Vector3.Maximize(max, b.maximumWorld);
  }
  return { min, max };
}
async function place(e) {
  let c;
  try { c = await BABYLON.SceneLoader.LoadAssetContainerAsync("", e.path, scene); }
  catch (err) { warnings.push(`Missing: ${e.id} (${e.path})`); return null; }
  c.addAllToScene();
  const root = new BABYLON.TransformNode(e.id, scene);
  for (const n of c.rootNodes) n.parent = root;
  root.scaling.setAll(e.scale || 1);
  let { min, max } = hierarchyBounds(root);
  let rot = (e.rotY || 0) * Math.PI / 180;
  if (e.longAxis) {
    const longIsX = (max.x - min.x) > (max.z - min.z);
    if ((e.longAxis === "z" && longIsX) || (e.longAxis === "x" && !longIsX)) rot += Math.PI / 2;
  }
  root.rotation.y = rot;
  ({ min, max } = hierarchyBounds(root));
  let baseY = e.y ?? 0;
  if (e.drop) {
    const ray = new BABYLON.Ray(new BABYLON.Vector3(e.x, 30, e.z), new BABYLON.Vector3(0, -1, 0), 60);
    const hit = scene.pickWithRay(ray, m => m.isEnabled() && !m.isDescendantOf(root) && m.getTotalVertices() > 0 && (typeof e.drop !== "string" || m.metadata?.owner?.metadata?.id === e.drop));
    if (hit && hit.hit) baseY = hit.pickedPoint.y;
  }
  root.position.x += e.x - (min.x + max.x) / 2;
  root.position.z += e.z - (min.z + max.z) / 2;
  root.position.y += baseY - min.y;
  root.metadata = { placed: true, id: e.id, area: e.area };
  for (const m of root.getChildMeshes(false)) m.metadata = { ...(m.metadata || {}), owner: root };
  placed.push(root);
  return root;
}

// ---- Camera focus: area midpoint or selected object ----
let tween = null;
scene.onBeforeRenderObservable.add(() => {
  if (!tween) return;
  tween.t = Math.min(1, tween.t + engine.getDeltaTime() / 450);
  const k = tween.t * tween.t * (3 - 2 * tween.t);
  camera.target.copyFrom(BABYLON.Vector3.Lerp(tween.fromT, tween.toT, k)); // in-place: keeps angle, no re-aim
  camera.radius = tween.fromR + (tween.toR - tween.fromR) * k;
  camera.beta = tween.fromB + (tween.toB - tween.fromB) * k;
  if (tween.t >= 1) tween = null;
});
function focusBounds(min, max, label, floorTarget) {
  const center = min.add(max).scale(0.5);
  center.y = floorTarget ? 0 : min.y + (max.y - min.y) * 0.4;
  const half = max.subtract(min).length() / 2;
  const dist = Math.min(85, Math.max(3, (half / Math.sin(camera.fov / 2)) * 1.05));
  tween = { t: 0, fromT: camera.target.clone(), toT: center, fromR: camera.radius, toR: dist, fromB: camera.beta, toB: 0.95 };
  if (label) focusEl.textContent = label;
}function areaBounds(area) {
  let min = new BABYLON.Vector3(Infinity, Infinity, Infinity), max = min.scale(-1);
  for (const r of placed) if (!area || r.metadata.area === area) {
    const b = hierarchyBounds(r);
    min = BABYLON.Vector3.Minimize(min, b.min); max = BABYLON.Vector3.Maximize(max, b.max);
  }
  return { min, max };
}
scene.onPointerObservable.add(pi => {
  if (pi.type !== BABYLON.PointerEventTypes.POINTERPICK) return;
  const owner = pi.pickInfo?.pickedMesh?.metadata?.owner;
  if (!owner) return;
  const { min, max } = hierarchyBounds(owner);
  const s = max.subtract(min);
  focusBounds(min, max, `${owner.metadata.id}: ${s.x.toFixed(2)} W x ${s.y.toFixed(2)} H x ${s.z.toFixed(2)} D m`);
});

// ---- Load ----
(async () => {
  const t0 = performance.now();
  await Promise.all(LAYOUT.map(place));
  for (const e of LATE) await place(e);
  const areas = [...new Set(placed.map(r => r.metadata.area))];
  const box = document.getElementById("areas");
  const mk = (label, area) => { const b = document.createElement("button"); b.textContent = label;
    b.onclick = () => { const { min, max } = areaBounds(area); focusBounds(min, max, `Area: ${label}`, true); }; box.appendChild(b); };
  mk("Overview", null); areas.forEach(a => mk(a, a));
  const { min, max } = areaBounds(null); focusBounds(min, max, null, true);
  statusEl.textContent = `Placed ${placed.length} / ${LAYOUT.length + LATE.length} in ${((performance.now() - t0) / 1000).toFixed(1)}s` +
    (warnings.length ? "\n" + warnings.join("\n") : "");
})();

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());