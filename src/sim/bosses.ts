import { BOSS_RULES, BOSSES, type BossId } from "../data/bosses";
import type { HitTarget } from "./damage";
import { bossDefeated } from "./director";
import { bubbleDamage, fireBolt, spawnMotes, spawnThreat } from "./threats";
import type { BossState, Threat, World } from "./types";
import { add, angleBetween, cross, DEG, dot, fromLatLon, len, lerp, norm, rotateAround, scale, sub, v3, type V3 } from "./vec";

const DT = 1 / 60;

function blankBoss(id: BossId): BossState {
  return { id, threatId: -1, partIds: [], age: 0, phase: 0, timer: 0, timer2: 0, stacks: 0, stored: 0,
    burstRadius: 0, burstAxis: v3(0, 1, 0), burstGaps: [], burstWarn: 0,
    examDisabled: "", examNext: "", examTimer: 0, examHitTaken: false, examPasses: 0,
    shapes: [], pathT: 0, ghost: [], exposed: 0, introFrames: 120 };
}

const core = (w: World): Threat | undefined => w.threats.find((t) => t.id === w.boss?.threatId);

export function spawnBoss(w: World, id: BossId): void {
  const def = BOSSES[id];
  const b = blankBoss(id);
  w.boss = b;
  const start = scale(fromLatLon(10, w.rng.range(0, 360)), 9);
  const coreFamily = id === "compounder" ? "gobbler" : id === "examiner" ? "watcher" : id === "warden" || id === "serpent" ? "fracture" : "sentry";
  const c = spawnThreat(w, coreFamily, start, -1, { boss: id === "serpent" ? "head" : "core", hp: def.hp, radius: id === "serpent" ? 0.55 : 0.9, value: 0 });
  b.threatId = c.id;
  if (id === "sentryPrime") { c.immune = true; spawnSentryNodes(w, b, c); }
  if (id === "serpent") {
    for (let i = 0; i < BOSS_RULES.serpent.segments; i++) {
      const s = spawnThreat(w, "fracture", start, -1, { boss: "segment", hp: 1e9, radius: 0.42 - i * 0.012, value: 0 });
      b.partIds.push(s.id);
    }
  }
  w.events.push({ type: "bossSpawn", boss: id, name: def.displayName });
}

function spawnSentryNodes(w: World, b: BossState, c: Threat): void {
  b.partIds = [];
  for (let i = 0; i < BOSS_RULES.sentryPrime.nodes; i++) {
    const n = spawnThreat(w, "sentry", c.pos, -1, { boss: "node", hp: BOSS_RULES.sentryPrime.nodeHp * (1 + 0.2 * b.phase), routedOnly: true, radius: 0.36, value: 0 });
    b.partIds.push(n.id);
  }
  c.immune = true;
}

export function bossHitTarget(w: World, t: Threat): HitTarget {
  const b = w.boss;
  const def = b ? BOSSES[b.id] : null;
  const c = core(w);
  const exposedMult = b?.id === "examiner" ? BOSS_RULES.examiner.exposedMult : BOSS_RULES.sentryPrime.coreExposedMult;
  return {
    isBoss: t.boss === "core" || t.boss === "head",
    exposed: (b?.exposed ?? 0) > 0,
    exposedMult,
    damageReduction: b?.id === "compounder" ? b.stacks * BOSS_RULES.compounder.stackDamageReduction : 0,
    bossAge: (b?.age ?? 0) / 60,
    bossTtk: def?.ttkSeconds ?? 0,
    bossHpFrac: c ? c.hp / c.maxHp : 1
  };
}

export function onBossPartDamaged(w: World, t: Threat, d: number): void {
  if (t.boss === "segment") {
    const head = core(w);
    t.hp = t.maxHp;
    if (head && head.alive) {
      head.hp -= d * BOSS_RULES.serpent.bodyMult;
      head.hitFlash = 4;
      if (head.hp <= 0) { head.alive = false; onBossPartKilled(w, head); }
    }
  }
}

