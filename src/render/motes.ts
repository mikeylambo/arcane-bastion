import * as THREE from "three";
import type { World } from "../sim/types";
import { PAL } from "./palette";

/** Insight motes (gold sparks streaming to Tiff) and hostile bolts with their aim lines. */
export class MoteView {
  private motes: THREE.Points; private mpos = new Float32Array(2000 * 3);
  private bolts: THREE.InstancedMesh;
  private aims = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(PAL.danger).multiplyScalar(1.8), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  private m = new THREE.Matrix4();
  constructor(parent: THREE.Object3D) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.mpos, 3).setUsage(THREE.DynamicDrawUsage));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(PAL.gold).multiplyScalar(2.4), size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    this.bolts = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.danger).multiplyScalar(2.6) }), 200);
    this.bolts.frustumCulled = false;
    parent.add(this.motes, this.bolts, this.aims);
  }
  update(w: World, time: number): void {
    let n = 0;
    for (const m of w.motes) { if (!m.alive || n >= 2000) continue; this.mpos.set([m.pos.x, m.pos.y, m.pos.z], n * 3); n++; }
    this.motes.geometry.setDrawRange(0, n);
    (this.motes.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    let k = 0; const aim: THREE.Vector3[] = [];
    for (const b of w.bolts) {
      if (!b.alive || k >= 200) continue;
      const s = b.wait > 0 ? 0.6 + 0.4 * Math.sin(time * 20) : 1.2;
      this.m.compose(new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(time * 4, time * 3, 0)), new THREE.Vector3(s, s, s));
      this.bolts.setMatrixAt(k++, this.m);
      // Volley lines draw ahead of launch (60 f telegraph).
      if (b.wait > 0) { const p = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z); aim.push(p, p.clone().normalize().multiplyScalar(w.bubbleRadius)); }
    }
    this.bolts.count = k; this.bolts.instanceMatrix.needsUpdate = true;
    this.aims.geometry.setFromPoints(aim);
  }
}
