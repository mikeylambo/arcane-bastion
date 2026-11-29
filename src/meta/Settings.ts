import { BrowserStorage, MemoryStorage, SaveManager } from "@slu/web-shell";
import { DEFAULT_KEYS, type Action } from "../input/bindings";

export interface Settings {
  master: number; music: number; sfx: number; ui: number;
  stasisMode: "hold" | "toggle";
  colorblind: boolean;
  shake: number; flash: number; bloom: number;
  textScale: number;
  assist: number;
  gentle: boolean;
  quality: "low" | "med" | "high";
  snapping: boolean;
  keys: Record<Action, string[]>;
}

export const defaultSettings = (): Settings => ({
  master: 0.8, music: 0.6, sfx: 0.8, ui: 0.7, stasisMode: "hold", colorblind: false, shake: 1, flash: 1, bloom: 1, textScale: 1, assist: 1,
  gentle: false, quality: "high", snapping: true, keys: structuredClone(DEFAULT_KEYS)
});

export class SettingsStore {
  data: Settings = defaultSettings();
  private save = new SaveManager<Settings>(typeof localStorage !== "undefined" ? new BrowserStorage("arcane-bastion") : new MemoryStorage(), "settings", 1);
  async load(): Promise<void> {
    try { const r = await this.save.loadWithRecovery(); if (r.data) this.data = { ...defaultSettings(), ...r.data, keys: { ...DEFAULT_KEYS, ...r.data.keys } }; }
    catch { this.data = defaultSettings(); }
  }
  async persist(): Promise<void> { try { await this.save.save(this.data); } catch { /* storage full or blocked: settings stay in memory */ } }
}
