import * as THREE from "three";
import { ACTS } from "../data/acts";
import { BOSSES } from "../data/bosses";
import { CAMERA } from "../data/camera";
import { FAMILIES, type FamilyId } from "../data/enemies";
import { FEEL } from "../data/feel";
import { SPELLS, type SpellId } from "../data/spells";
import { VOICE, type VoiceSlot } from "../data/voice";
import { WARD_ORDER, WARD_RULES, type WardType } from "../data/wards";
import { AudioEngine } from "../audio/engine";
import { FxRecipes } from "../fx/recipes";
import { Input } from "../input/input";
import { keyLabel, PAD } from "../input/bindings";
import { MetaStore } from "../meta/MetaStore";
import { SettingsStore, type Settings } from "../meta/Settings";
import { asset, loadManifest } from "../platform/assets";
import { platform } from "../platform";
import { Backdrop } from "../render/backdrop";
import { BeamView } from "../render/beams";
import { BossView } from "../render/bossView";
import { BubbleView } from "../render/bubble";
import { OrbitCamera } from "../render/camera";
import { Container } from "../render/containers";
import { MoteView } from "../render/motes";
import { PAL } from "../render/palette";
import { createStage, type Stage } from "../render/scene";
import { ThreatView } from "../render/threats";
import { TiffView } from "../render/tiff";
import { WardView } from "../render/wards";
import { FRACTURE_FRAMES } from "../sim/director";
import type { Command, SimEvent, World } from "../sim/types";
import { createWorld, step } from "../sim/world";
import { len } from "../sim/vec";
import { Bot } from "../dev/bot";
import { Focus } from "../ui/focus";
import { Hud, type Chevron } from "../ui/hud";
import { h } from "../ui/dom";
import { bootScreen, codexScreen, draftScreen, loadoutScreen, lorePage, pauseScreen, researchScreen, resultsScreen, settingsScreen, titleScreen, type Screen } from "../ui/screens";
import { Placement } from "./placement";

type Mode = "boot" | "title" | "loadout" | "run" | "results" | "research" | "codex" | "settings";

export interface RunOptions { seed?: number; tutorial?: boolean; god?: boolean; spells?: SpellId[]; wards?: WardType[]; act?: number }

const STEP = 1 / 60;

export class App {
  stage!: Stage;
  cam!: OrbitCamera;
  world: World | null = null;
  readonly audio = new AudioEngine();
  readonly meta = new MetaStore();
  readonly settings = new SettingsStore();
  input!: Input;
  readonly focus = new Focus();
  private ui!: HTMLElement;
  private hud!: Hud;
  private worldGroup = new THREE.Group();
  private bubble!: BubbleView; private tiff!: TiffView; private threats!: ThreatView; private beams!: BeamView; private wards!: WardView;
  private motes!: MoteView; private bossView!: BossView; private backdrop!: Backdrop; fx!: FxRecipes;
  private container: Container | null = null; private nextContainer: Container | null = null;
  private mode: Mode = "boot";
  private screens: Record<string, Screen> = {};
  private draft = draftScreen();
  private returnTo: Mode | "pause" = "title";
  paused = false;
  private acc = 0; private timeScale = 1; private hitstop = 0; private hitstopCooldown = 0;
  private pending: Command[] = [];
  private selected: WardType = "redirect";
  readonly placement = new Placement();
  private snapping = true;
  private lastFrame = performance.now();
  private time = 0;
  bot: Bot | null = null;
  private runOpts: RunOptions = {};
  private fractureT = 0;
  private finalT = -1;
  private resultsTimer = -1;
  private bestChainShown = 4;
  private bossIntro = 0;
  private lore: HTMLElement | null = null;
  private loreTimer = 0;
  private fadeEl!: HTMLElement;
  frameTimes: number[] = [];
  private tmp = new THREE.Vector3();
  errors: string[] = [];

