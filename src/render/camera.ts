import * as THREE from "three";
import { CAMERA } from "../data/camera";
import { ACTS } from "../data/acts";

/**
 * Orbit camera around a fixed origin (GDD §7, Camera module). Written fresh: the Infinite Dragoon repo
 * is Godot, so there was no Three.js orbit to lift (DECISIONS #18).
 * Feels like a planetarium dome on a smooth gimbal: accel 0→max in 6 f, decel 8 f, no free-cam float.
 */
export class OrbitCamera {
  yaw = 0;
  pitch = 0.12;
  distance: number = CAMERA.distanceByAct[0];
  targetDistance: number = CAMERA.distanceByAct[0];
  private velYaw = 0; private velPitch = 0;
  private assistYaw: number | null = null; private assistPitch: number | null = null;
  idle = 0;
  pitchClamp = 80;
  /** Cinematic override: distance multiplier and look-up blend. */
  cine = { zoom: 1, lookUp: 0, active: false };
  shake = 0;
  assistStrength = 1;
  reducedMotion = false;
  private shakeSeed = 0;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  setAct(act: number, immediate = false): void {
    this.targetDistance = CAMERA.distanceByAct[act - 1];
    this.pitchClamp = ACTS[act - 1].pitchClamp;
    if (immediate) this.distance = this.targetDistance;
  }

  /** Stick input in [-1,1] (already dead-zoned), dt seconds. */
  stick(x: number, y: number, dt: number): void {
    const max = (CAMERA.stickDegPerSec * Math.PI) / 180;
    const accel = max / (CAMERA.accelFrames / 60), decel = max / (CAMERA.decelFrames / 60);
    const ty = x * max, tp = y * max;
    this.velYaw = approach(this.velYaw, ty, (Math.abs(ty) > Math.abs(this.velYaw) ? accel : decel) * dt);
    this.velPitch = approach(this.velPitch, tp, (Math.abs(tp) > Math.abs(this.velPitch) ? accel : decel) * dt);
    if (Math.abs(x) + Math.abs(y) > 0.01) this.input();
  }

  /** Mouse drag in pixels: 0.25°/px, direct (no smoothing lag). */
  drag(dx: number, dy: number): void {
    const k = (CAMERA.mouseDegPerPx * Math.PI) / 180;
    this.yaw -= dx * k; this.pitch += dy * k;
    this.clampPitch(); this.input();
  }

  input(): void { this.idle = 0; this.assistYaw = null; this.assistPitch = null; }

  /** Danger assist: idle > 2 s and a threat within 4 u off-screen → ease 40% toward it over 30 f. */
  assist(dir: THREE.Vector3 | null): void {
    if (!dir || this.idle < CAMERA.assist.idleSeconds || this.assistStrength <= 0) return;
    const yaw = Math.atan2(dir.x, dir.z), pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    const s = CAMERA.assist.strength * this.assistStrength;
    this.assistYaw = this.yaw + shortAngle(this.yaw, yaw) * s;
    this.assistPitch = this.pitch + (pitch - this.pitch) * s;
    this.idle = 0;
  }

  /** Point the camera at a direction (boss intro, scripted beats). */
  face(dir: THREE.Vector3, amount = 1): void {
    const yaw = Math.atan2(dir.x, dir.z), pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    this.assistYaw = this.yaw + shortAngle(this.yaw, yaw) * amount;
    this.assistPitch = this.pitch + (pitch * 0.6 - this.pitch) * amount;
  }

  update(dt: number): void {
    this.idle += dt;
    this.yaw += this.velYaw * dt; this.pitch += this.velPitch * dt;
    const k = 1 - Math.exp(-dt / ((CAMERA.assist.easeFrames / 60) / 3));
    if (this.assistYaw !== null) { this.yaw += (this.assistYaw - this.yaw) * k; if (Math.abs(this.assistYaw - this.yaw) < 1e-3) this.assistYaw = null; }
    if (this.assistPitch !== null) { this.pitch += (this.assistPitch - this.pitch) * k; if (Math.abs(this.assistPitch - this.pitch) < 1e-3) this.assistPitch = null; }
    this.clampPitch();
    const dk = 1 - Math.exp(-dt / ((CAMERA.distanceEaseFrames / 60) / 4));
    this.distance += (this.targetDistance - this.distance) * dk;
    const d = this.distance * this.cine.zoom;
    const p = this.pitch + this.cine.lookUp * 0.35;
    const cp = Math.cos(p);
    this.camera.position.set(Math.sin(this.yaw) * cp * d, Math.sin(p) * d + 0.25, Math.cos(this.yaw) * cp * d);
    const look = new THREE.Vector3(0, 0.2 + this.cine.lookUp * 1.5, 0);
    this.camera.lookAt(look);
    if (this.shake > 0 && !this.reducedMotion) {
      this.shakeSeed += dt * 60;
      const a = this.shake;
      this.camera.position.x += Math.sin(this.shakeSeed * 12.9898) * a;
      this.camera.position.y += Math.sin(this.shakeSeed * 78.233) * a;
      this.shake = Math.max(0, this.shake - dt * 1.2);
    }
    this.camera.far = Math.max(1200, d * 30);
    this.camera.updateProjectionMatrix();
  }

  private clampPitch(): void { const c = (this.pitchClamp * Math.PI) / 180; this.pitch = THREE.MathUtils.clamp(this.pitch, -c, c); }
}

const approach = (v: number, t: number, step: number) => (v < t ? Math.min(t, v + step) : Math.max(t, v - step));
export const shortAngle = (from: number, to: number) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
