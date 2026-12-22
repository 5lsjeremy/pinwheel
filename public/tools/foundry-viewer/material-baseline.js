import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.getElementById("canvas");
const status = document.getElementById("status");
const details = document.getElementById("details");

const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);

scene.clearColor = new BABYLON.Color4(0.06, 0.08, 0.12, 1);

const camera = new BABYLON.ArcRotateCamera(
    "BaselineCamera",
    Math.PI / 4,
    Math.PI / 3,
    150,
    BABYLON.Vector3.Zero(),
    scene
);

camera.attachControl(canvas, true);

const light = new BABYLON.HemisphericLight(
    "BaselineLight",
    new BABYLON.Vector3(0, 1, 0),
    scene
);

light.intensity = 1.2;

const directional = new BABYLON.DirectionalLight(
    "BaselineDirectional",
    new BABYLON.Vector3(-1, -2, -1),
    scene
);

directional.intensity = 1.3;

let container = null;
let displayMesh = null;
let structureMesh = null;
let initialCamera = null;
let report = null;
let currentMode = "both";

function describeTexture(texture) {
    if (!texture) return null;

    const internal = texture.getInternalTexture?.();

    return {
        name: texture.name || "",
        url: texture.url || null,
        ready: texture.isReady?.() ?? null,
        hasInternalTexture: !!internal,
        width: texture.getSize?.().width ?? null,
        height: texture.getSize?.().height ?? null,
        coordinatesIndex: texture.coordinatesIndex ?? null,
        uScale: texture.uScale ?? null,
        vScale: texture.vScale ?? null,
        uOffset: texture.uOffset ?? null,
        vOffset: texture.vOffset ?? null
    };
}

function describeMaterial(material) {
    if (!material) return null;

    const textures = material.getActiveTextures?.() || [];

    return {
        name: material.name,
        className: material.getClassName?.() || "",
        alpha: material.alpha ?? null,
        backFaceCulling: material.backFaceCulling,
        textures: textures.map(describeTexture),
        albedoTexture: describeTexture(material.albedoTexture),
        baseTexture: describeTexture(material.baseTexture),
        diffuseTexture: describeTexture(material.diffuseTexture),
        emissiveTexture: describeTexture(material.emissiveTexture),
        metallicTexture: describeTexture(material.metallicTexture),
        normalTexture: describeTexture(material.bumpTexture)
    };
}

function describeMesh(mesh) {
    const uv = mesh.getVerticesData(
        BABYLON.VertexBuffer.UVKind
    );

    const indices = mesh.getIndices();

    return {
        name: mesh.name,
        vertices: mesh.getTotalVertices?.() || 0,
        triangles: indices ? indices.length / 3 : 0,
        hasUV: !!uv && uv.length > 0,
        enabled: mesh.isEnabled(),
        visible: mesh.isVisible,
        material: mesh.material?.name || null,
        materialDetails: describeMaterial(mesh.material)
    };
}

function updateReport() {
    report = {
        gate: "A7.7L",
        asset: "SM_Poster_04",
        mode: currentMode,
        display: describeMesh(displayMesh),
        structure: describeMesh(structureMesh),
        allMaterials: container.materials.map(describeMaterial),
        allTextures: container.textures.map(describeTexture)
    };

    details.textContent = JSON.stringify(report, null, 2);
}

function setMode(mode) {
    if (!displayMesh || !structureMesh) return;

    currentMode = mode;

    displayMesh.setEnabled(
        mode === "both" || mode === "display"
    );

    structureMesh.setEnabled(
        mode === "both" || mode === "structure"
    );

    updateReport();

    status.textContent =
        "Original GLB | " + mode + " | No overlays";
}

