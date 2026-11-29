import { ACTS, FORMATION_CAP, WAVE_RULES } from "../data/acts";
import { BOON_ORDER, BOONS, type BoonId } from "../data/boons";
import { BOSS_ORDER } from "../data/bosses";
import { ACT_FAMILY_WEIGHTS, type FamilyId } from "../data/enemies";
import { MODIFIER_ORDER, type ModifierId } from "../data/modifiers";
import { RESOURCES } from "../data/resources";
import { SPELLS, type SpellId } from "../data/spells";
import { spawnBoss } from "./bosses";
import { spawnThreat } from "./threats";
import type { DraftOption, Formation, FormationKind, World } from "./types";
import { refreshWardGeometry } from "./wards";
import { add, fromLatLon, len, norm, rotateAround, scale, type V3 } from "./vec";

export const actDef = (w: World) => ACTS[w.act - 1];

export function aliveCounts(w: World): { bodies: number; formations: number } {
  let bodies = 0;
  for (const t of w.threats) if (t.alive && t.boss === "none") bodies++;
  let formations = 0;
  for (const f of w.formations) if (f.alive) formations++;
  return { bodies, formations };
}

/** Pick a spawn direction for this act's geometry (GDD Levels table). */
export function spawnDirection(w: World): V3 {
  const a = actDef(w);
  const lon = w.rng.range(0, 360);
  if (w.modifiers.includes("lineExam")) return fromLatLon(w.rng.pick([-30, 0, 30]), Math.round(lon / 45) * 45);
  if (w.modifiers.includes("geometricProof")) {
    const verts = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
    const v = w.rng.pick(verts); return norm({ x: v[0], y: v[1] * 0.6, z: v[2] });
  }
  switch (a.container) {
    case "ring": return fromLatLon(w.rng.range(-10, 10), lon);
    case "bands": return fromLatLon(w.rng.pick([-30, 0, 30]) + w.rng.range(-5, 5), lon);
    case "lattice": {
      const nodes = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [1, 1, 1], [1, 1, -1], [-1, 1, 1], [-1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, -1, 1], [-1, -1, -1], [0, 1, 1], [0, -1, 1], [1, 1, 0], [-1, 1, 0]];
      const v = w.rng.pick(nodes); return norm({ x: v[0], y: v[1] * 0.75, z: v[2] });
    }
    default: return fromLatLon(Math.asin(w.rng.range(-0.92, 0.92)) * 57.29578, lon);
  }
}

function pickFamily(w: World): FamilyId {
  const weights = { ...ACT_FAMILY_WEIGHTS[w.act] } as Partial<Record<FamilyId, number>>;
  if (w.modifiers.includes("manaStorm")) weights.sentry = (weights.sentry ?? 0.5) * 1.8;
  if (w.modifiers.includes("goldRush")) { weights.accrual = (weights.accrual ?? 0.5) * 2; weights.gobbler = (weights.gobbler ?? 0.5) * 1.6; }
  return w.rng.weighted(weights);
}

export function spawnFormation(w: World, family: FamilyId, size: number, dir: V3, kind: FormationKind, dist: number): Formation {
  const f: Formation = { id: w.nextId++, kind, alive: true, members: [], dir, urgency: 0, spawnFrame: w.frame };
  const tight = w.modifiers.includes("gravityBloom") ? 0.6 : 1;
  const side = norm(rotateAround({ x: dir.z, y: 0, z: -dir.x }, dir, 0.3));
  const up = norm({ x: dir.y * side.z - dir.z * side.y, y: dir.z * side.x - dir.x * side.z, z: dir.x * side.y - dir.y * side.x });
  for (let i = 0; i < size; i++) {
    let off: V3;
    if (kind === "ring") { const a = (i / size) * Math.PI * 2; off = add(scale(side, Math.cos(a) * 1.6), scale(up, Math.sin(a) * 1.6)); }
    else if (kind === "column" || kind === "lane") off = add(scale(dir, i * 0.7), scale(side, w.rng.range(-0.3, 0.3)));
    else off = { x: w.rng.range(-1, 1) * 1.3 * tight, y: w.rng.range(-1, 1) * 0.9 * tight, z: w.rng.range(-1, 1) * 1.3 * tight };
    const p = add(scale(dir, dist), off);
    const t = spawnThreat(w, family, p, f.id);
    f.members.push(t.id);
  }
  w.formations.push(f);
  w.events.push({ type: "formation", id: f.id, dir, family, size });
  return f;
}

