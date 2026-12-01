// Workforce, wages and construction. Runs inside the economy tick (Campaign only; the Sandbox builds instantly and charges nothing).
//   labour      = working-age residents (RATES.workShare of the population)
//   allocation  = in priority order: construction crews, farm workers, factory workers, shop staff
//   wages       = WF.wage funds per employed worker per game hour, shown as its own line (never mixed into upkeep)
//   construction = a new structure is a site: it rises while a crew works on it and waits when funds are negative
//   productivity = filled jobs / total jobs of a role (farms keep a floor so a small village is not starved)
import { TYPES } from './buildings.js';

export const WF = {
  wage: 0.35,                 // funds per employed worker per game hour
  crewPerSite: 4,             // workers a site can use at full speed
  minCrew: 2,                 // contractors always available, so the first buildings can be raised in an empty village
  farmJobs: 4,                // workers per farm
  shopJobs: 3,
  garageJobs: 4,                // mechanics and drivers per garage                // staff per shop
  farmFloor: 0,             // farm output with nobody working it
  buildHours: { house_small: 0.5, house_medium: 0.8, farm: 0.75, water_tank: 0.5, solar_plant: 0.75, wind_turbine: 1, factory_small: 1.5, shop_grocery: 1, shop_cafe: 0.9, shop_feed: 0.9, shop_spice: 0.9, garage: 1.4 },
  defaultHours: 0.6,
};

export const ROLES = ['construction', 'farm', 'factory', 'shop', 'transport'];

export class Workforce {
  constructor(world, economy) {
    this.world = world; this.eco = economy; this.wage = WF.wage;
    this.s = this.empty();
  }

  empty() {
    return {
      pop: 0, labour: 0, employed: 0, unemployed: 0, jobs: 0, jobsOpen: 0, wagePerHour: 0, wageRate: WF.wage,
      roles: Object.fromEntries(ROLES.map((r) => [r, { slots: 0, filled: 0, prod: 1 }])),
      sites: [], farmProd: 1, factoryFill: 0, shopFill: 1, contractors: 0, paused: false,
    };
  }

  sites() {
    const out = [];
    for (const b of this.world.buildings.buildings.values()) if ((b.state.build ?? 1) < 1) out.push(b);
    return out;
  }

  /** Called from Economy.refresh with the partial snapshot: returns the allocation and updates `s`. */
  allocate(s, labour, built) {
    const W = this.empty();
    const sites = this.sites();
    W.pop = s.pop; W.labour = labour; W.wageRate = this.wage;
    const R = W.roles;
    R.construction.slots = sites.length * WF.crewPerSite;
    R.farm.slots = (built.farm || 0) * WF.farmJobs;
    R.factory.slots = s.jobs;
    R.shop.slots = (built.shop || 0) * WF.shopJobs;
    R.transport.slots = (built.garage || 0) * WF.garageJobs;
    W.paused = this.eco.enforce && this.eco.funds < 0;
    let left = W.paused ? 0 : labour;
    for (const r of ['construction', 'farm', 'factory', 'shop', 'transport']) { const f = Math.min(R[r].slots, left); R[r].filled = f; left -= f; R[r].prod = R[r].slots ? f / R[r].slots : 1; }
    W.contractors = sites.length && !W.paused ? Math.max(0, Math.min(WF.minCrew, R.construction.slots) - R.construction.filled) : 0;   // hired when the village has too few builders
    W.employed = ROLES.reduce((a, r) => a + R[r].filled, 0);
    W.unemployed = Math.max(0, labour - W.employed);
    W.jobs = ROLES.reduce((a, r) => a + R[r].slots, 0);
    W.jobsOpen = Math.max(0, W.jobs - W.employed);
    W.farmProd = R.farm.slots ? WF.farmFloor + (1 - WF.farmFloor) * R.farm.prod : 1;
    W.shopFill = R.shop.prod;
    W.wagePerHour = (W.employed + W.contractors) * this.wage;
    W.sites = sites.map((b) => ({ id: b.id, key: b.key, p: b.state.build }));
    this.s = W;
    return W;
  }

  /** Advance every construction site by `gh` game hours. */
  progress(gh) {
    const sites = this.sites(); if (!sites.length) return;
    const eco = this.eco, W = this.s, bs = this.world.buildings;
    W.paused = eco.enforce && eco.funds < 0;
    if (W.paused) return;
    const crew = Math.max(W.roles.construction.filled, Math.min(WF.minCrew, sites.length * WF.crewPerSite));
    const per = crew / sites.length;                      // workers per site
    const done = [];
    for (const b of sites) {
      const hrs = WF.buildHours[b.key] ?? WF.defaultHours;
      const speed = Math.min(1, per / WF.crewPerSite);     // full crew = 1x
      b.state.build = Math.min(1, (b.state.build ?? 0) + gh * speed / hrs);
      bs.showProgress(b);
      if (b.state.build >= 1) done.push(b);
    }
    for (const b of done) bs.finishBuild(b);
  }
}
