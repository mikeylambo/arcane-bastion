import { ENEMY_RULES, FAMILIES, type FamilyId } from "../data/enemies";
import { RESOURCES } from "../data/resources";
import { applyHit, scoreForKill } from "./damage";
import { onBossPartDamaged, onBossPartKilled, bossHitTarget } from "./bosses";
import type { Threat, World } from "./types";
import { add, dist, len, norm, rotateAround, scale, sub, v3, type V3 } from "./vec";

const DT = 1 / 60;

export interface SpawnOpts { hpMult?: number; boss?: Threat["boss"]; routedOnly?: boolean; immune?: boolean; radius?: number; speed?: number; hp?: number; value?: number }

export function spawnThreat(w: World, family: FamilyId, pos: V3, formation: number, opts: SpawnOpts = {}): Threat {
  const f = FAMILIES[family];
  const hpMult = opts.hpMult ?? ENEMY_RULES.hpByAct[w.act - 1];
  const hp = opts.hp ?? f.hp * hpMult;
  let t = w.threats.find((x) => !x.alive && x.boss === "none" && opts.boss === undefined);
  if (!t) {
    t = { id: 0, family, alive: true, pos: v3(), vel: v3(), hp, maxHp: hp, radius: 0, speed: 0, contact: 0, value: 0, formation, timer: 0, phase: 0,
      orbitAngle: 0, orbitAxis: v3(0, 1, 0), stored: 0, shield: false, slow: 0, pullTo: null, pullT: 0, boss: "none", routedOnly: false,
      immune: false, spawnFrame: 0, aimWard: -1, hitFlash: 0 };
    w.threats.push(t);
  }
  t.id = w.nextId++;
  t.family = family; t.alive = true; t.pos = { ...pos }; t.vel = v3();
  t.hp = hp; t.maxHp = hp; t.radius = opts.radius ?? f.radius; t.speed = opts.speed ?? f.speed; t.contact = f.contact;
  t.value = opts.value ?? f.value * (1 + 0.25 * (w.act - 1));
  t.formation = formation; t.timer = 0; t.phase = 0; t.orbitAngle = Math.atan2(pos.x, pos.z); t.orbitAxis = v3(0, 1, 0);
  t.stored = 0; t.shield = family === "null"; t.slow = 0; t.pullTo = null; t.pullT = 0;
  t.boss = opts.boss ?? "none"; t.routedOnly = opts.routedOnly ?? false; t.immune = opts.immune ?? false;
  t.spawnFrame = w.frame; t.aimWard = -1; t.hitFlash = 0;
  if (family === "riftRat") t.timer = w.rng.int(0, ENEMY_RULES.riftBlinkFrames);
  if (family === "watcher") t.timer = w.rng.int(60, ENEMY_RULES.watcherPulseFrames);
  if (family === "sentry") t.timer = w.rng.int(60, ENEMY_RULES.sentryFireFrames);
  w.events.push({ type: "spawn", id: t.id, family, boss: t.boss });
  return t;
}

export interface HitInfo { routed: boolean; amp: boolean; source: string; hop: number }

/** Returns "absorbed" when a Null swallows the beam, "deflect" when immune, else whether it died. */
export function damageThreat(w: World, t: Threat, amount: number, info: HitInfo): "absorbed" | "deflect" | "hit" | "kill" {
  if (!t.alive) return "deflect";
  if (t.immune || (t.routedOnly && !info.routed)) { w.events.push({ type: "deflect", id: t.id, pos: { ...t.pos } }); return "deflect"; }
  if (t.shield && !info.amp) { t.shield = false; w.events.push({ type: "absorb", id: t.id, pos: { ...t.pos } }); return "absorbed"; }
  if (t.shield && info.amp) t.shield = false;
  let d = amount;
  if (t.boss !== "none") d = applyHit(d, bossHitTarget(w, t));
  t.hp -= d;
  t.hitFlash = 6;
  w.events.push({ type: "hit", id: t.id, pos: { ...t.pos }, dmg: d, source: info.source, hop: info.hop, family: t.family, boss: t.boss });
  if (t.boss !== "none") onBossPartDamaged(w, t, d);
  if (t.hp <= 0) { killThreat(w, t, info); return "kill"; }
  return "hit";
}

