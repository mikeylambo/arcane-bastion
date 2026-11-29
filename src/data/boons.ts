export type BoonId =
  | "expandedMind" | "longArc" | "conductiveInk" | "trifork" | "mirrorFold" | "lensOfAmplitude"
  | "quickStudy" | "deepReserve" | "bulwarkGlass" | "overcharge" | "thesis" | "lightInscription";

export interface BoonDef { id: BoonId; name: string; desc: string; max: number; load?: number; icon: string }

/** 12 in-run boons (GDD Progression). A card shows its load effect where it has one. */
export const BOONS: Record<BoonId, BoonDef> = {
  expandedMind: { id: "expandedMind", name: "Expanded Mind", desc: "+4 Knowledge cap.", max: 4, load: 4, icon: "mind" },
  longArc: { id: "longArc", name: "Long Arc", desc: "Chain Lightning +1 hop.", max: 3, icon: "arc" },
  conductiveInk: { id: "conductiveInk", name: "Conductive Ink", desc: "All spell damage +30%.", max: 5, icon: "ink" },
  trifork: { id: "trifork", name: "Trifork", desc: "Fork splits into 3.", max: 1, icon: "fork" },
  mirrorFold: { id: "mirrorFold", name: "Mirror Fold", desc: "Fold also exits from its own side.", max: 1, icon: "fold" },
  lensOfAmplitude: { id: "lensOfAmplitude", name: "Lens of Amplitude", desc: "Amplifier keeps its hop and gains +25%.", max: 1, icon: "amp" },
  quickStudy: { id: "quickStudy", name: "Quick Study", desc: "Spell cooldowns −15%.", max: 3, icon: "clock" },
  deepReserve: { id: "deepReserve", name: "Deep Reserve", desc: "Stasis drains 33% slower and refills 50% faster.", max: 2, icon: "reserve" },
  bulwarkGlass: { id: "bulwarkGlass", name: "Bulwark Glass", desc: "Contact damage −20%. Integrity regen ×2.", max: 2, icon: "glass" },
  overcharge: { id: "overcharge", name: "Overcharge", desc: "Overflow charges 50% faster.", max: 2, icon: "storm" },
  thesis: { id: "thesis", name: "Thesis", desc: "Learn a new spell.", max: 3, icon: "book" },
  lightInscription: { id: "lightInscription", name: "Light Inscription", desc: "Fork and Fold cost 1 less load.", max: 1, icon: "quill" }
};

export const BOON_ORDER = Object.keys(BOONS) as BoonId[];
