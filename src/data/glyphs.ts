import type { WardType } from "./wards";

/**
 * Glyph registry, ported as data from Arcane Overflow `GLYPH_REGISTRY` (src/glyphs/40_glyph_registry_and_choices.js).
 * In Arcane Bastion the glyphs become ward rune visuals: each ward draws the rune of the AO spell-glyph tree
 * that matches its rule. `strokes` is the rune recipe (seeded from the label) used to paint the 512² atlas.
 */
export interface GlyphDef { key: string; label: string; aoPool: "spell" | "formula"; aoSpell: string; cap: number }

export const GLYPH_REGISTRY: Record<string, GlyphDef> = {
  chain: { key: "chain", label: "Recursive Bounce", aoPool: "spell", aoSpell: "spark", cap: 5 },
  proj: { key: "proj", label: "Duplicate Spark", aoPool: "spell", aoSpell: "spark", cap: 5 },
  delayProof: { key: "delayProof", label: "Delay Proof", aoPool: "spell", aoSpell: "time", cap: 3 },
  lightningProof: { key: "lightningProof", label: "Lightning Proof", aoPool: "spell", aoSpell: "lightning", cap: 5 },
  powerSurge: { key: "powerSurge", label: "Critical Conduit", aoPool: "spell", aoSpell: "lightning", cap: 3 },
  eventHorizon: { key: "eventHorizon", label: "Event Horizon", aoPool: "spell", aoSpell: "gravity", cap: 3 },
  echoCast: { key: "echoCast", label: "Echo Cast", aoPool: "spell", aoSpell: "echoCast", cap: 5 },
  radiantPath: { key: "radiantPath", label: "Radiant Path", aoPool: "spell", aoSpell: "radiant", cap: 5 }
};

/** Ward → rune glyph. */
export const WARD_GLYPH: Record<WardType, keyof typeof GLYPH_REGISTRY> = {
  redirect: "radiantPath",
  fork: "proj",
  fold: "eventHorizon",
  amplifier: "powerSurge",
  delay: "delayProof"
};
