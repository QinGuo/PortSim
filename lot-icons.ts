import { benefit, slopeCost } from "./sites.ts";
import type { City } from "./society.ts";

export type ResIconKind =
  | "cash"
  | "power"
  | "compute"
  | "cargo"
  | "jobs"
  | "income"
  | "spending"
  | "stores"
  | "science"
  | "care"
  | "mood"
  | "slope";

export type ResChipTone = "use" | "gain" | "warm" | "warn" | "neutral";

export interface ResourceChip {
  icon: ResIconKind;
  text: string;
  tone: ResChipTone;
}

const SVG_OPEN_24 =
  '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const SVG_OPEN_16 =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const SVG_END = "</svg>";

// Vector-only icons in harbor miniature palette (zero <text> elements so button innerText stays clean).
const BLOCK_SVG_BODY: Record<number, string> = {
  // 0 算力站: twin server rack towers with louver slits and cyan LEDs
  0:
    '<rect x="3" y="4" width="8" height="16" rx="1.6" fill="#e8f6f5" stroke="#175568" stroke-width="1.6"/>' +
    '<rect x="13" y="6" width="8" height="14" rx="1.6" fill="#d9f0ee" stroke="#175568" stroke-width="1.6"/>' +
    '<path d="M5.5 8h3M5.5 11.5h3M5.5 15h3M15.5 10h3M15.5 13.5h3" stroke="#175568" stroke-width="1.3"/>' +
    '<circle cx="7" cy="17.6" r="1.1" fill="#139f9e"/><circle cx="17" cy="17.2" r="1.1" fill="#139f9e"/>' +
    '<path d="M11 12h2" stroke="#139f9e" stroke-width="1.6"/>',
  // 1 集市: striped market awning canopy over stall counter and warm lantern
  1:
    '<path d="M3 10.5V19h18v-8.5" fill="#fff3de" stroke="#8a4d1e" stroke-width="1.5"/>' +
    '<path d="M2.5 10.5L4.5 5h15l2 5.5c0 1.4-1.2 2.4-2.5 2.4-1.1 0-2-.6-2.4-1.6-.4 1-1.3 1.6-2.3 1.6s-1.9-.6-2.3-1.6c-.4 1-1.3 1.6-2.3 1.6s-1.9-.6-2.3-1.6c-.4 1-1.3 1.6-2.4 1.6-1.3 0-2.5-1-2.5-2.4z" fill="#c95732" stroke="#7d3017" stroke-width="1.2"/>' +
    '<path d="M8.5 5l-1 5.8M15.5 5l1 5.8" stroke="#fff3de" stroke-width="1.6"/>' +
    '<rect x="6.5" y="14.5" width="11" height="4.5" rx="0.8" fill="#f5b552" stroke="#8a4d1e" stroke-width="1.2"/>' +
    '<circle cx="12" cy="13.2" r="1.3" fill="#ffcf66" stroke="#8a4d1e" stroke-width="1"/>',
  // 2 无人港: gantry crane frame, hoist cable, container, cyan AGV node
  2:
    '<path d="M4 19h16" stroke="#21374d" stroke-width="1.6"/>' +
    '<path d="M6.5 19V7h11v12" stroke="#c95732" stroke-width="1.8"/>' +
    '<path d="M3 7h18" stroke="#c95732" stroke-width="2"/>' +
    '<path d="M12 7v4.2" stroke="#21374d" stroke-width="1.3"/>' +
    '<rect x="9" y="11.2" width="6" height="4" rx="0.6" fill="#175568" stroke="#103642" stroke-width="1"/>' +
    '<path d="M10.5 12.6v1.2M13.5 12.6v1.2" stroke="#74ceca" stroke-width="1"/>' +
    '<rect x="13" y="16.4" width="6.5" height="2.6" rx="1" fill="#74ceca" stroke="#175568" stroke-width="1"/>' +
    '<circle cx="16.2" cy="17.7" r="0.65" fill="#175568"/>',
  // 3 独立电网: hyperbolic cooling tower silhouette + amber lightning bolt
  3:
    '<path d="M6 19c1.3-4 1.6-8 1.2-13h9.6c-.4 5-.1 9 1.2 13H6z" fill="#e7eff2" stroke="#2d4f60" stroke-width="1.6"/>' +
    '<ellipse cx="12" cy="6" rx="4.8" ry="1.6" fill="#fff6e0" stroke="#2d4f60" stroke-width="1.3"/>' +
    '<path d="M12.8 9.2L9.6 13.6h2.7l-1.1 4.2 3.3-4.6h-2.7l1-4z" fill="#f5b552" stroke="#a1550b" stroke-width="1"/>',
  // 4 大学: classical pediment roof, three columns & academic crest
  4:
    '<path d="M3 10l9-5.5 9 5.5H3z" fill="#f5e3c3" stroke="#2b4c5e" stroke-width="1.5"/>' +
    '<circle cx="12" cy="8.1" r="1.1" fill="#c95732"/>' +
    '<path d="M6 10.5v7.5M12 10.5v7.5M18 10.5v7.5" stroke="#2b4c5e" stroke-width="2"/>' +
    '<path d="M3.5 18.8h17" stroke="#2b4c5e" stroke-width="2"/>' +
    '<rect x="4" y="10.2" width="16" height="1.5" rx="0.5" fill="#23635a"/>',
  // 5 医院: ivory/pine clinic facade with coral medical cross
  5:
    '<rect x="4" y="5" width="16" height="14.5" rx="2" fill="#f9f5eb" stroke="#23635a" stroke-width="1.6"/>' +
    '<rect x="4" y="16" width="16" height="3.5" rx="0.8" fill="#d9ece7"/>' +
    '<path d="M10.4 8h3.2v2.4H16v3.2h-2.4V16h-3.2v-2.4H8v-3.2h2.4V8z" fill="#c95732"/>',
  // 6 工坊: sawtooth workshop roof + gear/wrench silhouette
  6:
    '<path d="M3 19V9l5 3V9l5 3V9l8 4v6H3z" fill="#f6ead7" stroke="#5c422c" stroke-width="1.5"/>' +
    '<circle cx="10.5" cy="15.2" r="2.3" fill="#d98218" stroke="#5c422c" stroke-width="1.2"/>' +
    '<circle cx="10.5" cy="15.2" r="0.8" fill="#f6ead7"/>' +
    '<rect x="15" y="13.8" width="3.5" height="5.2" fill="#21374d" rx="0.6"/>',
  // 7 公园: twin layered pine/canopy trees + bench
  7:
    '<circle cx="8.5" cy="10.5" r="4.2" fill="#77b892" stroke="#23635a" stroke-width="1.4"/>' +
    '<path d="M16 5.5l4 7.5h-8l4-7.5z" fill="#4f9b7e" stroke="#23635a" stroke-width="1.4"/>' +
    '<path d="M8.5 14.7V19M16 13v6" stroke="#6c4b30" stroke-width="1.8"/>' +
    '<path d="M3.5 19h17" stroke="#23635a" stroke-width="1.5"/>' +
    '<path d="M10.5 17h3.5" stroke="#c97a3a" stroke-width="1.8"/>',
  // 8 住宅: stepped garden-terrace apartment with warm lit windows
  8:
    '<path d="M4 19.2V8.5h7V4.8h9v14.4H4z" fill="#f3ebdd" stroke="#2d4c5c" stroke-width="1.5"/>' +
    '<path d="M4 8.5h7M11 4.8h9" stroke="#23635a" stroke-width="1.8"/>' +
    '<rect x="13" y="7.8" width="2.1" height="2.2" rx="0.3" fill="#f5b552"/>' +
    '<rect x="16.4" y="7.8" width="2.1" height="2.2" rx="0.3" fill="#f5b552"/>' +
    '<rect x="6" y="11.2" width="2.2" height="2.2" rx="0.3" fill="#f5b552"/>' +
    '<rect x="13" y="11.8" width="2.1" height="2.2" rx="0.3" fill="#f5b552"/>' +
    '<rect x="16.4" y="11.8" width="2.1" height="2.2" rx="0.3" fill="#74ceca"/>' +
    '<rect x="6" y="15.2" width="3" height="4" fill="#23635a" rx="0.4"/>',
  // 9 合作社: interlocked twin gable roofs & shared coin ring
  9:
    '<path d="M3 18.8v-7l4.5-3.8L12 11.8v7H3z" fill="#fff0d8" stroke="#6c4d24" stroke-width="1.4"/>' +
    '<path d="M12 18.8v-7l4.5-3.8L21 11.8v7h-9z" fill="#e5f4ef" stroke="#23635a" stroke-width="1.4"/>' +
    '<circle cx="12" cy="14" r="3.4" fill="#f5b552" stroke="#7d4a11" stroke-width="1.3"/>' +
    '<circle cx="12" cy="14" r="1.2" fill="#fff6e0"/>',
  // 10 研究院: observatory dome + orbital atom ring
  10:
    '<path d="M5.5 19v-5.5a6.5 6.5 0 0 1 13 0V19h-13z" fill="#e6f2f6" stroke="#175568" stroke-width="1.5"/>' +
    '<path d="M12 7v4.5M14.5 9.2l2.6-2.4" stroke="#175568" stroke-width="1.5"/>' +
    '<ellipse cx="12" cy="13.5" rx="8.6" ry="2.8" transform="rotate(-24 12 13.5)" stroke="#139f9e" stroke-width="1.3"/>' +
    '<circle cx="19.3" cy="10.2" r="1.4" fill="#f5b552"/>',
  // 11 工厂: twin smokestack industrial hall + automated bay
  11:
    '<rect x="5" y="4" width="3" height="6.5" rx="0.5" fill="#415a6b" stroke="#21374d" stroke-width="1.1"/>' +
    '<rect x="9.5" y="5.5" width="2.6" height="5" rx="0.5" fill="#415a6b" stroke="#21374d" stroke-width="1.1"/>' +
    '<path d="M3 19v-8.5h11l7 3.5V19H3z" fill="#e4e9ed" stroke="#21374d" stroke-width="1.6"/>' +
    '<rect x="6" y="14" width="5" height="5" rx="0.6" fill="#21374d"/>' +
    '<path d="M14.5 14.8h3.5M14.5 17h3.5" stroke="#c95732" stroke-width="1.5"/>',
  // 12 创意楼: stepped glass studio tower + four-point spark
  12:
    '<path d="M4.5 19.2V10h5.5V5.5h8.5v13.7h-14z" fill="#dff4f2" stroke="#175568" stroke-width="1.5"/>' +
    '<path d="M10 10h8.5M13.8 5.5v13.7M6.5 13h2M6.5 16h2" stroke="#175568" stroke-width="1.1" opacity="0.65"/>' +
    '<path d="M6.8 3.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" fill="#e5921d"/>',
  // 13 供销社: harbor depot gable + crate & awning
  13:
    '<path d="M3.5 19v-8.5L12 5l8.5 5.5V19h-17z" fill="#f7efe0" stroke="#2c5360" stroke-width="1.5"/>' +
    '<path d="M3.5 10.5h17" stroke="#c95732" stroke-width="2.2"/>' +
    '<rect x="8" y="13" width="8" height="6" rx="0.6" fill="#e9b263" stroke="#784b17" stroke-width="1.2"/>' +
    '<path d="M8 15.8h8M12 13v6" stroke="#784b17" stroke-width="1.1"/>',
};

