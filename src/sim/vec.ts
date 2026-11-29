/** Minimal allocation-light vector math for the sim (no three.js in sim). */
export interface V3 { x: number; y: number; z: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const copy = (o: V3, a: V3): V3 => { o.x = a.x; o.y = a.y; o.z = a.z; return o; };
export const set = (o: V3, x: number, y: number, z: number): V3 => { o.x = x; o.y = y; o.z = z; return o; };
export const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: V3, s: number): V3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const addScaled = (o: V3, a: V3, s: number): V3 => { o.x += a.x * s; o.y += a.y * s; o.z += a.z * s; return o; };
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const len = (a: V3): number => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const dist = (a: V3, b: V3): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
export const dist2 = (a: V3, b: V3): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
export const norm = (a: V3): V3 => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export const lerp = (a: V3, b: V3, t: number): V3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
export const angleBetween = (a: V3, b: V3): number => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b)))));
export const DEG = Math.PI / 180;

/** Unit direction from latitude/longitude in degrees (lat +90 = up, lon 0 = +Z). */
export function fromLatLon(latDeg: number, lonDeg: number): V3 {
  const la = latDeg * DEG, lo = lonDeg * DEG;
  return { x: Math.cos(la) * Math.sin(lo), y: Math.sin(la), z: Math.cos(la) * Math.cos(lo) };
}
export function toLatLon(d: V3): { lat: number; lon: number } {
  const n = norm(d);
  return { lat: Math.asin(Math.max(-1, Math.min(1, n.y))) / DEG, lon: Math.atan2(n.x, n.z) / DEG };
}
/** Tangent basis at a unit normal: east (increasing lon) and north (increasing lat). */
export function tangentBasis(n: V3): { east: V3; north: V3 } {
  let east = cross({ x: 0, y: 1, z: 0 }, n);
  if (len(east) < 1e-4) east = { x: 1, y: 0, z: 0 };
  east = norm(east);
  const north = norm(cross(n, east));
  return { east, north };
}
/** Tangent direction at normal n for a rotation angle measured from north toward east. */
export function tangentDir(n: V3, rotDeg: number): V3 {
  const { east, north } = tangentBasis(n);
  const r = rotDeg * DEG;
  return norm(add(scale(north, Math.cos(r)), scale(east, Math.sin(r))));
}
/** Rotate v around unit axis k by angle (Rodrigues). */
export function rotateAround(v: V3, k: V3, angle: number): V3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  const kv = cross(k, v), kd = dot(k, v);
  return { x: v.x * c + kv.x * s + k.x * kd * (1 - c), y: v.y * c + kv.y * s + k.y * kd * (1 - c), z: v.z * c + kv.z * s + k.z * kd * (1 - c) };
}
/** Distance from point p to segment ab. */
export function pointSegmentDistance(p: V3, a: V3, b: V3): number {
  const ab = sub(b, a); const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
  return dist(p, { x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t });
}
