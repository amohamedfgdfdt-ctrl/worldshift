// Visible water sources: a stone ring, a gently pulsing water jet and three expanding ripple rings.
// Purely visual (reads water.sources, never changes the simulation). Transform/opacity animation only.
import * as THREE from '../vendor/three.module.min.js';
import { CELL, VERTS, HALF } from './config.js';

export class SourceMarkers {
  constructor(scene, water, field) {
    this.water = water; this.field = field; this.scene = scene;
    this.group = new THREE.Group(); this.group.name = 'sourceMarkers'; scene.add(this.group);
    this.items = new Map(); // id -> { g, jet, ripples[] }
    this._sig = '';
    this.ringGeo = new THREE.TorusGeometry(2.6, 0.55, 8, 20); this.ringGeo.rotateX(Math.PI / 2);
    this.jetGeo = new THREE.CylinderGeometry(0.35, 1.0, 1, 10, 1, true); this.jetGeo.translate(0, 0.5, 0);
    this.rippleGeo = new THREE.RingGeometry(0.85, 1.0, 28); this.rippleGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshStandardMaterial({ color: 0x8a9a8d, roughness: 0.9, metalness: 0 });
    this.jetMat = new THREE.MeshBasicMaterial({ color: 0xbfe9f2, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: true });
  }

  _make(s) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.position.y = 0.2; g.add(ring);
    const jet = new THREE.Mesh(this.jetGeo, this.jetMat); jet.position.y = 0.1; g.add(jet);
    const ripples = [];
    for (let r = 0; r < 3; r++) {
      const m = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0, depthWrite: false, fog: true });
      const mesh = new THREE.Mesh(this.rippleGeo, m); mesh.position.y = 0.12; mesh.renderOrder = 5; g.add(mesh); ripples.push(mesh);
    }
    this.group.add(g);
    return { g, jet, ripples, s };
  }

  update(t) {
    const w = this.water, srcs = w.sources;
    const sig = srcs.map((s) => s.id).join(',');
    if (sig !== this._sig) {
      this._sig = sig;
      for (const [id, it] of this.items) if (!srcs.find((s) => s.id === id)) { this.group.remove(it.g); for (const r of it.ripples) r.material.dispose(); this.items.delete(id); }
      for (const s of srcs) if (!this.items.has(s.id)) this.items.set(s.id, this._make(s));
    }
    const on = w.params.sourcesEnabled;
    for (const s of srcs) {
      const it = this.items.get(s.id); if (!it) continue;
      const k = s.j * VERTS + s.i;
      const y = this.field.h[k] + (w.depth[k] || 0);
      it.g.position.set(s.i * CELL - HALF, y, s.j * CELL - HALF);
      const strength = on ? Math.min(1.6, Math.max(0.5, Math.sqrt(s.rate * w.params.sourceRate / 8))) : 0;
      it.jet.visible = on;
      const pulse = 1 + Math.sin(t * 5.1 + s.id) * 0.08 + Math.sin(t * 11.3 + s.id * 2) * 0.04;
      it.jet.scale.set(0.9 * strength, 3.2 * strength * pulse, 0.9 * strength);
      for (let r = 0; r < 3; r++) {
        const ph = ((t * 0.55 * (0.6 + 0.4 * strength) + r / 3) % 1);
        const m = it.ripples[r];
        m.visible = on;
        const sc = 2.4 + ph * 11 * strength;
        m.scale.set(sc, 1, sc);
        m.material.opacity = (1 - ph) * (1 - ph) * 0.55;
      }
    }
  }
}