function frameCamera() {
    const meshes = container.meshes.filter(
        mesh => mesh.getTotalVertices?.() > 0
    );

    let min = new BABYLON.Vector3(
        Infinity, Infinity, Infinity
    );

    let max = new BABYLON.Vector3(
        -Infinity, -Infinity, -Infinity
    );

    for (const mesh of meshes) {
        mesh.computeWorldMatrix(true);

        const bounds = mesh.getBoundingInfo().boundingBox;

        min = BABYLON.Vector3.Minimize(
            min, bounds.minimumWorld
        );

        max = BABYLON.Vector3.Maximize(
            max, bounds.maximumWorld
        );
    }

    const center = min.add(max).scale(0.5);
    const size = Math.max(max.subtract(min).length(), 1);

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

async function loadBaseline() {
    const response = await fetch(
        "/barrel-and-bark-catalog.json"
    );

    if (!response.ok) {
        throw new Error("Catalog unavailable");
    }

    const catalog = await response.json();

    const model = catalog.find(
        entry => entry.name === "SM_Poster_04"
    );

    if (!model) {
        throw new Error("SM_Poster_04 not cataloged");
    }

    container = await BABYLON.SceneLoader.LoadAssetContainerAsync(
        "",
        model.path,
        scene
    );

    container.addAllToScene();

    displayMesh = container.meshes.find(
        mesh => mesh.name === "SM_Poster_04_primitive0"
    );

    structureMesh = container.meshes.find(
        mesh => mesh.name === "SM_Poster_04_primitive1"
    );

    if (!displayMesh || !structureMesh) {
        throw new Error("Required poster meshes missing");
    }

    frameCamera();
    setMode("both");
}

document.getElementById("both").onclick =
    () => setMode("both");

document.getElementById("display").onclick =
    () => setMode("display");

document.getElementById("structure").onclick =
    () => setMode("structure");

document.getElementById("reset").onclick = () => {
    if (!initialCamera) return;

    camera.setTarget(initialCamera.target);
    camera.radius = initialCamera.radius;
    camera.alpha = initialCamera.alpha;
    camera.beta = initialCamera.beta;
};

document.getElementById("export").onclick = () => {
    if (!report) return;

    updateReport();

    const blob = new Blob(
        [JSON.stringify(report, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
        "Pinwheel-A77L-Clean-Material-Baseline.json";

    anchor.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

engine.runRenderLoop(() => scene.render());

window.addEventListener(
    "resize",
    () => engine.resize()
);

loadBaseline().catch(error => {
    status.textContent = "BASELINE FAILED: " + error.message;
    console.error(error);
});

// PINWHEEL_A77N_MATERIAL_ISOLATION

const materialPanel = document.createElement("div");

materialPanel.style.cssText =
    "padding:12px;background:#26384b;color:white;" +
    "display:flex;gap:8px;flex-wrap:wrap;align-items:center";

materialPanel.innerHTML = `
    <strong>A7.7N Material Isolation</strong>
    <button type="button" id="originalPBR">Original PBR</button>
    <button type="button" id="unlitAtlas">Unlit Atlas</button>
    <button type="button" id="disableNormal">Disable Normal</button>
    <span id="materialStatus" role="status" aria-live="polite"></span>
`;

document.body.appendChild(materialPanel);

const materialStatus = document.getElementById("materialStatus");

let importedPosterMaterial = null;
let importedNormalTexture = null;
let temporaryUnlitMaterial = null;

function ensurePosterMaterial() {
    if (!displayMesh) {
        materialStatus.textContent = "Load the poster first";
        return false;
    }

    if (!importedPosterMaterial) {
        importedPosterMaterial = displayMesh.material;
        importedNormalTexture =
            importedPosterMaterial?.bumpTexture || null;
    }

    return !!importedPosterMaterial;
}

function restoreImportedMaterial() {
    if (!ensurePosterMaterial()) return;

    importedPosterMaterial.bumpTexture =
        importedNormalTexture;

    displayMesh.material = importedPosterMaterial;

    if (temporaryUnlitMaterial) {
        temporaryUnlitMaterial.dispose(
            false,
            false
        );

        temporaryUnlitMaterial = null;
    }

    setMode("display");

    materialStatus.textContent =
        "Original imported PBR restored";
}

document.getElementById("originalPBR").onclick =
    restoreImportedMaterial;

document.getElementById("disableNormal").onclick = () => {
    if (!ensurePosterMaterial()) return;

    displayMesh.material = importedPosterMaterial;

    importedPosterMaterial.bumpTexture = null;

    setMode("display");

    materialStatus.textContent =
        "PBR active; normal texture disabled";
};

document.getElementById("unlitAtlas").onclick = () => {
    if (!ensurePosterMaterial()) return;

    const atlas = importedPosterMaterial.albedoTexture;

    if (!atlas) {
        materialStatus.textContent =
            "Imported base-color atlas missing";
        return;
    }

    if (temporaryUnlitMaterial) {
        temporaryUnlitMaterial.dispose(false, false);
    }

    temporaryUnlitMaterial = new BABYLON.StandardMaterial(
        "PinwheelUnlitAtlas",
        scene
    );

    temporaryUnlitMaterial.disableLighting = true;
    temporaryUnlitMaterial.backFaceCulling = false;
    temporaryUnlitMaterial.diffuseTexture = atlas;
    temporaryUnlitMaterial.emissiveTexture = atlas;

    displayMesh.material = temporaryUnlitMaterial;

    setMode("display");

    materialStatus.textContent =
        "Original atlas displayed with unlit material";
};

// PINWHEEL_A77R_WORLD_FACE_TEST

const facePanel = document.createElement("section");

facePanel.style.cssText =
    "padding:12px;background:#26384b;color:white;" +
    "display:flex;flex-wrap:wrap;gap:8px;align-items:center";

facePanel.innerHTML = `
    <strong>A7.7R Face Orientation</strong>
    <button type="button" id="faceInspect">Inspect Orientation</button>
    <button type="button" id="faceFront">View Front</button>
    <button type="button" id="faceBack">View Back</button>
    <button type="button" id="faceRestore">Restore Camera</button>
    <button type="button" id="faceExport">Export Face Report</button>
    <span id="faceStatus" role="status" aria-live="polite"></span>
`;

document.body.appendChild(facePanel);

const faceStatus = document.getElementById("faceStatus");

let faceReport = null;
let faceOriginalCamera = null;

function faceGetGeometry() {
    if (!displayMesh || displayMesh.isDisposed()) {
        throw new Error("Poster display mesh unavailable");
    }

    const mesh = displayMesh;

    const positions = mesh.getVerticesData(
        BABYLON.VertexBuffer.PositionKind
    );

    const indices = mesh.getIndices();

    if (!positions || positions.length !== 12 ||
        !indices || indices.length !== 6) {
        throw new Error("Unexpected display geometry");
    }

    mesh.computeWorldMatrix(true);

    const matrix = mesh.getWorldMatrix();

    const points = [];

    for (let i = 0; i < positions.length; i += 3) {
        const local = new BABYLON.Vector3(
            positions[i],
            positions[i + 1],
            positions[i + 2]
        );

        points.push(
            BABYLON.Vector3.TransformCoordinates(local, matrix)
        );
    }

    const a = points[indices[0]];
    const b = points[indices[1]];
    const c = points[indices[2]];

    const edge1 = b.subtract(a);
    const edge2 = c.subtract(a);

    const cross = BABYLON.Vector3.Cross(edge1, edge2);

    if (cross.lengthSquared() < 1e-12) {
        throw new Error("Degenerate world-space triangle");
    }

    const normal = cross.normalize();

    const center = points.reduce(
        (sum, point) => sum.add(point),
        BABYLON.Vector3.Zero()
    ).scale(1 / points.length);

    const cameraDirection = camera.position.subtract(center);

    const distance = cameraDirection.length();

    if (distance < 1e-6) {
        throw new Error("Camera coincides with display center");
    }

    const facingDot = BABYLON.Vector3.Dot(
        normal,
        cameraDirection.normalize()
    );

    const width = points[1].subtract(points[0]).length();
    const height = points[2].subtract(points[0]).length();

    return {
        mesh,
        points,
        center,
        normal,
        facingDot,
        width,
        height,
        distance
    };
}

function faceInspect() {
    const geometry = faceGetGeometry();

    faceReport = {
        gate: "A7.7R",
        asset: "SM_Poster_04",
        coordinateSpace: "WORLD",
        cameraPosition: camera.position.asArray(),
        displayCenter: geometry.center.asArray(),
        worldNormal: geometry.normal.asArray(),
        cameraFacingDot: geometry.facingDot,
        viewedSide:
            geometry.facingDot >= 0 ? "FRONT" : "BACK",
        width: geometry.width,
        height: geometry.height,
        corners: geometry.points.map(p => p.asArray()),
        material: geometry.mesh.material?.name || null,
        doubleSided:
            !geometry.mesh.material?.backFaceCulling,
        originalGLBModified: false
    };

    faceStatus.textContent =
        "Viewing " + faceReport.viewedSide +
        " | dot=" + geometry.facingDot.toFixed(5);

    console.log("A7.7R Orientation", faceReport);

    return geometry;
}

function faceView(side) {
    const geometry = faceInspect();

    if (!faceOriginalCamera) {
        faceOriginalCamera = {
            alpha: camera.alpha,
            beta: camera.beta,
            radius: camera.radius,
            target: camera.target.clone()
        };
    }

    // Use the actual world-space normal, not a guessed axis.
    const direction = geometry.normal.scale(
        side === "FRONT" ? 1 : -1
    );

    const distance = Math.max(
        geometry.width,
        geometry.height
    ) * 1.8;

    const position = geometry.center.add(
        direction.scale(distance)
    );

    camera.setTarget(geometry.center);
    camera.setPosition(position);

    camera.lowerRadiusLimit = 0.001;
    camera.upperRadiusLimit = Math.max(distance * 20, 1);

    faceStatus.textContent =
        "Camera moved to " + side + " side";

    faceInspect();
}

document.getElementById("faceInspect").onclick = () => {
    try {
        faceInspect();
    } catch (error) {
        faceStatus.textContent = error.message;
    }
};

document.getElementById("faceFront").onclick = () => {
    try {
        setMode("display");
        faceView("FRONT");
    } catch (error) {
        faceStatus.textContent = error.message;
    }
};

document.getElementById("faceBack").onclick = () => {
    try {
        setMode("display");
        faceView("BACK");
    } catch (error) {
        faceStatus.textContent = error.message;
    }
};

document.getElementById("faceRestore").onclick = () => {
    if (!faceOriginalCamera) {
        faceStatus.textContent = "No camera snapshot to restore";
        return;
    }

    camera.setTarget(faceOriginalCamera.target);
    camera.alpha = faceOriginalCamera.alpha;
    camera.beta = faceOriginalCamera.beta;
    camera.radius = faceOriginalCamera.radius;

    faceStatus.textContent = "Camera restored";
    faceInspect();
};

document.getElementById("faceExport").onclick = () => {
    try {
        faceInspect();

        const blob = new Blob(
            [JSON.stringify(faceReport, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");

        anchor.href = url;
        anchor.download =
            "Pinwheel-A77R-World-Face-Report.json";

        anchor.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        faceStatus.textContent = "Face report exported";
    } catch (error) {
        faceStatus.textContent = error.message;
    }
};