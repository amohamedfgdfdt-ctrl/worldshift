# WORLDSHIFT Phase 5 report (build v5f, based on v4f)

Honest scope note: this is still a partial Phase 5 (see Not done). Only the items under "Added" were implemented in this build. Everything else in the brief is NOT done yet and is listed under "Not done". All testing was desktop headless Chrome (SwiftShader software GL) with a mobile-sized viewport. Nothing was run on an emulator or a physical phone.

## Inventory of what v4/v4f already had (not rebuilt)
Heightfield terrain with textures, grid water simulation with rapid foam and shoreline foam, reflections option, height fog with sunset mist, day/night cycle, wind-animated trees and grass (instanced, LOD), pines/oaks/birches/bushes/reeds/ferns/flowers, graphics presets Low/Medium/High/Ultra/Custom with Auto mode and dynamic resolution.

## Added in this build
- Riverbank and lakeshore boulders: up to 280 varied rocks (22% large, 1.8x to 3.6x) placed along water edges and in shallows from the initial water data (js/vegetation.js). Visual only. Placed before the generic rocks so Low preset (which draws only a fraction of rocks) still shows them.
- New rock model with tone variation (dark base, lit top, side stones, moss skirt) (js/buildings.js buildRock). Same instancing, rock instance capacity 400 -> 640.
- Fallen logs on forest floors: 90 instanced logs with a broken branch stub (js/buildings.js buildLog, js/vegetation.js). Visual only. Not clearly visible in my one close-up screenshot (hidden behind trees), so treat as unverified visually.
- Foam around boulders standing in water (js/water-system.js setRockFoam, js/world.js): visual only, subtle.
- Cascade foam in the water shader: steep water surfaces turn to streaming white water (visual only). Honest limit: generated rivers are gentle (max surface gradient about 0.16 away from the source tarn), so this barely shows on the default map. Real waterfalls need terrain drops, which would change the water simulation and campaign balance. I did NOT do that. It needs the user's OK.
- Denser conifer stands and a few taller old pines (js/vegetation.js pine preference and scale). Visual only: tree species are not read by the economy or campaign. Screenshot: headless desktop, Low preset, 16:20 (phase5-forest-lake.png). Fallen logs are visible there as brown sticks.
- Carried from v4e/v4f: uniform rain over the map with the same total volume, visible water-source marker (js/source-markers.js), flood disaster (sandbox only), quad-based visible rain (js/rain.js), larger people/animals/cars at far zoom, text overflow fix (ui-v4.css).


## Added after v5d (this build)
SIMULATION / BALANCE AFFECTING (user approved):
- Bigger world: grid 128 -> 192 cells, 384 m -> 576 m edge, for the Campaign and the Sandbox (js/config.js WORLD_N_NEW). Terrain, rivers, lake, mountain ring and vegetation are regenerated for the larger area, so every stage map looks different from v5d and has about 2.25x the land. Water simulation cost per step rose from about 0.3 ms to about 0.65 ms (node, desktop). Phone cost not measured.
- Old saves keep working: a save without the size field is treated as 128 cells. Opening it reloads the page once at 128 and restores it exactly; the stored save is never overwritten while the page switches size. New saves store the size. Tested in desktop headless Chrome by converting a 128 save and opening it at a 192 default (js/save-system.js). A Campaign run in progress made before this build also stays at 128.
- Waterfalls: two 3 m river-bed steps in the northern mountains (js/terrain.js). A first version in the middle of the river broke stages 4, 5 and 6 (they failed in the bot), so they were moved to the mountains where nothing is built. The visible foam at the falls is a visual-only addition (js/world.js).
VISUAL ONLY:
- Moon: larger disc with soft maria and a halo (js/sky.js). NOT verified visually: the orbit camera rarely looks at the sky, and my one low-angle check did not frame the moon.

## Stage results on the 192-cell build (desktop headless Chrome, bot player)
The bot (tests/autoplay.js) was changed for the bigger map (it was hard coded to 128): offset search window, dry road corridor, no early bridges, nearest-farm ordering and extra tanks for the two hardest stages. A bot result is a lower bound of what a good player can do, not proof a human reaches the same time.

| Stage | Old 128 build | New 192 build | Stars (192) |
|---|---|---|---|
| s2 | 7 h | 7 h | 3 |
| s3 | 9 h | 9 h | 3 |
| s4 | 20.8 h | 56 h | 3 |
| s5 | 76.4 h | 68.5 h | 3 |
| s6 | 76.9 h | 103.4 h | 2 (bot misses the energy-balance bonus, win itself passes) |
| s7 | 48.2 h | 48.9 h | 3 |
| s8 | 77.2 h | 68.9 h | 3 |
| s9 | 95 h | 213 h | 3 (3-star limit is 216 h, so very close) |
3-star time limits changed for the bigger map (user approved): s6 par [2 stars, 3 stars] 6 / 4.5 days -> 8 / 6 days; s9 12 / 9 days -> 16 / 12 days. All other stages keep their limits (s2, s3, s4, s5, s7, s8 are well inside them). s6 still gets 2 stars from the bot because it misses the energy-balance bonus objective (not a time issue); a person could still reach 3. Stage results above were re-measured for s6 and s9 after the limit change (s9 213 h, 3 stars; s6 103.4 h, 2 stars).
s1 was not rerun in this round. Desktop headless Chrome with the bot, not a human, not a phone.


