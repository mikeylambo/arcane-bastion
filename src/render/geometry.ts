import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FamilyDef } from "../data/enemies";

const strip = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, s = 1, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
  return strip(g.clone().applyMatrix4(m));
};
const merge = (gs: THREE.BufferGeometry[]) => { const m = mergeGeometries(gs.map(strip))!; m.computeVertexNormals(); return m; };

/** Distinct silhouettes per family (GDD Content Matrix), all ≤ 500 tris, unit-radius. */
export function familyGeometry(form: FamilyDef["form"]): THREE.BufferGeometry {
  switch (form) {
    case "mote": { // glyph mote: a diamond with four fins
      const core = new THREE.OctahedronGeometry(0.8, 0);
      const fins = [0, 1, 2, 3].map((i) => at(new THREE.ConeGeometry(0.18, 0.9, 4), Math.cos((i * Math.PI) / 2) * 0.75, 0, Math.sin((i * Math.PI) / 2) * 0.75, 1, 0, 0, i % 2 ? Math.PI / 2 : -Math.PI / 2));
      return merge([core, ...fins]);
    }
    case "orb": return merge([new THREE.IcosahedronGeometry(0.85, 1), at(new THREE.TorusGeometry(1.05, 0.08, 6, 24), 0, 0, 0, 1, Math.PI / 2.3)]);
    case "shard": return merge([at(new THREE.TetrahedronGeometry(0.8), 0, 0, 0, 1, 0.4, 0.2), at(new THREE.TetrahedronGeometry(0.55), 0.45, 0.35, -0.2, 1, 1.2, 0.5), at(new THREE.TetrahedronGeometry(0.4), -0.5, -0.3, 0.3, 1, 2, 1)]);
    case "eyering": return merge([new THREE.TorusGeometry(0.9, 0.16, 8, 28), new THREE.SphereGeometry(0.42, 16, 12), at(new THREE.TorusGeometry(0.62, 0.05, 6, 24), 0, 0, 0, 1, Math.PI / 2)]);
    case "turret": return merge([new THREE.DodecahedronGeometry(0.75, 0), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return at(new THREE.ConeGeometry(0.14, 0.7, 5), Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, 1, 0, 0, Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2); })]);
    case "crawler": return merge([at(new THREE.SphereGeometry(0.75, 14, 10), 0, 0, 0, 1), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return at(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 5), Math.cos(a) * 0.75, -0.35, Math.sin(a) * 0.75, 1, Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); })]);
    case "void": return merge([new THREE.SphereGeometry(0.85, 20, 14), at(new THREE.TorusGeometry(1.0, 0.03, 6, 32), 0, 0, 0, 1, 1.1, 0.3)]);
    case "polyhedron": return merge([new THREE.IcosahedronGeometry(0.85, 0), at(new THREE.OctahedronGeometry(0.4, 0), 0, 0.85, 0, 1), at(new THREE.OctahedronGeometry(0.4, 0), 0, -0.85, 0, 1)]);
    case "splinter": return merge([at(new THREE.ConeGeometry(0.35, 1.4, 4), 0, 0, 0, 1, 0.3, 0, 0.4)]);
  }
}

export function bossGeometry(kind: string): THREE.BufferGeometry {
  switch (kind) {
    case "sentryPrime": return merge([new THREE.DodecahedronGeometry(1, 0), at(new THREE.TorusGeometry(1.35, 0.05, 6, 40), 0, 0, 0, 1, Math.PI / 2), at(new THREE.TorusGeometry(1.55, 0.03, 6, 40), 0, 0, 0, 1, 0.4, 0.3), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2; return at(new THREE.ConeGeometry(0.12, 0.8, 4), Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05, 1, 0, 0, Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2); })]);
    case "node": return merge([new THREE.OctahedronGeometry(0.9, 0), at(new THREE.TorusGeometry(1.0, 0.05, 6, 20), 0, 0, 0, 1, Math.PI / 2)]);
    case "compounder": return merge([new THREE.IcosahedronGeometry(1, 2), at(new THREE.TorusGeometry(1.3, 0.06, 8, 48), 0, 0, 0, 1, Math.PI / 2), at(new THREE.TorusGeometry(1.5, 0.04, 8, 48), 0, 0, 0, 1, 1.1), at(new THREE.TorusGeometry(1.7, 0.03, 8, 48), 0, 0, 0, 1, 0.5, 1.0)]);
    case "examiner": return merge([new THREE.TorusGeometry(1.1, 0.14, 10, 48), new THREE.SphereGeometry(0.55, 24, 16), at(new THREE.TorusGeometry(0.75, 0.04, 6, 40), 0, 0, 0, 1, Math.PI / 2), at(new THREE.TorusGeometry(1.45, 0.03, 6, 48), 0, 0, 0, 1, 0.6)]);
    case "warden": return merge([new THREE.OctahedronGeometry(0.9, 0), at(new THREE.BoxGeometry(0.9, 0.9, 0.9), 0, 0, 0, 1, 0.6, 0.6), at(new THREE.TetrahedronGeometry(0.7), 0, 1.2, 0, 1), at(new THREE.TetrahedronGeometry(0.7), 0, -1.2, 0, 1, Math.PI)]);
    case "head": return merge([at(new THREE.IcosahedronGeometry(0.9, 0), 0, 0, 0, 1), at(new THREE.ConeGeometry(0.35, 1.1, 4), 0.45, 0, 0.7, 1, Math.PI / 2.4), at(new THREE.ConeGeometry(0.35, 1.1, 4), -0.45, 0, 0.7, 1, Math.PI / 2.4), at(new THREE.ConeGeometry(0.2, 0.9, 4), 0.35, 0.6, -0.3, 1, -0.6), at(new THREE.ConeGeometry(0.2, 0.9, 4), -0.35, 0.6, -0.3, 1, -0.6)]);
    case "segment": return merge([new THREE.IcosahedronGeometry(0.9, 0), at(new THREE.TorusGeometry(0.95, 0.06, 5, 16), 0, 0, 0, 1, Math.PI / 2)]);
    default: return merge([new THREE.IcosahedronGeometry(0.9, 0)]);
  }
}
