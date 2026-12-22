import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.getElementById("canvas");
const status = document.getElementById("status");
const details = document.getElementById("details");

const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);

scene.clearColor = new BABYLON.Color4(0.06, 0.08, 0.12, 1);

const camera = new BABYLON.ArcRotateCamera(
    "A77SCamera",
    Math.PI / 4,
    Math.PI / 3,
    5,
    BABYLON.Vector3.Zero(),
    scene
);

camera.attachControl(canvas, true);

const light = new BABYLON.HemisphericLight(
    "A77SLight",
    new BABYLON.Vector3(0, 1, 0),
    scene
);

light.intensity = 1.3;

const directional = new BABYLON.DirectionalLight(
    "A77SDirectional",
    new BABYLON.Vector3(-1, -2, -1),
    scene
);

directional.intensity = 1.2;

let container = null;
let displayMesh = null;
let originalMaterial = null;
let testMaterial = null;
let testTexture = null;
let initialCamera = null;
let currentMode = "ORIGINAL";
let evidence = null;

const diagnostics = [];

function recordDiagnostic(message) {
    diagnostics.push({
        time: new Date().toISOString(),
        message: String(message)
    });
}

engine.onContextLostObservable.add(() => {
    recordDiagnostic("WebGL context lost");
});

engine.onContextRestoredObservable.add(() => {
    recordDiagnostic("WebGL context restored");
});

function textureInfo(texture) {
    if (!texture) return null;

    const size = texture.getSize?.() || {};

    return {
        name: texture.name || "",
        url: texture.url || null,
        ready: texture.isReady?.() ?? null,
        internalTexture: !!texture.getInternalTexture?.(),
        width: size.width ?? null,
        height: size.height ?? null,
        coordinatesIndex: texture.coordinatesIndex ?? null,
        coordinatesMode: texture.coordinatesMode ?? null,
        samplingMode: texture.getSamplingMode?.() ?? null,
        wrapU: texture.wrapU ?? null,
        wrapV: texture.wrapV ?? null,
        uScale: texture.uScale ?? null,
        vScale: texture.vScale ?? null,
        uOffset: texture.uOffset ?? null,
        vOffset: texture.vOffset ?? null
    };
}

function materialInfo(material) {
    if (!material) return null;

    let ready = null;
    let readinessError = null;

    try {
        ready = material.isReady(displayMesh);
    } catch (error) {
        readinessError = String(error);
    }

    return {
        name: material.name,
        className: material.getClassName(),
        ready,
        readinessError,
        alpha: material.alpha,
        backFaceCulling: material.backFaceCulling,
        albedoColor: material.albedoColor?.asArray() || null,
        albedoTexture: textureInfo(material.albedoTexture),
        bumpTexture: textureInfo(material.bumpTexture),
        activeTextures: (
            material.getActiveTextures?.() || []
        ).map(textureInfo)
    };
}

function updateEvidence() {
    if (!displayMesh) return;

    const uv = displayMesh.getVerticesData(
        BABYLON.VertexBuffer.UVKind
    );

    const positions = displayMesh.getVerticesData(
        BABYLON.VertexBuffer.PositionKind
    );

    evidence = {
        gate: "A7.7S",
        asset: "SM_Poster_04",
        mode: currentMode,
        displayMesh: displayMesh.name,
        vertices: displayMesh.getTotalVertices(),
        uvPresent: !!uv,
        uvCoordinates: uv ? Array.from(uv) : [],
        positionCoordinates:
            positions ? Array.from(positions) : [],
        currentMaterial: materialInfo(displayMesh.material),
        originalMaterial: materialInfo(originalMaterial),
        testMaterial: materialInfo(testMaterial),
        webglVersion: engine.webGLVersion,
        renderer: engine.getGlInfo?.() || null,
        diagnostics,
        originalGLBModified: false
    };

    details.textContent = JSON.stringify(evidence, null, 2);
}

function createTestTexture() {
    testTexture = new BABYLON.DynamicTexture(
        "A77S_KnownGoodAtlas",
        { width: 1024, height: 1024 },
        scene,
        false
    );

    const ctx = testTexture.getContext();

    // Deliberately fill the whole atlas.
    // The poster's existing UV rectangle must sample
    // visible colored pixels without UV normalization.
    ctx.fillStyle = "#ffcc00";
    ctx.fillRect(0, 0, 1024, 1024);

    // Mark the approximate original UV region.
    const x = 0.33618 * 1024;
    const y = 0.05084 * 1024;
    const width = 0.32739 * 1024;
    const height = 0.44843 * 1024;

    ctx.fillStyle = "#00d8ff";
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = "#101722";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.fillText("TEST", x + width / 2, y + height / 2);

    testTexture.update();

    testTexture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    testTexture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
}

