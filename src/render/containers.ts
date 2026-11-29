import * as THREE from "three";
import type { ContainerId } from "../data/acts";
import { PAL } from "./palette";

const lineMat = (color: string, opacity: number, mult = 1.4) => new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

function circle(r: number, y = 0, seg = 160): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function floorDisc(radius: number, _y: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.CircleGeometry(radius, 128), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uV: { value: new THREE.Color(PAL.violet) }, uG: { value: new THREE.Color(PAL.gold) } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `uniform float uTime; uniform vec3 uV; uniform vec3 uG; varying vec2 vP;
      void main(){ float r = length(vP); float a = atan(vP.y, vP.x);
        float rings = smoothstep(0.96, 1.0, cos(r * 3.14159 * 0.5)) * 0.5 + smoothstep(0.995, 1.0, cos(r * 3.14159 * 2.0)) * 0.25;
        float spokes = smoothstep(0.997, 1.0, cos(a * 12.0)) * smoothstep(3.0, 6.0, r);
        float glyph = smoothstep(0.92, 1.0, abs(sin(a * 36.0 + r * 0.5))) * smoothstep(8.6, 9.0, r) * (1.0 - smoothstep(9.8, 10.2, r));
        float fade = 1.0 - smoothstep(10.0, 28.0, r);
        vec3 c = uV * (rings + spokes * 0.6) * fade * 0.45 + uG * glyph * 0.4 * fade;
        c += uV * 0.03 * (1.0 - smoothstep(0.0, 20.0, r));
        gl_FragColor = vec4(c, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  }));
}

export class Container {
  readonly group = new THREE.Group();
  private spin: Array<{ o: THREE.Object3D; axis: THREE.Vector3; speed: number }> = [];
  private disc?: THREE.Mesh;
  constructor(readonly id: ContainerId) {
    switch (id) {
      case "ring": this.buildRing(); break;
      case "bands": this.buildBands(); break;
      case "sphere": this.buildSphere(); break;
      case "lattice": this.buildLattice(); break;
      case "archive": this.buildArchive(); break;
    }
  }

  private buildRing(): void {
    this.disc = floorDisc(30, 0); this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = -3.2;
    this.group.add(this.disc);
    const horizon = new THREE.Group();
    for (const [r, y, o] of [[9.2, 0, 0.55], [9.6, 0.9, 0.18], [9.6, -0.9, 0.18]] as const) horizon.add(new THREE.Line(circle(r, y), lineMat(PAL.violet, o)));
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2; const l = i % 6 === 0 ? 0.5 : 0.18;
      horizon.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 9.2, -l, Math.sin(a) * 9.2), new THREE.Vector3(Math.cos(a) * 9.2, l, Math.sin(a) * 9.2)]), lineMat(PAL.gold, 0.3)));
    }
    this.group.add(horizon);
    this.spin.push({ o: horizon, axis: new THREE.Vector3(0, 1, 0), speed: 0.02 });
  }

  private buildBands(): void {
    const R = 10.5;
    for (const lat of [-30, 0, 30]) {
      const g = new THREE.Group();
      const y = Math.sin((lat * Math.PI) / 180) * R, r = Math.cos((lat * Math.PI) / 180) * R;
      g.add(new THREE.Line(circle(r, y), lineMat(PAL.violet, 0.6)));
      g.add(new THREE.Line(circle(r + 0.35, y), lineMat(PAL.violet, 0.2)));
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.18, r + 0.18, 0.3, 128, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.violetDeep).multiplyScalar(1.4), transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      band.position.y = y; g.add(band);
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; const s = new THREE.Mesh(new THREE.OctahedronGeometry(i % 4 === 0 ? 0.08 : 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.gold).multiplyScalar(1.6) })); s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(s); }
      this.group.add(g);
      this.spin.push({ o: g, axis: new THREE.Vector3(0, 1, 0), speed: lat === 0 ? 0.03 : lat > 0 ? -0.02 : 0.025 });
    }
    // Armillary meridians.
    const arm = new THREE.Group();
    for (let k = 0; k < 4; k++) { const c = new THREE.Line(circle(R + 0.8), lineMat(PAL.violet, 0.22)); c.rotation.z = Math.PI / 2; c.rotation.y = (k / 4) * Math.PI; arm.add(c); }
    this.group.add(arm); this.spin.push({ o: arm, axis: new THREE.Vector3(0, 1, 0), speed: 0.01 });
    const disc = floorDisc(24, 0); disc.rotation.x = -Math.PI / 2; disc.position.y = -8; this.group.add(disc); this.disc = disc;
  }

  private buildSphere(): void {
    const R = 12;
    const ico = new THREE.IcosahedronGeometry(R, 3);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(ico, 1), lineMat(PAL.violet, 0.35));
    const glass = new THREE.Mesh(ico, new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(PAL.violet) } },
      vertexShader: "varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: "uniform vec3 uC; varying vec3 vN; varying vec3 vW; void main(){ float f = pow(1.0-abs(dot(normalize(vN), normalize(cameraPosition-vW))), 3.0); gl_FragColor = vec4(uC*f*0.35, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide
    }));
    const g = new THREE.Group(); g.add(edges, glass);
    for (const s of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.04, 6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.danger).multiplyScalar(1.2), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      cap.rotation.x = Math.PI / 2; cap.position.y = s * R * 0.985; g.add(cap);
      const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, s * R, 0), new THREE.Vector3(0, s * R * 0.7, 0)]), lineMat(PAL.danger, 0.4));
      g.add(beam);
    }
    this.group.add(g); this.spin.push({ o: g, axis: new THREE.Vector3(0.1, 1, 0).normalize(), speed: 0.012 });
  }

  private buildLattice(): void {
    const S = 4, N = 3; const pts: THREE.Vector3[] = [];
    for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) {
      pts.push(new THREE.Vector3(a * S, b * S, -N * S), new THREE.Vector3(a * S, b * S, N * S));
      pts.push(new THREE.Vector3(a * S, -N * S, b * S), new THREE.Vector3(a * S, N * S, b * S));
      pts.push(new THREE.Vector3(-N * S, a * S, b * S), new THREE.Vector3(N * S, a * S, b * S));
    }
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(PAL.violet) } },
      vertexShader: "varying float vD; void main(){ vD = length(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 uC; varying float vD; void main(){ float f = smoothstep(4.0, 9.0, vD) * (1.0 - smoothstep(12.0, 18.0, vD)); gl_FragColor = vec4(uC * f * 0.6, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    const g = new THREE.Group(); g.add(lines);
    const nodeGeo = new THREE.OctahedronGeometry(0.09);
    const nodes = new THREE.InstancedMesh(nodeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color("#c9a6ff").multiplyScalar(0.7) }), 400);
    let k = 0; const m = new THREE.Matrix4();
    for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) for (let c = -N; c <= N; c++) {
      const p = new THREE.Vector3(a * S, b * S, c * S); const d = p.length();
      if (d < 7 || d > 16 || k >= 400) continue;
      m.makeTranslation(p.x, p.y, p.z); nodes.setMatrixAt(k++, m);
    }
    nodes.count = k; g.add(nodes);
    this.group.add(g); this.spin.push({ o: g, axis: new THREE.Vector3(0, 1, 0), speed: 0.008 });
  }

  private buildArchive(): void {
    // Infinite shelves of spheres: each one another experiment like this one.
    const g = new THREE.Group();
    const count = 900;
    const cells = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(PAL.violet) } },
      vertexShader: "varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: "uniform vec3 uC; varying vec3 vN; varying vec3 vW; void main(){ float f = pow(1.0-abs(dot(normalize(vN), normalize(cameraPosition-vW))), 2.5); gl_FragColor = vec4(uC*f*0.9, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }), count);
    const sparks = new Float32Array(count * 3);
    const m = new THREE.Matrix4(); let i = 0;
    const shelfPts: THREE.Vector3[] = [];
    for (let layer = -6; layer <= 6; layer++) {
      const y = layer * 9;
      for (const r of [48, 66, 90, 120]) {
        const n = Math.round(r * 0.7);
        shelfPts.push(...circleSegs(r, y - 1.2, 96));
        for (let k = 0; k < n && i < count; k++) {
          if ((k * 7 + layer * 3 + r) % 5 === 0) continue;
          const a = (k / n) * Math.PI * 2 + layer * 0.3;
          const s = 1.0 + ((k * 13 + layer * 7) % 5) * 0.25;
          const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
          m.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s)); cells.setMatrixAt(i, m);
          sparks.set([p.x, p.y, p.z], i * 3); i++;
        }
      }
    }
    cells.count = i;
    const shelves = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(shelfPts), lineMat(PAL.gold, 0.18, 1.2));
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sparks.slice(0, i * 3), 3));
    const inner = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(PAL.green).multiplyScalar(1.5), size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(cells, shelves, inner);
    this.group.add(g); this.spin.push({ o: g, axis: new THREE.Vector3(0, 1, 0), speed: 0.004 });
  }

  update(dt: number): void { for (const s of this.spin) s.o.rotateOnAxis(s.axis, s.speed * dt); }
  setOpacity(a: number): void {
    this.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material & { opacity?: number; userData: { base?: number } } | undefined; if (!m || Array.isArray(m)) return;
      if (m.userData.base === undefined) m.userData.base = m.opacity ?? 1; m.transparent = true; if ("opacity" in m) m.opacity = (m.userData.base ?? 1) * a; });
    this.group.visible = a > 0.001;
  }
}

function circleSegs(r: number, y: number, seg: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2; out.push(new THREE.Vector3(Math.cos(a0) * r, y, Math.sin(a0) * r), new THREE.Vector3(Math.cos(a1) * r, y, Math.sin(a1) * r)); }
  return out;
}
