export type SpellId = "chain" | "lance" | "nova" | "slow" | "gravity" | "echo";

export interface SpellDef {
  id: SpellId;
  name: string;
  load: number;
  /** Cooldown in frames; 0 = continuous field / passive. */
  cooldown: number;
  damage: number;
  desc: string;
  color: string;
}

export const SPELLS: Record<SpellId, SpellDef> = {
  chain: { id: "chain", name: "Chain Lightning", load: 2, cooldown: 45, damage: 12, color: "#ffd166",
    desc: "Strikes the nearest threat, then hops 4 times. Routed through wards, it follows each ward's rule." },
  lance: { id: "lance", name: "Arc Lance", load: 3, cooldown: 90, damage: 30, color: "#ffe9a8",
    desc: "A piercing beam. Redirected lances keep their pierce." },
  nova: { id: "nova", name: "Nova Bloom", load: 3, cooldown: 120, damage: 22, color: "#ffb36b",
    desc: "A radial burst at the impact point. Through a ward, it blooms at the ward." },
  slow: { id: "slow", name: "Time Slow", load: 2, cooldown: 0, damage: 0, color: "#9fd7ff",
    desc: "A field that slows threats by 25%. Wards project it along their direction." },
  gravity: { id: "gravity", name: "Gravity Well", load: 3, cooldown: 300, damage: 4, color: "#c78bff",
    desc: "Pulls threats to a point for 2 s. Through a ward, the well opens 5 u past its output." },
  echo: { id: "echo", name: "Echo", load: 4, cooldown: 0, damage: 0, color: "#57ff91",
    desc: "Every ward a spell passes through repeats it 30 frames later. Wards become turrets." }
};

export const CHAIN = { hops: 4, hopRange: 6, hopFalloff: 0.9, castRange: 7.5 } as const;
export const LANCE = { range: 13, width: 0.45, castRange: 9 } as const;
export const NOVA = { radius: 4, castRange: 8 } as const;
export const SLOW = { factor: 0.25, radius: 3, coneLength: 6, coneHalfAngleDeg: 30 } as const;
export const GRAVITY = { seconds: 2, pull: 3.2, wardOffset: 5, castRange: 9, radius: 3.5 } as const;
export const ECHO = { delayFrames: 30, damageScale: 0.6 } as const;
/** Route geometry: how beams find wards and targets. */
export const ROUTE = {
  captureAngleDeg: 32,
  outputConeDeg: 30,
  outputRange: 9.5,
  maxSegmentsPerCast: 48,
  fizzleLength: 2.5,
  /** Threats this close to the bubble skin are struck directly (Tiff's self-defence). */
  selfDefenseDistance: 1.2
} as const;

/** Spell power by act: Tiff attunes to each larger container. Enemies scale slightly faster (data/enemies hpByAct). */
export const ATTUNEMENT = [1, 1.6, 2.5, 3.7, 5.2] as const;
