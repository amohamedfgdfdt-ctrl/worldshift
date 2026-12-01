# WORLDSHIFT v5k: main menu, icons (report)

Built on v5j. Menu, icons and assets only. No simulation or balance change.

## What was added
- `js/main-menu.js`, `main-menu.css`: start screen shown on a normal launch. Static painted background (`assets/menu/bg.webp`, 166 KB) with a slow CSS pan/zoom, logo image (`assets/menu/logo.webp`, 80 KB), real HTML buttons.
- Buttons, all wired to existing systems (GameMode, SaveSystem, GraphicsUI, i18n):
  - Continue: only when a valid save exists. Resumes the last used slot (campaign or sandbox).
  - New game: the existing Campaign / Sandbox screen. Note: Sandbox continues an existing sandbox save (unchanged behaviour); there is no "reset sandbox" action in the game.
  - Load game: the two real slots only (Campaign, Sandbox) with saved date and stars. No new multi-slot saves.
  - Settings: language switch + the real Graphics page.
  - Credits: editable data file `js/credits-data.js`. Lists only real sources (three.js, Poly Haven, ambientCG, 3dassets.dev). The panel shows "Made by Mohamed Idris" (EN) / "من صنع Mohamed Idris" (AR) as the user asked; change `author` in that file.
- Version string, language toggle (no reload), saved-progress indicator. No sound toggle: the game has no audio.
- In-game "Main menu" button (top bar). Opens the menu with Resume; the sim is paused while it is open.
- Fonts: Montserrat (Latin) and Cairo (Arabic), subset woff2, SIL OFL licences in `assets/fonts/`.
- Icons: new gold circle-and-mountain mark (web 192/512, maskable 192/512, apple-touch 180, favicon svg/png). Android adaptive, round and legacy icons are applied at APK build time.
- Skipped when the URL has `?sandbox=1` or `?nomenu=1` (used by the test scripts); the old direct boot is unchanged there.

## Performance
- While the menu is open the 3D scene is not rendered (the image covers it) and nothing is written to the save.
- Reduced motion: no animations, no pan. Menu animations: entrance about 1 s, staggered buttons, hover/press 140 ms, panel 320 ms.

## Modified / added files
Added: `js/main-menu.js`, `js/credits-data.js`, `main-menu.css`, `assets/menu/bg.webp`, `assets/menu/logo.webp`, `assets/fonts/*` (2 woff2, 2 OFL), `icons/maskable-192.png`, `icons/maskable-512.png`, `icons/favicon-32.png`, `icons/favicon-48.png`, `icons/favicon.svg`, `REPORT_MAIN_MENU.md`, `_internal/menu-screenshots/` (JPEG).
Changed: `index.html` (css link, menu button, favicon), `js/main.js` (menu launch, menu button, frame skip while the menu is open), `js/save-system.js` (no writes while the menu is open), `js/i18n.js` (EN/AR menu strings), `manifest.webmanifest` (icons), `icons/app-icon-*.png`, `icons/app-icon.svg`, `sw.js` (regenerated, version 5k).

## Tests (desktop headless Chrome, SwiftShader; not a phone)
Flow tests: fresh launch shows the menu with no Continue; HUD hidden; no fake save created; New game then Campaign and Sandbox; in-game menu button, Resume; Continue after a save; Load slots; Settings, Graphics page opens above the menu; Credits; EN/AR switch without reload and RTL; reduced motion; 0 JS errors.
Layout (no overflow, no overlap, inside viewport): 360x640, 390x844, 412x915, 768x1024, 1280x720, 844x390 landscape, EN and AR.
Screenshots: `_internal/menu-screenshots/` (JPEG).

## Known limitations
- Not tested on a real phone or emulator. No FPS claim.
- Background is 688x1536: it is softer on tablets and desktops. A larger portrait and a 16:9 version would improve it.
- Logo was cut from a JPEG with a baked checkerboard (colour keyed). Edges are clean in previews, a true transparent PNG/SVG would be safer.
- The logo's subtitle is part of the image, so it stays English in Arabic.
- The in-game 3D world is not as realistic as the menu painting.
