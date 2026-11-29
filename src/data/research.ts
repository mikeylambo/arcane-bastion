import type { SpellId } from "./spells";
import type { WardType } from "./wards";

export type ResearchId =
  | "cap1" | "cap2" | "cap3" | "cap4" | "cap5"
  | "spellLance" | "spellNova" | "spellSlow" | "spellGravity" | "spellEcho"
  | "wardFold" | "wardAmplifier" | "wardDelay" | "wardSlot";

export interface ResearchDef {
  id: ResearchId;
  name: string;
  desc: string;
  cost: number;
  requires?: ResearchId;
  capBonus?: number;
  spell?: SpellId;
  ward?: WardType;
  wardSlot?: number;
}

export const RESEARCH: ResearchDef[] = [
  { id: "cap1", name: "Wider Margins I", desc: "+2 starting Knowledge cap.", cost: 2, capBonus: 2 },
  { id: "cap2", name: "Wider Margins II", desc: "+2 starting Knowledge cap.", cost: 4, capBonus: 2, requires: "cap1" },
  { id: "cap3", name: "Wider Margins III", desc: "+2 starting Knowledge cap.", cost: 6, capBonus: 2, requires: "cap2" },
  { id: "cap4", name: "Wider Margins IV", desc: "+2 starting Knowledge cap.", cost: 8, capBonus: 2, requires: "cap3" },
  { id: "cap5", name: "Wider Margins V", desc: "+2 starting Knowledge cap.", cost: 10, capBonus: 2, requires: "cap4" },
  { id: "spellLance", name: "Arc Lance", desc: "Unlock the piercing beam.", cost: 3, spell: "lance" },
  { id: "spellNova", name: "Nova Bloom", desc: "Unlock the radial burst.", cost: 4, spell: "nova" },
  { id: "spellSlow", name: "Time Slow", desc: "Unlock the slowing field.", cost: 4, spell: "slow" },
  { id: "spellGravity", name: "Gravity Well", desc: "Unlock the pulling well.", cost: 5, spell: "gravity" },
  { id: "spellEcho", name: "Echo", desc: "Unlock ward turrets.", cost: 7, spell: "echo", requires: "spellLance" },
  { id: "wardFold", name: "Fold Ward", desc: "Fold is available from Act 1.", cost: 4, ward: "fold" },
  { id: "wardAmplifier", name: "Amplifier Ward", desc: "Amplifier is available from Act 1.", cost: 5, ward: "amplifier" },
  { id: "wardDelay", name: "Delay Ward", desc: "Delay is available from Act 1.", cost: 4, ward: "delay" },
  { id: "wardSlot", name: "Fourth Inscription", desc: "+1 starting ward slot in the loadout.", cost: 6, wardSlot: 1 }
];
