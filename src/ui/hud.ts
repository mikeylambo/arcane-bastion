import { ACTS } from "../data/acts";
import { BOSSES } from "../data/bosses";
import { SPELLS } from "../data/spells";
import { WARD_ORDER, WARDS, type WardType } from "../data/wards";
import { format, timeFmt } from "../sim/format";
import type { World } from "../sim/types";
import { currentLoad, wardLoad } from "../sim/wards";
import { h } from "./dom";
import { SPELL_ICON, WARD_ICON } from "./icons";
import { keyLabel } from "../input/bindings";

export interface Chevron { x: number; y: number; angle: number; urgency: number }

/** HUD: ≤ 12% of the screen (GDD §10). Integrity lives on the bubble itself, not here. */
export class Hud {
  readonly root = h("div", "screen", "");
  private act = h("div", "act");
  private boss = h("div", "boss");
  private bossName = h("div", "name"); private bossBar = h("i"); private bossSub = h("div", "sub");
  private score = h("div", "score"); private ins = h("div", "ins"); private draftFill = h("i");
  private kbar = h("div", "kbar");
  private cells = h("div", "cells"); private num = h("div", "num"); private ovkey = h("div", "ovkey");
  private ovFill!: SVGRectElement;
  private reserve = h("i");
  private spells = h("div", "spells");
  private palette = h("div", "palette");
  private chevrons = h("div"); private chevPool: HTMLDivElement[] = [];
  readonly vignette = h("div", "vignette");
  readonly stasisFx = h("div", "stasisfx");
  readonly prompt = h("div", "prompt");
  readonly flourish = h("div", "flourish");
  readonly exam = h("div", "exam panel ab-chamfer-sm");
  readonly toast = h("div", "toast panel");
  readonly subtitle = h("div", "subtitle");
  private loadFlash = 0;
  private lastSpellKey = "";
  pattern = false;
  onSlot: ((t: WardType) => void) | null = null;

  constructor() {
    this.root.id = "hud";
    const top = h("div", "top");
    this.boss.append(this.bossName, Object.assign(h("div", "bar"), {}), this.bossSub);
    (this.boss.querySelector(".bar") as HTMLElement).append(this.bossBar);
    top.append(this.act, this.boss);
    const tr = h("div", "tr");
    const dbar = h("div", "draft"); dbar.append(this.draftFill);
    tr.append(this.score, this.ins);
    this.ins.dataset.bar = "1";
    const bottom = h("div", "bottom");
    const ov = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ov.classList.add("ov");
    ov.innerHTML = `<rect class="track" x="1" y="1" rx="0" /><rect class="fill" x="1" y="1" rx="0" />`;
    this.ovFill = ov.querySelector(".fill")!;
    this.kbar.className = "kbar panel ab-chamfer-sm";
    this.kbar.append(ov, this.spells, this.cells, this.num, this.ovkey);
    const res = h("div", "reserve"); res.append(this.reserve);
    bottom.append(this.kbar, res, this.palette);
    this.root.append(this.stasisFx, this.vignette, this.chevrons, top, tr, bottom, this.prompt, this.flourish, this.exam, this.toast, this.subtitle);
    this.ins.innerHTML = "";
    this.insText = h("span"); this.ins.append(this.insText, dbar);
  }
  private insText: HTMLSpanElement;

