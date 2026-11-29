/**
 * Number formatter ported as-is from Arcane Overflow `format()` (src/core/00_bootstrap_store_research.js):
 * plain below 1000, then K/M/B/… suffix tiers, then exponential.
 */
const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc", "Ud", "Dd", "Td"];

export function format(input: number): string {
  const n = Number(input);
  if (!Number.isFinite(n)) return "0";
  if (n < 0) return "-" + format(-n);
  if (n < 1000) return n < 10 ? n.toFixed(1).replace(".0", "") : Math.floor(n).toString();
  const tier = Math.floor(Math.log10(Math.max(1, n)) / 3);
  if (tier < SUFFIXES.length) {
    const scaled = n / Math.pow(1000, tier);
    return (scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2)) + SUFFIXES[tier];
  }
  return n.toExponential(2).replace("+", "");
}

export function timeFmt(seconds: number): string {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}
