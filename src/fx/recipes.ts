import * as THREE from "three";
import { PAL } from "../render/palette";
import { Particles } from "./particles";

interface Shell { mesh: THREE.Mesh; age: number; life: number; from: number; to: number; fade: number }

/**
 * FX Lab recipes (GDD §11): beam (render/beams.ts), burst, field, sigil, shatter.
 * Presentation only: driven by sim events, never the other way round.
 */
export class FxRecipes {
  readonly particles: Particles;
  private shells: Shell[] = [];
  private shellGeo = new THREE.SphereGeometry(1, 32, 20);
  private ringGeo = new THREE.RingGeometry(0.9, 1, 64);
  flashes = 1;
  constructor(private readonly parent: THREE.Object3D) { this.particles = new Particles(parent); }

  private rnd = () => Math.random() * 2 - 1;

  /** burst: kill pop + Insight sparks. */
  burst(p: THREE.Vector3, color: string, count = 14, speed = 2.6, size = 0.09): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(this.rnd(), this.rnd(), this.rnd()).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      this.particles.emit(p, v, i % 3 === 0 ? new THREE.Color(PAL.goldHot) : c, size * (0.6 + Math.random()), 0.35 + Math.random() * 0.35, 3.2);
    }
  }

  /** Hop spark on a struck target. */
  spark(p: THREE.Vector3, hop: number): void {
    const c = new THREE.Color(PAL.gold).lerp(new THREE.Color("#ffffff"), Math.min(1, hop * 0.15));
    for (let i = 0; i < 5; i++) this.particles.emit(p, new THREE.Vector3(this.rnd(), this.rnd(), this.rnd()).multiplyScalar(3), c, 0.06, 0.18, 6);
  }

  /** field: an expanding translucent shell (Nova, Gravity Well, Compound Burst). */
  field(p: THREE.Vector3, radius: number, color: string, life = 0.45, from = 0.2, fade = 0.55): void {
    const m = new THREE.Mesh(this.shellGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), transparent: true, opacity: fade, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
    m.position.copy(p); m.scale.setScalar(radius * from);
    this.parent.add(m);
    this.shells.push({ mesh: m, age: 0, life, from: radius * from, to: radius, fade });
  }

  /** sigil: a flat ring ripple facing the given normal. */
  sigil(p: THREE.Vector3, normal: THREE.Vector3, color: string, radius = 1.2, life = 0.5): void {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    this.parent.add(m);
    this.shells.push({ mesh: m, age: 0, life, from: 0.1, to: radius, fade: 0.9 });
  }

  /** shatter: the bubble breaks into glass shards (Fracture, death). */
  shatter(radius: number, color = "#f3eaff", count = 700): void {
    const c = new THREE.Color(color); const v = new THREE.Color(PAL.violet);
    for (let i = 0; i < count; i++) {
      const n = new THREE.Vector3(this.rnd(), this.rnd(), this.rnd()).normalize();
      const p = n.clone().multiplyScalar(radius);
      const vel = n.clone().multiplyScalar(2 + Math.random() * 6).add(new THREE.Vector3(this.rnd(), this.rnd(), this.rnd()).multiplyScalar(1.2));
      this.particles.emit(p, vel, i % 4 === 0 ? v : c, 0.05 + Math.random() * 0.1, 1.6 + Math.random() * 1.6, 0.6, 0.4);
    }
  }

  /** Dissolve puff for a threat that touched the bubble. */
  dissolve(p: THREE.Vector3): void { this.burst(p, PAL.danger, 10, 1.4, 0.07); }

  update(dt: number): void {
    this.particles.update(dt);
    for (const s of this.shells) {
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      s.mesh.scale.setScalar(s.from + (s.to - s.from) * (1 - Math.pow(1 - t, 3)));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = s.fade * (1 - t) * this.flashes;
      if (t >= 1) { this.parent.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); }
    }
    this.shells = this.shells.filter((s) => s.age < s.life);
  }
}
