// Campaign build window marker: a soft glowing wall that follows the terrain along the edge of the
// area the player may build on. Visual only; the rule itself lives in BuildingSystem.setWindow.
import * as THREE from '../vendor/three.module.min.js';
import { CELL, HALF } from './config.js';

function wallTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, 'rgba(255,214,120,0.95)'); grd.addColorStop(0.08, 'rgba(255,200,90,0.55)');
  grd.addColorStop(0.55, 'rgba(255,190,80,0.16)'); grd.addColorStop(1, 'rgba(255,190,80,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class BuildWindowMarker {
  constructor(scene, field) {
    this.scene = scene; this.field = field; this.mesh = null;
    this.tex = wallTexture();
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, toneMapped: false });
  }

  /** win = { c0, c1 } in cells, or null to hide. */
  set(win) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }); this.mesh = null; }
    if (!win) return;
    const x0 = win.c0 * CELL - HALF, x1 = win.c1 * CELL - HALF, H = 10, step = CELL;
    const pos = [], uv = [], idx = [];
    const pts = [];
    for (let x = x0; x < x1; x += step) pts.push([x, x0]);
    for (let z = x0; z < x1; z += step) pts.push([x1, z]);
    for (let x = x1; x > x0; x -= step) pts.push([x, x1]);
    for (let z = x1; z > x0; z -= step) pts.push([x0, z]);
    pts.push(pts[0]);
    let u = 0;
    pts.forEach((p, k) => {
      const y = this.field.heightAt(p[0], p[1]);
      pos.push(p[0], y - 0.4, p[1], p[0], y + H, p[1]);
      uv.push(u, 0, u, 1); u += 0.18;
      if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    // ground band: a bright strip lying on the terrain so the edge also reads from a top-down view
    const bp = [], bi = [];
    pts.forEach((p, k) => {
      const dx = Math.sign(p[0] - (x0 + x1) / 2) * (Math.abs(p[0] - (x0 + x1) / 2) > Math.abs(p[1] - (x0 + x1) / 2) ? 1 : 0);
      const dz = Math.sign(p[1] - (x0 + x1) / 2) * (Math.abs(p[1] - (x0 + x1) / 2) >= Math.abs(p[0] - (x0 + x1) / 2) ? 1 : 0);
      for (const o of [-1.6, 1.6]) { const x = p[0] + dx * o, z = p[1] + dz * o; bp.push(x, this.field.heightAt(x, z) + 0.35, z); }
      if (k > 0) { const a = (k - 1) * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi);
    const band = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    band.frustumCulled = false; band.renderOrder = 5;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.add(band);
    this.mesh.name = 'build-window'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    this.scene.add(this.mesh);
  }
}