function setMode(mode) {
    if (!displayMesh) return;

    currentMode = mode;

    displayMesh.material =
        mode === "TEST" ? testMaterial : originalMaterial;

    updateEvidence();

    status.textContent =
        "A7.7S | " + mode + " PBR | " +
        (displayMesh.material.isReady(displayMesh)
            ? "Material ready"
            : "Material not ready");
}

function frameCamera() {
    displayMesh.computeWorldMatrix(true);

    const bounds = displayMesh.getBoundingInfo().boundingBox;
    const min = bounds.minimumWorld;
    const max = bounds.maximumWorld;

    const center = min.add(max).scale(0.5);
    const size = Math.max(max.subtract(min).length(), 0.01);

    camera.setTarget(center);
    camera.radius = size * 1.5;
    camera.lowerRadiusLimit = size * 0.01;
    camera.upperRadiusLimit = size * 20;

    initialCamera = {
        target: center.clone(),
        radius: camera.radius,
        alpha: camera.alpha,
        beta: camera.beta
    };
}

async function loadTest() {
    const response = await fetch(
        "/barrel-and-bark-catalog.json"
    );

    if (!response.ok) {
        throw new Error("Catalog unavailable");
    }

    const catalog = await response.json();

    const model = catalog.find(
        item => item.name === "SM_Poster_04"
    );

    if (!model) {
        throw new Error("Poster missing from catalog");
    }

    container = await BABYLON.SceneLoader.LoadAssetContainerAsync(
        "",
        (new URLSearchParams(window.location.search).get("asset") === "test" ? "/a77x/SM_Poster_04_VISUAL_TEST.glb" : model.path),
        scene
    );

    container.addAllToScene();

    displayMesh = container.meshes.find(
        mesh => mesh.name === "SM_Poster_04_primitive0"
    );

    if (!displayMesh) {
        throw new Error("Display mesh missing");
    }

    // Isolate the original display from all other
    // imported renderable meshes.
    for (const mesh of container.meshes) {
        if (
            mesh !== displayMesh &&
            mesh.getTotalVertices?.() > 0
        ) {
            mesh.setEnabled(false);
        }
    }

    originalMaterial = displayMesh.material;

    if (!originalMaterial ||
        originalMaterial.getClassName() !== "PBRMaterial") {
        throw new Error("Expected imported PBR material");
    }

    createTestTexture();

    testMaterial = originalMaterial.clone("A77S_TestPBR");

    if (!testMaterial) {
        throw new Error("PBR material clone failed");
    }

    testMaterial.albedoTexture = testTexture;
    testMaterial.bumpTexture = null;
    testMaterial.albedoColor = BABYLON.Color3.White();
    testMaterial.metallic = 0;
    testMaterial.roughness = 1;
    testMaterial.backFaceCulling = false;

    frameCamera();
    setMode("ORIGINAL");
}

document.getElementById("original").onclick = () => {
    try {
        setMode("ORIGINAL");
    } catch (error) {
        status.textContent = error.message;
        recordDiagnostic(error.message);
    }
};

document.getElementById("test").onclick = () => {
    try {
        setMode("TEST");
    } catch (error) {
        status.textContent = error.message;
        recordDiagnostic(error.message);
    }
};

document.getElementById("reset").onclick = () => {
    if (!initialCamera) return;

    camera.setTarget(initialCamera.target);
    camera.radius = initialCamera.radius;
    camera.alpha = initialCamera.alpha;
    camera.beta = initialCamera.beta;
};

