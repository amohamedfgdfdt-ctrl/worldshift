// Optional frame-time overlay (OFF by default). Reads the existing perf monitor; adds a long-task counter.
// Toggle: Graphics settings > "Show FPS / frame-time overlay", or open the game with ?fps=1.
const LS = 'worldshift.terra.fpshud';
export function initFpsHud(perf, world) {
  const el = document.createElement('div');
  el.id = 'fps-hud'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  const lt = []; // [time, duration] of long tasks (>50 ms) in the last 10 s
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) lt.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch { /* not supported */ }
  let timer = 0, on = false;
  const draw = () => {
    const now = performance.now();
    while (lt.length && now - lt[0][0] > 10000) lt.shift();
    const tbt = lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
    const res = Math.round(world.pixelRatio() / Math.min(devicePixelRatio || 1, 2) * 100);
    el.textContent = `${perf.fps.toFixed(0)} fps  ${perf.frameMs.toFixed(1)} ms  worst ${perf.worstMs.toFixed(0)} ms\n3D ${perf.renderMs.toFixed(1)} ms  res ${res}%  ${world.gfxPresetLabel || ''}\nlong tasks 10s: ${lt.length}  blocked ${tbt.toFixed(0)} ms`;
  };
  const api = {
    get on() { return on; },
    set(v) {
      on = !!v; el.hidden = !on; try { localStorage.setItem(LS, on ? '1' : '0'); } catch { /* ignore */ }
      clearInterval(timer); if (on) { draw(); timer = setInterval(draw, 500); }
    },
  };
  let start = false;
  try { start = localStorage.getItem(LS) === '1' || new URLSearchParams(location.search).get('fps') === '1'; } catch { /* ignore */ }
  if (start) api.set(true);
  return api;
}
