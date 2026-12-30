// All structures use the existing instanced model batches and light-responsive windows.
import type { Model } from "./models";
const ivory = 0xf3ebdd,
  slate = 0x344e60,
  blue = 0x416e7e,
  glass = 0x416e7e,
  brick = 0xb7583d,
  copper = 0x3c9189,
  honey = 0xecab59,
  leaves = 0x6aa578;
export const accents = [brick, copper, 0xe88767, 0x448eb1];

export interface DistrictTheme {
  seawall: number;
  road: number;
  mark: number;
  laneAccent: number;
  boardwalk: number;
  coping: number;
  lotRim: number;
  lotPad: number;
  turf: number;
  fenders: boolean;
  turbines: boolean;
  craneMain: number;
  craneBoom: number;
  craneTrim: number;
  containers: readonly [number, number, number, number];
  waterTint: readonly [number, number, number];
  uiAccent: string;
}

export const DISTRICT_THEMES: readonly DistrictTheme[] = [
  {
    // 0 旧港：红砖工业母港 · 灯塔巷
    seawall: 0x8b5e4c,
    road: 0x62666c,
    mark: 0xefe0c4,
    laneAccent: 0,
    boardwalk: 0xa46b42,
    coping: 0xcbbba4,
    lotRim: 0xe4d4bd,
    lotPad: 0xcbb394,
    turf: 0x85a066,
    fenders: true,
    turbines: false,
    craneMain: 0xb84a2e,
    craneBoom: 0xd99b43,
    craneTrim: 0x344e60,
    containers: [0xb84a2e, 0xd99b43, 0x5c6b75, 0x8d6342],
    waterTint: [0.93, 0.97, 0.99],
    uiAccent: "#c85a3c",
  },
  {
    // 1 学园湾：入海清河 · 铜顶学城
    seawall: 0x8fa49e,
    road: 0x6b7f88,
    mark: 0xf3f6ef,
    laneAccent: 0x3c9189,
    boardwalk: 0xd6c39e,
    coping: 0xdfe6e0,
    lotRim: 0xf0f2ea,
    lotPad: 0xd8dfd4,
    turf: 0x95be74,
    fenders: false,
    turbines: false,
    craneMain: 0x3c9189,
    craneBoom: 0xf3ebdd,
    craneTrim: 0x344e60,
    containers: [0x3c9189, 0xf3ebdd, 0x71b7af, 0x416e7e],
    waterTint: [0.87, 1.05, 0.97],
    uiAccent: "#2d8a82",
  },
  {
    // 2 南岸：白沙暖湾 · 榕树退台
    seawall: 0xc9ab88,
    road: 0x8d8175,
    mark: 0xfff6e5,
    laneAccent: 0xe88767,
    boardwalk: 0xe4c89e,
    coping: 0xf5ead4,
    lotRim: 0xfbf2e1,
    lotPad: 0xeee0c5,
    turf: 0xa9cf7d,
    fenders: false,
    turbines: false,
    craneMain: 0xe88767,
    craneBoom: 0xf3ebdd,
    craneTrim: 0x71b7af,
    containers: [0xe88767, 0x71b7af, 0xf3ebdd, 0xecab59],
    waterTint: [0.85, 1.06, 1.09],
    uiAccent: "#d97a4a",
  },
  {
    // 3 东堤：跨海大桥 · 风车智算港
    seawall: 0x627380,
    road: 0x4c5b68,
    mark: 0xdff7f7,
    laneAccent: 0x74ceca,
    boardwalk: 0x9eb0b8,
    coping: 0xcbd6dc,
    lotRim: 0xe2eaee,
    lotPad: 0xc8d3da,
    turf: 0x78ac88,
    fenders: true,
    turbines: true,
    craneMain: 0x344e60,
    craneBoom: 0xd75638,
    craneTrim: 0x74ceca,
    containers: [0x344e60, 0x448eb1, 0x74ceca, 0xd75638],
    waterTint: [0.90, 0.98, 1.08],
    uiAccent: "#2b78a6",
  },
];

export type WaterKind =
  | "none"
  | "well"
  | "canal"
  | "quadPool"
  | "oasis"
  | "lagoon"
  | "mirror";

export function districtWaterKind(area: number, lotIdx: number): WaterKind {
  if (area === 0) return lotIdx === 6 ? "well" : "none";
  if (area === 1)
    return lotIdx === 0 || lotIdx === 4
      ? "canal"
      : lotIdx === 2
        ? "quadPool"
        : "none";
  if (area === 2)
    return lotIdx === 7
      ? "lagoon"
      : lotIdx === 2 || lotIdx === 5
        ? "oasis"
        : "none";
  if (area === 3) return lotIdx === 6 ? "mirror" : "none";
  return "none";
}

