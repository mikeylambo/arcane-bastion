import { BOONS, type BoonId } from "../data/boons";
import { BOSS_ORDER, BOSSES } from "../data/bosses";
import { FAMILIES, type FamilyId } from "../data/enemies";
import { LORE } from "../data/lore";
import { MODIFIERS, type ModifierId } from "../data/modifiers";
import { RESEARCH } from "../data/research";
import { SPELLS, type SpellId } from "../data/spells";
import { WARD_ORDER, WARDS, type WardType } from "../data/wards";
import { ACTION_LABELS, keyLabel, type Action } from "../input/bindings";
import type { MetaStore } from "../meta/MetaStore";
import type { Settings } from "../meta/Settings";
import { format, timeFmt } from "../sim/format";
import type { DraftOption, World } from "../sim/types";
import { h, esc } from "./dom";
import { BOON_ICON, bossIcon, familyIcon, MOD_ICON, PAGE_SEAL, SPELL_ICON, WARD_ICON } from "./icons";

export type Screen = HTMLElement & { render?: () => void; reset?: () => void; setRefocus?: (f: (sel: string) => void) => void; refocus?: (sel?: string) => void };
const scr = (cls: string): Screen => h("div", cls) as Screen;
const mark = `<span class="mark">◆</span>`;
const btn = (label: string, cls = "") => `<button class="btn nav ${cls}">${mark}${label}</button>`;
const pips = (n: number, green = false) => Array.from({ length: n }, () => `<i class="pip${green ? " green" : ""}"></i>`).join("");
const roman = (n: number) => ["", "I", "II", "III", "IV", "V"][n] ?? String(n);

export function bootScreen(): HTMLElement {
  const s = h("div", "screen", `<div class="mote"></div><div class="word display">Arcane Bastion</div>`); s.id = "boot"; return s;
}

export function titleScreen(meta: MetaStore, cb: { run: () => void; research: () => void; codex: () => void; settings: () => void; quit?: () => void }): HTMLElement {
  const s = h("div", "screen"); s.id = "title";
  s.innerHTML = `<div class="block interactive"><h1><span>Arcane</span>Bastion</h1><div class="hair"></div><nav>
    ${btn("Begin")}${btn("Research")}${btn("Codex")}${btn("Settings")}${cb.quit ? btn("Quit") : ""}</nav></div>
    <div class="meta">${meta.data.runs ? `${meta.data.runs} RUNS · BEST ${format(meta.data.bestScore)} · ${meta.data.pages} PAGES` : ""}</div>
    ${meta.notice ? `<div class="notice panel">${esc(meta.notice)}</div>` : ""}`;
  const b = s.querySelectorAll("nav .btn");
  b[0].addEventListener("click", cb.run); b[1].addEventListener("click", cb.research); b[2].addEventListener("click", cb.codex); b[3].addEventListener("click", cb.settings);
  if (cb.quit) b[4].addEventListener("click", cb.quit);
  return s;
}

