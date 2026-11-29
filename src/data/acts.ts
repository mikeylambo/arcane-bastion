export type ContainerId = "ring" | "bands" | "sphere" | "lattice" | "archive";

export interface ActDef {
  act: number;
  name: string;
  container: ContainerId;
  bubbleRadius: number;
  spawnDistance: number;
  peakBodies: number;
  /** LOCKED cap across acts: 24. */
  peakFormations: number;
  wavesSeconds: number;
  bpm: number;
  key: number;
  grantsWards: Array<"fold" | "amplifier" | "delay">;
  pitchClamp: number;
}

export const ACTS: ActDef[] = [
  { act: 1, name: "Ring", container: "ring", bubbleRadius: 2, spawnDistance: 9, peakBodies: 40, peakFormations: 6, wavesSeconds: 170, bpm: 96, key: 0, grantsWards: [], pitchClamp: 80 },
  { act: 2, name: "Bands", container: "bands", bubbleRadius: 2.5, spawnDistance: 10, peakBodies: 100, peakFormations: 10, wavesSeconds: 180, bpm: 104, key: 2, grantsWards: ["fold"], pitchClamp: 80 },
  { act: 3, name: "Sphere", container: "sphere", bubbleRadius: 3, spawnDistance: 11, peakBodies: 180, peakFormations: 14, wavesSeconds: 180, bpm: 110, key: 5, grantsWards: [], pitchClamp: 89 },
  { act: 4, name: "Lattice", container: "lattice", bubbleRadius: 3.25, spawnDistance: 12, peakBodies: 280, peakFormations: 18, wavesSeconds: 180, bpm: 118, key: 7, grantsWards: ["amplifier", "delay"], pitchClamp: 89 },
  { act: 5, name: "Archive", container: "archive", bubbleRadius: 3.5, spawnDistance: 13, peakBodies: 400, peakFormations: 24, wavesSeconds: 170, bpm: 124, key: 9, grantsWards: [], pitchClamp: 89 }
];

export const FORMATION_CAP = 24;
export const WAVE_RULES = {
  /** Seconds between formation spawns at the start and end of an act's waves. */
  spawnIntervalStart: 5.5,
  spawnIntervalEnd: 2.2,
  sizeStart: 4,
  sizeEnd: 20,
  waves: 5
} as const;
