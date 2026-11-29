import { ATTUNEMENT, CHAIN, ECHO, GRAVITY, LANCE, NOVA, ROUTE, SLOW, SPELLS, type SpellId } from "../data/spells";
import { WARD_RULES, WARDS } from "../data/wards";
import { RESOURCES } from "../data/resources";
import { spellDamage } from "./damage";
import { blockPoint } from "./geometry";
import { addCharge } from "./overflow";
import type { SpatialHash } from "./spatial";
import { damageThreat } from "./threats";
import { wardOutput } from "./wards";
import type { Packet, Segment, Threat, Ward, World } from "./types";
import { add, angleBetween, DEG, dist, len, norm, pointSegmentDistance, rotateAround, scale, sub, type V3 } from "./vec";

const TIFF: V3 = { x: 0, y: 0.15, z: 0 };

export const wardUsable = (w: World, ward: Ward): boolean => ward.disabled <= 0 && w.boss?.examDisabled !== `ward:${ward.type}`;
export const spellUsable = (w: World, s: SpellId): boolean => w.boss?.examDisabled !== `spell:${s}`;

function baseDamage(w: World, spell: SpellId): number {
  return spellDamage({ base: SPELLS[spell].damage, mult: (1 + 0.3 * (w.boons.conductiveInk ?? 0)) * ATTUNEMENT[w.act - 1], sourceMult: 1, tier: w.act - 1, hopIndex: 0, hopFalloff: 1, routeMult: 1 });
}

function newPacket(w: World, spell: SpellId, origin: V3, dir: V3): Packet {
  return { spell, origin, dir, damage: baseDamage(w, spell), hopsLeft: CHAIN.hops + (w.boons.longArc ?? 0), hopIndex: 0, visited: new Set(), hit: new Set(),
    routed: false, amp: false, echo: false, releaseFrame: 0, castId: ++w.castId, fromWard: -1, segments: 0, mode: "emit", strikes: { n: 0 } };
}

const clone = (pk: Packet): Packet => ({ ...pk, origin: { ...pk.origin }, dir: { ...pk.dir } });

function segment(w: World, pk: Packet, a: V3, b: V3, kind: Segment["kind"]): void {
  pk.segments++;
  w.segments.push({ a: { ...a }, b: { ...b }, kind: pk.echo && kind === "chain" ? "echo" : kind, hop: pk.hopIndex, frame: w.frame, routed: pk.routed, amp: pk.amp });
}

/** Draws a→b unless Warden geometry blocks it. Returns false if blocked. */
function guarded(w: World, pk: Packet, a: V3, b: V3, kind: Segment["kind"]): boolean {
  const bp = blockPoint(w, a, b);
  if (bp) { segment(w, pk, a, bp, "blocked"); w.events.push({ type: "blocked", pos: bp }); return false; }
  segment(w, pk, a, b, kind);
  return true;
}

function nearestThreat(w: World, hash: SpatialHash, p: V3, range: number, skip?: Set<number>): Threat | null {
  let best: Threat | null = null; let bd: number = range;
  hash.query(p, range, (t) => {
    if (!t.alive || t.immune || skip?.has(t.id)) return;
    const d = dist(t.pos, p);
    if (d < bd || (d === bd && best && t.id < best.id)) { bd = d; best = t; }
  });
  return best;
}

/** Nearest ward or threat inside the output cone from o along d. */
function acquire(w: World, hash: SpatialHash, pk: Packet, o: V3, d: V3): { ward?: Ward; threat?: Threat } | null {
  const cone = ROUTE.outputConeDeg * DEG; const range = ROUTE.outputRange;
  let bestD = Infinity; let res: { ward?: Ward; threat?: Threat } | null = null;
  for (const ward of w.wards) {
    if (pk.visited.has(ward.id) || !wardUsable(w, ward)) continue;
    const v = sub(ward.pos, o); const l = len(v);
    if (l < 0.05 || l > range || angleBetween(v, d) > cone) continue;
    if (l < bestD) { bestD = l; res = { ward }; }
  }
  hash.query(add(o, scale(d, range * 0.5)), range * 0.5 + 0.5, (t) => {
    if (!t.alive || t.immune || pk.hit.has(t.id)) return;
    const v = sub(t.pos, o); const l = len(v);
    if (l > range || angleBetween(v, d) > cone) return;
    if (l < bestD || (l === bestD && res?.threat && t.id < res.threat.id)) { bestD = l; res = { threat: t }; }
  });
  return res;
}

function overflowGain(w: World): number {
  return RESOURCES.overflow.perHop * (1 + 0.5 * (w.boons.overcharge ?? 0)) * (w.modifiers.includes("overflowWeather") ? 1.5 : 1);
}

