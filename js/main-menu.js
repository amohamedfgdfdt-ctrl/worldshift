// Main menu: cinematic start screen over the live world. It only calls existing systems
// (GameMode, SaveSystem, GraphicsUI, i18n); it adds no game rules and no new save slots.
import { i18n, t } from './i18n.js';
import { SAVE_KEY, CAMPAIGN_SAVE_KEY } from './config.js';
import { PROGRESS_KEY } from './campaign.js';
import { CREDITS, VERSION } from './credits-data.js';

const INTRO_KEY = 'worldshift.terra.intro';   // 'off' = go straight to the menu (a UI preference, not part of any save)
const introOn = () => { try { return localStorage.getItem(INTRO_KEY) !== 'off'; } catch { return true; } };
const setIntro = (on) => { try { localStorage.setItem(INTRO_KEY, on ? 'on' : 'off'); } catch { /* ignore */ } };
const SOUND_KEY = 'worldshift.terra.sound';   // stored preference for the future audio system; the game has no audio yet
const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };
const setSound = (on) => {
  try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  window.WORLDSHIFT_SOUND = { enabled: on };
  try { window.dispatchEvent(new CustomEvent('worldshift:sound', { detail: { enabled: on } })); } catch { /* ignore */ }
};
window.WORLDSHIFT_SOUND = { enabled: soundOn() };
const INTRO_MS = { low: 2600, medium: 5200, high: 5600 };

