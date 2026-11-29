import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "../platform/assets";
import { PAL } from "./palette";
import { toon } from "./toon";

export type TiffPose = "idle" | "cast" | "stasis" | "hit" | "overflow" | "fracture" | "death" | "victory";

/**
 * Tiff. Loads the Meshy GLB through assets/manifest.json when present; otherwise builds the procedural
 * stand-in (capsule + cloak cone + cube, styled to the reference sheet palette). Same API either way.
 */
export class TiffView {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private hips = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group();
  private cape!: THREE.Mesh;
  readonly cube = new THREE.Group();
  private cubeCore!: THREE.Mesh;
  private cubeEdges!: THREE.LineSegments;
  private pose: TiffPose = "idle"; private poseT = 0;
  private castT = 0; private castSide = 0;
  private hitT = 0;
  standing = 0;
  private mixer: THREE.AnimationMixer | null = null;
  private clips = new Map<string, THREE.AnimationAction>();
  usingModel = false;
  dissolve = 0;

  constructor(private readonly shared: { uStasis: { value: number }; uTime: { value: number } }) {
    this.buildStandIn();
    this.root.add(this.cube);
    this.buildCube();
  }

  /** Try the GLB from the manifest; a missing or broken file keeps the stand-in with a console warning. */
  async loadModel(modelPath: string | undefined, anims: Record<string, string | undefined>): Promise<void> {
    if (!modelPath) return;
    try {
      const gltf = await new GLTFLoader().loadAsync(assetUrl(modelPath));
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model); const h = box.max.y - box.min.y || 1;
      model.scale.setScalar(1.6 / h); model.position.y = -0.8;
      model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const src = m.material as THREE.MeshStandardMaterial; m.material = toon("#" + (src.color?.getHexString() ?? "ffffff"), this.shared); if (src.map) (m.material as THREE.MeshToonMaterial).map = src.map; } });
      this.body.visible = false;
      this.root.add(model);
      this.mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) this.clips.set(clip.name.toLowerCase(), this.mixer.clipAction(clip));
      for (const [key, file] of Object.entries(anims)) {
        if (!file) continue;
        try { const a = await new GLTFLoader().loadAsync(assetUrl(file)); if (a.animations[0]) this.clips.set(key, this.mixer.clipAction(a.animations[0])); }
        catch { console.warn(`[assets] Tiff animation ${key} failed to load; using procedural motion.`); }
      }
      this.clips.get("idle")?.play();
      this.usingModel = true;
    } catch {
      console.warn("[assets] Tiff model failed to load; using the procedural stand-in.");
    }
  }

  private buildStandIn(): void {
    const s = this.shared;
    const robe = toon("#4a2392", s, { rim: "#c79bff" });
    const robeDark = toon("#1d1238", s, { rim: "#7a5bd6" });
    const skin = toon("#f2cdb0", s, { rim: "#ffd9f0", rimPower: 3.2 });
    const hair = toon("#e9c47a", s, { rim: "#fff1c2", rimPower: 2.2 });
    const gold = toon("#d8a948", s, { emissive: "#6b4a10", emissiveIntensity: 0.6, rim: "#fff2c4" });
    const boot = toon("#5a3a24", s, { rim: "#d8a948" });
    const trim = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.gold).multiplyScalar(1.6) });
    this.root.add(this.body);
    this.body.add(this.hips);
    // Torso + robe.
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.38, 6, 16), robeDark); torso.position.y = 0.2; this.hips.add(torso);
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 0.56, 20, 1, true), robe); coat.position.y = 0.02; this.hips.add(coat);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.01, 6, 40), trim); hem.rotation.x = Math.PI / 2; hem.position.y = -0.26; this.hips.add(hem);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 32), boot); belt.rotation.x = Math.PI / 2; belt.position.y = 0.12; this.hips.add(belt);
    const brooch = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 20), gold); brooch.position.set(0, 0.47, 0.15); this.hips.add(brooch);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), gold); pendant.position.set(0, 0.33, 0.17); pendant.scale.y = 1.5; this.hips.add(pendant);
    // Cape: a wide flared cone open at the front.
    const capeGeo = new THREE.CylinderGeometry(0.22, 0.5, 1.0, 28, 6, true, Math.PI * 0.22, Math.PI * 1.56);
    const pos = capeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const x = pos.getX(i); pos.setX(i, x * (1 + Math.max(0, -y) * 0.15)); }
    capeGeo.computeVertexNormals();
    const capeMat = toon("#3d1f7a", s, { rim: "#b98bff", rimPower: 3 }); capeMat.side = THREE.DoubleSide;
    this.cape = new THREE.Mesh(capeGeo, capeMat); this.cape.position.set(0, 0.0, -0.02); this.hips.add(this.cape);
    const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.01, 6, 48, Math.PI * 1.56), trim); capeTrim.rotation.set(Math.PI / 2, 0, Math.PI * 0.68); capeTrim.position.y = -0.5; this.hips.add(capeTrim);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 24, Math.PI * 1.3), robe); collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); collar.position.y = 0.48; this.hips.add(collar);
    // Head.
    this.head.position.y = 0.66; this.hips.add(this.head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), skin); face.scale.set(0.95, 1.08, 0.98); this.head.add(face);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hair); hairCap.position.y = 0.025; hairCap.rotation.x = -0.25; this.head.add(hairCap);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 1.5 + Math.PI * 0.25;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), hair);
      curl.position.set(Math.sin(a) * 0.13, -0.06 - (i % 3) * 0.035, Math.cos(a) * 0.11 - 0.02); curl.scale.set(1, 1.5, 1); this.head.add(curl);
    }
    const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2a0").multiplyScalar(1.2) });
    for (const x of [-0.05, 0.05]) { const lens = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 20), lensMat); lens.position.set(x, 0.0, 0.12); this.head.add(lens); }
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#57ff91").multiplyScalar(0.8) });
    for (const x of [-0.05, 0.05]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeMat); eye.position.set(x, 0.0, 0.118); this.head.add(eye); }
    // Arms (shoulder pivots).
    const sleeve = toon("#4a2392", s, { rim: "#c79bff" });
    for (const [arm, side] of [[this.armL, 1], [this.armR, -1]] as const) {
      arm.position.set(0.21 * side, 0.44, 0); this.hips.add(arm);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 0.36, 12), sleeve); upper.position.y = -0.18; arm.add(upper);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 6, 20), trim); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.36; arm.add(cuff);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin); hand.position.y = -0.41; hand.scale.set(1, 1.3, 0.7); arm.add(hand);
    }
    // Legs + boots (cross-legged in acts 1–2, standing later).
    for (const [leg, side] of [[this.legL, 1], [this.legR, -1]] as const) {
      leg.position.set(0.09 * side, -0.24, 0.02); this.hips.add(leg);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 4, 10), toon("#3a2a3a", s, { rim: "#b98bff" })); thigh.position.y = -0.2; leg.add(thigh);
      const bootM = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.22, 4, 10), boot); bootM.position.y = -0.48; leg.add(bootM);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16), gold); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.36; leg.add(cuff);
    }
  }

  private buildCube(): void {
    const g = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this.cubeCore = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(0.35), transparent: true, opacity: 0.35, depthWrite: false }));
    this.cubeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(2.6) }));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(2.2) }));
    const light = new THREE.PointLight(0x57ff91, 0.7, 1.6);
    this.cube.add(this.cubeCore, this.cubeEdges, inner, light);
  }

  setPose(p: TiffPose): void { if (p !== this.pose) { this.pose = p; this.poseT = 0; this.mixerPlay(p); } }
  cast(): void { this.castT = 1; this.castSide = 1 - this.castSide; this.mixerOneShot(this.castSide ? "cast" : "cast2"); }
  flinch(): void { this.hitT = 1; this.mixerOneShot("hit"); }

  private mixerPlay(name: string): void {
    if (!this.mixer) return;
    const a = this.clips.get(name) ?? this.clips.get("idle");
    if (!a) return;
    for (const c of this.clips.values()) if (c !== a) c.fadeOut(0.25);
    a.reset().fadeIn(0.25).play();
  }
  private mixerOneShot(name: string): void {
    const a = this.clips.get(name); if (!a) return;
    a.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.05).play();
  }

  /** Cube world position (spell origin for beams). */
  cubeWorld(out: THREE.Vector3): THREE.Vector3 { return this.cube.getWorldPosition(out); }

  update(dt: number, time: number): void {
    this.poseT += dt;
    this.castT = Math.max(0, this.castT - dt * 5);
    this.hitT = Math.max(0, this.hitT - dt * 4);
    this.mixer?.update(dt);
    const bob = Math.sin(time * 1.4) * 0.05;
    this.body.position.y = bob;
    this.body.rotation.z = Math.sin(time * 0.7) * 0.03 + this.hitT * 0.15 * Math.sin(time * 40);
    this.cape.rotation.z = Math.sin(time * 1.1) * 0.04;
    const stand = this.standing;
    // Cross-legged → standing.
    this.legL.rotation.set(-1.35 * (1 - stand), 0, (0.9 * (1 - stand)) + 0.05);
    this.legR.rotation.set(-1.35 * (1 - stand), 0, (-0.9 * (1 - stand)) - 0.05);
    let lUp = 2.3, lOut = 0.35, rUp = 0.3, rOut = -0.25, look = 0;
    switch (this.pose) {
      case "stasis": lUp = 1.4; lOut = 1.2; rUp = 1.4; rOut = -1.2; break;
      case "overflow": lUp = 2.95; lOut = 0.15; rUp = 1.6; rOut = -0.9; look = -0.25; break;
      case "fracture": lUp = 1.0; lOut = 0.6; rUp = 1.0; rOut = -0.6; look = -0.6; break;
      case "victory": lUp = 2.9; lOut = 0.4; rUp = 2.9; rOut = -0.4; look = -0.2; break;
      case "death": lUp = 0.4; lOut = 0.8; rUp = 0.4; rOut = -0.8; look = 0.4; break;
    }
    const c = this.castT;
    rUp += c * (this.castSide ? 1.2 : 0.6); rOut -= c * 0.4;
    lUp += c * 0.15;
    const k = Math.min(1, dt * 10);
    this.armL.rotation.x += (-lUp * 0.35 - this.armL.rotation.x) * k;
    this.armL.rotation.z += (lOut + lUp * 0.35 - this.armL.rotation.z) * k;
    this.armR.rotation.x += (-rUp * 0.5 - this.armR.rotation.x) * k;
    this.armR.rotation.z += (rOut - this.armR.rotation.z) * k;
    this.head.rotation.x += (look - this.head.rotation.x) * k;
    this.head.rotation.y = Math.sin(time * 0.5) * 0.15;
    // The cube orbits her raised left palm.
    const palm = new THREE.Vector3(0, -0.5, 0.05);
    this.armL.localToWorld(palm); this.root.worldToLocal(palm);
    const orbit = time * 1.8;
    const hover = this.pose === "overflow" ? 0.45 : 0.18;
    this.cube.position.set(palm.x + Math.cos(orbit) * 0.07, palm.y + hover + Math.sin(time * 2.3) * 0.03, palm.z + Math.sin(orbit) * 0.07);
    this.cube.rotation.set(time * 0.7, time * 1.1, time * 0.4);
    const glow = 1 + c * 1.5 + (this.pose === "overflow" ? 1.2 : 0);
    (this.cubeEdges.material as THREE.LineBasicMaterial).color.set(PAL.green).multiplyScalar(1.6 * glow);
    this.root.visible = this.dissolve < 0.99;
    this.root.scale.setScalar(1 - this.dissolve * 0.3);
  }
}