  buildPalette(w: World, keys: Record<string, string[]>): void {
    this.palette.innerHTML = "";
    WARD_ORDER.forEach((t, i) => {
      const s = h("div", "slot interactive", `<span class="k">${keyLabel(keys[`ward${i + 1}`]?.[0] ?? String(i + 1))}</span>${WARD_ICON[t]}<div class="pips"></div>`);
      s.dataset.type = t;
      s.title = `${WARDS[t].name} — ${WARDS[t].rule}`;
      s.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.onSlot?.(t); });
      this.palette.append(s);
    });
    this.refreshPalette(w, "redirect");
  }

  refreshPalette(w: World, selected: WardType): void {
    const free = w.knowledgeCap - currentLoad(w);
    for (const el of Array.from(this.palette.children) as HTMLElement[]) {
      const t = el.dataset.type as WardType;
      const cost = wardLoad(w, t);
      el.classList.toggle("on", t === selected);
      el.classList.toggle("locked", !w.availableWards.includes(t) || w.boss?.examDisabled === `ward:${t}`);
      el.classList.toggle("cant", w.availableWards.includes(t) && cost > free);
      (el.querySelector(".pips") as HTMLElement).innerHTML = Array.from({ length: cost }, () => `<i class="pip green"></i>`).join("");
    }
  }

  flashLoad(): void { this.loadFlash = 0.5; }

  update(w: World, dt: number, o: { stasis: boolean; selected: WardType; chevrons: Chevron[]; overflowKey: string; spellCd: (s: string) => number }): void {
    const a = ACTS[w.act - 1];
    const t = w.tutorial && !w.tutorial.done ? w.tutorial.frame / 60 : w.actFrame / 60;
    this.act.innerHTML = `<b>${toRoman(w.act)}</b> &nbsp;${a.name.toUpperCase()} &nbsp;·&nbsp; ${w.bossSpawned ? "◆" : `${w.wave}/5`} &nbsp;·&nbsp; ${timeFmt(t)}`;
    // Boss bar
    const b = w.boss;
    if (b) {
      const c = w.threats.find((x) => x.id === b.threatId);
      this.boss.classList.add("show");
      this.bossName.textContent = BOSSES[b.id].displayName;
      this.bossBar.style.transform = `scaleX(${c ? Math.max(0, c.hp / c.maxHp) : 0})`;
      let sub = "";
      if (b.id === "sentryPrime") { const left = b.partIds.filter((id) => w.threats.find((x) => x.id === id)?.alive).length; sub = left ? Array.from({ length: left }, () => "◇").join(" ") : "CORE EXPOSED"; }
      if (b.id === "compounder") sub = Array.from({ length: 5 }, (_, i) => (i < b.stacks ? "◆" : "◇")).join(" ");
      if (b.id === "serpent") sub = ["I", "II", "III"][b.phase];
      this.bossSub.textContent = sub;
    } else this.boss.classList.remove("show");
    // Score + Insight toward the next draft
    this.score.textContent = format(w.score);
    this.insText.innerHTML = `✦ ${format(w.insight)}`;
    this.draftFill.style.transform = `scaleX(${Math.min(1, w.insight / w.nextDraftCost)})`;
    // Knowledge load cells: spells gold, wards green.
    const cap = w.knowledgeCap; const spellLoad = w.spells.reduce((s, x) => s + SPELLS[x].load, 0); const used = currentLoad(w);
    if (this.cells.children.length !== cap) this.cells.innerHTML = Array.from({ length: cap }, () => `<i class="cell"></i>`).join("");
    this.loadFlash = Math.max(0, this.loadFlash - dt);
    Array.from(this.cells.children).forEach((el, i) => { el.className = "cell" + (i < spellLoad ? " used" : i < used ? " ward" : "") + (this.loadFlash > 0 && i >= used ? " flash" : ""); });
    this.num.textContent = `${used}/${cap}`;
    // Overflow wraps the bar.
    const r = this.kbar.getBoundingClientRect();
    const rects = this.kbar.querySelectorAll("rect");
    for (const rect of Array.from(rects)) { rect.setAttribute("width", String(Math.max(0, r.width - 2))); rect.setAttribute("height", String(Math.max(0, r.height - 2))); }
    const per = 2 * (r.width + r.height);
    const pct = w.overflow.active > 0 ? w.overflow.active / 180 : w.overflow.charge / 100;
    this.ovFill.style.strokeDasharray = `${per}`; this.ovFill.style.strokeDashoffset = `${per * (1 - pct)}`;
    const ready = w.overflow.charge >= 100 && w.overflow.active <= 0;
    this.kbar.classList.toggle("ready", ready);
    this.ovkey.textContent = ready ? o.overflowKey : `${Math.floor(w.overflow.charge)}%`;
    this.reserve.style.transform = `scaleX(${w.reserve / 100})`;
    // Spell glyphs with cooldown sweeps.
    const sk = w.spells.join(",") + (w.boss?.examDisabled ?? "");
    if (sk !== this.lastSpellKey) {
      this.lastSpellKey = sk;
      this.spells.innerHTML = w.spells.map((s) => `<div class="spell${w.boss?.examDisabled === `spell:${s}` ? " off" : ""}" data-s="${s}">${SPELL_ICON[s]}<i class="cd"></i></div>`).join("");
    }
    for (const el of Array.from(this.spells.children) as HTMLElement[]) (el.querySelector(".cd") as HTMLElement).style.setProperty("--cd", `${Math.round(o.spellCd(el.dataset.s!) * 100)}%`);
    // Palette (Stasis only)
    this.palette.classList.toggle("show", o.stasis);
    if (o.stasis) this.refreshPalette(w, o.selected);
    this.stasisFx.classList.toggle("on", o.stasis);
    // Edge chevrons for off-screen formations.
    while (this.chevPool.length < o.chevrons.length) { const c = h("div", "chev") as HTMLDivElement; this.chevrons.append(c); this.chevPool.push(c); }
    this.chevPool.forEach((c, i) => {
      const ch = o.chevrons[i];
      if (!ch) { c.style.opacity = "0"; return; }
      c.classList.toggle("pattern", this.pattern);
      c.style.opacity = String(0.45 + ch.urgency * 0.55);
      c.style.transform = `translate(${ch.x - 9}px, ${ch.y - 8}px) rotate(${ch.angle + Math.PI / 2}rad) scale(${0.8 + ch.urgency * 0.6})`;
    });
    // Exam card timer
    if (b?.id === "examiner" && (b.examDisabled || b.examNext)) {
      const key = b.examDisabled || b.examNext;
      const [kind, id] = key.split(":");
      const icon = kind === "spell" ? SPELL_ICON[id as keyof typeof SPELL_ICON] : WARD_ICON[id as WardType];
      if (this.exam.dataset.k !== key + !!b.examDisabled) { this.exam.dataset.k = key + !!b.examDisabled; this.exam.innerHTML = `<span class="strike">${icon}</span><div class="timer"><i></i></div>`; }
      const frac = b.examDisabled ? b.examTimer / 900 : 1;
      (this.exam.querySelector(".timer i") as HTMLElement).style.transform = `scaleX(${frac})`;
      this.exam.classList.add("show"); this.exam.style.opacity = b.examDisabled ? "1" : String(0.5 + 0.5 * Math.sin(performance.now() / 120));
    } else { this.exam.classList.remove("show"); this.exam.style.opacity = ""; }
  }

  hitVignette(dirX: number, dirY: number, flash: number): void {
    const x = 50 + dirX * 40, y = 50 - dirY * 40;
    this.vignette.style.background = `radial-gradient(circle at ${x}% ${y}%, transparent 30%, rgba(255,61,127,${0.35 * flash}) 70%), radial-gradient(ellipse at center, transparent 55%, rgba(255,61,127,${0.25 * flash}) 100%)`;
    this.vignette.style.transition = "none"; this.vignette.style.opacity = "1";
    requestAnimationFrame(() => { this.vignette.style.transition = "opacity .17s"; this.vignette.style.opacity = "0"; });
  }

  showPrompt(html: string | null): void { if (html) this.prompt.innerHTML = html; this.prompt.classList.toggle("show", !!html); }
  pop(text: string): void { this.flourish.textContent = text; this.flourish.classList.remove("pop"); void this.flourish.offsetWidth; this.flourish.classList.add("pop"); }
  showToast(text: string, ms = 1800): void { this.toast.textContent = text; this.toast.classList.add("show"); window.setTimeout(() => this.toast.classList.remove("show"), ms); }
}

export const toRoman = (n: number) => ["", "I", "II", "III", "IV", "V"][n] ?? String(n);