const RES_SVG_BODY: Record<ResIconKind, string> = {
  cash:
    '<circle cx="8" cy="8" r="6" fill="#ffda83" stroke="#a66208" stroke-width="1.4"/>' +
    '<circle cx="8" cy="8" r="3.4" stroke="#b97212" stroke-width="1.1"/>' +
    '<circle cx="8" cy="8" r="1.1" fill="#8f4e04"/>',
  power:
    '<path d="M9.3 1.5L3.6 9h3.9l-1 5.5 5.9-7.6H8.4l.9-5.4z" fill="#f5a641" stroke="#b24e18" stroke-width="1.1"/>',
  compute:
    '<rect x="4" y="4" width="8" height="8" rx="1.4" fill="#c7f2ee" stroke="#0d777c" stroke-width="1.3"/>' +
    '<rect x="6.3" y="6.3" width="3.4" height="3.4" rx="0.5" fill="#0e858a"/>' +
    '<path d="M6.2 1.8v2M9.8 1.8v2M6.2 12.2v2M9.8 12.2v2M1.8 6.2h2M1.8 9.8h2M12.2 6.2h2M12.2 9.8h2" stroke="#0d777c" stroke-width="1.2"/>',
  cargo:
    '<rect x="2" y="4" width="12" height="8.5" rx="1.2" fill="#d5e5ea" stroke="#175568" stroke-width="1.3"/>' +
    '<path d="M5 4.5v7.5M8 4.5v7.5M11 4.5v7.5" stroke="#175568" stroke-width="1"/>',
  jobs:
    '<path d="M3.2 9.5a4.8 4.8 0 0 1 9.6 0H3.2z" fill="#f5b552" stroke="#7d4a11" stroke-width="1.2"/>' +
    '<path d="M2.2 9.8h11.6" stroke="#2b5d78" stroke-width="1.5"/>' +
    '<path d="M4.2 14c.6-1.9 2-2.7 3.8-2.7s3.2.8 3.8 2.7" stroke="#2b5d78" stroke-width="1.4"/>',
  income:
    '<rect x="2.2" y="4" width="11.6" height="8.5" rx="1.6" fill="#fae6be" stroke="#8a5612" stroke-width="1.3"/>' +
    '<path d="M9.6 6.8h4.2v3H9.6a1.5 1.5 0 0 1 0-3z" fill="#f5b552" stroke="#8a5612" stroke-width="1.1"/>' +
    '<circle cx="11" cy="8.3" r="0.65" fill="#7a4608"/>',
  spending:
    '<path d="M2.5 6.8h11l-1.1 6.2H3.6L2.5 6.8z" fill="#fbe3d1" stroke="#a64b20" stroke-width="1.3"/>' +
    '<path d="M5.2 6.8L7.4 3.2M10.8 6.8L8.6 3.2" stroke="#a64b20" stroke-width="1.3"/>' +
    '<path d="M5.8 9.2v2M8 9.2v2M10.2 9.2v2" stroke="#c95732" stroke-width="1.1"/>',
  stores:
    '<path d="M2.2 6.8L3.6 3h8.8l1.4 3.8H2.2z" fill="#c95732" stroke="#7d3017" stroke-width="1.1"/>' +
    '<path d="M3 6.8v6.2h10V6.8" fill="#fff2da" stroke="#7d3017" stroke-width="1.2"/>' +
    '<rect x="6" y="8.8" width="4" height="4.2" rx="0.5" fill="#f5b552" stroke="#7d3017" stroke-width="1"/>',
  science:
    '<path d="M6.2 2.2h3.6M6.8 2.2v3.6l-3.4 5.9a1.4 1.4 0 0 0 1.2 2.1h6.8a1.4 1.4 0 0 0 1.2-2.1L9.2 5.8V2.2" fill="#d9eef7" stroke="#235c82" stroke-width="1.3"/>' +
    '<path d="M4.8 10.6h6.4" stroke="#139f9e" stroke-width="1.4"/>' +
    '<circle cx="7" cy="12.2" r="0.7" fill="#235c82"/><circle cx="9.2" cy="11.8" r="0.55" fill="#139f9e"/>',
  care:
    '<path d="M8 1.8l5 2v4c0 3.2-2.1 5.4-5 6.4-2.9-1-5-3.2-5-6.4v-4l5-2z" fill="#dff3ec" stroke="#1f7a68" stroke-width="1.3"/>' +
    '<path d="M8 5.2v5.4M5.3 7.9h5.4" stroke="#c95732" stroke-width="1.6"/>',
  mood:
    '<path d="M8 13.4s-5-3-5.6-6.2A3.1 3.1 0 0 1 8 4.9a3.1 3.1 0 0 1 5.6 2.3C13 10.4 8 13.4 8 13.4z" fill="#e86f67" stroke="#9e322d" stroke-width="1.2"/>',
  slope:
    '<path d="M2 13L7.5 4h2.5L14 13H2z" fill="#e8d6c2" stroke="#784f30" stroke-width="1.2"/>' +
    '<path d="M4.2 10.2h7.6M2.8 12.6h10.4" stroke="#784f30" stroke-width="1.2"/>' +
    '<path d="M8 6.2v2.4M8 9.8v.1" stroke="#b53b22" stroke-width="1.4"/>',
};

