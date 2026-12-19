# Pinwheel P2 Production Handoff
**Five Light Studios | Planning checkpoint: December 17, 2026 | Target session: December 18, 2026**

**Status:** Approved direction and proposed implementation gates. No new implementation, asset purchase, conversion, browser test, or certification is claimed by this document.

## 1. Product experience: locked direction
Pinwheel is a walkable bowling and entertainment-center simulation. The player runs the venue from a tablet and can close the tablet to walk through the same persistent world. The tablet is the primary interface for operations, shopping, orders, deliveries, floor editing, attraction selection, alerts, NPC waypoints, scheduling, dialogue/challenges, and minigame access. A floor-plan selection can transition to an attraction camera; a walkthrough camera lets the player explore the entire venue. Edits made from the tablet must be visible in both scene views and walkthrough mode. The same authoritative venue state backs all representations.

### Core interaction
- **Tablet floor plan:** Select, inspect, paint, move/place, hide/show, buy, receive, install, schedule, and respond to alerts.
- **Attraction camera:** Focus on selected bowling lane, pool table, arcade game, lounge, or receiving area. Display contextual controls.
- **Walkthrough:** Walkable venue with collisions and accessible paths, dialogue, challenges, and minigames. Switching views changes cameras and controls, not underlying state.
- **Alerts:** Informational, warning, and critical; selecting an alert navigates to the affected object or area. Avoid unnecessary blocking dialogs.
- **Orders:** Plan → purchase → delivery queue → receiving → placement → installation → operation. Purchases do not magically materialize as installed objects.
- **NPCs:** Waypoints and activity assignments are intentions subject to availability, access, acceptance, and scheduling, not instant teleport commands.

### Acceptance invariants
1. If an object is placed in the tablet, it exists at the same location in the walkable venue.
2. Scene views reflect the current venue state after an edit; do not duplicate simulation state for each camera.
3. Pinwheel owns business rules, gameplay, activities, and scene state; Babylon owns presentation and camera rendering.
4. The tablet is an interface, not a simulation authority.
5. Preserve working prototype behaviors and reference code; start the rebuild on a separate branch/workspace without destructive overwrite.

## 2. Architecture and Feature-to-Mesh
- **`main.ts`** is a very thin composition root: initialize, wire, start. No gameplay decisions or authoritative data.
- **Pinwheel conductor** routes Mesh-facing messages and application events to focused controllers, coordinates lifecycle and view transitions, but does not own feature calculations or become a giant controller.
- **Focused controllers** include tablet, venue/editor, camera, asset, NPC presentation, activities, notifications, and delivery presentation. Controllers communicate through explicit requests/results/callbacks, not each other's internal state.
- **Mesh is selective:** Ordinary UI and camera mechanics remain in client controllers. Consumer-owned semantic services handle domain calculations; resolvers order dependencies; providers formulate consumer questions/context. Mesh is the consumer-facing semantic interaction surface.
- **Wilds.Entities** carries exact mapped subjects, runtime state, decisions, and attribution without owning Pinwheel semantics. **QSL** is used only through its certified public processing surface. No changes to QSL internals or Wilds Core are authorized.
- **Feature-to-Mesh handoff:** define consumer question → identify canonical subjects and runtime vocabulary → services/dependencies → resolver/provider → installer and gateway → exercise in real Pinwheel → verify exact subject and attributable result → certify. Do not route every ordinary feature through the Mesh.
- Studio-owned installers and operations live outside the product repository where practical. Every installation step must be resumable/idempotent, tolerate existing partial state, and preserve unrelated edits. Avoid fragile PowerShell 5.1 source anchors, nested here-strings, and detached `else` blocks.

## 3. Asset acquisition manifest
**Not purchased or imported as part of this handoff. Prices are observed listing prices before tax, not guarantees.**

### Primary bowling foundation
- **DEXSOFT Bowling Alley (URP)** — listed **$29.99**, **1.8 GB**, **631 files**, **98 meshes**, **140 prefabs**, **254 textures**; Unity Standard Asset Store EULA / Single Entity listing.
- Listing: https://assetstore.unity.com/packages/3d/environments/urban/bowling-alley-urp-332710
- User inspected package tree and identified independent FBX files including `SM_BowlingLane.fbx`, `SM_BowlingPins.fbx`, `SM_Ball.fbx`, `SM_BowlMachine.fbx`, `SM_PinMachine1.fbx`, plus furniture, architectural components, and props. Separate `Materials`, `Meshes`, and `Textures` directories exist. Unity `.mat` materials are not directly reusable as Babylon shaders.

### Primary recreation and arcade expansion
- **Barrel Bark Interactive Game and Entertainment Area** — listed **$39.99**, **4.2 GB**, **913 files**, **180 unique meshes**, **115 materials**, **253 textures**; Standard Unity Asset Store EULA / Single Entity listing.
- Listing: https://assetstore.unity.com/packages/3d/environments/game-and-entertainment-area-330127
- Advertised: pool/billiards, darts, foosball, arcade, racing, pinball, air hockey, vending/snack bar, modular architecture, PBR maps. User inspected top-level package variants `Built-in`, `HDRP`, `URP`, with a Built-in `.unitypackage`; exact source mesh inventory still needs verification.
- **Combined listed cost:** **$69.98 before tax**.

