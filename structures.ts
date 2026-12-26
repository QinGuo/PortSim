import * as T from "three";
import { Model, cream, ink, coral, glass, amber, mint } from "./models";
import { createFerryCraft, isCraftReady } from "./craft";
import { getShopAssetMode } from "./shop";
import {
  elevation,
  elevationCity,
  bridgeHeight,
  CITY_RAIL_POINTS,
  BAY_CAPE,
  ISLAND_LANDING,
  wardToWorld,
  type WardPose,
} from "./relief.ts";

// Decorative transport uses the same instanced palette as the playable blocks.
export function coastalStructures(area: number, m: Model, land: T.Mesh, pose?: WardPose) {
  const ox = pose ? pose.x : 0;
  const oz = pose ? pose.z : 0;
  const pyaw = pose ? pose.yaw : 0;
  const cos = pose ? Math.cos(pyaw) : 1;
  const sin = pose ? Math.sin(pyaw) : 0;
  const pRaw = m.part.bind(m);
  const p = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    shape = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) =>
    pRaw(
      ox + x * cos + z * sin,
      y,
      oz - x * sin + z * cos,
      w,
      h,
      d,
      color,
      shape,
      rx,
      ry + pyaw,
      rz,
    );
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
    // A mountain signal station anchored deep into basalt crags & coastal pines (zero floating disc!).
    const x = -12.55,
      z = 1.31;
    const [wx, wz] = pose ? wardToWorld(0, x, z) : [x, z];
    const h = (pose ? elevationCity(wx, wz) : elevation(x, z, area)) - 0.5;
    p(x, h - 0.68, z, 1.56, 1.42, 1.44, 0x7b7064, 2);
    p(x, h - 0.02, z, 1.38, 0.16, 1.28, 0xb8a389, 2);
    // Flanking sculpted basalt rock outcrops & clinging slope pines grounding the bluff
    for (const [rx, rz, rw, rh, rd] of [
      [0.86, 0.54, 0.82, 0.72, 0.68],
      [-0.78, 0.62, 0.76, 0.64, 0.64],
      [0.72, -0.68, 0.88, 0.76, 0.72],
      [-0.86, -0.44, 0.72, 0.58, 0.68],
    ] as const) {
      p(x + rx, h - 0.52, z + rz, rw, rh, rd, 0x5d5752, 8, 0.12, rx * 2.1);
    }
    for (const [px, pz, ps] of [
      [1.38, 1.12, 0.92],
      [-1.42, 1.05, 0.84],
      [1.56, -0.58, 0.88],
      [-1.18, -1.28, 0.96],
    ] as const) {
      p(x + px, h - 0.42, z + pz, 0.12 * ps, 0.46 * ps, 0.12 * ps, 0x6c432b, 2);
      p(x + px, h - 0.08 + 0.12 * ps, z + pz, 0.62 * ps, 0.98 * ps, 0.62 * ps, 0x387861, 4);
    }
    p(x, h + 0.24, z, 0.74, 0.45, 0.72, cream, 1);
    p(x, h + 0.51, z, 0.86, 0.13, 0.83, coral, 1);
    for (const side of [-1, 1])
      beam(x + 0.31 * side, h + 0.55, x, h + 1.80, z, 0.056, ink);
    for (let j = 0; j < 4; j++)
      p(x, h + 0.75 + j * 0.24, z, 0.62 - 0.11 * j, 0.038, 0.042, cream);
    p(x, h + 1.83, z, 0.14, 0.16, 0.14, 0xff6e37, 12);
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
  // Terminal landing terrace, seawall abutment & column-supported glass shelter.
  p(19.04, -0.36, 2, 2.02, 0.72, 2.08, 0x5d727d, 1);
  p(19.04, 0.01, 2, 1.94, 0.08, 1.98, cream, 1);
  p(18.20, -0.26, 2, 0.36, 0.56, 1.62, 0x4b5c69, 1);
  p(19.28, 0.36, 2, 0.58, 0.62, 1.24, glass, 1);
  p(19.28, 0.36, 2, 0.62, 0.62, 0.05, ink, 1);
  for (const sx of [18.62, 19.48]) {
    for (const sz of [1.38, 2.62]) {
      p(sx, 0.36, sz, 0.065, 0.66, 0.065, ink, 2);
    }
  }
  p(19.06, 0.70, 2, 1.22, 0.09, 1.48, cream, 1);
  p(19.06, 0.66, 2, 1.06, 0.04, 1.24, 0xffd078, 10);
  p(19.06, 0.16, 2, 0.22, 0.12, 0.86, 0xb8844c, 1);
  p(18.72, 0.10, 1.26, 0.06, 0.42, 0.06, ink, 2);
  p(18.72, 0.34, 1.26, 0.11, 0.12, 0.11, 0xffd278, 12);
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
      const x = 13.25 - 4.18 * Math.cos(a),
        z = 2 + 0.235 * Math.tanh(6 * Math.sin(a));
      const dx = 4.18 * Math.sin(a),
        dz = (1.41 * Math.cos(a)) / Math.cosh(6 * Math.sin(a)) ** 2;
      const bus = shuttles[i];
      bus.position.set(
        ox + x * cos + z * sin,
        bridgeHeight(x) + 0.011,
        oz - x * sin + z * cos,
      );
      bus.rotation.set(
        0,
        -Math.atan2(dz, dx) + pyaw,
        (Math.atan((bridgeHeight(x + 0.05) - bridgeHeight(x - 0.05)) * 10) *
          dx) /
          Math.hypot(dx, dz),
        "YXZ",
      );
    }
  };
}