const BLOCK_NAME_TO_ID: Record<string, number> = {
  算力站: 0,
  集市: 1,
  早餐街: 1,
  无人港: 2,
  码头: 2,
  独立电网: 3,
  电站: 3,
  大学: 4,
  医院: 5,
  工坊: 6,
  公园: 7,
  住宅: 8,
  合作社: 9,
  研究院: 10,
  工厂: 11,
  创意楼: 12,
  供销社: 13,
};

export function renderBlockIcon(blockId: number, cls = "b-ico"): string {
  const safeId = Object.prototype.hasOwnProperty.call(BLOCK_SVG_BODY, blockId)
    ? blockId
    : 0;
  return `<span class="${cls} b-ico-${safeId}" aria-hidden="true">${SVG_OPEN_24}${BLOCK_SVG_BODY[safeId]}${SVG_END}</span>`;
}

export type UiIconKind =
  | "seal"
  | "scales"
  | "chronicle"
  | "dispatch"
  | "ballot"
  | "compass"
  | "lantern"
  | "decree";

const UI_SVG_BODY: Record<UiIconKind, string> = {
  seal:
    '<circle cx="8" cy="8" r="5.6" fill="#fbe8d6" stroke="#a63c24" stroke-width="1.3"/>' +
    '<circle cx="8" cy="8" r="3.4" stroke="#c95732" stroke-width="1" stroke-dasharray="1.6 1.2"/>' +
    '<path d="M6.2 8.1l1.2 1.3 2.5-2.7" stroke="#a63c24" stroke-width="1.3"/>',
  scales:
    '<path d="M8 2.4v10.6M4.8 13h6.4M3.2 5.2h9.6" stroke="#175568" stroke-width="1.3"/>' +
    '<path d="M3.2 5.2l-1.5 3.6h3l-1.5-3.6zM12.8 5.2l-1.5 3.6h3l-1.5-3.6z" fill="#f5d59c" stroke="#175568" stroke-width="1.1"/>',
  chronicle:
    '<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.4" fill="#fff6e4" stroke="#175568" stroke-width="1.25"/>' +
    '<path d="M4.3 5.2h7.4M4.3 7.8h4.2M4.3 10.2h4.2" stroke="#175568" stroke-width="1.15"/>' +
    '<rect x="9.6" y="7.2" width="2.3" height="3.6" rx="0.4" fill="#c95732"/>',
  dispatch:
    '<path d="M2.4 4.2h11.2v8.4H2.4z" fill="#fff4ea" stroke="#a63c24" stroke-width="1.25"/>' +
    '<path d="M2.4 4.4l5.6 4.2 5.6-4.2" stroke="#c95732" stroke-width="1.25"/>',
  ballot:
    '<rect x="2.8" y="6.8" width="10.4" height="6.8" rx="1.2" fill="#e6f1f3" stroke="#175568" stroke-width="1.3"/>' +
    '<path d="M5.2 6.8l2.2-4.2 3.8 1.9-1.2 2.3" fill="#fff6e4" stroke="#c95732" stroke-width="1.2"/>' +
    '<path d="M5 9.2h6" stroke="#175568" stroke-width="1.3"/>',
  compass:
    '<circle cx="8" cy="8" r="5.8" fill="#eef6f5" stroke="#175568" stroke-width="1.25"/>' +
    '<path d="M10.4 5.6L8.9 9.1 5.6 10.4 7.1 6.9z" fill="#c95732" stroke="#175568" stroke-width="0.9"/>',
  lantern:
    '<path d="M8 1.8v1.6M5.2 4.6h5.6v6.2H5.2zM6.2 12.6h3.6" fill="#ffda83" stroke="#9e4d17" stroke-width="1.25"/>' +
    '<path d="M8 4.6v6.2" stroke="#c95732" stroke-width="1"/>',
  decree:
    '<path d="M4.2 2.4h7.6v11.2H4.2z" fill="#fff8e8" stroke="#175568" stroke-width="1.25"/>' +
    '<path d="M6 5.2h4M6 7.8h4M6 10.4h2.6" stroke="#175568" stroke-width="1.15"/>' +
    '<circle cx="11" cy="11.2" r="1.9" fill="#c95732"/>',
};

