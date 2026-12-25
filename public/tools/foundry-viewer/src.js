import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.getElementById("renderCanvas");
const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);

scene.clearColor = new BABYLON.Color4(0.07,0.09,0.13,1);

const camera = new BABYLON.ArcRotateCamera(
    "camera",
    Math.PI / 4,
    Math.PI / 3,
    8,
    BABYLON.Vector3.Zero(),
    scene
);

camera.attachControl(canvas, true);
camera.lowerRadiusLimit = 0.05;
camera.wheelPrecision = 40;

const light = new BABYLON.HemisphericLight(
    "ambient",
    new BABYLON.Vector3(0,1,0),
    scene
);

light.intensity = 1.2;

const directional = new BABYLON.DirectionalLight(
    "directional",
    new BABYLON.Vector3(-1,-2,-1),
    scene
);

directional.intensity = 1.3;

const batch = document.getElementById("batch");
const modelSelect = document.getElementById("modelSelect");
const modelName = document.getElementById("modelName");
const counter = document.getElementById("counter");
const loadStatus = document.getElementById("loadStatus");
const notes = document.getElementById("notes");

let catalog = [];
let visible = [];
let current = null;
let loaded = null;
let generation = 0;

const reviews = new Map();

function key(model) {
    return model.path;
}

function currentReview() {
    return current ? reviews.get(key(current)) : null;
}

function refreshList(preferredPath = null) {
    const mode = batch.value;

    visible = catalog.filter(model => {
        const review = reviews.get(key(model));

        if (mode === "a77z") {
    // PINWHEEL_A77Z_SAMPLE_FILTER
    return activePack === "barrel-and-bark" &&
        new Set([
            "SM_Poster_04",
            "SM_Arcade_Sign_01",
            "SM_GameArcade_01a",
            "SM_Claw_Machine_01",
            "SM_SectionWall_01"
        ]).has(model.name);
}
if (mode === "a55") return activePack === "foundry" ? a55Outliers.has(model.name) : model.priority;
        if (mode === "priority") return model.priority;
        if (mode === "unreviewed") return !review;
        if (mode === "suspicious") {
            return review && review.status !== "PASS";
        }

        return true;
    });

    modelSelect.replaceChildren();

    visible.forEach((model, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = model.name;
        modelSelect.appendChild(option);
    });

    if (!visible.length) {
        current = null;
        modelName.textContent = "No models in this batch";
        counter.textContent = "";
        notes.value = "";
        loadStatus.textContent = "";
        return;
    }

    const preferred = visible.findIndex(x => x.path === preferredPath);
    const index = preferred >= 0 ? preferred : 0;

    modelSelect.value = String(index);
    loadModel(visible[index]);
}

async function loadModel(model) {
    if (!model) return;

    const request = ++generation;
    current = model;

    modelName.textContent = model.name;
    counter.textContent =
        `${visible.findIndex(x => x.path === model.path) + 1} / ${visible.length}`;

    notes.value = currentReview()?.notes || "";
    loadStatus.textContent = "Loading model...";

    if (loaded) {
        loaded.dispose();
        loaded = null;
    }

    try {
        const container = await BABYLON.SceneLoader.LoadAssetContainerAsync(
            "",
            model.path,
            scene
        );

        if (request !== generation) {
            container.dispose();
            return;
        }

        loaded = container;
        originalMaterials.clear();
        container.addAllToScene();
        applyDiagnosticMaterial();

        const meshes = container.meshes.filter(
            mesh => mesh.getTotalVertices && mesh.getTotalVertices() > 0
        );

        if (meshes.length) {
            let min = new BABYLON.Vector3(
                Number.POSITIVE_INFINITY,
                Number.POSITIVE_INFINITY,
                Number.POSITIVE_INFINITY
            );

            let max = new BABYLON.Vector3(
                Number.NEGATIVE_INFINITY,
                Number.NEGATIVE_INFINITY,
                Number.NEGATIVE_INFINITY
            );

            meshes.forEach(mesh => {
                mesh.computeWorldMatrix(true);
                const bounds = mesh.getBoundingInfo().boundingBox;
                min = BABYLON.Vector3.Minimize(min, bounds.minimumWorld);
                max = BABYLON.Vector3.Maximize(max, bounds.maximumWorld);
            });

            const center = min.add(max).scale(0.5);
            const size = max.subtract(min).length();

            camera.setTarget(center);
            const safeSize = Math.max(size, 0.0001);
            const fov = camera.fov || Math.PI / 4;

            camera.lowerRadiusLimit = Math.max(safeSize * 0.005, 0.000001);
            camera.upperRadiusLimit = Math.max(safeSize * 100, 1);

            camera.minZ = Math.max(safeSize * 0.0001, 0.000001);
            camera.maxZ = Math.max(safeSize * 1000, 1000);

            camera.radius = Math.max(
                safeSize / (2 * Math.sin(fov / 2)) * 1.5,
                0.0001
            );
        }

        loadStatus.textContent =
            `Loaded ${meshes.length} meshes | ${currentReview()?.status || "UNREVIEWED"}`;

    } catch (error) {
        loadStatus.textContent = `LOAD ERROR: ${error.message}`;
    }
}