function updateFormations(w: World): void {
  const byId = new Map(w.threats.map((t) => [t.id, t] as const));
  for (const f of w.formations) {
    if (!f.alive) continue;
    let cx = 0, cy = 0, cz = 0, n = 0; let nearest = Infinity;
    for (const id of f.members) {
      const t = byId.get(id);
      if (!t || !t.alive || t.formation !== f.id) continue;
      cx += t.pos.x; cy += t.pos.y; cz += t.pos.z; n++;
      nearest = Math.min(nearest, len(t.pos));
    }
    if (n === 0) { f.alive = false; continue; }
    f.dir = norm({ x: cx, y: cy, z: cz });
    f.urgency = Math.max(0, Math.min(1, 1 - (nearest - w.bubbleRadius) / (actDef(w).spawnDistance - w.bubbleRadius)));
  }
  if (w.formations.length > 64) w.formations = w.formations.filter((f) => f.alive);
}

function waveSpawn(w: World): void {
  const a = actDef(w);
  const wavesFrames = a.wavesSeconds * 60;
  const progress = Math.min(1, w.actFrame / wavesFrames);
  w.wave = Math.min(WAVE_RULES.waves, 1 + Math.floor(progress * WAVE_RULES.waves));
  const bossPhase = w.bossSpawned;
  let interval = (WAVE_RULES.spawnIntervalStart + (WAVE_RULES.spawnIntervalEnd - WAVE_RULES.spawnIntervalStart) * progress) * 60;
  interval /= 1 + 0.3 * (w.act - 1);
  if (w.modifiers.includes("overflowWeather")) interval *= 0.88;
  if (bossPhase) interval *= 2.4;
  w.spawnTimer--;
  if (w.spawnTimer > 0) return;
  w.spawnTimer = Math.round(interval);
  const { bodies, formations } = aliveCounts(w);
  const capF = Math.min(FORMATION_CAP, a.peakFormations);
  if (formations >= capF) return;
  const actScale = a.peakBodies / 40;
  let size = Math.round((WAVE_RULES.sizeStart + (WAVE_RULES.sizeEnd - WAVE_RULES.sizeStart) * progress) * Math.sqrt(actScale));
  if (bossPhase) size = Math.ceil(size * 0.5);
  size = Math.min(size, a.peakBodies - bodies);
  if (size <= 0) return;
  const family = pickFamily(w);
  const solo = family === "watcher" || family === "sentry" || family === "gobbler";
  if (solo) size = Math.max(1, Math.min(size, w.act >= 4 ? 3 : 2));
  if (family === "fracture") size = Math.max(1, Math.min(size, 2 + w.act));
  let dir = spawnDirection(w);
  let kind: FormationKind = w.rng.pick(["flock", "flock", "cluster", "ring"] as FormationKind[]);
  if (family === "fracture" && w.act >= 3) { dir = norm({ x: w.rng.range(-0.15, 0.15), y: w.rng.next() < 0.5 ? 1 : -1, z: w.rng.range(-0.15, 0.15) }); kind = "column"; }
  if (w.modifiers.includes("lineExam")) kind = "lane";
  spawnFormation(w, family, size, dir, kind, a.spawnDistance + (kind === "column" ? 1 : 0));
}

export function bossDefeated(w: World): void {
  w.stats.bossesDefeated++;
  w.stats.actsCleared++;
  w.stats.lorePages += RESOURCES.lore.perActClear + RESOURCES.lore.perBoss;
  w.score += RESOURCES.score.perActCleared;
  if (w.act >= ACTS.length) {
    w.score += Math.round(w.integrity * RESOURCES.score.integrityPctAtWin);
    w.mode = "won";
    w.events.push({ type: "win" });
    return;
  }
  w.mode = "fracture";
  w.fractureFrame = 0;
  w.events.push({ type: "fracture", act: w.act });
}

/** Total Fracture sequence in sim frames (crack 45 + zoom 120 + settle 30), sim-time. */
export const FRACTURE_FRAMES = 45 + 120 + 30;

