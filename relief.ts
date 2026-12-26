export const riverX = (z: number) =>
  -11.62 + 1.04 * Math.sin(z * 0.73 + 0.32) + 0.32 * Math.sin(z * 1.3);
export const riverWidth = (z: number) =>
  1.02 + 0.055 * (z + 7) + 0.12 * Math.cos(z * 1.6);
export function beachLevel(x: number, z: number) {
  const arc =
    (x - 8.1) / 4.6 + 0.19 * Math.sin(z * 0.84) + ((z - 0.75) / 5.7) ** 2;
  return (
    0.5 -
    0.55 * arc -
    0.5 * Math.max(0, arc - 1.15) +
    0.03 * Math.sin(2.7 * z + 0.5 * x) +
    0.015 * Math.cos(5 * z - x)
  );
}
// The shoreline mask and the terrain use the same continuous height field.
// Keep the shipping lane clear between the headland and the light.
const hills = [
  [-10.9, -2.5, 3.55, 5.55, 1.52],
  [-9.5, 2.7, 2.9, 3.5, 0.95],
  [-13.4, 4.8, 4.2, 2.54, 1.32],
  [-15.8, -3.5, 4.8, 6.4, 2.9],
  [-12, -11, 9, 5.5, 1.03],
  [1, -13, 7, 5.4, 0.84],
  [7, -11.7, 5.8, 4.7, 1.65],
  [12.5, -7.6, 4.9, 3.32, 2.16],
  [9.3, -1.9, 2.88, 3.55, 0.78],
  [8.1, 2.36, 1.95, 3.27, 0.73],
  [7, 5.76, 1.86, 1.18, 0.68],
  [-6.37, 5.8, 2.61, 1.57, 0.79],
  [-2.68, 10.83, 2.25, 1.35, 0.78],
  [9.6, 11.75, 4.2, 2.05, 1.16],
  [13.8, 12.7, 3.7, 3.85, 1.8],
  [4.9, 14.32, 3.9, 2.1, 0.84],
  [-8, 16, 6, 3, 1.6],
];
export function elevation(x: number, z: number, area = -1) {
  const a =
    x + 0.28 * Math.sin(z * 2.17 + x * 0.94) + 0.12 * Math.cos(4 * z - 3 * x);
  const b =
    z + 0.21 * Math.sin(2 * x + z * 0.9) + 0.1 * Math.sin(x * 3.36 - z * 4.8);
  let level = -2;
  for (const [u, v, w, d, h] of hills) {
    const dx = (a - u) / w,
      dz = (b - v) / d;
    level = Math.max(level, h * (1 - dx * dx - dz * dz));
  }
  const west = Math.max(0, -x - 8.2),
    east = Math.max(0, x - 8.2);
  if (area === 0 && west > 0) {
    const ridge = Math.max(
      4.9 - 0.54 * (a + 12.5) ** 2 - 0.29 * (b - 1.25) ** 2,
      3.65 - 0.58 * (a + 10.9) ** 2 - 0.66 * (b - 3.7) ** 2,
      5.7 - 0.35 * (a + 15) ** 2 - 0.23 * (b + 2.5) ** 2,
    );
    level = Math.max(
      level,
      Math.min(ridge + 0.14 * Math.sin(ridge * 9), 0.34 + west * 1.53),
    );
  }
  if (area === 1 && west > 0) {
    // A tidal river cuts the western hills and widens towards the harbour.
    const bank = Math.abs(x - riverX(z)) - 0.08 * Math.cos(x * 4 + z * 2);
    const width = riverWidth(z);
    level = Math.min(
      Math.max(
        level,
        Math.min(0.74, 1.3 - (x + 12) ** 2 * 0.07 - (z - 1) ** 2 * 0.034),
      ),
      (bank - width) * 0.92,
    );
    if (Math.abs(z - 2) < 0.95)
      level = Math.min(level, 0.56 + 0.12 * Math.abs(z - 2));
  }
  if (area === 2) {
    const beach = beachLevel(x, z);
    if (east > 0 && z > -4.5 && z < 6.8) level = beach;
    if (west > 0)
      level = Math.min(
        level,
        0.34 + Math.max(0, -z) * 0.17 + Math.max(0, west - 3) * 0.24,
      );
  }
  if (area === 3 && east > 0 && z > -5) {
    const island = 1.24 - ((a - 18) / 3.5) ** 2 - ((b - 2) / 3.45) ** 2;
    level = Math.max(island, Math.min(level, 0.54 - east * 0.78));
    if (Math.abs(z - 2) < 1.2 && x > 15) level = Math.min(0.58, level);
  }
  if (area >= 0) {
    // Keep the elevated rail clear and maintain the underwater approach at both ends.
    level = Math.min(
      level,
      0.71 + Math.max(0, Math.abs(z + 6.92) - 0.59) * 1.8,
    );
    if (z > 6.4 && z < 9.5)
      level = Math.min(
        level,
        -0.66 + Math.max(0, Math.abs(z - 7.95) - 0.89) * 1.28,
      );
  }
  if (x > -17.6 && x < 5.65 && z < -7.54 && z > -13.9)
    level = Math.min(level, 0.44);
  if (Math.abs(x) < 8.38 && Math.abs(z) < 6.37) level = Math.min(level, 0.38);
  return Math.max(-1.5, level);
}