export function districtTree(
  m: Model,
  area: number,
  x: number,
  z: number,
  h = 1,
  y = 0,
) {
  const r = m.rand();
  const tiltX = (m.rand() - 0.5) * 0.08;
  const tiltZ = (m.rand() - 0.5) * 0.08;
  const p = m.part.bind(m);
  if (area === 0) {
    // 旧港：沿海苍松为主 + 少量深橄榄阔叶（零樱花粉）
    if (r < 0.68) {
      const col = [0x387861, 0x4a8974, 0x668e45][Math.floor(m.rand() * 3)];
      p(x, y + h * 0.06, z, 0.14 * h, 0.12 * h, 0.14 * h, 0x6c432b, 2);
      p(x, y + h * 0.27, z, 0.08 * h, h * 0.52, 0.08 * h, 0x7c4f33, 2, tiltX * 0.4, 0, tiltZ * 0.4);
      p(x, y + h * 0.74, z, 0.62 * h, 1.06 * h, 0.62 * h, col, 4, tiltX, 0, tiltZ);
      p(x, y + h * 1.04, z, 0.42 * h, 0.66 * h, 0.42 * h, 0x4a8974, 4, tiltX, 0.4, tiltZ);
    } else {
      p(x, y + h * 0.05, z, 0.15 * h, 0.11 * h, 0.15 * h, 0x6b432c, 2);
      p(x, y + h * 0.30, z, 0.09 * h, 0.56 * h, 0.09 * h, 0x815134, 2, tiltX * 0.5, 0, tiltZ * 0.5);
      p(x, y + h * 0.74, z, h * 0.68, h * 0.78, h * 0.68, 0x668e45, 3, 0, r * 4);
      p(x + h * 0.14, y + h * 0.90, z - h * 0.08, h * 0.46, h * 0.48, h * 0.44, 0x4a8974, 3);
    }
    return;
  }
  if (area === 1) {
    // 学园湾：银杏金黄与苍翠学府阔叶对半
    const ginkgo = r < 0.5;
    const mainCol = ginkgo ? 0xd4b85a : 0x6aa578;
    const topCol = ginkgo ? 0xb2c571 : 0x8cb05d;
    p(x, y + h * 0.05, z, 0.15 * h, 0.1 * h, 0.15 * h, 0x6b432c, 2);
    p(x, y + h * 0.30, z, 0.08 * h, 0.58 * h, 0.08 * h, 0x815134, 2, tiltX * 0.4, 0, tiltZ * 0.4);
    p(x, y + h * 0.76, z, h * 0.70, h * 0.80, h * 0.70, mainCol, 3, 0, r * 4);
    p(x + h * 0.12, y + h * 0.94, z - h * 0.08, h * 0.48, h * 0.50, h * 0.46, topCol, 3);
    p(x - h * 0.15, y + h * 0.65, z + h * 0.08, h * 0.44, h * 0.44, h * 0.44, mainCol, 3);
    return;
  }
  if (area === 2) {
    // 南岸：海风棕榈 / 伞形树 + 樱粉三角梅 + 亮榕树
    if (r < 0.42) {
      const lean = (m.rand() - 0.5) * 0.28;
      const topY = y + h * 0.92;
      p(x, y + h * 0.28, z, 0.078 * h, h * 0.56, 0.078 * h, 0x8d6342, 2, lean * 0.5, 0, -lean * 0.3);
      p(x + lean * 0.06, y + h * 0.66, z - lean * 0.04, 0.064 * h, h * 0.48, 0.064 * h, 0x9c724d, 2, lean, 0, -lean * 0.45);
      const tx = x + lean * 0.12;
      const tz = z - lean * 0.08;
      for (let f = 0; f < 6; f++) {
        const a = (f * Math.PI) / 3 + r * 2;
        p(
          tx + Math.cos(a) * 0.25 * h,
          topY - 0.04 * h,
          tz + Math.sin(a) * 0.25 * h,
          0.34 * h,
          0.11 * h,
          0.16 * h,
          f % 2 ? 0x6aa578 : 0x8cb05d,
          3,
          0,
          -a,
          -0.38,
        );
      }
      p(tx, topY + 0.04 * h, tz, 0.18 * h, 0.14 * h, 0.18 * h, 0x8cb05d, 3);
    } else if (r < 0.84) {
      p(x, y + h * 0.05, z, 0.15 * h, 0.11 * h, 0.15 * h, 0x6b432c, 2);
      p(x, y + h * 0.29, z, 0.08 * h, 0.56 * h, 0.08 * h, 0x815134, 2, tiltX * 0.5, 0, tiltZ * 0.5);
      p(x, y + h * 0.74, z, h * 0.72, h * 0.76, h * 0.72, 0xf2a8b8, 3, 0, r * 3);
      p(x + h * 0.13, y + h * 0.90, z - h * 0.09, h * 0.50, h * 0.48, h * 0.48, 0xf6c2cf, 3);
      p(x - h * 0.16, y + h * 0.62, z + h * 0.10, h * 0.45, h * 0.44, h * 0.45, 0xf2a8b8, 3);
    } else {
      p(x, y + h * 0.05, z, 0.19 * h, 0.12 * h, 0.19 * h, 0x6b432c, 2);
      p(x, y + h * 0.30, z, 0.12 * h, 0.56 * h, 0.12 * h, 0x815134, 2);
      p(x, y + h * 0.74, z, h * 0.88, h * 0.66, h * 0.84, 0x8cb05d, 3, 0, r * 4);
      p(x + h * 0.16, y + h * 0.88, z, h * 0.58, h * 0.44, h * 0.54, 0xb2c571, 3);
    }
    return;
  }
  // 东堤：现代规整冷青塔柏 + 球形修剪灌木
  if (r < 0.60) {
    const col = r < 0.30 ? 0x387861 : 0x4a8974;
    p(x, y + h * 0.06, z, 0.12 * h, 0.1 * h, 0.12 * h, 0x4d5a62, 2);
    p(x, y + h * 0.25, z, 0.068 * h, h * 0.46, 0.068 * h, 0x6a5547, 2);
    p(x, y + h * 0.72, z, 0.46 * h, 1.08 * h, 0.46 * h, col, 4);
    p(x, y + h * 1.04, z, 0.28 * h, 0.62 * h, 0.28 * h, 0x4a8974, 4);
  } else {
    p(x, y + h * 0.05, z, 0.12 * h, 0.09 * h, 0.12 * h, 0x4d5a62, 2);
    p(x, y + h * 0.28, z, 0.072 * h, h * 0.50, 0.072 * h, 0x6a5547, 2);
    p(x, y + h * 0.74, z, h * 0.62, h * 0.62, h * 0.62, 0x6aa578, 3);
  }
}
function warehouse(m: Model, x: number, z: number, floors: number) {
  const p = m.part.bind(m),
    h = 0.48 * floors + 0.25;
  p(x, h / 2, z, 1.42, h, 1.79, brick, 1);
  // Dark stone foundation plinth grounding old brick warehouse into terrace
  p(x, 0.12, z, 1.48, 0.24, 1.85, 0x5c5752, 1);
  for (let j = 0; j < floors; j++) {
    const y = 0.34 + j * 0.48;
    for (let n = -1; n <= 1; n++) {
      p(x + 0.42 * n, y, z + 0.90, 0.31, 0.33, 0.05, ivory);
      p(x + 0.42 * n, y, z + 0.922, 0.23, 0.25, 0.025, 0x2a4554);
      // Warm interior parallax window (responsive to time-of-day occupancy, zero flat yellow sticker!)
      p(x + 0.42 * n, y, z + 0.936, 0.19, 0.21, 0.015, 0xffd07a, 50);
    }
    for (let i = -2; i <= 2; i++) {
      p(x + 0.71, y, z + i * 0.33, 0.05, 0.31, 0.23, ivory);
      p(x + 0.735, y, z + i * 0.33, 0.025, 0.24, 0.16, 0x2a4554);
      p(x + 0.75, y, z + i * 0.33, 0.012, 0.20, 0.13, 0xffc670, 50);
    }
    p(x, y + 0.22, z, 1.49, 0.058, 1.86, ivory);
  }
  // Ground-floor harbor loading canopy overhang
  p(x, 0.44, z + 1.02, 1.18, 0.06, 0.26, slate, 1, 0.16);
  for (const d of [-1, 1]) {
    p(
      x + d * 0.39,
      h + 0.12,
      z,
      0.88,
      0.12,
      2.01,
      0x74372f,
      0,
      0,
      0,
      -d * 0.41,
    );
    for (let j = -3; j <= 3; j++)
      p(
        x + d * 0.39,
        h + 0.19,
        z + j * 0.28,
        0.89,
        0.036,
        0.04,
        0xc46042,
        0,
        0,
        0,
        -d * 0.41,
      );
  }
  p(x, h + 0.32, z, 0.12, 0.1, 2.06, honey, 1);
  p(x - 0.44, h + 0.28, z - 0.51, 0.22, 0.72, 0.27, brick);
  p(x - 0.44, h + 0.65, z - 0.51, 0.28, 0.08, 0.32, ivory);
  // Coastal warehouse galvanized downspout & side AC condenser unit
  p(x + 0.73, h * 0.52, z + 0.84, 0.036, h * 0.92, 0.036, 0x859aa0, 2);
  p(x + 0.76, 0.68, z - 0.68, 0.10, 0.13, 0.18, 0xd9cfc0, 1);
}
function clockTower(m: Model, x: number, z: number, h: number) {
  const p = m.part.bind(m);
  p(x, h / 2, z, 0.83, h, 0.83, brick, 1);
  for (const a of [-0.39, 0.39])
    for (const b of [-0.39, 0.39]) p(x + a, h * 0.5, z + b, 0.1, h, 0.1, ivory);
  for (const y of [h - 0.92, h - 0.85, h])
    p(x, y, z, 1.04, 0.08, 1.04, ivory, 1);
  for (const side of [0, 1]) {
    const y = h - 0.435;
    for (const [r, offset, col] of [
      [0.68, 0.428, slate],
      [0.56, 0.457, 0xffda88],
    ]) {
      p(
        x + side * offset,
        y,
        z + (1 - side) * offset,
        r,
        0.04,
        r,
        col,
        col === slate ? 2 : 12,
        ((1 - side) * Math.PI) / 2,
        0,
        (side * Math.PI) / 2,
      );
    }
    p(
      x + side * 0.49,
      y + 0.09,
      z + (1 - side) * 0.49,
      0.04,
      0.21,
      0.04,
      slate,
    );
    p(
      x + 0.07 + side * 0.42,
      y - 0.03,
      z + 0.49 - side * 0.42,
      side ? 0.04 : 0.17,
      0.045,
      side ? 0.17 : 0.04,
      slate,
    );
  }
  for (let j = 0; j < 8; j++)
    p(
      x,
      h + 0.08 + j * 0.085,
      z,
      1.05 - j * 0.117,
      0.1,
      1.05 - j * 0.117,
      copper,
      1,
    );
  p(x, h + 0.92, z, 0.045, 0.65, 0.045, honey, 2);
  p(x, h + 1.24, z, 0.1, 0.1, 0.1, 0xff9a47, 12);
}
function observatory(m: Model, x: number, z: number, h: number) {
  const p = m.part.bind(m);
  p(x, h / 2, z, 1.91, h, 1.91, ivory, 2);
  for (let y = 0.38; y < h; y += 0.49) {
    p(x, y, z, 1.98, 0.3, 1.98, blue, 2);
    for (let n = 0; n < 16; n++) {
      const a = (n * Math.PI) / 8;
      p(
        x + Math.sin(a) * 0.99,
        y,
        z + Math.cos(a) * 0.99,
        0.055,
        0.34,
        0.06,
        ivory,
      );
    }
  }
  p(x, h, z, 2.2, 0.16, 2.2, ivory, 2);
  p(x, h + 0.09, z, 1.93, 0.12, 1.93, honey, 2);
  p(x, h + 0.16, z, 1.82, 1.75, 1.82, copper, 7);
  for (let j = 0; j < 14; j++) {
    const a = (j - 6.5) * 0.214;
    p(
      x,
      h + 0.16 + 0.88 * Math.cos(a),
      z + 0.91 * Math.sin(a),
      0.235,
      0.043,
      0.206,
      slate,
      0,
      -a,
    );
  }
  p(x, h + 0.85, z + 0.65, 0.24, 1.22, 0.24, ivory, 2, 0.8);
  p(x, h + 1.29, z + 1.09, 0.32, 0.14, 0.32, slate, 2, 0.8);
  p(x, h + 1.35, z + 1.15, 0.23, 0.06, 0.23, 0x85dbdb, 12, 0.8);
}
function terraces(m: Model, x: number, z: number, n: number) {
  const p = m.part.bind(m);
  for (let j = 0; j < n; j++) {
    const y = 0.32 + j * 0.49,
      w = 1.88 - j * 0.12,
      dx = x + 0.105 * Math.sin(j * 1.9),
      dz = z - 0.1 * j;
    p(dx, y, dz, w, 0.46, 1.64, blue, 1);
    p(dx, y + 0.245, dz + 0.15, w + 0.31, 0.14, 2, ivory, 1);
    for (let k = -2; k <= 2; k++) {
      p(dx + k * w * 0.17, y, dz + 0.83, 0.16, 0.24, 0.04, 0xffce7a, 50);
      p(dx + w * 0.5, y, dz + k * 0.28, 0.04, 0.24, 0.14, 0xffce7a, 50);
      p(
        dx + k * w * 0.19,
        y + 0.37,
        dz + 1,
        0.37,
        0.18,
        0.24,
        k % 2 ? leaves : 0x8cb05d,
        3,
      );
    }
    p(dx + w * 0.54, y + 0.37, dz + 0.14, 0.19, 0.21, 1.36, leaves, 1);
    if (j > 0 && j % 2 === 1) {
      // Sun-warmed coastal balcony laundry line & compact AC condenser
      p(dx - w * 0.24, y + 0.41, dz + 0.94, 0.44, 0.015, 0.015, 0x859aa0);
      p(dx - w * 0.36, y + 0.36, dz + 0.94, 0.09, 0.09, 0.02, ivory);
      p(dx - w * 0.22, y + 0.36, dz + 0.94, 0.09, 0.085, 0.02, 0xe88767);
      p(dx + w * 0.46, y + 0.31, dz + 0.88, 0.14, 0.12, 0.09, 0xd9cfc0, 1);
    }
  }
  const roof = n * 0.49 + 0.13;
  p(x, roof, z - 0.1 * n, 1.12, 0.11, 1.43, leaves, 1);
  for (const side of [-1, 1]) m.tree(x + side * 0.39, z - 0.1 * n, 0.72, roof);
}
function energy(m: Model, x: number, z: number, h: number) {
  const p = m.part.bind(m);
  for (const sign of [-1, 1]) {
    const xx = x + sign * 0.49,
      top = h + sign * 0.36;
    p(xx, top / 2, z, 0.83, top, 1.51, blue, 1);
    for (let y = 0.3; y < top; y += 0.43) {
      p(xx, y, z, 0.88, 0.055, 1.59, 0x75b1bc);
      p(xx, y + 0.065, z + 0.765, 0.56, 0.047, 0.02, 0x9cf3ee, 10);
    }
    for (const dz of [-0.73, 0.73])
      p(xx + sign * 0.395, top / 2, z + dz, 0.12, top + 0.08, 0.127, ivory, 1);
    p(xx, top + 0.07, z, 0.92, 0.18, 1.62, ivory, 1);
    p(xx, top + 0.17, z, 0.74, 0.04, 1.42, slate);
    p(xx, top + 0.48, z, 0.047, 0.66, 0.047, slate, 2);
    p(xx, top + 0.83, z, 0.085, 0.085, 0.085, 0xff9861, 12);
  }
  p(x, h * 0.63, z + 0.4, 2.28, 0.29, 0.83, ivory, 1);
  p(x, h * 0.63, z + 0.84, 2.18, 0.14, 0.05, honey);
}
export function waterfrontHomes(m: Model, area: number, growth: number) {
  const p = m.part.bind(m);
  if (area === 0) {
    warehouse(m, -0.77, -0.53, 3 + growth);
    warehouse(m, 0.78, -0.53, 2 + growth);
    clockTower(m, -0.68, 0.98, 3.18);
  } else if (area === 1) {
    observatory(m, -0.47, -0.46, 1.96 + 0.49 * growth);
    m.tower(0.98, -0.3, 0.88, 1.79, 3 + growth, copper);
  } else if (area === 2) {
    terraces(m, -0.3, 0, 5 + growth);
  } else {
    energy(m, -0.27, -0.34, 3.3 + 0.43 * growth);
  }
  if (area !== 0)
    for (const x of [-1.33, -0.98, -0.63, -0.28, 0.07, 0.42, 0.77, 1.12]) {
      p(x, 0.21, 1.33, 0.065, 0.34, 0.065, ivory, 2);
      p(x, 0.403, 1.33, 0.37, 0.06, 0.33, accents[area]);
    }
  if (area === 0) m.tower(0.66, 1.02, 1.31, 0.83, 2, honey);
  for (let i = 0; i < 4; i++) m.tree(1.36, 0.58 + i * 0.27, 0.58 + 0.08 * i);
}
export function skylineBlock(m: Model, area: number, i: number, x: number) {
  if (area === 0) {
    if (i === 7) clockTower(m, x, -10.9, 4.9);
    else warehouse(m, x, -11.2, 3 + (i % 4));
    if (i % 3) warehouse(m, x, -9.17, 2 + (i % 2));
  } else if (area === 1) {
    if (i % 4 === 1) observatory(m, x, -10.8, i === 9 ? 3.43 : 2.45);
    else m.tower(x, -11.5, 1.58, 1.98, 3 + (i % 5), copper);
    if (i % 4 !== 1) m.tower(x, -9.36, 1.49, 1.36, 2, ivory);
  } else if (area === 2) {
    terraces(m, x, -10.89, 4 + ((i * 3) % 6));
    m.tree(x, -9.12, 1.45);
  } else {
    if (i % 3 === 0) energy(m, x, -10.96, 4.4 + (i % 4));
    else m.tower(x, -11.4, 1.62, 2.15, 5 + (i % 5), 0x4a9db3);
    if (i % 2) m.tower(x, -9.29, 1.47, 1.46, 3, slate);
  }
}

