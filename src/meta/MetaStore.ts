import { BrowserStorage, MemoryStorage, SaveManager, type StorageAdapter } from "@slu/web-shell";
import { RESEARCH, type ResearchId } from "../data/research";
import type { SpellId } from "../data/spells";
import type { WardType } from "../data/wards";
import type { MetaBonuses } from "../sim/types";

/** Permanent progress (GDD Save & Persistence). Versioned with migrations; corruption → backup + reset with a notice. */
export interface MetaData {
  pages: number;
  loreFound: number[];
  research: ResearchId[];
  firstRunDone: boolean;
  fractureSeen: boolean;
  runs: number;
  wins: number;
  bestScore: number;
  codexSeen: string[];
  loadout: { spells: SpellId[]; wards: WardType[] };
}

export const META_SCHEMA = 2;
export const defaultMeta = (): MetaData => ({ pages: 0, loreFound: [], research: [], firstRunDone: false, fractureSeen: false, runs: 0, wins: 0, bestScore: 0, codexSeen: [], loadout: { spells: ["chain"], wards: ["redirect", "fork"] } });

/** v1 (pre-release) stored `lore` as a count and had no loadout. */
export const META_MIGRATIONS = {
  1: (d: unknown) => {
    const v1 = d as { lore?: number; research?: ResearchId[]; firstRunDone?: boolean; runs?: number; wins?: number; bestScore?: number };
    const base = defaultMeta();
    return { ...base, pages: v1.lore ?? 0, research: v1.research ?? [], firstRunDone: !!v1.firstRunDone, runs: v1.runs ?? 0, wins: v1.wins ?? 0, bestScore: v1.bestScore ?? 0 };
  }
};

export class MetaStore {
  data: MetaData = defaultMeta();
  notice: string | null = null;
  private save: SaveManager<MetaData>;
  constructor(storage: StorageAdapter = typeof localStorage !== "undefined" ? new BrowserStorage("arcane-bastion") : new MemoryStorage()) {
    this.save = new SaveManager<MetaData>(storage, "meta", META_SCHEMA, META_MIGRATIONS);
  }

  async load(): Promise<void> {
    try {
      const r = await this.save.loadWithRecovery();
      if (r.data) this.data = { ...defaultMeta(), ...r.data };
      if (r.error && r.source !== "primary") this.notice = "Your save was damaged. It was restored from the last good copy.";
      else if (r.error && !r.data) { this.notice = "Your save could not be read. A backup was kept and progress was reset."; await this.persist(); }
    } catch {
      this.notice = "Your save could not be read. A backup was kept and progress was reset.";
      this.data = defaultMeta();
    }
  }

  async persist(): Promise<void> { try { await this.save.save(this.data); } catch (e) { console.warn("[save] write failed", e); } }

  has(id: ResearchId): boolean { return this.data.research.includes(id); }
  canBuy(id: ResearchId): boolean {
    const r = RESEARCH.find((x) => x.id === id)!;
    return !this.has(id) && this.data.pages >= r.cost && (!r.requires || this.has(r.requires));
  }
  async buy(id: ResearchId): Promise<boolean> {
    if (!this.canBuy(id)) return false;
    const r = RESEARCH.find((x) => x.id === id)!;
    this.data.pages -= r.cost; this.data.research.push(id);
    await this.persist();
    return true;
  }

  bonuses(): MetaBonuses {
    const owned = RESEARCH.filter((r) => this.has(r.id));
    return {
      capBonus: owned.reduce((s, r) => s + (r.capBonus ?? 0), 0),
      unlockedSpells: ["chain", ...owned.filter((r) => r.spell).map((r) => r.spell!)],
      unlockedWards: ["redirect", "fork", ...owned.filter((r) => r.ward).map((r) => r.ward!)],
      wardSlots: 3 + owned.reduce((s, r) => s + (r.wardSlot ?? 0), 0)
    };
  }
}
