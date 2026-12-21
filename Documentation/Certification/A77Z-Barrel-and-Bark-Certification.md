# Pinwheel A7.7Z - Barrel & Bark certified visual library

## Gate and evidence
- Branch: `feature/pinwheel-foundry-assets`.
- Barrel & Bark: 180 source FBX models; 180 corrected GLB exports; zero export failures.
- Blender 5.3: `D:\Program Files\Blender Foundation\Blender 5.3\blender.exe`.
- A7.7Y: 176 `ConvexHull(s)` meshes excluded across 176 models; four models contained no matching named hull.
- A7.7Z: 180 corrected GLBs deployed, backed up and SHA256-verified.
- Final visual review: 180 distinct models, 180 PASS, 0 FAIL/SUSPICIOUS; 20 priority flags; 180 timestamps. See sibling CSV.
- Reviewer accepted oblique-angle interference on SM_Poster_04 for intended presentation; acceptance is not proof of flawless rendering at every angle.
- Foundry: 90 previously validated models, protected and not modified by A7.7Y/Z operations.

## Root cause and repair
- A7.7W controlled test: `SM_Poster_04_ConvexHulls` ON obscured poster artwork; OFF restored it.
- Original A7.5 worker exported all FBX meshes as renderable GLB geometry.
- A7.7X single-model test excluded the collision hull and passed visual inspection.
- A7.7Y batch worker selected visual meshes and excluded names matching `convexhulls?`; keep this as a consumer-specific export policy, not a Babylon rendering workaround.
- Original purchased FBXs were not modified. Pre-replacement GLBs are retained outside repository in audit backup.

## Recovery and provenance
- A7.7Y manifest: `C:\Users\jmatt\source\products\audits\pinwheel\a77y-batch-stage\results.csv`.
- A7.7Z original GLB backup: `C:\Users\jmatt\source\products\audits\pinwheel\a77z-barrel-backup-20261221-132329\original-glb`.
- A7.7Z deployment receipt: `C:\Users\jmatt\source\products\audits\pinwheel\a77z-barrel-backup-20261221-132329\deployment.csv`.
- Visual review evidence: `A77Z-Barrel-and-Bark-Visual-Review.csv`.

## Future opportunities and boundaries
- Custom poster/signage artwork on existing UV-mapped surfaces was demonstrated experimentally; a player-facing editor is not implemented.
- Pinwheel's simulation remains .NET-authoritative; Babylon is presentation only.
- Keep Foundry and original purchased sources protected. Do not silently reconvert or change asset packs.