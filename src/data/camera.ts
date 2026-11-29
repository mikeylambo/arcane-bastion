/** Orbit camera (GDD §7 + Camera module). */
export const CAMERA = {
  stickDegPerSec: 180,
  mouseDegPerPx: 0.25,
  accelFrames: 6,
  decelFrames: 8,
  pitchClampEarly: 80,
  pitchClampLate: 89,
  /** Distance by act (index 0 = act 1). Acts 2 and 4 interpolate. */
  distanceByAct: [9, 11.5, 14, 18, 22],
  distanceEaseFrames: 90,
  fov: 50,
  assist: { idleSeconds: 2, threatRange: 4, strength: 0.4, easeFrames: 30 },
  bossIntroSeconds: 2
} as const;
