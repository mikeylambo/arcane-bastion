import type { BoonId } from "../data/boons";
import type { FamilyId } from "../data/enemies";
import type { SpellId } from "../data/spells";
import type { WardType } from "../data/wards";

const svg = (body: string, color = "#ffd166") => `<svg viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px ${color}aa)">${body}</svg>`;
const ring = `<circle cx="24" cy="24" r="20" stroke-opacity=".35"/>`;

export const SPELL_ICON: Record<SpellId, string> = {
  chain: svg(`${ring}<path d="M10 30 L18 18 L24 26 L31 14 L38 22"/><circle cx="10" cy="30" r="2"/><circle cx="38" cy="22" r="2"/>`),
  lance: svg(`${ring}<path d="M8 40 L40 8"/><path d="M33 8 L40 8 L40 15"/><path d="M14 34 l4 4"/>`, "#ffe9a8"),
  nova: svg(`${ring}<circle cx="24" cy="24" r="5"/><path d="M24 8v6M24 34v6M8 24h6M34 24h6M13 13l4 4M31 31l4 4M35 13l-4 4M13 35l4-4"/>`, "#ffb36b"),
  slow: svg(`${ring}<circle cx="24" cy="24" r="12"/><path d="M24 16v8l6 4"/>`, "#9fd7ff"),
  gravity: svg(`${ring}<path d="M24 24m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0"/><path d="M24 12a12 12 0 0 1 12 12M36 24a12 12 0 0 1-12 12M24 36a12 12 0 0 1-12-12M12 24a12 12 0 0 1 12-12" stroke-dasharray="4 4"/>`, "#c78bff"),
  echo: svg(`${ring}<path d="M14 24a10 10 0 0 1 20 0"/><path d="M18 24a6 6 0 0 1 12 0"/><circle cx="24" cy="24" r="2"/><path d="M10 30h28" stroke-opacity=".5"/>`, "#57ff91")
};

export const WARD_ICON: Record<WardType, string> = {
  redirect: svg(`<circle cx="24" cy="28" r="6"/><path d="M24 22 V8 M18 14 L24 8 L30 14"/>`, "#57ff91"),
  fork: svg(`<circle cx="24" cy="32" r="5"/><path d="M24 27 V22 L14 10 M24 22 L34 10 M14 10h5 M14 10v5 M34 10h-5 M34 10v5"/>`, "#57ff91"),
  fold: svg(`<circle cx="24" cy="24" r="15" stroke-dasharray="3 4"/><circle cx="12" cy="30" r="4"/><circle cx="36" cy="18" r="4"/><path d="M15 28 L33 20"/>`, "#57ff91"),
  amplifier: svg(`<path d="M10 34 L24 20 L38 34 M10 24 L24 10 L38 24"/>`, "#57ff91"),
  delay: svg(`<circle cx="24" cy="24" r="14"/><path d="M24 14 V24 L31 28"/>`, "#57ff91")
};

export const BOON_ICON: Record<BoonId, string> = {
  expandedMind: svg(`${ring}<path d="M16 30c-4-2-4-10 2-12 0-6 10-8 12-2 6 0 8 8 2 12"/><path d="M24 30v8M20 38h8"/>`),
  longArc: svg(`${ring}<path d="M8 32 L16 20 L22 28 L28 16 L34 24 L40 12"/>`),
  conductiveInk: svg(`${ring}<path d="M24 8c6 10 10 14 10 20a10 10 0 0 1-20 0c0-6 4-10 10-20z"/>`),
  trifork: WARD_ICON.fork.replace('M34 10v5"/>', 'M34 10v5 M24 22 V8"/>'),
  mirrorFold: WARD_ICON.fold,
  lensOfAmplitude: WARD_ICON.amplifier,
  quickStudy: svg(`${ring}<path d="M24 12v12l8 5"/><path d="M36 10l4-2M40 14l2-4"/>`),
  deepReserve: svg(`${ring}<path d="M14 16h20v18a10 6 0 0 1-20 0z"/><path d="M14 24c6 3 14 3 20 0"/>`, "#57ff91"),
  bulwarkGlass: svg(`${ring}<path d="M24 8 L38 14 V24 C38 32 30 38 24 40 C18 38 10 32 10 24 V14 Z"/>`),
  overcharge: svg(`${ring}<path d="M26 6 L14 26 H24 L20 42 L34 20 H24 Z"/>`),
  thesis: svg(`${ring}<path d="M12 12h10a4 4 0 0 1 4 4v22a3 3 0 0 0-3-3H12zM36 12H26"/><path d="M36 12v23H26"/>`),
  lightInscription: svg(`${ring}<path d="M34 8 L16 30 L14 38 L22 34 L40 14 Z"/>`)
};

export const MOD_ICON = svg(`<path d="M24 6 L42 24 L24 42 L6 24 Z"/><path d="M24 16v10M24 31v1"/>`, "#ff3d7f");

export function familyIcon(_f: FamilyId, color: string): string {
  const shapes: Record<string, string> = {
    nibbler: `<path d="M24 10 L32 24 L24 38 L16 24 Z"/><path d="M10 24h6M32 24h6"/>`,
    gobbler: `<circle cx="24" cy="24" r="11"/><ellipse cx="24" cy="24" rx="17" ry="5"/>`,
    riftRat: `<path d="M14 34 L22 12 L28 30 Z"/><path d="M28 18 L36 14 L32 26"/>`,
    watcher: `<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="5"/>`,
    sentry: `<path d="M24 12 L34 18 L34 30 L24 36 L14 30 L14 18 Z"/><path d="M24 6v6M24 36v6M8 24h6M34 24h6"/>`,
    accrual: `<ellipse cx="24" cy="22" rx="10" ry="8"/><path d="M15 28l-4 6M20 30l-2 7M28 30l2 7M33 28l4 6"/>`,
    null: `<circle cx="24" cy="24" r="12" fill="#0a0612"/><ellipse cx="24" cy="24" rx="18" ry="6" transform="rotate(-25 24 24)"/>`,
    fracture: `<path d="M24 8 L38 18 L34 36 L14 36 L10 18 Z"/><path d="M24 8 L22 22 L30 28 M22 22 L14 26"/>`,
    shard: `<path d="M20 38 L24 8 L28 38 Z"/>`
  };
  return svg(shapes[_f] ?? shapes.nibbler, color);
}

export function bossIcon(color: string): string { return svg(`<circle cx="24" cy="24" r="16"/><path d="M24 4v8M24 36v8M4 24h8M36 24h8"/><circle cx="24" cy="24" r="6"/>`, color); }
export const PAGE_SEAL = svg(`<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="12" stroke-dasharray="2 3"/><path d="M24 14 L28 24 L24 34 L20 24 Z"/>`);
