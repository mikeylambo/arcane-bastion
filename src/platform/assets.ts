/** Asset URL resolution (web: relative to the page; Electron: same, served from the app bundle). */
export const assetUrl = (path: string): string => (path.startsWith("http") ? path : `./${path.replace(/^\.?\//, "")}`);

export interface AssetManifest { [key: string]: string }

let manifest: AssetManifest = {};
export async function loadManifest(): Promise<AssetManifest> {
  try {
    const res = await fetch(assetUrl("assets/manifest.json"));
    if (res.ok) manifest = await res.json();
  } catch { console.warn("[assets] manifest missing; every asset uses its procedural fallback."); }
  return manifest;
}
export const asset = (key: string): string | undefined => (manifest[key] ? manifest[key] : undefined);
