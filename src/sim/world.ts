import { ACTS } from "../data/acts";
import { RESOURCES } from "../data/resources";
import { SPELLS } from "../data/spells";
import type { WardType } from "../data/wards";
import { updateBoss } from "./bosses";
import { pickDraft, updateDirector, updateFracture } from "./director";
import { newOverflow, tickOverflow, triggerOverflow } from "./overflow";
import { Rng } from "./rng";
import { SpatialHash } from "./spatial";
import { updateSpells } from "./spells";
import { updateBolts, updateMotes, updateThreats } from "./threats";
import { updateTutorial } from "./tutorial";
import type { Loadout, MetaBonuses, StepInput, World } from "./types";
import { len } from "./vec";
import { moveWard, placeWard, recallWard, rotateWard, updateWards } from "./wards";
import { FEEL } from "../data/feel";

export interface WorldOptions { seed: number; loadout?: Loadout; meta?: Partial<MetaBonuses>; tutorial?: boolean; god?: boolean; gentle?: boolean }

export const DEFAULT_META: MetaBonuses = { capBonus: 0, unlockedSpells: [], unlockedWards: [], wardSlots: 3 };

export function createWorld(o: WorldOptions): World {
  const meta: MetaBonuses = { ...DEFAULT_META, ...o.meta };
  const loadout: Loadout = o.loadout ?? { spells: ["chain"], wards: ["redirect", "fork"] };
  const a = ACTS[0];
  const w: World = {
    seed: o.seed, rng: new Rng(o.seed), frame: 0, mode: "play", act: 1, actFrame: 0, bubbleRadius: a.bubbleRadius,
    integrity: RESOURCES.integrity.max, reserve: RESOURCES.reserve.max, stasis: false, insight: 0,
    nextDraftCost: RESOURCES.insight.firstDraftCost, score: 0, overflow: newOverflow(),
    knowledgeCap: RESOURCES.knowledge.startCap + meta.capBonus, spells: [...loadout.spells], spellCooldowns: {},
    availableWards: [...loadout.wards] as WardType[], boons: {}, modifiers: [], draft: [], draftsTaken: 0,
    threats: [], formations: [], wards: [], motes: [], bolts: [], fields: [], packets: [], segments: [], boss: null,
    spawnTimer: 150, wave: 1, bossSpawned: false, fractureFrame: 0, nextId: 1, castId: 0, lastWardCast: -1,
    stats: { kills: 0, killScore: 0, hops: 0, maxChain: 0, routedKills: 0, damageTaken: 0, wardsPlaced: 0, stasisFrames: 0, insightEarned: 0,
      bossesDefeated: 0, actsCleared: 0, overflows: 0, firstRedirectFrame: -1, lorePages: 0 },
    events: [], cracks: [], god: !!o.god, gentle: !!o.gentle, meta, tutorial: null, actScore: [0, 0, 0, 0, 0], gravityBloomTimer: 0
  };
  for (const s of w.spells) w.spellCooldowns[s] = Math.round(SPELLS[s].cooldown * 0.5);
  if (o.tutorial) {
    w.tutorial = { beat: 0, frame: 0, ghost: null, done: false };
    w.availableWards = w.availableWards.filter((x) => x !== "redirect");
    w.spellCooldowns.chain = 99999;
  }
  return w;
}

const hash = new SpatialHash(3);

/** One fixed 60 Hz sim step. Ward commands apply only in Stasis (or god mode). */
export function step(w: World, input: StepInput): void {
  w.events.length = 0;
  if (w.mode === "won" || w.mode === "lost") return;
  for (const c of input.commands) applyCommand(w, c);
  if (w.mode === "draft") return;
  w.frame++;
  if (w.mode === "fracture") { updateFracture(w); pruneSegments(w); return; }

  // Stasis: time kneels to ×0.1 for the world, but the reserve drains in real time (6/s).
  const wasStasis = w.stasis;
  const drainMul = 1 - 0.33 * (w.boons.deepReserve ?? 0);
  const regenMul = (1 + 0.5 * (w.boons.deepReserve ?? 0)) * (w.modifiers.includes("manaStorm") ? 1.45 : 1);
  if (input.stasis && w.reserve > 0) {
    w.stasis = true;
    w.reserve = Math.max(0, w.reserve - (RESOURCES.reserve.drainPerSec * drainMul) / 60 / FEEL.stasis.timeScale);
    w.stats.stasisFrames++;
  } else {
    w.stasis = false;
    w.reserve = Math.min(RESOURCES.reserve.max, w.reserve + (RESOURCES.reserve.regenPerSec * regenMul) / 60);
  }
  if (w.stasis !== wasStasis) w.events.push({ type: w.stasis ? "stasisEnter" : "stasisExit" });

  hash.rebuild(w.threats);
  updateTutorial(w);
  updateDirector(w);
  updateBoss(w);
  updateThreats(w);
  updateBolts(w);
  hash.rebuild(w.threats);
  updateSpells(w, hash);
  updateMotes(w);
  updateWards(w);
  tickOverflow(w.overflow);
  updateIntegrity(w);
  pruneSegments(w);
  if (w.integrity <= 0 && !w.god) { w.mode = "lost"; w.events.push({ type: "loss" }); }
}

function updateIntegrity(w: World): void {
  const R = w.bubbleRadius;
  let safe = true;
  for (const t of w.threats) if (t.alive && len(t.pos) - R < RESOURCES.integrity.safeDistance) { safe = false; break; }
  if (safe) w.integrity = Math.min(RESOURCES.integrity.max, w.integrity + (RESOURCES.integrity.regenPerSec * (1 + (w.boons.bulwarkGlass ?? 0)) * (w.gentle ? 2 : 1)) / 60);
}

function pruneSegments(w: World): void {
  if (w.segments.length && w.segments[0].frame < w.frame - 24) w.segments = w.segments.filter((s) => s.frame >= w.frame - 24);
}

function applyCommand(w: World, c: StepInput["commands"][number]): void {
  switch (c.type) {
    case "placeWard": placeWard(w, c.ward, c.lat, c.lon, c.rot); break;
    case "moveWard": moveWard(w, c.id, c.lat, c.lon); break;
    case "rotateWard": rotateWard(w, c.id, c.delta); break;
    case "recallWard": recallWard(w, c.id); break;
    case "overflow":
      if (w.mode === "play" && triggerOverflow(w.overflow, FEEL.overflow.activeSeconds * 60)) {
        w.stats.overflows++;
        for (const s of w.spells) w.spellCooldowns[s] = 0;
        w.events.push({ type: "overflowStart" });
      }
      break;
    case "pickDraft": pickDraft(w, c.index); break;
  }
}

export function stateHash(w: World): string {
  let h = 2166136261 >>> 0;
  const mix = (n: number) => { h ^= Math.round(n * 1000) | 0; h = Math.imul(h, 16777619) >>> 0; };
  mix(w.frame); mix(w.act); mix(w.integrity); mix(w.insight); mix(w.score); mix(w.reserve); mix(w.overflow.charge);
  for (const t of w.threats) if (t.alive) { mix(t.id); mix(t.pos.x); mix(t.pos.y); mix(t.pos.z); mix(t.hp); }
  for (const ward of w.wards) { mix(ward.id); mix(ward.lat); mix(ward.lon); mix(ward.rot); }
  for (const s of w.rng.state()) mix(s);
  return h.toString(16).padStart(8, "0");
}
