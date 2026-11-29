import { SPELLS } from "../data/spells";
import { WARD_RULES, WARDS, type WardType } from "../data/wards";
import type { Ward, World } from "./types";
import { add, angleBetween, DEG, fromLatLon, norm, scale, tangentDir, type V3 } from "./vec";

export function wardLoad(w: World, type: WardType): number {
  let l = WARDS[type].load;
  if ((w.boons.lightInscription ?? 0) > 0 && (type === "fork" || type === "fold")) l -= 1;
  return Math.max(1, l);
}

export function currentLoad(w: World): number {
  let l = 0;
  for (const s of w.spells) l += SPELLS[s].load;
  for (const ward of w.wards) l += wardLoad(w, ward.type);
  return l;
}

export function refreshWardGeometry(w: World, ward: Ward): void {
  ward.normal = fromLatLon(ward.lat, ward.lon);
  ward.pos = scale(ward.normal, w.bubbleRadius);
  ward.tangent = tangentDir(ward.normal, ward.rot);
  ward.out = wardOutput(ward.normal, ward.tangent);
}

/** Output leaves the ward tilted outward from the surface so rotation sweeps a cone of sky. */
export function wardOutput(normal: V3, tangent: V3): V3 {
  const t = WARD_RULES.outputTiltDeg * DEG;
  return norm(add(scale(tangent, Math.cos(t)), scale(normal, Math.sin(t))));
}

export type PlaceResult = { ok: true; ward: Ward } | { ok: false; reason: "load" | "spacing" | "locked" | "stasis" | "pole" | "examLocked" };

export function canPlace(w: World, type: WardType, lat: number, lon: number, ignoreId = -1, bypassStasis = false): PlaceResult | { ok: true } {
  if (!w.availableWards.includes(type)) return { ok: false, reason: "locked" };
  if (w.boss?.examDisabled === `ward:${type}`) return { ok: false, reason: "examLocked" };
  if (!bypassStasis && !w.stasis && !w.god) return { ok: false, reason: "stasis" };
  if (Math.abs(lat) > 76) return { ok: false, reason: "pole" };
  const n = fromLatLon(lat, lon);
  for (const other of w.wards) {
    if (other.id === ignoreId) continue;
    if (angleBetween(other.normal, n) < WARD_RULES.minSeparationDeg * DEG) return { ok: false, reason: "spacing" };
  }
  if (ignoreId < 0 && currentLoad(w) + wardLoad(w, type) > w.knowledgeCap) return { ok: false, reason: "load" };
  return { ok: true };
}

export function placeWard(w: World, type: WardType, lat: number, lon: number, rot: number, bypassStasis = false): PlaceResult {
  const check = canPlace(w, type, lat, lon, -1, bypassStasis);
  if (!check.ok) { w.events.push({ type: "wardInvalid", reason: (check as { reason: string }).reason, lat, lon }); return check as PlaceResult; }
  const ward: Ward = { id: w.nextId++, type, lat, lon, rot: normRot(rot), normal: { x: 0, y: 0, z: 1 }, tangent: { x: 0, y: 1, z: 0 }, pos: { x: 0, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 }, disabled: 0, flare: 0, placedFrame: w.frame };
  refreshWardGeometry(w, ward);
  w.wards.push(ward);
  w.stats.wardsPlaced++;
  w.events.push({ type: "wardPlaced", ward: ward.id, wardType: type, pos: { ...ward.pos } });
  return { ok: true, ward };
}

export function moveWard(w: World, id: number, lat: number, lon: number): boolean {
  const ward = w.wards.find((x) => x.id === id);
  if (!ward) return false;
  const check = canPlace(w, ward.type, lat, lon, id);
  if (!check.ok) { w.events.push({ type: "wardInvalid", reason: (check as { reason: string }).reason, lat, lon }); return false; }
  ward.lat = lat; ward.lon = lon; refreshWardGeometry(w, ward);
  w.events.push({ type: "wardMoved", ward: id, pos: { ...ward.pos } });
  return true;
}

export function rotateWard(w: World, id: number, delta: number): boolean {
  const ward = w.wards.find((x) => x.id === id);
  if (!ward || (!w.stasis && !w.god)) return false;
  ward.rot = normRot(ward.rot + delta);
  refreshWardGeometry(w, ward);
  w.events.push({ type: "wardRotated", ward: id });
  return true;
}

export function recallWard(w: World, id: number): boolean {
  const i = w.wards.findIndex((x) => x.id === id);
  if (i < 0 || (!w.stasis && !w.god)) return false;
  const [ward] = w.wards.splice(i, 1);
  w.events.push({ type: "wardRecalled", ward: id, pos: { ...ward.pos } });
  return true;
}

export function updateWards(w: World): void {
  for (const ward of w.wards) {
    if (ward.disabled > 0) ward.disabled--;
    if (ward.flare > 0) ward.flare--;
  }
}

export const normRot = (r: number): number => ((Math.round(r / WARD_RULES.rotationStepDeg) * WARD_RULES.rotationStepDeg) % 360 + 360) % 360;
