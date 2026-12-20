import type * as T from "three";
import { Model, cream, ink, coral, glass, amber, mint } from "./models";
import { elevation, bridgeHeight } from "./relief.ts";

// Decorative transport uses the same instanced palette as the playable blocks.
export function coastalStructures(area: number, m: Model, land: T.Mesh) {
  const p = m.part.bind(m);
  const beam = (
    x: number,
    y: number,
    u: number,
    v: number,
    z: number,
    w: number,
    c: number,
    depth = w,
  ) => {
    p(
      (x + u) / 2,
      (y + v) / 2,
      z,
      Math.hypot(u - x, v - y),
      w,
      depth,
      c,
      0,
      0,
      0,
      Math.atan2(v - y, u - x),
    );
  };
  if (area === 0) {
    // A mountain signal station on a stone plinth with an exposed beacon cage.
    const x = -12.55,
      z = 1.31,
      h = elevation(x, z, area) - 0.5;
    p(x, h - 0.46, z, 1.46, 0.95, 1.34, 0xa59a83, 2);
    p(x, h + 0.19, z, 0.74, 0.45, 0.72, cream, 1);
    p(x, h + 0.46, z, 0.86, 0.13, 0.83, coral, 1);
    for (const side of [-1, 1])
      beam(x + 0.31 * side, h + 0.5, x, h + 1.75, z, 0.056, ink);
    for (let j = 0; j < 4; j++)
      p(x, h + 0.7 + j * 0.24, z, 0.62 - 0.11 * j, 0.038, 0.042, cream);
    p(x, h + 1.78, z, 0.14, 0.16, 0.14, 0xff6e37, 12);
  }
  if (area === 1) {
    // Footbridge follows a shallow arch. Divide by equal horizontal spans so rails meet.
    const deck = (x: number) =>
      0.03 + 0.54 * Math.sin((Math.PI * (x + 14.35)) / 6.1);
    for (let j = 0; j < 26; j++) {
      const a = -14.35 + (6.1 * j) / 26,
        b = a + 6.1 / 26;
      const u = deck(a),
        v = deck(b);
      beam(a, u, b, v, 2, 0.088, j % 2 ? 0xbf7954 : 0xd89763, 0.69);
      for (const z of [1.68, 2.32]) {
        beam(a, u - 0.1, b, v - 0.1, z, 0.13, coral);
        beam(a, u + 0.28, b, v + 0.28, z, 0.046, coral);
        p(a, u + 0.145, z, 0.035, 0.29, 0.04, cream);
        if (j % 5 === 0) p(a, u + 0.33, z, 0.082, 0.087, 0.08, 0xffc373, 12);
      }
    }
    for (const x of [-14, -12.8, -9.8, -8.58])
      p(x, (deck(x) - 1.22) / 2, 2, 0.24, deck(x) + 1.12, 0.74, ink, 1);
  }
  if (area === 2) {
    // Tide-line umbrellas, recliners and dune grass follow the sand rather than a flat plane.
    for (const [i, z] of [-2.3, -1.25, 0.08, 1.38, 2.54, 3.65, 4.4].entries()) {
      const x = 9.72 - 0.25 * Math.sin(z * 1.8),
        y = elevation(x, z, area) - 0.63;
      if (y < -0.49) continue;
      p(x, y + 0.34, z, 0.035, 0.69, 0.035, 0x965b36, 2);
      p(x, y + 0.67, z, 0.8, 0.22, 0.8, i % 2 ? coral : mint, 4);
      p(x, y + 0.77, z, 0.33, 0.073, 0.33, cream, 4);
      for (const s of [-1, 1]) {
        const z1 = z + s * 0.19,
          y1 = elevation(x + 0.35, z1, area) - 0.63;
        p(x + 0.35, y1 + 0.066, z1, 0.58, 0.085, 0.22, cream, 1, 0, 0, -0.12);
        p(
          x + 0.19,
          y1 + 0.166,
          z1,
          0.22,
          0.046,
          0.23,
          i % 2 ? amber : mint,
          0,
          0,
          0,
          -0.58,
        );
      }
    }
    for (let j = 0; j < 38; j++) {
      const z = -3 + j * 0.216,
        x = 8.59 + 0.13 * Math.cos(z * 4),
        y = elevation(x, z, area) - 0.63;
      if (y < -0.33) continue;
      for (let q = 0; q < 4; q++)
        p(
          x + q * 0.037,
          y + 0.09,
          z,
          0.041,
          0.26,
          0.045,
          q % 2 ? 0x8cb05d : 0x6aa578,
          0,
          0.4 * Math.sin(j),
          0,
          (q - 2) * 0.28,
        );
    }
  }
  if (area !== 3) return () => {};
  const red = 0xd75638;
  const start = 8.22,
    end = 18.18;
  for (let j = 0; j < 40; j++) {
    const x = start + (j * (end - start)) / 40,
      u = x + (end - start) / 40;
    const y = bridgeHeight(x),
      v = bridgeHeight(u);
    beam(x, y - 0.085, u, v - 0.085, 2, 0.16, 0x566778, 1.09);
    if (j % 2 === 0) beam(x, y, u, v, 2, 0.018, cream, 0.034);
    for (const z of [1.48, 2.52]) {
      beam(x, y - 0.062, u, v - 0.062, z, 0.185, cream, 0.09);
      beam(x, y + 0.097, u, v + 0.097, z, 0.034, red);
      p(x, y + 0.046, z, 0.022, 0.11, 0.023, ink);
      if (j % 4 === 1) p(x, y + 0.145, z, 0.069, 0.057, 0.069, 0xffc566, 12);
    }
  }
  for (const x of [10.49, 15.91]) {
    const y = bridgeHeight(x);
    p(x, -0.39, 2, 0.87, 0.54, 1.9, ink, 1);
    p(x, -0.1, 2, 0.73, 0.25, 1.74, cream, 1);
    for (const z of [1.35, 2.65]) {
      p(x, 1.63, z, 0.21, 3.33, 0.195, red, 1);
      p(x, 3.38, z, 0.155, 0.22, 0.16, cream, 1);
      p(x, 3.53, z, 0.095, 0.12, 0.095, 0xff673e, 12);
      for (const side of [-1, 1])
        for (let k = 1; k <= 6; k++) {
          const anchor = x + side * k * (side * (x - 13.2) > 0 ? 0.35 : 0.428);
          beam(
            x,
            2.22 + k * 0.165,
            anchor,
            bridgeHeight(anchor),
            z,
            0.026,
            0xffedc4,
          );
        }
    }
    for (const h of [y - 0.15, 2.53, 3.11])
      p(x, h, 2, 0.18, 0.135, 1.41, red, 1);
  }
  // Terminal and the island-side shelter.
  p(18.8, -0.31, 2, 1.6, 0.57, 1.56, 0x66818b, 1);
  p(19.25, 0.31, 2, 0.48, 0.68, 1.24, glass, 1);
  p(19.02, 0.69, 2, 1.12, 0.1, 1.4, cream, 1);
  const shuttles = [coral, mint].map((col) => {
    const bus = new Model();
    bus.part(0, 0.14, 0, 0.67, 0.22, 0.25, col, 1);
    bus.part(0, 0.215, 0, 0.66, 0.126, 0.254, ink, 1);
    bus.part(0, 0.288, 0, 0.64, 0.055, 0.26, cream, 1);
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++)
        bus.part(
          j * 0.115,
          0.22,
          side * 0.13,
          0.084,
          0.069,
          0.01,
          0xffca82,
          10,
        );
      for (const x of [-0.21, 0.21])
        bus.part(x, 0.057, side * 0.115, 0.11, 0.06, 0.11, ink, 2, Math.PI / 2);
    }
    const obj = bus.finish();
    land.add(obj);
    return obj;
  });
  return (t: number, closed = false) => {
    for (let i = 0; i < 2; i++) {
      shuttles[i].visible = !closed;
      const phase = (t * 0.089 + i * 0.5) % 1;
      const a = phase * Math.PI * 2;
      const x = 13.25 - 4.72 * Math.cos(a),
        z = 2 + 0.235 * Math.tanh(6 * Math.sin(a));
      const dx = 4.72 * Math.sin(a),
        dz = (1.41 * Math.cos(a)) / Math.cosh(6 * Math.sin(a)) ** 2;
      const bus = shuttles[i];
      bus.position.set(x, bridgeHeight(x) + 0.011, z);
      bus.rotation.set(
        0,
        -Math.atan2(dz, dx),
        (Math.atan((bridgeHeight(x + 0.05) - bridgeHeight(x - 0.05)) * 10) *
          dx) /
          Math.hypot(dx, dz),
        "YXZ",
      );
    }
  };
}
