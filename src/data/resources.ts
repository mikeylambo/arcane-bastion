/** Resources module (GDD). LOCKED values marked. */
export const RESOURCES = {
  knowledge: { startCap: 10, maxCap: 30 },
  reserve: { max: 100, regenPerSec: 8, drainPerSec: 6 },
  insight: { firstDraftCost: 100, draftCostGrowth: 1.55 },
  overflow: { max: 100, perHop: 1 },
  integrity: { max: 100, regenPerSec: 2, safeDistance: 3 },
  score: { actMultipliers: [1, 1.5, 2.5, 4, 6], perActCleared: 5000, integrityPctAtWin: 50 },
  lore: { perActClear: 1, perBoss: 2 }
} as const;