function navigate(offset) {
    if (!visible.length) return;

    const index = visible.findIndex(x => x.path === current?.path);
    const next = (index + offset + visible.length) % visible.length;

    modelSelect.value = String(next);
    loadModel(visible[next]);
}

function saveReview(status) {
    if (!current) return;

    const path = current.path;

    reviews.set(path, {
        model: current.name,
        path,
        priority: current.priority,
        status,
        notes: notes.value,
        reviewedAt: new Date().toISOString()
    });
    persistReviews();
    const mode = batch.value;

    if (mode === "unreviewed" || mode === "suspicious") {
        refreshList();
    } else {
        loadStatus.textContent = status;
    }
}

function csvCell(value) {
    return '"' + String(value ?? "").replaceAll('"','""') + '"';
}

function exportCSV() {
    const headers = [
        "Model","Path","Priority","Status","Notes","ReviewedAt"
    ];

    const rows = [headers];

    catalog.forEach(model => {
        const review = reviews.get(key(model));

        rows.push([
            model.name,
            model.path,
            model.priority,
            review?.status || "UNREVIEWED",
            review?.notes || "",
            review?.reviewedAt || ""
        ]);
    });

    const csv = rows.map(
        row => row.map(csvCell).join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "Pinwheel-A76-" + activePack + "-Visual-Review.csv";
    anchor.click();

    URL.revokeObjectURL(url);
}

document.getElementById("previous").onclick = () => navigate(-1);
document.getElementById("next").onclick = () => navigate(1);

document.getElementById("sample").onclick = () => {
    if (!visible.length) return;

    const index = Math.floor(Math.random() * visible.length);
    modelSelect.value = String(index);
    loadModel(visible[index]);
};

document.getElementById("resetCamera").onclick = () => {
    if (current) loadModel(current);
};

document.getElementById("pass").onclick = () => saveReview("PASS");
document.getElementById("suspicious").onclick = () => saveReview("SUSPICIOUS");
document.getElementById("materialFix").onclick = () => saveReview("MATERIAL_FIX");
document.getElementById("geometryFix").onclick = () => saveReview("GEOMETRY_FIX");

document.getElementById("clearReview").onclick = () => {
    if (!current) return;
    reviews.delete(key(current));
    persistReviews();
    refreshList(current.path);
};

document.getElementById("export").onclick = exportCSV;

batch.onchange = () => refreshList(current?.path);

modelSelect.onchange = () => {
    const model = visible[Number(modelSelect.value)];
    loadModel(model);
};

notes.onchange = () => {
    const review = currentReview();
    if (review) {
        review.notes = notes.value;
        persistReviews();
    }
};

// A55_DIAGNOSTIC_BEGIN

const a55Outliers = new Set();

let diagnosticEnabled = false;

const diagnosticMaterial = new BABYLON.StandardMaterial(
    "A55_Diagnostic",
    scene
);

diagnosticMaterial.diffuseColor =
    new BABYLON.Color3(0.15, 0.85, 0.95);

diagnosticMaterial.emissiveColor =
    new BABYLON.Color3(0.08, 0.35, 0.40);

diagnosticMaterial.backFaceCulling = false;

const originalMaterials = new Map();

function applyDiagnosticMaterial() {
    if (!loaded) return;

    for (const mesh of loaded.meshes) {
        if (!mesh.getTotalVertices || mesh.getTotalVertices() === 0) {
            continue;
        }

        if (diagnosticEnabled) {
            if (!originalMaterials.has(mesh)) {
                originalMaterials.set(mesh, mesh.material);
            }

            mesh.material = diagnosticMaterial;
            mesh.isVisible = true;
            mesh.setEnabled(true);
        }
        else if (originalMaterials.has(mesh)) {
            mesh.material = originalMaterials.get(mesh);
        }
    }
}

const diagnosticButton =
    document.getElementById("diagnosticMaterial");

diagnosticButton.addEventListener("click", () => {
    diagnosticEnabled = !diagnosticEnabled;

    diagnosticButton.textContent =
        diagnosticEnabled
            ? "Diagnostic Material: ON"
            : "Diagnostic Material: OFF";

    applyDiagnosticMaterial();
});

fetch("/a55-outliers.json")
    .then(response => {
        if (!response.ok) {
            throw new Error("A5.5 outlier list unavailable");
        }

        return response.json();
    })
    .then(names => {
        names.forEach(name => a55Outliers.add(name));

        if (batch.value === "a55") {
            refreshList(current?.path);
        }
    })
    .catch(error => {
        loadStatus.textContent = error.message;
    });

// A55_DIAGNOSTIC_END

engine.runRenderLoop(() => scene.render());

window.addEventListener("resize", () => engine.resize());

// PINWHEEL_A76B_MULTIPACK_V1
const packSelect = document.getElementById("packSelect");
const storageStatus = document.getElementById("storageStatus");
let activePack = "foundry";
const catalogUrls = {foundry:"/catalog.json", "barrel-and-bark":"/barrel-and-bark-catalog.json", "dexsoft-bowling":"/dexsoft-bowling-catalog.json"};
const storageKey = () => "pinwheel.a76b.reviews." + activePack;
function storageWarning(message) { storageStatus.textContent = message; storageStatus.style.color = "#ffb878"; }
function persistReviews() {
    try { localStorage.setItem(storageKey(), JSON.stringify([...reviews.entries()])); storageStatus.textContent = "Autosaved"; storageStatus.style.color = "#9ee6ac"; }
    catch (error) { storageWarning("Autosave failed: " + error.message + ". Export CSV now."); }
}
function restoreReviews() {
    reviews.clear();
    try {
        const stored = JSON.parse(localStorage.getItem(storageKey()) || "[]");
        if (!Array.isArray(stored)) throw new Error("Invalid saved reviews");
        for (const row of stored) if (Array.isArray(row) && row.length === 2 && typeof row[0] === "string") reviews.set(row[0], row[1]);
        storageStatus.textContent = "Restored " + reviews.size + " reviews";
    } catch (error) { storageWarning("Review restoration failed: " + error.message); }
}
async function switchPack(pack) {
    if (!(pack in catalogUrls)) throw new Error("Unknown asset pack");
    const response = await fetch(catalogUrls[pack]);
    if (!response.ok) throw new Error("Catalog unavailable: " + pack);
    const models = await response.json();
    if (!Array.isArray(models)) throw new Error("Invalid catalog: " + pack);
    generation++;
    if (loaded) { loaded.dispose(); loaded = null; }
    current = null;
    activePack = pack;
    catalog = models;
    restoreReviews();
    const a55 = batch.querySelector('option[value="a55"]');
    a55.textContent = pack === "foundry" ? "A5.5 Outliers (30)" : "Material variants (20)";
    if (pack !== "foundry" && batch.value === "a55") batch.value = "priority";
    refreshList();
}
packSelect.addEventListener("change", () => switchPack(packSelect.value).catch(e => { loadStatus.textContent = e.message; packSelect.value = activePack; }));
// RFC 4180-style quoted CSV cells, including embedded newlines and escaped quotes.
function parseReviewCSV(text) {
    const rows = []; let row = [], cell = "", quoted = false;
    for (let i=0;i<text.length;i++) {
        const c=text[i];
        if (quoted) { if (c==='"' && text[i+1]==='"') {cell+='"';i++;} else if (c==='"') quoted=false; else cell+=c; }
        else if (c==='"') { if (cell.length) throw new Error("Malformed CSV quote"); quoted=true; }
        else if (c===',') {row.push(cell);cell="";}
        else if (c==='\n') {row.push(cell.replace(/\r$/, ""));rows.push(row);row=[];cell="";}
        else cell+=c;
    }
    if (quoted) throw new Error("Unterminated CSV quote");
    if (cell.length || row.length) {row.push(cell);rows.push(row);}
    return rows;
}
const importFile = document.getElementById("importFile");
document.getElementById("importButton").onclick = () => importFile.click();
importFile.onchange = async () => {
    const file = importFile.files?.[0]; if (!file) return;
    try {
        const rows = parseReviewCSV((await file.text()).replace(/^\uFEFF/, ""));
        const headers = ["Model","Path","Priority","Status","Notes","ReviewedAt"];
        if (JSON.stringify(rows.shift()) !== JSON.stringify(headers)) throw new Error("CSV header mismatch");
        const paths = new Map(catalog.map(m => [m.path,m]));
        const allowed = new Set(["PASS","SUSPICIOUS","MATERIAL_FIX","GEOMETRY_FIX","UNREVIEWED"]);
        const incoming = new Map();
        for (const row of rows) {
            if (row.length !== 6) throw new Error("Invalid CSV column count");
            const [name,path,,status,note,reviewedAt] = row;
            const model = paths.get(path) || (activePack === "foundry" && path.startsWith("/assets/Meshes/") ? catalog.find(m => m.name === name && m.path.endsWith("/" + path.split("/").pop())) : null);
            if (!model || model.name !== name) throw new Error("CSV asset not in selected pack: " + path);
            if (!allowed.has(status)) throw new Error("Unknown review status: " + status);
            if (incoming.has(model.path)) throw new Error("Duplicate CSV path: " + path);
            if (status !== "UNREVIEWED") incoming.set(model.path,{model:name,path:model.path,priority:model.priority,status,notes:note,reviewedAt});
        }
        for (const [path,record] of incoming) reviews.set(path,record);
        persistReviews(); refreshList(current?.path);
        loadStatus.textContent = "Imported " + incoming.size + " reviews into " + activePack;
    } catch (error) { loadStatus.textContent = "CSV import rejected: " + error.message; }
    finally { importFile.value = ""; }
};
switchPack(activePack).catch(error => { loadStatus.textContent = error.message; });

// PINWHEEL_A76D_AUTO_ADVANCE
function advanceReviewSelection(previousPaths, previousPath) {
    const oldIndex = previousPaths.indexOf(previousPath);
    const nextPath = previousPaths[(oldIndex + 1) % previousPaths.length];
    const nextModel = visible.find(model => model.path === nextPath);
    if (nextModel) {
        loadModel(nextModel);
    } else if (visible.length) {
        loadModel(visible[0]);
    }
}

for (const id of ["pass","suspicious","materialFix","geometryFix","clearReview"]) {
    const button = document.getElementById(id);
    button.addEventListener("click", () => {
        if (!current) return;
        const previousPaths = visible.map(model => model.path);
        const previousPath = current.path;
        queueMicrotask(() => advanceReviewSelection(previousPaths, previousPath));
    }, { capture: true });
}
