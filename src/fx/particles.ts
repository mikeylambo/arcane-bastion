import * as THREE from "three";

const N = 6000;

/** Additive point-sprite particle pool (CPU-integrated). Recipes in fx/recipes.ts. */
export class Particles {
  private pos = new Float32Array(N * 3); private vel = new Float32Array(N * 3); private col = new Float32Array(N * 4);
  private size = new Float32Array(N); private life = new Float32Array(N); private max = new Float32Array(N); private drag = new Float32Array(N); private grav = new Float32Array(N);
  private cursor = 0;
  readonly points: THREE.Points;
  private geo = new THREE.BufferGeometry();
  private attrSize: THREE.BufferAttribute; private attrCol: THREE.BufferAttribute; private attrPos: THREE.BufferAttribute;
  /** Slow-motion multiplier applied to particle time (Fracture ×0.25). */
  timeScale = 1;

  constructor(parent: THREE.Object3D) {
    this.attrPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.attrCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.attrSize = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute("position", this.attrPos); this.geo.setAttribute("color", this.attrCol); this.geo.setAttribute("size", this.attrSize);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: /* glsl */ `attribute vec4 color; attribute float size; uniform float uScale; varying vec4 vC;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `varying vec4 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard;
        float core = 1.0 - smoothstep(0.0, 0.5, d); gl_FragColor = vec4(vC.rgb * pow(core, 1.6) * vC.a * 2.0, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 12;
    parent.add(this.points);
  }

  setPixelScale(h: number): void { (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = h * 0.9; }

  emit(p: THREE.Vector3, v: THREE.Vector3, color: THREE.Color, size: number, life: number, drag = 2, grav = 0): void {
    const i = this.cursor; this.cursor = (this.cursor + 1) % N;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.col.set([color.r, color.g, color.b, 1], i * 4);
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.drag[i] = drag; this.grav[i] = grav;
  }

  update(dt: number): void {
    const d = dt * this.timeScale;
    const S = this.attrSize.array as Float32Array;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { S[i] = 0; continue; }
      this.life[i] -= d;
      const k = Math.exp(-this.drag[i] * d);
      const j = i * 3;
      this.vel[j] *= k; this.vel[j + 1] = this.vel[j + 1] * k - this.grav[i] * d; this.vel[j + 2] *= k;
      this.pos[j] += this.vel[j] * d; this.pos[j + 1] += this.vel[j + 1] * d; this.pos[j + 2] += this.vel[j + 2] * d;
      const t = Math.max(0, this.life[i] / this.max[i]);
      this.col[i * 4 + 3] = t * t;
      S[i] = this.size[i] * (0.4 + 0.6 * t);
    }
    this.attrPos.needsUpdate = true; this.attrCol.needsUpdate = true; this.attrSize.needsUpdate = true;
  }
}
