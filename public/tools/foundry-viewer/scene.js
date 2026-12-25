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
  LAYOUT.push({ id: `Lane ${i + 1}`, path: DX + "SM_BowlingLane.glb", x: i * 2.006, z: -1.35, longAxis: "z", area: "Lanes" });
}
const LATE = [];
LATE.push(
  { id: "Billiard balls", path: BB + "SM_BilliardBalls_01.glb", x: -10, z: 10.9, drop: "Pool table", area: "Pool" },
  { id: "Cue stick", path: BB + "SM_CueStick_01.glb", x: -10.45, z: 9.6, scale: 0.65, longAxis: "z", drop: "Pool table", area: "Pool" }
);
for (let i = 0; i < 4; i++) {
  LATE.push({ id: `Pins ${i + 1}`, path: DX + "SM_BowlingPins.glb", x: i * 2.006, z: -12.15, rotY: -90, drop: true, area: "Lanes" });
  LATE.push({ id: `Ball ${i + 1}`, path: DX + "SM_Ball.glb", x: Math.floor(i / 2) * 4.012 + 1.003 + (i % 2 ? 0.13 : -0.13), z: 11.6, drop: `Ball return ${Math.floor(i / 2) + 1}`, area: "Lanes" }); // P2G2-LAYOUT-2
  LAYOUT.push({ id: `Pinsetter ${i + 1}`, path: DX + "SM_PinMachine1.glb", x: i * 2.006, z: -13.95, longAxis: "x", area: "Lanes" });
  if (i % 2 === 0) LAYOUT.push({ id: `Ball return ${i / 2 + 1}`, path: DX + "SM_BowlMachine.glb", x: i * 2.006 + 1.003, z: 11.2, rotY: 180, longAxis: "z", area: "Lanes" });
}
LAYOUT.push(
  { id: "Bowling sign", path: DX + "SM_BowlingSign1.glb", x: 3, z: -14.6, y: 3.0, longAxis: "x", rotY: 180, area: "Lanes" },
  { id: "Front desk", path: DX + "SM_Reception.glb", x: -10, z: -9, rotY: 90, area: "Front desk" },
  { id: "Bar", path: DX + "SM_Bar.glb", x: -15.12, z: 1, rotY: 90, area: "Bar" },
  { id: "Pool table", path: BB + "SM_Pool_Table_01.glb", x: -10, z: 10, longAxis: "z", area: "Pool" },
  { id: "Pool lamp", path: BB + "SM_PoolBall_Light_01.glb", x: -10, z: 10, y: 1.8, longAxis: "z", area: "Pool" },
  { id: "Pool rack", path: BB + "SM_PoolBall_Rack_01.glb", x: -16.86, z: 10, area: "Pool" },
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

// P2G2-SHELL-V1: floor + wall style switcher (sandbox only)
const SHELL = { minX: -17, maxX: 20, minZ: -15, maxZ: 17, door: { side: "minX", at: -9, gap: 2.5 } };
const SHELL_STYLES = {
  "B&B wood + 4x6 walls": { floor: BB + "SM_floor_01a.glb", wall: BB + "SM_Wall_4x6_01a.glb" },
  "B&B wood 01b + 4x4 walls": { floor: BB + "SM_floor_01b.glb", wall: BB + "SM_Wall_4x4_01b.glb" },
  "DEXSOFT blocks + planks": { floor: DX + "SM_FloorBlock.glb", wall: DX + "SM_WallPlanks.glb" },
  "Foundry floor + walls": { floor: FD + "Floor.glb", wall: FD + "Wall_large.glb" },
  "None (plain grey)": null
};
ground.position.y = -0.02;
const shellCache = {};
let shellRoot = null, shellToken = 0, wallsOn = true;
const loadT = p => (shellCache[p] ??= BABYLON.SceneLoader.LoadAssetContainerAsync("", p, scene).catch(() => null));
function spawn(c, parent, rotY, s) {
  const h = new BABYLON.TransformNode("shellPiece", scene);
  h.parent = parent;
  for (const r of c.instantiateModelsToScene(n => n, false).rootNodes) r.parent = h;
  h.rotation.y = rotY; h.scaling.setAll(s);
  for (const m of h.getChildMeshes(false)) m.isPickable = false;
  return h;
}
function moveTo(h, cx, cz, y, useTop) {
  const b = hierarchyBounds(h);
  h.position.x += cx - (b.min.x + b.max.x) / 2;
  h.position.z += cz - (b.min.z + b.max.z) / 2;
  h.position.y += y - (useTop ? b.max.y : b.min.y);
}
async function buildShell(name) {
  const tok = ++shellToken;
  if (typeof p2g2Navigation !== "undefined") {
    p2g2Navigation.clear();
  }
  if (shellRoot) { shellRoot.dispose(); shellRoot = null; }
  const st = SHELL_STYLES[name];
  ground.isVisible = true;
  if (!st) return;
  const [fc, wc] = await Promise.all([loadT(st.floor), loadT(st.wall)]);
  if (tok !== shellToken) return;
  shellRoot = new BABYLON.TransformNode("shell", scene);
  const W = SHELL.maxX - SHELL.minX, D = SHELL.maxZ - SHELL.minZ;
  if (fc) {
    const p = spawn(fc, shellRoot, 0, 1); const b = hierarchyBounds(p); p.dispose();
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    if (w > 0.05 && d > 0.05) {
      const s = Math.max(1, Math.sqrt((W / w) * (D / d) / 900));
      const nx = Math.ceil(W / (w * s)), nz = Math.ceil(D / (d * s));
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++)
        moveTo(spawn(fc, shellRoot, 0, s), SHELL.minX + (ix + 0.5) * w * s, SHELL.minZ + (iz + 0.5) * d * s, -0.005, true);
      ground.isVisible = false;
      console.log(`Floor ${name}: tile ${w.toFixed(2)} x ${d.toFixed(2)} m, scale ${s.toFixed(2)}, ${nx * nz} tiles`);
    }
  } else warnings.push(`Missing floor: ${st.floor}`);
  if (wc) {
    const p = spawn(wc, shellRoot, 0, 1); const b = hierarchyBounds(p); p.dispose();
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, L = Math.max(w, d), longIsX = w >= d;
    const sides = [
      { k: "minZ", fixed: SHELL.minZ, from: SHELL.minX, len: W, alongX: true,  flip: 0 },
      { k: "maxZ", fixed: SHELL.maxZ, from: SHELL.minX, len: W, alongX: true,  flip: Math.PI },
      { k: "minX", fixed: SHELL.minX, from: SHELL.minZ, len: D, alongX: false, flip: 0 },
      { k: "maxX", fixed: SHELL.maxX, from: SHELL.minZ, len: D, alongX: false, flip: Math.PI }
    ];
    const walls = new BABYLON.TransformNode("walls", scene); walls.parent = shellRoot;
    for (const sd of sides) {
      const n = Math.ceil(sd.len / L), rot = (sd.alongX === longIsX ? 0 : Math.PI / 2) + sd.flip;
      for (let i = 0; i < n; i++) {
        const along = sd.from + (i + 0.5) * L;
        if (SHELL.door.side === sd.k && Math.abs(along - SHELL.door.at) < SHELL.door.gap) continue;
        const h = spawn(wc, walls, rot, 1);
        sd.alongX ? moveTo(h, along, sd.fixed, 0, false) : moveTo(h, sd.fixed, along, 0, false);
      }
    }
    walls.setEnabled(wallsOn);
    console.log(`Walls ${name}: piece ${L.toFixed(2)} m long, ${(b.max.y - b.min.y).toFixed(2)} m tall`);
  } else warnings.push(`Missing wall: ${st.wall}`);
}
{
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;top:10px;right:10px;z-index:10;background:#0008;color:#fff;padding:6px 8px;border-radius:6px;font:13px sans-serif";
  const sel = document.createElement("select");
  for (const k of Object.keys(SHELL_STYLES)) sel.add(new Option(k, k));
  sel.onchange = () => buildShell(sel.value);
  const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = true;
  cb.onchange = () => { wallsOn = cb.checked; shellRoot?.getChildren().find(n => n.name === "walls")?.setEnabled(wallsOn); };
  const lb = document.createElement("label"); lb.append(cb, " Walls"); lb.style.marginLeft = "8px";
  box.append("Shell: ", sel, lb); document.body.appendChild(box);
  buildShell(sel.value);
}

