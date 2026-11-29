/** Presentation palette (GDD §11): violet = arena/hostile structure, gold = Tiff's magic, green = wards/control, magenta = danger only. */
export const PAL = {
  void: "#05040c",
  voidDeep: "#020208",
  violet: "#a35cff",
  violetDeep: "#3b1a6e",
  violetMist: "#6b3fb8",
  gold: "#ffd166",
  goldHot: "#fff2c4",
  green: "#57ff91",
  greenDeep: "#1d8a4c",
  danger: "#ff3d7f",
  ice: "#9fd7ff",
  white: "#ffffff"
} as const;

/** Look Kit palette tokens mapped onto the Bastion palette. */
export const LOOK_TOKENS: Record<string, string> = {
  "void": "#0b0820",
  "void.deep": "#020208",
  "soul": PAL.violet,
  "ember": PAL.gold,
  "ember.hot": PAL.goldHot,
  "edge": PAL.green,
  "shadow": "#1a0f33",
  "highlight": "#f6eeff",
  "energy": PAL.gold,
  "danger": PAL.danger,
  "ui.accent": PAL.gold,
  "ui.text": "#efe6ff"
};