function strike(w: World, hash: SpatialHash, pk: Packet, from: V3, t: Threat): void {
  if (pk.segments >= ROUTE.maxSegmentsPerCast) return;
  if (!guarded(w, pk, from, t.pos, "chain")) return;
  const dmg = pk.damage * Math.pow(CHAIN.hopFalloff, pk.hopIndex);
  pk.hit.add(t.id);
  pk.strikes.n++;
  w.stats.hops++;
  addCharge(w.overflow, overflowGain(w));
  const res = damageThreat(w, t, dmg, { routed: pk.routed, amp: pk.amp, source: pk.spell, hop: pk.hopIndex });
  if (res === "absorbed") return;
  if (pk.hopsLeft <= 0) return;
  const next = nearestThreat(w, hash, t.pos, CHAIN.hopRange, pk.hit);
  if (next) { pk.hopsLeft--; pk.hopIndex++; strike(w, hash, pk, t.pos, next); return; }
  // No threat in reach: an unvisited ward in reach catches the arc (no hop cost).
  let bw: Ward | null = null; let bd: number = CHAIN.hopRange;
  for (const ward of w.wards) {
    if (pk.visited.has(ward.id) || !wardUsable(w, ward)) continue;
    const d = dist(ward.pos, t.pos);
    if (d < bd) { bd = d; bw = ward; }
  }
  if (bw && guarded(w, pk, t.pos, bw.pos, "chain")) enterWard(w, hash, pk, bw);
}

function emit(w: World, hash: SpatialHash, pk: Packet, o: V3, d: V3): void {
  if (pk.segments >= ROUTE.maxSegmentsPerCast) return;
  if (pk.spell === "lance") { fireLance(w, hash, pk, o, d); return; }
  if (pk.spell === "nova") { burst(w, hash, pk, add(o, scale(d, 1.0))); return; }
  if (pk.spell === "gravity") { openWell(w, pk, add(o, scale(d, GRAVITY.wardOffset))); return; }
  const c = acquire(w, hash, pk, o, d);
  if (!c) {
    segment(w, pk, o, add(o, scale(d, ROUTE.fizzleLength)), "fizzle");
    w.events.push({ type: "fizzle", pos: add(o, scale(d, ROUTE.fizzleLength)) });
    return;
  }
  if (c.ward) { if (guarded(w, pk, o, c.ward.pos, "chain")) enterWard(w, hash, pk, c.ward); return; }
  strike(w, hash, pk, o, c.threat!);
}

export function enterWard(w: World, hash: SpatialHash, pk: Packet, ward: Ward): void {
  pk.visited.add(ward.id);
  pk.routed = true;
  ward.flare = 12;
  if (w.stats.firstRedirectFrame < 0) w.stats.firstRedirectFrame = w.frame;
  w.events.push({ type: "wardFire", ward: ward.id, wardType: ward.type, pos: { ...ward.pos }, semitone: WARDS[ward.type].chimeSemitone, spell: pk.spell });
  if (w.spells.includes("echo") && !pk.echo && pk.spell !== "echo") {
    const e = clone(pk);
    e.echo = true; e.mode = "enter"; e.fromWard = ward.id; e.releaseFrame = w.frame + ECHO.delayFrames;
    e.damage = pk.damage * ECHO.damageScale; e.visited = new Set(); e.hit = new Set(); e.segments = 0; e.strikes = { n: 0 };
    w.packets.push(e);
  }
  switch (ward.type) {
    case "redirect":
      emit(w, hash, pk, ward.pos, ward.out);
      break;
    case "fork": {
      const angles = (w.boons.trifork ?? 0) > 0 ? [-WARD_RULES.forkAngleDeg, 0, WARD_RULES.forkAngleDeg] : [-WARD_RULES.forkAngleDeg, WARD_RULES.forkAngleDeg];
      for (const a of angles) {
        const child = clone(pk);
        child.damage = pk.damage * WARD_RULES.forkDamage;
        emit(w, hash, child, ward.pos, norm(rotateAround(ward.out, ward.normal, a * DEG)));
        pk.segments = Math.max(pk.segments, child.segments);
      }
      break;
    }
    case "fold": {
      const anti = scale(ward.pos, -1);
      segment(w, pk, ward.pos, anti, "chain");
      w.events.push({ type: "fold", from: { ...ward.pos }, to: anti });
      emit(w, hash, pk, anti, foldOutput(ward));
      if ((w.boons.mirrorFold ?? 0) > 0) emit(w, hash, clone(pk), ward.pos, ward.out);
      break;
    }
    case "amplifier": {
      const lens = (w.boons.lensOfAmplitude ?? 0) > 0;
      pk.damage *= WARD_RULES.ampDamage + (lens ? 0.25 : 0);
      if (!lens) pk.hopsLeft = Math.max(0, pk.hopsLeft - 1);
      pk.amp = true;
      emit(w, hash, pk, ward.pos, ward.out);
      break;
    }
    case "delay": {
      const held = clone(pk);
      held.mode = "emit"; held.origin = { ...ward.pos }; held.dir = { ...ward.out }; held.releaseFrame = w.frame + WARD_RULES.delayFrames;
      w.packets.push(held);
      w.events.push({ type: "delayHold", ward: ward.id, frames: WARD_RULES.delayFrames });
      break;
    }
  }
}