// P2G2-ARRANGE-V1: click an object, then  R = turn +90, Shift+R = turn -90, W = push against nearest outer wall, P = print
const arr = { sel: null, turn: {} };
const arrBox = document.createElement("div");
arrBox.style.cssText = "position:fixed;bottom:10px;right:10px;z-index:10;background:#000a;color:#fff;padding:6px 10px;border-radius:6px;font:13px monospace;max-width:520px;white-space:pre";
arrBox.textContent = "Arrange: click object, R / Shift+R turn 90, W snap to wall, P print all";
document.body.appendChild(arrBox);
scene.onPointerObservable.add(pi => {
  if (pi.type !== BABYLON.PointerEventTypes.POINTERPICK) return;
  const o = pi.pickInfo?.pickedMesh?.metadata?.owner;
  if (o?.metadata?.placed) { arr.sel = o; arrShow(o); }
});
function arrInfo(o) {
  const b = hierarchyBounds(o), id = o.metadata.id;
  return { id, x: +((b.min.x + b.max.x) / 2).toFixed(2), z: +((b.min.z + b.max.z) / 2).toFixed(2), turn: arr.turn[id] || 0 };
}
function arrShow(o) { const i = arrInfo(o); arrBox.textContent = `${i.id}: x ${i.x}  z ${i.z}  turn ${i.turn >= 0 ? "+" : ""}${i.turn}\nR turn, N forward +1, Shift+N up +0.5, W wall, P print`; }
function arrShift(o, dx, dz) { o.position.x += dx; o.position.z += dz; }
window.addEventListener("keydown", ev => {
  if (ev.target && /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
  const k = ev.key.toLowerCase(), o = arr.sel;
  if (k === "p") { ev.preventDefault(); p2g2Navigation.printPlacement(); return; }
  if (!o) return;
  if (k === "r") {
    const b0 = hierarchyBounds(o), cx = (b0.min.x + b0.max.x) / 2, cz = (b0.min.z + b0.max.z) / 2;
    const d = ev.shiftKey ? -90 : 90;
    if (/^Ball return [12]$/.test(o.metadata?.id)) {
      p2g2Navigation.rotateWithBalls(o, d * Math.PI / 180);
    } else {
      o.rotation.y += d * Math.PI / 180;
    }
    arr.turn[o.metadata.id] = (((arr.turn[o.metadata.id] || 0) + d + 540) % 360) - 180;
    const b = hierarchyBounds(o);
    if (!/^Ball return [12]$/.test(o.metadata?.id)) arrShift(o, cx - (b.min.x + b.max.x) / 2, cz - (b.min.z + b.max.z) / 2);
    arrShow(o);
  } else if (k === "w" && typeof SHELL !== "undefined") {
    const b = hierarchyBounds(o), gap = 0.05;
    const opts = [
      { d: b.min.x - SHELL.minX, dx: SHELL.minX + gap - b.min.x, dz: 0 },
      { d: SHELL.maxX - b.max.x, dx: SHELL.maxX - gap - b.max.x, dz: 0 },
      { d: b.min.z - SHELL.minZ, dx: 0, dz: SHELL.minZ + gap - b.min.z },
      { d: SHELL.maxZ - b.max.z, dx: 0, dz: SHELL.maxZ - gap - b.max.z }
    ].sort((a, c) => a.d - c.d)[0];
    p2g2Navigation.moveWithBalls(o, opts.dx, 0, opts.dz); arrShow(o);
  }
});

// P2G2-CORRECTION-V2
// Scene presentation controls and reversible wall transparency.

const p2g2Navigation = (() => {
  const states = new Map();
  const fadeMs = 150;
  const fadeOpacity = 0.15;

  function editable(t) {
    return !!t && (
      /INPUT|SELECT|TEXTAREA/.test(t.tagName) ||
      t.isContentEditable
    );
  }

  function returnNumber(id) {
    const m = /^Ball return ([12])$/.exec(id || "");
    return m ? Number(m[1]) : 0;
  }

  function attachedBalls(root) {
    const n = returnNumber(root.metadata?.id);
    if (!n) return [];
    const ids = n === 1 ? ["Ball 1", "Ball 2"] :
                          ["Ball 3", "Ball 4"];
    return placed.filter(p => ids.includes(p.metadata?.id));
  }

  function moveWithBalls(root, dx, dy, dz) {
    root.position.x += dx;
    root.position.y += dy;
    root.position.z += dz;

    for (const ball of attachedBalls(root)) {
      ball.position.x += dx;
      ball.position.y += dy;
      ball.position.z += dz;
      ball.metadata.moved = true;
    }
    root.metadata.moved = true;
  }

  function rotateWithBalls(root, radians) {
    const balls = attachedBalls(root);
    const before = hierarchyBounds(root);
    const cx = (before.min.x + before.max.x) / 2;
    const cz = (before.min.z + before.max.z) / 2;

    root.rotation.y += radians;

    const after = hierarchyBounds(root);
    root.position.x += cx - (after.min.x + after.max.x) / 2;
    root.position.z += cz - (after.min.z + after.max.z) / 2;

    const c = Math.cos(radians);
    const s = Math.sin(radians);

    for (const ball of balls) {
      const bounds = hierarchyBounds(ball);
      const bx = (bounds.min.x + bounds.max.x) / 2;
      const bz = (bounds.min.z + bounds.max.z) / 2;
      const x = bx - cx;
      const z = bz - cz;
      const tx = cx + x * c + z * s;
      const tz = cz - x * s + z * c;

      ball.position.x += tx - bx;
      ball.position.z += tz - bz;
      ball.rotation.y += radians;
      ball.metadata.moved = true;
    }

    root.metadata.moved = true;
  }

  window.addEventListener("keydown", ev => {
    if (ev.key.toLowerCase() !== "n") return;
    if (editable(ev.target) || ev.repeat || ev.metaKey || ev.ctrlKey) return;

    const o = arr.sel;
    if (!o || o.isDisposed()) return;

    ev.preventDefault();

    if (ev.shiftKey) {
      moveWithBalls(o, 0, 0.5, 0);
    } else {
      const amount = ev.altKey ? 0.5 : 1;
      const a = o.rotation.y;
      moveWithBalls(
        o,
        Math.sin(a) * amount,
        0,
        Math.cos(a) * amount
      );
    }

    arrShow(o);
  });

  function wallMeshes() {
    if (!wallsOn || !shellRoot || shellRoot.isDisposed()) return [];
    const root = shellRoot.getChildren()
      .find(n => n.name === "walls");
    if (!root || !root.isEnabled()) return [];

    return root.getChildMeshes(false).filter(m =>
      !m.isDisposed() &&
      m.isEnabled() &&
      m.isVisible &&
      m.getTotalVertices() > 0
    );
  }

  function restore(mesh, state) {
    if (!mesh.isDisposed()) mesh.material = state.original;
    if (state.faded && typeof state.faded.dispose === "function") {
      state.faded.dispose();
    }
  }

  function clear() {
    for (const [mesh, state] of states) restore(mesh, state);
    states.clear();
  }

  function update() {
    const meshes = wallMeshes();
    const active = new Set(meshes);

    for (const [mesh, state] of states) {
      if (!active.has(mesh)) {
        restore(mesh, state);
        states.delete(mesh);
      }
    }

    if (!meshes.length) return;

    const origin = camera.position.clone();
    const direction = camera.target.subtract(origin);
    const distance = direction.length();

    if (distance < 0.001) {
      clear();
      return;
    }

    const ray = new BABYLON.Ray(
      origin,
      direction.normalize(),
      distance
    );

    const dt = Math.min(engine.getDeltaTime(), 100);
    const factor = Math.min(1, dt / fadeMs);

    for (const mesh of meshes) {
      const hit = ray.intersectsMesh(mesh, false);
      const blocked = !!hit && hit.hit &&
        hit.distance >= 0 &&
        hit.distance < distance - 0.01;

      let state = states.get(mesh);

      if (blocked && !state) {
        const original = mesh.material;
        if (!original) continue;

        const faded = original.clone(
          original.name + "_p2g2_v2_" + mesh.uniqueId
        );
        if (!faded) continue;

        faded.alpha = 1;
        faded.transparencyMode =
          BABYLON.Material.MATERIAL_ALPHABLEND;

        mesh.material = faded;
        state = { original, faded, opacity: 1 };
        states.set(mesh, state);
      }

      if (!state) continue;

      const target = blocked ? fadeOpacity : 1;
      state.opacity += (target - state.opacity) * factor;
      state.faded.alpha = state.opacity;

      if (!blocked && Math.abs(state.opacity - 1) < 0.01) {
        restore(mesh, state);
        states.delete(mesh);
      }
    }
  }

  function printPlacement() {
    const rows = placed.filter(r => r.metadata?.moved ||
      r.metadata?.path).map(r => {
      const b = hierarchyBounds(r);
      const cx = (b.min.x + b.max.x) / 2;
      const cz = (b.min.z + b.max.z) / 2;
      return {
        id: r.metadata.id,
        x: +cx.toFixed(3),
        y: +b.min.y.toFixed(3),
        z: +cz.toFixed(3),
        rotationY: +(r.rotation.y * 180 / Math.PI).toFixed(2),
        variant: r.metadata.path?.split("/").pop() || null
      };
    });
    console.log("P2G2 PLACEMENT V2", rows);
    arrBox.textContent =
      "P2G2 placement printed to console (F12): " + rows.length;
  }

  function reportBowlingBounds() {
    const ids = [
      "Ball return 1", "Ball return 2",
      "Ball 1", "Ball 2", "Ball 3", "Ball 4"
    ];

    const rows = ids.map(id => {
      const r = placed.find(p => p.metadata?.id === id);
      if (!r) return { id, missing: true };
      const b = hierarchyBounds(r);
      return {
        id,
        minY: +b.min.y.toFixed(3),
        maxY: +b.max.y.toFixed(3),
        centerX: +((b.min.x + b.max.x) / 2).toFixed(3),
        centerZ: +((b.min.z + b.max.z) / 2).toFixed(3)
      };
    });
    console.table(rows);
  }

  window.addEventListener("keydown", ev => {
    if (editable(ev.target) || ev.repeat) return;
    if (ev.key.toLowerCase() === "b" && ev.ctrlKey) {
      ev.preventDefault();
      reportBowlingBounds();
    }
  });

  scene.onBeforeRenderObservable.add(update);

  return {
    clear,
    moveWithBalls,
    rotateWithBalls,
    printPlacement,
    reportBowlingBounds
  };
})();

// P2G2-OBJECT-SNAP-V5
// Explicit selected-face / target-face vertical alignment.
// Only clicked selection moves; dependencies follow the final delta.
const p2g2Snap = (() => {
  const maxMove = 5;
  const samplePoints = b => {
    const x=(b.min.x+b.max.x)/2, z=(b.min.z+b.max.z)/2;
    const dx=(b.max.x-b.min.x)*0.25, dz=(b.max.z-b.min.z)*0.25;
    return [[x,z],[x-dx,z],[x+dx,z],[x,z-dz],[x,z+dz],[x-dx,z-dz],[x+dx,z-dz],[x-dx,z+dz],[x+dx,z+dz]];
  };
  // P2G2-FACE-BOUNDS-V51
  // Face heights are world-space bounds. Sample points establish horizontal overlap only.
  // P2G2-SNAP-RAY-V53
  // Bottom-to-top uses downward rays from above eligible target geometry.
  // All other face combinations retain V5.1 world-space bounds behavior.
  function measure(owner, points, targetFace, selectedFace) {
    const b = hierarchyBounds(owner);
    if (![b.min.x,b.max.x,b.min.y,b.max.y,b.min.z,b.max.z].every(Number.isFinite)) return null;
    const meshes = owner.getChildMeshes(false).filter(m =>
      !m.isDisposed() && m.isEnabled() && m.isVisible &&
      m.getTotalVertices() > 0 && m.metadata?.owner === owner
    );
    if (!meshes.length) return null;
    const epsilon = 0.0001;
    const covered = points.filter(([x,z]) =>
      x >= b.min.x-epsilon && x <= b.max.x+epsilon &&
      z >= b.min.z-epsilon && z <= b.max.z+epsilon
    );
    if (covered.length < 2) return null;
    if (selectedFace === 'bottom' && targetFace === 'top') {
      const hits = [];
      const originY = b.max.y + 1;
      const length = b.max.y - b.min.y + 2;
      for (const [x,z] of covered) {
        const ray = new BABYLON.Ray(new BABYLON.Vector3(x,originY,z),new BABYLON.Vector3(0,-1,0),length);
        const local = [];
        for (const mesh of meshes) {
          const hit = ray.intersectsMesh(mesh,false);
          if (hit?.hit && hit.pickedPoint && Number.isFinite(hit.pickedPoint.y)) {
            local.push({mesh,y:hit.pickedPoint.y});
          }
        }
        if (local.length) {
          local.sort((a,b)=>b.y-a.y);
          hits.push(local[0]);
        }
      }
      if (hits.length < 2) return null;
      hits.sort((a,b)=>b.y-a.y);
      return {owner,mesh:hits[0].mesh,y:hits[0].y,samples:hits.length};
    }
    const y = targetFace === 'top' ? b.max.y : b.min.y;
    return {owner,mesh:meshes[0],y,samples:covered.length};
  }
  function snap(selected, selectedFace, targetFace, explicitOwner=null) {
    if (!selected || selected.isDisposed()) return false;
    if (!['top','bottom'].includes(selectedFace) || !['top','bottom'].includes(targetFace)) return false;
    const b=hierarchyBounds(selected);
    const contact=selectedFace==='bottom'?b.min.y:b.max.y;
    const points=samplePoints(b), options=[];
    const selectedId=selected.metadata?.id || '';
    const returnMatch=/^Ball return ([12])$/.exec(selectedId);
    const excluded=returnMatch ? (returnMatch[1]==='1'?['Ball 1','Ball 2']:['Ball 3','Ball 4']) : [];
    for (const owner of (explicitOwner?[explicitOwner]:placed)) {
      if (!owner || owner===selected || owner.isDisposed() || !owner.isEnabled() || owner.metadata?.placed!==true) continue;
      if (excluded.includes(owner.metadata?.id)) continue;
      const hit=measure(owner,points,targetFace,selectedFace);
      if (!hit) continue;
      const delta=hit.y-contact;
      if (Math.abs(delta)<=maxMove) options.push({...hit,delta});
    }
    options.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta)||b.samples-a.samples);
    if (!options.length) {
      console.warn('P2G2 SNAP V5: no independent object support',{selected:selectedId,selectedFace,targetFace});
      return false;
    }
    if (!explicitOwner && options.length>1) {
      const contenders=options.filter(o=>Math.abs(Math.abs(o.delta)-Math.abs(options[0].delta))<0.15);
      if (contenders.length>1) {
        const y=contenders[0].y;
        if (!contenders.every(o=>Math.abs(o.y-y)<=0.01)) {
          console.warn('P2G2 SNAP V5: conflicting support heights',contenders.map(o=>({id:o.owner.metadata?.id,surfaceY:o.y,deltaY:o.delta})));
          return false;
        }
        console.log('P2G2 SNAP V5: coplanar supports',contenders.map(o=>({id:o.owner.metadata?.id,surfaceY:+o.y.toFixed(4)})));
      }
    }
    const best=options[0];
    // P2G2-CONTACT-VERIFY-V52: instrument the existing snap without changing its movement.
    const beforeBounds = hierarchyBounds(selected);
    const beforeFaceY = selectedFace === 'bottom' ? beforeBounds.min.y : beforeBounds.max.y;
    const targetFaceY = best.y;
    const requestedDeltaY = best.delta;
    if (Math.abs(best.delta)>0.005) p2g2Navigation.moveWithBalls(selected,0,best.delta,0);
    const afterBounds = hierarchyBounds(selected);
    const afterFaceY = selectedFace === 'bottom' ? afterBounds.min.y : afterBounds.max.y;
    const residual = afterFaceY - targetFaceY;
    console.log('P2G2 CONTACT V5.2', {
      selected: selected.metadata?.id,
      target: best.owner.metadata?.id,
      selectedFace, targetFace,
      selectedFaceBeforeY: +beforeFaceY.toFixed(6),
      targetFaceY: +targetFaceY.toFixed(6),
      requestedDeltaY: +requestedDeltaY.toFixed(6),
      selectedFaceAfterY: +afterFaceY.toFixed(6),
      residualY: +residual.toFixed(6),
      withinTolerance: Math.abs(residual) <= 0.005,
      beforeBoundsY: [+beforeBounds.min.y.toFixed(6), +beforeBounds.max.y.toFixed(6)],
      afterBoundsY: [+afterBounds.min.y.toFixed(6), +afterBounds.max.y.toFixed(6)]
    });
    console.log('P2G2 OBJECT SNAP V5',{selected:selectedId,selectedFace,targetFace,target:best.owner.metadata?.id,mesh:best.mesh.name,surfaceY:+best.y.toFixed(4),deltaY:+best.delta.toFixed(4),samples:best.samples});
    return true;
  }
  function alignReturnBalls() {
    let count=0;
    for (const n of [1,2]) {
      const owner=placed.find(r=>r.metadata?.id==='Ball return '+n);
      if (!owner) continue;
      for (const id of (n===1?['Ball 1','Ball 2']:['Ball 3','Ball 4'])) {
        const ball=placed.find(r=>r.metadata?.id===id);
        if (ball && snap(ball,'bottom','top',owner)) count++;
      }
    }
    console.log('P2G2 ball alignment',count,'/4');
    return count;
  }
  window.addEventListener('keydown',ev=>{
    if (ev.repeat || ev.ctrlKey || ev.metaKey || /INPUT|SELECT|TEXTAREA/.test(ev.target?.tagName||'') || ev.target?.isContentEditable) return;
    if (ev.key.toLowerCase()==='t' && arr.sel) {
      ev.preventDefault();
      const selectedFace=ev.shiftKey?'top':'bottom';
      const targetFace=ev.altKey?(ev.shiftKey?'top':'bottom'):(ev.shiftKey?'bottom':'top');
      if (snap(arr.sel,selectedFace,targetFace)) arrShow(arr.sel);
    } else if (ev.key.toLowerCase()==='b' && ev.shiftKey && !ev.altKey) {
      ev.preventDefault(); alignReturnBalls();
    }
  });
  return {snap,alignReturnBalls};
})();

