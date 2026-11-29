export type Action = "stasis" | "overflow" | "rotateLeft" | "rotateRight" | "ward1" | "ward2" | "ward3" | "ward4" | "ward5" | "pause" | "snap" | "orbitLeft" | "orbitRight" | "orbitUp" | "orbitDown" | "recall";

export const ACTION_LABELS: Record<Action, string> = {
  stasis: "Stasis", overflow: "Overflow", rotateLeft: "Rotate ward ⟲", rotateRight: "Rotate ward ⟳",
  ward1: "Ward 1", ward2: "Ward 2", ward3: "Ward 3", ward4: "Ward 4", ward5: "Ward 5",
  pause: "Pause", snap: "Toggle snapping", orbitLeft: "Orbit left", orbitRight: "Orbit right", orbitUp: "Orbit up", orbitDown: "Orbit down", recall: "Recall hovered ward"
};

export const DEFAULT_KEYS: Record<Action, string[]> = {
  stasis: ["Space"], overflow: ["KeyF"], rotateLeft: ["KeyQ"], rotateRight: ["KeyE"],
  ward1: ["Digit1"], ward2: ["Digit2"], ward3: ["Digit3"], ward4: ["Digit4"], ward5: ["Digit5"],
  pause: ["Escape"], snap: ["ControlLeft", "ControlRight"], orbitLeft: ["KeyA", "ArrowLeft"], orbitRight: ["KeyD", "ArrowRight"],
  orbitUp: ["KeyW", "ArrowUp"], orbitDown: ["KeyS", "ArrowDown"], recall: ["KeyR"]
};

/** Standard-mapping gamepad buttons. */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

export const keyLabel = (code: string): string => code.replace(/^Key/, "").replace(/^Digit/, "").replace("Arrow", "").replace("Left", " L").replace("Right", " R").replace("Space", "Space").replace("Escape", "Esc");