/** Fold exits from the antipode, keeping the ward's tangent heading and tilting out of the far side. */
export function foldOutput(ward: Ward): V3 { return wardOutput(scale(ward.normal, -1), ward.tangent); }

function fireLance(w: World, hash: SpatialHash, pk: Packet, o: V3, d: V3): void {
  let end = add(o, scale(d, LANCE.range));
  const bp = blockPoint(w, o, end);
  if (bp) end = bp;
  const hits: Threat[] = [];
  hash.query(add(o, scale(d, LANCE.range / 2)), LANCE.range / 2 + 1, (t) => {
    if (!t.alive || pk.hit.has(t.id)) return;
    if (pointSegmentDistance(t.pos, o, end) <= LANCE.width + t.radius) hits.push(t);
  });
  hits.sort((a, b) => dist(a.pos, o) - dist(b.pos, o) || a.id - b.id);
  for (const t of hits) {
    pk.hit.add(t.id); w.stats.hops++; addCharge(w.overflow, overflowGain(w));
    pk.strikes.n++;
    const r = damageThreat(w, t, pk.damage, { routed: pk.routed, amp: pk.amp, source: "lance", hop: 0 });
    if (r === "absorbed") { end = { ...t.pos }; break; }
  }
  segment(w, pk, o, end, bp ? "blocked" : "lance");
}

function burst(w: World, hash: SpatialHash, pk: Packet, at: V3): void {
  w.events.push({ type: "nova", pos: { ...at }, radius: NOVA.radius });
  hash.query(at, NOVA.radius + 0.5, (t) => {
    if (!t.alive || pk.hit.has(t.id)) return;
    if (dist(t.pos, at) > NOVA.radius + t.radius) return;
    pk.hit.add(t.id); w.stats.hops++; addCharge(w.overflow, overflowGain(w)); pk.strikes.n++;
    damageThreat(w, t, pk.damage, { routed: pk.routed, amp: pk.amp, source: "nova", hop: 0 });
  });
}

function openWell(w: World, pk: Packet, at: V3): void {
  w.fields.push({ kind: "gravity", pos: { ...at }, dir: null, radius: GRAVITY.radius, frames: GRAVITY.seconds * 60, strength: GRAVITY.pull });
  w.events.push({ type: "well", pos: { ...at }, frames: GRAVITY.seconds * 60 });
  void pk;
}

/**
 * Tiff's cast is network-first: it goes into the next live ward (round-robin), so the whole network fires.
 * Self-defence: a threat about to touch the bubble is struck directly. With no live ward, the cast goes straight
 * at the nearest threat in range.
 */
function cast(w: World, hash: SpatialHash, spell: SpellId): boolean {
  const range = spell === "lance" ? LANCE.castRange : spell === "nova" ? NOVA.castRange : spell === "gravity" ? GRAVITY.castRange : CHAIN.castRange;
  const pk = newPacket(w, spell, TIFF, { x: 0, y: 0, z: 1 });
  const nearest = spell === "gravity" ? densest(w, hash, range) : nearestThreat(w, hash, TIFF, range);
  const emergency = nearest && spell !== "gravity" && len(nearest.pos) - w.bubbleRadius < ROUTE.selfDefenseDistance;
  let ward: Ward | null = null;
  if (!emergency) {
    const live = w.wards.filter((wd) => wardUsable(w, wd) && wardLive(w, hash, wd));
    if (live.length) {
      live.sort((a, b) => a.id - b.id);
      const next = live.find((wd) => wd.id > w.lastWardCast) ?? live[0];
      ward = next; w.lastWardCast = next.id;
    }
  }
  if (ward) {
    if (!guarded(w, pk, TIFF, ward.pos, spell === "lance" ? "lance" : "chain")) { finishCast(w, pk); return true; }
    enterWard(w, hash, pk, ward);
  } else if (nearest) {
    const target = nearest;
    if (spell === "chain") strike(w, hash, pk, TIFF, target);
    else if (spell === "lance") fireLance(w, hash, pk, TIFF, norm(sub(target.pos, TIFF)));
    else if (spell === "nova") { if (guarded(w, pk, TIFF, target.pos, "nova")) burst(w, hash, pk, target.pos); }
    else if (spell === "gravity") { segment(w, pk, TIFF, target.pos, "gravity"); openWell(w, pk, target.pos); }
  } else return false;
  finishCast(w, pk);
  return true;
}

