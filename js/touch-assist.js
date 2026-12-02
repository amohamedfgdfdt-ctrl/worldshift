// Touch assist: makes taps on buttons reliable on real phones.
// Why: the browser only fires `click` if the finger stays inside its slop region, is released before a
// long-press timeout, and the pressed element is still in the DOM. On a busy 3D page any of those can
// fail, so users have to tap many times. Here a tap is decided on pointerup (finger moved < 14 px,
// pressed < 1.2 s), the button gets a pressed look on pointerdown, and the matching native click is
// swallowed so a tap never fires twice. Mouse input is untouched.
const SEL = 'button, [role="button"], a[href], .btn, .rail-btn, .mm-btn, .mm-slot, .stage-card, .card[data-key], summary';
const MOVE = 14, MAX_MS = 1200, DEDUPE_MS = 700;
let down = null, lastSynth = 0, lastEl = null;

const target = (e) => { const t = e.target; return t && t.closest ? t.closest(SEL) : null; };
const usable = (el) => el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]');

window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || !e.isPrimary) return;
  const el = target(e);
  if (!usable(el) || el.matches('input,select,textarea')) { down = null; return; }
  down = { el, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false };
  el.classList.add('pressed');
}, true);

window.addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > MOVE && !down.moved) { down.moved = true; down.el.classList.remove('pressed'); }
}, true);

const clear = () => { if (down) down.el.classList.remove('pressed'); down = null; };
window.addEventListener('pointercancel', (e) => { if (down && e.pointerId === down.id) clear(); }, true);

window.addEventListener('pointerup', (e) => {
  if (!down || e.pointerId !== down.id) return;
  const d = down; clear();
  if (d.moved || e.timeStamp - d.t > MAX_MS) return;
  let el = d.el;
  // the button may have been re-rendered between press and release: fall back to what is under the finger
  if (!el.isConnected) { const u = document.elementFromPoint(e.clientX, e.clientY); el = u && u.closest ? u.closest(SEL) : null; }
  else {
    // The element under the finger can differ from the pressed one only because the pressed look (scale) or an
    // animation moved it. The finger did not move (checked above), so this is still a tap on `el`: do not drop it.
    const u = document.elementFromPoint(e.clientX, e.clientY);
    if (u && !el.contains(u)) { const alt = u.closest ? u.closest(SEL) : null; if (alt && alt !== el && !el.isConnected) el = alt; }
  }
  if (!usable(el)) return;
  lastSynth = performance.now(); lastEl = el;
  el.click();
}, true);

// swallow the browser's own click that follows a tap we already handled
window.addEventListener('click', (e) => {
  if (!e.isTrusted) return;
  if (lastEl && performance.now() - lastSynth < DEDUPE_MS && (lastEl.contains(e.target) || e.target.contains?.(lastEl))) {
    e.stopImmediatePropagation(); e.preventDefault(); lastEl = null;
  }
}, true);