// Curved bay railway, west-bay coastal parkway, diagonal cross-sea cable-stayed bridge & live ferry.
export function interWardConnectors(
  m: Model,
  land: T.Mesh,
): (t: number, closed?: boolean) => void {
  const p = m.part.bind(m);
  const seg = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    thick: number,
    depth: number,
    col: number,
    shape = 0,
  ) => {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az;
    const hLen = Math.hypot(dx, dz);
    const len = Math.hypot(hLen, dy);
    if (len < 1e-4) return;
    p(
      (ax + bx) * 0.5,
      (ay + by) * 0.5,
      (az + bz) * 0.5,
      len,
      thick,
      depth,
      col,
      shape,
      0,
      Math.atan2(-dz, dx),
      Math.atan2(dy, hLen),
    );
  };

  // 1. Curved Northern Rail Viaduct crossing Qinghe gorge to NE hillside tunnel portal
  const railCurve = new T.CatmullRomCurve3(
    CITY_RAIL_POINTS.slice(1).map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const railSegs = 28;
  for (let i = 0; i < railSegs; i++) {
    const u0 = i / railSegs;
    const u1 = (i + 1) / railSegs;
    const a = railCurve.getPoint(u0);
    const b = railCurve.getPoint(u1);
    const um = (u0 + u1) * 0.5;
    const pm = railCurve.getPoint(um);
    const tm = railCurve.getTangent(um);
    const nx = -tm.z,
      nz = tm.x;
    const ry = Math.atan2(-tm.z, tm.x);
    seg(a.x, 0.68, a.z, b.x, 0.68, b.z, 0.26, 0.72, i < 10 ? 0x344e60 : 0xeae1cf, 0);
    seg(a.x, 0.81, a.z, b.x, 0.81, b.z, 0.06, 0.48, 0x2b363f, 0);
    for (const rOff of [-0.14, 0.14]) {
      seg(
        a.x + nx * rOff,
        0.855,
        a.z + nz * rOff,
        b.x + nx * rOff,
        0.855,
        b.z + nz * rOff,
        0.032,
        0.04,
        0x859aa0,
        0,
      );
    }
    for (const pOff of [-0.31, 0.31]) {
      seg(
        a.x + nx * pOff,
        0.86,
        a.z + nz * pOff,
        b.x + nx * pOff,
        0.86,
        b.z + nz * pOff,
        0.09,
        0.07,
        i < 10 ? 0xb7583d : 0x3c9189,
        0,
      );
    }
    if (i % 2 === 1) {
      p(pm.x, -0.1, pm.z, 0.40, 1.56, 0.48, i < 10 ? 0xb7583d : cream, 1, 0, ry);
      p(pm.x, 0.52, pm.z, 0.58, 0.15, 0.68, cream, 1, 0, ry);
      p(pm.x, -0.72, pm.z, 0.64, 0.24, 0.72, 0x5c6b75, 1, 0, ry);
      p(pm.x + nx * 0.31, 0.96, pm.z + nz * 0.31, 0.11, 0.06, 0.06, 0xffd278, 10, 0, ry);
    }
  }
  // NE hillside tunnel portal collar at CITY_RAIL_POINTS[5]
  const tEnd = railCurve.getPoint(1);
  const tTan = railCurve.getTangent(1);
  const tRy = Math.atan2(-tTan.z, tTan.x);
  p(tEnd.x, 1.24, tEnd.z, 0.76, 1.42, 1.62, 0x6f7f78, 1, 0, tRy);
  p(tEnd.x, 1.98, tEnd.z, 0.88, 0.18, 1.78, cream, 1, 0, tRy);
  p(tEnd.x, 1.20, tEnd.z, 0.82, 0.82, 0.80, 0x1b222a, 1, 0, tRy);

  // 2. West-Bay Crescent Coastal Parkway (旧港 ⇄ 南岸 环湾西路)
  const [p0x, p0z] = wardToWorld(0, -8.2, 4.8);
  const [p3x, p3z] = wardToWorld(2, -8.3, 1.2);
  const parkCurve = new T.CatmullRomCurve3([
    new T.Vector3(p0x, 0.12, p0z),
    new T.Vector3(-25.8, 0.16, 14.2),
    new T.Vector3(-17.8, 0.20, 18.2),
    new T.Vector3(p3x, 0.12, p3z),
  ]);
  const parkSegs = 22;
  for (let i = 0; i < parkSegs; i++) {
    const u0 = i / parkSegs,
      u1 = (i + 1) / parkSegs;
    const a = parkCurve.getPoint(u0),
      b = parkCurve.getPoint(u1);
    const pm = parkCurve.getPoint((u0 + u1) * 0.5);
    const tm = parkCurve.getTangent((u0 + u1) * 0.5);
    const nx = -tm.z,
      nz = tm.x;
    const ry = Math.atan2(-tm.z, tm.x);
    seg(a.x, a.y - 0.34, a.z, b.x, b.y - 0.34, b.z, 0.72, 1.15, 0xa89278, 1);
    seg(a.x, a.y + 0.04, a.z, b.x, b.y + 0.04, b.z, 0.08, 1.05, 0xeae1cf, 1);
    for (const rOff of [-0.46, 0.46]) {
      seg(a.x + nx * rOff, a.y + 0.20, a.z + nz * rOff, b.x + nx * rOff, b.y + 0.20, b.z + nz * rOff, 0.05, 0.05, coral, 0);
    }
    if (i % 4 === 2) {
      p(pm.x + nx * 0.46, pm.y + 0.48, pm.z + nz * 0.46, 0.05, 0.56, 0.05, ink);
      p(pm.x + nx * 0.46, pm.y + 0.78, pm.z + nz * 0.46, 0.13, 0.14, 0.13, 0xffd278, 12);
    }
  }
  // Octagonal bay-view belvedere pavilion overlooking Central Harbor Bay (+ connecting spur deck)
  const bv = parkCurve.getPoint(0.55);
  const gx = bv.x + 0.6,
    gz = bv.z - 1.35;
  seg(bv.x, 0.16, bv.z, gx, 0.16, gz, 0.12, 0.92, 0xeae1cf, 1);
  seg(bv.x, 0.02, bv.z, gx, 0.02, gz, 0.42, 0.98, 0xa89278, 1);
  const spDx = gx - bv.x,
    spDz = gz - bv.z,
    spLen = Math.hypot(spDx, spDz) || 1;
  const spNx = (-spDz / spLen) * 0.44,
    spNz = (spDx / spLen) * 0.44;
  for (const sgn of [-1, 1]) {
    seg(bv.x + spNx * sgn, 0.30, bv.z + spNz * sgn, gx + spNx * sgn, 0.30, gz + spNz * sgn, 0.05, 0.05, coral, 0);
  }
  p(gx, 0.10, gz, 1.85, 0.62, 1.85, 0xcab393, 2);
  p(gx, 0.44, gz, 1.98, 0.08, 1.98, cream, 2);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI * 2) / 6;
    p(gx + Math.cos(a) * 0.72, 0.90, gz + Math.sin(a) * 0.72, 0.07, 0.92, 0.07, 0x8b5e4c, 2);
  }
  p(gx, 1.48, gz, 2.05, 0.46, 2.05, 0x3c9189, 4);
  p(gx, 1.76, gz, 0.18, 0.22, 0.18, amber, 2);

  // 3. Monumental Diagonal Cross-Sea Cable-Stayed Bridge (东北海岬 ⇄ 东堤人工岛)
  const bx0 = BAY_CAPE[0],
    bz0 = BAY_CAPE[1];
  const bx1 = ISLAND_LANDING[0],
    bz1 = ISLAND_LANDING[1];
  const bDx = bx1 - bx0,
    bDz = bz1 - bz0;
  const bLen = Math.hypot(bDx, bDz);
  const bUx = bDx / bLen,
    bUz = bDz / bLen;
  const bNx = -bUz,
    bNz = bUx;
  const bRy = Math.atan2(-bUz, bUx);
  const bDeckY = (u: number) => 0.18 + 1.18 * Math.sin(Math.PI * u);
  const bPt = (u: number, side = 0): [number, number] => [
    bx0 + bDx * u + bNx * side,
    bz0 + bDz * u + bNz * side,
  ];
  // Cape stone bridgehead plaza & approach gate
  p(bx0, -0.05, bz0, 2.8, 0.68, 2.8, 0x8b98a0, 1, 0, bRy);
  p(bx0, 0.32, bz0, 2.5, 0.10, 2.5, cream, 1, 0, bRy);
  const bSegs = 28;
  for (let i = 0; i < bSegs; i++) {
    const u0 = i / bSegs,
      u1 = (i + 1) / bSegs;
    const [ax, az] = bPt(u0),
      [bx, bz] = bPt(u1);
    const ya = bDeckY(u0),
      yb = bDeckY(u1);
    seg(ax, ya - 0.10, az, bx, yb - 0.10, bz, 0.20, 1.38, 0x4b5c69, 1);
    if (i % 2 === 0) seg(ax, ya + 0.01, az, bx, yb + 0.01, bz, 0.02, 0.05, cream, 0);
    for (const sOff of [-0.66, 0.66]) {
      const [ra0x, ra0z] = bPt(u0, sOff),
        [ra1x, ra1z] = bPt(u1, sOff);
      seg(ra0x, ya + 0.04, ra0z, ra1x, yb + 0.04, ra1z, 0.14, 0.09, cream, 0);
      seg(ra0x, ya + 0.18, ra0z, ra1x, yb + 0.18, ra1z, 0.045, 0.045, 0xd75638, 0);
      if (i % 4 === 1) {
        p(ra0x, ya + 0.26, ra0z, 0.08, 0.08, 0.08, 0xffd278, 12);
      }
    }
  }
  // Twin Crimson H-Frame Pylons & Fan Stay Cables
  for (const pu of [0.30, 0.70]) {
    const [px, pz] = bPt(pu);
    const py = bDeckY(pu);
    p(px, -0.45, pz, 1.15, 0.78, 2.35, 0x3b4954, 1, 0, bRy);
    p(px, -0.04, pz, 0.96, 0.24, 2.15, cream, 1, 0, bRy);
    for (const sOff of [-0.78, 0.78]) {
      const [lx, lz] = bPt(pu, sOff);
      p(lx, 2.08, lz, 0.26, 4.45, 0.24, 0xd75638, 1, 0, bRy);
      p(lx, 4.38, lz, 0.20, 0.24, 0.20, cream, 1, 0, bRy);
      p(lx, 4.56, lz, 0.12, 0.14, 0.12, 0xff673e, 12);
      for (const dir of [-1, 1]) {
        for (let k = 1; k <= 5; k++) {
          const au = Math.max(0.02, Math.min(0.98, pu + dir * k * 0.052));
          const [ax, az] = bPt(au, sOff * 0.85);
          seg(lx, 2.75 + k * 0.27, lz, ax, bDeckY(au) + 0.04, az, 0.028, 0.028, 0xffedc4, 0);
        }
      }
    }
    for (const cy of [py - 0.12, 3.05, 3.85]) {
      p(px, cy, pz, 0.22, 0.16, 1.66, 0xd75638, 1, 0, bRy);
    }
  }
  // Animated Cross-Sea Shuttle Coaches (sculpted wheels, windshields, lights, mirrors, AC pod)
  const crossShuttles = [coral, mint].map((col) => {
    const bus = new Model();
    bus.part(0, 0.14, 0, 0.72, 0.22, 0.26, col, 1);
    bus.part(0, 0.22, 0, 0.70, 0.12, 0.27, ink, 1);
    bus.part(0, 0.30, 0, 0.68, 0.055, 0.28, cream, 1);
    bus.part(0.02, 0.345, 0, 0.26, 0.045, 0.18, cream, 1);
    bus.part(0.355, 0.21, 0, 0.024, 0.12, 0.23, glass);
    bus.part(-0.355, 0.21, 0, 0.024, 0.11, 0.22, glass);
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++) bus.part(j * 0.12, 0.22, side * 0.14, 0.09, 0.07, 0.01, 0xffca82, 10);
      for (const wx of [-0.20, 0.20]) {
        bus.part(wx, 0.055, side * 0.132, 0.105, 0.036, 0.105, 0x1e2530, 2, Math.PI / 2);
      }
      bus.part(0.365, 0.10, side * 0.085, 0.018, 0.036, 0.048, 0xffe49c, 10);
      bus.part(-0.365, 0.10, side * 0.085, 0.018, 0.036, 0.048, 0xff4e3b, 10);
      bus.part(0.30, 0.22, side * 0.156, 0.024, 0.036, 0.036, ink);
    }
    const obj = bus.finish();
    land.add(obj);
    return obj;
  });

  // 4. Live Cross-Bay Passenger Ferry cruising Central Harbor Bay
  const ferryCurve = new T.CatmullRomCurve3(
    [
      new T.Vector3(-3.5, -0.58, -11.5),
      new T.Vector3(-15.5, -0.58, 0.5),
      new T.Vector3(-3.5, -0.58, 9.8),
      new T.Vector3(8.5, -0.58, -1.5),
    ],
    true,
  );
  const fm = new Model();
  fm.part(0, 0.05, 0, 1.68, 0.16, 0.66, ink, 1);
  fm.part(0.84, 0.08, 0, 0.44, 0.16, 0.46, ink, 1, 0, Math.PI / 4);
  fm.part(0, 0.01, 0, 1.62, 0.08, 0.62, coral, 1);
  fm.part(-0.08, 0.28, 0, 1.24, 0.34, 0.56, cream, 1);
  fm.part(-0.08, 0.30, 0, 1.06, 0.14, 0.59, 0xffe092, 10);
  fm.part(-0.14, 0.54, 0, 0.86, 0.24, 0.46, cream, 1);
  fm.part(-0.14, 0.56, 0, 0.68, 0.10, 0.49, glass, 1);
  fm.part(-0.14, 0.69, 0, 0.90, 0.06, 0.50, mint, 1);
  fm.part(-0.42, 0.86, 0, 0.16, 0.30, 0.16, coral, 2);
  fm.part(0.18, 0.84, 0, 0.05, 0.30, 0.05, ink, 2);
  fm.part(0.18, 1.01, 0, 0.08, 0.08, 0.08, amber, 12);
  const legacyFerry = fm.finish();
  const ferry = new T.Group();
  ferry.add(legacyFerry);
  let hdFerry: T.Group | null = null;
  const ferryWakeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform float clock;
    void main(){
      float u = 1. - v.x;
      float y = (v.y - .5) * 2.;
      float spread = .12 + u * .66;
      float arm = exp(-pow((abs(y) - spread) / (.06 + .10 * u), 2.));
      float wash = exp(-pow(y / (.16 + .20 * u), 2.)) * smoothstep(.18, .42, u);
      float env = smoothstep(.0, .09, u) * (1. - smoothstep(.45, 1., u));
      float rip = .62 + .38 * sin(u * 28. - clock * 5.2 + abs(y) * 9.);
      float a = clamp((arm * .78 + wash * .56) * env * rip, 0., .58);
      gl_FragColor = vec4(vec3(.92, .98, 1.), a);
    }`,
  });
  const ferryWake = new T.Mesh(new T.PlaneGeometry(3.8, 1.35), ferryWakeMat);
  ferryWake.rotation.x = -Math.PI / 2;
  ferryWake.renderOrder = 2;
  land.add(ferry, ferryWake);

  return (t: number, closed = false) => {
    for (let i = 0; i < 2; i++) {
      crossShuttles[i].visible = !closed;
      const raw = (t * 0.08 + i * 0.5) % 1;
      const forward = raw < 0.5;
      const u = forward ? 0.06 + raw * 1.76 : 0.94 - (raw - 0.5) * 1.76;
      const sOff = forward ? 0.26 : -0.26;
      const [sx, sz] = bPt(u, sOff);
      const dy = bDeckY(Math.min(0.99, u + 0.02)) - bDeckY(Math.max(0.01, u - 0.02));
      const slope = Math.atan2(dy, 0.04 * bLen) * (forward ? 1 : -1);
      crossShuttles[i].position.set(sx, bDeckY(u) + 0.02, sz);
      crossShuttles[i].rotation.set(0, bRy + (forward ? 0 : Math.PI), slope, "YXZ");
    }
    const useHdFerry = getShopAssetMode() === "hd" && isCraftReady();
    if (useHdFerry && !hdFerry) {
      hdFerry = createFerryCraft("bay-ferry");
      if (hdFerry) ferry.add(hdFerry);
    }
    if (hdFerry) hdFerry.visible = useHdFerry;
    legacyFerry.visible = !useHdFerry || !hdFerry;
    const fu = (t * 0.028) % 1;
    const fp = ferryCurve.getPoint(fu);
    const ft = ferryCurve.getTangent(fu);
    const fAng = Math.atan2(-ft.z, ft.x);
    ferry.position.set(fp.x, -0.57 + Math.sin(t * 1.6) * 0.03, fp.z);
    ferry.rotation.set(
      Math.sin(t * 1.2) * 0.035,
      fAng,
      Math.cos(t * 1.4) * 0.025,
      "YXZ",
    );
    ferryWakeMat.uniforms.clock.value = t;
    ferryWake.position.set(fp.x - ft.x * 2.15, -0.614, fp.z - ft.z * 2.15);
    ferryWake.rotation.z = fAng;
  };
}
