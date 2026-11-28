# WORLDSHIFT v4 UI/UX and motion overhaul (CANDIDATE, not shipped)

Scope: UI, UX and animation only. No simulation, mechanics or balance change.
The only balance change in this line is the earlier user-approved stage 8 start funds 8000 to 10000 (already in v3x).

## Testing honesty
- Desktop = headless Chrome, software rendering (about 2 fps, so FPS is meaningless).
- Emulation = the same Chrome with a phone viewport and touch. NOT a real phone.
- Real device: NOT tested by me. Real-phone smoothness is unmeasured.

## UI changes
1. Identity: logo C "Tectonic" (lime hexagon plates) as header mark, favicon, app icon (SVG, 180/192/512 PNG), manifest.
2. Buttons: one state system (default, hover, pressed, active, disabled, selected); primary, secondary, nav, destructive styles.
3. Icons: 2px round-stroke Lucide-style set (house, drop, bolt, globe, heart, users, map, car, plus, chevron).
4. Bottom nav: spotlight style (top bar, beam, raised icon, one-time scan line), safe-area padding.
5. HUD: collapsible resource strip with arrow (state saved, default collapsed at 560 px and below). Height 127 px vs 236 px. Value-change pulse on resources.
6. Top bar fits 320, 360, 390, 412 and 768 px in EN and AR with no clipped control (measured by element bounds).
7. Panel stacking reduced when a tools panel is open (phones).
8. Shape: Pill (user's pick): round buttons, chips, toggles, slider handles, icon tiles, rounded cards and panels.
9. Panels, cards, modals, map open/close animate with the motion tokens. Placement pulse on the action bar.
10. Reduced-motion and low-graphics settings still the animation off.

## Animations
Press scale (120 ms), button/tab color (160-240 ms), nav lamp/beam, tab highlight, toggle slide, slider handle, play/pause and 1x/2x/4x segment, panel slide/fade (220-350 ms), card enter, modal scale/fade (250-400 ms), HUD collapse/expand, resource value pulse, map open/close (190 ms out), placement pulse. Transforms and opacity only, no blur, no libraries.

## Controls tested (emulation, EN and AR)
Rail/nav tabs, water panel (add water, source, drain), flow toggle, flow and strength sliders, resource arrow, speed 1x/2x/4x, play/pause, map, settings, language, campaign button. Top bar clipping measured at 320/360/390/412/768.

## Functional tests (v4 code, desktop headless)
sim-test, road-test, disaster-test pass; sandbox-events ALL OK; harvest-ar: no new untranslated strings.

## Performance (desktop software rendering, 8 s identical interaction)
| Version | Layout | Style recalc |
|---|---|---|
| v3x before | 22-38 ms | 27-30 ms |
| v4 | 27-45 ms | 39-47 ms |
Small increase in style work. No FPS number is claimed. Needs a real-device check.

## Known issues
- No real-phone verification. Real smoothness unknown.
- The videos are frame sequences from software rendering at about 3 fps playback, they show state order, not real speed.
- 6x6 farm question still unanswered (farm stays 4x4).
- Top bar keeps a scroll fallback below 320 px.

## Smoothness pass (v4c)
Changes (UI only, no mechanics):
- HUD resource row was rebuilt with innerHTML on every economy tick, funds event and 1 s poll (about 35 new DOM nodes per refresh). It now builds once and updates text, classes and bar transform in place. Bars animate with `transform: scaleX` (compositor) instead of `width`, RTL-aware.
- HUD refresh is coalesced to at most one per 250 ms (trailing call keeps it current).
- Mission tracker bar also uses transform.
- Removed the last backdrop blur layers over the canvas (hint, tutorial card). Tutorial spotlight no longer animates a 9999px box-shadow.
- Fixed expanded HUD bars overflowing their cells (was 180 px in 95 px cells).
- Audit result: running UI animations are transform/opacity only; no will-change layers; one backdrop blur existed under theme B (removed).
- Optional FPS / frame-time overlay, OFF by default: Graphics settings, "Show FPS / frame-time overlay" (or `?fps=1`). Shows fps, frame ms, worst frame ms, 3D submit ms, resolution %, long tasks and blocked time in the last 10 s. Saved in localStorage.
- Adaptive quality already exists in the game and is unchanged: dynamic resolution (on by default, 60 to 100 percent steps) and Auto Graphics Mode. Defaults and look are unchanged.

Measured, same harness, 390x844 emulation, desktop software rendering, campaign s2 at 4x with 4 panel switches (v4b before, v4c after):
- 3D stubbed (UI and JS only): long tasks 0 and 0. Layout 57 vs 53 ms, style recalc 110 vs 107 ms. HUD DOM nodes created: 427 vs 0.
- Full scene: 7 vs 6 long tasks, blocked 7.9 s vs 9.9 s. This is dominated by CPU WebGL (SwiftShader), so it is not a phone number.
Not measurable here: real fps, real GPU cost, thermal throttling, touch latency on a phone.

## Distribution (APK / Google Play), feasibility only, nothing built
In place: web manifest, 192/512/180 PNG icons and SVG icon, favicon.
For an APK wrapper (TWA via Bubblewrap, or Capacitor): HTTPS hosting of the game (for example GitHub Pages), Android package name, a signing key (kept private by the owner), Digital Asset Links file at /.well-known/assetlinks.json for a TWA, a maskable icon, and a service worker for offline.
Environment check: Java 11 is present, Node 22 and npm are present, internet reaches Google and npm. No Android SDK, Gradle or Bubblewrap installed yet. A build would need those downloads (Android command-line tools, SDK 34+ and a newer JDK, probably 17). Not tried, so "can build here" is unverified.
Google Play: personal accounts created after Nov 13, 2023 must run a closed test with at least 12 testers opted in continuously for 14 days before applying for production access. Source: https://support.google.com/googleplay/android-developer/answer/14151465?hl=en
A sideload APK does not need Play.
