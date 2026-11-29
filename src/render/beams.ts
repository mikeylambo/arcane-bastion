import * as THREE from "three";
import { FEEL } from "../data/feel";
import type { Segment, World } from "../sim/types";
import { PAL } from "./palette";

const MAX_QUADS = 9000;
const COLORS: Record<Segment["kind"], THREE.Color> = {
  chain: new THREE.Color(PAL.gold), lance: new THREE.Color("#ffe9a8"), nova: new THREE.Color("#ffb36b"), gravity: new THREE.Color("#c78bff"),
  fizzle: new THREE.Color("#a58a5a"), echo: new THREE.Color(PAL.green), watcher: new THREE.Color(PAL.danger), blocked: new THREE.Color(PAL.danger)
};

/**
 * Beam ribbons: jagged camera-facing strips, white core + gold halo, drawn on over 3 f and held as an 18 f
 * traced-path afterimage (Game Feel Bible). One dynamic buffer, additive.
 */
export class BeamView {
  private geo = new THREE.BufferGeometry();
  private pos = new Float32Array(MAX_QUADS * 4 * 3);
  private uv = new Float32Array(MAX_QUADS * 4 * 2);
  private col = new Float32Array(MAX_QUADS * 4 * 4);
  private idx = new Uint32Array(MAX_QUADS * 6);
  private quads = 0;
  readonly mesh: THREE.Mesh;
  /** Override for the spell origin (Tiff's cube). */
  origin = new THREE.Vector3(0, 0.15, 0);
  scale = 1;

  constructor(parent: THREE.Object3D) {
    for (let i = 0; i < MAX_QUADS; i++) { const v = i * 4, o = i * 6; this.idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], o); }
    this.geo.setIndex(new THREE.BufferAttribute(this.idx, 1));
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      vertexShader: "attribute vec4 color; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: /* glsl */ `varying vec2 vUv; varying vec4 vC;
        void main(){ float d = abs(vUv.y * 2.0 - 1.0);
          float core = 1.0 - smoothstep(0.0, 0.16, d); float halo = pow(1.0 - d, 2.2);
          vec3 c = vec3(1.0) * core * 2.6 + vC.rgb * halo * 1.9;
          gl_FragColor = vec4(c * vC.a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    parent.add(this.mesh);
  }

  update(w: World, camera: THREE.Camera, alpha: number, overflow: boolean): void {
    this.quads = 0;
    const camPos = camera.position;
    const now = w.frame + alpha;
    for (let si = 0; si < w.segments.length; si++) {
      const s = w.segments[si];
      const age = now - s.frame;
      if (age > FEEL.hop.afterimageFrames || age < 0) continue;
      const draw = Math.min(1, (age + 1) / FEEL.hop.drawFrames);
      const fade = age <= 2 ? 1 : Math.pow(1 - (age - 2) / (FEEL.hop.afterimageFrames - 2), 1.6);
      const a = (s.a.x === 0 && s.a.z === 0 && Math.abs(s.a.y - 0.15) < 1e-6) ? this.origin : new THREE.Vector3(s.a.x, s.a.y, s.a.z);
      const b = new THREE.Vector3(s.b.x, s.b.y, s.b.z);
      const c = COLORS[s.kind];
      const width = (s.kind === "lance" ? 0.14 : s.kind === "fizzle" ? 0.05 : s.kind === "watcher" ? 0.06 : 0.1) * (s.amp ? 1.6 : 1) * (overflow ? 1.3 : 1) * (age <= 2 ? 1.25 : 0.8);
      const jag = s.kind === "lance" ? 0 : s.kind === "fizzle" ? 0.3 : 0.22;
      const steps = Math.max(2, Math.min(14, Math.round(a.distanceTo(b) * 2)));
      // Deterministic per-segment jitter; it shimmers only while fresh.
      const seed = (si * 7.13 + s.frame * 1.97) % 1000;
      const flick = age <= 3 ? Math.floor(now * 0.5) : 0;
      let prev = a.clone();
      const len = draw;
      for (let i = 1; i <= steps; i++) {
        const t = (i / steps) * len;
        const p = a.clone().lerp(b, t);
        if (i < steps || len < 1) {
          const n1 = Math.sin(seed + i * 12.9898 + flick * 3.1) * 43758.5453;
          const n2 = Math.sin(seed + i * 78.233 + flick * 1.7) * 12345.6789;
          const env = Math.sin((i / steps) * Math.PI);
          p.x += (n1 - Math.floor(n1) - 0.5) * jag * env; p.y += (n2 - Math.floor(n2) - 0.5) * jag * env; p.z += ((n1 + n2) % 1 - 0.5) * jag * env * 0.6;
        }
        this.quad(prev, p, camPos, width, c, fade * (s.kind === "fizzle" ? 0.5 : 1));
        prev = p;
      }
    }
    this.geo.setDrawRange(0, this.quads * 6);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  private quad(a: THREE.Vector3, b: THREE.Vector3, cam: THREE.Vector3, w: number, c: THREE.Color, alpha: number): void {
    if (this.quads >= MAX_QUADS) return;
    const dir = b.clone().sub(a); const mid = a.clone().add(b).multiplyScalar(0.5);
    const side = dir.clone().cross(mid.clone().sub(cam)).normalize().multiplyScalar(w);
    const i = this.quads++;
    const P = this.pos, U = this.uv, C = this.col;
    const v = i * 4;
    P.set([a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z, b.x - side.x, b.y - side.y, b.z - side.z, b.x + side.x, b.y + side.y, b.z + side.z], v * 3);
    U.set([0, 0, 0, 1, 1, 0, 1, 1], v * 2);
    for (let k = 0; k < 4; k++) C.set([c.r, c.g, c.b, alpha], (v + k) * 4);
  }
}
