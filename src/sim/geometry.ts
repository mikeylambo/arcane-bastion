import type { World } from "./types";
import { angleBetween, cross, DEG, dot, len, norm, sub, type V3 } from "./vec";

/** Angular distance (rad) from unit direction p to the great-circle arc a→b (unit vectors). */
export function angleToArc(p: V3, a: V3, b: V3): number {
  const n = norm(cross(a, b));
  if (len(cross(a, b)) < 1e-6) return angleBetween(p, a);
  const s = dot(p, n);
  const proj = norm({ x: p.x - n.x * s, y: p.y - n.y * s, z: p.z - n.z * s });
  const ab = angleBetween(a, b);
  if (angleBetween(a, proj) <= ab + 1e-6 && angleBetween(b, proj) <= ab + 1e-6) return Math.abs(Math.asin(Math.max(-1, Math.min(1, s))));
  return Math.min(angleBetween(p, a), angleBetween(p, b));
}

/** Segment ∩ sphere(r) intersection params in [0,1]. */
function sphereHits(a: V3, b: V3, r: number): number[] {
  const d = sub(b, a);
  const A = dot(d, d), B = 2 * dot(a, d), C = dot(a, a) - r * r;
  const disc = B * B - 4 * A * C;
  if (disc < 0 || A < 1e-9) return [];
  const sq = Math.sqrt(disc);
  return [(-B - sq) / (2 * A), (-B + sq) / (2 * A)].filter((t) => t >= 0 && t <= 1);
}

const BAND = 5 * DEG;

/** First point where segment a→b crosses an active Warden shape, or null. */
export function blockPoint(w: World, a: V3, b: V3): V3 | null {
  const shapes = w.boss?.shapes;
  if (!shapes || shapes.length === 0) return null;
  let bestT = Infinity; let best: V3 | null = null;
  for (const sh of shapes) {
    if (sh.drawn < 1) continue;
    for (const t of sphereHits(a, b, sh.radius)) {
      if (t >= bestT) continue;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
      const dir = norm(p);
      for (let i = 0; i < sh.points.length - 1; i++) {
        if (angleToArc(dir, sh.points[i], sh.points[i + 1]) < BAND) { bestT = t; best = p; break; }
      }
    }
  }
  return best;
}
