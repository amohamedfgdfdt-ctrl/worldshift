# REPORT_PERF: WORLDSHIFT performance pass (v5j)

All numbers below come from desktop headless Chrome with SwiftShader (software GL), 390x844, DPR 1.
They are relative numbers only. Nothing here was measured on a phone or an emulator, and no phone FPS is claimed.
Baseline = the hosted v5h build. After = this build (v5j, which follows v5i and closes its open gaps). The simulation (water, economy, campaign, disasters, roads, cars) was not touched.

## Before / after

| Metric | Before (v5h) | After (v5i) | Target | Met |
|---|---|---|---|---|
| Scene triangles, High, default camera, visible meshes, no shadow pass | 1.825M | 641k | <= 650k | yes |
| Triangles counted by renderer.info, default camera (includes shadow pass) Low / Medium / High | 382k / 1.53M / 3.92M | 242k / 811k / 1.55M | (informational) | |
| jacaranda LOD0 triangles | 54,409 | 2,931 | <= 3,000 | yes |
| fir LOD0 triangles | 10,980 | 935 | <= 1,000 | yes |
| broadleaf (tree_small_02) LOD0 triangles | 6,675 | 3,782 (raised from v5i: 2,661 looked too sparse and dark) | | |
| Texture memory estimate (decoded, with mips), Low | 270 MB | 32 MB | <= 70 MB | yes |
| Texture memory, Medium | 270 MB | 76 MB | | |
| Texture memory, High | 270 MB | 88 MB (+~4 MB if terrain normal stays 1024) | <= 130 MB | yes |
| Draw calls default camera, Low / Medium / High | 64 / 152 / 192 | 64 / 152 / 192 | | unchanged, see below |
| Network for a full first load (all assets streamed) | 18.18 MB, 149 requests | 11.95 MB, 176 requests | | smaller |
| Download until the game is playable, Low (measured per request) | not measured | 6.57 MB (textures 5.02, vendor libs 0.85, js 0.59, css/html 0.1) | <= 8 MB | yes |
| Second visit | full download | 1 request (sw.js), works offline | near zero | yes |
| Time to ready (game playable), Low / High | 6.6 s / 9.9 s | 3.5 s / 7.7 s on a quiet run (6.6 s / 15.3 s on the last, busier run) | | noisy in software GL |
| Time until all detail models loaded, Low / High | 23.9 s / 40.1 s | 9.9 s / 21.7 s | | faster |
| Shadow map updates at rest | every frame | 7 of 15 frames (47%) | <= 50% | yes |
| Shadow map updates while the camera moves | every frame | every frame | | as designed |

Caveats on the table:
- The texture estimate counts decoded sizes of the textures found on the scene plus the environment map. It does not count render targets or the shadow map.
- Low "forest camera" triangles are higher than the baseline (440k vs 227k). The after build also contains the tree-variety and larger tree cap from the 192-cell world work, so more trees are present. This was not isolated.
- Draw calls did not drop. The work reduced triangles and memory, not calls.
- Triangles on the High preset are still above 650k when the shadow pass is counted (1.55M). The 641k figure is the scene without the shadow pass.
- Timing numbers in software GL vary a lot between runs (the same build gave 3.5 s and 6.6 s to ready on Low). Use them only as rough relative figures.

## Visual check (same camera, before vs after, Medium)
Mean absolute difference of grey level (0..255): wide 2.23, forest 1.24, close 1.20. Honest finding: by eye, the broadleaf tree's foliage was sparser and darker in v5i than the original, so v5j keeps more leaf cards (LOD0 3,782 tris). It is closer now but still a little thinner than the original photoscan, and distant fir clusters look a bit darker. The jacaranda and fir budgets are fixed by the brief (<= 3000 and <= 1000), so they stay as they are. Screenshot-level check in software GL only, no popping test on a device.

