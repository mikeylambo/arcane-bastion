/**
 * Ported from Arcane Overflow `modifierDefs` (src/data/20_modifiers_loadout_content.js),
 * keeping id, name, category and stance, translated to Bastion's 3D rules per GDD §12.
 */
export type ModifierId = "manaStorm" | "goldRush" | "overflowWeather" | "geometricProof" | "lineExam" | "gravityBloom";

export interface ModifierDef { id: ModifierId; name: string; category: string; stance: string; aoRule: string; rule: string }

export const MODIFIERS: Record<ModifierId, ModifierDef> = {
  manaStorm: { id: "manaStorm", name: "Mana Storm", category: "Mana", stance: "Mixed / Build-Favoring",
    aoRule: "Mana regen +45%; mana zones appear; sentries are more common.",
    rule: "Stasis reserve regenerates 45% faster. Sentries are more common." },
  goldRush: { id: "goldRush", name: "Gold Rush", category: "Economy", stance: "Reward + Risk",
    aoRule: "More gold zones and Accrual enemies; dropped value matters more.",
    rule: "Insight ×1.4. Accruals and Gobblers are more common." },
  overflowWeather: { id: "overflowWeather", name: "Overflow Weather", category: "Overflow", stance: "Mixed / Volatile",
    aoRule: "Overflow gain rises; pressure hazards appear faster.",
    rule: "Overflow charges 50% faster. Formations arrive 12% sooner." },
  geometricProof: { id: "geometricProof", name: "Geometric Proof", category: "Arena", stance: "Hostile / Readability Test",
    aoRule: "Geometric zone patterns appear.",
    rule: "Threats spawn from the container's vertices. Kills are worth 25% more." },
  lineExam: { id: "lineExam", name: "Line Exam", category: "Formation", stance: "Hostile / Positional",
    aoRule: "Enemies enter in lanes.",
    rule: "Formations arrive in lane-bands. Insight +20%." },
  gravityBloom: { id: "gravityBloom", name: "Gravity Bloom", category: "Compression", stance: "Mixed / Spatial",
    aoRule: "Enemies move in clusters.",
    rule: "Formations tighten, and a well opens every 20 s that pulls threats together." }
};

export const MODIFIER_ORDER: ModifierId[] = ["manaStorm", "goldRush", "overflowWeather", "geometricProof", "lineExam", "gravityBloom"];
