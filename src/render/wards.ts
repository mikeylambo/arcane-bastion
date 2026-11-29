import * as THREE from "three";
import { ROUTE } from "../data/spells";
import { WARD_RULES, type WardType } from "../data/wards";
import type { Ward, World } from "../sim/types";
import { foldOutput } from "../sim/spells";
import { PAL } from "./palette";
import { buildRuneAtlas } from "./runes";

interface WardMesh { group: THREE.Group; ring: THREE.Mesh; rune: THREE.Mesh; arrows: THREE.Group; preview: THREE.Line[]; type: WardType; placed: number; ripple: THREE.Mesh }

const runeMat = (atlas: THREE.Texture, cell: THREE.Vector4) => new THREE.ShaderMaterial({
  uniforms: { map: { value: atlas }, uCell: { value: cell }, uColor: { value: new THREE.Color(PAL.green) }, uGlow: { value: 1 }, uAlpha: { value: 1 }, uDraw: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: /* glsl */ `uniform sampler2D map; uniform vec4 uCell; uniform vec3 uColor; uniform float uGlow; uniform float uAlpha; uniform float uDraw; varying vec2 vUv;
    void main(){ vec2 p = vUv - 0.5; float ang = atan(p.x, p.y) / 6.2831853 + 0.5; if (ang > uDraw) discard;
      vec4 t = texture2D(map, uCell.xy + vUv * uCell.zw); gl_FragColor = vec4(uColor * t.a * uGlow * 1.6 * uAlpha, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
});

/** Ward sigils on the bubble surface, with output arrows and (in Stasis) route previews. */
export class WardView {
  private meshes = new Map<number, WardMesh>();
  private atlas = buildRuneAtlas();
  readonly cursor: WardMesh;
  readonly ghost: WardMesh;
  private ringGeo = new THREE.TorusGeometry(0.3, 0.018, 8, 48);
  constructor(private readonly parent: THREE.Object3D) {
    this.cursor = this.build("redirect", true); this.cursor.group.visible = false; parent.add(this.cursor.group);
    this.ghost = this.build("fork", true); this.ghost.group.visible = false; parent.add(this.ghost.group);
  }

  private build(type: WardType, ghost = false): WardMesh {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), runeMat(this.atlas.texture, this.atlas.cell(type)));
    const arrows = new THREE.Group();
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    group.add(ring, rune, arrows, ripple);
    if (ghost) { (ring.material as THREE.MeshBasicMaterial).opacity = 0.6; }
    return { group, ring, rune, arrows, preview: [], type, placed: 0, ripple };
  }

  private setType(m: WardMesh, type: WardType): void {
    if (m.type === type && m.arrows.children.length) return;
    m.type = type;
    (m.rune.material as THREE.ShaderMaterial).uniforms.uCell.value = this.atlas.cell(type);
    m.arrows.clear();
  }

  /** Orient a ward group: local +Z = surface normal, local +Y = rotation tangent. */
  private orient(m: WardMesh, normal: THREE.Vector3, tangent: THREE.Vector3, radius: number): void {
    const x = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    const basis = new THREE.Matrix4().makeBasis(x, tangent, normal);
    m.group.quaternion.setFromRotationMatrix(basis);
    m.group.position.copy(normal).multiplyScalar(radius * 1.008);
  }

  private arrowsFor(m: WardMesh, w: World, ward: Pick<Ward, "type" | "normal" | "out" | "tangent" | "pos">, color: THREE.Color, preview: boolean, scaleLen: number): void {
    m.arrows.clear();
    const inv = m.group.quaternion.clone().invert();
    const dirs: THREE.Vector3[] = [];
    const out = new THREE.Vector3(ward.out.x, ward.out.y, ward.out.z);
    const n = new THREE.Vector3(ward.normal.x, ward.normal.y, ward.normal.z);
    if (ward.type === "fork") {
      const angles = (w.boons.trifork ?? 0) > 0 ? [-WARD_RULES.forkAngleDeg, 0, WARD_RULES.forkAngleDeg] : [-WARD_RULES.forkAngleDeg, WARD_RULES.forkAngleDeg];
      for (const a of angles) dirs.push(out.clone().applyAxisAngle(n, (a * Math.PI) / 180));
    } else dirs.push(out);
    const mat = new THREE.LineBasicMaterial({ color: color.clone().multiplyScalar(preview ? 1.3 : 1.8), transparent: true, opacity: preview ? 0.75 : 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const d of dirs) {
      const local = d.clone().applyQuaternion(inv);
      const L = preview ? ROUTE.outputRange * 0.55 * scaleLen : 0.55;
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), local.clone().multiplyScalar(L)]);
      if (preview) { const colors = new Float32Array([1, 1, 1, 0, 0, 0]); geo.setAttribute("color", new THREE.BufferAttribute(colors, 3)); mat.vertexColors = true; }
      m.arrows.add(new THREE.Line(geo, mat));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2) }));
      tip.position.copy(local.clone().multiplyScalar(0.55));
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), local.clone().normalize());
      m.arrows.add(tip);
    }
    if (ward.type === "fold") {
      // Mark the antipodal exit and its heading.
      const anti = new THREE.Vector3(-ward.pos.x, -ward.pos.y, -ward.pos.z).sub(new THREE.Vector3(ward.pos.x, ward.pos.y, ward.pos.z)).applyQuaternion(inv);
      const marker = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 32), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      marker.position.copy(anti);
      m.arrows.add(marker);
      if (preview) {
        const fo = foldOutput(ward as Ward);
        const fl = new THREE.Vector3(fo.x, fo.y, fo.z).applyQuaternion(inv);
        const geo = new THREE.BufferGeometry().setFromPoints([anti, anti.clone().add(fl.multiplyScalar(ROUTE.outputRange * 0.55 * scaleLen))]);
        m.arrows.add(new THREE.Line(geo, mat));
      }
    }
  }

  update(w: World, dt: number, time: number, opts: { stasis: boolean; selected: number; hover: number }): void {
    const seen = new Set<number>();
    for (const ward of w.wards) {
      seen.add(ward.id);
      let m = this.meshes.get(ward.id);
      if (!m) { m = this.build(ward.type); m.placed = time; this.parent.add(m.group); this.meshes.set(ward.id, m); }
      this.setType(m, ward.type);
      this.orient(m, new THREE.Vector3(ward.normal.x, ward.normal.y, ward.normal.z), new THREE.Vector3(ward.tangent.x, ward.tangent.y, ward.tangent.z), w.bubbleRadius);
      const disabled = ward.disabled > 0;
      const flare = ward.flare / 12;
      const color = disabled ? new THREE.Color(PAL.danger) : new THREE.Color(PAL.green);
      const draw = Math.min(1, (time - m.placed) / (10 / 60));
      const sel = ward.id === opts.selected || ward.id === opts.hover;
      const glow = (disabled ? 0.35 + 0.25 * Math.sin(time * 30) : 1) * (1 + flare * 2.4) * (sel ? 1.5 : 1);
      const ru = (m.rune.material as THREE.ShaderMaterial).uniforms;
      ru.uColor.value.copy(color); ru.uGlow.value = glow; ru.uDraw.value = draw;
      (m.ring.material as THREE.MeshBasicMaterial).color.copy(color).multiplyScalar(1.6 * glow);
      m.ring.scale.setScalar(1 + flare * 0.25 + (sel ? 0.12 : 0));
      // Sigil ripple across the bubble on placement.
      const rp = (time - m.placed) / 0.6;
      (m.ripple.material as THREE.MeshBasicMaterial).opacity = rp < 1 ? (1 - rp) * 0.7 : flare * 0.4;
      m.ripple.scale.setScalar(rp < 1 ? 0.25 + rp * 0.9 : 0.35 + flare * 0.2);
      const key = `${ward.rot}|${opts.stasis}|${w.boons.trifork ?? 0}|${disabled}|${w.bubbleRadius}`;
      if (m.group.userData.key !== key) { m.group.userData.key = key; this.arrowsFor(m, w, ward, color, opts.stasis, 1); }
    }
    for (const [id, m] of this.meshes) if (!seen.has(id)) { this.parent.remove(m.group); this.meshes.delete(id); }
    void dt;
  }

  /** Cursor / ghost preview: a translucent ward with its route preview; red when invalid. */
  showPreview(m: WardMesh, w: World, visible: boolean, p: { type: WardType; normal: THREE.Vector3; tangent: THREE.Vector3; out: THREE.Vector3; valid: boolean; pulse: number }): void {
    m.group.visible = visible;
    if (!visible) return;
    this.setType(m, p.type);
    this.orient(m, p.normal, p.tangent, w.bubbleRadius);
    const color = p.valid ? new THREE.Color(PAL.green) : new THREE.Color(PAL.danger);
    const a = 0.45 + 0.35 * p.pulse;
    const ru = (m.rune.material as THREE.ShaderMaterial).uniforms;
    ru.uColor.value.copy(color); ru.uGlow.value = a; ru.uDraw.value = 1;
    (m.ring.material as THREE.MeshBasicMaterial).color.copy(color).multiplyScalar(1.2 * a);
    const key = `${p.type}|${p.out.x.toFixed(3)}|${p.out.y.toFixed(3)}|${p.valid}|${w.bubbleRadius}`;
    if (m.group.userData.key !== key) {
      m.group.userData.key = key;
      const pos = p.normal.clone().multiplyScalar(w.bubbleRadius);
      this.arrowsFor(m, w, { type: p.type, normal: p.normal, out: p.out, tangent: p.tangent, pos }, color, true, 1);
    }
  }
}
