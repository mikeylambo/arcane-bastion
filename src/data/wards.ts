export type WardType = "redirect" | "fork" | "fold" | "amplifier" | "delay";

export interface WardDef { id: WardType; name: string; load: number; rule: string; chimeSemitone: number; glyph: string }

/** Ward palette order = keys 1–5. */
export const WARD_ORDER: WardType[] = ["redirect", "fork", "fold", "amplifier", "delay"];

export const WARDS: Record<WardType, WardDef> = {
  redirect: { id: "redirect", name: "Redirect", load: 1, rule: "Output follows the ward's direction.", chimeSemitone: 0, glyph: "arrow" },
  fork: { id: "fork", name: "Fork", load: 2, rule: "Splits into 2 at ±35°, each at 70%.", chimeSemitone: 4, glyph: "fork" },
  fold: { id: "fold", name: "Fold", load: 3, rule: "Exits from the opposite side of the bubble.", chimeSemitone: 7, glyph: "fold" },
  amplifier: { id: "amplifier", name: "Amplifier", load: 2, rule: "+50% damage, −1 hop.", chimeSemitone: 9, glyph: "amp" },
  delay: { id: "delay", name: "Delay", load: 1, rule: "Holds the spell 30 frames, then releases.", chimeSemitone: 12, glyph: "delay" }
};

export const WARD_RULES = {
  forkAngleDeg: 35,
  forkDamage: 0.7,
  ampDamage: 1.5,
  delayFrames: 30,
  rotationStepDeg: 30,
  outputTiltDeg: 40,
  snapDeg: 15,
  minSeparationDeg: 14
} as const;