document.getElementById("export").onclick = () => {
    if (!displayMesh) return;

    updateEvidence();

    const blob = new Blob(
        [JSON.stringify(evidence, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
        "Pinwheel-A77S-Material-Binding-Report.json";

    anchor.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

engine.runRenderLoop(() => scene.render());

window.addEventListener("resize", () => engine.resize());

window.addEventListener("error", event => {
    recordDiagnostic(event.message);
});

window.addEventListener("unhandledrejection", event => {
    recordDiagnostic(event.reason);
});

loadTest().catch(error => {
    status.textContent = "A7.7S FAILED: " + error.message;
    recordDiagnostic(error.stack || error.message);
    console.error(error);
});

// PINWHEEL_A77T_STRUCTURE_TEST

const structurePanel = document.createElement("div");

structurePanel.style.cssText =
    "padding:12px;background:#26384b;color:white;" +
    "display:flex;flex-wrap:wrap;gap:8px;align-items:center";

structurePanel.innerHTML = `
    <strong>A7.7T Structure Test</strong>
    <button type="button" id="structureOff">Structure OFF</button>
    <button type="button" id="structureOn">Structure ON</button>
    <button type="button" id="structureExport">Export Structure Report</button>
    <span id="structureStatus" role="status" aria-live="polite"></span>
`;

document.body.appendChild(structurePanel);

const structureStatus = document.getElementById("structureStatus");

let structureMesh = null;
let structureEnabled = false;

function findStructure() {
    if (!container) {
        throw new Error("Poster container not loaded");
    }

    structureMesh = container.meshes.find(
        mesh => mesh.name === "SM_Poster_04_primitive1"
    );

    if (!structureMesh) {
        throw new Error("Poster structure mesh missing");
    }

    return structureMesh;
}

function setStructure(enabled) {
    const mesh = findStructure();

    mesh.setEnabled(enabled);
    structureEnabled = enabled;

    structureStatus.textContent =
        "Structure " + (enabled ? "ON" : "OFF") +
        " | Material " + currentMode;

    updateEvidence();
}

document.getElementById("structureOff").onclick = () => {
    try {
        setStructure(false);
    } catch (error) {
        structureStatus.textContent = error.message;
    }
};

document.getElementById("structureOn").onclick = () => {
    try {
        setStructure(true);
    } catch (error) {
        structureStatus.textContent = error.message;
    }
};

document.getElementById("structureExport").onclick = () => {
    try {
        const mesh = findStructure();

        updateEvidence();

        const structureReport = {
            gate: "A7.7T",
            asset: "SM_Poster_04",
            materialMode: currentMode,
            structureEnabled: mesh.isEnabled(),
            structureVertices: mesh.getTotalVertices(),
            structureMaterial: mesh.material?.name || null,
            displayEnabled: displayMesh.isEnabled(),
            displayMaterial: displayMesh.material?.name || null,
            displayTextureReady:
                displayMesh.material?.albedoTexture?.isReady() ?? null,
            originalGLBModified: false
        };

        const blob = new Blob(
            [JSON.stringify(structureReport, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");

        anchor.href = url;
        anchor.download =
            "Pinwheel-A77T-Structure-Test.json";

        anchor.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        structureStatus.textContent =
            "Structure report exported";
    } catch (error) {
        structureStatus.textContent = error.message;
    }
};

// PINWHEEL_A77W_CONVEX_HULL_TEST

const hullPanel = document.createElement("div");

hullPanel.style.cssText =
    "padding:12px;background:#26384b;color:white;" +
    "display:flex;gap:8px;flex-wrap:wrap;align-items:center";

hullPanel.innerHTML = `
    <strong>A7.7W Convex Hull Test</strong>
    <button type="button" id="hullOff">Hull OFF</button>
    <button type="button" id="hullOn">Hull ON</button>
    <button type="button" id="hullExport">Export Hull Report</button>
    <span id="hullStatus" role="status" aria-live="polite"></span>
`;

document.body.appendChild(hullPanel);

const hullStatus = document.getElementById("hullStatus");

let hullMesh = null;

function findHull() {
    if (!container) {
        throw new Error("Poster container not loaded");
    }

    hullMesh = container.meshes.find(
        mesh => mesh.name === "SM_Poster_04_ConvexHulls"
    );

    if (!hullMesh) {
        throw new Error("Convex hull mesh unavailable");
    }

    return hullMesh;
}

function setHull(enabled) {
    const mesh = findHull();

    mesh.setEnabled(enabled);

    hullStatus.textContent =
        "Convex hull " + (enabled ? "ON" : "OFF") +
        " | Structure " +
        (structureMesh?.isEnabled() ? "ON" : "OFF");

    updateEvidence();
}

document.getElementById("hullOff").onclick = () => {
    try {
        setHull(false);
    } catch (error) {
        hullStatus.textContent = error.message;
    }
};

document.getElementById("hullOn").onclick = () => {
    try {
        setHull(true);
    } catch (error) {
        hullStatus.textContent = error.message;
    }
};

document.getElementById("hullExport").onclick = () => {
    try {
        const mesh = findHull();

        const report = {
            gate: "A7.7W",
            asset: "SM_Poster_04",
            hullName: mesh.name,
            hullEnabled: mesh.isEnabled(),
            hullVertices: mesh.getTotalVertices(),
            hullMaterial: mesh.material?.name || null,
            structureEnabled:
                structureMesh?.isEnabled() ?? null,
            displayEnabled: displayMesh.isEnabled(),
            displayMaterial:
                displayMesh.material?.name || null,
            originalGLBModified: false
        };

        const blob = new Blob(
            [JSON.stringify(report, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");

        anchor.href = url;
        anchor.download =
            "Pinwheel-A77W-Convex-Hull-Report.json";

        anchor.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        hullStatus.textContent = "Hull report exported";
    } catch (error) {
        hullStatus.textContent = error.message;
    }
};