/** A ward is live when its output (or what it feeds) has something to acquire. */
function wardLive(w: World, hash: SpatialHash, wd: Ward): boolean {
  const probe = { visited: new Set([wd.id]), hit: new Set<number>() } as Packet;
  if (wd.type === "fork") {
    const angles = (w.boons.trifork ?? 0) > 0 ? [-WARD_RULES.forkAngleDeg, 0, WARD_RULES.forkAngleDeg] : [-WARD_RULES.forkAngleDeg, WARD_RULES.forkAngleDeg];
    return angles.some((a) => acquire(w, hash, probe, wd.pos, norm(rotateAround(wd.out, wd.normal, a * DEG))) !== null);
  }
  const o = wd.type === "fold" ? scale(wd.pos, -1) : wd.pos;
  return acquire(w, hash, probe, o, wd.type === "fold" ? foldOutput(wd) : wd.out) !== null;
}

function finishCast(w: World, pk: Packet): void {
  const n = pk.strikes.n;
  if (n > w.stats.maxChain) w.stats.maxChain = n;
  w.events.push({ type: "cast", spell: pk.spell, strikes: n, routed: pk.routed, echo: pk.echo });
}

function densest(w: World, hash: SpatialHash, range: number): Threat | null {
  let best: Threat | null = null; let bc = 0;
  for (const t of w.threats) {
    if (!t.alive || t.immune || len(t.pos) > range) continue;
    let c = 0; hash.query(t.pos, 3, (o) => { if (o.alive && dist(o.pos, t.pos) < 3) c++; });
    if (c > bc || (c === bc && best && t.id < best.id)) { bc = c; best = t; }
  }
  return best;
}

export function updateSpells(w: World, hash: SpatialHash): void {
  const rate = w.overflow.active > 0 ? 4 : 1;
  const cdMul = Math.pow(0.85, w.boons.quickStudy ?? 0);
  for (const s of w.spells) {
    const def = SPELLS[s];
    if (def.cooldown <= 0 || !spellUsable(w, s)) continue;
    const cd = (w.spellCooldowns[s] ?? 0) - rate;
    if (cd > 0) { w.spellCooldowns[s] = cd; continue; }
    w.spellCooldowns[s] = cast(w, hash, s) ? Math.round(def.cooldown * cdMul) : 0;
  }
  // Held packets (Delay, Echo) release on their frame.
  if (w.packets.length) {
    const due = w.packets.filter((p) => p.releaseFrame <= w.frame);
    w.packets = w.packets.filter((p) => p.releaseFrame > w.frame);
    for (const pk of due) {
      if (pk.mode === "enter") {
        const ward = w.wards.find((x) => x.id === pk.fromWard);
        if (ward && wardUsable(w, ward)) { segment(w, pk, ward.pos, ward.pos, "echo"); enterWard(w, hash, pk, ward); }
      } else {
        w.events.push({ type: "delayRelease", pos: { ...pk.origin } });
        emit(w, hash, pk, pk.origin, pk.dir);
      }
      finishCast(w, pk);
    }
  }
  updateFields(w, hash);
}

function updateFields(w: World, hash: SpatialHash): void {
  if (w.spells.includes("slow") && spellUsable(w, "slow")) {
    const r = w.bubbleRadius + SLOW.radius;
    hash.query({ x: 0, y: 0, z: 0 }, r, (t) => { if (t.alive && len(t.pos) < r) t.slow = Math.max(t.slow, SLOW.factor); });
    const cone = SLOW.coneHalfAngleDeg * DEG;
    for (const ward of w.wards) {
      if (!wardUsable(w, ward)) continue;
      hash.query(add(ward.pos, scale(ward.out, SLOW.coneLength / 2)), SLOW.coneLength / 2 + 0.5, (t) => {
        if (!t.alive) return;
        const v = sub(t.pos, ward.pos);
        if (len(v) < SLOW.coneLength && angleBetween(v, ward.out) < cone) t.slow = Math.max(t.slow, SLOW.factor);
      });
    }
  }
  for (const f of w.fields) {
    f.frames--;
    if (f.kind !== "gravity") continue;
    hash.query(f.pos, f.radius * 1.6, (t) => {
      if (!t.alive || t.boss !== "none") return;
      if (dist(t.pos, f.pos) < f.radius * 1.6) { t.pullTo = f.pos; t.pullT = Math.max(t.pullT, 2); }
    });
    if (f.frames % 30 === 0) {
      hash.query(f.pos, f.radius, (t) => {
        if (t.alive && dist(t.pos, f.pos) < f.radius) damageThreat(w, t, baseDamage(w, "gravity"), { routed: false, amp: false, source: "gravity", hop: 0 });
      });
    }
  }
  w.fields = w.fields.filter((f) => f.frames > 0);
}
