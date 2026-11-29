export type BossId = "sentryPrime" | "compounder" | "examiner" | "warden" | "serpent";

export interface BossDef {
  id: BossId;
  /** Display name: the only place a boss name lives, so renaming needs no code change. */
  displayName: string;
  act: number;
  hp: number;
  ttkSeconds: number;
  test: string;
  telegraphFrames: number;
  color: string;
  accent: string;
  codex: string;
}

/** The Arcane Overflow boss ladder, translated to 3D. HP is act-scaled already. */
export const BOSSES: Record<BossId, BossDef> = {
  sentryPrime: { id: "sentryPrime", displayName: "Sentry Prime", act: 1, hp: 420, ttkSeconds: 45, telegraphFrames: 60,
    test: "Routing discipline", color: "#9a7bff", accent: "#ff3d7f",
    codex: "Orbits the bubble behind four sentry nodes. Only routed lightning (a beam that has passed through a ward) can break a node. Break all four to expose the core." },
  compounder: { id: "compounder", displayName: "The Compounder", act: 2, hp: 1500, ttkSeconds: 60, telegraphFrames: 90,
    test: "Greed and field value", color: "#ffb347", accent: "#ffd166",
    codex: "It and its Accruals eat Insight for Compound Stacks (max 5). Its Compound Burst closes in as a ring; wards hold the gaps open." },
  examiner: { id: "examiner", displayName: "Arcane Examiner", act: 3, hp: 4500, ttkSeconds: 75, telegraphFrames: 120,
    test: "Build awareness", color: "#d8ffe5", accent: "#57ff91",
    codex: "Sets exam rounds that disable one spell or ward type for 15 s. Take no hits during a round to pass and earn Insight." },
  warden: { id: "warden", displayName: "Geometry Warden", act: 4, hp: 3900, ttkSeconds: 80, telegraphFrames: 90,
    test: "Spatial reading", color: "#7ad7ff", accent: "#ff3d7f",
    codex: "Inscribes lines and polygons on the sphere around you. Its geometry blocks beams; route around it." },
  serpent: { id: "serpent", displayName: "Fracture Serpent", act: 5, hp: 34000, ttkSeconds: 120, telegraphFrames: 90,
    test: "Instability", color: "#65e8ff", accent: "#ff3d7f",
    codex: "Coils through the nested spheres, cracking the container. Three phases. Pressure from every axis." }
};

export const BOSS_ORDER: BossId[] = ["sentryPrime", "compounder", "examiner", "warden", "serpent"];

export const BOSS_RULES = {
  sentryPrime: { orbit: 6.5, orbitSpeed: 0.18, nodes: 4, nodeHp: 110, nodeOffset: 1.4, volleyFrames: 240, volleyCount: 3, boltSpeed: 1.8, boltDamage: 6, coreExposedMult: 1.18 },
  compounder: { orbit: 6, orbitSpeed: 0.12, maxStacks: 5, stackDamageReduction: 0.08, burstFrames: 600, burstSpeed: 1.6, burstGapsBase: 2, gapHalfDeg: 22, wardGapHalfDeg: 26, burstDamage: 14, accrualFrames: 300, storedReturn: 1.2 },
  examiner: { orbit: 6.5, orbitSpeed: 0.1, roundFrames: 900, cardLeadFrames: 120, passInsight: 120, exposedMult: 1.3, adds: 4 },
  warden: { orbit: 7, orbitSpeed: 0.08, shapeFrames: 480, drawFrames: 90, shapeLife: 900, shellOffset: 1.6, maxShapes: 3 },
  serpent: { segments: 18, segmentSpacing: 0.7, speed: 1.8, coilRadius: 7, phaseThresholds: [0.66, 0.33], ghostFrames: 90, headMult: 1.0, bodyMult: 0.15 }
} as const;
