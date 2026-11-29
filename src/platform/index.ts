/**
 * Platform layer: web / Electron / Steam. Steamworks access lives only behind this interface; on the web
 * every call is a safe no-op. The Electron preload exposes `window.bastionNative` when present.
 */
interface Native { quit(): void; achievement(id: string): void; platform: "electron" }
const native = (globalThis as unknown as { bastionNative?: Native }).bastionNative;

export const platform = {
  kind: native ? "electron" : "web",
  canQuit: !!native,
  quit(): void { native?.quit(); },
  achievement(id: string): void { try { native?.achievement(id); } catch { /* Steam unavailable: never block play */ } },
  rumble(strength: number, ms: number): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      const a = (p as Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } })?.vibrationActuator;
      a?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 })?.catch?.(() => undefined);
    }
  }
};