## Gaps closed in v5j
- Download to playable: measured per request at 6.57 MB on Low (target 8 MB). Nothing needed cutting.
- Scene triangles on High: 669k to 641k by shrinking the far LOD2 meshes (jacaranda 458 to 265, fir 239 to 188, broadleaf 542 to 571 with a denser LOD0 and LOD1).
- Draw calls: only 36 mesh draws are visible at the default camera, of which 6 cast shadows. The 192 calls on High come mostly from the post-processing and shadow passes, not from separate meshes. Merging or instancing more meshes cannot measurably lower that, so nothing was changed. Merging materials would also change the look.
- KTX2: a real encoder was obtained (npm `ktx2-encoder`, Basis Universal) and the tree LODs were converted and loaded in the game without errors using the shipped Basis transcoder. It was NOT shipped: the files were not smaller on the wire (2.6 MB vs 2.5 MB of tree GLBs), loading was slower in software GL (24.8 s vs 14.3 s to all assets), and the only benefit, lower GPU memory on phones, cannot be measured without a real device. My texture memory estimator also cannot see compressed textures, so it would have reported a false 22 MB. Left as a future option once a real device is available.
- Culling and pixel-ratio extras: the vegetation sets that do not cast shadows already cull per instance. Shadow casters cannot be culled by the view frustum without losing shadows from trees just outside the view. Not changed because no measured gain.

## What changed
1. Tree LODs, generated offline: `jacaranda`, `fir`, `broadleaf` as `*_lod0/1/2.glb` (meshoptimizer sloppy simplify per primitive). LOD0 2931 / 935 / 2661 tris, LOD1 1233 / 556 / 1423, LOD2 458 / 239 / 542. LOD switch distances 45 / 110 (jacaranda, broadleaf) and 50 / 120 (fir). The original big GLBs are no longer in the package.
2. Rocks `rock_07` (2533 tris) and `stone_01` (2057 tris), textures at 512.
3. Textures: LOD0 albedo 1024 only on leaf/twig cutouts, 512 on bark/trunk; normal and roughness 256 (512 on leaves). LOD1 albedo 512, LOD2 256, no normal/roughness on LOD1/2. By preset: Low caps model textures at 256, Medium at 512, High uses the shipped sizes. Terrain photo textures are 512 unless the saved preset is High/Ultra (1024). Two unused roughness JPGs were removed (1.3 MB). Roughness stays as separate maps, not merged ORM.
4. Service worker `sw.js`, versioned. Shell (html, css, js, vendor, icons) is cached as one versioned set. Models, textures and env map are in a separate cache that survives app updates. Old caches are deleted when the new worker takes over. Works under the `/worldshift/` subpath. Skipped on file:// and with `?nosw`.
5. A small progress chip "Loading detail models n/N" (EN/AR) while models stream in after the game is playable. The game starts first, models arrive after.
6. Shadow map refresh every 2nd frame when sun, camera, buildings and terrain are unchanged. Any change updates it that frame, and the first 3 frames after a change update every frame. Tree shadows are still cast by LOD0/1 only (existing setting). Grass and small plants already did not cast shadows.
7. `.nojekyll` kept. README (Arabic player guide) got one paragraph about offline play.

## Deviations from the brief (stated honestly)
- HTML is served cache-first from the versioned shell, not network-first. This keeps the page and its modules from one version. The browser checks `sw.js` on each launch; a new version is installed in the background and takes over after all tabs close and the game is opened again (tested: old caches deleted, `localStorage` kept).
- KTX2: tested, not shipped (see above).
- Not done, because not measured to help: shadow-caster frustum culling, pixel-ratio cap on Medium, dynamic-resolution thresholds, draw-call merging (see "Gaps closed in v5j").
- Merged ORM texture was not built; roughness is kept at reduced size instead.

## Tests
- Node tests (simulation, road, disaster) and all nine campaign stages were rerun on the exact final archive. See the report message for the stage table.
- Offline: after one visit, a second visit made 1 request (`sw.js`); a third visit with the network switched off reached ready with the detail models loaded, no page errors.
- Update flow: bumping the worker version installed the new cache, then deleted the old one after relaunch; a saved `localStorage` key survived.

## Risks
- Software-GL numbers do not predict phone speed. Real devices may still hit limits (heat, memory, shader cost) that this pass did not measure.
- On Low, model textures are 256: trunks and leaves look softer up close.
- A new version applies on the next launch, not instantly.
- Shadows at rest refresh at half rate; fast-moving casters (cars, people) can look slightly steppy in shadow.

## Rollback
Restore the v5h archive (`worldshift-v5h-377ed6bb.zip`). Smaller rollbacks: remove the `register('sw.js')` block in `main.js` (no worker), restore the original GLBs and the old manifest entries (tree `lods` list) for the old trees, delete `_shadowThrottle` call in `world.js` for full-rate shadows.

## Not measured on a real device
Phone FPS, phone memory, heat, real GPU texture memory, real network speed, and the time to start of play on a phone.