export function loadoutScreen(meta: MetaStore, start: (spells: SpellId[], wards: WardType[]) => void, back: () => void): HTMLElement {
  const bon = meta.bonuses();
  const pick = { spells: meta.data.loadout.spells.filter((x) => bon.unlockedSpells.includes(x)), wards: meta.data.loadout.wards.filter((x) => bon.unlockedWards.includes(x)) };
  if (!pick.spells.includes("chain")) pick.spells.unshift("chain");
  if (!pick.wards.length) pick.wards = ["redirect", "fork"];
  const s = scr("screen menu");
  const render = () => {
    const load = pick.spells.reduce((a, x) => a + SPELLS[x].load, 0);
    const cap = 10 + bon.capBonus;
    s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2>Loadout</h2><div class="hair"></div>
      <div class="row"><div class="col"><div class="label">SPELLS · ${pick.spells.length}/2</div>
      ${(Object.keys(SPELLS) as SpellId[]).map((id) => { const d = SPELLS[id]; const un = bon.unlockedSpells.includes(id);
        return `<div class="card nav ${pick.spells.includes(id) ? "on" : ""} ${un ? "" : "locked"}" data-spell="${id}"><div class="ic">${SPELL_ICON[id]}</div><div><div class="t">${un ? d.name : "Sealed"}</div><div class="d">${un ? d.desc : "Unlock in Research."}</div></div><div class="cost">${pips(d.load)}</div></div>`; }).join("")}
      </div><div class="col"><div class="label">WARDS · ${pick.wards.length}/${bon.wardSlots}</div>
      ${WARD_ORDER.map((id) => { const d = WARDS[id]; const un = bon.unlockedWards.includes(id);
        return `<div class="card nav ${pick.wards.includes(id) ? "on" : ""} ${un ? "" : "locked"}" data-ward="${id}"><div class="ic">${WARD_ICON[id]}</div><div><div class="t">${d.name}</div><div class="d">${un ? d.rule : id === "fold" ? "Joins in Act II." : "Joins in Act IV."}</div></div><div class="cost">${pips(d.load, true)}</div></div>`; }).join("")}
      </div></div>
      <div class="foot"><span class="label">KNOWLEDGE ${load}/${cap}</span><div style="display:flex;gap:1em">${btn("Back")}${btn("Begin Run", "primary")}</div></div></div>`;
    s.querySelectorAll<HTMLElement>("[data-spell]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.spell as SpellId; if (!bon.unlockedSpells.includes(id)) return;
      if (pick.spells.includes(id)) { if (pick.spells.length > 1) pick.spells = pick.spells.filter((x) => x !== id); }
      else { pick.spells.push(id); if (pick.spells.length > 2) pick.spells.shift(); }
      render(); refocus(`[data-spell="${id}"]`);
    }));
    s.querySelectorAll<HTMLElement>("[data-ward]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.ward as WardType; if (!bon.unlockedWards.includes(id)) return;
      if (pick.wards.includes(id)) { if (pick.wards.length > 1) pick.wards = pick.wards.filter((x) => x !== id); }
      else { pick.wards.push(id); if (pick.wards.length > bon.wardSlots) pick.wards.shift(); }
      render(); refocus(`[data-ward="${id}"]`);
    }));
    const bs = s.querySelectorAll(".foot .btn");
    bs[0].addEventListener("click", back);
    bs[1].addEventListener("click", () => start([...pick.spells], [...pick.wards]));
  };
  let refocus: (sel: string) => void = () => undefined;
  s.setRefocus = (f) => { refocus = f; };
  render();
  return s;
}

export function draftScreen(): { el: HTMLElement; show: (w: World, opts: DraftOption[], pick: (i: number) => void) => void } {
  const el = h("div", "screen"); el.id = "draft";
  const show = (w: World, opts: DraftOption[], pick: (i: number) => void) => {
    el.innerHTML = `<h3>CHOOSE</h3><div class="cards interactive">${opts.map((o, i) => {
      if (o.kind === "modifier") { const m = MODIFIERS[o.id as ModifierId]; return `<div class="card boon mod nav" data-i="${i}"><span class="key">${i + 1}</span><div class="ic">${MOD_ICON}</div><div class="kind">${esc(m.category.toUpperCase())} · LAW</div><div class="t">${m.name}</div><div class="d">${m.rule}</div></div>`; }
      const b = BOONS[o.id as BoonId]; const lvl = (w.boons[o.id as BoonId] ?? 0) + 1;
      const loadNote = b.load ? `<div class="cost">+${b.load} ${pips(Math.min(4, b.load))}</div>` : "";
      return `<div class="card boon nav" data-i="${i}"><span class="key">${i + 1}</span><div class="ic">${BOON_ICON[b.id]}</div><div class="kind">${b.max > 1 ? `RANK ${roman(lvl)}` : "BOON"}</div><div class="t">${b.name}</div><div class="d">${b.desc}</div>${loadNote}</div>`;
    }).join("")}</div>`;
    el.querySelectorAll<HTMLElement>("[data-i]").forEach((c) => c.addEventListener("click", () => pick(Number(c.dataset.i))));
  };
  return { el, show };
}

export function pauseScreen(cb: { resume: () => void; settings: () => void; codex: () => void; quit: () => void }): Screen {
  const s = scr("screen"); s.id = "pause";
  let confirm = false;
  const render = () => {
    s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2>Paused</h2>${btn("Resume")}${btn("Settings")}${btn("Codex")}${btn(confirm ? "Forfeit run" : "Quit run")}${confirm ? `<div class="confirm">The run ends here. Lore Pages already earned are kept.</div>` : ""}</div>`;
    const b = s.querySelectorAll(".btn");
    b[0].addEventListener("click", cb.resume); b[1].addEventListener("click", cb.settings); b[2].addEventListener("click", cb.codex);
    b[3].addEventListener("click", () => { if (confirm) { confirm = false; cb.quit(); } else { confirm = true; render(); s.refocus?.(); } });
  };
  s.reset = () => { confirm = false; render(); };
  render();
  return s;
}