export function renderUiIcon(kind: UiIconKind, cls = "ui-ico"): string {
  const body = UI_SVG_BODY[kind] ?? UI_SVG_BODY.seal;
  return `<i class="${cls} ui-ico-${kind}" aria-hidden="true">${SVG_OPEN_16}${body}${SVG_END}</i>`;
}

export function renderResIcon(kind: ResIconKind, cls = "r-ico"): string {
  const body = RES_SVG_BODY[kind] ?? RES_SVG_BODY.cash;
  return `<span class="${cls} r-ico-${kind}" aria-hidden="true">${SVG_OPEN_16}${body}${SVG_END}</span>`;
}

export function renderResourceChip(chip: ResourceChip): string {
  return `<span class="res-chip tone-${chip.tone}">${renderResIcon(chip.icon)}${chip.text}</span>`;
}

export function renderNeighborTag(label: string): string {
  const bid = BLOCK_NAME_TO_ID[label];
  if (bid === undefined) {
    return `<span class="lot-nb-chip is-empty">${label}</span>`;
  }
  return `<span class="lot-nb-chip">${renderBlockIcon(bid, "b-ico b-ico-xs")}${label}</span>`;
}

export function getStandardBlockResourceChips(
  c: City,
  loc: number,
  k: number,
): ResourceChip[] {
  const heat = c.day === 4 || c.day === 13;
  const extra = benefit(loc, k, heat);
  const slope = slopeCost(loc, k, c.grid[loc]);
  const chips: ResourceChip[] = [];

  if (slope > 0) {
    chips.push({ icon: "slope", text: `含护坡 +${slope}`, tone: "warn" });
  }

  switch (k) {
    case 0: {
      const netPower = Math.max(0, 6 - (c.tech.includes(2) ? 2 : 0) - extra.power);
      chips.push({ icon: "power", text: `耗 ${netPower} 电`, tone: "use" });
      chips.push({ icon: "compute", text: "供 12 算力", tone: "gain" });
      chips.push({ icon: "cargo", text: "邻港+3箱 / 邻宅+4薪", tone: "neutral" });
      break;
    }
    case 1:
      chips.push({ icon: "power", text: "耗 2 电", tone: "use" });
      chips.push({ icon: "stores", text: "邻宅 +8 消费", tone: "warm" });
      break;
    case 2:
      chips.push({ icon: "compute", text: "耗 8 算力", tone: "use" });
      chips.push({
        icon: "cargo",
        text: `+${c.laws[4] ? 4 : 5} 箱/周`,
        tone: "gain",
      });
      chips.push({ icon: "jobs", text: "撤本区夜班", tone: "warn" });
      break;
    case 3:
      chips.push({
        icon: "power",
        text: `供 ${14 + (c.tech.includes(8) ? 8 : 0)} 电`,
        tone: "gain",
      });
      chips.push({ icon: "care", text: "抗台风 · 双网", tone: "neutral" });
      break;
    case 4:
      chips.push({ icon: "power", text: "耗 2 电", tone: "use" });
      chips.push({ icon: "science", text: "邻站创企 +12产", tone: "gain" });
      break;
    case 5:
      chips.push({ icon: "power", text: "耗 3 电", tone: "use" });
      chips.push({ icon: "care", text: "医疗 +9 · 邻站离线", tone: "gain" });
      break;
    case 6:
      chips.push({ icon: "power", text: "耗 1 电", tone: "use" });
      chips.push({ icon: "jobs", text: "岗位 +5 · 产值 +8", tone: "gain" });
      chips.push({ icon: "cargo", text: "可改建 3 类", tone: "neutral" });
      break;
    case 7:
      chips.push({ icon: "power", text: "0 耗电", tone: "gain" });
      chips.push({ icon: "mood", text: "民意 +3 · 护邻防洪", tone: "warm" });
      break;
    case 8:
      chips.push({ icon: "power", text: "0 耗电", tone: "gain" });
      chips.push({ icon: "stores", text: "增住户 · 邻市 +5消", tone: "warm" });
      break;
    case 9:
      chips.push({ icon: "power", text: "0 耗电", tone: "gain" });
      chips.push({ icon: "income", text: "分润 +7% · 邻宅 +6消", tone: "warm" });
      break;
    case 10: {
      const netPower = Math.max(0, 4 - extra.power);
      chips.push({ icon: "power", text: `耗 ${netPower} 电`, tone: "use" });
      chips.push({
        icon: "science",
        text: `科研 ×1.5${c.tech.includes(9) ? " (+5)" : ""}`,
        tone: "gain",
      });
      break;
    }
    case 11:
      chips.push({ icon: "power", text: "耗 4 电", tone: "use" });
      chips.push({ icon: "compute", text: "需 4 算力", tone: "use" });
      chips.push({
        icon: "cargo",
        text: `产值 +${24 + (c.tech.includes(0) ? 24 : 0)}`,
        tone: "gain",
      });
      chips.push({
        icon: "jobs",
        text: `岗位 −${3 + (c.tech.includes(0) ? 3 : 0)}`,
        tone: "warn",
      });
      break;
    case 12:
      chips.push({ icon: "power", text: "耗 2 电", tone: "use" });
      chips.push({ icon: "science", text: "创企 +1（产+12 · 薪+4）", tone: "gain" });
      break;
    case 13:
      chips.push({ icon: "power", text: "耗 1 电", tone: "use" });
      chips.push({ icon: "spending", text: "分润 +7% · 消费 +8", tone: "warm" });
      break;
  }
  return chips;
}
