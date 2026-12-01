// Rain / storm layer: camera-facing thin quads (GL lines are always 1 px, invisible on a
// high-DPI phone). Size scales with camera distance so the rain reads at every zoom.
// Intensity 0 hides it completely (no cost).
import * as THREE from '../vendor/three.module.min.js';

const COUNT = 2600, AREA = 130, TOP = 46;

export class Rain {
  constructor(scene) {
    this._x = new Float32Array(COUNT); this._y = new Float32Array(COUNT);
    this._z = new Float32Array(COUNT); this._vy = new Float32Array(COUNT);
    this._rank = new Float32Array(COUNT); // drop i shows only when intensity > rank
    for (let i = 0; i < COUNT; i++) {
      this._x[i] = (Math.random() * 2 - 1) * AREA;
      this._y[i] = Math.random() * TOP;
      this._z[i] = (Math.random() * 2 - 1) * AREA;
      this._vy[i] = 34 + Math.random() * 18;
      this._rank[i] = i / COUNT;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 4 * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(COUNT * 4 * 2), 2));
    const idx = new Uint16Array(COUNT * 6), uv = g.attributes.uv.array;
    for (let i = 0; i < COUNT; i++) {
      const v = i * 4;
      idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    // soft-edged streak: fades along its length and across its width
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uOp: { value: 0 }, uCol: { value: new THREE.Color(0xd4e6f7) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uOp; uniform vec3 uCol; void main(){ float a=(1.0-abs(vUv.x*2.0-1.0)); a=a*smoothstep(0.0,0.25,vUv.y)*(1.0-0.35*vUv.y); gl_FragColor=vec4(uCol,a*uOp); }',
    });
    this.lines = new THREE.Mesh(g, this.mat);
    this.lines.frustumCulled = false; this.lines.renderOrder = 6; this.lines.visible = false;
    scene.add(this.lines);
    this.intensity = 0;
  }

  /** intensity 0..1.3 (0 = hidden), focus = camera target, wind 0..~1.6, camera = THREE.Camera, dist = camera distance */
  update(dt, intensity, focus, wind = 0, camera = null, dist = 150) {
    if (!this.lines.visible && intensity > 0) this.intensity = Math.max(this.intensity, 0.45);
    this.intensity += (intensity - this.intensity) * Math.min(1, dt * 4);
    if (this.intensity < 0.02) { this.lines.visible = false; return; }
    this.lines.visible = true;
    const it = Math.min(1.3, this.intensity);
    this.mat.uniforms.uOp.value = Math.min(0.85, 0.45 + 0.3 * it);
    this.lines.position.set(focus.x, 0, focus.z);
    // horizontal "right" vector of the camera, so each ribbon faces the viewer
    let rx = 1, rz = 0;
    if (camera) { const e = camera.matrixWorld.elements; rx = e[0]; rz = e[2]; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; }
    const scale = Math.max(0.8, dist / 90);
    const hw = 0.16 * scale, len = (3.2 + it * 2.2) * scale;
    const shown = Math.min(1, 0.35 + it * 0.65);
    const arr = this.lines.geometry.attributes.position.array;
    const drift = wind * 9, groundY = focus.y;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 12;
      if (this._rank[i] > shown) { arr.fill(0, k, k + 12); continue; }
      this._y[i] -= this._vy[i] * dt;
      this._x[i] += drift * dt;
      if (this._y[i] < groundY - 4) {
        this._y[i] = groundY + TOP * (0.55 + Math.random() * 0.45);
        this._x[i] = (Math.random() * 2 - 1) * AREA;
        this._z[i] = (Math.random() * 2 - 1) * AREA;
      }
      if (this._x[i] > AREA) this._x[i] -= AREA * 2;
      const x = this._x[i], y = this._y[i], z = this._z[i], tx = x - drift * 0.05 * scale;
      // bottom (uv.y 0) then top (uv.y 1)
      arr[k] = x - rx * hw; arr[k + 1] = y; arr[k + 2] = z - rz * hw;
      arr[k + 3] = x + rx * hw; arr[k + 4] = y; arr[k + 5] = z + rz * hw;
      arr[k + 6] = tx - rx * hw; arr[k + 7] = y + len; arr[k + 8] = z - rz * hw;
      arr[k + 9] = tx + rx * hw; arr[k + 10] = y + len; arr[k + 11] = z + rz * hw;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