export function resultsScreen(w: World, meta: MetaStore, newBest: boolean, cb: { retry: () => void; research: () => void; title: () => void }): HTMLElement {
  const s = h("div", "screen"); s.id = "results";
  const won = w.mode === "won";
  const stats: Array<[string, string]> = [
    ["TIME", timeFmt(w.frame / 60)], ["ACTS", `${w.stats.actsCleared}/5`], ["KILLS", format(w.stats.kills)],
    ["LONGEST CHAIN", String(w.stats.maxChain)], ["ROUTED KILLS", format(w.stats.routedKills)], ["WARDS INSCRIBED", String(w.stats.wardsPlaced)]
  ];
  s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2 class="${won ? "" : "loss"}">${won ? "Victory" : "Shattered"}</h2><div class="hair" style="width:60%"></div>
    <div class="score" data-to="${w.score}">0</div>${newBest ? `<div class="best">NEW BEST</div>` : `<div class="best">BEST ${format(meta.data.bestScore)}</div>`}
    <div class="stats">${stats.map(([k, v]) => `<div class="stat"><span class="k">${k}</span><span class="v">${v}</span></div>`).join("")}</div>
    <div class="pages">${PAGE_SEAL.replace("<svg", '<svg width="22" height="22"')}+${w.stats.lorePages} LORE PAGES · ${meta.data.pages} TOTAL</div>
    <div class="btns">${btn("Retry", "primary")}${btn("Research")}${btn("Title")}</div></div>`;
  const b = s.querySelectorAll(".btns .btn");
  b[0].addEventListener("click", cb.retry); b[1].addEventListener("click", cb.research); b[2].addEventListener("click", cb.title);
  const sc = s.querySelector(".score") as HTMLElement; const to = w.score; const t0 = performance.now();
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1400); sc.textContent = format(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return s;
}

export function researchScreen(meta: MetaStore, onBuy: () => void, back: () => void): Screen {
  const s = scr("screen menu");
  const groups: Array<[string, typeof RESEARCH]> = [["KNOWLEDGE", RESEARCH.filter((r) => r.capBonus)], ["SPELLS", RESEARCH.filter((r) => r.spell)], ["WARDS", RESEARCH.filter((r) => r.ward || r.wardSlot)]];
  const render = () => {
    s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2>Research</h2><div class="hair"></div>
      <div class="foot"><span class="label">${PAGE_SEAL.replace("<svg", '<svg width="18" height="18" style="vertical-align:middle"')} ${meta.data.pages} LORE PAGES</span></div>
      <div class="row scroll">${groups.map(([name, list]) => `<div class="col"><div class="label">${name}</div>${list.map((r) => {
        const own = meta.has(r.id), can = meta.canBuy(r.id), req = r.requires && !meta.has(r.requires);
        const icon = r.spell ? SPELL_ICON[r.spell] : r.ward ? WARD_ICON[r.ward] : BOON_ICON.expandedMind;
        return `<div class="card nav ${own ? "on" : ""} ${!own && !can ? "locked" : ""}" data-r="${r.id}"><div class="ic">${icon}</div><div><div class="t">${r.name}</div><div class="d">${req ? "Requires " + RESEARCH.find((x) => x.id === r.requires)!.name : r.desc}</div></div><div class="cost">${own ? "✓" : `${r.cost} ✦`}</div></div>`;
      }).join("")}</div>`).join("")}</div>
      <div class="foot"><span></span>${btn("Back")}</div></div>`;
    s.querySelectorAll<HTMLElement>("[data-r]").forEach((el) => el.addEventListener("click", async () => { if (await meta.buy(el.dataset.r as never)) { onBuy(); render(); s.refocus?.(`[data-r="${el.dataset.r}"]`); } }));
    s.querySelector(".foot:last-child .btn")!.addEventListener("click", back);
  };
  s.render = render;
  render();
  return s;
}

