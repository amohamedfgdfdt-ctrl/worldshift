// Visible workers, always derived from the real workforce allocation (economy.s.wf), never a second population.
//   construction sites : every site shows its builders (at least one while the site is being built), hammering around the footprint
//   farms              : the farm's allocated workers walk the field; the task follows the farm's real crop phase
//                        (0 planting, 1 tending, 2 harvesting + carrying a crate). No workers, night, flood or a paused budget = no field work
//   factories/shops/garages : their allocated staff stand and move at the entrance
// Nothing is stored: assignments are recomputed from the simulation twice a second, so save/load and stage changes cannot duplicate or strand a worker.
import * as THREE from '../vendor/three.module.min.js';
import { ModelBuilder, hex } from './geometry.js';
import { TYPES } from './buildings.js';
import { CELL } from './config.js';

const CAP = { low: 28, balanced: 48, high: 72 };
const DIST = { low: 150, balanced: 210, high: 300 };

export class WorkCrew {
  constructor(world) {
    this.world = world;
    const b = new ModelBuilder();
    b.box(.45, .55, .28, 0, .65, 0, hex(0xdf9f33)); b.blob(.16, 0, 1.4, 0, hex(0xd6a17d), { detail: 0 }); b.cyl(.19, .19, .09, 0, 1.51, 0, hex(0xf5c63d), { seg: 8 });
    for (const x of [-.12, .12]) b.box(.15, .65, .16, x, 0, 0, hex(0x344451));
    b.box(.12, .5, .12, .3, .75, .06, hex(0xdf9f33), { rx: .6 }); b.box(.55, .09, .12, .3, 1.12, .26, hex(0x66686b));
    this.max = 72;
    this.mesh = new THREE.InstancedMesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), this.max);
    this.mesh.count = 0; this.mesh.frustumCulled = false; world.scene.add(this.mesh);
    const c = new ModelBuilder(); c.box(.5, .3, .4, 0, 0, 0, hex(0x9b6a3a)); c.box(.42, .08, .32, 0, .3, 0, hex(0xd9b24a));
    this.crates = new THREE.InstancedMesh(c.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), 24);
    this.crates.count = 0; this.crates.frustumCulled = false; world.scene.add(this.crates);
    this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1.3, 1.3, 1.3);
    this.axisY = new THREE.Vector3(0, 1, 0); this.eul = new THREE.Euler(); this.qb = new THREE.Quaternion();
    this.acc = 9; this.jobs = []; this.stats = { construction: 0, farm: 0, factory: 0, shop: 0, garage: 0, plant: 0, tend: 0, harvest: 0 };
  }

  /** Split `total` workers over `n` places as evenly as possible (earlier places get the remainder), at most `cap` each. */
  _split(total, n, cap) {
    const out = new Array(n).fill(0); let left = Math.min(total, n * cap);
    for (let i = 0; left > 0; i = (i + 1) % n) { if (out[i] < cap) { out[i]++; left--; } }
    return out;
  }

  _assign(sim) {
    const W = sim.economy.s.wf, eco = sim.economy, bs = this.world.buildings.buildings;
    this.jobs.length = 0;
    const st = this.stats; for (const k in st) st[k] = 0;
    if (!W || W.paused && eco.enforce) return;
    const cap = CAP[this.world.quality] ?? 48;
    const sites = [], farms = [], by = { factory: [], shop: [], garage: [] };
    for (const b of bs.values()) {
      const kind = TYPES[b.key]?.kind;
      if ((b.state.build ?? 1) < 1) { sites.push(b); continue; }
      if (kind === 'farm') farms.push(b); else if (by[kind]) by[kind].push(b);
    }
    const push = (j) => { if (this.jobs.length < cap) this.jobs.push(j); };
    // construction: crew spread over every open site, at least one builder per site while anyone is hired
    const crew = W.roles.construction.filled + W.contractors;
    if (sites.length && crew > 0) {
      const per = Math.min(3, Math.max(1, Math.round(crew / sites.length)));
      for (const b of sites) for (let i = 0; i < per; i++) push({ b, role: 'construction', i, n: per });
    }
    // farms: allocated farm workers, only while there is work to see (daylight, not flooded)
    const hour = sim.hour, day = hour >= 6.5 && hour < 19.5;
    if (farms.length && W.roles.farm.filled > 0 && day) {
      const split = this._split(W.roles.farm.filled, farms.length, 4);
      farms.forEach((b, fi) => {
        if (!split[fi] || this.world.buildings.floodInfo(b).depth > 0.5) return;
        const phase = b.state.crop?.phase ?? 0;
        for (let i = 0; i < split[fi]; i++) push({ b, role: 'farm', i, n: split[fi], phase });
      });
    }
    // other workplaces: allocated staff at the entrance during working hours
    const roles = { factory: 'factory', shop: 'shop', garage: 'transport' };
    for (const k of ['factory', 'shop', 'garage']) {
      const list = by[k]; if (!list.length) continue;
      const filled = W.roles[roles[k]].filled; if (!filled || !(hour >= 7 && hour < 19)) continue;
      const split = this._split(filled, list.length, 3);
      list.forEach((b, bi) => { for (let i = 0; i < split[bi]; i++) push({ b, role: k, i, n: split[bi] }); });
    }
    for (const j of this.jobs) {
      if (j.role === 'farm') st.farm++, j.phase === 0 ? st.plant++ : j.phase === 1 ? st.tend++ : st.harvest++; else st[j.role]++;
    }
  }

  update(dt, sim) {
    if (!sim.running) return;
    this.acc += dt;
    if (!sim.economy.s.wf) { this.mesh.count = 0; this.crates.count = 0; return; }
    if (this.acc > 0.5) { this.acc = 0; this._assign(sim); }
    const cam = this.world.rig.camera.position, maxD = DIST[this.world.quality] ?? 210, t = sim.animTime, field = this.world.field, bsys = this.world.buildings.buildings;
    let k = 0, kc = 0;
    for (const j of this.jobs) {
      const { b, role, i, n } = j;
      if (!bsys.has(b.id)) continue;
      const hx = b.w * CELL / 2, hz = b.d * CELL / 2;
      let x, z, yaw = 0, pitch = 0, bob = 0, crate = false;
      const ph = i * 2.1 + b.id;
      if (role === 'construction') {
        // spaced around the footprint, each one facing the building and hammering
        const a = (i / n) * Math.PI * 2 + b.id * 0.9 + 0.6;
        const rx = hx + 0.9, rz = hz + 0.9, ca = Math.cos(a), sa = Math.sin(a), sc = 1 / Math.max(Math.abs(ca) / rx, Math.abs(sa) / rz);
        x = b.x + ca * sc; z = b.z + sa * sc;
        yaw = Math.atan2(b.x - x, b.z - z);
        const sw = Math.sin(t * 9 + ph); bob = Math.max(0, sw) * 0.07; pitch = 0.18 + 0.3 * Math.max(0, sw);
      } else if (role === 'farm') {
        const lx = hx - 1.4, lz = hz - 1.4;               // stay inside the crop area
        const rows = Math.max(1, j.n), row = (i + 0.5) / rows;
        if (j.phase === 1) {                                 // tending: slow walk round the field edge
          const u = ((t * 0.045 + i / n) % 1) * 4, side = Math.floor(u), f = u - side;
          const pts = [[-lx, -lz], [lx, -lz], [lx, lz], [-lx, lz], [-lx, -lz]];
          x = b.x + pts[side][0] + (pts[side + 1][0] - pts[side][0]) * f; z = b.z + pts[side][1] + (pts[side + 1][1] - pts[side][1]) * f;
          yaw = Math.atan2(pts[side + 1][0] - pts[side][0], pts[side + 1][1] - pts[side][1]); bob = Math.abs(Math.sin(t * 4 + ph)) * 0.03;
        } else {                                             // planting / harvesting: walk along a row, bent over
          const tri = Math.abs(((t * 0.07 + i * 0.31) % 2) - 1);      // 0..1..0 ping-pong along the row
          x = b.x - lx + 2 * lx * tri; z = b.z - lz + 2 * lz * row;
          yaw = (((t * 0.07 + i * 0.31) % 2) < 1) ? Math.PI / 2 : -Math.PI / 2;
          const sw = Math.sin(t * 5 + ph); pitch = 0.55 + 0.1 * sw; bob = Math.abs(sw) * 0.02;
          if (j.phase === 2) { crate = true; pitch = 0.2; }
        }
      } else {
        // entrance: staff shuffle on the spot in front of the building
        const side = (i - (n - 1) / 2) * 1.1;
        x = b.x + side + Math.sin(t * 0.6 + ph) * 0.35; z = b.z + hz + 0.9 + Math.cos(t * 0.5 + ph) * 0.15;
        yaw = Math.PI + Math.sin(t * 0.4 + ph) * 0.4; bob = Math.abs(Math.sin(t * 2.5 + ph)) * 0.02;
      }
      const dx = x - cam.x, dz = z - cam.z; if (dx * dx + dz * dz > maxD * maxD) continue;
      const y = Math.max(field.heightAt(x, z), b.y) + bob;
      this.p.set(x, y, z);
      this.eul.set(pitch, yaw, 0, 'YXZ'); this.q.setFromEuler(this.eul);
      this.m.compose(this.p, this.q, this.s); this.mesh.setMatrixAt(k++, this.m);
      if (crate && kc < 24) {
        const o = new THREE.Vector3(0, 0.85, 0.55).applyQuaternion(this.q);
        this.p.set(x + o.x, y + o.y, z + o.z); this.qb.setFromAxisAngle(this.axisY, yaw);
        this.m.compose(this.p, this.qb, this.s); this.crates.setMatrixAt(kc++, this.m);
      }
    }
    this.mesh.count = k; this.crates.count = kc;
    if (k) this.mesh.instanceMatrix.needsUpdate = true;
    if (kc) this.crates.instanceMatrix.needsUpdate = true;
  }
}
