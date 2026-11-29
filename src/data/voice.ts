/**
 * Tiff voice slots (BUILD_BRIEF §7). Michael writes every line: text stays empty until he does.
 * Subtitles show nothing for an empty line, and no audio plays for a missing file.
 */
export type VoiceSlot =
  | "runStart" | "fracture1" | "fracture2" | "fracture3" | "fracture4"
  | "bossSentryPrime" | "bossCompounder" | "bossExaminer" | "bossWarden" | "bossSerpent"
  | "overflow" | "win" | "loss" | "stasis";

export interface VoiceLine { slot: VoiceSlot; text: string; file: string }

export const VOICE: Record<VoiceSlot, VoiceLine> = {
  runStart: { slot: "runStart", text: "", file: "" },
  fracture1: { slot: "fracture1", text: "", file: "" },
  fracture2: { slot: "fracture2", text: "", file: "" },
  fracture3: { slot: "fracture3", text: "", file: "" },
  fracture4: { slot: "fracture4", text: "", file: "" },
  bossSentryPrime: { slot: "bossSentryPrime", text: "", file: "" },
  bossCompounder: { slot: "bossCompounder", text: "", file: "" },
  bossExaminer: { slot: "bossExaminer", text: "", file: "" },
  bossWarden: { slot: "bossWarden", text: "", file: "" },
  bossSerpent: { slot: "bossSerpent", text: "", file: "" },
  overflow: { slot: "overflow", text: "", file: "" },
  win: { slot: "win", text: "", file: "" },
  loss: { slot: "loss", text: "", file: "" },
  stasis: { slot: "stasis", text: "", file: "" }
};
