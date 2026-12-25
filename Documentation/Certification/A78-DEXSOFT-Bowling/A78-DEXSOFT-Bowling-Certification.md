# A7.8 DEXSOFT Bowling Alley - Certification

- Date: 2026-12-25 01:11
- Pack: DEXSOFT "Bowling Alley (URP)" (Unity Asset Store), source `Games\URP Import\Assets\BowlingAlley`
- Result: **130 / 130 PASS** visual review, no notes
- Deployed: `public/assets/dexsoft-bowling/` (130 GLB, 78.2 MB, Git LFS)
- Skipped (outdoor/template, 10): SM_Birch, SM_Bush, SM_fir, SM_Tree1, SM_RoadLongIslandFlat, SM_CityProps_LargeGarbageBins_G, SM_CityProps_ParkingDevices_B, SM_CityProps_StreetLights_C, SM_ParkFence_Gates_B, SM_Template_Map_Floor

## Pipeline (a78_worker.py)
- Prefab -> FBX -> material chain resolved from Unity GUIDs (dexsoft-material-map-20261225-003811.json)
- LOD0 only; collision hulls excluded; prefab point lights dropped (renderer owns lighting)
- Unity metallic map read as R=metallic, A=smoothness (verified by channel stats), repacked to glTF G=roughness, B=metallic
- Textures capped 2048 px (1024 px for objects under 0.6 m); WebP quality 85 (~12x smaller than PNG)
- Emission only where _EMISSION is on and colour is non-black; HDR strength kept
- Scale: real meters, no per-pack factor (ball 0.2 m, lane 2.0 x 23.4 m, pin 0.38 m)

## Viewer change
- Foundry viewer gained a third pack option "DEXSOFT Bowling" (catalog `dexsoft-bowling-catalog.json`). Additive only.

## Evidence
- A78-DEXSOFT-Bowling-Visual-Review.csv, A78-deployment-receipt.csv (SHA256), A78-conversion-results.csv, a78_worker.py, material map

Runtime and in-scene scale verification remain for P2-G2 scene sandbox.