// P2G2-VARIANTS-V1: select an object, Up / Down cycles through its variant group. Add groups here.
const VARIANTS = {
  "Pinsetter logo": ["SM_PinMachineScreen1", "SM_PinMachineScreen1_1", "SM_PinMachineScreen1_2", "SM_PinMachineScreen1_3", "SM_PinMachineScreen1_4", "SM_PinMachineScreen1_5", "SM_PinMachineScreen1_6"].map(n => DX + n + ".glb"),
  "Ball": ["SM_Ball", "SM_Ball_1", "SM_Ball_001", "SM_Ball_001_1", "SM_Ball_002", "SM_Ball_002_1", "SM_Ball_003", "SM_Ball_003_1", "SM_Ball_004", "SM_Ball_004_1", "SM_Ball_005", "SM_Ball_005_1"].map(n => DX + n + ".glb"),
  "Pins": ["SM_BowlingPins", "SM_BowlingPins_002", "SM_BowlingPins_003", "SM_BowlingPins_004"].map(n => DX + n + ".glb"),
  "Bowling sign": ["SM_BowlingSign1", "SM_BowlingSignOut"].map(n => DX + n + ".glb"),
  "Bar chair": ["SM_BarChairBlue1", "SM_BarChairOrange1"].map(n => DX + n + ".glb"),
  "Shoes": ["SM_BowlingShoesA1", "SM_BowlingShoesB1", "SM_BowlingShoesC1"].map(n => DX + n + ".glb"),
  "Tablet": ["SM_BowlingTablets1", "SM_BowlingTablets_001", "SM_BowlingTablets_002"].map(n => DX + n + ".glb"),
  "Lounge furniture": ["SM_BlueFurniture", "SM_BlueFurniture_001", "SM_OrangeFurniture", "SM_OrangeFurniture_001"].map(n => DX + n + ".glb")
};
camera.keysUp = []; camera.keysDown = [];   // Up/Down now cycle variants; Left/Right still orbit
const groupOf = p => Object.entries(VARIANTS).find(([, list]) => list.includes(p));

