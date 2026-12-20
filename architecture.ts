// All structures use the existing instanced model batches and light-responsive windows.
import type { Model } from "./models";
const ivory = 0xf3ebdd,
  slate = 0x344e60,
  blue = 0x416e7e,
  brick = 0xb7583d,
  copper = 0x3c9189,
  honey = 0xecab59,
  leaves = 0x6aa578;
export const accents = [brick, copper, 0xe88767, 0x448eb1];
function warehouse(m: Model, x: number, z: number, floors: number) {
  const p = m.part.bind(m),
    h = 0.48 * floors + 0.25;
  p(x, h / 2, z, 1.42, h, 1.79, brick, 1);
  for (let j = 0; j < floors; j++) {
    const y = 0.34 + j * 0.48;
    for (let n = -1; n <= 1; n++) {
      p(x + 0.42 * n, y, z + 0.9, 0.3, 0.34, 0.05, ivory);
      p(x + 0.42 * n, y, z + 0.93, 0.22, 0.26, 0.03, blue);
      p(x + 0.42 * n, y, z + 0.95, 0.15, 0.17, 0.02, 0xffcc85, 50);
    }
    for (let i = -2; i <= 2; i++) {
      p(x + 0.71, y, z + i * 0.33, 0.05, 0.32, 0.23, ivory);
      p(x + 0.743, y, z + i * 0.33, 0.025, 0.25, 0.16, blue);
      p(x + 0.76, y, z + i * 0.33, 0.012, 0.17, 0.12, 0xffbf69, 50);
    }
    p(x, y + 0.22, z, 1.49, 0.058, 1.86, ivory);
  }
  for (const d of [-1, 1]) {
    p(
      x + d * 0.39,
      h + 0.12,
      z,
      0.88,
      0.12,
      2.01,
      0x803f37,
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
        0xde7652,
        0,
        0,
        0,
        -d * 0.41,
      );
  }
  p(x, h + 0.32, z, 0.12, 0.1, 2.06, honey, 1);
  p(x - 0.44, h + 0.28, z - 0.51, 0.22, 0.72, 0.27, brick);
  p(x - 0.44, h + 0.65, z - 0.51, 0.28, 0.08, 0.32, ivory);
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
    for (let n = 0; n < 8; n++)
      p(
        0,
        0.095,
        -1.17 + n * 0.327,
        2.85,
        0.07,
        0.311,
        n % 2 ? 0xb07950 : 0xc48a5e,
      );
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
    // Garden allotments with lime-washed retaining walls and flowering trees.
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
          [0xf7b4b0, 0xffd279, 0xfff4d7][(n + j) % 3],
          3,
        );
      for (const x of [-0.92, 0.76]) {
        p(x, h + 0.39, z, 0.095, 0.75, 0.095, 0x865345, 2);
        for (let q = 0; q < 5; q++)
          p(
            x + 0.22 * Math.sin(q * 1.27),
            h + 0.83 + 0.12 * Math.sin(q * 4),
            z + 0.21 * Math.cos(q * 1.27),
            0.61,
            0.51,
            0.57,
            q % 2 ? 0xf8bdd0 : 0xe58e93,
            7,
          );
      }
    }
  } else {
    for (let n = 0; n < 3; n++) {
      const z = -0.91 + n * 0.92;
      for (const x of [-1, 1]) p(x, 0.31, z, 0.08, 0.52, 0.08, slate);
      p(0, 0.57, z, 2.71, 0.09, 0.84, ivory, 0, 0.37);
      for (let j = -3; j <= 3; j++)
        p(j * 0.375, 0.63, z, 0.35, 0.035, 0.783, blue, 0, 0.37);
      p(0, 0.66, z, 2.59, 0.02, 0.022, ivory);
    }
  }
  for (const a of [-1, 1]) m.tree(a * 1.43, -1.36, 0.62 + (id % 3) * 0.16);
}
