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

export const WARD_X = [-36, -12, 12, 36] as const;

export function nearestWard(x: number): 0 | 1 | 2 | 3 {
  return x < -24 ? 0 : x < 0 ? 1 : x < 24 ? 2 : 3;
}

function ss(e0: number, e1: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function elevationCity(x: number, z: number): number {
  const h0 = elevation(x - WARD_X[0], z, 0);
  const h1 = elevation(x - WARD_X[1], z, 1);
  const h2 = elevation(x - WARD_X[2], z, 2);
  const h3 = elevation(x - WARD_X[3], z, 3);
  const t01 = ss(-27.4, -25.8, x);
  const t12 = ss(-2.6, 2.6, x);
  const t23 = ss(26.2, 27.8, x);
  let level = h0 * (1 - t01) + h1 * t01;
  level = level * (1 - t12) + h2 * t12;
  level = level * (1 - t23) + h3 * t23;
  // Continuous organic northern inland foothill belt behind all 4 wards (tapers softly before z=-22)
  if (z < -13.2 && x > -62 && x < 58) {
    const northRise = ss(-13.2, -16.2, z);
    const northFade = 1 - ss(-18.2, -21.6, z);
    const edgeFade = ss(-62, -52, x) * (1 - ss(48, 58, x));
    const ridgeWave =
      1.15 +
      0.55 * Math.sin(x * 0.14 + 0.4) +
      0.32 * Math.cos(x * 0.29 - z * 0.18) +
      0.18 * Math.sin(x * 0.53);
    const hill = -0.35 + (ridgeWave + 0.35) * northRise * northFade * edgeFade;
    if (northRise * northFade * edgeFade > 0.01) {
      level = Math.max(level, hill);
    }
  }
  // Unified elevated rail clearance & southern shipping channel
  level = Math.min(
    level,
    0.71 + Math.max(0, Math.abs(z + 6.92) - 0.59) * 1.8,
  );
  if (z > 6.4 && z < 9.5) {
    level = Math.min(
      level,
      -0.66 + Math.max(0, Math.abs(z - 7.95) - 0.89) * 1.28,
    );
  }
  for (let a = 0; a < 4; a++) {
    const lx = x - WARD_X[a];
    if (lx > -17.6 && lx < 5.65 && z < -7.54 && z > -13.9) {
      level = Math.min(level, 0.44);
    }
    if (Math.abs(lx) < 8.38 && Math.abs(z) < 6.37) {
      level = Math.min(level, 0.38);
    }
  }
  return Math.max(-1.5, level);
}