export function killThreat(w: World, t: Threat, info: HitInfo | null): void {
  if (!t.alive) return;
  t.alive = false;
  const actMult = RESOURCES.score.actMultipliers[w.act - 1];
  const gr = w.modifiers.includes("goldRush") ? 1.4 : 1;
  const le = w.modifiers.includes("lineExam") ? 1.2 : 1;
  const gp = w.modifiers.includes("geometricProof") ? 1.25 : 1;
  const value = t.value * gr * le * gp;
  const storedReturn = t.family === "gobbler" ? ENEMY_RULES.gobbleValueReturn : t.family === "accrual" ? ENEMY_RULES.accrualBonus : 1;
  const total = value + t.stored * storedReturn;
  if (t.boss === "none" || t.boss === "add") {
    const s = scoreForKill(t.value * gp, actMult);
    w.score += s; w.stats.killScore += s; w.actScore[w.act - 1] += s;
    w.stats.kills++;
    if (info?.routed) w.stats.routedKills++;
  }
  spawnMotes(w, t.pos, total);
  w.events.push({ type: "kill", id: t.id, pos: { ...t.pos }, family: t.family, boss: t.boss, routed: info?.routed ?? false });
  if (t.family === "fracture") {
    for (let i = 0; i < ENEMY_RULES.fractureSplit; i++) {
      const off = { x: w.rng.range(-0.6, 0.6), y: w.rng.range(-0.6, 0.6), z: w.rng.range(-0.6, 0.6) };
      spawnThreat(w, "shard", add(t.pos, off), t.formation);
    }
  }
  if (t.boss !== "none") onBossPartKilled(w, t);
}

export function spawnMotes(w: World, pos: V3, value: number): void {
  if (value <= 0) return;
  const n = Math.max(1, Math.min(4, Math.round(value / 8)));
  for (let i = 0; i < n; i++) {
    const vel = { x: w.rng.range(-1.2, 1.2), y: w.rng.range(-0.4, 1.6), z: w.rng.range(-1.2, 1.2) };
    let m = w.motes.find((x) => !x.alive);
    if (!m) { m = { pos: v3(), vel: v3(), value: 0, alive: true, age: 0 }; w.motes.push(m); }
    m.pos = { ...pos }; m.vel = vel; m.value = value / n; m.alive = true; m.age = 0;
  }
}

function moveToward(t: Threat, target: V3, speed: number): void {
  const d = sub(target, t.pos); const l = len(d);
  if (l < 1e-4) return;
  const step = Math.min(l, speed * DT);
  t.vel = scale(d, speed / l);
  t.pos.x += (d.x / l) * step; t.pos.y += (d.y / l) * step; t.pos.z += (d.z / l) * step;
}

const ORIGIN = v3();

export function updateThreats(w: World): void {
  const R = w.bubbleRadius;
  for (const t of w.threats) {
    if (!t.alive) continue;
    if (t.hitFlash > 0) t.hitFlash--;
    if (t.boss !== "none" && t.boss !== "add") continue; // bosses move in bosses.ts
    const slowMul = 1 - Math.min(0.6, t.slow);
    t.slow = 0;
    if (t.pullT > 0 && t.pullTo) {
      t.pullT--;
      moveToward(t, t.pullTo, 3.2 * slowMul);
      if (t.pullT <= 0) t.pullTo = null;
      checkContact(w, t, R);
      continue;
    }
    const sp = t.speed * slowMul;
    const r = len(t.pos);
    switch (t.family) {
      case "riftRat": {
        t.timer++;
        moveToward(t, ORIGIN, sp);
        if (t.timer >= ENEMY_RULES.riftBlinkFrames) {
          t.timer = 0;
          const from = { ...t.pos };
          const nr = Math.max(R + t.radius + 0.25, r - ENEMY_RULES.riftBlinkDistance);
          t.pos = scale(norm(t.pos), nr);
          w.events.push({ type: "blink", id: t.id, from, to: { ...t.pos } });
        }
        break;
      }
      case "watcher": {
        if (t.phase === 0) {
          moveToward(t, ORIGIN, Math.max(sp, 1.0));
          if (r <= ENEMY_RULES.watcherOrbit) { t.phase = 1; t.orbitAxis = norm({ x: t.pos.z * 0.2, y: 1, z: -t.pos.x * 0.2 }); }
        } else {
          t.pos = rotateAround(t.pos, t.orbitAxis, (sp / Math.max(1, r)) * DT);
          t.timer--;
          if (t.timer === ENEMY_RULES.watcherTelegraphFrames) {
            const ward = nearestWard(w, t.pos);
            t.aimWard = ward ? ward.id : -1;
            if (ward) w.events.push({ type: "watcherAim", id: t.id, ward: ward.id });
          }
          if (t.timer <= 0) {
            t.timer = ENEMY_RULES.watcherPulseFrames;
            const ward = w.wards.find((x) => x.id === t.aimWard);
            if (ward) {
              ward.disabled = ENEMY_RULES.watcherDisableFrames;
              w.segments.push({ a: { ...t.pos }, b: { ...ward.pos }, kind: "watcher", hop: 0, frame: w.frame, routed: false, amp: false });
              w.events.push({ type: "wardDisabled", ward: ward.id, pos: { ...ward.pos } });
            }
            t.aimWard = -1;
          }
        }
        break;
      }
      case "sentry": {
        if (t.phase === 0) {
          moveToward(t, ORIGIN, Math.max(sp, 0.9));
          if (r <= ENEMY_RULES.sentryPark) t.phase = 1;
        } else {
          t.timer--;
          if (t.timer <= 0) {
            t.timer = ENEMY_RULES.sentryFireFrames;
            fireBolt(w, t.pos, ENEMY_RULES.sentryBoltSpeed, ENEMY_RULES.sentryBoltDamage, ENEMY_RULES.sentryTelegraphFrames, "sentry");
          }
        }
        break;
      }
      case "accrual": {
        const m = nearestMote(w, t.pos, 8);
        if (m) {
          moveToward(t, m.pos, sp * 1.4);
          if (dist(m.pos, t.pos) < 0.5) { m.alive = false; t.stored += m.value; t.radius = Math.min(0.55, t.radius + 0.02); w.events.push({ type: "moteStolen", id: t.id }); }
        } else moveToward(t, ORIGIN, sp);
        break;
      }
      case "gobbler":
      case "nibbler": {
        moveToward(t, ORIGIN, sp);
        const reach = t.family === "gobbler" ? ENEMY_RULES.gobbleRadius : ENEMY_RULES.moteSnatchRadius;
        const m = nearestMote(w, t.pos, reach);
        if (m) {
          m.alive = false; t.stored += m.value;
          if (t.family === "gobbler") t.radius = Math.min(0.6, t.radius + 0.03);
          w.events.push({ type: "moteStolen", id: t.id });
        }
        break;
      }
      default:
        moveToward(t, ORIGIN, sp);
    }
    checkContact(w, t, R);
  }
}