// Removable public uses for the undeveloped garden plots. Construction replaces them.
export function commons(m: Model, area: number, id: number) {
  const p = m.part.bind(m);
  if (area === 0) {
    // Dressed granite cobble apron framed by warm brick curbs (replaces harsh brown plank strips).
    for (let n = 0; n < 8; n++)
      p(
        0,
        0.095,
        -1.17 + n * 0.327,
        2.85,
        0.07,
        0.311,
        n % 2 ? 0xc6beb0 : 0xb7afa1,
      );
    for (const edge of [-1.42, 1.42]) p(edge, 0.105, 0, 0.12, 0.075, 2.74, brick, 1);
    for (const cz of [-1.32, 1.32]) p(0, 0.105, cz, 2.94, 0.075, 0.12, brick, 1);
    for (const side of [-1, 1]) {
      const x = side * 0.68;
      for (const z of [-0.77, 0.7])
        for (const dx of [-0.49, 0.49])
          p(x + dx, 0.52, z, 0.08, 0.82, 0.08, slate);
      for (let n = 0; n < 7; n++)
        p(
          x,
          0.97,
          -0.82 + n * 0.265,
          1.18,
          0.085,
          0.27,
          n % 2 ? ivory : brick,
          0,
          0,
          0,
          side * 0.13,
        );
      for (let k = 0; k < 3; k++) {
        p(x, 0.28, -0.64 + k * 0.54, 0.83, 0.27, 0.46, 0x996340, 1);
        for (let b = -2; b <= 2; b++)
          p(
            x + b * 0.14,
            0.44,
            -0.64 + k * 0.54,
            0.112,
            0.08,
            0.32,
            b % 2 ? 0x83aba7 : 0xe5cf96,
            7,
          );
      }
    }
  } else if (area === 1) {
    // Terracotta athletics court with a marked centre line, net and fence.
    p(0, 0.079, 0, 2.34, 0.04, 2.9, 0xd17f59, 1);
    p(0, 0.105, 0, 1.92, 0.02, 2.52, copper);
    for (const x of [-0.94, 0, 0.94]) p(x, 0.121, 0, 0.025, 0.014, 2.55, ivory);
    for (const z of [-1.25, -0.71, 0.71, 1.25])
      p(0, 0.121, z, 1.91, 0.014, 0.025, ivory);
    for (const a of [-1, 1]) {
      p(1.04 * a, 0.25, 0, 0.046, 0.33, 0.046, slate, 2);
      for (let x = -1; x <= 1; x += 0.25)
        p(x, 0.35, a * 1.44, 0.027, 0.57, 0.027, slate);
      for (let y = 0.25; y < 0.7; y += 0.16)
        p(0, y, a * 1.44, 2.1, 0.024, 0.023, ivory);
    }
    for (let j = 0; j < 4; j++)
      p(0, 0.2 + j * 0.062, 0, 2.08, 0.026, 0.023, j === 3 ? ivory : slate);
    for (let n = 0; n < 3; n++)
      p(-0.7 + n * 0.13, 0.165, 0.91, 0.079, 0.079, 0.079, 0xe5f361, 7);
  } else if (area === 2) {
    // Garden allotments with lime-washed retaining walls and mixed coastal banyan & flowering trees.
    for (let j = 0; j < 3; j++) {
      const h = 0.18 + (2 - j) * 0.19,
        z = -0.88 + j * 0.89;
      p(0, h / 2, z, 2.9, h, 0.91, ivory, 1);
      p(0, h, z, 2.76, 0.075, 0.81, leaves, 1);
      for (let n = 0; n < 12; n++)
        p(
          -1.24 + n * 0.22,
          h + 0.12,
          z + 0.23,
          0.19,
          0.14,
          0.18,
          [0xf7b4b0, 0xffd279, 0xfff4d7, 0x8cb05d][(n + j) % 4],
          3,
        );
      for (const [xi, x] of [-0.92, 0.76].entries()) {
        const isFlowering = (xi + j) % 2 === 0;
        p(x, h + 0.39, z, 0.095, 0.75, 0.095, 0x865345, 2);
        const colA = isFlowering ? 0xf2a8b8 : 0x6aa578;
        const colB = isFlowering ? 0xf6c2cf : 0x8cb05d;
        for (let q = 0; q < 4; q++)
          p(
            x + 0.20 * Math.sin(q * 1.57 + j),
            h + 0.80 + 0.10 * Math.sin(q * 3.1),
            z + 0.19 * Math.cos(q * 1.57 + j),
            0.52,
            0.46,
            0.50,
            q % 2 ? colB : colA,
            3,
          );
      }
    }
  } else {
    // 东堤：高对比度深蓝光伏玻璃阵列 + 银白铝边框 + 青色储能母线
    for (let n = 0; n < 3; n++) {
      const z = -0.91 + n * 0.92;
      for (const x of [-1.05, 0, 1.05]) {
        p(x, 0.28, z - 0.12, 0.07, 0.46, 0.07, slate);
        p(x, 0.18, z + 0.16, 0.06, 0.28, 0.06, slate);
      }
      // Brushed aluminum mounting frame
      p(0, 0.56, z, 2.74, 0.055, 0.84, 0xb8c5cc, 1, 0.37);
      for (let j = -3; j <= 3; j++) {
        // Dark-blue solar glass cells with crisp frame divider ribs
        p(j * 0.375, 0.60, z, 0.34, 0.032, 0.76, glass, 0, 0.37);
        p(j * 0.375, 0.622, z, 0.022, 0.02, 0.78, 0xd8e3e8, 0, 0.37);
      }
      // Horizontal cell busbars & cyan telemetry edge strip
      p(0, 0.624, z, 2.66, 0.018, 0.022, 0xd8e3e8, 0, 0.37);
      p(0, 0.43, z + 0.36, 2.62, 0.026, 0.032, 0x74ceca, 10);
    }
  }
  for (const a of [-1, 1]) districtTree(m, area, a * 1.32, -1.24, 0.56 + (id % 3) * 0.14);
}