export function onBossPartKilled(w: World, t: Threat): void {
  const b = w.boss;
  if (!b) return;
  if (t.boss === "node") {
    const left = b.partIds.filter((id) => w.threats.find((x) => x.id === id)?.alive);
    w.events.push({ type: "nodeBroken", left: left.length, pos: { ...t.pos } });
    if (left.length === 0) {
      const c = core(w);
      if (c) { c.immune = false; b.exposed = 60 * 14; w.events.push({ type: "coreExposed" }); }
    }
    return;
  }
  if (t.boss === "core" || t.boss === "head") {
    for (const id of b.partIds) { const p = w.threats.find((x) => x.id === id); if (p) p.alive = false; }
    if (b.id === "compounder" && b.stored > 0) spawnMotes(w, t.pos, b.stored * BOSS_RULES.compounder.storedReturn);
    w.events.push({ type: "bossDefeated", boss: b.id, pos: { ...t.pos } });
    bossDefeated(w);
  }
}

function orbit(c: Threat, radius: number, speed: number, tilt: number, age: number): void {
  const a = age * DT * speed + c.orbitAngle;
  const p = { x: Math.sin(a) * radius, y: Math.sin(a * 0.7) * radius * tilt, z: Math.cos(a) * radius };
  c.pos = age < 120 ? lerp(c.pos, p, 0.05) : p;
}

export function updateBoss(w: World): void {
  const b = w.boss;
  if (!b) return;
  const c = core(w);
  if (!c || !c.alive) return;
  b.age++;
  if (b.introFrames > 0) b.introFrames--;
  if (b.exposed > 0) b.exposed--;
  if (c.hitFlash > 0) c.hitFlash--;
  switch (b.id) {
    case "sentryPrime": updateSentryPrime(w, b, c); break;
    case "compounder": updateCompounder(w, b, c); break;
    case "examiner": updateExaminer(w, b, c); break;
    case "warden": updateWarden(w, b, c); break;
    case "serpent": updateSerpent(w, b, c); break;
  }
}

function updateSentryPrime(w: World, b: BossState, c: Threat): void {
  const R = BOSS_RULES.sentryPrime;
  orbit(c, R.orbit, R.orbitSpeed, 0.18, b.age);
  const alive = b.partIds.map((id) => w.threats.find((x) => x.id === id)).filter((x): x is Threat => !!x && x.alive);
  const up = v3(0, 1, 0);
  const side = norm(cross(c.pos, up));
  alive.forEach((n, i) => {
    const a = (i / R.nodes) * Math.PI * 2 + b.age * 0.02;
    const off = add(scale(side, Math.cos(a) * R.nodeOffset), scale(up, Math.sin(a) * R.nodeOffset));
    n.pos = add(c.pos, off);
    if (n.hitFlash > 0) n.hitFlash--;
  });
  if (b.exposed <= 0 && alive.length === 0) { b.phase++; spawnSentryNodes(w, b, c); w.events.push({ type: "nodesRestored" }); }
  b.timer++;
  if (b.timer >= R.volleyFrames) {
    b.timer = 0;
    for (let i = 0; i < R.volleyCount; i++) {
      const jitter = { x: w.rng.range(-0.8, 0.8), y: w.rng.range(-0.8, 0.8), z: w.rng.range(-0.8, 0.8) };
      fireBolt(w, add(c.pos, jitter), R.boltSpeed, R.boltDamage, BOSSES.sentryPrime.telegraphFrames, "sentryPrime");
    }
  }
}