function checkContact(w: World, t: Threat, R: number): void {
  if (!t.alive) return;
  if (len(t.pos) <= R + t.radius) {
    const dir = norm(t.pos);
    t.alive = false;
    bubbleDamage(w, t.contact, dir, t.family);
    w.events.push({ type: "dissolve", id: t.id, pos: { ...t.pos } });
  }
}

export function bubbleDamage(w: World, amount: number, dir: V3, source: string): void {
  const bulwark = 1 - 0.2 * (w.boons.bulwarkGlass ?? 0);
  const d = w.god ? 0 : amount * bulwark;
  w.integrity = Math.max(0, w.integrity - d);
  w.stats.damageTaken += d;
  w.cracks.push(dir);
  if (w.cracks.length > 24) w.cracks.shift();
  if (w.boss && w.boss.examTimer > 0) w.boss.examHitTaken = true;
  w.events.push({ type: "bubbleHit", dir, amount: d, source });
}

export function fireBolt(w: World, from: V3, speed: number, damage: number, wait: number, source: string): void {
  let b = w.bolts.find((x) => !x.alive);
  if (!b) { b = { pos: v3(), vel: v3(), damage: 0, alive: true, wait: 0, from: "" }; w.bolts.push(b); }
  b.pos = { ...from }; b.vel = scale(norm(scale(from, -1)), speed); b.damage = damage; b.alive = true; b.wait = wait; b.from = source;
  w.events.push({ type: "boltTelegraph", pos: { ...from }, wait });
}

export function updateBolts(w: World): void {
  const R = w.bubbleRadius;
  for (const b of w.bolts) {
    if (!b.alive) continue;
    if (b.wait > 0) { b.wait--; continue; }
    b.pos.x += b.vel.x * DT; b.pos.y += b.vel.y * DT; b.pos.z += b.vel.z * DT;
    if (len(b.pos) <= R) { b.alive = false; bubbleDamage(w, b.damage, norm(b.pos), b.from); }
  }
}

export function nearestMote(w: World, p: V3, range: number) {
  let best = null; let bd = range * range;
  for (const m of w.motes) {
    if (!m.alive) continue;
    const d = (m.pos.x - p.x) ** 2 + (m.pos.y - p.y) ** 2 + (m.pos.z - p.z) ** 2;
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

export function nearestWard(w: World, p: V3) {
  let best = null; let bd = Infinity;
  for (const ward of w.wards) { const d = dist(ward.pos, p); if (d < bd) { bd = d; best = ward; } }
  return best;
}

export function updateMotes(w: World): void {
  const R = w.bubbleRadius;
  for (const m of w.motes) {
    if (!m.alive) continue;
    m.age++;
    const toC = scale(m.pos, -1); const l = len(toC) || 1;
    const pull = Math.min(26, 4 + m.age * 0.35);
    m.vel.x = m.vel.x * 0.92 + (toC.x / l) * pull * DT * 4;
    m.vel.y = m.vel.y * 0.92 + (toC.y / l) * pull * DT * 4;
    m.vel.z = m.vel.z * 0.92 + (toC.z / l) * pull * DT * 4;
    m.pos.x += m.vel.x * DT; m.pos.y += m.vel.y * DT; m.pos.z += m.vel.z * DT;
    if (len(m.pos) <= R * 0.9 || m.age > 400) {
      m.alive = false;
      w.insight += m.value; w.stats.insightEarned += m.value;
      w.events.push({ type: "moteCollect", value: m.value });
    }
  }
}
