import * as THREE from "three";
import { WARD_RULES, type WardType } from "../data/wards";
import type { World } from "../sim/types";
import { canPlace, wardOutput } from "../sim/wards";
import { DEG, fromLatLon, tangentDir, toLatLon, angleBetween } from "../sim/vec";

/** Cursor on the bubble surface (Stasis only). Snaps to the 15° lat/long grid when snapping is on. */
export class Placement {
  lat = 0; lon = 0; valid = false; onSurface = false;
  rot = 0;
  hover = -1;
  dragging = -1;
  private ray = new THREE.Raycaster();
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1);

  fromPointer(w: World, camera: THREE.Camera, nx: number, ny: number, snap: boolean): void {
    this.sphere.radius = w.bubbleRadius;
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hit = this.ray.ray.intersectSphere(this.sphere, new THREE.Vector3());
    if (!hit) { this.onSurface = false; this.hover = -1; return; }
    this.setDir(w, hit, snap);
  }

  /** Gamepad: left stick walks the cursor over the sphere (camera-relative). */
  fromStick(w: World, camera: THREE.Camera, sx: number, sy: number, dt: number, snap: boolean): void {
    if (!this.onSurface) { const v = camera.position.clone().normalize(); this.setDir(w, v, false); }
    if (Math.abs(sx) + Math.abs(sy) < 0.01) { if (snap) this.setDir(w, new THREE.Vector3().copy(fromLatLon(this.lat, this.lon) as THREE.Vector3), true); return; }
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const d = new THREE.Vector3().copy(fromLatLon(this.lat, this.lon) as THREE.Vector3);
    d.addScaledVector(right, sx * dt * 1.6).addScaledVector(up, -sy * dt * 1.6).normalize();
    this.setDir(w, d, false);
  }

  private setDir(w: World, p: THREE.Vector3, snap: boolean): void {
    const ll = toLatLon({ x: p.x, y: p.y, z: p.z });
    let lat = ll.lat, lon = ll.lon;
    if (snap) { lat = Math.round(lat / WARD_RULES.snapDeg) * WARD_RULES.snapDeg; lon = Math.round(lon / WARD_RULES.snapDeg) * WARD_RULES.snapDeg; }
    this.lat = Math.max(-75, Math.min(75, lat)); this.lon = lon;
    this.onSurface = true;
    const n = fromLatLon(this.lat, this.lon);
    this.hover = -1; let best = 12 * DEG;
    for (const ward of w.wards) { const a = angleBetween(ward.normal, n); if (a < best) { best = a; this.hover = ward.id; } }
  }

  preview(w: World, type: WardType): { normal: THREE.Vector3; tangent: THREE.Vector3; out: THREE.Vector3; valid: boolean } {
    const n = fromLatLon(this.lat, this.lon);
    const t = tangentDir(n, this.rot);
    const o = wardOutput(n, t);
    const ignore = this.dragging;
    const check = canPlace(w, ignore >= 0 ? w.wards.find((x) => x.id === ignore)?.type ?? type : type, this.lat, this.lon, ignore, true);
    this.valid = check.ok;
    return { normal: new THREE.Vector3(n.x, n.y, n.z), tangent: new THREE.Vector3(t.x, t.y, t.z), out: new THREE.Vector3(o.x, o.y, o.z), valid: check.ok };
  }
}