const MODE_KEY = 'worldshift.terra.mode';
// Android app download: the APK ships inside the site (relative path, works on GitHub Pages sub-paths).
// The button is hidden inside the native app, on iOS, and whenever the file is not actually served (file://, APK bundle).
const APK_URL = 'downloads/worldshift.apk';
const apkRelevant = () => {
  try {
    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return false;
    const ua = navigator.userAgent || '';
    if (/; wv\)|\bwv\b/.test(ua)) return false;
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return false;
    return /^https?:$/.test(location.protocol);
  } catch { return false; }
};
let apkProbe = null;   // resolves to { ok, size } once per page
const probeApk = () => apkProbe || (apkProbe = !apkRelevant() ? Promise.resolve({ ok: false }) : fetch(APK_URL, { method: 'HEAD', cache: 'no-store' })
  .then((r) => ({ ok: r.ok && !/text\/html/.test(r.headers.get('content-type') || ''), size: Number(r.headers.get('content-length')) || 0 }))
  .catch(() => ({ ok: false })));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function readSlot(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    return { savedAt: Number(d.savedAt) || 0 };
  } catch { return null; }
}
function stars() {
  try { const d = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null'); let n = 0; for (const k in (d?.stages || {})) n += d.stages[k].stars || 0; return n; } catch { return 0; }
}

export class MainMenu {
  constructor({ app, world, sim, save, gameMode, gfx, gfxUI, ui }) {
    Object.assign(this, { app, world, sim, save, gameMode, gfx, gfxUI, ui });
    this.el = null; this.open = false; this.view = 'home'; this.ingame = false;
    this._wasRunning = true;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    i18n.on('change', () => { if (this.open) this._render(true); });
    // entering any mode closes the menu first (so every existing flow keeps working unchanged)
    for (const fn of ['enterCampaign', 'enterSandbox']) {
      const orig = gameMode[fn].bind(gameMode);
      gameMode[fn] = (...a) => { this.close(); return orig(...a); };
    }
        document.addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (e.key === 'Escape' && this.view !== 'home') { this._go('home'); e.stopPropagation(); return; }
      if (e.key === 'Escape' && this.ingame) { this.close(); return; }
      if (!this.el.contains(document.activeElement) && !['Tab', 'Enter'].includes(e.key)) e.stopPropagation();
    }, true);
  }

  // ---------------------------------------------------------- saves
  slots() {
    const camp = readSlot(CAMPAIGN_SAVE_KEY), sand = readSlot(SAVE_KEY);
    return { camp, sand };
  }
  continueTarget() {
    const { camp, sand } = this.slots();
    let m = null; try { m = localStorage.getItem(MODE_KEY); } catch { /* ignore */ }
    if (m === 'campaign' && camp) return 'campaign';
    if (m === 'sandbox' && sand) return 'sandbox';
    if (camp && sand) return camp.savedAt >= sand.savedAt ? 'campaign' : 'sandbox';
    return camp ? 'campaign' : sand ? 'sandbox' : null;
  }

  // ---------------------------------------------------------- show / hide
  show({ ingame = false } = {}) {
    if (this.open) return;
    this.ingame = ingame; this.open = true; this.view = 'home';
    this._wasRunning = this.sim.running; this.sim.setRunning(false);
    if (ingame) this.save.save?.(true);
    window.__menuHold = true;   // the static background covers the canvas: skip 3D frames while the menu is open
    this.app.classList.add('in-menu');
    this.el = document.createElement('div'); this.el.id = 'main-menu'; this.el.className = 'mm';
    this.el.innerHTML = '<div class="mm-bg" aria-hidden="true"><img src="assets/menu/bg.webp" alt="" decoding="async"></div><div class="mm-shade"></div>'
      + '<div class="mm-fx" aria-hidden="true"><i class="mm-beam"></i><i class="mm-sun"></i><svg class="mm-bird b1" viewBox="0 0 24 8"><path d="M1 6 Q6 0 12 5 Q18 0 23 6" fill="none" stroke="#2a2118" stroke-width="1.6" stroke-linecap="round"/></svg><svg class="mm-bird b2" viewBox="0 0 24 8"><path d="M1 6 Q6 0 12 5 Q18 0 23 6" fill="none" stroke="#2a2118" stroke-width="1.6" stroke-linecap="round"/></svg><svg class="mm-bird b3" viewBox="0 0 24 8"><path d="M1 6 Q6 0 12 5 Q18 0 23 6" fill="none" stroke="#2a2118" stroke-width="1.6" stroke-linecap="round"/></svg></div>'
      + '<div class="mm-wrap"></div>';
    this.wrap = this.el.querySelector('.mm-wrap');
    this.app.appendChild(this.el);
    this._tier(); this._gfxOff = this.gfx?.on?.('change', () => this._tier());
    this._visHandler = () => { this.el?.classList.toggle('mm-paused', document.hidden); if (document.hidden) this._endIntro(); };
    document.addEventListener('visibilitychange', this._visHandler);
    this._intro = !ingame && !MainMenu._introDone && introOn() && !this.reduced.matches && !new URLSearchParams(location.search).has('nointro');
    MainMenu._introDone = true;
    for (const ev of ['pointerdown', 'wheel', 'touchstart', 'contextmenu']) this.el.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'wheel') e.preventDefault(); }, { passive: false });
    this._render(false);
    if (this._intro) this._startIntro();
  }
  _tier() {
    const p = new URLSearchParams(location.search).get('mmq') || this.gfx?.preset; const q = p === 'low' ? 'low' : (p === 'high' || p === 'ultra') ? 'high' : 'medium';
    this.q = q; if (this.el) { this.el.classList.remove('q-low', 'q-medium', 'q-high'); this.el.classList.add('q-' + q); }
  }
  _startIntro() {
    this.el.classList.add('mm-intro');
    const skip = document.createElement('button'); skip.className = 'mm-skip'; skip.textContent = t('menu.skip'); skip.addEventListener('click', () => this._endIntro());
    this.el.appendChild(skip); this._skipBtn = skip;
    if (!new URLSearchParams(location.search).has('introhold')) this._introTimer = setTimeout(() => this._endIntro(), INTRO_MS[this.q] || 5200);
  }
  _endIntro() {
    if (!this._intro) return;
    this._intro = false; clearTimeout(this._introTimer);
    this.el?.classList.remove('mm-intro'); this._skipBtn?.remove(); this._skipBtn = null;
  }
  close() {
    if (!this.open) return;
    this._endIntro(); this._gfxOff?.(); document.removeEventListener('visibilitychange', this._visHandler);
    this.open = false; window.__menuHold = false;
    this.app.classList.remove('in-menu');
    const el = this.el; this.el = null; el?.remove();
    this.sim.setRunning(this._wasRunning || !this.ingame);
  }

  // ---------------------------------------------------------- views
  _fmt(ts) { try { return new Date(ts).toLocaleDateString(i18n.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } }
  _go(v) {
    this.view = v;
    const body = this.wrap.querySelector('.mm-body'); body.classList.add('out');
    setTimeout(() => { this._render(true); }, 160);
  }
  _render(swap) {
    if (!this.el) return;
    const tgt = this.continueTarget(), { camp, sand } = this.slots();
    const home = this.view === 'home';
    let body = '';
    if (home) {
      const btn = (id, label, sub, cls = '') => `<button class="mm-btn ${cls}" data-act="${id}"><span class="mm-bl">${esc(label)}</span>${sub ? `<span class="mm-bs">${esc(sub)}</span>` : ''}</button>`;
      body = `<nav class="mm-list">`
        + (this.ingame ? btn('resume', t('menu.resume'), '', 'primary') : (tgt ? btn('continue', t('menu.continue'), t('menu.slot.' + (tgt === 'campaign' ? 'campaign' : 'sandbox')), 'primary') : ''))
        + btn('new', t('menu.new'), '', !this.ingame && !tgt ? 'primary' : '')
        + btn('load', t('menu.load'), '', '') + btn('settings', t('menu.settings'), '') + btn('credits', t('menu.credits'), '')
        + `<a class="mm-btn apk" id="mm-apk" href="${APK_URL}" download="WORLDSHIFT.apk" hidden><span class="mm-bl">${esc(t('menu.apk'))}</span><span class="mm-bs" id="mm-apk-s">APK</span></a>`
        + `</nav>`;
    } else if (this.view === 'load') {
      const row = (k, s, extra) => `<button class="mm-slot" data-act="slot-${k}" ${s ? '' : 'disabled'}><b>${esc(t('menu.slot.' + k))}</b><span>${s ? esc([extra, s.savedAt ? t('menu.slot.saved', { d: this._fmt(s.savedAt) }) : ''].filter(Boolean).join(' · ')) : esc(t('menu.slot.empty'))}</span></button>`;
      const st = stars();
      body = this._panel(t('menu.load'), row('campaign', camp, st ? t('menu.slot.stars', { n: i18n.num(st) }) : '') + row('sandbox', sand, ''));
    } else if (this.view === 'settings') {
      body = this._panel(t('menu.settings'),
        `<div class="mm-set"><span>${esc(t('menu.set.lang'))}</span><div class="mm-seg" role="group"><button data-act="lang-en" class="${i18n.lang === 'en' ? 'on' : ''}">English</button><button data-act="lang-ar" class="${i18n.lang === 'ar' ? 'on' : ''}">العربية</button></div></div>`
        + `<div class="mm-set"><span>${esc(t('menu.set.intro'))}</span><div class="mm-seg" role="group"><button data-act="intro-on" class="${introOn() ? 'on' : ''}">${esc(t('menu.on'))}</button><button data-act="intro-off" class="${introOn() ? '' : 'on'}">${esc(t('menu.off'))}</button></div></div>`
        + `<button class="mm-slot" data-act="gfx"><b>${esc(t('menu.set.gfx'))}</b><span>${esc(t('menu.set.gfx.d'))}</span></button>`);
    } else if (this.view === 'credits') {
      const th = CREDITS.thanks.map((m) => `<li><b>${esc(m.name)}</b><span>${esc(m.note)}</span></li>`).join('');
      body = this._panel(t('menu.credits'), `<p class="mm-made">${esc(t('menu.cr.made', { n: CREDITS.author }))}</p><h3>${esc(t('menu.cr.thanks'))}</h3><ul class="mm-cr">${th}</ul>`);
    }
    const saved = (camp || sand) ? `<span class="mm-pill"><i></i>${esc(t('menu.saved'))}</span>` : `<span class="mm-pill dim">${esc(t('menu.nosave'))}</span>`;
    if (swap) this._endIntro();   // any re-render (language, panel) ends the intro so animations never replay
    this.wrap.className = 'mm-wrap' + (swap ? ' noanim' : '');
    this.wrap.innerHTML = `<header class="mm-head"><h1 class="mm-logo"><img class="l-a" src="assets/menu/logo.webp" alt="WORLDSHIFT"><img class="l-b" src="assets/menu/logo.webp" alt="" aria-hidden="true"><span class="mm-sweep" aria-hidden="true"><i></i></span></h1><p class="mm-sr">${esc(t('menu.tagline'))}</p></header>
      <div class="mm-body">${body}</div>
      <footer class="mm-foot"><span class="mm-ver">${esc(t('menu.version', { v: VERSION }))}</span>${saved}<button class="mm-snd" data-act="snd" aria-pressed="${soundOn()}" aria-label="${esc(t('menu.sound'))}: ${esc(soundOn() ? t('menu.on') : t('menu.off'))}" title="${esc(t('menu.sound'))}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${soundOn() ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' : '<path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'}</svg></button><button class="mm-lang" data-act="lang">${esc(t('lang.toggle'))}</button></footer>`;
    this.wrap.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => this._act(b.dataset.act)));
    if (home) probeApk().then((r) => {
      const a = this.wrap?.querySelector('#mm-apk'); if (!a || !r.ok) return;
      if (r.size) a.querySelector('#mm-apk-s').textContent = 'APK · ' + i18n.num(Math.round(r.size / 1048576)) + ' ' + t('menu.apk.mb');
      a.hidden = false;
    });
    this.wrap.querySelector(this.view === 'home' ? '.mm-btn' : '.mm-back, .mm-slot:not([disabled])')?.focus({ preventScroll: true });
  }
  _panel(title, inner) { return `<section class="mm-panel"><h2>${esc(title)}</h2><div class="mm-pbody">${inner}</div><button class="mm-back" data-act="home">${esc(t('menu.back'))}</button></section>`; }

  _act(a) {
    const gm = this.gameMode;
    if (a === 'resume') this.close();
    else if (a === 'continue') { const k = this.continueTarget(); if (k === 'campaign') gm.enterCampaign(); else if (k === 'sandbox') gm.enterSandbox(); }
    else if (a === 'new') { gm.showModeScreen(); }
    else if (a === 'home' || a === 'load' || a === 'settings' || a === 'credits') this._go(a);
    else if (a === 'slot-campaign') gm.enterCampaign();
    else if (a === 'slot-sandbox') gm.enterSandbox();
    else if (a === 'lang') i18n.toggle();
    else if (a === 'lang-en') i18n.set('en');
    else if (a === 'lang-ar') i18n.set('ar');
    else if (a === 'intro-on' || a === 'intro-off') { setIntro(a === 'intro-on'); this._render(true); }
    else if (a === 'snd') { setSound(!soundOn()); this._render(true); }
    else if (a === 'gfx') this.gfxUI.open();
  }
}