// Per-district ground plazas, special terrain cues, and corner landmarks for all 8 buildable lots.
export function districtEmptyLot(m: Model, area: number, lotIdx: number) {
  const p = m.part.bind(m);
  // 1) Special terrain lots aligned with sites.ts
  if (area === 0 && (lotIdx === 0 || lotIdx === 4)) {
    // 旧港 1、5 号山坡：花岗岩与红砖阶梯护坡墙、泄水沟与石阶（提示 +20 护坡费）
    for (let s = 0; s < 3; s++) {
      const h = 0.26 + s * 0.24;
      const x = -0.92 + s * 0.42;
      p(x, h / 2, 0, 0.42, h, 2.56 - s * 0.12, s === 1 ? brick : 0x8b867d, 1);
      p(x, h + 0.03, 0, 0.46, 0.06, 2.62 - s * 0.12, ivory, 1);
    }
    for (const z of [-0.95, 0, 0.95]) {
      p(-0.22, 0.34, z, 0.28, 0.56, 0.18, 0x7b7064, 1);
    }
    for (let st = 0; st < 5; st++) {
      p(0.24 + st * 0.16, 0.12 + (4 - st) * 0.08, 0.42, 0.18, 0.09, 0.62, 0xcabca4, 1);
    }
    p(0.86, 0.11, -0.58, 0.68, 0.08, 0.96, 0x62666c, 1);
    p(0.86, 0.15, -0.58, 0.52, 0.04, 0.78, 0x416e7e);
    districtTree(m, 0, -0.92, -0.98, 0.76, 0.76);
    districtTree(m, 0, -0.92, 0.98, 0.64, 0.76);
    districtTree(m, 0, 1.05, 0.96, 0.66);
    return;
  }
  if (area === 1 && (lotIdx === 0 || lotIdx === 4)) {
    // 学园湾 1、5 号河岸：阶梯引水台、冷却水渠与青铜闸轮（提示 河岸省 2–3 电）
    p(0, 0.085, 0, 2.52, 0.08, 2.38, 0xdfe6e0, 1);
    p(-0.88, 0.16, 0, 0.68, 0.12, 2.28, 0x8fa49e, 1);
    p(0.88, 0.14, 0, 0.66, 0.10, 2.28, 0xd6c39e, 1);
    // Canal bed border
    p(0, 0.12, -1.04, 1.24, 0.10, 0.18, ivory, 1);
    p(0, 0.12, 1.04, 1.24, 0.10, 0.18, ivory, 1);
    // Sluice gate bridge & bronze valve wheel
    p(0, 0.24, -0.18, 1.28, 0.07, 0.42, 0xc7a372, 1);
    for (const dx of [-0.52, 0.52]) p(dx, 0.38, -0.18, 0.08, 0.30, 0.08, copper, 2);
    p(0, 0.49, -0.18, 0.34, 0.04, 0.34, honey, 2, Math.PI / 2);
    districtTree(m, 1, -0.96, -0.98, 0.72, 0.20);
    districtTree(m, 1, 0.98, -0.96, 0.66, 0.16);
    for (let r = 0; r < 5; r++)
      p(-0.56 + r * 0.08, 0.20, 0.78 + (r % 2) * 0.06, 0.04, 0.24, 0.04, 0x6aa578);
    return;
  }
  if (area === 2 && (lotIdx === 7 || lotIdx === 11)) {
    // 南岸 8、12 号沙湾：暖金沙丘台、白墙矮堤与海滩遮阳伞躺椅
    p(0, 0.08, 0, 2.74, 0.07, 2.66, 0xf5dfb5, 1);
    p(0, 0.14, -1.18, 2.52, 0.16, 0.20, ivory, 1);
    p(-1.18, 0.14, 0, 0.20, 0.16, 2.26, ivory, 1);
    if (lotIdx === 7) {
      // Shallow tidal lagoon rim on lot 7 (waterKind="lagoon")
      p(0.28, 0.105, 0.24, 1.88, 0.06, 1.44, 0xe8d0a4, 2);
      for (const [ux, uz, col] of [
        [-0.78, -0.58, 0xe88767],
        [0.88, -0.78, 0x71b7af],
      ] as const) {
        p(ux, 0.39, uz, 0.036, 0.56, 0.036, 0x965b36, 2);
        p(ux, 0.66, uz, 0.68, 0.18, 0.68, col, 4);
        p(ux + 0.28, 0.145, uz + 0.14, 0.44, 0.06, 0.18, ivory, 1, 0, 0.35);
      }
      districtTree(m, 2, -0.96, 0.88, 0.82);
      districtTree(m, 2, 0.96, 0.92, 0.72);
    } else {
      // Lot 11 keeps center (0.14, 0.07) open for Landmark_Pavilion ("沙湾海风八角亭")
      for (const [px, pz, col] of [
        [-1.02, 0.98, 0xe88767],
        [1.06, -0.92, 0x71b7af],
      ] as const) {
        p(px, 0.37, pz, 0.036, 0.52, 0.036, 0x965b36, 2);
        p(px, 0.63, pz, 0.58, 0.16, 0.58, col, 4);
      }
      districtTree(m, 2, -0.98, -0.92, 0.82);
      districtTree(m, 2, 1.04, 0.98, 0.74);
    }
    return;
  }
  if (area === 3 && (lotIdx === 7 || lotIdx === 11)) {
    // 东堤 8、12 号桥头：大桥红钢龙门接驳架、集装周转箱与青色 AGV 导引带（提示 桥头周运 +2 箱）
    const bridgeRed = 0xd75638;
    p(0, 0.078, 0, 2.74, 0.07, 2.66, 0xbac6ce, 1);
    for (const dz of [-0.52, 0.52]) {
      p(0, 0.12, dz, 2.38, 0.02, 0.08, 0x74ceca, 10);
    }
    // Red steel bridgehead transfer gantry portal
    for (const dx of [-0.92, 0.92])
      for (const dz of [-0.74, 0.74]) {
        p(dx, 0.72, dz, 0.12, 1.24, 0.12, bridgeRed, 1);
        p(dx, 0.16, dz, 0.22, 0.12, 0.22, slate, 1);
      }
    for (const dz of [-0.74, 0.74]) p(0, 1.32, dz, 2.02, 0.14, 0.14, bridgeRed, 1);
    p(0, 1.24, 0, 0.14, 0.10, 1.60, slate, 1);
    p(0, 1.12, 0, 0.24, 0.10, 0.24, 0x74ceca, 10);
    // Staging containers & pallet rack
    p(-0.46, 0.31, -0.05, 0.76, 0.38, 0.44, slate, 1);
    p(0.46, 0.31, -0.05, 0.76, 0.38, 0.44, 0x448eb1, 1);
    p(-0.46, 0.69, -0.05, 0.74, 0.34, 0.42, 0x74ceca, 1);
    if (lotIdx === 11) {
      // Compact smart dispatch control booth on NE side
      p(0.88, 0.46, -0.96, 0.66, 0.68, 0.56, slate, 1);
      p(0.88, 0.52, -0.66, 0.50, 0.26, 0.04, glass);
      p(0.88, 0.82, -0.96, 0.72, 0.08, 0.62, ivory, 1);
    }
    districtTree(m, 3, -1.16, -1.12, 0.62);
    return;
  }

  // 2) Remaining 6 empty lots per district
  if (area === 0) {
    if (lotIdx === 2 || lotIdx === 7) {
      commons(m, 0, lotIdx);
      return;
    }
    if (lotIdx === 5 || lotIdx === 9) {
      // 旧港木栈缆绳船厂空地：旧船木堆垛、铸铁系缆柱与红砖矮墙
      p(0, 0.08, 0, 2.52, 0.06, 2.46, 0xa88f74, 1);
      p(0, 0.24, -1.16, 2.38, 0.28, 0.16, brick, 1);
      for (const [cx, cz] of [
        [-0.48, -0.28],
        [0.48, -0.28],
        [0.32, 0.62],
      ] as const) {
        p(cx, 0.20, cz, 0.24, 0.24, 0.24, slate, 2);
        p(cx, 0.34, cz, 0.34, 0.06, 0.34, 0xc99f62, 2);
      }
      for (let t = 0; t < 4; t++) {
        p(-0.22, 0.18 + t * 0.09, 0.58, 1.05, 0.085, 0.16, t % 2 ? 0x996340 : 0xb8844c, 1);
      }
      p(0.84, 0.22, 0.28, 0.54, 0.28, 0.44, 0x8d6342, 1);
      p(0.84, 0.42, 0.28, 0.36, 0.18, 0.32, 0xc99f62, 1);
      districtTree(m, 0, 1.05, -0.92, 0.72);
      if (lotIdx === 5) districtTree(m, 0, -1.02, -0.82, 0.66);
      return;
    }
    if (lotIdx === 6) {
      // 旧港红砖八角古井 + 黑铁船锚纪念座（waterKind="well"）
      p(0, 0.08, 0, 2.48, 0.06, 2.48, 0xb8a389, 1);
      p(0.08, 0.14, 0.04, 0.96, 0.10, 0.96, slate, 2);
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const wx = 0.08 + Math.cos(ang) * 0.52;
        const wz = 0.04 + Math.sin(ang) * 0.52;
        p(wx, 0.21, wz, 0.13, 0.24, 0.46, brick, 1, 0, -ang);
        p(wx, 0.345, wz, 0.17, 0.05, 0.49, ivory, 1, 0, -ang);
      }
      // Black cast-iron ship anchor monument
      p(-0.82, 0.18, 0.68, 0.48, 0.16, 0.48, 0x8b867d, 1);
      p(-0.82, 0.56, 0.68, 0.08, 0.68, 0.08, slate, 1);
      p(-0.82, 0.76, 0.68, 0.38, 0.07, 0.07, slate, 1);
      p(-0.82, 0.34, 0.68, 0.42, 0.12, 0.07, slate, 1);
      for (const a of [-0.62, 0.62]) {
        p(a, 0.23, 1.08, 0.58, 0.07, 0.22, 0xa45e3a, 1);
      }
      districtTree(m, 0, -1.02, -0.95, 0.78);
      districtTree(m, 0, 1.02, -0.95, 0.72);
      return;
    }
    // lotIdx === 11: 旧港红砖铜顶信号望楼（替代八角亭）
    p(0.10, 0.11, 0.04, 2.18, 0.12, 2.12, 0xa89278, 1);
    p(0.10, 0.88, 0.04, 1.02, 1.44, 1.02, brick, 1);
    for (const dx of [-0.48, 0.48])
      for (const dz of [-0.48, 0.48])
        p(0.10 + dx, 0.88, 0.04 + dz, 0.12, 1.46, 0.12, ivory);
    p(0.10, 1.62, 0.04, 1.18, 0.10, 1.18, ivory, 1);
    for (const side of [-1, 1]) {
      p(0.10, 1.12, 0.04 + side * 0.52, 0.26, 0.34, 0.04, 0xffd078, 10);
    }
    p(0.10, 1.88, 0.04, 1.12, 0.44, 1.12, copper, 4);
    // Tide-ball mast & wooden crates
    p(0.10, 2.28, 0.04, 0.045, 0.56, 0.045, slate, 2);
    p(0.10, 2.38, 0.04, 0.16, 0.16, 0.16, 0xd75638, 3);
    p(-0.84, 0.28, 0.62, 0.44, 0.28, 0.38, 0x996340, 1);
    p(-0.84, 0.50, 0.62, 0.30, 0.20, 0.28, 0xc99f62, 1);
    districtTree(m, 0, -0.96, -0.92, 0.78);
    districtTree(m, 0, 1.04, -0.88, 0.66);
    return;
  }

  if (area === 1) {
    if (lotIdx === 5 || lotIdx === 7) {
      commons(m, 1, lotIdx);
      return;
    }
    if (lotIdx === 2) {
      // 学园湾石灰岩倒影长池（waterKind="quadPool"）
      p(0, 0.085, 0, 2.52, 0.07, 2.46, 0xe8ede4, 1);
      for (const dz of [-0.88, 0.88]) p(0, 0.145, dz, 2.12, 0.10, 0.16, ivory, 1);
      for (const dx of [-1.02, 1.02]) p(dx, 0.145, 0, 0.16, 0.10, 1.92, ivory, 1);
      for (const a of [-0.58, 0.58]) p(a, 0.22, 1.12, 0.52, 0.06, 0.20, copper, 1);
      districtTree(m, 1, -1.04, -1.08, 0.76);
      districtTree(m, 1, 1.04, -1.08, 0.74);
      return;
    }
    if (lotIdx === 6) {
      // 学园湾下沉露天讲坛 + 青铜浑天日晷
      for (let r = 0; r < 3; r++) {
        p(0, 0.10 + r * 0.11, -0.22, 2.48 - r * 0.42, 0.10, 1.96 - r * 0.34, r % 2 ? 0xe0e5dc : ivory, 2);
      }
      p(0, 0.42, -0.22, 0.56, 0.16, 0.56, copper, 2);
      p(0, 0.74, -0.22, 0.08, 0.52, 0.08, honey, 2);
      p(0, 0.92, -0.22, 0.48, 0.05, 0.48, honey, 2, 0.55);
      p(0, 0.92, -0.22, 0.48, 0.05, 0.48, honey, 2, -0.55, 0.8);
      districtTree(m, 1, -1.06, 0.92, 0.72);
      districtTree(m, 1, 1.06, 0.92, 0.72);
      return;
    }
    if (lotIdx === 9) {
      // 学园湾玻璃铜肋植物温室
      p(0, 0.11, 0, 2.38, 0.12, 1.96, ivory, 1);
      p(0, 0.58, 0, 1.98, 0.82, 1.48, glass, 1);
      for (let rib = -2; rib <= 2; rib++) {
        p(rib * 0.46, 0.62, 0, 0.07, 0.92, 1.54, copper, 1);
      }
      p(0, 1.06, 0, 2.08, 0.12, 1.12, copper, 4);
      p(0, 1.08, 0, 2.12, 0.07, 0.14, ivory, 1);
      for (const px of [-0.72, 0, 0.72]) {
        p(px, 0.22, 0.98, 0.42, 0.16, 0.28, ivory, 1);
        p(px, 0.34, 0.98, 0.28, 0.18, 0.22, 0x8cb05d, 3);
      }
      districtTree(m, 1, 1.06, -0.96, 0.68);
      return;
    }
    // lotIdx === 11: 铜顶水文观潮亭（替代八角亭）
    p(0.10, 0.10, 0.05, 2.18, 0.10, 2.18, ivory, 2);
    p(0.10, 0.18, 0.05, 1.88, 0.08, 1.88, 0xd8dfd4, 2);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      p(0.10 + Math.cos(a) * 0.74, 0.62, 0.05 + Math.sin(a) * 0.74, 0.11, 0.82, 0.11, ivory, 2);
    }
    p(0.10, 1.06, 0.05, 1.78, 0.12, 1.78, ivory, 2);
    p(0.10, 1.15, 0.05, 1.62, 0.08, 1.62, honey, 2);
    p(0.10, 1.56, 0.05, 1.48, 0.92, 1.48, copper, 7);
    p(0.10, 2.08, 0.05, 0.08, 0.34, 0.08, honey, 2);
    p(0.10, 2.26, 0.05, 0.14, 0.14, 0.14, 0x85dbdb, 12);
    p(0.42, 0.44, 0.32, 0.06, 0.44, 0.06, slate, 2);
    p(0.48, 0.66, 0.42, 0.09, 0.32, 0.09, honey, 2, 1.15);
    districtTree(m, 1, -0.96, -0.92, 0.76);
    districtTree(m, 1, 1.02, -0.90, 0.66);
    return;
  }

  if (area === 2) {
    if (lotIdx === 0 || lotIdx === 4) {
      commons(m, 2, lotIdx);
      return;
    }
    if (lotIdx === 2 || lotIdx === 5) {
      // 南岸珊瑚瓷砖绿洲水池庭院（waterKind="oasis"）
      p(0, 0.08, 0, 2.58, 0.06, 2.50, 0xf5ead4, 1);
      p(0.06, 0.10, 0.04, 2.08, 0.06, 1.66, 0xe88767, 2);
      p(0.06, 0.115, 0.04, 1.76, 0.05, 1.36, 0x71b7af, 2);
      for (let k = 0; k < 12; k++) {
        const ang = (k * Math.PI) / 6;
        const ex = 0.06 + Math.cos(ang) * 0.94;
        const ez = 0.04 + Math.sin(ang) * 0.73;
        const ry = Math.atan2(-Math.sin(ang) * 0.94, Math.cos(ang) * 0.73);
        p(ex, 0.15, ez, 0.15, 0.08, 0.50, 0xe88767, 1, 0, ry);
        p(ex, 0.195, ez, 0.12, 0.03, 0.50, ivory, 1, 0, ry);
      }
      for (const [lx, lz] of [
        [-0.36, -0.14],
        [0.42, 0.12],
        [0.08, -0.28],
      ] as const) {
        p(lx, 0.168, lz, 0.22, 0.02, 0.22, 0x5c9c5e, 2);
        p(lx + 0.02, 0.19, lz, 0.09, 0.055, 0.09, 0xf6b8c4, 3);
      }
      districtTree(m, 2, -1.02, -0.92, 0.84);
      districtTree(m, 2, 1.02, -0.88, 0.78);
      return;
    }
    if (lotIdx === 6) {
      // 南岸木凉棚三角梅花园茶座（立体簇状花藤 + 翠绿藤叶，彻底告别扁平粉饼）
      p(0, 0.08, 0, 2.58, 0.06, 2.48, 0xf3e4c8, 1);
      for (const dx of [-0.88, 0.88])
        for (const dz of [-0.68, 0.68])
          p(dx, 0.48, dz, 0.09, 0.76, 0.09, 0x965b36, 1);
      for (let b = -3; b <= 3; b++)
        p(b * 0.28, 0.88, 0, 0.06, 0.06, 1.62, 0xb87643);
      for (const [fx, fz, fs, col] of [
        [-0.64, -0.32, 0.42, 0x6aa578],
        [-0.22, -0.10, 0.46, 0xf2a8b8],
        [0.34, -0.28, 0.44, 0xf6c2cf],
        [0.68, 0.22, 0.40, 0x8cb05d],
        [-0.36, 0.38, 0.42, 0xe88767],
        [0.18, 0.34, 0.38, 0xf2a8b8],
        [0.02, -0.02, 0.34, 0x6aa578],
      ] as const) {
        p(fx, 0.96 + (fs - 0.38) * 0.6, fz, fs * 1.15, fs * 0.62, fs * 1.05, col, 3);
      }
      for (const [tx, tz, col] of [
        [-0.44, 0.18, 0xe88767],
        [0.44, -0.14, 0x71b7af],
      ] as const) {
        p(tx, 0.44, tz, 0.036, 0.62, 0.036, 0x965b36, 2);
        p(tx, 0.72, tz, 0.68, 0.17, 0.68, col, 4);
      }
      districtTree(m, 2, 1.02, 0.92, 0.72);
      return;
    }
    // lotIdx === 9: 南岸阳光榕树樱花散步道
    p(0, 0.078, 0, 2.58, 0.06, 2.48, 0xf5dfb5, 1);
    p(0, 0.11, 0, 2.18, 0.04, 0.72, ivory, 1, 0, -0.22);
    for (const bx of [-0.66, 0.66]) {
      p(bx, 0.22, 0.56, 0.56, 0.07, 0.22, ivory, 1);
      p(bx, 0.22, -0.56, 0.56, 0.07, 0.22, ivory, 1);
    }
    districtTree(m, 2, -0.82, -0.78, 0.92);
    districtTree(m, 2, 0.88, -0.72, 0.82);
    districtTree(m, 2, 0.86, 0.88, 0.74);
    return;
  }

  // area === 3: 东堤现代智算港
  if (lotIdx === 0 || lotIdx === 5) {
    commons(m, 3, lotIdx);
    return;
  }
  if (lotIdx === 2 || lotIdx === 4) {
    // 东堤模块化白/灰储能电池舱微广场
    p(0, 0.08, 0, 2.56, 0.06, 2.48, 0xc2cdd4, 1);
    for (let k = -1; k <= 1; k++) {
      const bz = k * 0.68;
      p(0, 0.34, bz, 1.88, 0.44, 0.48, k === 0 ? slate : ivory, 1);
      p(0, 0.57, bz, 1.92, 0.04, 0.52, slate, 1);
      p(0, 0.36, bz + 0.25, 1.18, 0.05, 0.02, 0x74ceca, 10);
    }
    districtTree(m, 3, -1.08, -1.04, 0.68);
    districtTree(m, 3, 1.08, 1.02, 0.62);
    return;
  }
  if (lotIdx === 6) {
    // 东堤极简深板岩镜面水池与悬挑玻璃候车廊（waterKind="mirror"）
    p(0, 0.08, 0, 2.58, 0.06, 2.50, 0xd4dde2, 1);
    p(0, 0.11, -0.18, 2.04, 0.05, 1.34, slate, 1);
    for (const dz of [-0.63, 0.63]) p(0, 0.15, -0.18 + dz, 2.08, 0.08, 0.10, slate, 1);
    for (const dx of [-0.99, 0.99]) p(dx, 0.15, -0.18, 0.10, 0.08, 1.36, slate, 1);
    p(0.18, 0.46, 0.82, 1.64, 0.56, 0.48, glass, 1);
    p(0.18, 0.78, 0.82, 1.88, 0.08, 0.66, ivory, 1);
    p(0.18, 0.83, 0.82, 1.88, 0.025, 0.05, 0x74ceca, 10);
    districtTree(m, 3, -1.06, -0.96, 0.66);
    districtTree(m, 3, 1.08, -0.96, 0.66);
    return;
  }
  // lotIdx === 9: 东堤几何混凝土雕塑与蓝绿模纹花坛广场
  p(0, 0.08, 0, 2.56, 0.06, 2.48, 0xd8e1e6, 1);
  p(0, 0.18, 0, 1.16, 0.14, 1.16, slate, 1);
  p(-0.18, 0.56, 0, 0.24, 0.72, 0.24, 0x448eb1, 1, 0, 0, -0.28);
  p(0.18, 0.68, 0, 0.20, 0.94, 0.20, 0xd75638, 1, 0, 0, 0.26);
  p(0, 1.08, 0, 0.18, 0.18, 0.18, 0x74ceca, 12);
  for (const sx of [-0.92, 0.92])
    for (const sz of [-0.92, 0.92])
      p(sx, 0.17, sz, 0.48, 0.14, 0.48, 0x4a8974, 1);
  districtTree(m, 3, -1.08, 0.98, 0.62);
}

