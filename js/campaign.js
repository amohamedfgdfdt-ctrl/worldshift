// Campaign engine: stage flow, objective evaluation against real world data, stars,
// unlocks and persistence. Sandbox is simply "no active campaign": nothing here runs.
import { Emitter, clamp } from './utils.js';
import { STEPS_PER_SEC, GAME_MIN_PER_SEC } from './config.js';
import { TYPES } from './buildings.js';
import { STAGES, BASE_KIT, CAMPAIGN_WORLD } from './campaign-data.js';
import { ECON } from './economy.js';
import { CAMPAIGN_SAVE_KEY as RUN_KEY } from './config.js';
export { RUN_KEY };
import { i18n, t } from './i18n.js';

export const PROGRESS_KEY = 'worldshift.terra.campaign.v1';
export const MODE_KEY = 'worldshift.terra.mode';
export const CP_KEY = 'worldshift.terra.campaign.cp.v2';   // stage-entry checkpoints: never touched by autosave
export const CP_VERSION = 2;
// Objectives measured on the whole persistent city (what you already built counts). Everything else is stage-specific:
// sustained holds (timers start at stage entry), events of this stage, trips since entry and new water sources since entry.
export const CUMULATIVE = new Set(['build', 'roads', 'roadConnected', 'population', 'waterStored', 'foodStock', 'farmsIrrigated', 'energySupply', 'funds', 'jobs', 'income', 'poweredFactories']);
const EVAL_MIN = 3;       // evaluate every 3 game minutes

export class Campaign extends Emitter {
  constructor({ world, sim, save, tools }) {
    super();
    this.world = world; this.sim = sim; this.save = save; this.tools = tools;
    this.economy = sim.economy; this.events = sim.events;
    this.stages = STAGES;
    this.run = null;               // active run (null in Sandbox or in the stage list)
    this.progress = this._loadProgress();
    this.acc = 0;
    this.sourcesAtStart = 1;
    this.curStage = null;          // stage whose entry checkpoint is the newest one
    this.carry = false;            // true while the live world is the one persistent campaign world
    this.cps = this._loadCps();
  }

