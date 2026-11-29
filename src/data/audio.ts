/** Semantic audio cues → synth recipe keys (or manifest files when delivered). */
export const AUDIO_CUES = {
  "spell.chain.hop": { bus: "sfx", quantize: true },
  "spell.chain.fizzle": { bus: "sfx", quantize: false },
  "spell.lance": { bus: "sfx", quantize: true },
  "spell.nova": { bus: "sfx", quantize: true },
  "spell.gravity": { bus: "sfx", quantize: true },
  "ward.redirect": { bus: "sfx", quantize: true },
  "ward.place": { bus: "sfx", quantize: false },
  "ward.invalid": { bus: "ui", quantize: false },
  "ward.recall": { bus: "ui", quantize: false },
  "enemy.kill": { bus: "sfx", quantize: true },
  "mote.collect": { bus: "sfx", quantize: true },
  "bubble.hit": { bus: "sfx", quantize: false },
  "stasis.enter": { bus: "sfx", quantize: false },
  "stasis.exit": { bus: "sfx", quantize: false },
  "overflow.start": { bus: "sfx", quantize: false },
  "fracture.crack": { bus: "sfx", quantize: false },
  "fracture.shatter": { bus: "sfx", quantize: false },
  "boss.spawn": { bus: "sfx", quantize: false },
  "telegraph": { bus: "sfx", quantize: false },
  "ui.move": { bus: "ui", quantize: false },
  "ui.confirm": { bus: "ui", quantize: false },
  "ui.back": { bus: "ui", quantize: false }
} as const;
export type AudioCue = keyof typeof AUDIO_CUES;

export const MIX = { stasisSfxDuckDb: -6, telegraphMusicDuckDb: -3, quantizeDivision: 4 } as const;
/** Ward chimes: 5 pitches (semitones over the act key root). */
export const WARD_CHIME_ROOT_HZ = 523.25;