export function districtBuiltPark(m: Model, area: number) {
  const p = m.part.bind(m);
  if (area === 0) {
    // 旧港：红砖铸铁工业风凉棚 + 沿海苍松环阵
    p(0, 0.11, 0, 1.94, 0.09, 1.94, brick, 2);
    p(0, 0.16, 0, 1.72, 0.07, 1.72, 0x8b867d, 2);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      p(Math.cos(a) * 0.68, 0.48, Math.sin(a) * 0.68, 0.08, 0.62, 0.08, slate, 2);
    }
    p(0, 0.82, 0, 1.62, 0.14, 1.62, copper, 4);
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      districtTree(m, 0, 1.24 * Math.cos(a), 1.24 * Math.sin(a), 0.72 + 0.14 * (n % 3));
    }
    return;
  }
  if (area === 1) {
    // 学园湾：铜顶浑天喷泉广场 + 金黄银杏环阵
    p(0, 0.11, 0, 2.02, 0.09, 2.02, ivory, 2);
    p(0, 0.16, 0, 1.76, 0.08, 1.76, copper, 2);
    p(0, 0.42, 0, 0.34, 0.54, 0.34, ivory, 2);
    p(0, 0.76, 0, 0.64, 0.06, 0.64, honey, 2, 0.6);
    p(0, 0.76, 0, 0.64, 0.06, 0.64, honey, 2, -0.6, 0.9);
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      districtTree(m, 1, 1.26 * Math.cos(a), 1.26 * Math.sin(a), 0.74 + 0.12 * (n % 2));
    }
    return;
  }
  if (area === 2) {
    // 南岸：珊瑚薄荷马赛克花池 + 棕榈与樱花环阵
    p(0, 0.11, 0, 2.04, 0.09, 2.04, 0xe88767, 2);
    p(0, 0.16, 0, 1.78, 0.08, 1.78, 0x71b7af, 2);
    p(0, 0.34, 0, 0.44, 0.44, 0.44, ivory, 2);
    p(0, 0.60, 0, 0.88, 0.10, 0.88, 0xfff3dc, 2);
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      districtTree(m, 2, 1.26 * Math.cos(a), 1.26 * Math.sin(a), 0.76 + 0.16 * (n % 3));
    }
    return;
  }
  // 东堤：深板岩青色光影矩阵水景 + 规整冷青塔柏
  p(0, 0.11, 0, 2.04, 0.09, 2.04, slate, 1);
  p(0, 0.16, 0, 1.76, 0.07, 1.76, 0x448eb1, 1);
  p(0, 0.38, 0, 0.46, 0.48, 0.46, ivory, 1);
  p(0, 0.65, 0, 0.92, 0.08, 0.92, 0x74ceca, 10);
  for (let n = 0; n < 8; n++) {
    const a = (n * Math.PI) / 4;
    districtTree(m, 3, 1.24 * Math.cos(a), 1.24 * Math.sin(a), 0.72 + 0.12 * (n % 2));
  }
}

// Per-district power substations on Lot 3 (strictly keep south apron z > 1.22 open!).
export function districtPowerPlant(m: Model, area: number, upgraded: boolean) {
  const p = m.part.bind(m);
  p(0, 0.08, -0.08, 2.86, 0.09, 2.52, area === 0 ? 0xa69682 : area === 1 ? 0xd9e1dc : 0xebe0cc, 1);
  if (area === 0) {
    // 旧港：红砖人字屋顶汽轮机房 + 双高耸砖石烟囱
    p(-0.18, 0.64, -0.44, 1.98, 1.04, 1.38, brick, 1);
    for (const d of [-1, 1]) {
      p(-0.18, 1.26, -0.44 + d * 0.38, 2.08, 0.10, 0.88, 0x5c362e, 0, d * 0.38);
    }
    p(-0.18, 1.44, -0.44, 2.12, 0.09, 0.12, honey, 1);
    for (let k = -2; k <= 2; k++) {
      p(-0.18 + k * 0.36, 0.70, 0.26, 0.18, 0.34, 0.04, 0xffcd7b, 10);
    }
    const sh = upgraded ? 2.95 : 2.05;
    for (const sx of [-0.72, 0.28]) {
      p(sx, sh / 2 + 0.10, -0.92, 0.44, sh, 0.44, brick, 2);
      p(sx, sh * 0.72, -0.92, 0.48, 0.11, 0.48, ivory, 2);
      p(sx, sh + 0.04, -0.92, 0.50, 0.14, 0.50, ivory, 2);
      p(sx, sh + 0.12, -0.92, 0.32, 0.04, 0.32, slate, 2);
    }
    // South switchyard transformers (z ∈ [0.45, 1.12])
    for (const tx of [-0.56, 0.08, 0.68]) {
      p(tx, 0.36, 0.74, 0.42, 0.46, 0.44, slate, 1);
      p(tx, 0.65, 0.74, 0.08, 0.18, 0.08, ivory, 2);
    }
    if (upgraded) {
      p(1.06, 0.48, -0.40, 0.46, 0.70, 1.24, copper, 1);
      p(1.06, 0.54, 0.24, 0.32, 0.07, 0.03, 0x80ffe7, 10);
    }
    return;
  }
  if (area === 1) {
    // 学园湾：象牙白与铜绿拱顶水热站 + 阶梯循环水冷池 + 规整光伏阵
    p(0, 0.56, -0.56, 2.28, 0.88, 1.18, ivory, 1);
    p(0, 1.06, -0.56, 2.16, 0.46, 1.16, copper, 7);
    const spireH = upgraded ? 2.45 : 1.72;
    p(-0.56, 1.15, -0.56, 0.92, spireH - 0.85, 0.92, copper, 7);
    if (upgraded) {
      p(0.56, 1.15, -0.56, 0.92, spireH - 0.85, 0.92, copper, 7);
    }
    // Turquoise water-cooling cascade channels
    for (let s = 0; s < 3; s++) {
      p(-0.62 + s * 0.62, 0.22, 0.18, 0.52, 0.12, 0.34, 0x71b7af, 1);
    }
    // Clean PV racks inside z ∈ [0.38, 1.08], |x| < 1.05
    for (let a = 0; a < 3; a++) {
      p(-0.70 + a * 0.70, 0.38, 0.76, 0.58, 0.08, 0.68, glass, 0, 0.36);
      p(-0.70 + a * 0.70, 0.22, 0.76, 0.08, 0.22, 0.08, slate);
    }
    p(0.96, 0.52, -0.10, 0.12, 0.78, 0.12, honey, 2);
    p(0.96, 0.94, -0.10, 0.14, 0.14, 0.14, 0x85dbdb, 12);
    return;
  }
  // area === 2 南岸：双白珊瑚螺旋风能尖塔 + 米白逆变亭 + 赤陶光伏凉棚
  const sh = upgraded ? 2.78 : 1.98;
  for (const sx of [-0.68, 0.68]) {
    p(sx, 0.24, -0.48, 0.72, 0.22, 0.72, ivory, 2);
    p(sx, sh * 0.5 + 0.14, -0.48, 0.28, sh, 0.28, ivory, 2);
    for (let band = 0; band < (upgraded ? 5 : 3); band++) {
      p(
        sx,
        0.58 + band * 0.42,
        -0.48,
        0.48,
        0.09,
        0.16,
        0xe88767,
        1,
        0,
        band * 0.78,
      );
    }
    p(sx, sh + 0.18, -0.48, 0.18, 0.18, 0.18, 0xffd279, 12);
  }
  p(0, 0.46, -0.48, 0.78, 0.64, 0.96, ivory, 1);
  p(0, 0.82, -0.48, 0.88, 0.08, 1.06, 0xe88767, 1);
  // Terracotta-framed solar shade pergolas (z ∈ [0.38, 1.06])
  for (let a = 0; a < 3; a++) {
    const px = -0.70 + a * 0.70;
    p(px, 0.38, 0.74, 0.58, 0.08, 0.66, 0x416e7e, 0, 0.32);
    p(px, 0.24, 0.74, 0.62, 0.06, 0.70, 0xe88767, 1);
    p(px, 0.16, 0.74, 0.10, 0.14, 0.10, ivory);
  }
}

