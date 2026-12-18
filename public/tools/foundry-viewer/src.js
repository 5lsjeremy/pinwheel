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

        if (mode === "a55") return a55Outliers.has(model.name);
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
    anchor.download = "Pinwheel-A51-Visual-Review.csv";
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

fetch("/catalog.json")
    .then(response => {
        if (!response.ok) throw new Error("Catalog unavailable");
        return response.json();
    })
    .then(models => {
        catalog = models;
        refreshList();
    })
    .catch(error => {
        loadStatus.textContent = error.message;
    });