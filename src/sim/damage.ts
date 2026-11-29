/**
 * Pure damage formulas, untangled from Arcane Overflow `calcDamage` + `hitEnemy`
 * (src/combat/100_combat_spells_damage.js). AO read globals (state.stats, tier, overflow);
 * here every input is explicit. Kept from AO: base × mult × tier ramp × overflow multiplier,
 * per-source multipliers, boss exposure multipliers, the Null threshold rule (×0.15 below it),
 * and the boss "struggle" vulnerability ramp past the target TTK.
 */
export interface DamageContext {
  base: number;
  /** Global multiplier (boons, research). */
  mult: number;
  /** Per-source multiplier (e.g. Conductive Ink, per-spell scaling). */
  sourceMult: number;
  /** Act index 0..4; AO's tier ramp of +7.5% per tier. */
  tier: number;
  hopIndex: number;
  hopFalloff: number;
  /** Product of ward multipliers along the route (Fork 0.7, Amplifier 1.5…). */
  routeMult: number;
}

export function spellDamage(c: DamageContext): number {
  const tierMul = 1 + c.tier * 0.075;
  return c.base * c.mult * c.sourceMult * tierMul * Math.pow(c.hopFalloff, c.hopIndex) * c.routeMult;
}

export interface HitTarget {
  isBoss: boolean;
  exposed: boolean;
  exposedMult: number;
  /** Compound stacks reduce damage (Compounder). */
  damageReduction: number;
  /** Seconds the boss has been alive vs its target TTK. */
  bossAge: number;
  bossTtk: number;
  bossHpFrac: number;
}

/** AO bossStruggleMultiplier: past the TTK window while still healthy, a visible vulnerability ramp. */
export function struggleMultiplier(t: HitTarget): number {
  if (!t.isBoss || t.bossTtk <= 0) return 1;
  const over = t.bossAge / t.bossTtk - 1.15;
  if (over <= 0 || t.bossHpFrac < 0.25) return 1;
  return Math.min(2.5, 1 + over * 0.9);
}

export function applyHit(raw: number, t: HitTarget): number {
  let d = raw;
  if (t.isBoss && t.exposed) d *= t.exposedMult;
  d *= 1 - Math.min(0.6, t.damageReduction);
  d *= struggleMultiplier(t);
  return Math.max(0, d);
}

/** Kill value: AO's act multiplier ladder lives in data/resources.ts. */
export function scoreForKill(value: number, actMultiplier: number): number { return Math.round(value * actMultiplier); }