// Per-district north/flank framing on Lot 1 (breakfast street); south queue zone stays 100% clear!
export function districtShopsApron(m: Model, area: number) {
  const p = m.part.bind(m);
  if (area === 0) {
    // 旧港：红砖镶边、北角双铸铁复古路灯与木酒桶
    p(0, 0.09, -1.44, 2.72, 0.09, 0.14, brick, 1);
    for (const sx of [-1.24, 1.24]) {
      p(sx, 0.44, -1.44, 0.06, 0.72, 0.06, slate, 2);
      p(sx, 0.82, -1.44, 0.14, 0.16, 0.14, 0xffd078, 12);
    }
    p(-1.42, 0.20, -0.42, 0.18, 0.24, 0.18, 0x8d6342, 2);
    p(-1.42, 0.20, -0.18, 0.16, 0.22, 0.16, 0x9c6e49, 2);
    // Old Port iron street-name signpost & terracotta herb box at NE corner
    p(1.42, 0.36, -1.26, 0.045, 0.56, 0.045, slate, 2);
    p(1.30, 0.54, -1.26, 0.26, 0.08, 0.03, ivory, 1);
    p(1.30, 0.45, -1.26, 0.22, 0.07, 0.03, brick, 1);
    return;
  }
  if (area === 1) {
    // 学园湾：铜绿学府北门牌楼与东北侧单车架
    for (const sx of [-0.62, 0.62])
      p(sx, 0.56, -1.44, 0.10, 0.96, 0.10, copper, 1);
    p(0, 1.06, -1.44, 1.48, 0.14, 0.18, ivory, 1);
    p(0, 1.15, -1.44, 1.54, 0.05, 0.22, copper, 1);
    for (let b = 0; b < 4; b++) {
      p(1.44, 0.16, -1.08 + b * 0.26, 0.14, 0.18, 0.04, slate);
    }
    return;
  }
  if (area === 2) {
    // 南岸：北角珊瑚/薄荷遮阳伞与陶土三角梅花箱
    for (const [sx, col] of [
      [-1.18, 0xe88767],
      [1.18, 0x71b7af],
    ] as const) {
      p(sx, 0.36, -1.42, 0.036, 0.54, 0.036, 0x965b36, 2);
      p(sx, 0.64, -1.42, 0.56, 0.15, 0.56, col, 4);
    }
    for (const fx of [-0.46, 0.46]) {
      p(fx, 0.14, -1.44, 0.56, 0.14, 0.18, 0xd17f59, 1);
      p(fx, 0.26, -1.44, 0.44, 0.14, 0.18, 0xf2a8b8, 3);
    }
    return;
  }
  // 东堤：现代深板岩玻璃雨棚北带 + 东北角青色电子价目柱
  p(0, 0.58, -1.44, 2.52, 0.06, 0.24, glass, 1);
  p(0, 0.62, -1.44, 2.58, 0.04, 0.26, slate, 1);
  for (const sx of [-1.12, 0, 1.12])
    p(sx, 0.32, -1.44, 0.06, 0.52, 0.06, slate);
  p(1.42, 0.36, -0.58, 0.14, 0.58, 0.22, slate, 1);
  p(1.42, 0.44, -0.46, 0.10, 0.26, 0.02, 0x74ceca, 10);
}

// Coastal street-life micro-details (signposts, harbor benches & planter boxes; zero PRNG calls, +0 VRAM).
export function coastalStreetProps(m: Model, area: number) {
  const p = m.part.bind(m);
  const signAccent =
    area === 1 ? copper : area === 2 ? 0xe88767 : area === 3 ? 0x74ceca : brick;
  // Intersection lamppost plinth collars & cantilevered harbor street-name signposts
  for (let a = -1; a <= 1; a++) {
    for (const b of [-2, 2]) {
      const lx = a * 4 - 0.32;
      const lz = b - 0.31;
      p(lx, 0.04, lz, 0.095, 0.09, 0.095, slate, 2);
      p(lx - 0.10, 0.49, lz, 0.20, 0.058, 0.026, ivory, 1);
      p(lx + 0.09, 0.44, lz - 0.06, 0.026, 0.052, 0.17, signAccent, 1);
    }
  }
  // Sea-facing boardwalk timber benches & coastal planter boxes (clear of dock bay x ∈ [0, 4])
  const planterCol = area === 3 ? slate : area === 1 ? ivory : 0xc66b49;
  const benchWood = area === 3 ? 0x8ea0aa : 0xb37444;
  for (const bx of [-6.15, -3.55, 5.85]) {
    p(bx, 0.115, 6.26, 0.56, 0.045, 0.16, benchWood, 1);
    p(bx, 0.205, 6.19, 0.56, 0.075, 0.036, benchWood, 1);
    for (const dx of [-0.22, 0.22]) {
      p(bx + dx, 0.06, 6.26, 0.038, 0.12, 0.14, slate);
    }
    // Companion coastal planter box with clipped evergreen shrub beside bench
    const px = bx + 0.52;
    p(px, 0.10, 6.28, 0.24, 0.16, 0.22, planterCol, 1);
    p(px, 0.22, 6.28, 0.26, 0.18, 0.24, area === 2 ? 0xf2a8b8 : leaves, 3);
  }
}

// Per-district headland beacon at (-2.6, z=10.65); lantern sits at y=2.57 to match haloSpecs[0].
export function districtHeadlandBeacon(m: Model, area: number) {
  const p = m.part.bind(m);
  const x = -2.6,
    z = 10.65;
  if (area === 1) {
    // 学园湾：八角白石铜顶水文航标塔 + 临水观测小屋
    p(x, -0.02, z, 1.62, 0.46, 1.62, 0xdfe6e0, 2);
    p(x, 0.24, z, 1.24, 0.12, 1.24, ivory, 2);
    p(x - 0.86, 0.36, z + 0.10, 0.72, 0.48, 0.58, ivory, 1);
    p(x - 0.86, 0.66, z + 0.10, 0.82, 0.12, 0.68, copper, 1);
    p(x - 0.86, 0.38, z + 0.41, 0.24, 0.18, 0.03, 0xffd078, 10);
    p(x, 1.24, z, 0.92, 2.02, 0.92, ivory, 2);
    p(x, 2.24, z, 1.12, 0.10, 1.12, copper, 2);
    p(x, 2.57, z, 0.66, 0.52, 0.66, 0x85dbdb, 12);
    p(x, 3.04, z, 0.98, 0.56, 0.98, copper, 7);
    p(x, 3.44, z, 0.08, 0.38, 0.08, honey, 2);
    return;
  }
  if (area === 2) {
    // 南岸：白石阶台双檐珊瑚海角钟亭
    p(x, -0.02, z, 1.68, 0.46, 1.68, 0xf5dfb5, 2);
    p(x, 0.24, z, 1.32, 0.12, 1.32, ivory, 2);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      p(x + Math.cos(a) * 0.44, 1.28, z + Math.sin(a) * 0.44, 0.11, 2.02, 0.11, ivory, 2);
    }
    p(x, 1.32, z, 0.62, 0.86, 0.62, ivory, 1);
    p(x, 1.72, z, 1.38, 0.16, 1.38, 0xe88767, 4);
    p(x, 2.57, z, 0.58, 0.50, 0.58, 0xffd279, 12);
    p(x, 2.98, z, 1.16, 0.36, 1.16, 0xe88767, 4);
    p(x, 3.24, z, 0.16, 0.22, 0.16, honey, 2);
    districtTree(m, 2, x - 0.88, z + 0.18, 0.72, 0.18);
    return;
  }
  // 东堤：深板岩玻璃海事雷达控制塔 VTS
  p(x, -0.02, z, 1.64, 0.46, 1.64, slate, 1);
  p(x, 1.16, z, 0.66, 2.02, 0.72, slate, 1, 0, 0, -0.08);
  p(x + 0.08, 2.16, z, 1.24, 0.24, 0.96, ivory, 1);
  p(x + 0.08, 2.20, z, 1.30, 0.06, 1.02, 0x74ceca, 10);
  p(x, 2.57, z, 0.68, 0.48, 0.62, glass, 1);
  p(x, 2.57, z, 0.46, 0.30, 0.44, 0x74ceca, 12);
  p(x, 2.86, z, 1.12, 0.10, 0.86, slate, 1);
  p(x, 3.16, z, 0.08, 0.52, 0.08, ivory, 2);
  p(x, 3.36, z, 0.86, 0.08, 0.08, 0xd75638, 1);
}