// Swap a placed object's model, keeping its footprint centre, base height and turn
async function swapModel(old, path) {
  const b = hierarchyBounds(old), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, by = b.min.y;
  let c; try { c = await BABYLON.SceneLoader.LoadAssetContainerAsync("", path, scene); } catch { arrBox.textContent = "Missing: " + path; return old; }
  c.addAllToScene();
  const r = new BABYLON.TransformNode(old.metadata.id, scene);
  for (const n of c.rootNodes) n.parent = r;
  r.scaling.copyFrom(old.scaling); r.rotation.y = old.rotation.y;
  const nb = hierarchyBounds(r);
  r.position.x += cx - (nb.min.x + nb.max.x) / 2; r.position.z += cz - (nb.min.z + nb.max.z) / 2; r.position.y += by - nb.min.y;
  r.metadata = { ...old.metadata, path, moved: true };
  for (const m of r.getChildMeshes(false)) m.metadata = { ...(m.metadata || {}), owner: r };
  const i = placed.indexOf(old); if (i >= 0) placed[i] = r; else placed.push(r);
  old.dispose();
  return r;
}
window.addEventListener("keydown", async ev => {
  if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
  if (ev.target && /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
  const o = arr.sel; if (!o) return;
  const path = o.metadata.path || [...LAYOUT, ...LATE].find(e => e.id === o.metadata.id)?.path;
  const g = path && groupOf(path);
  if (!g) { arrBox.textContent = `${o.metadata.id}: no variants`; return; }
  ev.preventDefault();
  const [name, list] = g, n = list.length;
  const next = list[(list.indexOf(path) + (ev.key === "ArrowUp" ? 1 : n - 1)) % n];
  arr.sel = await swapModel(o, next);
  arrShow(arr.sel);
  arrBox.textContent += `\n${name} ${list.indexOf(next) + 1}/${n}: ${next.split("/").pop()}`;
});
// P2G2-BALL-ROUTES-V56
// Presentation-only ball retrieval, queue, and storage controller.

const p2g2BallSlots = (() => {
  const racks = new Map();
  const transitions = new Map();
  const busy = new Set();

  const SLOT_COUNT = 12;
  const ROLL_RADIUS = 0.10;
  const RETRIEVAL_MS = 1800;
  const TRANSFER_MS = 1000;

  const clock = () => performance.now();

  const find = id => placed.find(r =>
    !r.isDisposed() && r.metadata?.id === id
  );

  const ballIds = n => n === 1
    ? ["Ball 1", "Ball 2"]
    : ["Ball 3", "Ball 4"];

  function worldPoint(node) {
    node.computeWorldMatrix(true);
    return node.getAbsolutePosition().clone();
  }

  function localPoint(root, world) {
    root.computeWorldMatrix(true);

    return BABYLON.Vector3.TransformCoordinates(
      world,
      root.getWorldMatrix().clone().invert()
    );
  }

  function toWorld(root, local) {
    root.computeWorldMatrix(true);

    return BABYLON.Vector3.TransformCoordinates(
      local,
      root.getWorldMatrix()
    );
  }

  function setup(n) {
    const root = find("Ball return " + n);
    if (!root) return null;

    const existing = racks.get(n);

    if (existing && existing.root === root &&
        !root.isDisposed()) {
      return existing;
    }

    if (existing) {
      for (const slot of existing.slots) {
        if (!slot.isDisposed()) slot.dispose();
      }
    }

    const balls = ballIds(n).map(find).filter(Boolean);
    if (balls.length < 2) return null;

    const a = localPoint(root, worldPoint(balls[0]));
    const b = localPoint(root, worldPoint(balls[1]));

    const center = a.add(b).scale(0.5);
    const difference = b.subtract(a);

    const width = Math.max(0.22, difference.length());

    const side = difference.length() > 0.001
      ? difference.normalize()
      : new BABYLON.Vector3(1, 0, 0);

    // The two existing ball positions establish the lateral axis.
    const forward = new BABYLON.Vector3(
      -side.z, 0, side.x
    );

    // Choose the longitudinal direction pointing toward the
    // housing/root origin, rather than assuming world +Z or -Z.
    const towardHousing = center.scale(-1);

    if (BABYLON.Vector3.Dot(
      forward,
      towardHousing
    ) < 0) {
      forward.scaleInPlace(-1);
    }

    const slots = [];

    // Upper slots 1-3 are left, 4-6 are right.
    // Within each side, numbering runs housing -> player end.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const sideIndex = i < 3 ? 0 : 1;
        const depthIndex = i % 3;

        const lateral = sideIndex === 0
          ? -width * 0.5
          : width * 0.5;

        const depth = -0.15 - depthIndex * 0.24;

        const slot = new BABYLON.TransformNode(
          "Ball return " + n + " " +
          (row === 0 ? "queue" : "storage") +
          " slot " + (i + 1),
          scene
        );

        slot.parent = root;

        const position = center
          .add(side.scale(lateral))
          .add(forward.scale(depth));

        position.y += row === 0 ? 0.20 : 0;

        slot.position.copyFrom(position);
        slots.push(slot);
      }
    }

    // Preserve the existing two balls in their storage slots.
    slots[6].position.copyFrom(a);
    slots[7].position.copyFrom(b);

    // Named local-space route anchors.
    // These are calibration points, not visible meshes.
    const retrievalEntry = center
      .add(forward.scale(0.65));

    retrievalEntry.y += 0.20;

    const channelExit = center
      .add(forward.scale(0.15));

    channelExit.y += 0.20;

    const leftEntry = center
      .add(side.scale(-width * 0.5));

    const rightEntry = center
      .add(side.scale(width * 0.5));

    leftEntry.y += 0.20;
    rightEntry.y += 0.20;

    const rack = {
      root,
      slots,
      side,
      forward,
      anchors: {
        retrievalEntry,
        channelExit,
        leftEntry,
        rightEntry
      },
      assignments: new Map([
        [ballIds(n)[0], 6],
        [ballIds(n)[1], 7]
      ])
    };

    const savedOffset = retrievalOffsets.get(n);

    if (savedOffset) {
      rack.anchors.retrievalEntry.addInPlace(savedOffset);
    }

    racks.set(n, rack);

    console.log("P2G2 V5.6 READY", {
      returnId: n,
      upperSlots: 6,
      storageSlots: 6,
      occupied: balls.length
    });

    return rack;
  }

  // V5.7: Calibrate retrieval anchors without moving the return.
  // Offsets are return-local and remain presentation-only.
  const retrievalOffsets = new Map();

  function calibrate(returnId, dx = 0, dy = 0, dz = 0) {
    if (![1, 2].includes(returnId)) {
      console.warn("P2G2 V5.7: invalid return", returnId);
      return false;
    }

    if (![dx, dy, dz].every(Number.isFinite)) {
      console.warn("P2G2 V5.7: invalid calibration");
      return false;
    }

    const rack = setup(returnId);
    if (!rack) return false;

    const previous = retrievalOffsets.get(returnId) ||
      new BABYLON.Vector3(0, 0, 0);

    const delta = new BABYLON.Vector3(dx, dy, dz);
    const next = previous.add(delta);

    retrievalOffsets.set(returnId, next);

    rack.anchors.retrievalEntry.addInPlace(delta);

    console.log("P2G2 V5.7 ANCHOR CALIBRATION", {
      returnId,
      offset: {
        x: +next.x.toFixed(4),
        y: +next.y.toFixed(4),
        z: +next.z.toFixed(4)
      },
      localEntry: {
        x: +rack.anchors.retrievalEntry.x.toFixed(4),
        y: +rack.anchors.retrievalEntry.y.toFixed(4),
        z: +rack.anchors.retrievalEntry.z.toFixed(4)
      },
      worldEntry: (() => {
        const p = toWorld(
          rack.root,
          rack.anchors.retrievalEntry
        );

        return {
          x: +p.x.toFixed(4),
          y: +p.y.toFixed(4),
          z: +p.z.toFixed(4)
        };
      })()
    });

    return true;
  }
  function availableSlot(rack, destination, ballId) {
    const first = destination === "upper" ? 0 : 6;
    const occupied = new Set(
      [...rack.assignments]
        .filter(([id]) => id !== ballId)
        .map(([, index]) => index)
    );

    // Lowest-numbered available slot, including reservations.
    for (let i = first; i < first + 6; i++) {
      if (!occupied.has(i)) return i;
    }

    return -1;
  }

  function routePoints(rack, ball, slotIndex, retrieval) {
    const destination = rack.slots[slotIndex].position.clone();

    if (retrieval) {
      const branch = slotIndex < 3
        ? rack.anchors.leftEntry
        : rack.anchors.rightEntry;

      return [
        rack.anchors.retrievalEntry.clone(),
        rack.anchors.channelExit.clone(),
        branch.clone(),
        destination
      ];
    }

    const current = localPoint(
      rack.root,
      worldPoint(ball)
    );

    const midpoint = BABYLON.Vector3.Lerp(
      current,
      destination,
      0.5
    );

    midpoint.y = Math.max(
      current.y,
      destination.y
    ) + 0.08;

    return [current, midpoint, destination];
  }

  function printPositions() {
    const rows = [];

    for (const n of [1, 2]) {
      const rack = setup(n);
      if (!rack) continue;

      const anchorEntries = Object.entries(rack.anchors);

      for (const [name, local] of anchorEntries) {
        const world = toWorld(rack.root, local);

        rows.push({
          returnId: n,
          name,
          x: +world.x.toFixed(3),
          y: +world.y.toFixed(3),
          z: +world.z.toFixed(3),
          occupiedBy: ""
        });
      }

      rack.slots.forEach((slot, index) => {
        const world = worldPoint(slot);

        const occupiedBy =
          [...rack.assignments]
            .find(([, assigned]) => assigned === index)?.[0] || "";

        rows.push({
          returnId: n,
          name: index < 6
            ? "Queue " + (index + 1)
            : "Storage " + (index - 5),
          x: +world.x.toFixed(3),
          y: +world.y.toFixed(3),
          z: +world.z.toFixed(3),
          occupiedBy
        });
      });
    }

    console.table(rows);
    return rows;
  }

  async function changeVariant(ballId) {
    const ball = find(ballId);
    if (!ball) return false;

    // P2G2-BALL-ROUTES-V57
    // Reuse the established scene variant source.
    const currentPath =
      ball.metadata?.path ||
      [...LAYOUT, ...LATE].find(e => e.id === ballId)?.path;

    const group = currentPath && groupOf(currentPath);

    if (!group) {
      console.warn("P2G2 V5.6: no variant group", ballId);
      return false;
    }

    const [, paths] = group;

    if (paths.length < 2) return false;

    const index = paths.indexOf(currentPath);
    const nextPath = paths[(index + 1) % paths.length];

    const replacement = await swapModel(ball, nextPath);

    if (!replacement || replacement === ball) return false;

    if (arr.sel === ball) {
      arr.sel = replacement;
      arrShow(replacement);
    }

    console.log("P2G2 V5.7 VARIANT HANDOFF", {
      ball: ballId,
      previousDisposed: ball.isDisposed(),
      replacementId: replacement.metadata?.id,
      replacementPath: replacement.metadata?.path,
      selected: arr.sel === replacement
    });

    console.log("P2G2 V5.6 VARIANT", {
      ball: ballId,
      from: currentPath.split("/").pop(),
      to: nextPath.split("/").pop()
    });

    return true;
  }

  async function transfer(ballId, destination, retrieval = false) {
    if (busy.has(ballId) || transitions.has(ballId)) {
      console.warn("P2G2 V5.6: ball already moving", ballId);
      return false;
    }

    const match = /^Ball ([1-4])$/.exec(ballId);
    if (!match) return false;

    const n = Number(match[1]) <= 2 ? 1 : 2;
    const rack = setup(n);

    if (!rack) return false;

    const oldSlot = rack.assignments.get(ballId);
    const newSlot = availableSlot(rack, destination, ballId);

    if (newSlot < 0) {
      console.warn("P2G2 V5.6: queue/storage full", {
        ball: ballId,
        destination
      });
      return false;
    }

    if (oldSlot === newSlot && !retrieval) return true;

    busy.add(ballId);

    try {
      if (retrieval) {
        await changeVariant(ballId);
      }

      const ball = find(ballId);
      if (!ball) return false;

      const points = routePoints(
        rack,
        ball,
        newSlot,
        retrieval
      );

      // Reserve before movement begins.
      rack.assignments.set(ballId, newSlot);

      transitions.set(ballId, {
        rackNumber: n,
        slotIndex: newSlot,
        points,
        start: clock(),
        duration: retrieval ? RETRIEVAL_MS : TRANSFER_MS,
        previousWorld: null
      });

      console.log("P2G2 V5.7 RETRIEVAL DIAGNOSTIC", {
        ball: ballId,
        returnId: n,
        selectedId: arr.sel?.metadata?.id,
        variantPath: ball.metadata?.path ||
          [...LAYOUT, ...LATE].find(e => e.id === ballId)?.path ||
          null,
        retrieval,
        reservedSlot: newSlot + 1,
        entryLocal: {
          x: +rack.anchors.retrievalEntry.x.toFixed(4),
          y: +rack.anchors.retrievalEntry.y.toFixed(4),
          z: +rack.anchors.retrievalEntry.z.toFixed(4)
        },
        waypointCount: points.length
      });

      console.log("P2G2 BALL ROUTE V5.6", {
        ball: ballId,
        returnId: n,
        fromSlot: oldSlot === undefined ? null : oldSlot + 1,
        destinationSlot: newSlot + 1,
        destination,
        retrieval,
        variant: ball.metadata?.path?.split("/").pop() || "",
        waypoints: points.map(p => ({
          x: +p.x.toFixed(3),
          y: +p.y.toFixed(3),
          z: +p.z.toFixed(3)
        }))
      });

      return true;
    } finally {
      busy.delete(ballId);
    }
  }

  const lastMatrices = new Map();

  scene.onBeforeRenderObservable.add(() => {
    for (const n of [1, 2]) {
      const rack = setup(n);
      if (!rack) continue;

      rack.root.computeWorldMatrix(true);

      const matrix = Array.from(rack.root.getWorldMatrix().m);
      const previous = lastMatrices.get(n);

      const changed = !previous ||
        matrix.some((value, i) =>
          Math.abs(value - previous[i]) > 0.000001
        );

      lastMatrices.set(n, matrix);

      for (const [ballId, slotIndex] of rack.assignments) {
        const ball = find(ballId);
        if (!ball) continue;

        const goal = worldPoint(rack.slots[slotIndex]);
        const animation = transitions.get(ballId);

        if (!animation) {
          if (changed) ball.setAbsolutePosition(goal);
          continue;
        }

        const t = Math.min(
          1,
          (clock() - animation.start) / animation.duration
        );

        const eased = t * t * (3 - 2 * t);
        const points = animation.points;

        const progress = eased * (points.length - 1);
        const segment = Math.min(
          points.length - 2,
          Math.floor(progress)
        );

        const localT = Math.min(1, progress - segment);

        const local = BABYLON.Vector3.Lerp(
          points[segment],
          points[segment + 1],
          localT
        );

        const world = toWorld(rack.root, local);

        if (animation.previousWorld) {
          const distance = BABYLON.Vector3.Distance(
            animation.previousWorld,
            world
          );

          // Presentation-only rolling rotation.
          ball.rotation.x += distance / ROLL_RADIUS;
        }

        ball.setAbsolutePosition(world);
        animation.previousWorld = world.clone();

        if (t >= 1) {
          ball.setAbsolutePosition(goal);
          transitions.delete(ballId);
        }
      }
    }
  });

  window.addEventListener("keydown", async ev => {
    const key = ev.key.toLowerCase();

    if (!["g", "h", "j"].includes(key)) return;

    if (ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey) {
      return;
    }

    if (
      /INPUT|SELECT|TEXTAREA/.test(ev.target?.tagName || "") ||
      ev.target?.isContentEditable
    ) {
      return;
    }

    if (key === "j") {
      ev.preventDefault();
      printPositions();
      return;
    }

    const selected = arr.sel?.metadata?.id;

    if (!/^Ball [1-4]$/.test(selected || "")) return;

    ev.preventDefault();

    if (key === "h") {
      await transfer(selected, "upper", true);
    } else {
      await transfer(
        selected,
        ev.shiftKey ? "storage" : "upper",
        false
      );
    }
  });

  return {
    setup,
    transfer,
    printPositions,
    calibrate
  };
})();

// Pinsetter logo panels: hung on the bowler side of each pinsetter, centred on its height
(async () => {
  const want = [1, 2, 3, 4].map(i => `Pinsetter ${i}`);
  for (let k = 0; k < 300 && !want.every(id => placed.some(r => r.metadata?.id === id)); k++) await new Promise(r => setTimeout(r, 100));
  for (const [i, id] of want.entries()) {
    const ps = placed.find(r => r.metadata?.id === id); if (!ps) { warnings.push(`No ${id} for logo`); continue; }
    const pb = hierarchyBounds(ps);
    const logo = await place({ id: `Logo ${i + 1}`, path: VARIANTS["Pinsetter logo"][0], x: (pb.min.x + pb.max.x) / 2, z: pb.max.z, longAxis: "x", area: "Lanes" });
    if (!logo) continue;
    const lb = hierarchyBounds(logo);
    logo.position.z += pb.max.z + 0.01 - lb.min.z;
    logo.position.y += (pb.min.y + pb.max.y) / 2 - (lb.min.y + lb.max.y) / 2;
    logo.metadata.path = VARIANTS["Pinsetter logo"][0];
  }
})();
