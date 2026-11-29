import { FEEL } from "../data/feel";
import { DEFAULT_KEYS, PAD, type Action } from "./bindings";

export type Device = "kbm" | "pad";

/**
 * One semantic input layer: keyboard/mouse and gamepad map into the same actions (constitution #10).
 * The game reads `held`, `pressed` and the analog/pointer state; it never asks which device fired.
 */
export class Input {
  keys: Record<Action, string[]> = structuredClone(DEFAULT_KEYS);
  private down = new Set<string>();
  private justDown = new Set<string>();
  private padDown = new Set<number>();
  private padJust = new Set<number>();
  device: Device = "kbm";
  pointer = { x: 0, y: 0, dx: 0, dy: 0, inside: false };
  lmbClick = false; lmbDown = false; lmbDrag = false;
  rmbDown = false; rmbTap = false; private rmbStart = { x: 0, y: 0, t: 0 }; private rmbMoved = 0;
  wheel = 0;
  stickL = { x: 0, y: 0 }; stickR = { x: 0, y: 0 };
  padConnected = false;
  stasisToggle = false; private stasisLatched = false;
  /** 8-frame (133 ms) buffer for Stasis enter/exit. */
  private stasisBuffer = 0; private stasisBuffered = false;
  onPadDisconnect: (() => void) | null = null;
  onAnyInput: (() => void) | null = null;
  rebinding: Action | null = null;
  onRebind: ((a: Action, code: string) => void) | null = null;

  constructor(private readonly el: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      if (this.rebinding) { e.preventDefault(); const a = this.rebinding; this.rebinding = null; if (e.code !== "Escape") { this.keys[a] = [e.code]; this.onRebind?.(a, e.code); } return; }
      if (!this.down.has(e.code)) this.justDown.add(e.code);
      this.down.add(e.code); this.device = "kbm"; this.onAnyInput?.();
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code) && (e.target as HTMLElement)?.tagName !== "INPUT") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => { this.down.clear(); this.lmbDown = false; this.rmbDown = false; });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("pointermove", (e) => {
      this.pointer.dx += e.movementX; this.pointer.dy += e.movementY; this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.inside = true;
      if (this.rmbDown) this.rmbMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (this.lmbDown) this.lmbDrag = true;
      this.device = "kbm";
    });
    el.addEventListener("pointerleave", () => { this.pointer.inside = false; });
    el.addEventListener("pointerdown", (e) => {
      this.device = "kbm"; this.onAnyInput?.();
      if (e.button === 0) { this.lmbDown = true; this.lmbClick = true; this.lmbDrag = false; }
      if (e.button === 2) { this.rmbDown = true; this.rmbMoved = 0; this.rmbStart = { x: e.clientX, y: e.clientY, t: performance.now() }; }
    });
    window.addEventListener("pointerup", (e) => {
      if (e.button === 0) { this.lmbDown = false; }
      if (e.button === 2) { if (this.rmbDown && this.rmbMoved < 6 && performance.now() - this.rmbStart.t < 280) this.rmbTap = true; this.rmbDown = false; }
    });
    el.addEventListener("wheel", (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    window.addEventListener("gamepaddisconnected", () => { this.padConnected = false; this.onPadDisconnect?.(); });
    window.addEventListener("gamepadconnected", () => { this.padConnected = true; });
  }

  private pad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  /** Poll once per rendered frame, before reading. */
  poll(): void {
    const p = this.pad();
    this.padJust.clear();
    if (p) {
      this.padConnected = true;
      const dz = (x: number, y: number) => { const m = Math.hypot(x, y); if (m < FEEL.input.deadzone) return { x: 0, y: 0 }; const k = (m - FEEL.input.deadzone) / (1 - FEEL.input.deadzone) / m; return { x: x * k, y: y * k }; };
      this.stickL = dz(p.axes[0] ?? 0, p.axes[1] ?? 0);
      this.stickR = dz(p.axes[2] ?? 0, p.axes[3] ?? 0);
      p.buttons.forEach((b, i) => {
        const on = b.pressed || b.value > 0.5;
        if (on && !this.padDown.has(i)) { this.padJust.add(i); this.device = "pad"; this.onAnyInput?.(); }
        if (on) this.padDown.add(i); else this.padDown.delete(i);
      });
      if (Math.hypot(this.stickL.x, this.stickL.y, this.stickR.x, this.stickR.y) > 0) { this.device = "pad"; this.onAnyInput?.(); }
    } else { this.stickL = { x: 0, y: 0 }; this.stickR = { x: 0, y: 0 }; this.padDown.clear(); }
  }

  held(a: Action): boolean {
    if (this.keys[a].some((k) => this.down.has(k))) return true;
    switch (a) {
      case "stasis": return this.padDown.has(PAD.LT);
      case "overflow": return this.padDown.has(PAD.RB) && this.padDown.has(PAD.LB);
      default: return false;
    }
  }

  pressed(a: Action): boolean {
    if (this.keys[a].some((k) => this.justDown.has(k))) return true;
    const pj = this.padJust, pd = this.padDown;
    switch (a) {
      case "pause": return pj.has(PAD.START);
      case "overflow": return (pj.has(PAD.RB) && pd.has(PAD.LB)) || (pj.has(PAD.LB) && pd.has(PAD.RB));
      case "rotateLeft": return pj.has(PAD.LB) && !pd.has(PAD.RB);
      case "rotateRight": return pj.has(PAD.RB) && !pd.has(PAD.LB);
      case "recall": return pj.has(PAD.Y);
      case "ward1": return pj.has(PAD.UP);
      case "ward2": return pj.has(PAD.RIGHT);
      case "ward3": return pj.has(PAD.DOWN);
      case "ward4": return pj.has(PAD.LEFT);
      case "ward5": return pj.has(PAD.X);
      case "snap": return pj.has(PAD.L3);
      default: return false;
    }
  }

  padButton(i: number): boolean { return this.padJust.has(i); }
  padHeld(i: number): boolean { return this.padDown.has(i); }

  /** Stasis with hold/toggle accessibility and an 8-frame buffer on transitions. */
  stasis(): boolean {
    const raw = this.held("stasis");
    if (this.stasisToggle) {
      if (raw && !this.stasisLatched) { this.stasisBuffered = !this.stasisBuffered; this.stasisLatched = true; }
      if (!raw) this.stasisLatched = false;
      return this.stasisBuffered;
    }
    if (raw !== this.stasisBuffered) { this.stasisBuffer++; if (this.stasisBuffer >= 1 || this.stasisBuffer > FEEL.input.bufferFrames) { this.stasisBuffered = raw; this.stasisBuffer = 0; } }
    else this.stasisBuffer = 0;
    return this.stasisBuffered;
  }
  resetStasis(): void { this.stasisBuffered = false; this.stasisLatched = false; }

  /** Clear edge-triggered state at the end of a frame. */
  endFrame(): void { this.justDown.clear(); this.pointer.dx = 0; this.pointer.dy = 0; this.wheel = 0; this.lmbClick = false; this.rmbTap = false; }
}