// Per-district elevated rail viaduct along z = -6.92 (rail surface remains y = 0.855).
export function districtViaduct(m: Model, area: number, spanHalf = 25) {
  const p = m.part.bind(m);
  const deckLen = spanHalf === 25 ? 50 : spanHalf * 2 + 0.04;
  const pierStart = spanHalf === 25 ? -24 : -spanHalf + 1.5;
  const pierEnd = spanHalf === 25 ? 24 : spanHalf - 1.5;
  const catStart = spanHalf === 25 ? -18 : -9;
  const catEnd = spanHalf === 25 ? 18 : 9;
  const lightLimit = spanHalf === 25 ? 17 : spanHalf - 0.8;
  if (area === 0) {
    // 旧港：红砖拱墩 + 铆接深钢桁架梁
    for (let x = pierStart; x <= pierEnd; x += 3) {
      p(x, -0.1, -6.92, 0.44, 1.56, 0.52, brick, 1);
      p(x, 0.52, -6.92, 0.62, 0.16, 0.72, ivory, 1);
      p(x, -0.72, -6.92, 0.68, 0.24, 0.74, 0x5c6b75, 1);
    }
    p(0, 0.68, -6.92, deckLen, 0.26, 0.70, slate);
    p(0, 0.81, -6.92, deckLen, 0.06, 0.48, 0x2b363f);
    for (const rz of [-6.78, -7.06]) p(0, 0.855, rz, deckLen, 0.032, 0.04, 0x859aa0);
    for (let x = catStart; x <= catEnd; x += 6) {
      for (const z of [-6.58, -7.26]) p(x, 1.32, z, 0.06, 1.05, 0.06, slate);
      p(x, 1.82, -6.92, 0.06, 0.06, 0.72, slate);
    }
    for (const z of [-6.61, -7.23]) {
      p(0, 0.85, z, deckLen, 0.07, 0.07, brick);
      for (let a = -lightLimit; a <= lightLimit; a += 1.5) p(a, 0.90, z, 0.26, 0.05, 0.05, 0xffcc84, 10);
    }
    return;
  }
  if (area === 1) {
    // 学园湾：象牙白展开墩柱 + 铜绿声屏障护栏
    for (let x = pierStart; x <= pierEnd; x += 3) {
      p(x, -0.1, -6.92, 0.30, 1.56, 0.40, ivory, 2);
      p(x, 0.52, -6.92, 0.58, 0.16, 0.70, ivory, 1);
      p(x, -0.72, -6.92, 0.56, 0.24, 0.62, 0x8fa49e, 1);
    }
    p(0, 0.68, -6.92, deckLen, 0.26, 0.68, ivory);
    p(0, 0.81, -6.92, deckLen, 0.06, 0.48, slate);
    for (const rz of [-6.78, -7.06]) p(0, 0.855, rz, deckLen, 0.032, 0.04, 0x859aa0);
    for (let x = catStart; x <= catEnd; x += 6) {
      for (const z of [-6.58, -7.26]) p(x, 1.32, z, 0.05, 1.05, 0.05, copper);
      p(x, 1.82, -6.92, 0.045, 0.045, 0.72, copper);
    }
    for (const z of [-6.61, -7.23]) {
      p(0, 0.90, z, deckLen, 0.16, 0.06, copper);
      for (let a = -lightLimit; a <= lightLimit; a += 1.4) p(a, 1.0, z, 0.22, 0.04, 0.05, 0xffdf99, 10);
    }
    return;
  }
  if (area === 2) {
    // 南岸：暖砂岩墩柱 + 珊瑚陶护栏与绿化花箱
    for (let x = pierStart; x <= pierEnd; x += 3) {
      p(x, -0.1, -6.92, 0.36, 1.56, 0.44, 0xe6d2b5, 1);
      p(x, 0.52, -6.92, 0.58, 0.16, 0.72, 0xf5ead4, 1);
      p(x, -0.72, -6.92, 0.62, 0.24, 0.68, 0xc9ab88, 1);
    }
    p(0, 0.68, -6.92, deckLen, 0.26, 0.68, 0xf5ead4);
    p(0, 0.81, -6.92, deckLen, 0.06, 0.48, 0x8d8175);
    for (const rz of [-6.78, -7.06]) p(0, 0.855, rz, deckLen, 0.032, 0.04, 0x859aa0);
    for (const z of [-6.61, -7.23]) {
      p(0, 0.85, z, deckLen, 0.08, 0.08, 0xe88767);
      const greenLimit = spanHalf === 25 ? 16 : spanHalf - 1.0;
      for (let a = -greenLimit; a <= greenLimit; a += 2.2) {
        p(a, 0.94, z, 0.64, 0.12, 0.12, leaves, 3);
      }
    }
    return;
  }
  // 东堤：深石墨 V 型墩 + 银灰桥面与青色智能导引灯带
  for (let x = pierStart; x <= pierEnd; x += 3) {
    for (const side of [-1, 1]) {
      p(x + side * 0.14, -0.1, -6.92, 0.18, 1.62, 0.36, slate, 1, 0, 0, side * 0.16);
    }
    p(x, -0.72, -6.92, 0.72, 0.24, 0.66, 0x26323f, 1);
  }
  p(0, 0.68, -6.92, deckLen, 0.26, 0.70, 0x9eb0b8);
  p(0, 0.81, -6.92, deckLen, 0.06, 0.48, 0x26323f);
  for (const rz of [-6.78, -7.06]) p(0, 0.855, rz, deckLen, 0.032, 0.04, 0x859aa0);
  for (let x = catStart; x <= catEnd; x += 6) {
    for (const z of [-6.58, -7.26]) p(x, 1.32, z, 0.055, 1.05, 0.055, slate);
    p(x, 1.82, -6.92, 0.05, 0.05, 0.72, 0x74ceca, 10);
  }
  for (const z of [-6.61, -7.23]) {
    p(0, 0.85, z, deckLen, 0.065, 0.07, slate);
    p(0, 0.89, z, deckLen, 0.025, 0.03, 0x74ceca, 10);
  }
}