export const bridgeHeight = (x: number) =>
  -0.025 +
  0.54 * Math.sin(Math.PI * Math.max(0, Math.min(1, (x - 8.22) / 9.96)));

export type WardPose = { readonly x: number; readonly z: number; readonly yaw: number };

export const WARD_POSES: readonly [WardPose, WardPose, WardPose, WardPose] = [
  { x: -26, z: -1, yaw: 0.44 },  // 0 旧港：西山岩湾老母港（面朝东南内湾）
  { x: -1, z: -21, yaw: -0.16 }, // 1 学园湾：北湾清河入海口学城（面朝南偏西内湾）
  { x: 0, z: 19, yaw: 0.20 },    // 2 南岸：南湾金沙半岛沙咀（抱海浅滩与内湾）
  { x: 29, z: 2, yaw: -0.44 },   // 3 东堤：东海外海切角填海人工岛（跨海斜拉桥相连）
];

export const WARD_X = [-26, -1, 0, 29] as const;

export function wardToWorld(w: number, lx: number, lz: number): [number, number] {
  const p = WARD_POSES[w] ?? WARD_POSES[0];
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
}

export function worldToWard(w: number, wx: number, wz: number): [number, number] {
  const p = WARD_POSES[w] ?? WARD_POSES[0];
  const dx = wx - p.x,
    dz = wz - p.z;
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

export function nearestWard(x: number, z = 0): 0 | 1 | 2 | 3 {
  let best = 0,
    bestD = Infinity;
  for (let w = 0; w < 4; w++) {
    const d = Math.hypot(x - WARD_POSES[w].x, z - WARD_POSES[w].z);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best as 0 | 1 | 2 | 3;
}

const rStart = wardToWorld(0, -15.6, -6.92);
const rExit = wardToWorld(0, 9.2, -6.92);
export const CITY_RAIL_POINTS: readonly [number, number, number][] = [
  [rStart[0], 0.86, rStart[1]],
  [rExit[0], 0.86, rExit[1]],
  [-14.2, 0.86, -16.5],
  [-11.2, 0.86, -26.5],
  [-4.2, 0.86, -37.2],
  [8.5, 0.86, -38.8],
];

// Diagonal Cross-Sea Cable-Stayed Bridge endpoints: NE Mainland Cape -> 东堤 NW Landing
export const BAY_CAPE: readonly [number, number] = [10.5, -12.5];
export const ISLAND_LANDING: readonly [number, number] = wardToWorld(3, -7.8, -4.8);

function ss(e0: number, e1: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function ellipseBlob(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  h: number,
) {
  const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
  if (d >= 1.25) return -1.5;
  return h * (1 - d * 0.8);
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax,
    dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function elevationCity(x: number, z: number): number {
  // Organic domain warp for natural coastlines & ridgelines
  const wx = x + 0.85 * Math.sin(z * 0.14 + x * 0.08) + 0.35 * Math.cos(z * 0.37 - x * 0.21);
  const wz = z + 0.85 * Math.cos(x * 0.13 - z * 0.09) + 0.32 * Math.sin(x * 0.31 + z * 0.29);
  const ridgeHarm =
    0.34 * Math.sin(wx * 0.19 + wz * 0.11) +
    0.22 * Math.cos(wx * 0.33 - wz * 0.27) +
    0.12 * Math.sin(wx * 0.58 + 0.7);

  let level = -1.35;

  // 1. Western Mountain Massif (西山) behind & west of 旧港
  level = Math.max(level, ellipseBlob(wx, wz, -39.5, -1.5, 13.5, 18.5, 3.8 + ridgeHarm * 1.6));
  level = Math.max(level, ellipseBlob(wx, wz, -33.0, -17.5, 13.0, 11.5, 3.2 + ridgeHarm * 1.3));
  level = Math.max(level, ellipseBlob(wx, wz, -21.5, -29.5, 14.0, 10.0, 2.3 + ridgeHarm * 0.9));

  // Old Port signal bluff — sculpted rocky crag ridge peaking > 4.2 at wardToWorld(0, -12.55, 1.31)
  const [sbx, sbz] = wardToWorld(0, -12.55, 1.31);
  const bluffD = ((x - sbx) / 6.2) ** 2 + ((z - sbz) / 7.8) ** 2;
  if (bluffD < 1.35) {
    const crag = 0.42 * ridgeHarm + 0.24 * Math.sin(x * 0.7 + z * 0.5) + 0.14 * Math.cos(x * 1.1 - z * 0.9);
    const bluffPeak = 4.65 * Math.exp(-bluffD * 1.15) + crag * (1 - ss(0.15, 1.3, bluffD));
    level = Math.max(level, bluffPeak);
  }

  // 2. Northern Valley Hills behind 学园湾 & Northeast Bridgehead Cape
  level = Math.max(level, ellipseBlob(wx, wz, -2.5, -35.5, 22.0, 10.5, 2.75 + ridgeHarm * 1.1));
  level = Math.max(level, ellipseBlob(wx, wz, 13.5, -26.0, 11.5, 10.5, 1.85 + ridgeHarm * 0.6));
  // NE Mainland Cape launching the Diagonal Cross-Sea Bridge at (+10.5, -12.5)
  level = Math.max(level, ellipseBlob(x, z, BAY_CAPE[0], BAY_CAPE[1], 5.6, 5.0, 1.02 + ridgeHarm * 0.25));
  level = Math.max(level, ellipseBlob(x, z, 11.8, -19.0, 6.2, 7.0, 1.15 + ridgeHarm * 0.3));

  // 3. West-Bay Crescent Peninsula Neck linking 旧港 headland around SW bay into 南岸
  const dNeck = Math.min(
    distToSeg(x, z, -30.5, 7.5, -26.5, 14.5),
    distToSeg(x, z, -26.5, 14.5, -17.5, 18.2),
    distToSeg(x, z, -17.5, 18.2, -7.8, 20.5),
  );
  if (dNeck < 7.8) {
    const neckH = 0.92 + 0.26 * ridgeHarm - (dNeck / 6.2) ** 2 * 1.65;
    level = Math.max(level, neckH);
  }
  // SW & South coastal garden knolls around 南岸
  level = Math.max(level, ellipseBlob(wx, wz, -15.0, 22.5, 11.0, 7.5, 1.1 + ridgeHarm * 0.3));
  level = Math.max(level, ellipseBlob(wx, wz, -1.5, 11.5, 11.5, 6.5, 0.72 + ridgeHarm * 0.2));

  // Outer coastal headland hills framing 南岸 bay edges softly
  level = Math.max(level, ellipseBlob(wx, wz, -6.5, 29.0, 8.5, 5.2, 0.75 + ridgeHarm * 0.2));

  // 4. Carve Winding Qinghe River Gorge (清河) from NW hills through 学园湾 west edge into central bay
  const [rlx, rlz] = worldToWard(1, x, z);
  if (rlz > -22 && rlz < 11) {
    const rCenter = riverX(Math.max(-10, Math.min(8, rlz))) + (rlz < -10 ? (rlz + 10) * 0.32 : 0);
    const rHalf = riverWidth(Math.max(-7, Math.min(7, rlz))) * 1.12;
    const bank = Math.abs(rlx - rCenter);
    if (bank < rHalf + 2.2) {
      const carved = -1.05 + ss(rHalf * 0.55, rHalf + 2.2, bank) * 2.2;
      level = Math.min(level, carved);
    }
  }
  // Carve upper river continuation up toward z = -43
  if (z < -26) {
    const rxUpper = -14.8 + Math.sin(z * 0.22) * 1.8;
    const bankU = Math.abs(x - rxUpper);
    if (bankU < 3.6) level = Math.min(level, -0.95 + ss(1.4, 3.6, bankU) * 1.9);
  }

  // 5. Carve Central Harbor Bay & Harbor Mouth Channel (deep turquoise inner sea)
  const bayEll = ((x + 3.0) / 14.2) ** 2 + ((z + 0.5) / 12.2) ** 2;
  if (bayEll < 1.32) {
    level = Math.min(level, -1.25 + ss(0.55, 1.32, bayEll) * 2.2);
  }
  // Open harbor mouth between 南岸 and 东堤
  const mouthEll = ((x - 14.5) / 11.5) ** 2 + ((z - 12.0) / 10.5) ** 2;
  if (mouthEll < 1.25) {
    level = Math.min(level, -1.28 + ss(0.65, 1.25, mouthEll) * 2.2);
  }

  // 6. Keep Eastern Sea Strait completely clear around 3 · 东堤 (true 360° offshore island!)
  const [l3x, l3z] = worldToWard(3, x, z);
  const straitDist = Math.hypot((x - 19.0) / 6.0, (z + 6.8) / 9.2);
  if (straitDist < 1.2) {
    level = Math.min(level, -1.22 + ss(0.62, 1.2, straitDist) * 2.2);
  }
  // Sculpt 东堤 wind-farm outer reef islet at local (17.8, 1.8) while keeping bridge strait (12, 2) underwater
  const windIslet = 1.15 - ((l3x - 17.8) / 3.4) ** 2 - ((l3z - 1.8) / 3.3) ** 2;
  if (windIslet > -0.6) level = Math.max(level, windIslet);
  // Keep bridge deck corridor & terminal apron strictly below y = -0.09 (h <= 0.54) so cables/road never bury in grass!
  if (l3x > 15.2 && l3x < 20.6 && Math.abs(l3z - 2.0) < 2.2) {
    const capFade = ss(15.2, 16.0, l3x) * (1 - ss(19.9, 20.6, l3x)) * (1 - ss(1.35, 2.2, Math.abs(l3z - 2.0)));
    const bridgeFloor = -0.78 + ss(16.6, 18.0, l3x) * 1.2;
    level = level + (Math.min(level, bridgeFloor) - level) * capFade;
  }

  // 7. South Shore Golden Crescent Spit (南岸金沙沙咀) sloping gently east into the harbor mouth
  const [l2x, l2z] = worldToWard(2, x, z);
  if (l2x > 7.8 && l2x < 15.2 && l2z > -5.6 && l2z < 6.8) {
    const spit = beachLevel(l2x, l2z);
    const fadeZ = ss(-5.6, -3.2, l2z) * (1 - ss(4.5, 6.8, l2z));
    const fadeX = 1 - ss(12.2, 15.2, l2x);
    level = level * (1 - fadeZ * fadeX) + spit * fadeZ * fadeX;
  }

  // 8. Per-ward rotated pads, distinct backdrops, quays & berths
  for (let a = 0; a < 4; a++) {
    const [lx, lz] = worldToWard(a, x, z);
    // Distinct backdrop landform platforms per ward
    if (a === 0) {
      // L-shaped mountain-foot old-town terraces behind north & west edges with soft outer feather
      if (lx > -15.4 && lx < 8.2 && lz < -6.3 && lz > -14.4) {
        const wN = ss(-15.4, -12.8, lx) * (1 - ss(-14.4, -12.0, lz));
        const clampedN = lz > -7.8 ? 0.34 : Math.min(Math.max(level, 0.36), 0.78);
        level = lz > -7.8 ? 0.34 : level + (clampedN - level) * (1 - wN * 0.55) * ss(-15.4, -12.8, lx);
      }
      if (lx < -8.3 && lx > -15.2 && lz >= -7.8 && lz < 5.6) {
        const bluffFade = ss(3.4, 5.2, Math.hypot(lx + 12.55, lz - 1.31));
        if (bluffFade > 0.01) {
          const wW = ss(-15.2, -12.6, lx) * bluffFade;
          const clampedW = Math.min(Math.max(level, 0.42), 1.45);
          level = level + (clampedW - level) * wW;
        }
      }
      // Old Port lighthouse rocky headland islet
      const lhD = Math.hypot(lx + 2.6, lz - 10.65);
      if (lhD < 2.35) {
        level = Math.max(level, 0.36 * (1 - ss(0.75, 2.35, lhD)) - 0.85 * ss(0.75, 2.35, lhD));
      }
    } else if (a === 1) {
      // Semicircular campus amphitheater lawn north of botanical canal
      const rCamp = Math.hypot(lx, lz + 6.6);
      if (lz < -6.2 && rCamp < 10.8) {
        level = 0.34 + 0.08 * ss(7.5, 10.8, rCamp);
      }
    } else if (a === 2) {
      // Gentle coastal garden knolls north of banyan walk
      if (lx > -11.4 && lx < 8.4 && lz < -6.2 && lz > -13.4) {
        level = Math.min(Math.max(level, 0.34), 0.56);
      }
    } else if (a === 3) {
      // Compact chamfered offshore caisson platform — drops sharply into deep open sea on all sides!
      const inCaisson = Math.abs(lx) < 7.6 && lz > -11.4 && lz < -6.2 && Math.abs(lx) + Math.abs(lz + 8.8) < 10.4;
      const inNWLanding = lx > -9.6 && lx < -6.2 && lz > -6.5 && lz < -3.0;
      const inEastBridge = lx > 8.1 && lx < 16.5 && Math.abs(lz - 2.0) < 1.5;
      if (inCaisson || inNWLanding) {
        level = 0.34;
      } else if (
        Math.abs(lx) < 16.5 &&
        lz > -18.5 &&
        lz < 12.5 &&
        !inEastBridge &&
        !(l3x > 14.4 && Math.abs(l3z - 1.8) < 3.6) &&
        (lz < -11.8 || Math.abs(lx) > 8.9)
      ) {
        level = Math.min(level, -1.12);
      }
      if (inEastBridge && lx < 14.5) level = Math.min(level, -0.78);
    }

    // Playable 4×3 pad flat & dry at 0.34
    if (Math.abs(lx) < 8.46 && Math.abs(lz) < 6.44) {
      level = 0.34;
    }
    // Deep cargo berth along each ward's waterfront quay (+Z)
    if (lx > -9.0 && lx < 9.0 && lz > 6.52 && lz < 10.45) {
      const keepLH = a === 0 && Math.hypot(lx + 2.6, lz - 10.65) < 1.85;
      if (!keepLH) level = Math.min(level, -0.92);
    }
  }

  // Smooth ocean drop-off along all 4 map borders (zero cliff cutoffs!)
  const edgeMask =
    ss(-54.5, -46.0, x) *
    (1 - ss(46.0, 54.5, x)) *
    ss(-46.5, -38.5, z) *
    (1 - ss(38.0, 45.5, z));
  level = -1.35 + (level + 1.35) * edgeMask;

  return Math.max(-1.5, level);
}