### Deferred comparison
- **Switchboard Studios Arcade Game Saloon** — listed **$49.99**, **3.6 GB**, **757 files**, **86 meshes**, **117 materials**, **280 textures**; offers arcade, basketball, racing, skee-ball, air hockey, and neon. May be useful for a later expansion, but overlaps the broader recreation package.
- Listing: https://assetstore.unity.com/packages/3d/environments/arcade-game-saloon-347434

### Asset license and browser caveat
Standard Unity Asset Store terms generally permit commercial integration and modification of eligible non-SDK assets, but prohibit redistributing source assets as an independent asset library. Confirm license details and whether any restricted/non-standard components apply at acquisition. A browser-loaded GLB may be directly downloadable by a technically capable user; assess distribution/asset-extraction implications before release, especially if Pinwheel becomes an editor that exports third-party assets.

### Conversion and rendering boundary
1. Acquire authorized source packages and inventory their exact contents, hashes, and licenses.
2. Extract FBX geometry, UVs, and texture resources. Use Blender for geometry/UV validation, scale/orientation, optimization, and GLB export.
3. Pinwheel/Babylon applies its own coherent PBR materials, shaders, lighting, reflections, shadows, and camera presets using permitted texture inputs. Do not attempt to execute Unity URP shaders or Unity scenes in Babylon.
4. Asset gateway serves versioned, optimized GLBs; scene controllers instantiate and position them.
5. Test in the real browser for materials, scale, collisions, navigation, draw calls, load times, and memory. Source file listings do not constitute a passed conversion or performance test.

## 4. Proposed implementation gateways
**Batch code changes where safe; build once at the next real visual gate unless a compilation failure requires earlier diagnosis.**

| Gate | Deliverable | Evidence / exit |
| --- | --- | --- |
| P2-G0 | Read current Pinwheel workspace, existing ops wrapper, branch status, working controls, and asset gateway. Snapshot and preserve prototype. | Read-only inventory, clean safety boundary, source map. |
| P2-G1 | Thin `main.ts`, conductor, focused controller contracts, clean rebuild branch. | Boundary audit, smoke test, no giant conductor or feature logic in `main.ts`. |
| P2-G2 | Asset intake worker and first real FBX→GLB batch; initial bowling + arcade/pool environment. | Conversion manifest, material review, browser asset loading. |
| P2-G3 | Tablet floor plan, object selection, area camera presets, contextual controls. | Live selection→camera transition, consistent world references. |
| P2-G4 | Walkthrough camera and movement, collision/path sanity, return to tablet. | Real-browser walkthrough and same-object persistence. |
| P2-G5 | Reconnect selected floor paint, placement, hide/show, notifications; one vertical feature-to-Mesh example only if semantic reasoning is genuinely required. | Real-game edit→scene→walkthrough consistency; relevant gateway tests. |

**Target demonstration by December 18 evening, conditional on assets and actual repository state:** open Pinwheel in browser; view real venue assets; select an attraction from tablet; focus its camera; close tablet; walk to the same attraction; reopen tablet without losing state. This is a goal, not a guaranteed schedule.

## 5. Execution and certification workflow
1. Copilot supplies **complete, coherent gateways**, including full files, installer, dependency assumptions, tests, evidence criteria, and recovery procedure.
2. Jeremy installs and registers workers through the existing Five Light Studios operations wrapper; do not invent wrapper syntax without inspecting the registered contract.
3. Studio Ops runs read-only audits, targeted build/test gates, dependency and boundary checks, and writes detailed evidence outside the repository. Console reports concise PASS/PARTIAL/FAIL with accurate counts and paths.
4. Jeremy visually tests the real browser and judges appearance, navigation, playability, and whether the feature is fun. Technical PASS is not visual certification.
5. On successful technical and visual gates, record certification, update durable project knowledge, and checkpoint on the appropriate branch. Never promote an unverified build to stable.

**Separate statuses:** installer PASS ≠ build PASS ≠ runtime PASS ≠ visual PASS ≠ certified.

## 6. Tomorrow's coordination and open decisions
- Studio-wide asset discovery should support **Pinwheel**, **Wanderdisc**, and later **Cryo Nation** (demo expected December 18), with discover/reuse/approve purchase/Blender fallback and durable license/source records.
- Verify the actual Pinwheel repository, ops wrapper, current local modifications, asset gateway, and any installed Blender path before generating an installer. Do not assume the environment matches earlier chat snapshots.
- Confirm acquisitions and package files before converting. No purchase is authorized or executed by this document.
- Decide whether tablet layout is a stylized 2.5D projection of the actual venue or a direct orthographic camera over the same Babylon scene; preserve authoritative object identity either way.
- Establish realistic browser performance budgets only after the first real converted asset scene is measured.
- NPC scheduling, ordering/delivery depth, and full minigame integration remain later gates after the tablet↔walkthrough vertical slice.

**Operational principle:** One world, one venue state, multiple views. The tablet commands; the runtime decides; the conductor routes; Babylon renders.
