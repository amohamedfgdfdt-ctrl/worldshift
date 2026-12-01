// Vehicles. Cars are generated from the simulation: they carry residents to work
// and goods from factories and farms, and they only exist where the road network
// actually connects two buildings. Everything is instanced (3 draw calls) and the
// number of cars follows the graphics preset.
import * as THREE from '../vendor/three.module.min.js';
import { CELL, N, HALF } from './config.js';
import { ModelBuilder, hex } from './geometry.js';
import { TYPES } from './buildings.js';

const LANE = 0.78;                 // metres right of the centre line (one lane per direction)
const PALETTE = [0xd8483f, 0x2f6fb5, 0xe6e2d8, 0x33363c, 0xc9a227, 0x4b8f6a, 0x8d5fb0, 0xdcdce0, 0x1f5f8b, 0x9b3d2e];
const CAR_BUDGET = [8, 18, 30];    // graphics presets: low, medium, high/ultra
const CAR_SCALE = 0.92;            // keeps a truck inside its lane between the parapets

function wheels(b, x, z, y, r, w) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(r, r, w, sx * x, y, sz * z, hex(0x1b1b1d), { seg: 10, rz: Math.PI / 2 });
  }
}

function sedanGeometry() {
  const b = new ModelBuilder();
  const body = hex(0xf2f2f2), glass = hex(0x2b3a44), light = hex(0xf6efc9), tail = hex(0xa32a22);
  wheels(b, 0.82, 1.25, 0.05, 0.31, 0.22);
  b.box(1.72, 0.52, 3.9, 0, 0.28, 0, body, { jitter: 0.02 });
  b.box(1.58, 0.44, 1.95, 0, 0.8, -0.1, body, { jitter: 0.02 });
  b.box(1.6, 0.3, 1.75, 0, 0.94, -0.1, glass);
  b.box(1.45, 0.06, 1.5, 0, 1.24, -0.12, body);
  b.box(1.62, 0.16, 0.3, 0, 0.36, 1.94, hex(0x3a3a3c));
  b.box(0.36, 0.16, 0.1, -0.55, 0.62, 1.96, light);
  b.box(0.36, 0.16, 0.1, 0.55, 0.62, 1.96, light);
  b.box(0.3, 0.12, 0.08, -0.6, 0.66, -1.95, tail);
  b.box(0.3, 0.12, 0.08, 0.6, 0.66, -1.95, tail);
  return b.build();
}

function vanGeometry() {
  const b = new ModelBuilder();
  const body = hex(0xf0f0ee), glass = hex(0x2b3a44), light = hex(0xf6efc9), tail = hex(0xa32a22);
  wheels(b, 0.86, 1.5, 0.05, 0.34, 0.24);
  b.box(1.86, 1.35, 4.5, 0, 0.3, 0, body, { jitter: 0.02 });
  b.box(1.9, 0.3, 1.0, 0, 1.6, 1.6, body);
  b.box(1.72, 0.5, 0.14, 0, 1.05, 2.2, glass);
  b.box(0.14, 0.5, 1.2, 0.9, 1.0, 1.5, glass);
  b.box(0.14, 0.5, 1.2, -0.9, 1.0, 1.5, glass);
  b.box(0.4, 0.18, 0.1, -0.6, 0.6, 2.26, light);
  b.box(0.4, 0.18, 0.1, 0.6, 0.6, 2.26, light);
  b.box(0.34, 0.16, 0.08, -0.66, 0.7, -2.26, tail);
  b.box(0.34, 0.16, 0.08, 0.66, 0.7, -2.26, tail);
  return b.build();
}

function truckGeometry() {
  const b = new ModelBuilder();
  const cab = hex(0xe8e4dc), box = hex(0xdfe3e6), glass = hex(0x2b3a44), light = hex(0xf6efc9), tail = hex(0xa32a22);
  wheels(b, 0.95, 2.0, 0.05, 0.42, 0.28);
  wheels(b, 0.95, -1.0, 0.05, 0.42, 0.28);
  b.box(2.0, 1.5, 1.9, 0, 0.34, 1.9, cab, { jitter: 0.02 });
  b.box(1.9, 0.6, 0.14, 0, 1.2, 2.84, glass);
  b.box(2.1, 2.0, 4.0, 0, 0.34, -1.1, box, { jitter: 0.03 });
  b.box(2.06, 0.12, 3.9, 0, 2.34, -1.1, hex(0xb9bec2));
  b.box(0.42, 0.2, 0.1, -0.66, 0.7, 2.86, light);
  b.box(0.42, 0.2, 0.1, 0.66, 0.7, 2.86, light);
  b.box(0.36, 0.16, 0.08, -0.72, 0.8, -3.12, tail);
  b.box(0.36, 0.16, 0.08, 0.72, 0.8, -3.12, tail);
  return b.build();
}