export function updateFracture(w: World): void {
  w.fractureFrame++;
  if (w.fractureFrame === 45) {
    for (const t of w.threats) t.alive = false;
    for (const b of w.bolts) b.alive = false;
    for (const m of w.motes) if (m.alive) { w.insight += m.value; m.alive = false; }
    w.formations = []; w.fields = []; w.packets = []; w.boss = null;
    w.events.push({ type: "shatter" });
  }
  if (w.fractureFrame === 60) {
    w.act++;
    const a = actDef(w);
    w.bubbleRadius = a.bubbleRadius;
    for (const ward of w.wards) refreshWardGeometry(w, ward);
    for (const g of a.grantsWards) if (!w.availableWards.includes(g)) w.availableWards.push(g);
    w.integrity = RESOURCES.integrity.max;
    w.cracks = [];
    w.actFrame = 0; w.bossSpawned = false; w.spawnTimer = 120; w.wave = 1;
    w.events.push({ type: "actStart", act: w.act });
  }
  if (w.fractureFrame >= FRACTURE_FRAMES) { w.mode = "play"; w.events.push({ type: "controlReturn" }); }
}

export function updateDirector(w: World): void {
  updateFormations(w);
  if (w.tutorial && !w.tutorial.done) return;
  w.actFrame++;
  const a = actDef(w);
  if (!w.bossSpawned && w.actFrame >= a.wavesSeconds * 60) {
    w.bossSpawned = true;
    spawnBoss(w, BOSS_ORDER[w.act - 1]);
  }
  waveSpawn(w);
  if (w.modifiers.includes("gravityBloom")) {
    w.gravityBloomTimer++;
    if (w.gravityBloomTimer >= 1200) {
      w.gravityBloomTimer = 0;
      const p = scale(spawnDirection(w), w.bubbleRadius + 4);
      w.fields.push({ kind: "gravity", pos: p, dir: null, radius: 3, frames: 180, strength: 2.4 });
      w.events.push({ type: "well", pos: p, frames: 180 });
    }
  }
  // Boon draft whenever Insight covers the next cost.
  if (w.mode === "play" && w.insight >= w.nextDraftCost && !(w.tutorial && !w.tutorial.done)) openDraft(w);
}

export function openDraft(w: World): void {
  w.insight -= w.nextDraftCost;
  w.nextDraftCost = Math.round(w.nextDraftCost * RESOURCES.insight.draftCostGrowth);
  const pool: DraftOption[] = [];
  for (const id of BOON_ORDER) {
    if ((w.boons[id] ?? 0) >= BOONS[id].max) continue;
    if (id === "thesis" && (w.spells.length >= 4 || learnableSpells(w).length === 0)) continue;
    if (id === "trifork" && !w.availableWards.includes("fork")) continue;
    if (id === "mirrorFold" && !w.availableWards.includes("fold")) continue;
    if (id === "lensOfAmplitude" && !w.availableWards.includes("amplifier")) continue;
    pool.push({ kind: "boon", id });
  }
  const options: DraftOption[] = [];
  const mods = MODIFIER_ORDER.filter((m) => !w.modifiers.includes(m));
  if (w.draftsTaken >= 1 && mods.length && w.rng.next() < 0.45) options.push({ kind: "modifier", id: w.rng.pick(mods) });
  while (options.length < 3 && pool.length) {
    const i = w.rng.int(0, pool.length - 1);
    options.push(pool.splice(i, 1)[0]);
  }
  w.draft = options;
  w.mode = "draft";
  w.events.push({ type: "draftOpen", options });
}

export function learnableSpells(w: World): SpellId[] {
  return w.meta.unlockedSpells.filter((s) => !w.spells.includes(s));
}

export function pickDraft(w: World, index: number): boolean {
  if (w.mode !== "draft") return false;
  const opt = w.draft[index];
  if (!opt) return false;
  if (opt.kind === "modifier") w.modifiers.push(opt.id as ModifierId);
  else applyBoon(w, opt.id as BoonId);
  w.draftsTaken++;
  w.draft = [];
  w.mode = "play";
  w.events.push({ type: "draftPick", option: opt });
  return true;
}

function applyBoon(w: World, id: BoonId): void {
  w.boons[id] = (w.boons[id] ?? 0) + 1;
  if (id === "expandedMind") w.knowledgeCap = Math.min(RESOURCES.knowledge.maxCap, w.knowledgeCap + 4);
  if (id === "thesis") {
    const opts = learnableSpells(w);
    if (opts.length) {
      const s = opts[0];
      w.spells.push(s);
      w.spellCooldowns[s] = Math.round(SPELLS[s].cooldown * 0.5);
      w.knowledgeCap = Math.min(RESOURCES.knowledge.maxCap, w.knowledgeCap + 2);
    }
  }
}
