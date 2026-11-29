/** Game Feel Bible numbers (GDD §8). Frames are 60 Hz frames. */
export const FEEL = {
  hop: {
    hitstopFrames: 2,
    drawFrames: 3,
    afterimageFrames: 18,
    semitonePerHop: 1,
    shakeMinHops: 4,
    shakeAmount: 0.05,
    coreColor: "#ffffff",
    haloColor: "#ffd166"
  },
  redirect: { flareFrames: 4, glowDecayFrames: 12, color: "#57ff91" },
  stasis: {
    enterEaseFrames: 4,
    timeRampFrames: 8,
    exitFrames: 6,
    timeScale: 0.1,
    desaturate: 0.6,
    lowpassHz: 800
  },
  wardPlace: { drawFrames: 10, invalidColor: "#ff3d7f" },
  overflow: { windupFrames: 12, activeSeconds: 3, hitstopFrames: 6, flashFrames: 3, flashMaxOpacity: 0.3, afterglowFrames: 30, rateMultiplier: 4 },
  fracture: { crackFrames: 45, zoomFrames: 120, zoomFactor: 10, slowMo: 0.25, controlReturnFrames: 30 },
  integrityHit: { vignetteFrames: 10, rumble: 0.4, rumbleMs: 80 },
  input: { bufferFrames: 8, deadzone: 0.15 }
} as const;
