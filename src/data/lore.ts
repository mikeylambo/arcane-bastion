/**
 * Lore Pages: Tiff's own research notes. Her words, so Michael writes them (DECISIONS #16):
 * each page ships with a title slot and empty text. An empty page renders as a sealed page.
 */
export interface LorePage { id: number; title: string; text: string; act: number }

export const LORE: LorePage[] = [
  { id: 1, act: 1, title: "", text: "" },
  { id: 2, act: 2, title: "", text: "" },
  { id: 3, act: 3, title: "", text: "" },
  { id: 4, act: 4, title: "", text: "" },
  { id: 5, act: 5, title: "", text: "" }
];
