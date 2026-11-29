import type { BoonId } from "../data/boons";
import type { BossId } from "../data/bosses";
import type { FamilyId } from "../data/enemies";
import type { ModifierId } from "../data/modifiers";
import type { SpellId } from "../data/spells";
import type { WardType } from "../data/wards";
import type { OverflowState } from "./overflow";
import type { Rng } from "./rng";
import type { V3 } from "./vec";

export type BossPart = "none" | "core" | "node" | "segment" | "head" | "add";

export interface Threat {
  id: number;
  family: FamilyId;
  alive: boolean;
  pos: V3;
  vel: V3;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  contact: number;
  value: number;
  formation: number;
  /** Per-family timer (blink, pulse, fire). */
  timer: number;
  /** Behavior phase: 0 approach, 1 parked/orbiting. */
  phase: number;
  orbitAngle: number;
  orbitAxis: V3;
  stored: number;
  shield: boolean;
  slow: number;
  pullTo: V3 | null;
  pullT: number;
  boss: BossPart;
  /** Only routed beams (passed through ≥1 ward) can damage this. */
  routedOnly: boolean;
  immune: boolean;
  spawnFrame: number;
  /** Telegraph target (e.g. watcher pulse at ward id). */
  aimWard: number;
  hitFlash: number;
}

export type FormationKind = "flock" | "ring" | "column" | "cluster" | "lane" | "boss";

export interface Formation {
  id: number;
  kind: FormationKind;
  alive: boolean;
  members: number[];
  /** Direction of the formation's telegraph on the bubble skin. */
  dir: V3;
  /** 0..1 urgency (closer = higher). */
  urgency: number;
  spawnFrame: number;
}

export interface Ward {
  id: number;
  type: WardType;
  lat: number;
  lon: number;
  rot: number;
  normal: V3;
  tangent: V3;
  pos: V3;
  out: V3;
  disabled: number;
  flare: number;
  placedFrame: number;
}

export interface Mote { pos: V3; vel: V3; value: number; alive: boolean; age: number }

export interface Bolt {
  pos: V3;
  vel: V3;
  damage: number;
  alive: boolean;
  /** Frames of telegraph before it launches. */
  wait: number;
  from: string;
}

export type SegmentKind = "chain" | "lance" | "nova" | "gravity" | "fizzle" | "echo" | "watcher" | "blocked";

/** A drawn beam segment for presentation (afterimage persists 18 f). */
export interface Segment { a: V3; b: V3; kind: SegmentKind; hop: number; frame: number; routed: boolean; amp: boolean }

export interface Packet {
  spell: SpellId;
  origin: V3;
  dir: V3;
  damage: number;
  hopsLeft: number;
  hopIndex: number;
  visited: Set<number>;
  hit: Set<number>;
  routed: boolean;
  amp: boolean;
  echo: boolean;
  releaseFrame: number;
  castId: number;
  /** Ward the packet is leaving (for Echo and Fold geometry). */
  fromWard: number;
  segments: number;
  /** "emit": leave origin along dir; "enter": re-enter ward fromWard (Echo). */
  mode: "emit" | "enter";
  strikes: { n: number };
}

export interface Field { kind: "slow" | "gravity"; pos: V3; dir: V3 | null; radius: number; frames: number; strength: number }

export interface Shape {
  id: number;
  /** Great-circle polyline (unit directions) at shell radius. */
  points: V3[];
  radius: number;
  drawn: number;
  life: number;
}

export interface BossState {
  id: BossId;
  threatId: number;
  partIds: number[];
  age: number;
  phase: number;
  timer: number;
  timer2: number;
  stacks: number;
  stored: number;
  /** Compounder burst ring: current radius (0 = inactive) and gap directions. */
  burstRadius: number;
  burstAxis: V3;
  burstGaps: V3[];
  burstWarn: number;
  /** Examiner round. */
  examDisabled: string;
  examNext: string;
  examTimer: number;
  examHitTaken: boolean;
  examPasses: number;
  shapes: Shape[];
  /** Serpent coil path parameter. */
  pathT: number;
  ghost: V3[];
  exposed: number;
  introFrames: number;
}

export type RunMode = "play" | "draft" | "fracture" | "won" | "lost";

export interface DraftOption { kind: "boon" | "modifier"; id: BoonId | ModifierId }

export interface RunStats {
  kills: number;
  killScore: number;
  hops: number;
  maxChain: number;
  routedKills: number;
  damageTaken: number;
  wardsPlaced: number;
  stasisFrames: number;
  insightEarned: number;
  bossesDefeated: number;
  actsCleared: number;
  overflows: number;
  firstRedirectFrame: number;
  lorePages: number;
}

export interface Loadout { spells: SpellId[]; wards: WardType[] }

export interface MetaBonuses { capBonus: number; unlockedSpells: SpellId[]; unlockedWards: WardType[]; wardSlots: number }

export interface SimEvent { type: string; [k: string]: unknown }

export interface World {
  seed: number;
  rng: Rng;
  frame: number;
  mode: RunMode;
  act: number;
  actFrame: number;
  bubbleRadius: number;
  integrity: number;
  reserve: number;
  stasis: boolean;
  insight: number;
  nextDraftCost: number;
  score: number;
  overflow: OverflowState;
  knowledgeCap: number;
  spells: SpellId[];
  spellCooldowns: Partial<Record<SpellId, number>>;
  availableWards: WardType[];
  boons: Partial<Record<BoonId, number>>;
  modifiers: ModifierId[];
  draft: DraftOption[];
  draftsTaken: number;
  threats: Threat[];
  formations: Formation[];
  wards: Ward[];
  motes: Mote[];
  bolts: Bolt[];
  fields: Field[];
  packets: Packet[];
  segments: Segment[];
  boss: BossState | null;
  /** Director. */
  spawnTimer: number;
  wave: number;
  bossSpawned: boolean;
  fractureFrame: number;
  nextId: number;
  castId: number;
  lastWardCast: number;
  stats: RunStats;
  events: SimEvent[];
  /** Integrity hit directions for crack decals. */
  cracks: V3[];
  god: boolean;
  /** Accessibility "Gentle" mode: Integrity regen ×2. */
  gentle: boolean;
  meta: MetaBonuses;
  tutorial: TutorialState | null;
  /** Total kill-score per act for reconciliation. */
  actScore: number[];
  gravityBloomTimer: number;
}

export interface TutorialState { beat: number; frame: number; ghost: { lat: number; lon: number; rot: number; type: WardType } | null; done: boolean }

export type Command =
  | { type: "placeWard"; ward: WardType; lat: number; lon: number; rot: number }
  | { type: "moveWard"; id: number; lat: number; lon: number }
  | { type: "rotateWard"; id: number; delta: number }
  | { type: "recallWard"; id: number }
  | { type: "overflow" }
  | { type: "pickDraft"; index: number };

export interface StepInput { stasis: boolean; commands: Command[] }