export function codexScreen(meta: MetaStore, back: () => void): Screen {
  const s = scr("screen menu");
  let tab = 0;
  const tabs = ["BESTIARY", "BOSSES", "SPELLS", "WARDS", "LORE"];
  const seen = (k: string) => meta.data.codexSeen.includes(k);
  const render = () => {
    let body = "";
    if (tab === 0) body = (Object.keys(FAMILIES) as FamilyId[]).map((id) => { const f = FAMILIES[id]; const k = seen("family:" + id);
      return `<div class="card codex-entry ${k ? "" : "unknown"}"><div class="head"><div class="ic">${familyIcon(id, f.color)}</div><div><div class="t">${f.name}</div><div class="lesson">${f.lesson.toUpperCase()}</div></div></div><div class="d">${f.codex}</div></div>`; }).join("");
    if (tab === 1) body = BOSS_ORDER.map((id) => { const b = BOSSES[id]; const k = seen("boss:" + id);
      return `<div class="card codex-entry ${k ? "" : "unknown"}"><div class="head"><div class="ic">${bossIcon(b.color)}</div><div><div class="t">${b.displayName}</div><div class="lesson">ACT ${roman(b.act)} · ${b.test.toUpperCase()}</div></div></div><div class="d">${b.codex}</div></div>`; }).join("");
    if (tab === 2) body = (Object.keys(SPELLS) as SpellId[]).map((id) => `<div class="card codex-entry"><div class="head"><div class="ic">${SPELL_ICON[id]}</div><div><div class="t">${SPELLS[id].name}</div><div class="lesson">LOAD ${SPELLS[id].load}</div></div></div><div class="d">${SPELLS[id].desc}</div></div>`).join("");
    if (tab === 3) body = WARD_ORDER.map((id) => `<div class="card codex-entry"><div class="head"><div class="ic">${WARD_ICON[id]}</div><div><div class="t">${WARDS[id].name}</div><div class="lesson">LOAD ${WARDS[id].load}</div></div></div><div class="d">${WARDS[id].rule} A spell passes through each ward at most once per cast.</div></div>`).join("");
    if (tab === 4) body = LORE.map((p) => { const found = meta.data.loreFound.includes(p.id);
      return `<div class="card codex-entry ${found ? "" : "unknown"}"><div class="head"><div class="ic">${PAGE_SEAL}</div><div><div class="t">${p.title ? esc(p.title) : `Page ${roman(p.id)}`}</div><div class="lesson">ACT ${roman(p.act)}</div></div></div>${p.text ? `<div class="d">${esc(p.text)}</div>` : ""}</div>`; }).join("");
    s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2>Codex</h2><div class="tabs">${tabs.map((t, i) => `<div class="tab nav ${i === tab ? "on" : ""}" data-t="${i}">${t}</div>`).join("")}</div>
      <div class="scroll"><div class="codex-grid">${body}</div></div><div class="foot"><span></span>${btn("Back")}</div></div>`;
    s.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => el.addEventListener("click", () => { tab = Number(el.dataset.t); render(); s.refocus?.(`[data-t="${tab}"]`); }));
    s.querySelector(".foot .btn")!.addEventListener("click", back);
  };
  s.render = render;
  render();
  return s;
}

export function settingsScreen(get: () => Settings, change: (s: Partial<Settings>) => void, startRebind: (a: Action, done: () => void) => void, back: () => void): Screen {
  const s = scr("screen menu");
  let tab = 0;
  const tabs = ["AUDIO", "ACCESSIBILITY", "CONTROLS", "VIDEO"];
  const slider = (k: keyof Settings, label: string, min = 0, max = 1, step = 0.05, fmt = (v: number) => `${Math.round(v * 100)}%`) =>
    `<div class="set"><span class="n">${label}</span><input class="nav" type="range" min="${min}" max="${max}" step="${step}" value="${get()[k]}" data-k="${k}"><span class="val">${fmt(get()[k] as number)}</span></div>`;
  const toggle = (k: keyof Settings, label: string) => `<div class="set"><span class="n">${label}</span><div class="toggle nav ${get()[k] ? "on" : ""}" data-tk="${k}"><i></i></div></div>`;
  const seg = (k: keyof Settings, label: string, opts: string[]) => `<div class="set"><span class="n">${label}</span><div class="seg">${opts.map((o) => `<span class="nav ${get()[k] === o ? "on" : ""}" data-sk="${k}" data-v="${o}">${o.toUpperCase()}</span>`).join("")}</div></div>`;
  const render = () => {
    let body = "";
    if (tab === 0) body = slider("master", "Master") + slider("music", "Music") + slider("sfx", "Effects") + slider("ui", "Interface");
    if (tab === 1) body = seg("stasisMode", "Stasis input", ["hold", "toggle"]) + toggle("colorblind", "Shape patterns on telegraphs") + slider("shake", "Screen shake") + slider("flash", "Flashes") + slider("bloom", "Bloom", 0, 1.5) +
      slider("textScale", "Text size", 0.8, 1.5, 0.05) + slider("assist", "Camera assist") + toggle("gentle", "Gentle (Integrity regen ×2)") + toggle("snapping", "Ward grid snapping");
    if (tab === 2) body = (Object.keys(ACTION_LABELS) as Action[]).map((a) => `<div class="set"><span class="n">${ACTION_LABELS[a]}</span><span class="keybind nav" data-a="${a}">${get().keys[a].map(keyLabel).join(" / ")}</span></div>`).join("") +
      `<div class="set"><span class="n" style="color:var(--ab-text-dim)">Gamepad: right stick orbit · LT Stasis · RT place · bumpers rotate · Y recall · D-pad/X wards · RB+LB Overflow · Start pause</span></div>`;
    if (tab === 3) body = seg("quality", "Quality", ["low", "med", "high"]);
    s.innerHTML = `<div class="frame panel ab-chamfer interactive"><h2>Settings</h2><div class="tabs">${tabs.map((t, i) => `<div class="tab nav ${i === tab ? "on" : ""}" data-t="${i}">${t}</div>`).join("")}</div>
      <div class="scroll">${body}</div><div class="foot"><span></span>${btn("Back")}</div></div>`;
    s.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => el.addEventListener("click", () => { tab = Number(el.dataset.t); render(); s.refocus?.(`[data-t="${tab}"]`); }));
    s.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((el) => el.addEventListener("input", () => { change({ [el.dataset.k!]: Number(el.value) } as Partial<Settings>); (el.nextElementSibling as HTMLElement).textContent = `${Math.round(Number(el.value) * 100)}%`; }));
    s.querySelectorAll<HTMLElement>("[data-tk]").forEach((el) => el.addEventListener("click", () => { const k = el.dataset.tk as keyof Settings; change({ [k]: !get()[k] } as Partial<Settings>); el.classList.toggle("on"); }));
    s.querySelectorAll<HTMLElement>("[data-sk]").forEach((el) => el.addEventListener("click", () => { change({ [el.dataset.sk!]: el.dataset.v } as Partial<Settings>); render(); s.refocus?.(`[data-v="${el.dataset.v}"]`); }));
    s.querySelectorAll<HTMLElement>("[data-a]").forEach((el) => el.addEventListener("click", () => { el.classList.add("wait"); el.textContent = "…"; startRebind(el.dataset.a as Action, () => render()); }));
    s.querySelector(".foot .btn")!.addEventListener("click", back);
  };
  s.render = render;
  render();
  return s;
}

/** Lore Page reveal after each Fracture. An unwritten page shows as sealed (Michael writes the pages). */
export function lorePage(id: number): HTMLElement {
  const p = LORE.find((x) => x.id === id);
  const el = h("div", "lorepage panel");
  el.innerHTML = `<div class="num">PAGE ${roman(id)}</div><div class="seal">${PAGE_SEAL}</div>${p?.text ? `<p>${esc(p.text)}</p>` : ""}`;
  return el;
}