// Heterogeneous per-district urban tissue & perimeter landform replacing the 4x cloned slab/viaduct.
export function districtBackdrop(m: Model, area: number) {
  const p = m.part.bind(m);
  if (area === 0) {
    // 0 旧港：L 型山脚红砖挡土台地 + 错落老仓 + 西山高台钟楼 + 货运铁路支线与西山洞口 + 老港突堤
    p(-3.8, -0.52, -10.8, 22.8, 0.96, 5.8, 0x8b5e4c, 1);
    p(-3.8, -0.02, -10.8, 22.2, 0.14, 5.4, 0xb8a389, 1);
    p(-11.4, -0.18, -2.6, 5.6, 1.56, 14.8, 0x7d5849, 1);
    p(-11.4, 0.62, -2.6, 5.2, 0.16, 14.2, 0xa8957e, 1);
    // Stepped brick retaining terrace walls & stone stairways
    p(-9.6, 0.24, -11.4, 8.6, 0.52, 4.0, 0x8b5e4c, 1);
    p(-9.6, 0.54, -11.4, 8.4, 0.10, 3.8, 0xbfac93, 1);
    for (let st = 0; st < 5; st++) {
      p(-4.8 + st * 0.22, 0.06 + st * 0.09, -9.2, 0.24, 0.12 + st * 0.18, 0.9, ivory);
    }
    // Staggered red-brick warehouse blocks (varied heights, elevations & rotated gables)
    const oldBlocks: [number, number, number, number][] = [
      [-12.2, -11.2, 4, 0.60],
      [-8.4, -11.4, 3, 0.60],
      [-3.8, -11.2, 5, 0.06],
      [-0.8, -9.6, 2, 0.06],
      [2.4, -11.0, 4, 0.06],
      [5.4, -9.6, 3, 0.06],
      [-11.8, -3.2, 3, 0.70],
      [-11.4, 1.0, 2, 0.70],
    ];
    for (const [bx, bz, bh, by] of oldBlocks) {
      if (by > 0.2) {
        p(bx, by * 0.5, bz, 2.02, by, 2.02, 0x8b5e4c, 1);
      }
      warehouse(m, bx, bz, bh + (by > 0.4 ? 1 : 0));
    }
    // Smokestacks framing Old Port's industrial skyline
    for (const [sx, sz, sh] of [
      [-6.1, -12.1, 4.9],
      [4.2, -11.9, 4.2],
    ]) {
      p(sx, sh * 0.5, sz, 0.46, sh, 0.46, brick, 2);
      p(sx, sh - 0.35, sz, 0.52, 0.22, 0.52, ivory, 2);
      p(sx, sh + 0.06, sz, 0.50, 0.14, 0.50, slate, 2);
    }
    // Elevated western bluff Clock Tower
    p(-11.2, 0.65, -7.8, 1.55, 1.3, 1.55, 0x8b5e4c, 1);
    clockTower(m, -11.2, -7.8, 5.2);

    // Freight Rail Spur along z = -6.92 (x ∈ [-15.5, +9.5]) connecting to curved bay rail
    for (let x = -14.5; x <= 8.8; x += 2.9) {
      p(x, -0.1, -6.92, 0.44, 1.56, 0.52, brick, 1);
      p(x, 0.52, -6.92, 0.62, 0.16, 0.72, ivory, 1);
      p(x, -0.72, -6.92, 0.68, 0.24, 0.74, 0x5c6b75, 1);
    }
    p(-3.0, 0.68, -6.92, 25.0, 0.26, 0.70, slate);
    p(-3.0, 0.81, -6.92, 25.0, 0.06, 0.48, 0x2b363f);
    for (const rz of [-6.78, -7.06]) p(-3.0, 0.855, rz, 25.0, 0.032, 0.04, 0x859aa0);
    for (const rz of [-6.61, -7.23]) {
      p(-3.0, 0.85, rz, 25.0, 0.07, 0.07, brick);
      for (let a = -14; a <= 8; a += 2.0) p(a, 0.90, rz, 0.24, 0.05, 0.05, 0xffcc84, 10);
    }
    // West masonry mountain tunnel portal at x = -15.6
    p(-15.6, 1.24, -6.92, 0.74, 1.42, 1.58, 0x7d5849, 1);
    p(-15.6, 1.98, -6.92, 0.88, 0.18, 1.72, ivory, 1);
    p(-15.6, 1.22, -6.92, 0.78, 0.82, 0.78, 0x1b222a, 1);
    // East industrial rail-yard gantry arch
    for (const rz of [-6.45, -7.39]) p(8.2, 1.38, rz, 0.12, 1.24, 0.12, slate);
    p(8.2, 1.98, -6.92, 0.14, 0.12, 1.12, 0xd75638, 1);
    // Old Timber-and-Stone Finger Pier jutting SW (-9.2, +5.0)
    p(-10.1, -0.38, 5.0, 3.6, 0.56, 1.55, 0x8b5e4c, 1);
    p(-10.1, -0.05, 5.0, 3.55, 0.10, 1.48, 0xab7b52, 1);
    for (const px of [-11.5, -10.3, -9.1]) {
      for (const pz of [4.35, 5.65]) p(px, -0.36, pz, 0.14, 0.96, 0.14, 0x563d2c, 2);
    }
    p(-11.2, 0.24, 4.75, 0.58, 0.42, 0.44, 0xb8844c, 1);
    p(-10.6, 0.20, 5.28, 0.46, 0.34, 0.42, brick, 1);
    p(-11.5, 0.72, 5.25, 0.12, 1.32, 0.12, slate, 2);
    p(-11.1, 1.18, 5.25, 0.96, 0.08, 0.08, honey, 0, 0, 0, 0.35);
    for (let j = 0; j < 26; j++) {
      const tx = -13.4 + m.rand() * 18.8;
      const tz = -8.0 - m.rand() * 1.1;
      districtTree(m, 0, tx, tz, 0.65 + m.rand() * 0.72);
    }
    return;
  }
  if (area === 1) {
    // 1 学园湾：清渠林荫步行道（零高架桥）+ 半圆弧梯田草坪与铜顶圆厅图书馆 + 西侧亲水石阶码头
    // Sunken botanical water canal bed (live shimmering rectWaterMat strip added by harbor.ts!)
    for (const rz of [-6.35, -7.49]) {
      p(0, -0.06, rz, 16.5, 0.26, 0.34, ivory, 1);
      p(0, 0.08, rz, 16.5, 0.05, 0.38, 0xd8cdb9, 1);
    }
    p(0, -0.24, -6.92, 16.4, 0.10, 0.88, 0x1b4c52);
    // 3 arched ivory footbridges over the canal at x = -4, 0, +4
    for (const bx of [-4.0, 0.0, 4.0]) {
      p(bx, 0.12, -6.92, 1.12, 0.10, 1.24, ivory, 1);
      for (const side of [-0.52, 0.52]) {
        p(bx + side, 0.24, -6.92, 0.06, 0.22, 1.22, copper);
        p(bx + side, 0.38, -6.92, 0.10, 0.10, 0.10, 0xffdf99, 12);
      }
    }
    // Semicircular fan-shaped campus botanical lawn terraces (low, graceful turf steps with slim stone curb)
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const r = 9.8 - rIdx * 1.4;
      const segs = 14;
      for (let s = 0; s < segs; s++) {
        const a = Math.PI * (0.06 + (s / (segs - 1)) * 0.88);
        const cx = Math.cos(a) * r;
        const cz = -6.8 - Math.sin(a) * r * 0.86;
        const ty = -0.04 + rIdx * 0.06;
        const tCol = rIdx === 0 ? 0x8fb57d : rIdx === 1 ? 0x99be86 : 0xa2c48e;
        p(cx, ty, cz, 2.35, 0.16, 1.85, tCol, 1, 0, -a + Math.PI / 2);
        p(cx, ty + 0.09, cz, 2.36, 0.04, 1.88, 0xd8dfd4, 1, 0, -a + Math.PI / 2);
      }
    }
    p(0, -0.06, -11.4, 14.2, 0.20, 7.6, 0x9fbd8a, 1);
    p(0, 0.08, -11.8, 10.6, 0.12, 5.4, 0xadc997, 1);
    // Campus lawn axial limestone promenade, central sundial court & warm bollard lamps
    p(0, 0.155, -10.2, 1.35, 0.035, 5.8, ivory, 1);
    p(0, 0.155, -10.8, 8.8, 0.035, 1.12, ivory, 1);
    p(0, 0.17, -10.8, 2.65, 0.05, 2.65, 0xdfe6e0, 2);
    p(0, 0.21, -10.8, 1.75, 0.06, 1.75, copper, 2);
    p(0, 0.56, -10.8, 0.16, 0.68, 0.16, ivory, 2);
    p(0, 0.96, -10.8, 0.42, 0.045, 0.42, honey, 2, 0.55);
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-9.6, -11.8]) {
        p(lx, 0.36, lz, 0.06, 0.48, 0.06, copper, 2);
        p(lx, 0.64, lz, 0.12, 0.14, 0.12, 0xffdf99, 12);
      }
      p(lx * 1.45, 0.22, -10.8, 0.92, 0.14, 0.46, 0x6aa578, 3);
    }
    // Grand Copper-Domed Rotunda Library at (0, -13.6)
    observatory(m, 0, -13.6, 3.6);
    // Flanking curved academic colonnade wings with clean pitched copper roofs (zero z-fighting!), warm windows & aligned pillars
    for (const side of [-1, 1]) {
      const a1 = (26 * Math.PI) / 180;
      const ang = side * a1 * 0.9;
      const wx1 = side * Math.sin(a1) * 7.8;
      const wz1 = -6.8 - Math.cos(a1) * 6.4;
      const cA = Math.cos(ang),
        sA = Math.sin(ang);
      p(wx1, 0.92, wz1, 2.8, 1.66, 1.55, ivory, 1, 0, ang);
      p(wx1, 1.78, wz1, 2.94, 0.10, 1.68, 0xd8dfd4, 1, 0, ang);
      // Warm glowing window bands slightly proud of facade
      for (const wy of [0.62, 1.18]) {
        p(wx1 + sA * 0.80, wy, wz1 + cA * 0.80, 2.24, 0.28, 0.04, 0xffd27a, 50, 0, ang);
      }
      // Classical stepped copper mansard roof aligned cleanly with wing yaw (zero Euler skew/z-fighting!)
      p(wx1, 1.94, wz1, 3.06, 0.24, 1.72, copper, 1, 0, ang);
      p(wx1, 2.15, wz1, 2.74, 0.22, 1.38, copper, 1, 0, ang);
      p(wx1, 2.30, wz1, 2.38, 0.08, 1.02, honey, 1, 0, ang);
      p(wx1, 2.38, wz1, 0.72, 0.14, 0.72, copper, 7, 0, ang);
      // Properly rotated colonnade pillars along front porch
      for (let q = -1; q <= 1; q++) {
        const px = wx1 + cA * q * 0.72 + sA * 0.88;
        const pz = wz1 - sA * q * 0.72 + cA * 0.88;
        p(px, 0.88, pz, 0.11, 1.56, 0.11, ivory, 2);
      }
      const a2 = (52 * Math.PI) / 180;
      const wx2 = side * Math.sin(a2) * 8.4;
      const wz2 = -6.8 - Math.cos(a2) * 6.1;
      observatory(m, wx2, wz2, 2.15);
    }
    // Linden & ginkgo avenue lining the canal promenade
    for (let tx = -7.6; tx <= 7.6; tx += 1.9) {
      if (Math.abs(tx) < 1.2 || Math.abs(Math.abs(tx) - 4) < 0.9) continue;
      districtTree(m, 1, tx, -6.12, 0.85);
      districtTree(m, 1, tx + 0.55, -7.85, 0.98);
    }
    // West riverside stepped white-limestone water steps & wooden rowing dock (x = -8.45)
    for (let st = 0; st < 3; st++) {
      p(-8.42 - st * 0.34, -0.06 - st * 0.14, 0, 0.38, 0.18, 10.6, ivory, 1);
    }
    p(-9.55, -0.44, -1.6, 1.45, 0.14, 2.8, 0xc08b5e, 1);
    for (const dz of [-2.8, -0.4]) p(-10.1, -0.58, dz, 0.12, 0.58, 0.12, slate, 2);
    return;
  }
  if (area === 2) {
    // 2 南岸：榕树三角梅花廊（立体簇状花藤 + 零高架桥）+ 自然错落海景丘陵别墅坡 + 东侧柚木沙滩露台
    // Banyan & Bougainvillea Garden Walk along z = -6.92
    p(0, -0.04, -6.92, 16.2, 0.16, 1.48, 0xe8d9bf, 1);
    p(0, 0.05, -6.92, 16.0, 0.04, 1.22, 0xf5ead4, 1);
    for (const px of [-5.8, -1.9, 1.9, 5.8]) {
      for (const rz of [-6.38, -7.46]) p(px - 0.9, 0.56, rz, 0.08, 1.12, 0.08, 0x965b36, 2);
      for (const rz of [-6.38, -7.46]) p(px + 0.9, 0.56, rz, 0.08, 1.12, 0.08, 0x965b36, 2);
      for (let b = -3; b <= 3; b++) {
        p(px + b * 0.28, 1.14, -6.92, 0.08, 0.07, 1.28, 0x965b36);
      }
      // Lush multi-clustered bougainvillea & olive vine drapes (no flat pink pancakes!)
      for (const [ox, oz, w, h, col] of [
        [-0.64, -0.22, 0.54, 0.28, 0x6aa578],
        [-0.22, 0.14, 0.58, 0.30, 0xf2a8b8],
        [0.24, -0.18, 0.56, 0.28, 0xf6c2cf],
        [0.64, 0.20, 0.50, 0.26, 0x8cb05d],
        [-0.02, -0.02, 0.44, 0.32, 0xe88767],
        [0.44, 0.36, 0.34, 0.24, 0xf2a8b8],
      ] as const) {
        p(px + ox, 1.20 + (h - 0.26) * 0.8, -6.92 + oz, w, h, w * 0.84, col, 3);
      }
      p(px + 0.65, 0.56, -6.36, 0.12, 0.14, 0.12, 0xffd078, 12);
    }
    // 3 sculpted terraced garden knolls with soft layered coastal stone edges & base shrub rings
    const knolls: [number, number, number, number, number][] = [
      [-8.4, -9.8, 3.2, 0.42, 4],
      [-0.4, -11.0, 3.6, 0.58, 5],
      [6.0, -9.4, 3.0, 0.36, 4],
    ];
    for (const [kx, kz, kr, kh, stories] of knolls) {
      // Wide tapering green earth skirt + irregular rocky boulders + terraced stone retaining edge
      p(kx, kh * 0.32 - 0.26, kz, kr * 2.55, kh + 0.56, kr * 2.15, 0x769f62, 4);
      p(kx, kh * 0.72 - 0.08, kz, kr * 2.02, 0.26, kr * 1.72, 0x8cb273, 4);
      p(kx, kh + 0.02, kz, kr * 1.62, 0.09, kr * 1.40, 0x9ec481, 2);
      // Natural basalt stone outcrop wedges softening the terrace rim
      for (let rb = 0; rb < 6; rb++) {
        const ra = rb * 1.05 + kx * 0.3;
        p(
          kx + Math.cos(ra) * kr * 0.94,
          kh * 0.48,
          kz + Math.sin(ra) * kr * 0.78,
          0.62,
          0.32,
          0.48,
          rb % 2 ? 0xb5a18a : 0xd8c6ac,
          8,
          0,
          ra,
        );
      }
      terraces(m, kx, kz - 0.15, stories);
      districtTree(m, 2, kx - kr * 0.62, kz + kr * 0.36, 0.92, kh + 0.06);
      districtTree(m, 2, kx + kr * 0.64, kz + kr * 0.22, 0.85, kh + 0.06);
      // Mixed green/pink coastal shrubs blending the slope into the peninsula
      for (let sb = 0; sb < 7; sb++) {
        const ang = Math.PI * (0.04 + sb * 0.15);
        const sx = kx + Math.cos(ang) * kr * 1.02;
        const sz = kz + Math.sin(ang) * kr * 0.88;
        p(sx, 0.16, sz, 0.58, 0.36, 0.50, sb % 3 === 1 ? 0xf2a8b8 : sb % 2 ? 0x6ea05b : 0x8cb05d, 3);
      }
    }
    for (const fx of [-4.4, 2.9]) {
      districtTree(m, 2, fx, -7.8, 0.78);
    }
    // East teakwood beach sun-deck & timber steps descending onto the golden sand
    p(8.46, -0.02, 0.4, 0.92, 0.16, 10.6, 0xc08b5e, 1);
    for (let pz = -4.2; pz <= 5.0; pz += 1.15) {
      p(8.98, -0.14, pz, 0.26, 0.12, 0.72, 0xd8a878, 1);
      p(9.18, -0.26, pz, 0.26, 0.12, 0.72, 0xd8a878, 1);
    }
    for (const rz of [-4.6, 5.4]) {
      p(8.46, 0.28, rz, 0.10, 0.48, 0.10, ivory, 2);
      p(8.46, 0.56, rz, 0.14, 0.14, 0.14, 0xffd078, 12);
    }
    return;
  }
  // 3 东堤：360° 切角深玄武岩人工岛沉箱台基 + 防波堤消浪块 + 高密度摩天楼簇 + 直升机停机坪 + 跨海桥头闸门
  p(0, -0.52, -9.1, 14.4, 0.98, 4.4, slate, 1);
  p(0, -0.02, -9.1, 13.8, 0.14, 4.0, 0x455866, 1);
  // 45° chamfered corners & north/west concrete wave-breaker armor blocks
  for (const sx of [-1, 1]) {
    p(sx * 6.8, -0.42, -10.8, 1.8, 0.92, 1.6, 0x344e60, 1, 0, sx * (Math.PI / 4));
  }
  for (let wx = -6.8; wx <= 6.8; wx += 1.35) {
    p(wx, -0.44, -11.55, 0.76, 0.54, 0.76, 0x7b8992, 3, 0.2, wx * 0.6, 0.15);
  }
  for (let wz = -10.8; wz <= -6.8; wz += 1.25) {
    p(-7.55, -0.44, wz, 0.72, 0.52, 0.72, 0x7b8992, 3, 0.15, wz * 0.7, 0.2);
  }
  // Clean illuminated north edge deck strip
  p(0, 0.06, -6.92, 14.4, 0.04, 0.86, 0x2f4350);
  p(0, 0.09, -7.30, 14.2, 0.03, 0.06, 0x74ceca, 10);
  // Asymmetric high-density cyber/grid skyscraper cluster
  energy(m, -4.2, -9.3, 5.2);
  m.tower(-1.3, -9.4, 1.72, 2.2, 8, 0x4a9db3);
  m.tower(1.0, -9.0, 1.56, 2.0, 10, 0x2d7f9c);
  m.tower(3.1, -9.6, 1.44, 1.85, 6, slate);
  energy(m, -0.1, -8.3, 3.8);
  p(1.0, 9.0, -9.0, 0.06, 1.5, 0.06, ivory, 2);
  p(1.0, 9.8, -9.0, 0.14, 0.14, 0.14, 0x74ceca, 12);
  // Circular Helipad (H) on east deck (+5.2, -9.2)
  p(5.2, 0.08, -9.2, 2.45, 0.08, 2.45, 0x3b4954, 2);
  p(5.2, 0.13, -9.2, 2.10, 0.02, 2.10, 0x4c5d6b, 2);
  p(5.2, 0.15, -9.2, 1.90, 0.015, 1.90, honey, 2);
  p(5.2, 0.16, -9.2, 1.66, 0.015, 1.66, 0x3b4954, 2);
  for (const hx of [-0.34, 0.34]) p(5.2 + hx, 0.175, -9.2, 0.14, 0.015, 0.92, ivory);
  p(5.2, 0.175, -9.2, 0.68, 0.015, 0.14, ivory);
  // Cross-Sea Bridge Automated Gateway Portal at NW landing (-7.8, -4.8)
  p(-7.8, -0.12, -4.8, 2.2, 0.64, 2.4, 0x344e60, 1);
  p(-7.8, 0.22, -4.8, 2.35, 0.08, 2.55, 0x9eb0b8, 1);
  for (const gz of [-5.75, -3.85]) p(-7.8, 1.15, gz, 0.24, 1.85, 0.24, slate, 1);
  p(-7.8, 2.10, -4.8, 0.34, 0.24, 2.22, 0x344e60, 1);
  p(-7.8, 2.10, -4.8, 0.38, 0.08, 1.85, 0x74ceca, 10);
}