const KINDS = [
  { key: 'sedan', geometry: sedanGeometry, speed: 7.4, weight: 0.6 },
  { key: 'van', geometry: vanGeometry, speed: 6.2, weight: 0.25 },
  { key: 'truck', geometry: truckGeometry, speed: 5.2, weight: 0.15 },
];

export class Traffic {
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'traffic';
    world.scene.add(this.group);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
    this.meshes = KINDS.map((k) => {
      const m = new THREE.InstancedMesh(k.geometry(), mat, 32);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = false;
      this.group.add(m);
      return m;
    });
    // passengers: small figures that step out of a parked car, walk to the door and come back
    {
      const fb = new ModelBuilder();
      fb.box(0.42, 0.7, 0.26, 0, 0.62, 0, hex(0x3b5c7a));
      fb.box(0.3, 0.3, 0.3, 0, 1.4, 0, hex(0xd9a98a));
      fb.box(0.14, 0.62, 0.14, -0.14, 0, 0, hex(0x2c2f35)); fb.box(0.14, 0.62, 0.14, 0.14, 0, 0, hex(0x2c2f35));
      this.figMesh = new THREE.InstancedMesh(fb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 64);
      this.figMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.figMesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.figMesh.count = 0; this.figMesh.frustumCulled = false; this.figMesh.castShadow = true;
      this.group.add(this.figMesh);
    }
    this.figs = [];
    this.cars = [];
    this.maxCars = CAR_BUDGET[1];
    this.trips = 0;
    this.tripRate = 0;             // trips per game hour, smoothed
    this._acc = 0;
    this._rateAcc = 0;
    this._rateTrips = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3(1, 1, 1);
    this._p = new THREE.Vector3();
    this._col = new THREE.Color();
    world.buildings.on('change', (ev) => {
      if (!ev) return;
      if (ev.type === 'load') this._stale = 'all';
      else if ((ev.type === 'road' || ev.type === 'remove') && this._stale !== 'all') this._stale = 'check';   // placing a building never touches the roads: cars keep driving
    });
  }

  setDensity(level) { this.maxCars = CAR_BUDGET[Math.max(0, Math.min(2, level | 0))] ?? CAR_BUDGET[1]; }
  setShadows(on) { for (const m of this.meshes) m.castShadow = on; }
  get count() { return this.cars.length; }

  clear() { this.figs = []; if (this.figMesh) this.figMesh.count = 0; this.cars.length = 0; for (const m of this.meshes) m.count = 0; }

  /** Buildings that a car can actually reach from the road network. */
  _stops() {
    const bs = this.world.buildings, out = [];
    for (const b of bs.buildings.values()) {
      const t = TYPES[b.key];
      if (!t || t.kind === 'tree' || (b.state.build ?? 1) < 1) continue;
      const cell = bs.accessCell(b);
      if (!cell) continue;
      out.push({ b, cell, kind: t.kind });
    }
    return out;
  }

  /** Build the drive polyline from one building to another, or null. */
  _plan(from, to) {
    const bs = this.world.buildings;
    const path = bs.net.path(from.cell, to.cell);
    if (!path || path.length < 2) return null;
    const raw = [];
    for (const idx of path) {
      const i = idx % N, j = (idx - i) / N;
      raw.push({ x: (i + 0.5) * CELL - HALF, z: (j + 0.5) * CELL - HALF, y: bs.roadSurface(idx) });
    }
    if (raw.length < 2) return null;
    // right-hand lane offset at every point, both ends included: a car starts,
    // drives and stops inside its own lane and never cuts across the parapet
    // towards the building it is serving.
    const pts = raw.map((p, k) => {
      const a = raw[Math.max(0, k - 1)], b = raw[Math.min(raw.length - 1, k + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
      return { x: p.x + (dz / d) * LANE, z: p.z - (dx / d) * LANE, y: p.y };
    });
    pts.cells = path;
    return pts;
  }

  _spawn(stops, rnd) {
    if (stops.length < 2) return null;
    for (let tries = 0; tries < 6; tries++) {
      const a = stops[(rnd() * stops.length) | 0];
      const b = stops[(rnd() * stops.length) | 0];
      if (a === b) continue;
      const pts = this._plan(a, b);
      if (!pts || pts.length < 3) continue;
      const r = rnd();
      let kind = 0, acc = 0;
      for (let i = 0; i < KINDS.length; i++) { acc += KINDS[i].weight; if (r <= acc) { kind = i; break; } }
      return {
        id: (this._nextId = (this._nextId || 0) + 1),
        kind, pts, seg: 0, t: 0, speed: KINDS[kind].speed * (0.85 + rnd() * 0.3),
        slow: 1, wait: 0, color: PALETTE[(rnd() * PALETTE.length) | 0],
        from: a, to: b, dist: 0,
      };
    }
    return null;
  }

  _replan(car, stops, rnd) {
    const here = car.to;
    if (!here) return false;
    for (let tries = 0; tries < 4; tries++) {
      const to = stops[(rnd() * stops.length) | 0];
      if (to === here) continue;
      const pts = this._plan(here, to);
      if (!pts) continue;
      car.pts = pts; car.seg = 0; car.t = 0; car.from = here; car.to = to; car.wait = 0;
      return true;
    }
    return false;
  }

  update(dt, sim) {
    const bs = this.world.buildings;
    if (this._stale === 'all') { this._stale = false; this.clear(); }
    else if (this._stale === 'check') {
      // keep every car whose remaining route is still drivable; drop only cars on tiles that were removed
      this._stale = false;
      const net = bs.net; if (net._dirty) net.build();
      for (const c of this.cars) {
        if (c.phase && c.phase !== 'drive') continue;
        const cells = c.pts.cells; let ok = !!cells;
        if (cells) for (let i = Math.max(0, c.seg); i < cells.length; i++) if (!net.cells.has(cells[i])) { ok = false; break; }
        if (!ok) this._strand(c);   // the road under it changed: it pulls over beside the road instead of vanishing
      }
    }
    if (!bs.roads.size) { for (const c of this.cars) if (!c.phase || c.phase === 'drive') this._strand(c); }
    const sdt = sim.running ? Math.min(0.25, dt * sim.speed) : 0;
    this._acc += dt;
    if (this._acc > 0.8) {
      this._acc = 0;
      this._manage(sim);
    }
    // move
    for (const c of this.cars) {
      if (c.phase && c.phase !== 'drive') { if (sdt > 0) this._parkStep(c, sdt); continue; }
      if (c.wait > 0) { c.wait -= sdt; continue; }
      if (sdt <= 0) continue;
      const step = c.speed * c.slow * sdt;
      this._advance(c, step);
    }
    this._figsStep(sdt);
    this._separate();
    this._sync();
    // trips per game hour (smoothed, shown in the HUD)
    this._rateAcc += dt;
    if (this._rateAcc > 4) {
      const gh = this._rateAcc * 2 / 60;   // GAME_MIN_PER_SEC = 2 in-game minutes per real second
      this.tripRate = this._rateTrips / Math.max(1e-6, gh);
      this._rateTrips = 0;
      this._rateAcc = 0;
    }
  }

  _advance(c, step) {
    let left = step;
    while (left > 0 && c.seg < c.pts.length - 1) {
      const a = c.pts[c.seg], b = c.pts[c.seg + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1e-6;
      const remaining = (1 - c.t) * len;
      if (left < remaining) {
        c.t += left / len;
        c.dist += left;
        left = 0;
      } else {
        left -= remaining;
        c.dist += remaining;
        c.seg++; c.t = 0;
      }
    }
    if (c.seg >= c.pts.length - 1) {
      // arrived
      this.trips++;
      this._rateTrips++;
      const eco = this.world.sim?.economy;
      if (eco) { eco.stats.trips = (eco.stats.trips || 0) + 1; }
      this._startPark(c, false);
    }
  }

  /** Simple car-following: slow down behind the car ahead. */
  _separate() {
    const n = this.cars.length;
    if (n < 2) return;
    for (const c of this.cars) c.slow = 1;
    for (let i = 0; i < n; i++) {
      const a = this.cars[i];
      const p = this._pos(a);
      const hx = Math.sin(a.yaw), hz = Math.cos(a.yaw);
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const q = this._pos(this.cars[j]);
        const dx = q.x - p.x, dz = q.z - p.z;
        const ahead = dx * hx + dz * hz;
        if (ahead <= 0.2 || ahead > 6.5) continue;
        const side = Math.abs(dx * hz - dz * hx);
        if (side > 1.5) continue;
        a.slow = Math.min(a.slow, ahead < 3 ? 0.12 : 0.45);
      }
    }
  }

  /** Find a free spot beside the road (off the driving lane) near the current road tile and start pulling in. */
  _startPark(c, stranded) {
    const bs = this.world.buildings, n = c.pts.length;
    const sg = Math.max(0, Math.min(c.seg, n - 2));
    const P = c.pts[sg], Q = c.pts[sg + 1];
    c.yaw = Math.atan2(Q.x - P.x, Q.z - P.z) || c.yaw || 0;
    const here = c.pts[Math.min(stranded ? c.seg : n - 1, n - 1)];
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const rx = fz, rz = -fx;                                   // right of travel
    const cells = c.pts.cells, idx = cells ? cells[Math.min(stranded ? c.seg : cells.length - 1, cells.length - 1)] : -1;
    const ci = idx % N, cj = (idx - ci) / N;
    const free = (dx, dz) => { const i = ci + dx, j = cj + dz; return bs.inBounds(i, j) && bs.occAt(i, j) === 0 && !(this.world.water.depth[j * (N + 1) + i] > 0.05); };
    // the whole car body (about 4.8 x 2.2) has to sit on empty, dry ground, with a margin from the kerb
    const clear = (x, z) => {
      for (const [a, b] of [[-2.6, -1.5], [-2.6, 1.5], [2.6, -1.5], [2.6, 1.5], [0, 0]]) {
        const px = x + fx * a + rx * b, pz = z + fz * a + rz * b;
        const i = Math.floor((px + HALF) / CELL), j = Math.floor((pz + HALF) / CELL);
        if (!bs.inBounds(i, j) || bs.occAt(i, j) !== 0 || this.world.water.depth[j * (N + 1) + i] > 0.05) return false;
      }
      return true;
    };
    // candidate spots: both sides of the road, shifted along it, never on the lane and never inside another parked car
    const off = CELL * 0.5 + 1.9;
    const cx = (ci + 0.5) * CELL - HALF, cz = (cj + 0.5) * CELL - HALF;
    const taken = this.cars.filter((o) => o !== c && o.phase && o.phase !== 'drive' && o.park).map((o) => [o.park.x1, o.park.z1]);
    const sides = [[rx, rz], [-rx, -rz]].map(([a, b]) => [Math.round(a), Math.round(b)]);
    let best = null;
    for (const sh of [0, 3, -3, 6, -6]) for (const sd of sides) {
      const x = cx + sd[0] * off + fx * sh, z = cz + sd[1] * off + fz * sh;
      if (!clear(x, z)) continue;
      if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 5.4)) continue;
      best = { x, z, sd }; break;
    }
    const garage = !stranded && c.to?.kind === 'garage' ? c.to.b : null;
    if (garage) {
      const a=garage.rot*Math.PI/2, co=Math.cos(a), si=Math.sin(a);
      for(const bx of [-4.5,-1.5,1.5,4.5]) {
        const x=garage.x+bx*co+6.7*si,z=garage.z-bx*si+6.7*co;
        if(taken.some(([px,pz])=>Math.hypot(px-x,pz-z)<2.8))continue;
        best={x,z,sd:[0,0]};c.yaw=a;break;
      }
    }
    if (!best) { if (!stranded) this._replan(c, this._stops(), Math.random); c.wait = 1.5; return; }   // no free kerb here: keep driving and try the next stop
    const side = best.sd;
    const ty = this.world.field?.heightAt ? this.world.field.heightAt(best.x, best.z) : here.y;
    c.park = { x0: here.x, z0: here.z, y0: here.y, x1: best.x, z1: best.z, y1: garage ? garage.y + .32 : Math.max(ty, here.y - 0.15) + 0.02, t: 0, side };
    c.phase = 'in'; c.timer = 0; c.stranded = !!stranded; c.dwell = garage ? 18 : stranded ? 6 + Math.random() * 5 : 7 + Math.random() * 4;
    c.pitch = 0; c.px = here.x; c.pz = here.z; c.py = here.y;
  }
  _strand(c) { this._startPark(c, true); }

  _parkStep(c, dt) {
    const P = c.park; c.timer += dt;
    if (c.phase === 'in') {
      P.t = Math.min(1, P.t + dt / 1.4);
      const e = P.t * P.t * (3 - 2 * P.t);
      c.px = P.x0 + (P.x1 - P.x0) * e; c.pz = P.z0 + (P.z1 - P.z0) * e; c.py = P.y0 + (P.y1 - P.y0) * e;
      if (P.t >= 1) { c.phase = 'dwell'; c.timer = 0; if (!c.stranded) this._passengers(c); }
    } else if (c.phase === 'dwell') {
      if (c.timer >= c.dwell && !this.figs.some((f) => f.car === c && !f.done)) {
        // plan the next trip from where the car is; if the roads cannot take it anywhere, it stays parked and tries again later
        const stops = this._stops();
        const ok = c.stranded ? this._replanFromTile(c, stops) : this._replan(c, stops, Math.random);
        if (ok) { c.phase = 'out'; P.t = 1; c.timer = 0; } else { c.timer = 0; c.dwell = 8; }
      }
    } else if (c.phase === 'out') {
      P.t = Math.max(0, P.t - dt / 1.2);
      const e = P.t * P.t * (3 - 2 * P.t);
      c.px = c.pts[0].x + (P.x1 - c.pts[0].x) * e; c.pz = c.pts[0].z + (P.z1 - c.pts[0].z) * e; c.py = c.pts[0].y + (P.y1 - c.pts[0].y) * e;
      if (P.t <= 0) { c.phase = 'drive'; c.park = null; c.seg = 0; c.t = 0; c.stranded = false; }
    }
  }

  _replanFromTile(c, stops) {
    const bs = this.world.buildings, cells = c.pts.cells; if (!cells) return false;
    const start = cells[Math.min(c.seg, cells.length - 1)];
    if (!bs.net.cells.has(start)) return false;
    for (let tries = 0; tries < 6; tries++) {
      const to = stops[(Math.random() * stops.length) | 0]; if (!to) return false;
      const pts = this._plan({ cell: start }, to);
      if (!pts || pts.length < 3) continue;
      c.pts = pts; c.seg = 0; c.t = 0; c.to = to; c.wait = 0;
      return true;
    }
    return false;
  }

  /** passengers step out of a parked car, walk to the building, go in, and walk back before the car leaves */
  _passengers(c) {
    const b = c.to?.b; if (!b) return;
    const n = Math.random() < 0.45 ? 2 : 1, P = c.park;
    const hx = b.x, hz = b.z, half = Math.max(b.w, b.d) * CELL * 0.5;
    let dx = P.x1 - hx, dz = P.z1 - hz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const door = { x: hx + dx * (half * 0.92), z: hz + dz * (half * 0.92) };
    for (let k = 0; k < n && this.figs.length < 60; k++) {
      this.figs.push({ x0: P.x1 - dz * 0.7 * (k ? 1 : -1), z0: P.z1 + dx * 0.7 * (k ? 1 : -1), y0: P.y1, x1: door.x, z1: door.z, y1: P.y1, t: 0, out: true, inside: 0, car: c, color: [0x3b5c7a, 0x8a4f3a, 0x4d6b4a, 0x6a5a8a][(Math.random() * 4) | 0] });
    }
  }

  _figsStep(dt) {
    for (const f of this.figs) {
      const car = f.car, dwell = car.dwell || 8;
      if (f.out) { f.t = Math.min(1, f.t + dt / 3); if (f.t >= 1) { f.out = false; f.inside = 0; f.hidden = true; } }
      else if (f.hidden) { f.inside += dt; if (f.inside >= Math.max(1, dwell - 7.2)) { f.hidden = false; f.back = true; } }
      else if (f.back) { f.t = Math.max(0, f.t - dt / 3); if (f.t <= 0) f.done = true; }
      if (!car.park || car.phase === 'drive') f.done = true;
    }
    if (this.figs.some((f) => f.done)) this.figs = this.figs.filter((f) => !f.done);
  }

  _pos(c) {
    if (c.phase && c.phase !== 'drive') return { x: c.px, z: c.pz, y: c.py };
    const p = c.pts[Math.min(c.seg, c.pts.length - 1)];
    const q = c.pts[Math.min(c.seg + 1, c.pts.length - 1)];
    c._px = p.x + (q.x - p.x) * c.t; c._pz = p.z + (q.z - p.z) * c.t; c._py = p.y + (q.y - p.y) * c.t;
    c.yaw = Math.atan2(q.x - p.x, q.z - p.z);
    // nose up or down with the slope (ramps, bridge decks, hills)
    const run = Math.hypot(q.x - p.x, q.z - p.z) || 1e-6;
    const target = -Math.atan2(q.y - p.y, run);
    c.pitch = c.pitch === undefined ? target : c.pitch + (target - c.pitch) * 0.35;
    return { x: c._px, z: c._pz, y: c._py };
  }

  _manage(sim) {
    const eco = sim.economy;
    const s = eco ? eco.s : null;
    const stops = this._stops();
    if (stops.length < 2) { for (const c of this.cars) if (!c.phase || c.phase === 'drive') this._strand(c); return; }
    const demand = Math.max(0, Math.min(this.maxCars, Math.round((s?.pop || 0) / 9) + (s?.connectedFactories || 0) * 2 + (s?.connectedFarms || 0)));
    while (this.cars.length < demand) {
      const car = this._spawn(stops, Math.random);
      if (!car) break;
      this.cars.push(car);
    }
    // cars never vanish because demand dropped: they keep driving and parking. Only a lower graphics budget trims parked ones.
    if (this.cars.length > this.maxCars) {
      let over = this.cars.length - this.maxCars;
      this.cars = this.cars.filter((c) => (over > 0 && c.phase === 'dwell' ? (over--, false) : true));
    }
    this.cars = this.cars.filter((c) => !c.dead);
  }

  _sync() {
    const pb = Math.min(2.3, Math.max(1, (this.world?.rig?.cur?.dist ?? 100) / 130));
    const counts = [0, 0, 0];
    {
      let fi = 0;
      for (const f of this.figs) {
        if (f.hidden || fi >= 64) continue;
        const e = f.t, x = f.x0 + (f.x1 - f.x0) * e, z = f.z0 + (f.z1 - f.z0) * e;
        this._e.set(0, Math.atan2(f.x1 - f.x0, f.z1 - f.z0) * (f.back ? -1 : 1) + (f.back ? Math.PI : 0), 0, 'YXZ'); this._q.setFromEuler(this._e);
        this._m.compose(this._p.set(x, f.y0, z), this._q, this._s.set(pb, pb, pb));
        this.figMesh.setMatrixAt(fi, this._m); this._col.setHex(f.color); this.figMesh.setColorAt(fi, this._col); fi++;
      }
      this.figMesh.count = fi; this.figMesh.instanceMatrix.needsUpdate = true; if (this.figMesh.instanceColor) this.figMesh.instanceColor.needsUpdate = true;
    }
    for (const c of this.cars) {
      const p = this._pos(c);
      const m = this.meshes[c.kind], k = counts[c.kind]++;
      if (k >= 32) continue;
      this._e.set(c.pitch || 0, c.yaw, 0, 'YXZ');
      this._q.setFromEuler(this._e);
      this._m.compose(this._p.set(p.x, p.y + 0.02, p.z), this._q, this._s.set(CAR_SCALE * pb, CAR_SCALE * pb, CAR_SCALE * pb));
      m.setMatrixAt(k, this._m);
      this._col.setHex(c.color);
      m.setColorAt(k, this._col);
    }
    this.meshes.forEach((m, i) => {
      m.count = Math.min(32, counts[i]);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }

  serialize() { return { trips: this.trips }; }
  load(d = {}) { this.trips = d.trips || 0; this.clear(); }
}