function updateCompounder(w: World, b: BossState, c: Threat): void {
  const R = BOSS_RULES.compounder;
  orbit(c, R.orbit, R.orbitSpeed, 0.6, b.age);
  for (const m of w.motes) {
    if (!m.alive) continue;
    if (len(sub(m.pos, c.pos)) < 2.2) {
      m.alive = false; b.stored += m.value;
      if (b.stacks < R.maxStacks) { b.stacks++; w.events.push({ type: "compoundStack", stacks: b.stacks }); }
    }
  }
  b.timer2++;
  if (b.timer2 >= R.accrualFrames) {
    b.timer2 = 0;
    for (let i = 0; i < 2; i++) spawnThreat(w, "accrual", add(c.pos, { x: w.rng.range(-1, 1), y: w.rng.range(-1, 1), z: w.rng.range(-1, 1) }), -1, { boss: "add" });
  }
  // Compound Burst: announced, then a ring closes on the bubble. Wards in the ring's plane hold gaps open.
  b.timer++;
  const warn = BOSSES.compounder.telegraphFrames;
  if (b.burstRadius <= 0 && b.burstWarn <= 0 && b.timer >= R.burstFrames - warn) {
    b.burstWarn = warn;
    b.burstAxis = norm({ x: w.rng.range(-0.4, 0.4), y: 1, z: w.rng.range(-0.4, 0.4) });
    b.burstAxis = w.rng.next() < 0.5 ? b.burstAxis : norm(cross(b.burstAxis, { x: 1, y: 0, z: 0 }));
    const basis = norm(cross(b.burstAxis, { x: 0.3, y: 0.1, z: 1 }));
    b.burstGaps = [];
    for (let i = 0; i < R.burstGapsBase; i++) b.burstGaps.push(rotateAround(basis, b.burstAxis, w.rng.range(0, Math.PI * 2)));
    w.events.push({ type: "burstWarn", axis: b.burstAxis });
  }
  if (b.burstWarn > 0) { b.burstWarn--; if (b.burstWarn === 0) { b.burstRadius = 11; b.timer = 0; w.events.push({ type: "burstLaunch" }); } }
  if (b.burstRadius > 0) {
    b.burstRadius -= R.burstSpeed * DT * 3;
    if (b.burstRadius <= w.bubbleRadius) {
      const covered = burstCoverage(w, b);
      const dmg = R.burstDamage * (1 - covered);
      b.burstRadius = 0;
      if (dmg > 0.01) bubbleDamage(w, dmg, b.burstGaps[0] ? norm(cross(b.burstAxis, b.burstGaps[0])) : b.burstAxis, "compounder");
      w.events.push({ type: "burstHit", covered });
    }
  }
}

/** Fraction of the burst ring protected by its gaps and by wards lying in the ring's plane. */
export function burstCoverage(w: World, b: BossState): number {
  const R = BOSS_RULES.compounder;
  const ref = norm(cross(b.burstAxis, { x: 0.3, y: 0.1, z: 1 }));
  let covered = 0; const N = 72;
  const wardsInPlane = w.wards.filter((wd) => Math.abs(dot(wd.normal, b.burstAxis)) < Math.sin(24 * DEG));
  for (let i = 0; i < N; i++) {
    const p = rotateAround(ref, b.burstAxis, (i / N) * Math.PI * 2);
    if (b.burstGaps.some((g) => angleBetween(g, p) < R.gapHalfDeg * DEG) || wardsInPlane.some((wd) => angleBetween(wd.normal, p) < R.wardGapHalfDeg * DEG)) covered++;
  }
  return covered / N;
}

const EXAM_POOL = (w: World): string[] => {
  const opts: string[] = [];
  if (w.spells.length > 1) for (const s of w.spells) if (s !== "echo") opts.push(`spell:${s}`);
  for (const t of new Set(w.wards.map((x) => x.type))) opts.push(`ward:${t}`);
  if (opts.length === 0) opts.push("ward:fork", "ward:redirect");
  return opts;
};

function updateExaminer(w: World, b: BossState, c: Threat): void {
  const R = BOSS_RULES.examiner;
  orbit(c, R.orbit, R.orbitSpeed, 0.4, b.age);
  const lead = BOSSES.examiner.telegraphFrames;
  // Cycle: card shown (lead) → round (roundFrames) → rest (240).
  const cycle = lead + R.roundFrames + 240;
  const t = (b.age - 150) % cycle;
  if (b.age < 150) return;
  if (t === 0) { const pool = EXAM_POOL(w); b.examNext = pool[w.rng.int(0, pool.length - 1)]; w.events.push({ type: "examCard", exam: b.examNext }); }
  if (t === lead) {
    b.examDisabled = b.examNext; b.examNext = ""; b.examTimer = R.roundFrames; b.examHitTaken = false;
    w.events.push({ type: "examStart", exam: b.examDisabled });
    for (let i = 0; i < R.adds; i++) {
      const p = scale(fromLatLon(w.rng.range(-50, 50), w.rng.range(0, 360)), w.bubbleRadius + 8);
      spawnThreat(w, i % 2 ? "watcher" : "nibbler", p, -1, { boss: "add" });
    }
  }
  if (b.examTimer > 0) {
    b.examTimer--;
    if (b.examTimer === 0) {
      const pass = !b.examHitTaken;
      if (pass) { b.examPasses++; w.insight += R.passInsight; w.stats.insightEarned += R.passInsight; b.exposed = 300; }
      w.events.push({ type: pass ? "examPass" : "examFail", exam: b.examDisabled });
      b.examDisabled = "";
    }
  }
}