  // ------------------------------------------------------------ progress / unlocks
  _loadProgress() {
    try { const d = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null'); if (d && d.stages) return d; } catch { /* ignore */ }
    return { v: 1, stages: {} };
  }
  _saveProgress() { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress)); } catch { /* ignore */ } }
  resetProgress() { this.progress = { v: 1, stages: {} }; this._saveProgress(); this.cps = { v: CP_VERSION, list: {} }; try { localStorage.removeItem(CP_KEY); } catch { /* ignore */ } this.carry = false; this.curStage = null; this.emit('progress'); }

  // ------------------------------------------------------------ stage-entry checkpoints
  _loadCps() {
    try {
      const d = JSON.parse(localStorage.getItem(CP_KEY) || 'null');
      if (d && d.v === CP_VERSION && d.list && typeof d.list === 'object') return d;
    } catch { /* corrupt: start empty, the live save is separate */ }
    return { v: CP_VERSION, list: {} };
  }
  _saveCps() {
    const tryWrite = () => { localStorage.setItem(CP_KEY, JSON.stringify(this.cps)); return true; };
    for (let guard = 0; guard < 12; guard++) {
      try { return tryWrite(); } catch {
        // storage full: drop the oldest checkpoint that is not the current stage's, then retry
        const keep = this.curStage;
        const ids = Object.keys(this.cps.list).filter((k) => k !== keep).sort((a, b) => this.cps.list[a].at - this.cps.list[b].at);
        if (!ids.length) return false;
        delete this.cps.list[ids[0]];
      }
    }
    return false;
  }
  hasCheckpoint(id) { return !!this.cps.list[id]; }
  /** The finished city of a stage, kept separately so the next stage can always continue from it (even after a restart of the app). */
  _saveExit(stageId) {
    try {
      this.cps.exit = { [stageId]: { at: Date.now(), data: { ...this.save.collect(), ...this.save.hooks.collect() } } };
      this._saveCps();
    } catch (err) { console.warn('exit snapshot failed', err); }
  }
  _exitOf(stageId) { const x = this.cps.exit && this.cps.exit[stageId]; return x && x.data ? x : null; }
  /** Put the finished city of `prevId` back into the world as the live campaign world (no result screen, no run). */
  _restoreExit(prevId) {
    const x = this._exitOf(prevId); if (!x) return false;
    const d = JSON.parse(JSON.stringify(x.data));
    const eco = d.economy, ev = d.events; delete d.campaign;
    this.events.clear();
    if (!this.save.applyData(d, 'campaign')) return false;
    if (eco) this.economy.load(eco);
    if (ev && this.events.load) this.events.load(ev);
    this.carry = true; this.curStage = prevId;
    return true;
  }
  checkpointInfo(id) { const c = this.cps.list[id]; return c ? { at: c.at, migrated: !!c.migrated } : null; }
  /** Save the whole world exactly as it is now as the entry state of the running stage. */
  _makeCheckpoint(stageId, migrated = false) {
    try {
      const data = { ...this.save.collect(), ...this.save.hooks.collect() };
      this.cps.list[stageId] = { at: Date.now(), migrated, data };
      this.cps.v = CP_VERSION;
      this._saveCps();
      return true;
    } catch (err) { console.warn('checkpoint failed', err); return false; }
  }
  /** The stage index of the live world (the stage whose entry checkpoint is newest), or -1. */
  worldStageIndex() { return this.curStage ? this.indexOf(this.curStage) : -1; }
  /** What starting `stageId` will do: 'new' (fresh world), 'carry' (continue the city), 'restart' (back to its entry checkpoint). */
  startKind(stageId) {
    const cur = this.curStage;
    if (this.carry && cur) {
      if (cur === stageId) return this.hasCheckpoint(stageId) ? 'restart' : 'carry-same';
      const i = this.indexOf(stageId), k = this.indexOf(cur);
      if (i > k) return 'carry';
      return this.hasCheckpoint(stageId) ? 'rewind' : 'unavailable';
    }
    if (this.carry && !cur) return 'carry';
    if (!this.hasCheckpoint(stageId)) { const prev = this.stages[this.indexOf(stageId) - 1]; if (prev && this._exitOf(prev.id)) return 'carry'; }
    return this.hasCheckpoint(stageId) ? 'rewind' : 'new';
  }

  stage(id) { return this.stages.find((s) => s.id === id); }
  indexOf(id) { return this.stages.findIndex((s) => s.id === id); }
  info(id) { return this.progress.stages[id] || null; }
  stars(id) { return this.info(id)?.stars || 0; }
  isCompleted(id) { return this.stars(id) > 0; }
  isUnlocked(id) { const i = this.indexOf(id); return i === 0 || this.isCompleted(this.stages[i - 1].id); }
  totalStars() { return this.stages.reduce((a, s) => a + this.stars(s.id), 0); }
  status(id) { return this.isCompleted(id) ? 'done' : this.isUnlocked(id) ? 'open' : 'locked'; }
  nextStage(id) { return this.stages[this.indexOf(id) + 1] || null; }

  /** Types and tools available in Campaign: base kit + rewards of completed stages. */
  available() {
    const types = new Set(BASE_KIT.types), tools = new Set(BASE_KIT.tools);
    for (const s of this.stages) if (this.isCompleted(s.id)) { s.rewards.types.forEach((k) => types.add(k)); s.rewards.tools.forEach((k) => tools.add(k)); }
    return { types, tools };
  }
  /** Stage whose completion unlocks `key`, for the lock label. */
  unlockedBy(key) { return this.stages.find((s) => s.rewards.types.includes(key) || s.rewards.tools.includes(key)) || null; }

  // gate used by Tools / UI (null gate = Sandbox)
  get gate() {
    if (!this.run || this.run.status !== 'playing') return null;
    const self = this;
    return {
      isLocked(key, tool = false) { const a = self.available(); return tool ? !a.tools.has(key) : !a.types.has(key); },
      lockText(key, tool = false) { const s = self.unlockedBy(key); return s ? t('locked.until', { stage: t(`st.${s.id}.name`) }) : t('cost.locked'); },
      canPlace(key, n = 1) {
        if (key !== 'road' && key !== 'bridge' && key !== 'source' && this.isLocked(key)) return { ok: false, reason: t('cost.locked') };
        const c = self.economy.costOf(key, n);
        if (!self.economy.canAfford(c)) return { ok: false, reason: t('cost.no', { cost: i18n.num(c) }) };
        return { ok: true, cost: c };
      },
      placed(key, n = 1) { self.economy.charge(self.economy.costOf(key, n)); },
      removed(key) { self.economy.refund(key); },
    };
  }

  // ------------------------------------------------------------ run lifecycle
  get active() { return !!this.run && this.run.status === 'playing'; }
  get stageDef() { return this.run ? this.stage(this.run.stageId) : null; }

  /** Begin a stage from scratch: new world from the stage seed, stage environment, fresh economy. */
  start(stageId) {
    const kind = this.startKind(stageId);
    if (kind === 'restart' || kind === 'rewind') return this._restoreCheckpoint(stageId);
    const p = this._begin(stageId, kind); if (!p) return false;
    for (let k = 0; k < p.steps; k++) this.world.water.step(1, true);
    return this._launch(stageId, p);
  }

  /** Loading steps shown by the UI: 1 build the world, 2 settle the river (the long one), 3 finish. */
  _begin(stageId, kind) {
    const st = this.stage(stageId);
    if (!st || !this.isUnlocked(stageId)) return null;
    kind = kind || this.startKind(stageId);
    if (kind === 'carry' && !this.carry) {
      const prev = this.stages[this.indexOf(stageId) - 1];
      if (prev && this._exitOf(prev.id) && !this._restoreExit(prev.id)) kind = 'new';
    }
    const w = this.world, sim = this.sim, e = st.env;
    this.tools.setMode('select');
    this.events.clear();
    const fresh = kind === 'new' || kind === 'unavailable' || kind === 'carry-same' && !this.carry;
    if (fresh) w.build(CAMPAIGN_WORLD.seed, CAMPAIGN_WORLD.terrain || null);
    w.buildings.setWindow(st.win);
    const wp = w.water.params;
    wp.flowSpeed = 1; wp.sourceRate = e.sourceRate; wp.sourcesEnabled = true;
    sim.minutes = e.hour * 60; sim.animTime = 0; sim.dayCycle = true;
    sim.setRunning(true); sim.setSpeed(1);
    this.save.settings.apply({ wind: e.wind, cloud: e.cloud, save: false });
    // only a brand-new world needs the river to reach its resting level first
    return { st, kind, fresh, steps: fresh ? Math.round(18 * 60 / GAME_MIN_PER_SEC * STEPS_PER_SEC) : 0 };
  }

  _launch(stageId, p) {
    const st = this.stage(stageId), w = this.world, e = st.env;
    const fresh = !p || p.fresh;
    this.economy.enforce = true;
    this.economy.needs = new Set(st.needs);
    if (fresh) this.economy.reset({ funds: e.funds, food: e.food });
    else {
      // one continuous city: money, stock, stability and every building stay. The stage budget is a floor, never a cut.
      this.economy.funds = Math.max(this.economy.funds, e.funds);
      this.economy.food = Math.max(this.economy.food, e.food);
      this.economy.stats.minStability = 100; this.economy.stats.flooded = 0;
      this.economy.refresh();
    }
    this.run = { stageId, status: 'playing', elapsedGh: 0, done: {}, timers: {}, fired: [], warned: [], evAtEnd: {}, evFlood: {}, failTimer: 0, everPop: this.economy.s.pop > 0, base: { trips: this.economy.stats.trips || 0 } };
    this.sourcesAtStart = w.water.sources.length;
    this.acc = 0; this.carry = true; this.curStage = stageId;
    this._setMode('campaign');
    this._makeCheckpoint(stageId);
    this.save.markDirty();
    this.emit('start', st);
    this.emit('update');
    return true;
  }

  /** Back to how the city was when `stageId` began (entry checkpoint). Everything built earlier stays, only this stage's changes go. */
  _restoreCheckpoint(stageId) {
    const cp = this.cps.list[stageId];
    if (!cp || !cp.data) return false;
    const st = this.stage(stageId);
    this.events.clear();
    const ok = this.save.applyData(JSON.parse(JSON.stringify(cp.data)), 'campaign');
    if (!ok || !this.run) return false;
    this.run.status = 'playing'; this.run.result = undefined;
    this.run.elapsedGh = 0; this.run.done = {}; this.run.timers = {}; this.run.fired = []; this.run.warned = []; this.run.evAtEnd = {}; this.run.evFlood = {}; this.run.failTimer = 0;
    this.economy.enforce = true; this.economy.needs = new Set(st.needs);
    this.carry = true; this.curStage = stageId; this.acc = 0;
    this.sim.setRunning(true); this.sim.setSpeed(1);
    this._setMode('campaign');
    this.save.markDirty();
    this.emit('start', st);
    this.emit('update');
    return true;
  }

  /**
   * Same result as start(), but the long river settle runs in short slices between frames so the page stays responsive,
   * and onProgress(fraction, phase) reports real work done (water steps completed / total).
   * Resolves true when the stage is running, false if it is locked/unknown; rejects on failure. A second call while one is
   * running is ignored (resolves false).
   */
  async startAsync(stageId, onProgress = () => {}, sliceMs = 24) {
    if (this._loading) return false;
    this._loading = true; window.__loadHold = true;   // the loading screen covers the scene: skip scene rendering meanwhile
    const tick = () => new Promise((r) => setTimeout(r, 0));
    try {
      onProgress(0, 'build'); await tick();
      const sim = this.sim; const wasRunning = sim.running;
      const kind = this.startKind(stageId);
      if (kind === 'restart' || kind === 'rewind') {
        onProgress(0.5, 'build'); await tick();
        const okr = this._restoreCheckpoint(stageId);
        onProgress(1, 'done'); return okr;
      }
      const p = this._begin(stageId, kind);
      if (!p) { onProgress(1, 'done'); return false; }
      sim.setRunning(false);
      const w = this.world.water;
      let done = 0;
      while (done < p.steps) {
        const t0 = performance.now();
        do { w.step(1, true); done++; } while (done < p.steps && performance.now() - t0 < sliceMs);
        onProgress(0.05 + 0.9 * done / p.steps, 'water');
        await tick();
      }
      onProgress(0.97, 'finish'); await tick();
      sim.setRunning(true);
      const ok = this._launch(stageId, p);
      onProgress(1, 'done');
      return ok;
    } finally { this._loading = false; window.__loadHold = false; }
  }

  get loading() { return !!this._loading; }

  restart() { const id = this.run?.stageId; if (id) { if (this.hasCheckpoint(id)) this._restoreCheckpoint(id); else { this.run = null; this.start(id); } } }

  /** Leave the run (kept in the campaign slot so the player can continue later). */
  leave() {
    if (this.run) this.save.save(true);
    this.world.buildings.setWindow(0);
    this.economy.enforce = false;
    this.events.stop(false);
    this.run = null;
    this.emit('leave');
  }

  _setMode(m) { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } }

  // ------------------------------------------------------------ measuring
  _count(o, bs, s) {
    if (o.key) return s.counts[o.key] || 0;
    return bs.structureCount();
  }

  /** Current value / target / fraction for one objective (pure read of the real world). */
  measure(o) {
    const eco = this.economy, s = eco.s, bs = this.world.buildings, run = this.run;
    const need = (what) => what.every((k) => (k === 'water' ? s.wsat >= 0.9 : s.fsat >= 0.9));
    let v = 0, target = o.n ?? 1, cond = false, sustain = false;
    switch (o.type) {
      case 'build': v = this._count(o, bs, s); cond = v >= target; break;
      case 'roads': v = bs.roads.size; cond = v >= target; break;
      case 'roadConnected': v = s.connected; cond = v >= target; break;
      case 'trips': v = Math.max(0, (eco.stats.trips || 0) - (run?.base?.trips || 0)); cond = v >= target; break;
      case 'population': v = s.pop; cond = v >= target; break;
      case 'waterStored': v = Math.round(s.waterStock); cond = v >= target; break;
      case 'foodStock': v = Math.round(eco.food); cond = v >= target; break;
      case 'farmsIrrigated': v = s.farmsGood; cond = v >= target; break;
      case 'energySupply': v = Math.round(s.energyProd); cond = v >= target; break;
      case 'funds': v = Math.round(eco.funds); cond = v >= target; break;
      case 'jobs': v = s.workers; cond = v >= target; break;
      case 'income': v = Math.round(s.net); cond = v >= target; break;
      case 'poweredFactories': v = s.poweredFactories; cond = v >= target; break;
      case 'sources': v = Math.max(0, this.world.water.sources.length - this.sourcesAtStart); cond = v >= target; break;
      case 'energyBalance': sustain = true; target = o.h; cond = s.energyDemand > 0 && s.esat >= 0.995; break;
      case 'needs': sustain = true; target = o.h; cond = s.pop > 0 && need(o.what); break;
      case 'stability': sustain = true; target = o.h; cond = s.pop > 0 && eco.stability >= o.n; break;
      case 'survive': {
        const fin = this.events.done.includes(o.ev);
        v = run?.evFlood?.[o.ev] ?? 0; target = o.n;
        cond = fin && v <= o.n; break;
      }
      case 'needsDuring': {
        const fin = this.events.done.includes(o.ev);
        cond = fin && run?.evAtEnd?.[o.ev] === true; target = 1; v = cond ? 1 : 0; break;
      }
      default: break;
    }
    if (sustain) v = +((run?.timers?.[o.id]) || 0).toFixed(1);
    return { v, target, cond, sustain };
  }

  /** Live value of an objective on the current world, also before a stage starts (briefing: "you already have ..."). */
  currentOf(o) { try { const m = this.measure(o); return { v: m.v, target: m.target, remaining: Math.max(0, m.target - m.v) }; } catch { return null; } }

  /** UI model of the objectives with live progress. */
  objectives() {
    if (!this.run) return [];
    const st = this.stageDef;
    return st.objectives.map((o) => {
      const m = this.measure(o);
      const done = !!this.run.done[o.id];
      const event = o.type === 'survive' || o.type === 'needsDuring';
      const frac = done ? 1 : event ? 0 : clamp(m.target > 0 ? m.v / m.target : 0, 0, 1);
      const cum = CUMULATIVE.has(o.type);
      return { id: o.id, type: o.type, bonus: !!o.bonus, done, v: m.v, target: m.target, frac, label: this.label(o), sustain: m.sustain, event, hold: m.sustain && m.cond, cum, remaining: cum ? Math.max(0, m.target - m.v) : null };
    });
  }

  label(o) {
    const n = i18n.num(o.n ?? 0), h = o.h ?? 0;
    switch (o.type) {
      case 'build': return o.key ? t('obj.build', { n, name: t('b.' + o.key) }) : t('obj.buildAny', { n });
      case 'roads': return t('obj.roads', { n });
      case 'roadConnected': return t('obj.roadConnected', { n });
      case 'trips': return t('obj.trips', { n });
      case 'population': return t('obj.population', { n });
      case 'waterStored': return t('obj.waterStored', { n });
      case 'foodStock': return t('obj.foodStock', { n });
      case 'farmsIrrigated': return t('obj.farmsIrrigated', { n });
      case 'energySupply': return t('obj.energySupply', { n });
      case 'energyBalance': return t('obj.energyBalance', { h });
      case 'needs': return t('obj.needs', { h });
      case 'stability': return t('obj.stability', { n, h });
      case 'funds': return t('obj.funds', { n });
      case 'jobs': return t('obj.jobs', { n });
      case 'income': return t('obj.income', { n });
      case 'poweredFactories': return t('obj.poweredFactories', { n });
      case 'sources': return t('obj.sources', { n });
      case 'survive': return t('obj.survive', { n, ev: t('ev.' + (this._evType(o.ev) || 'storm')) });
      case 'needsDuring': return t('obj.needsDuring', { ev: t('ev.' + (this._evType(o.ev) || 'drought')) });
      default: return o.type;
    }
  }
  _evType(id) { return this.stageDef?.events?.find((e) => e.id === id)?.type; }

  /** Progress of the required objectives, 0..1 */
  progressFraction() {
    const list = this.objectives().filter((o) => !o.bonus);
    return list.length ? list.reduce((a, o) => a + o.frac, 0) / list.length : 0;
  }
  /** Index of the first unfinished required objective (used for tutorial hints). */
  currentHintIndex() {
    const st = this.stageDef; if (!st) return 0;
    const i = st.objectives.findIndex((o) => !this.run.done[o.id]);
    return i < 0 ? st.objectives.length - 1 : i;
  }
  hintKey() {
    const st = this.stageDef; if (!st) return null;
    let n = 0; while (i18n.dict.en[`st.${st.id}.h${n}`]) n++;
    if (!n) return null;
    // tutorial: hint follows the objective; other stages: rotate with the objective index
    const idx = Math.min(this.currentHintIndex(), n - 1);
    return `st.${st.id}.h${idx}`;
  }

  // ------------------------------------------------------------ per-frame
  update(gm) {
    const run = this.run;
    if (!run || run.status !== 'playing') return;
    const st = this.stageDef, gh = gm / 60;
    run.elapsedGh += gh;
    // scheduled events with a warning
    for (const ev of st.events || []) {
      if (!run.warned.includes(ev.id) && run.elapsedGh >= ev.at - ev.warn && !run.fired.includes(ev.id)) {
        run.warned.push(ev.id); this.emit('warn', { ev, hours: Math.max(1, Math.round(ev.at - run.elapsedGh)) });
      }
      if (!run.fired.includes(ev.id) && run.elapsedGh >= ev.at) {
        run.fired.push(ev.id); this.events.start(ev.type, ev.dur, ev.id); this.emit('event', { ev, phase: 'start' });
      }
    }
    // track flooding while an event runs; record the needs state at the end of events
    const a = this.events.active;
    if (a) {
      run.evFlood[a.id] = Math.max(run.evFlood[a.id] ?? 0, this.economy.s.flooded);
      const s = this.economy.s;
      if (run.evAtEnd[a.id] === undefined) run.evAtEnd[a.id] = true;
      if (s.pop > 0 && !(s.wsat >= 0.9 && s.fsat >= 0.9)) run.evAtEnd[a.id] = false;
    }
    this.acc += gm;
    if (this.acc < EVAL_MIN) return;
    const dm = this.acc; this.acc = 0;
    this._evaluate(dm / 60);
  }

  _evaluate(gh) {
    const run = this.run, st = this.stageDef, eco = this.economy;
    if (eco.s.pop > 0) run.everPop = true;
    let allDone = true, holdBonus = false;
    for (const o of st.objectives) {
      if (run.done[o.id]) continue;
      const m = this.measure(o);
      if (m.sustain) {
        run.timers[o.id] = m.cond ? (run.timers[o.id] || 0) + gh : 0;
        if (run.timers[o.id] >= o.h) run.done[o.id] = true;
      } else if (m.cond) run.done[o.id] = true;
      // a survived event whose damage limit was exceeded cannot be completed any more
      if (o.type === 'survive' && !o.bonus && this.events.done.includes(o.ev) && !m.cond) return this._finish(false, 'res.fail.flood');
      if (!o.bonus && !run.done[o.id]) allDone = false;
      if (o.bonus && m.sustain && !run.done[o.id] && m.cond) holdBonus = true;
    }
    // V8: when the carried-over city already meets every required goal on arrival, the stage would end before a
    // sustained bonus (e.g. "power balanced for 8 h") could ever accrue. Keep the stage open, up to 14 h in total,
    // while that bonus is currently being met; as soon as it breaks, or completes, the stage ends normally.
    if (allDone && holdBonus && (run.holdGh = (run.holdGh || 0) + gh) < 14) return;
    if (allDone) return this._finish(true);
    // failure: everybody left, or total collapse
    if (run.everPop && eco.s.pop === 0) { run.failTimer += gh; if (run.failTimer > 3) return this._finish(false, 'res.fail.pop'); }
    else if (eco.stability < 6 && eco.s.pop > 0) { run.failTimer += gh; if (run.failTimer > 6) return this._finish(false, 'res.fail.stab'); }
    else run.failTimer = 0;
    this.emit('update');
  }

  _finish(win, reason) {
    const run = this.run, st = this.stageDef, eco = this.economy;
    run.status = win ? 'won' : 'failed';
    this.sim.setRunning(false);
    const days = run.elapsedGh / 24;
    const bonusOk = st.objectives.filter((o) => o.bonus).every((o) => run.done[o.id]);
    let stars = 0;
    if (win) {
      stars = 1;
      if (days <= st.par[0]) stars = 2;
      if (days <= st.par[1] && eco.stability >= st.stab && bonusOk) stars = 3;
    }
    const prev = this.info(st.id);
    const wasDone = this.isCompleted(st.id);
    const before = this.available();
    const result = {
      stageId: st.id, win, reason, stars, days, stability: eco.stability, minStability: eco.stats.minStability,
      pop: eco.s.pop, funds: Math.round(eco.funds), bonusOk, par: st.par, prevBest: prev?.stars || 0, newRewards: [],
    };
    if (win) {
      const rec = prev || { stars: 0, bestDays: null, plays: 0 };
      rec.plays = (rec.plays || 0) + 1;
      rec.stars = Math.max(rec.stars, stars);
      rec.bestDays = rec.bestDays == null ? days : Math.min(rec.bestDays, days);
      rec.bestStability = Math.max(rec.bestStability || 0, Math.round(eco.stability));
      this.progress.stages[st.id] = rec;
      this._saveProgress();
      if (!wasDone) {
        const after = this.available();
        result.newRewards = [...[...after.types].filter((k) => !before.types.has(k)).map((k) => ({ kind: 'type', key: k })), ...[...after.tools].filter((k) => !before.tools.has(k)).map((k) => ({ kind: 'tool', key: k }))];
      }
    }
    run.result = result;
    if (win) this._saveExit(st.id);
    this.save.save(true);
    this.emit('finish', result);
    this.emit('progress');
  }

  // ------------------------------------------------------------ persistence of the run
  serializeRun() {
    if (!this.run) return null;
    const r = this.run;
    return { stageId: r.stageId, status: r.status, elapsedGh: r.elapsedGh, done: r.done, timers: r.timers, fired: r.fired, warned: r.warned, evFlood: r.evFlood, evAtEnd: r.evAtEnd, failTimer: r.failTimer, everPop: r.everPop, base: r.base || { trips: 0 }, sources0: this.sourcesAtStart, win: this.world.buildings.win ? this.world.buildings.win.size : 0, result: r.result || null };
  }
  loadRun(d, ecoData, evData) {
    const st = d && this.stage(d.stageId);
    if (!st) return false;
    this.run = { stageId: d.stageId, status: d.status || 'playing', elapsedGh: d.elapsedGh || 0, done: d.done || {}, timers: d.timers || {}, fired: d.fired || [], warned: d.warned || [], evFlood: d.evFlood || {}, evAtEnd: d.evAtEnd || {}, failTimer: d.failTimer || 0, everPop: !!d.everPop, base: d.base || { trips: 0 }, result: d.result || undefined };
    this.sourcesAtStart = d.sources0 || 1;
    this.world.buildings.setWindow(d.win || 0);   // saves without a window (older versions) open with the whole world
    this.economy.enforce = true;
    this.economy.needs = new Set(st.needs);
    if (ecoData) this.economy.load(ecoData);
    if (evData) this.events.load(evData);
    this._setMode('campaign');
    this.acc = 0; this.carry = true; this.curStage = d.stageId;
    // saves from before checkpoints existed: the world as loaded becomes this stage's entry checkpoint (nothing is discarded)
    if (!this.hasCheckpoint(d.stageId)) this._makeCheckpoint(d.stageId, true);
    this.emit('start', st);
    if (this.run.status !== 'playing') this.emit('finish', this.run.result);
    return true;
  }
}

export { STAGES, BASE_KIT, ECON, TYPES };