## Judged already good in v4 and left as is
Mountain ring with ridged peaks, snow palette and far haze (js/boundary.js), altitude fog and sunset mist (js/atmosphere.js), wind on trees and grass, terrain-based tree/bush/rock distribution, graphics presets with Auto mode. A desktop headless screenshot at dusk (/tmp/shots/water/h1.png, Low preset) shows snow-capped ridges and hazy valleys.

## Not done (still open from the Phase 5 brief)
River shape/width/depth redesign, real waterfalls (see above), mountain silhouette/terrain texture rework, snow caps and distant horizon, new tree models (species are still oak/pine/birch with tint variation), ground details (fallen branches), moon, shadow and night-lighting changes, and real performance measurement on phones, new particles. The reference picture is a rendered image; a mobile browser build will not match it literally.

## Testing
- Node tests (sim, road, disaster): see results in the delivery message.
- Campaign stages: rerun results are reported separately per stage on the exact archive.
- Desktop headless screenshots only. Real-device: none. Emulator: none.
- Performance on phones: unmeasured. Added cost is small: no new draw calls (rocks are the existing instanced set).

## Balance / simulation
Changed in this build (user approved): world size 192 cells, two mountain waterfalls. See 'Added after v5d' and the stage table. Everything else in Phase 5 is visual only.

## Files changed since v4f
js/vegetation.js, js/buildings.js, js/config.js, js/terrain.js, js/save-system.js, js/world.js, js/sky.js, tests/autoplay.js, REPORT_PHASE5.md (v4f also changed: js/rain.js, js/world.js, js/life.js, js/traffic.js).

## Updating GitHub Pages
From the repo folder: download the ZIP, unzip, copy the folder contents over the repo files, then git add -A, commit, push. Wait a minute or two and hard refresh.

---
## Final additions (v5h)

- Tree variety: three species (oak, pine, birch) now come in slender, normal and spreading forms (instance stretch, still instanced, no new draw calls). Forest cap scales with world size (880 at 128, 1320 at 192) so density holds on the larger map. Instance capacity raised to 1400/1400/900. Visual only.
- Moon: larger disc with maria and a cool halo (sky shader). Checked visually at 19:37 with the camera forced to look up: the halo is visible, the disc sits behind the HUD bar. The normal orbit camera (pitch >= 0.14) can rarely see the moon; that is how the camera works, not a regression.
- EN/AR on the 192 map: Arabic RTL screenshot checked (HUD, menus, banner), no console errors. English checked too. Desktop headless only.
- Frame-time 128 vs 192 (desktop headless SwiftShader CPU rendering, Low, same scene, 50 frames): 128 avg 222.7 ms, 214k tris, 20 calls; 192 avg 244.4 ms, 297k tris, 20 calls (about 10% slower). Software rendering, absolute numbers mean nothing. Phone FPS UNVERIFIED.
- Legacy-save smoke test: a save without n opens at 128 and stays n=128, not overwritten. Passed.
- Par limits raised: s6 [6,4.5] -> [8,6], s9 [12,9] -> [16,12]. s6 energy-balance target unchanged (8 h). Stage 8 funds 8000 -> 10000 (user approved). Rocks reduced (visual only). Waterfalls and 192 world are user approved, sim-affecting.
- Stage table on the exact final archive is in the delivered REPORT_PHASE5.md next to the zip (the table was produced by running the bot on this archive; the table itself is not inside the zip).
- Not tested: emulator, physical phone, phone FPS. High preset renders black in headless SwiftShader at both sizes (renderer limit). The bot is a lower bound, not a human player.
- Nothing uploaded.

---
## Growing build window (campaign)

Each campaign stage lets the player build only inside a square window centred on the map; the whole 192 world stays visible and the water/flood simulation still covers all of it. Sandbox is unchanged (whole world). Edge is marked by an amber band on the ground and a faint wall.
Window sizes (cells, 3 m each): s1 56, s2 80, s3 88, s4 104, s5 120, s6 136, s7 152, s8 168, s9 192 (whole world).
Rules: buildings, roads and user water sources outside the window are refused with "Outside the buildable area" (EN/AR text already existed). Saves store the window; campaign saves without it (older versions) open with the whole world. Nothing in the simulation changed.
s2 failed at 72 cells (water storage 859/1500 after 134 h), so it is 80. Other stages passed at the first sizes tried. Star limits unchanged.
Stage results with windows (bot, desktop headless, dev tree before the final archive): s1 1.1 h, s2 7, s3 9, s4 32 (was 56), s5 68.5, s6 126.7, s7 48.9, s8 68.9, all 3 stars; s9 unaffected (full world), rerun on the final archive.
