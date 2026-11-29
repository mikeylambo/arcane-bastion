import type { FamilyId } from "../data/enemies";
import type { BossId } from "../data/bosses";
import type { WardType } from "../data/wards";
import type { App, RunOptions } from "../game/App";
import { spawnBoss } from "../sim/bosses";
import { spawnThreat } from "../sim/threats";
import { placeWard } from "../sim/wards";
import { fromLatLon, scale } from "../sim/vec";
import { step } from "../sim/world";
import { bossDefeated, openDraft } from "../sim/director";
import { Bot } from "./bot";

/** window.__dev: deterministic hooks for tests, screenshots and tuning (BUILD_BRIEF §2). */
export function installDev(app: App): void {
  const dev = {
    app,
    start(o: RunOptions = {}) { app.startRun({ tutorial: false, ...o }); return dev.state(); },
    seed(n: number) { app.startRun({ ...{ tutorial: false }, seed: n }); return n; },
    spawn(family: FamilyId, lat: number, lon: number, dist = 7) { const w = app.world!; const t = spawnThreat(w, family, scale(fromLatLon(lat, lon), dist), -1); return t.id; },
    boss(id: BossId) { const w = app.world!; w.bossSpawned = true; spawnBoss(w, id); },
    setAct(n: number) { app.devSetAct(n); },
    god(on = true) { if (app.world) app.world.god = on; },
    placeWard(type: WardType, lat: number, lon: number, rot = 0) { const r = placeWard(app.world!, type, lat, lon, rot, true); return r.ok ? r.ward.id : r.reason; },
    state() {
      const w = app.world; if (!w) return { mode: app.currentMode };
      return { mode: app.currentMode, sim: w.mode, frame: w.frame, act: w.act, wave: w.wave, integrity: w.integrity, insight: w.insight, score: w.score, kills: w.stats.kills,
        threats: w.threats.filter((t) => t.alive).length, formations: w.formations.filter((f) => f.alive).length, wards: w.wards.length, boss: w.boss?.id ?? null, stasis: w.stasis,
        firstRedirect: w.stats.firstRedirectFrame, tutorialBeat: w.tutorial?.beat ?? -1, errors: app.errors.length };
    },
    fastForward(sec: number) { const w = app.world!; const bot = app.bot; for (let i = 0; i < sec * 60 && w.mode !== "won" && w.mode !== "lost"; i++) step(w, bot ? bot.input(w) : { stasis: false, commands: [] }); return dev.state(); },
    bot(on = true, passive = false) { app.bot = on ? new Bot({ passive, followTutorial: true }) : null; },
    screenshot(_name?: string) { app.stage.look.render(); return app.stage.renderer.domElement.toDataURL("image/png"); },
    hudArea() { return app.hudArea(); },
    frameStats() { const a = [...app.frameTimes].sort((x, y) => x - y); const q = (p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0; return { n: a.length, p50: q(0.5), p95: q(0.95) }; },
    resetFrames() { app.frameTimes.length = 0; },
    pause() { app.pause(); }, resume() { app.resume(); },
    world() { return app.world; },
    freeze(on = true) { app.frozen = on; },
    /** Advance the sim N frames through the real presentation path (events → FX/audio). */
    advance(frames: number) { const w = app.world!; for (let i = 0; i < frames; i++) { step(w, app.bot ? app.bot.input(w) : { stasis: false, commands: [] }); app.devEvents(w); } return dev.state(); },
    fracture() { const w = app.world!; for (const t of w.threats) t.alive = false; w.boss = null; bossDefeated(w); app.devEvents(w); },
    stasis(on = true) { app.devStasis = on; },
    cursor(lat: number, lon: number) { app.placement.lat = lat; app.placement.lon = lon; app.placement.onSurface = true; app.devCursor = true; },
    draft() { const w = app.world!; w.insight += w.nextDraftCost; openDraft(w); app.devEvents(w); },
    win() { const w = app.world!; w.act = 5; for (const t of w.threats) t.alive = false; bossDefeated(w); app.devEvents(w); },
    lose() { const w = app.world!; w.integrity = 0; w.mode = "lost"; w.events.push({ type: "loss" }); app.devEvents(w); }
  };
  (window as unknown as { __dev: typeof dev }).__dev = dev;
}