  async boot(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
    this.ui = ui;
    await Promise.all([this.meta.load(), this.settings.load(), loadManifest()]);
    this.stage = createStage(canvas);
    this.cam = new OrbitCamera(this.stage.camera);
    this.input = new Input(canvas);
    this.stage.scene.add(this.worldGroup);
    const sh = this.stage.uniforms;
    this.backdrop = new Backdrop(sh); this.stage.scene.add(this.backdrop.group);
    this.bubble = new BubbleView(this.worldGroup, sh);
    this.tiff = new TiffView(sh); this.worldGroup.add(this.tiff.root);
    this.threats = new ThreatView(this.worldGroup, sh);
    this.bossView = new BossView(sh); this.worldGroup.add(this.bossView.group);
    this.beams = new BeamView(this.worldGroup);
    this.wards = new WardView(this.worldGroup);
    this.motes = new MoteView(this.worldGroup);
    this.fx = new FxRecipes(this.worldGroup);
    this.setContainer(1);
    void this.tiff.loadModel(asset("tiff.model"), { idle: asset("tiff.anim.idle"), cast: asset("tiff.anim.cast"), cast2: asset("tiff.anim.cast2"), stasis: asset("tiff.anim.stasis"), hit: asset("tiff.anim.hit"), overflow: asset("tiff.anim.overflow"), fracture: asset("tiff.anim.fracture"), death: asset("tiff.anim.death"), victory: asset("tiff.anim.victory") });
    this.bubble.setRadius(2);
    this.buildUi();
    this.applySettings();
    window.addEventListener("resize", () => { this.stage.resize(); this.fx.particles.setPixelScale(window.innerHeight); });
    this.fx.particles.setPixelScale(window.innerHeight);
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.autoPause(); });
    window.addEventListener("blur", () => this.autoPause());
    this.input.onPadDisconnect = () => { this.autoPause(); this.hud.showToast("Controller disconnected"); };
    const unlock = () => { this.audio.unlock(); this.audio.applyVolumes(); };
    window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    this.input.onAnyInput = () => { if (navigator.getGamepads?.()[0]) unlock(); };
    this.focus.onMove = () => this.audio.cue("ui.move");
    this.go("boot");
    window.setTimeout(() => { if (this.mode === "boot") this.go("title"); }, 2000);
    requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ UI
  private buildUi(): void {
    this.hud = new Hud();
    this.hud.onSlot = (t) => this.selectWard(t);
    this.screens.boot = bootScreen();
    this.screens.pause = pauseScreen({ resume: () => this.resume(), settings: () => this.open("settings", "pause"), codex: () => this.open("codex", "pause"), quit: () => this.forfeit() });
    this.fadeEl = h("div", "fade");
    this.ui.append(this.screens.boot, this.hud.root, this.draft.el, this.screens.pause, this.fadeEl);
    this.rebuildMenus();
  }

  private rebuildMenus(): void {
    for (const k of ["title", "loadout", "research", "codex", "settings"]) { this.screens[k]?.remove(); }
    this.screens.title = titleScreen(this.meta, { run: () => this.open("loadout"), research: () => this.open("research", "title"), codex: () => this.open("codex", "title"), settings: () => this.open("settings", "title"), quit: platform.canQuit ? () => platform.quit() : undefined });
    this.screens.loadout = loadoutScreen(this.meta, (spells, wards) => this.startRun({ spells, wards }), () => this.go("title"));
    this.screens.research = researchScreen(this.meta, () => this.audio.cue("ui.confirm"), () => this.back());
    this.screens.codex = codexScreen(this.meta, () => this.back());
    this.screens.settings = settingsScreen(() => this.settings.data, (s) => this.changeSettings(s), (a, done) => {
      this.input.rebinding = a;
      this.input.onRebind = (act, code) => { this.settings.data.keys[act] = [code]; void this.settings.persist(); done(); };
      window.setTimeout(() => { if (this.input.rebinding === a) { this.input.rebinding = null; done(); } }, 5000);
    }, () => this.back());
    for (const k of ["title", "loadout", "research", "codex", "settings"]) {
      const s = this.screens[k];
      s.refocus = (sel) => this.focus.focus(sel ? s.querySelector(sel) as HTMLElement : null, false);
      s.setRefocus?.((sel) => this.focus.focus(s.querySelector(sel) as HTMLElement, false));
      this.ui.insertBefore(s, this.hud.root);
    }
    this.screens.pause.refocus = () => this.focus.set(this.screens.pause, () => this.resume(), this.screens.pause.querySelectorAll<HTMLElement>(".btn")[3]);
  }

  private show(id: string | null): void {
    for (const [k, s] of Object.entries(this.screens)) s.classList.toggle("show", k === id);
    this.draft.el.classList.toggle("show", id === "draft");
  }

  go(mode: Mode): void {
    this.mode = mode;
    if (mode === "title") {
      this.world = null; this.rebuildMenus(); this.show("title");
      this.focus.set(this.screens.title, null);
      this.hud.root.classList.remove("show");
      this.audio.setState({ title: true, playing: false, stasis: false, boss: false });
      this.setContainer(1); this.bubble.setRadius(2); this.cam.setAct(1, true); this.cam.cine.zoom = 1;
      this.tiff.setPose("idle"); this.tiff.dissolve = 0; this.tiff.standing = 0;
    } else if (mode === "boot") this.show("boot");
    else this.show(mode);
    if (mode === "loadout") { this.screens.loadout.remove(); this.screens.loadout = loadoutScreen(this.meta, (spells, wards) => this.startRun({ spells, wards }), () => this.go("title")); this.screens.loadout.setRefocus?.((sel) => this.focus.focus(this.screens.loadout.querySelector(sel) as HTMLElement, false)); this.ui.insertBefore(this.screens.loadout, this.hud.root); requestAnimationFrame(() => { this.show("loadout"); this.focus.set(this.screens.loadout, () => this.go("title"), this.screens.loadout.querySelector(".btn.primary") as HTMLElement); }); }
    if (mode === "results") this.focus.set(this.screens.results, null, this.screens.results.querySelector(".btn.primary") as HTMLElement);
  }

  private open(mode: "research" | "codex" | "settings" | "loadout", from: Mode | "pause" = "title"): void {
    this.audio.cue("ui.confirm");
    this.returnTo = from;
    if (mode === "codex" || mode === "research" || mode === "settings") this.screens[mode].render?.();
    if (from === "pause") { this.screens.pause.classList.remove("show"); }
    this.mode = mode; this.show(mode);
    this.focus.set(this.screens[mode], () => this.back());
  }

  private back(): void {
    this.audio.cue("ui.back");
    if (this.returnTo === "pause") { this.mode = "run"; this.show("pause"); this.focus.set(this.screens.pause, () => this.resume()); return; }
    if (this.returnTo === "results") { this.mode = "results"; this.show("results"); this.go("results"); return; }
    this.go("title");
  }

  private changeSettings(s: Partial<Settings>): void { Object.assign(this.settings.data, s); this.applySettings(); void this.settings.persist(); }

  applySettings(): void {
    const s = this.settings.data;
    this.audio.vol = { master: s.master, music: s.music, sfx: s.sfx, ui: s.ui }; this.audio.applyVolumes();
    this.input.keys = structuredClone(s.keys);
    this.input.stasisToggle = s.stasisMode === "toggle";
    this.snapping = s.snapping;
    document.documentElement.style.setProperty("--ab-scale", String(s.textScale));
    this.cam.assistStrength = s.assist;
    this.cam.reducedMotion = s.shake <= 0.01;
    this.stage.look.setAccessibility({ flashes: s.flash, reducedMotion: s.shake <= 0.01 });
    this.fx.flashes = s.flash;
    this.hud.pattern = s.colorblind; this.threats.setPattern(s.colorblind);
    const reg = this.stage.look.registry;
    reg.applyValues("look.post", { quality: s.quality, bloom: s.bloom > 0.01, bloomStrength: 0.95 * s.bloom });
    this.stage.resize();
  }

  // ------------------------------------------------------------------ run lifecycle
  startRun(o: RunOptions = {}): void {
    this.audio.unlock();
    this.audio.cue("ui.confirm");
    const tutorial = o.tutorial ?? !this.meta.data.firstRunDone;
    const seed = o.seed ?? ((Date.now() ^ 0x5bd1e995) >>> 0);
    this.runOpts = { ...o, seed };
    this.meta.data.loadout = { spells: o.spells ?? this.meta.data.loadout.spells, wards: o.wards ?? this.meta.data.loadout.wards };
    const bon = this.meta.bonuses();
    const w = createWorld({ seed, tutorial, god: o.god, gentle: this.settings.data.gentle, meta: bon,
      loadout: { spells: o.spells ?? (this.meta.data.loadout.spells.filter((s) => bon.unlockedSpells.includes(s)) as SpellId[]), wards: o.wards ?? (this.meta.data.loadout.wards.filter((x) => bon.unlockedWards.includes(x)) as WardType[]) } });
    if (!w.spells.length) w.spells = ["chain"];
    this.world = w;
    this.acc = 0; this.timeScale = 1; this.hitstop = 0; this.pending = []; this.paused = false;
    this.selected = w.availableWards[0] ?? "fork"; this.placement.rot = 0; this.placement.dragging = -1;
    this.bestChainShown = 4; this.finalT = -1; this.resultsTimer = -1; this.fractureT = 0;
    this.input.resetStasis();
    this.setContainer(1); this.bubble.setRadius(w.bubbleRadius); this.cam.setAct(1, true); this.cam.cine = { zoom: 1, lookUp: 0, active: false };
    this.tiff.dissolve = 0; this.tiff.standing = 0; this.tiff.setPose("idle");
    this.backdrop.tint(PAL.violet, 1);
    this.mode = "run"; this.show(null); this.hud.root.classList.add("show");
    this.hud.buildPalette(w, this.settings.data.keys);
    this.focus.set(null);
    this.audio.setState({ title: false, playing: true, act: 1, wave: 1, boss: false, stasis: false, overflow: false });
    this.meta.data.runs++; void this.meta.persist();
    if (o.act && o.act > 1) this.devSetAct(o.act);
    this.voice("runStart");
  }

  private endRun(): void {
    const w = this.world!;
    const won = w.mode === "won";
    this.meta.data.pages += w.stats.lorePages;
    for (let a = 1; a <= w.stats.actsCleared; a++) if (!this.meta.data.loreFound.includes(a)) this.meta.data.loreFound.push(a);
    this.meta.data.firstRunDone = true;
    if (won) this.meta.data.wins++;
    const newBest = w.score > this.meta.data.bestScore;
    if (newBest) this.meta.data.bestScore = w.score;
    void this.meta.persist();
    if (won) platform.achievement("WIN"); if (w.stats.maxChain >= 10) platform.achievement("CHAIN_10");
    this.screens.results?.remove();
    this.screens.results = resultsScreen(w, this.meta, newBest, { retry: () => this.startRun({ spells: this.runOpts.spells, wards: this.runOpts.wards }), research: () => this.open("research", "results"), title: () => this.go("title") });
    this.ui.insertBefore(this.screens.results, this.hud.root);
    this.hud.root.classList.remove("show");
    this.audio.setState({ playing: false, stasis: false, boss: false, title: true });
    requestAnimationFrame(() => this.go("results"));
  }

  private autoPause(): void { if (this.mode === "run" && this.world && !this.paused && this.world.mode !== "won" && this.world.mode !== "lost") this.pause(); }
  pause(): void {
    this.paused = true; this.screens.pause.reset?.(); this.show("pause");
    this.focus.set(this.screens.pause, () => this.resume());
    this.audio.setState({ stasis: true });
  }
  resume(): void { this.paused = false; this.show(null); this.focus.set(null); this.audio.setState({ stasis: false }); this.input.resetStasis(); this.lastFrame = performance.now(); }
  private forfeit(): void { const w = this.world; this.paused = false; this.show(null); if (w) { w.mode = "lost"; this.endRun(); } else this.go("title"); }

  private selectWard(t: WardType): void {
    const w = this.world; if (!w) return;
    if (!w.availableWards.includes(t)) { this.audio.cue("ward.invalid"); return; }
    this.selected = t; this.audio.cue("ui.move");
  }

  private setContainer(act: number): void {
    if (this.container) this.worldGroup.remove(this.container.group);
    if (this.nextContainer) { this.worldGroup.remove(this.nextContainer.group); this.nextContainer = null; }
    this.container = new Container(ACTS[act - 1].container);
    this.worldGroup.add(this.container.group);
  }

  private voice(slot: VoiceSlot): void {
    const line = VOICE[slot];
    // Michael writes every line: empty text shows nothing and plays nothing.
    if (line.file) this.audio.playVoice(asset(`voice.${slot}`) ?? line.file);
    this.hud.subtitle.textContent = line.text;
    if (line.text) window.setTimeout(() => { if (this.hud.subtitle.textContent === line.text) this.hud.subtitle.textContent = ""; }, 3500);
  }

  // ------------------------------------------------------------------ main loop
  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    try { this.tick(now); } catch (e) { this.errors.push(String((e as Error)?.stack ?? e)); console.error(e); }
  };

  private tick(now: number): void {
    const rawDt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const t0 = performance.now();
    this.input.poll();
    this.time += rawDt;
    this.stage.uniforms.uTime.value = this.time;
    if (this.mode !== "run") this.menuInput();
    const w = this.world;
    if (this.mode === "run" && w) this.runFrame(w, rawDt);
    else this.idleScene(rawDt);
    this.input.endFrame();
    this.stage.look.update(rawDt);
    this.stage.look.render();
    this.frameTimes.push(performance.now() - t0);
    if (this.frameTimes.length > 600) this.frameTimes.shift();
  }

  private menuInput(): void {
    const i = this.input;
    if (i.rebinding) return;
    const nav = (dx: number, dy: number) => this.focus.move(dx, dy);
    if (i.pressed("orbitUp") || i.padButton(PAD.UP)) nav(0, -1);
    if (i.pressed("orbitDown") || i.padButton(PAD.DOWN)) nav(0, 1);
    if (i.pressed("orbitLeft") || i.padButton(PAD.LEFT)) nav(-1, 0);
    if (i.pressed("orbitRight") || i.padButton(PAD.RIGHT)) nav(1, 0);
    if (Math.abs(i.stickL.y) > 0.6 || Math.abs(i.stickL.x) > 0.6) {
      const t = performance.now();
      if (t - (this.stickNav ?? 0) > 220) { this.stickNav = t; if (Math.abs(i.stickL.y) > Math.abs(i.stickL.x)) nav(0, Math.sign(i.stickL.y)); else nav(Math.sign(i.stickL.x), 0); }
    }
    if (i.padButton(PAD.A) || this.keyEnter()) { this.focus.activate(); }
    if (i.padButton(PAD.B) || (i.pressed("pause") && this.mode !== "title")) this.focus.back?.();
    if (this.mode === "boot" && (i.padButton(PAD.A) || i.lmbClick)) this.go("title");
  }
  private stickNav = 0;
  private keyEnter(): boolean { return (this.input as unknown as { justDown: Set<string> }).justDown?.has("Enter") ?? false; }

  /** Title / menus: Tiff floats in her bubble while the camera orbits slowly. */
  private idleScene(dt: number): void {
    this.cam.yaw += dt * 0.08; this.cam.idle = 0;
    this.offsetView(this.mode === "title" || this.mode === "boot" ? -0.17 : 0);
    this.cam.update(dt);
    this.tiff.update(dt, this.time);
    this.backdrop.update(dt); this.backdrop.follow(this.stage.camera.position);
    this.container?.update(dt);
    this.bubble.update(dt, this.stage.camera, { integrity: 100, telegraphs: [], cracks: [], fracture: 0, pattern: false });
    this.fx.update(dt);
    const tiffCube = this.tiff.cubeWorld(this.tmp); this.beams.origin.copy(tiffCube);
  }

  private runFrame(w: World, dt: number): void {
    const i = this.input;
    this.offsetView(0);
    if (i.pressed("pause") || i.padButton(PAD.START)) { if (this.paused) this.resume(); else if (w.mode !== "won" && w.mode !== "lost") this.pause(); }
    if (this.paused) {
      if (i.padButton(PAD.A) || this.keyEnter()) this.focus.activate();
      if (i.padButton(PAD.UP) || i.pressed("orbitUp")) this.focus.move(0, -1);
      if (i.padButton(PAD.DOWN) || i.pressed("orbitDown")) this.focus.move(0, 1);
      if (i.padButton(PAD.B)) this.resume();
      this.present(w, 0, 0);
      return;
    }
    if (w.mode === "draft") { this.draftInput(w); }
    const fracturing = w.mode === "fracture";
    // ---- gameplay input (ignored during a Fracture except Pause; skippable after the first one)
    let stasis = false;
    if (!fracturing && w.mode === "play" && this.bot) {
      const bi = this.bot.input(w); stasis = bi.stasis; this.pending.push(...bi.commands);
    } else if (!fracturing && w.mode === "play") {
      stasis = i.stasis() || this.devStasis;
      this.gameplayInput(w, dt, stasis);
    } else if (w.mode === "draft" && this.bot) { this.pending.push(...this.bot.input(w).commands); }
    if (fracturing && this.meta.data.fractureSeen && (i.pressed("stasis") || i.padButton(PAD.A))) this.skipFracture(w);
    if (!fracturing) this.orbitInput(w, dt);
    // ---- time: Stasis kneels time to ×0.1 over 8 f (after a 4 f ease), exits over 6 f.
    const target = w.stasis && stasis ? FEEL.stasis.timeScale : 1;
    const rate = target < this.timeScale ? 1 / (FEEL.stasis.timeRampFrames / 60) : 1 / (FEEL.stasis.exitFrames / 60);
    this.timeScale += Math.sign(target - this.timeScale) * Math.min(Math.abs(target - this.timeScale), rate * dt);
    if (w.mode === "draft") this.timeScale = 0.1;
    let scale = this.timeScale;
    if (this.hitstop > 0) { this.hitstop -= dt * 60; scale = 0; }
    this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt * 60);
    this.acc += dt * scale;
    let steps = 0;
    if (this.frozen) this.acc = 0;
    while (this.acc >= STEP && steps < 8) {
      this.acc -= STEP; steps++;
      const cmds = this.pending; this.pending = [];
      step(w, { stasis, commands: cmds });
      this.handleEvents(w, w.events);
      if (w.mode === "won" || w.mode === "lost") break;
    }
    if (steps >= 8) this.acc = 0;
    // A Stasis enter needs one sim step before commands apply; keep commands queued until then.
    this.stage.uniforms.uStasis.value += ((w.stasis ? 1 : 0) - this.stage.uniforms.uStasis.value) * Math.min(1, dt * (w.stasis ? 60 / FEEL.stasis.timeRampFrames : 60 / FEEL.stasis.exitFrames));
    this.audio.setState({ stasis: w.stasis || w.mode === "draft", wave: w.wave, boss: !!w.boss, overflow: w.overflow.active > 0, act: w.act });
    this.present(w, dt, this.acc / STEP);
    // Wall-clock deadline: results arrive on time even if the reveal renders slowly.
    if ((w.mode === "won" || w.mode === "lost") && this.resultsTimer < 0) this.resultsTimer = performance.now() + (w.mode === "won" ? 4200 : 2600);
    if (this.resultsTimer > 0 && performance.now() >= this.resultsTimer) { this.resultsTimer = 0; this.endRun(); }
  }

  private draftInput(w: World): void {
    const i = this.input;
    for (let k = 0; k < 3; k++) if (i.pressed(`ward${k + 1}` as "ward1")) this.pending.push({ type: "pickDraft", index: k });
    if (i.padButton(PAD.LEFT) || i.pressed("orbitLeft")) this.focus.move(-1, 0);
    if (i.padButton(PAD.RIGHT) || i.pressed("orbitRight")) this.focus.move(1, 0);
    if (i.padButton(PAD.A) || this.keyEnter()) this.focus.activate();
    void w;
  }

  private orbitInput(w: World, dt: number): void {
    const i = this.input;
    if (this.bossIntro > 0) { this.bossIntro -= dt; return; }
    if (i.rmbDown) this.cam.drag(i.pointer.dx, i.pointer.dy);
    let sx = i.stickR.x, sy = i.stickR.y;
    if (i.held("orbitLeft")) sx -= 1; if (i.held("orbitRight")) sx += 1; if (i.held("orbitUp")) sy -= 1; if (i.held("orbitDown")) sy += 1;
    this.cam.stick(-sx, sy, dt);
    // Danger assist toward an off-screen threat close to the bubble.
    if (this.cam.idle > CAMERA.assist.idleSeconds) {
      let best: THREE.Vector3 | null = null; let bd: number = CAMERA.assist.threatRange;
      for (const t of w.threats) {
        if (!t.alive) continue; const d = len(t.pos) - w.bubbleRadius; if (d > bd) continue;
        const p = this.tmp.set(t.pos.x, t.pos.y, t.pos.z).project(this.stage.camera);
        if (Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9 && p.z < 1) continue;
        bd = d; best = new THREE.Vector3(t.pos.x, t.pos.y, t.pos.z).normalize();
      }
      this.cam.assist(best);
    }
  }

  private gameplayInput(w: World, dt: number, stasis: boolean): void {
    const i = this.input;
    WARD_ORDER.forEach((t, k) => { if (i.pressed(`ward${k + 1}` as "ward1")) this.selectWard(t); });
    if (i.pressed("snap")) { this.snapping = !this.snapping; this.hud.showToast(this.snapping ? "Snapping on" : "Snapping off", 900); }
    if (i.pressed("overflow") || i.held("overflow") && w.overflow.charge >= 100) { if (w.overflow.charge >= 100) this.pending.push({ type: "overflow" }); }
    if (!stasis || !w.stasis) { this.placement.dragging = -1; return; }
    // Stasis: free cursor on the bubble surface.
    if (this.devCursor) { /* screenshot tooling sets the cursor directly */ }
    else if (i.device === "pad") this.placement.fromStick(w, this.stage.camera, i.stickL.x, i.stickL.y, dt, this.snapping);
    else this.placement.fromPointer(w, this.stage.camera, (i.pointer.x / window.innerWidth) * 2 - 1, -(i.pointer.y / window.innerHeight) * 2 + 1, this.snapping);
    const p = this.placement;
    const rot = (i.pressed("rotateLeft") ? -1 : 0) + (i.pressed("rotateRight") ? 1 : 0) + (i.wheel > 0 ? 1 : i.wheel < 0 ? -1 : 0);
    if (rot) {
      const target = p.hover >= 0 ? p.hover : -1;
      if (target >= 0) this.pending.push({ type: "rotateWard", id: target, delta: rot * WARD_RULES.rotationStepDeg });
      else p.rot = ((p.rot + rot * WARD_RULES.rotationStepDeg) % 360 + 360) % 360;
      this.audio.cue("ui.move");
    }
    if ((i.rmbTap || i.pressed("recall")) && p.hover >= 0) { this.pending.push({ type: "recallWard", id: p.hover }); this.audio.cue("ward.recall"); return; }
    const place = i.lmbClick || i.padButton(PAD.RT);
    if (place && p.onSurface) {
      if (p.hover >= 0) { p.dragging = p.hover; }
      else this.pending.push({ type: "placeWard", ward: this.selected, lat: p.lat, lon: p.lon, rot: p.rot });
    }
    if (p.dragging >= 0 && !i.lmbDown && !i.padHeld(PAD.RT)) {
      const wd = w.wards.find((x) => x.id === p.dragging);
      if (wd && (Math.abs(wd.lat - p.lat) > 0.5 || Math.abs(wd.lon - p.lon) > 0.5)) this.pending.push({ type: "moveWard", id: p.dragging, lat: p.lat, lon: p.lon });
      p.dragging = -1;
    }
  }

  private viewOffset = 0;
  /** Title composition: Tiff sits right of the wordmark (eased lens shift, no camera move). */
  private offsetView(target: number): void {
    this.viewOffset += (target - this.viewOffset) * 0.06;
    const W = window.innerWidth, H = window.innerHeight;
    if (Math.abs(this.viewOffset) < 1e-3) this.stage.camera.clearViewOffset();
    else this.stage.camera.setViewOffset(W, H, this.viewOffset * W, 0, W, H);
  }

  frozen = false;
  devStasis = false;
  devCursor = false;
  devEvents(w: World): void { this.handleEvents(w, w.events); w.events.length = 0; }

  private skipFracture(w: World): void {
    let guard = 0;
    while (w.mode === "fracture" && guard++ < 400) { step(w, { stasis: false, commands: [] }); this.handleEvents(w, w.events); }
  }

  // ------------------------------------------------------------------ events → presentation
  private handleEvents(w: World, events: SimEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case "hit": {
          const p = v(e.pos); this.fx.spark(p, e.hop as number);
          if (e.source === "chain" || e.source === "lance") this.audio.hop(e.hop as number, false);
          if (this.hitstopCooldown <= 0 && (e.boss === "core" || e.boss === "head" || (e.hop as number) >= 3)) { this.hitstop = FEEL.hop.hitstopFrames; this.hitstopCooldown = 20; }
          break;
        }
        case "kill": {
          const fam = FAMILIES[e.family as FamilyId];
          this.fx.burst(v(e.pos), fam?.color ?? PAL.gold, e.boss === "node" ? 30 : 14);
          this.audio.cue("enemy.kill", { pitch: Math.floor(Math.random() * 4) * 2 });
          this.seen(`family:${e.family}`);
          if (e.boss === "node") { this.cam.shake = Math.max(this.cam.shake, 0.08); this.audio.cue("fracture.crack"); }
          break;
        }
        case "cast": {
          this.tiff.cast();
          const n = e.strikes as number;
          if (n >= 4) this.cam.shake = Math.max(this.cam.shake, FEEL.hop.shakeAmount * this.settings.data.shake);
          if (n >= 5 && n > this.bestChainShown) { this.bestChainShown = n; this.hud.pop(`CHAIN ×${n}`); }
          break;
        }
        case "wardFire": this.audio.wardChime(e.semitone as number); this.fx.sigil(v(e.pos), v(e.pos).normalize(), PAL.green, 0.5, 0.25); break;
        case "wardPlaced": this.audio.cue("ward.place"); this.fx.sigil(v(e.pos), v(e.pos).normalize(), PAL.green, 0.7, 0.45); this.seen(`ward:${e.wardType}`); break;
        case "wardMoved": this.audio.cue("ward.place"); break;
        case "wardInvalid": this.audio.cue("ward.invalid"); if (e.reason === "load") this.hud.flashLoad(); break;
        case "wardDisabled": this.audio.cue("telegraph"); this.fx.burst(v(e.pos), PAL.danger, 10, 1.2); break;
        case "bubbleHit": {
          this.bubble.hit = 1; this.tiff.flinch(); this.audio.cue("bubble.hit");
          const d = e.dir as { x: number; y: number; z: number };
          const p = this.tmp.set(d.x, d.y, d.z).multiplyScalar(w.bubbleRadius).project(this.stage.camera);
          this.hud.hitVignette(THREE.MathUtils.clamp(p.x, -1, 1), THREE.MathUtils.clamp(p.y, -1, 1), Math.min(1, this.settings.data.flash));
          this.cam.shake = Math.max(this.cam.shake, 0.06 * this.settings.data.shake);
          platform.rumble(FEEL.integrityHit.rumble, FEEL.integrityHit.rumbleMs);
          break;
        }
        case "dissolve": this.fx.dissolve(v(e.pos)); break;
        case "fizzle": this.audio.cue("spell.chain.fizzle"); this.fx.burst(v(e.pos), "#a58a5a", 4, 1, 0.05); break;
        case "absorb": case "deflect": this.fx.burst(v(e.pos), PAL.violet, 6, 1.2, 0.06); this.audio.cue("spell.chain.fizzle"); break;
        case "blocked": this.fx.burst(v(e.pos), PAL.danger, 6, 1.4, 0.06); break;
        case "nova": this.fx.field(v(e.pos), e.radius as number, "#ffb36b", 0.4); this.audio.cue("spell.nova"); break;
        case "well": this.fx.field(v(e.pos), 3.2, "#c78bff", (e.frames as number) / 60, 1, 0.25); this.audio.cue("spell.gravity"); break;
        case "stasisEnter": this.audio.cue("stasis.enter"); this.tiff.setPose("stasis"); break;
        case "stasisExit": this.audio.cue("stasis.exit"); this.tiff.setPose("idle"); break;
        case "overflowStart":
          this.hitstop = FEEL.overflow.hitstopFrames; this.audio.cue("overflow.start");
          this.stage.look.post.flashColor(PAL.goldHot, FEEL.overflow.flashMaxOpacity * this.settings.data.flash);
          this.tiff.setPose("overflow"); window.setTimeout(() => this.tiff.setPose("idle"), 3000);
          this.voice("overflow");
          break;
        case "bossSpawn": {
          this.audio.cue("boss.spawn"); this.seen(`boss:${e.boss}`);
          const c = w.threats.find((t) => t.id === w.boss?.threatId);
          if (c) { this.cam.face(new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z).normalize(), 1); this.bossIntro = CAMERA.bossIntroSeconds; }
          const slot = ({ sentryPrime: "bossSentryPrime", compounder: "bossCompounder", examiner: "bossExaminer", warden: "bossWarden", serpent: "bossSerpent" } as const)[e.boss as keyof typeof BOSSES];
          this.voice(slot);
          break;
        }
        case "bossDefeated": this.fx.burst(v(e.pos), PAL.goldHot, 120, 6, 0.16); this.fx.field(v(e.pos), 6, PAL.gold, 0.8); this.cam.shake = 0.25 * this.settings.data.shake; this.audio.cue("fracture.crack"); break;
        case "fracture": this.fractureT = 0; this.audio.cue("fracture.crack"); this.tiff.setPose("fracture"); this.cam.cine.active = true; break;
        case "shatter":
          this.fx.shatter(w.bubbleRadius); this.audio.cue("fracture.shatter");
          this.stage.look.post.flashColor("highlight", 0.28 * this.settings.data.flash);
          this.voice(`fracture${Math.min(4, w.act)}` as VoiceSlot);
          break;
        case "actStart": this.onActStart(w); break;
        case "controlReturn":
          this.cam.cine = { zoom: 1, lookUp: 0, active: false }; this.cam.setAct(w.act);
          this.tiff.setPose("idle"); this.meta.data.fractureSeen = true; void this.meta.persist();
          if (this.nextContainer) { if (this.container) this.worldGroup.remove(this.container.group); this.container = this.nextContainer; this.nextContainer = null; this.container.group.scale.setScalar(1); this.container.setOpacity(1); }
          break;
        case "win": this.tiff.setPose("victory"); this.finalT = 0; this.voice("win"); this.fx.burst(new THREE.Vector3(), PAL.gold, 200, 8, 0.12); break;
        case "loss": this.tiff.setPose("death"); this.fx.shatter(w.bubbleRadius, "#ffd0e0", 500); this.audio.cue("fracture.shatter"); this.voice("loss"); break;
        case "draftOpen": this.draft.show(w, w.draft, (k) => { this.pending.push({ type: "pickDraft", index: k }); this.audio.cue("ui.confirm"); }); this.show("draft"); this.focus.set(this.draft.el, null); break;
        case "draftPick": this.show(null); this.focus.set(null); this.hud.buildPalette(w, this.settings.data.keys); this.lastPalette = ""; break;
        case "tutorial": this.onTutorial(e.beat as number); break;
        case "examCard": case "burstWarn": case "watcherAim": case "shapeDraw": this.audio.cue("telegraph"); break;
        case "examPass": this.hud.pop("◆ PASS ◆"); this.audio.cue("ui.confirm"); break;
        case "examFail": this.audio.cue("ward.invalid"); break;
        case "boltTelegraph": this.audio.cue("telegraph"); break;
        case "burstHit": this.fx.field(new THREE.Vector3(), w.bubbleRadius * 1.4, PAL.danger, 0.4); break;
        case "coreExposed": this.hud.pop("◇ EXPOSED ◇"); this.audio.cue("ui.confirm"); break;
        case "moteCollect": this.audio.cue("mote.collect"); break;
        case "blink": this.fx.burst(v(e.from), "#ff5ad1", 5, 0.8, 0.05); break;
        case "serpentPhase": this.cam.shake = 0.2 * this.settings.data.shake; this.audio.cue("boss.spawn"); break;
        case "formation": if (w.act >= 3 && Math.abs((e.dir as { y: number }).y) > 0.8) this.audio.cue("telegraph"); break;
      }
    }
  }
  private lastPalette = "";

  private seen(k: string): void { if (!this.meta.data.codexSeen.includes(k)) { this.meta.data.codexSeen.push(k); } }

  private onActStart(w: World): void {
    this.nextContainer = new Container(ACTS[w.act - 1].container);
    this.nextContainer.group.scale.setScalar(10); this.nextContainer.setOpacity(0);
    this.worldGroup.add(this.nextContainer.group);
    this.bubble.setRadius(w.bubbleRadius);
    this.tiff.standing = Math.min(1, (w.act - 1) / 3);
    this.backdrop.tint(w.act >= 5 ? "#c08bff" : PAL.violet, 1 + (w.act - 1) * 0.15);
    this.hud.buildPalette(w, this.settings.data.keys);
    // Lore Page reveal (sealed until Michael writes it).
    this.lore?.remove(); this.lore = lorePage(w.act - 1); this.ui.append(this.lore); this.loreTimer = 4.5;
    requestAnimationFrame(() => this.lore?.classList.add("show"));
  }

  private onTutorial(beat: number): void {
    const k = this.settings.data.keys; const pad = this.input.device === "pad";
    if (beat === 1) this.hud.showPrompt(pad ? `<span class="keycap">R◎</span>` : `<span class="keycap">RMB</span><span class="keycap">${keyLabel(k.orbitLeft[0])}${keyLabel(k.orbitRight[0])}</span>`);
    if (beat === 2) this.hud.showPrompt(null);
    if (beat === 3 && this.world?.tutorial?.ghost) { const g = this.world.tutorial.ghost; this.cam.face(fromLL(g.lat + 25, g.lon - 70), 1); }
    if (beat === 3) this.hud.showPrompt(pad ? `<span class="keycap hold">LT</span>` : `<span class="keycap hold">${keyLabel(k.stasis[0])}</span>`);
    if (beat === 3.5 || beat === 4 || beat === 5 || beat === 6) this.hud.showPrompt(null);
  }

  // ------------------------------------------------------------------ presentation
  private present(w: World, dt: number, alpha: number): void {
    const fracturing = w.mode === "fracture";
    // Fracture cinematic: crack → shatter → 10× zoom-out → reveal → dive back in.
    let crack = 0;
    if (fracturing) {
      const f = w.fractureFrame + alpha;
      crack = Math.min(1, f / FEEL.fracture.crackFrames);
      const zoomStart = FEEL.fracture.crackFrames, zoomEnd = zoomStart + FEEL.fracture.zoomFrames;
      this.fx.particles.timeScale = f > zoomStart && f < zoomEnd ? FEEL.fracture.slowMo : 1;
      this.cam.cine.lookUp = Math.min(1, f / 30) * (f < zoomEnd ? 1 : Math.max(0, 1 - (f - zoomEnd) / 30));
      if (f >= zoomStart && f < zoomEnd) {
        const t = (f - zoomStart) / FEEL.fracture.zoomFrames; const e = t * t * (3 - 2 * t);
        this.cam.cine.zoom = Math.pow(FEEL.fracture.zoomFactor, e);
        this.nextContainer?.setOpacity(Math.max(0, (t - 0.3) / 0.7));
        this.container?.setOpacity(1 - t * 0.5);
        this.bubble.setRadius(0.001);
      } else if (f >= zoomEnd) {
        const t = Math.min(1, (f - zoomEnd) / FEEL.fracture.controlReturnFrames); const e = 1 - Math.pow(1 - t, 3);
        this.cam.cine.zoom = Math.pow(FEEL.fracture.zoomFactor, 1 - e);
        if (this.nextContainer) { this.nextContainer.group.scale.setScalar(this.cam.cine.zoom); this.nextContainer.setOpacity(1); }
        this.container?.setOpacity(0.5 * (1 - t));
        this.bubble.setRadius(w.bubbleRadius * e);
      }
    } else this.fx.particles.timeScale = 1;
    if (w.mode !== "fracture" && this.bubble.mesh.scale.x < w.bubbleRadius * 0.99 && w.mode !== "lost") this.bubble.setRadius(w.bubbleRadius);
    // Final reveal after the Serpent: the Archive itself becomes one point among many.
    if (this.finalT >= 0) {
      this.finalT += dt;
      const t = Math.min(1, this.finalT / 4); const e = t * t * (3 - 2 * t);
      this.cam.cine.zoom = 1 + e * 14; this.cam.cine.lookUp = e * 0.4;
      this.backdrop.tint(PAL.gold, 1 + e * 2);
    }
    if (w.mode === "lost") this.tiff.dissolve = Math.min(1, this.tiff.dissolve + dt * 0.6);
    this.cam.update(dt);
    this.tiff.update(dt, this.time);
    this.backdrop.update(dt); this.backdrop.follow(this.stage.camera.position);
    this.container?.update(dt); this.nextContainer?.update(dt);
    this.tiff.cubeWorld(this.beams.origin);
    // Telegraphs: one per formation, plus the boss.
    const tele = w.formations.filter((f) => f.alive).sort((a, b) => b.urgency - a.urgency).slice(0, 24).map((f) => ({ dir: f.dir, urgency: f.urgency }));
    const boss = w.boss ? w.threats.find((t) => t.id === w.boss!.threatId) : null;
    if (boss?.alive && tele.length < 24) { const l = len(boss.pos) || 1; tele.push({ dir: { x: boss.pos.x / l, y: boss.pos.y / l, z: boss.pos.z / l }, urgency: 0.35 }); }
    this.bubble.update(dt, this.stage.camera, { integrity: w.integrity, telegraphs: fracturing ? [] : tele, cracks: w.cracks, fracture: fracturing ? (w.fractureFrame >= FEEL.fracture.crackFrames ? 1 : crack) : w.mode === "lost" ? 1 : 0, pattern: this.settings.data.colorblind });
    this.threats.update(w, this.time, alpha);
    this.bossView.update(w, this.time);
    this.beams.update(w, this.stage.camera, alpha, w.overflow.active > 0);
    const inStasis = w.stasis && w.mode === "play";
    this.wards.update(w, dt, this.time, { stasis: inStasis, selected: -1, hover: inStasis ? this.placement.hover : -1 });
    // Placement cursor + tutorial ghost.
    const showCursor = inStasis && this.placement.onSurface && !this.bot && this.input.device !== undefined;
    const prev = this.placement.preview(w, this.placement.dragging >= 0 ? w.wards.find((x) => x.id === this.placement.dragging)?.type ?? this.selected : this.selected);
    this.wards.showPreview(this.wards.cursor, w, showCursor && (this.placement.hover < 0 || this.placement.dragging >= 0), { type: this.selected, ...prev, pulse: 0.5 + 0.5 * Math.sin(this.time * 6) });
    const g = w.tutorial?.ghost;
    if (g && !fracturing) {
      const n = new THREE.Vector3().copy(fromLL(g.lat, g.lon));
      const save = { lat: this.placement.lat, lon: this.placement.lon, rot: this.placement.rot };
      this.placement.lat = g.lat; this.placement.lon = g.lon; this.placement.rot = g.rot;
      const gp = this.placement.preview(w, g.type);
      Object.assign(this.placement, save);
      this.wards.showPreview(this.wards.ghost, w, true, { type: g.type, ...gp, valid: true, normal: n, pulse: 0.5 + 0.5 * Math.sin(this.time * 4) });
      if (w.stasis && this.input.device !== "pad") this.hud.showPrompt(`<span class="keycap">LMB</span>`);
      else if (w.stasis) this.hud.showPrompt(`<span class="keycap">RT</span>`);
    } else this.wards.showPreview(this.wards.ghost, w, false, { type: "fork", normal: new THREE.Vector3(0, 0, 1), tangent: new THREE.Vector3(0, 1, 0), out: new THREE.Vector3(0, 1, 0), valid: true, pulse: 0 });
    this.motes.update(w, this.time);
    this.fx.update(dt);
    // HUD
    this.hud.update(w, dt, { stasis: inStasis, selected: this.selected, chevrons: this.chevrons(tele), overflowKey: this.input.device === "pad" ? "RB+LB" : keyLabel(this.settings.data.keys.overflow[0]), spellCd: (s) => { const def = SPELLS[s as SpellId]; if (!def.cooldown) return 0; return Math.max(0, Math.min(1, (w.spellCooldowns[s as SpellId] ?? 0) / (def.cooldown * Math.pow(0.85, w.boons.quickStudy ?? 0)))); } });
    if (this.lore) { this.loreTimer -= dt; if (this.loreTimer <= 0) { const l = this.lore; l.classList.remove("show"); this.lore = null; window.setTimeout(() => l.remove(), 700); } }
  }

  private chevrons(tele: Array<{ dir: { x: number; y: number; z: number }; urgency: number }>): Chevron[] {
    const out: Chevron[] = []; const W = window.innerWidth, H = window.innerHeight; const cam = this.stage.camera;
    const r = this.world!.bubbleRadius + 3;
    for (const t of tele) {
      if (t.urgency < 0.15) continue;
      const p = this.tmp.set(t.dir.x * r, t.dir.y * r, t.dir.z * r).project(cam);
      const behind = p.z > 1;
      let x = p.x, y = p.y;
      if (!behind && Math.abs(x) < 0.92 && Math.abs(y) < 0.88) continue;
      if (behind) { x = -x; y = -y; }
      const ang = Math.atan2(-y, x);
      const k = Math.min(0.92 / Math.abs(x || 1e-3), 0.86 / Math.abs(y || 1e-3), behind ? Infinity : 1);
      const ex = x * (isFinite(k) ? k : 1), ey = y * (isFinite(k) ? k : 1);
      out.push({ x: (ex * 0.5 + 0.5) * W, y: (-ey * 0.5 + 0.5) * H, angle: ang, urgency: t.urgency });
    }
    return out;
  }

  // ------------------------------------------------------------------ dev
  devSetAct(act: number): void {
    const w = this.world; if (!w) return;
    w.tutorial = null;
    w.act = act; w.actFrame = 0; w.bossSpawned = false;
    const a = ACTS[act - 1]; w.bubbleRadius = a.bubbleRadius;
    for (const g of ACTS.slice(0, act).flatMap((x) => x.grantsWards)) if (!w.availableWards.includes(g)) w.availableWards.push(g);
    for (const ward of w.wards) { ward.pos = { x: ward.normal.x * a.bubbleRadius, y: ward.normal.y * a.bubbleRadius, z: ward.normal.z * a.bubbleRadius }; }
    this.setContainer(act); this.bubble.setRadius(a.bubbleRadius); this.cam.setAct(act, true);
    this.tiff.standing = Math.min(1, (act - 1) / 3);
    this.hud.buildPalette(w, this.settings.data.keys);
    this.audio.setState({ act });
  }
  hudArea(): number {
    const els = this.hud.root.querySelectorAll<HTMLElement>(".top, .tr, .bottom");
    let a = 0; for (const e of Array.from(els)) { const r = e.getBoundingClientRect(); a += r.width * r.height; }
    return a / (window.innerWidth * window.innerHeight);
  }
  get fracturePhase(): number { return this.world?.mode === "fracture" ? this.world.fractureFrame / FRACTURE_FRAMES : -1; }
  get currentMode(): Mode { return this.mode; }
}

const v = (p: unknown) => { const q = p as { x: number; y: number; z: number }; return new THREE.Vector3(q.x, q.y, q.z); };
function fromLL(lat: number, lon: number): THREE.Vector3 { const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180; return new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)); }
