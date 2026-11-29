export type FamilyId = "nibbler" | "gobbler" | "riftRat" | "watcher" | "sentry" | "accrual" | "null" | "fracture" | "shard";

export interface FamilyDef {
  id: FamilyId;
  name: string;
  aoSource: string;
  hp: number;
  speed: number;
  radius: number;
  contact: number;
  value: number;
  color: string;
  accent: string;
  lesson: string;
  codex: string;
  /** Silhouette key for the procedural mesh builder. */
  form: "mote" | "orb" | "shard" | "eyering" | "turret" | "crawler" | "void" | "polyhedron" | "splinter";
}

/** Bestiary (GDD Enemies module, ported from the Arcane Overflow families). Act 1 values. */
export const FAMILIES: Record<FamilyId, FamilyDef> = {
  nibbler: { id: "nibbler", name: "XP Nibbler", aoSource: "XP Nibbler", hp: 8, speed: 1.2, radius: 0.16, contact: 4, value: 6,
    color: "#b78cff", accent: "#ffffff", form: "mote", lesson: "Basic routing",
    codex: "Glyph motes that flock straight at the bubble. They snatch Insight motes in flight." },
  gobbler: { id: "gobbler", name: "Gold Gobbler", aoSource: "Gold Gobbler", hp: 30, speed: 0.9, radius: 0.3, contact: 8, value: 14,
    color: "#ffc64a", accent: "#fff0b8", form: "orb", lesson: "Prioritize targets",
    codex: "A gilded orb that eats Insight motes and grows. Pops for 120% of what it swallowed." },
  riftRat: { id: "riftRat", name: "Rift Rat", aoSource: "Rift Rat", hp: 20, speed: 1.8, radius: 0.2, contact: 6, value: 10,
    color: "#ff5ad1", accent: "#ffd1f4", form: "shard", lesson: "Lead your routes",
    codex: "A splintered shard that blinks 3 u closer every 90 frames. Route ahead of it." },
  watcher: { id: "watcher", name: "Watcher", aoSource: "Watcher", hp: 40, speed: 0.5, radius: 0.34, contact: 6, value: 18,
    color: "#7ad7ff", accent: "#ff3d7f", form: "eyering", lesson: "Protect your network",
    codex: "An eye-ring that orbits at 6 u and pulses a beam that silences a ward for 3 s." },
  sentry: { id: "sentry", name: "Sentry", aoSource: "Sentry family", hp: 50, speed: 0.6, radius: 0.32, contact: 10, value: 20,
    color: "#9a7bff", accent: "#ff3d7f", form: "turret", lesson: "Kill the fixed points",
    codex: "A faceted node that parks at 5 u and fires slow bolts at the bubble." },
  accrual: { id: "accrual", name: "Accrual", aoSource: "Accruals", hp: 25, speed: 1.0, radius: 0.24, contact: 6, value: 12,
    color: "#ff9a3d", accent: "#ffd166", form: "crawler", lesson: "Greed management",
    codex: "A gold crawler that hunts dropped Insight. Returns everything it took, plus interest." },
  null: { id: "null", name: "Null", aoSource: "Null family", hp: 20, speed: 1.5, radius: 0.24, contact: 6, value: 12,
    color: "#20152f", accent: "#c9b6ff", form: "void", lesson: "Amplifier use",
    codex: "A dark sphere that swallows the first beam to touch it. Amplified beams break through." },
  fracture: { id: "fracture", name: "Fracture", aoSource: "Fracture family", hp: 35, speed: 0.8, radius: 0.34, contact: 8, value: 16,
    color: "#65e8ff", accent: "#ffffff", form: "polyhedron", lesson: "Read up and down",
    codex: "A cracked polyhedron that descends from the poles and splits into 3 shards when broken." },
  shard: { id: "shard", name: "Fracture Shard", aoSource: "Fracture family", hp: 9, speed: 1.3, radius: 0.14, contact: 3, value: 4,
    color: "#65e8ff", accent: "#ffffff", form: "splinter", lesson: "Read up and down",
    codex: "What a Fracture leaves behind. Small, fast, brittle." }
};

export const ENEMY_RULES = {
  riftBlinkFrames: 90,
  riftBlinkDistance: 3,
  watcherOrbit: 6,
  watcherPulseFrames: 240,
  watcherTelegraphFrames: 60,
  watcherDisableFrames: 180,
  sentryPark: 5,
  sentryFireFrames: 200,
  sentryTelegraphFrames: 60,
  sentryBoltSpeed: 1.6,
  sentryBoltDamage: 5,
  moteSnatchRadius: 0.6,
  gobbleRadius: 1.2,
  gobbleValueReturn: 1.2,
  accrualBonus: 1.25,
  fractureSplit: 3,
  /** HP multiplier per act (index 0 = act 1). */
  hpByAct: [1, 1.7, 2.7, 4.0, 5.6]
} as const;

export const ACT_FAMILY_WEIGHTS: Record<number, Partial<Record<FamilyId, number>>> = {
  1: { nibbler: 6, gobbler: 1.2, riftRat: 1, sentry: 0.6 },
  2: { nibbler: 5, gobbler: 1, riftRat: 1.4, accrual: 1.4, watcher: 0.8, sentry: 0.8 },
  3: { nibbler: 5, riftRat: 1.4, accrual: 1, watcher: 1, sentry: 1, null: 1, fracture: 1.2 },
  4: { nibbler: 5, gobbler: 0.8, riftRat: 1.5, accrual: 1, watcher: 1.2, sentry: 1.2, null: 1.4, fracture: 1.2 },
  5: { nibbler: 5, gobbler: 1, riftRat: 1.6, accrual: 1.2, watcher: 1.3, sentry: 1.3, null: 1.5, fracture: 1.6 }
};
