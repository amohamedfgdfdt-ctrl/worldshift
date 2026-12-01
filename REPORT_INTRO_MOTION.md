# WORLDSHIFT v6: Intro and menu motion

## What was built (option A: his painted image, no 3D flythrough)
Timeline (~5.2 s on Medium/High, ~2.6 s on Low), CSS only, transform/opacity, no JS loops:
0.0 s dark screen -> 0.5-4 s a diagonal golden light beam crosses the painting while the camera pulls back (scale 1.3 -> 1.02) -> 1.5 s logo reveal with a golden sweep -> 2.7 s tagline "Build. Simulate. Transform." -> 3.0 s buttons stagger in -> 3.9 s footer. After the intro the slow idle pan continues, then light birds and a soft sun pulse (Medium and up).

Motion reference: his screen recording (a dark luxury product page). Matched: dark start lit by a diagonal warm spotlight beam, gold accent on the title, slow smooth fades, staggered reveals. NOT reproduced: scroll-scrubbed video frames and the light/dark toggle (not applicable to a game menu).

## Controls
- SKIP INTRO button (top corner) and any panel/language change end it at once.
- Settings -> "Intro animation" On/Off (key `worldshift.terra.intro`, separate from saves).
- Plays once per page load, only on the first menu show (not on in-game Menu). Skipped with `?nointro` and under reduced motion.
- Sound button in the footer (on/off, key `worldshift.terra.sound`, exposes `window.WORLDSHIFT_SOUND.enabled` and a `worldshift:sound` event). THERE IS NO AUDIO YET: the toggle only stores the preference for the future audio system.

## Graphics tiers (menu only)
Low: short intro, no blur, no beam/sweep/birds/sun. Medium: blur 4px. High/Ultra: blur 9px, full effects. Custom counts as Medium.

## Lifecycle
Hidden tab pauses all menu animation and ends the intro. Menu keeps `__menuHold` (no 3D frames while open). Panels no longer restart the background/logo animation.

## Not changed
Simulation, balance, 3D scene, saves, 4x4 farm. Internal `worldshift.terra.*` keys unchanged.

## Measurements: desktop headless Chrome (SwiftShader) only, relative, NOT phone numbers
See the parent report. No real-device or emulator measurement was made.

## v7 fixes (from the user's phone recording)
- controls.js: tap on the map = finger moved < 18 px (was 10) and press < 900 ms measured with the event timestamp (was 600 ms measured when the handler ran, so a janky frame turned taps into drags).
- traffic.js: placing a building no longer clears all cars; road/remove changes drop only cars whose route lost a tile; dead ends pause 0.6 s and turn instead of vanishing; loading a save still clears.
