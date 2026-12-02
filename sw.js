/* WORLDSHIFT service worker.
 * - SHELL (html, css, js, vendor, icons): precached as one versioned set, served cache-first, so the page and its modules always come from the same version.
 * - ASSETS (models, textures, HDR): cache-first, fetched on first use, kept across app versions (ASSET_VERSION only changes when asset files change).
 * - Updates: the browser re-checks this file on every launch; a new version installs in the background and takes over on the next launch.
 * Works from any sub-path (GitHub Pages /worldshift/): every URL is relative to this file.
 * Saves live in localStorage, which this worker never touches. */
const VERSION = '8.2';
const ASSET_VERSION = '73208363';
const SHELL_CACHE = 'worldshift-shell-' + VERSION;
const ASSET_CACHE = 'worldshift-assets-' + ASSET_VERSION;
const SHELL = ["assets/environment/.gitkeep", "assets/fonts/OFL-cairo.txt", "assets/fonts/OFL-montserrat.txt", "assets/fonts/cairo-arabic-wght.woff2", "assets/fonts/montserrat-latin-wght.woff2", "assets/manifest.example.json", "assets/manifest.json", "assets/menu/bg.webp", "assets/menu/logo.webp", "campaign.css", "icons/app-icon-180.png", "icons/app-icon-192.png", "icons/app-icon-512.png", "icons/app-icon.svg", "icons/favicon-32.png", "icons/favicon-48.png", "icons/favicon.svg", "icons/mark.svg", "icons/maskable-192.png", "icons/maskable-512.png", "index.html", "js/asset-preview.js", "js/assets.js", "js/atmosphere.js", "js/boundary.js", "js/build-window.js", "js/building-system.js", "js/buildings.js", "js/camera.js", "js/campaign-data.js", "js/campaign-ui.js", "js/campaign.js", "js/config.js", "js/controls.js", "js/credits-data.js", "js/economy.js", "js/fps-hud.js", "js/geometry.js", "js/graphics-ui.js", "js/graphics.js", "js/i18n.js", "js/icons.js", "js/instances.js", "js/life.js", "js/lod-gen.js", "js/main-menu.js", "js/main.js", "js/map-ui.js", "js/night-lights.js", "js/particles.js", "js/performance.js", "js/pipeline.js", "js/rain.js", "js/road-net.js", "js/save-system.js", "js/simulation.js", "js/sky.js", "js/source-markers.js", "js/terrain.js", "js/textures.js", "js/tools.js", "js/touch-assist.js", "js/traffic.js", "js/tutorial.js", "js/ui.js", "js/utils.js", "js/vegetation.js", "js/water-system.js", "js/world.js", "main-menu.css", "manifest.webmanifest", "package.json", "style.css", "theme-b.css", "ui-v4.css", "vendor/LICENSE-three.txt", "vendor/decoders/basis/basis_transcoder.js", "vendor/decoders/basis/basis_transcoder.wasm", "vendor/decoders/draco/draco_decoder.wasm", "vendor/decoders/draco/draco_wasm_wrapper.js", "vendor/jsm/libs/ktx-parse.module.js", "vendor/jsm/libs/meshopt_decoder.module.js", "vendor/jsm/libs/zstddec.module.js", "vendor/jsm/loaders/DRACOLoader.js", "vendor/jsm/loaders/GLTFLoader.js", "vendor/jsm/loaders/KTX2Loader.js", "vendor/jsm/loaders/RGBELoader.js", "vendor/jsm/math/ColorSpaces.js", "vendor/jsm/math/SimplexNoise.js", "vendor/jsm/postprocessing/EffectComposer.js", "vendor/jsm/postprocessing/GTAOPass.js", "vendor/jsm/postprocessing/MaskPass.js", "vendor/jsm/postprocessing/OutputPass.js", "vendor/jsm/postprocessing/Pass.js", "vendor/jsm/postprocessing/RenderPass.js", "vendor/jsm/postprocessing/SMAAPass.js", "vendor/jsm/postprocessing/ShaderPass.js", "vendor/jsm/postprocessing/UnrealBloomPass.js", "vendor/jsm/shaders/CopyShader.js", "vendor/jsm/shaders/FXAAShader.js", "vendor/jsm/shaders/GTAOShader.js", "vendor/jsm/shaders/LuminosityHighPassShader.js", "vendor/jsm/shaders/OutputShader.js", "vendor/jsm/shaders/PoissonDenoiseShader.js", "vendor/jsm/shaders/SMAAShader.js", "vendor/jsm/shaders/VignetteShader.js", "vendor/jsm/utils/BufferGeometryUtils.js", "vendor/jsm/utils/WorkerPool.js", "vendor/three.module.min.js"];
const base = new URL('./', self.location).href;
const isAsset = (u) => /\/assets\/(models|textures|env)\//.test(u.pathname) || /\.(glb|hdr)$/.test(u.pathname);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL_CACHE);
    // one failure must not block the install: fetch each file, keep the ones that worked
    await Promise.all(SHELL.map(async (p) => { try { const r = await fetch(new Request(base + p, { cache: 'reload' })); if (r.ok) await c.put(base + p, r); } catch (err) { /* cached on first use instead */ } }));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('worldshift-') && k !== SHELL_CACHE && k !== ASSET_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(base)) return;
  if (/\.apk$/.test(url.pathname)) return;   // the APK download goes straight to the network and is never cached
  e.respondWith((async () => {
    const asset = isAsset(url);
    const cache = await caches.open(asset ? ASSET_CACHE : SHELL_CACHE);
    // navigations: ignore the query string (?sandbox=1, ?theme=b ...) so every launch URL finds index.html
    const key = req.mode === 'navigate' ? new Request(base + 'index.html') : req;
    const hit = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.status === 200) cache.put(req.mode === 'navigate' ? key : req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') { const idx = await cache.match(base + 'index.html'); if (idx) return idx; }
      return new Response('offline', { status: 503, statusText: 'offline' });
    }
  })());
});
