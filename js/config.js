// Shared constants for the whole game. Keep this file free of imports so that
// every module (and the Node based tests) can use it.

export const CELL = 3;                 // world units (metres) per grid cell
// World size: new games use 192 cells (576 m). A save made before the expansion carries no `n`, so it is
// reopened at 128 cells (384 m) exactly as it was. The size is chosen once per page load (see worldN()).
export const WORLD_N_NEW = 192, WORLD_N_LEGACY = 128;
function worldN() {
  try {
    const q = new URLSearchParams(location.search).get('n');
    if (q === '128' || q === '192' || q === '256') return +q;
    const f = sessionStorage.getItem('worldshift.worldN');
    if (f === '128' || f === '192' || f === '256') return +f;
  } catch (e) { /* node tests and private mode */ }
  return WORLD_N_NEW;
}
export const N = worldN();             // cells per side
export const VERTS = N + 1;            // grid nodes per side
export const SIZE = CELL * N;          // world edge length (CELL * N metres)
export const HALF = SIZE / 2;
export const DEFAULT_SEED = 7;

export const SAVE_KEY = 'worldshift.terra.save.v1';
export const SAVE_VERSION = 1;
export const CAMPAIGN_SAVE_KEY = 'worldshift.terra.campaign.run.v1';   // separate slot: Sandbox save is never touched by the Campaign

// Simulation
export const GRAVITY = 9.81;
export const STEPS_PER_SEC = 60;       // water steps per real second at x1
export const WATER_DT = 0.08;          // seconds of simulated water time per step
export const MAX_STEPS_PER_FRAME = 8;
export const GAME_MIN_PER_SEC = 2;     // in-game minutes per real second at x1
export const START_MINUTES = 9 * 60;

export const isTouchDevice =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);

export const vIndex = (i, j) => j * VERTS + i;
export const toGrid = (x) => (x + HALF) / CELL;
export const toWorld = (i) => i * CELL - HALF;
