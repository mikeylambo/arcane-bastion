import * as THREE from "three";
import { BOSSES, BOSS_RULES } from "../data/bosses";
import type { World } from "../sim/types";
import { bossGeometry } from "./geometry";
import { PAL } from "./palette";
import { glyphMaterial } from "./threatShader";

const lineMat = (color: string, opacity = 1, mult = 1.8) => new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

/** Boss bodies and their telegraph language. One shader per boss family. */
export class BossView {
  readonly group = new THREE.Group();
  private core: THREE.Mesh | null = null;
  private parts: THREE.InstancedMesh | null = null;
  private partMat: THREE.ShaderMaterial | null = null;
  private links = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(PAL.danger, 0.7));
  private burst: THREE.Mesh;
  private shapes = new THREE.Group();
  private ghost = new THREE.Line(new THREE.BufferGeometry(), lineMat(PAL.danger, 0.55));
  private bossId: string | null = null;
  private flashAttr: THREE.InstancedBufferAttribute | null = null;
  private m = new THREE.Matrix4();

  constructor(private readonly shared: { uTime: { value: number }; uStasis: { value: number } }) {
    this.burst = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 160), new THREE.ShaderMaterial({
      uniforms: { uGaps: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uC: { value: new THREE.Color(PAL.danger) }, uSafe: { value: new THREE.Color(PAL.green) }, uWarn: { value: 0 } },
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: /* glsl */ `uniform vec4 uGaps[12]; uniform vec3 uC; uniform vec3 uSafe; uniform float uWarn; varying vec3 vW;
        void main(){ vec3 d = normalize(vW); float gap = 0.0; for (int i=0;i<12;i++){ if (uGaps[i].w > 0.0) gap = max(gap, smoothstep(uGaps[i].w, uGaps[i].w + 0.02, dot(d, uGaps[i].xyz))); }
          vec3 c = mix(uC * 2.2, uSafe * 1.2, gap); float a = mix(1.0, 0.35, gap) * mix(1.0, 0.5 + 0.5*sin(gl_FragCoord.x*0.0+uWarn*40.0), step(0.001, uWarn));
          gl_FragColor = vec4(c * a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.burst.visible = false;
    this.group.add(this.links, this.burst, this.shapes, this.ghost);
  }

  private setup(w: World): void {
    const b = w.boss!;
    if (this.core) { this.group.remove(this.core); this.core = null; }
    if (this.parts) { this.group.remove(this.parts); this.parts = null; }
    const def = BOSSES[b.id];
    this.core = new THREE.Mesh(bossGeometry(b.id === "serpent" ? "head" : b.id), glyphMaterial(def.color, def.accent, this.shared));
    (this.core.material as THREE.ShaderMaterial).vertexShader = (this.core.material as THREE.ShaderMaterial).vertexShader.replace("modelMatrix * instanceMatrix", "modelMatrix").replace("mat3(instanceMatrix)", "mat3(1.0)");
    const g = this.core.geometry;
    const n = g.attributes.position.count;
    g.setAttribute("aFlash", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aSpawn", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(n).fill(0.3), 1));
    this.group.add(this.core);
    if (b.partIds.length || b.id === "sentryPrime") {
      const geo = bossGeometry(b.id === "serpent" ? "segment" : "node");
      this.flashAttr = new THREE.InstancedBufferAttribute(new Float32Array(32), 1);
      geo.setAttribute("aFlash", this.flashAttr); geo.setAttribute("aSpawn", new THREE.InstancedBufferAttribute(new Float32Array(32).fill(1), 1)); geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(32).map((_, i) => i / 32), 1));
      this.partMat = glyphMaterial(b.id === "serpent" ? "#65e8ff" : "#c9a6ff", b.id === "serpent" ? "#ffffff" : PAL.danger, this.shared);
      this.parts = new THREE.InstancedMesh(geo, this.partMat, 32); this.parts.frustumCulled = false;
      this.group.add(this.parts);
    }
    this.bossId = b.id;
  }

  update(w: World, time: number): void {
    const b = w.boss;
    if (!b) { this.group.visible = false; this.bossId = null; return; }
    this.group.visible = true;
    if (this.bossId !== b.id || !this.core) this.setup(w);
    const c = w.threats.find((t) => t.id === b.threatId);
    if (!c || !this.core) return;
    this.core.visible = c.alive;
    this.core.position.set(c.pos.x, c.pos.y, c.pos.z);
    const size = c.radius * (b.id === "serpent" ? 1.1 : 1.15);
    this.core.scale.setScalar(size * (1 + (b.id === "compounder" ? b.stacks * 0.06 : 0)));
    this.core.rotation.set(time * 0.3, time * 0.5, 0);
    if (b.id === "serpent") this.core.lookAt(b.ghost[0] ? new THREE.Vector3(b.ghost[0].x, b.ghost[0].y, b.ghost[0].z) : new THREE.Vector3());
    (this.core.geometry.attributes.aFlash as THREE.BufferAttribute).array.fill(Math.min(1, c.hitFlash / 4) * (c.immune ? 0.3 : 1));
    (this.core.geometry.attributes.aFlash as THREE.BufferAttribute).needsUpdate = true;
    // Parts: Sentry Prime nodes (shield links to the core) or the serpent's body.
    const linkPts: THREE.Vector3[] = [];
    if (this.parts) {
      let k = 0;
      for (const id of b.partIds) {
        const p = w.threats.find((t) => t.id === id);
        if (!p || !p.alive) continue;
        const s = b.id === "serpent" ? p.radius * 1.3 : 0.42;
        this.m.compose(new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(time + k, time * 0.7, 0)), new THREE.Vector3(s, s, s));
        this.parts.setMatrixAt(k, this.m);
        this.flashAttr!.setX(k, p.hitFlash / 6);
        if (b.id === "sentryPrime") linkPts.push(new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z), this.core.position.clone());
        k++;
      }
      this.parts.count = k; this.parts.instanceMatrix.needsUpdate = true; this.flashAttr!.needsUpdate = true;
    }
    this.links.geometry.setFromPoints(linkPts);
    (this.links.material as THREE.LineBasicMaterial).opacity = 0.4 + 0.3 * Math.sin(time * 8);
    // Compound Burst ring: telegraphed 90 f ahead with its safe gaps; wards in its plane open more.
    if (b.id === "compounder" && (b.burstWarn > 0 || b.burstRadius > 0)) {
      this.burst.visible = true;
      const r = b.burstRadius > 0 ? b.burstRadius : 11;
      this.burst.scale.setScalar(r);
      this.burst.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(b.burstAxis.x, b.burstAxis.y, b.burstAxis.z));
      const gaps = (this.burst.material as THREE.ShaderMaterial).uniforms.uGaps.value as THREE.Vector4[];
      const cosGap = Math.cos((BOSS_RULES.compounder.gapHalfDeg * Math.PI) / 180), cosWard = Math.cos((BOSS_RULES.compounder.wardGapHalfDeg * Math.PI) / 180);
      const wardsInPlane = w.wards.filter((wd) => Math.abs(wd.normal.x * b.burstAxis.x + wd.normal.y * b.burstAxis.y + wd.normal.z * b.burstAxis.z) < Math.sin((24 * Math.PI) / 180));
      for (let i = 0; i < 12; i++) {
        const g = i < b.burstGaps.length ? b.burstGaps[i] : wardsInPlane[i - b.burstGaps.length]?.normal;
        if (g) gaps[i].set(g.x, g.y, g.z, i < b.burstGaps.length ? cosGap : cosWard); else gaps[i].w = 0;
      }
      (this.burst.material as THREE.ShaderMaterial).uniforms.uWarn.value = b.burstWarn > 0 ? time : 0;
    } else this.burst.visible = false;
    // Geometry Warden: shapes drawn over 90 f on the shell.
    if (b.id === "warden") {
      this.shapes.clear();
      for (const s of b.shapes) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < s.points.length - 1; i++) {
          const a = new THREE.Vector3(s.points[i].x, s.points[i].y, s.points[i].z), c2 = new THREE.Vector3(s.points[i + 1].x, s.points[i + 1].y, s.points[i + 1].z);
          for (let k = 0; k <= 16; k++) pts.push(a.clone().lerp(c2, k / 16).normalize().multiplyScalar(s.radius));
        }
        const n = Math.max(2, Math.floor(pts.length * s.drawn));
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.slice(0, n)), lineMat(s.drawn < 1 ? PAL.gold : PAL.danger, 0.95, 2.4));
        this.shapes.add(line);
        const halo = new THREE.Line(line.geometry, lineMat(PAL.danger, 0.25, 1.2)); halo.scale.setScalar(1.02); this.shapes.add(halo);
      }
    } else if (this.shapes.children.length) this.shapes.clear();
    // Serpent: ghost of the coil path 90 f ahead.
    if (b.id === "serpent" && b.ghost.length) { this.ghost.visible = true; this.ghost.geometry.setFromPoints([this.core.position.clone(), ...b.ghost.map((p) => new THREE.Vector3(p.x, p.y, p.z))]); }
    else this.ghost.visible = false;
  }
}