function randomShape(w: World): V3[] {
  const center = fromLatLon(w.rng.range(-45, 45), w.rng.range(0, 360));
  const kind = w.rng.int(0, 2);
  const n = kind === 0 ? 2 : kind === 1 ? 3 : 4;
  const size = kind === 0 ? 38 : 30;
  const axis = center;
  let start = norm(cross(center, { x: 0, y: 1, z: 0.001 }));
  start = rotateAround(start, axis, w.rng.range(0, Math.PI));
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const spoke = rotateAround(start, axis, (i / n) * Math.PI * 2);
    pts.push(norm(add(scale(center, Math.cos(size * DEG)), scale(spoke, Math.sin(size * DEG)))));
  }
  if (kind === 0) { pts[1] = norm(add(scale(center, Math.cos(size * DEG)), scale(start, -Math.sin(size * DEG)))); return pts; }
  pts.push(pts[0]);
  return pts;
}

function updateWarden(w: World, b: BossState, c: Threat): void {
  const R = BOSS_RULES.warden;
  orbit(c, R.orbit, R.orbitSpeed, 0.5, b.age);
  b.timer++;
  if (b.timer >= R.shapeFrames || b.age === 90) {
    b.timer = 0;
    if (b.shapes.length >= R.maxShapes) b.shapes.shift();
    b.shapes.push({ id: w.nextId++, points: randomShape(w), radius: w.bubbleRadius + R.shellOffset, drawn: 0, life: R.shapeLife });
    w.events.push({ type: "shapeDraw" });
  }
  for (const s of b.shapes) { s.drawn = Math.min(1, s.drawn + 1 / R.drawFrames); s.life--; }
  b.shapes = b.shapes.filter((s) => s.life > 0);
  b.timer2++;
  if (b.timer2 >= 420) {
    b.timer2 = 0;
    spawnThreat(w, "sentry", scale(fromLatLon(w.rng.range(-40, 40), w.rng.range(0, 360)), w.bubbleRadius + 8), -1, { boss: "add" });
  }
}

export function serpentPoint(t: number, radius: number): V3 {
  const phi = 0.95 * Math.sin(t * 0.41) + 0.25 * Math.sin(t * 1.3);
  return { x: Math.cos(t) * Math.cos(phi) * radius, y: Math.sin(phi) * radius, z: Math.sin(t) * Math.cos(phi) * radius };
}

function updateSerpent(w: World, b: BossState, c: Threat): void {
  const R = BOSS_RULES.serpent;
  const frac = c.hp / c.maxHp;
  const phase = frac > R.phaseThresholds[0] ? 0 : frac > R.phaseThresholds[1] ? 1 : 2;
  if (phase !== b.phase) {
    b.phase = phase;
    w.events.push({ type: "serpentPhase", phase });
    for (const pole of [1, -1]) for (let i = 0; i < 3 + phase; i++) {
      spawnThreat(w, "fracture", { x: w.rng.range(-1.5, 1.5), y: pole * (w.bubbleRadius + 9 + i), z: w.rng.range(-1.5, 1.5) }, -1, { boss: "add" });
    }
  }
  const radius = R.coilRadius - phase * 0.9 + Math.sin(b.age * 0.01) * 0.6;
  const speed = (R.speed + phase * 0.5) / radius;
  b.pathT += speed * DT;
  const k = Math.min(1, b.age / 150);
  c.pos = scale(serpentPoint(b.pathT, radius), 0.6 + 0.4 * k);
  b.partIds.forEach((id, i) => {
    const s = w.threats.find((x) => x.id === id);
    if (s) s.pos = scale(serpentPoint(b.pathT - ((i + 1) * R.segmentSpacing) / radius, radius), 0.6 + 0.4 * k);
  });
  b.ghost = [];
  for (let i = 1; i <= 6; i++) b.ghost.push(serpentPoint(b.pathT + speed * DT * (BOSSES.serpent.telegraphFrames / 6) * i, radius));
  b.timer++;
  if (b.timer >= 300 - phase * 70) {
    b.timer = 0;
    fireBolt(w, c.pos, 2.2 + phase * 0.4, 5 + phase * 2, BOSSES.serpent.telegraphFrames, "serpent");
    w.events.push({ type: "serpentCrack" });
  }
}
