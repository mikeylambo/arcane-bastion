import * as THREE from "three";
import { FAMILIES, type FamilyId } from "../data/enemies";
import type { World } from "../sim/types";
import { familyGeometry } from "./geometry";
import { glyphMaterial } from "./threatShader";

const CAP = 420;

interface FamilyMesh { mesh: THREE.InstancedMesh; flash: THREE.InstancedBufferAttribute; spawn: THREE.InstancedBufferAttribute; seed: THREE.InstancedBufferAttribute; mat: THREE.ShaderMaterial }

/** GPU-instanced enemy bodies, one InstancedMesh per family. */
export class ThreatView {
  private fam = new Map<FamilyId, FamilyMesh>();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(); private p = new THREE.Vector3();
  constructor(parent: THREE.Object3D, shared: { uTime: { value: number }; uStasis: { value: number } }) {
    for (const f of Object.values(FAMILIES)) {
      const geo = familyGeometry(f.form);
      const flash = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); flash.setUsage(THREE.DynamicDrawUsage);
      const spawn = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); spawn.setUsage(THREE.DynamicDrawUsage);
      const seed = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); seed.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("aFlash", flash); geo.setAttribute("aSpawn", spawn); geo.setAttribute("aSeed", seed);
      const mat = glyphMaterial(f.color, f.accent, shared, { dark: f.id === "null" });
      const mesh = new THREE.InstancedMesh(geo, mat, CAP);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; mesh.count = 0;
      parent.add(mesh);
      this.fam.set(f.id, { mesh, flash, spawn, seed, mat });
    }
  }

  setPattern(on: boolean): void { for (const f of this.fam.values()) f.mat.uniforms.uPattern.value = on ? 1 : 0; }

  update(w: World, time: number, alpha: number): void {
    for (const f of this.fam.values()) f.mesh.count = 0;
    for (const t of w.threats) {
      if (!t.alive || (t.boss !== "none" && t.boss !== "add")) continue;
      const f = this.fam.get(t.family)!;
      const i = f.mesh.count;
      if (i >= CAP) continue;
      const age = (w.frame - t.spawnFrame + alpha) / 30;
      const spin = time * (t.family === "shard" || t.family === "riftRat" ? 2.2 : 0.8) + t.id;
      this.e.set(spin * 0.7, spin, t.family === "watcher" ? 0 : spin * 0.3);
      if (t.family === "watcher") { this.p.set(t.pos.x, t.pos.y, t.pos.z); this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.p.clone().normalize().negate()); }
      else this.q.setFromEuler(this.e);
      const grow = Math.min(1, age);
      const pulse = t.family === "null" && t.shield ? 1 + Math.sin(time * 6 + t.id) * 0.06 : 1;
      this.s.setScalar(t.radius * 1.8 * (0.3 + 0.7 * grow) * pulse);
      this.p.set(t.pos.x + t.vel.x * alpha / 60, t.pos.y + t.vel.y * alpha / 60, t.pos.z + t.vel.z * alpha / 60);
      this.m.compose(this.p, this.q, this.s);
      f.mesh.setMatrixAt(i, this.m);
      f.flash.setX(i, t.hitFlash / 6);
      f.spawn.setX(i, Math.min(1, age));
      f.seed.setX(i, (t.id % 97) / 97);
      f.mesh.count = i + 1;
    }
    for (const f of this.fam.values()) { f.mesh.instanceMatrix.needsUpdate = true; f.flash.needsUpdate = true; f.spawn.needsUpdate = true; f.seed.needsUpdate = true; }
  }
}
