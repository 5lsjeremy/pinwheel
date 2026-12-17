# Pinwheel Babylon Visual Sandbox

Independent rendering experiment. Does not modify or connect to the existing Pinwheel simulation.

## Windows PowerShell 5.1

Extract the ZIP into a new directory, then run from that directory:

```powershell
Clear-Host
npm.cmd install
npm.cmd run dev
```

Open the local address Vite prints (typically http://127.0.0.1:5173/).

## Controls

- Select a facility in the left catalog, click the floor to place.
- Click an existing facility to select; rotate or remove using the buttons.
- Drag an already-selected facility to a new position (experimental).
- Drag on empty scene to orbit, wheel to zoom, right-drag to pan.
- Top-down / Isometric toggle and Reset layout.

## Current limitations

- Procedural placeholder meshes only, not imported Unity or generated art assets.
- Simple axis-aligned placement validation; rotation does not yet rotate collision footprint.
- No save, staffing, economy, pathfinding, asset conversion, or simulation integration.
- No purchased asset files are included.

## Next gate

Import one legitimately licensed, converted GLB mesh and verify dimensions, material mapping, and selection pivot before expanding the kit.
