import * as T from "three";
import { Model, amber, coral, cream, glass, ink, mint } from "./models";
export { DISTANT_CITY_POSES, type DistantCityPose } from "./distant-poses.ts";

export interface DistantCitiesRig {
  group: T.Group;
  stats: {
    coolingTowers: number;
    mobiusSegments: number;
    waterfallStreams: number;
  };
  update: (t: number, night: number, tiers: [number, number, number]) => void;
}

const slateStone = 0x5c6b73;
const deepSlate = 0x3b4954;
const copper = 0x2f7c78;
const terracotta = 0xd45b3e;
const warmCoral = 0xe87a58;
const sandGold = 0xebd0a2;
const oceanTeal = 0x4fd5d2;

export function createDistantCities(): DistantCitiesRig {
  const root = new T.Group();
  root.name = "DistantThreeCities";
  const m = new Model();
  const p = m.part.bind(m);
  const dynamic = new T.Group();
  dynamic.name = "DistantCitiesAnimated";

  let coolingTowers = 0;
  let mobiusSegments = 0;
  let waterfallStreams = 0;

  // =========================================================================
  // 0. 西北 · 北辰城 (-26.0, 0, -27.0): 敲钟尖塔与十二座冷却塔
  // =========================================================================
  const bx = -26.0,
    bz = -27.0;
  // Stepped granite seawall island
  p(bx, -0.58, bz, 15.8, 0.96, 11.4, slateStone, 1);
  p(bx, -0.02, bz, 14.8, 0.24, 10.4, 0x7c8e91, 1);
  p(bx - 1.2, 0.16, bz - 0.5, 11.2, 0.18, 8.2, 0x9aa9a6, 1);
  // Retaining quay coping & medical dock pier
  for (let i = -6; i <= 6; i += 2) {
    p(bx + i, 0.08, bz + 5.1, 1.85, 0.22, 0.35, cream, 1);
  }
  p(bx + 2.8, -0.06, bz + 6.4, 1.8, 0.22, 2.8, 0x9e7d62, 1);
  p(bx + 2.8, 0.28, bz + 7.5, 0.26, 0.44, 0.26, ink, 2);

  // Iconic Clock Bell Spire (敲钟尖塔)
  const spX = bx - 4.4,
    spZ = bz + 1.2;
  p(spX, 1.25, spZ, 2.45, 2.2, 2.45, 0xd8d0c0, 1);
  p(spX, 2.42, spZ, 2.68, 0.22, 2.68, deepSlate, 1);
  p(spX, 3.55, spZ, 1.86, 2.1, 1.86, cream, 1);
  // 4 amber clock dials
  for (const [dx, dz, ry] of [
    [0, 0.95, 0],
    [0, -0.95, 0],
    [0.95, 0, Math.PI / 2],
    [-0.95, 0, Math.PI / 2],
  ] as const) {
    p(spX + dx, 4.05, spZ + dz, 0.68, 0.68, 0.08, amber, 12, 0, ry);
  }
  // Open belfry corner columns + brass bell + steep copper spire
  for (const dx of [-0.66, 0.66])
    for (const dz of [-0.66, 0.66])
      p(spX + dx, 5.05, spZ + dz, 0.22, 0.98, 0.22, deepSlate, 1);
  p(spX, 4.98, spZ, 0.56, 0.62, 0.56, 0xd9a74a, 2);
  p(spX, 5.62, spZ, 1.98, 0.24, 1.98, copper, 1);
  p(spX, 6.45, spZ, 1.38, 1.48, 1.38, copper, 4);
  p(spX, 7.38, spZ, 0.62, 0.68, 0.62, copper, 4);
  p(spX, 8.0, spZ, 0.12, 0.85, 0.12, 0xd9a74a, 2);

  // EXACT 12 Hyperbolic Cooling Towers (2x6 array)
  const steamPuffs: T.Mesh[] = [];
  const steamMat = new T.MeshBasicMaterial({
    color: 0xeef5f7,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const tx = bx - 1.1 + col * 1.48;
      const tz = bz - 2.3 + row * 2.15;
      // Lower skirt, narrow hyperbolic waist, flared upper crown
      p(tx, 0.72, tz, 1.08, 1.08, 1.08, 0xd9dedd, 2);
      p(tx, 1.52, tz, 0.84, 0.82, 0.84, 0xe8ecea, 2);
      p(tx, 2.22, tz, 0.94, 0.66, 0.94, 0xf2f0ea, 2);
      p(tx, 2.58, tz, 1.0, 0.12, 1.0, row === 0 ? copper : terracotta, 2);
      coolingTowers++;

      // Soft animated vapor puff hovering above every alternate tower (12 towers intact, 6 light puffs)
      if ((row + col) % 2 === 0) {
        const puff = new T.Mesh(new T.SphereGeometry(0.32, 8, 6), steamMat);
        puff.position.set(tx, 2.95, tz);
        puff.userData = { baseX: tx, baseY: 2.95, baseZ: tz, phase: col * 0.9 + row * 2.1 };
        dynamic.add(puff);
        steamPuffs.push(puff);
      }
    }
  }
  // North clinic wing + cyan beacons
  const beichenBeaconMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  const bcBeacon = new T.Mesh(new T.SphereGeometry(0.24, 10, 8), beichenBeaconMat);
  bcBeacon.position.set(spX, 8.46, spZ);
  dynamic.add(bcBeacon);
  p(bx + 2.8, 0.62, bz + 3.2, 2.6, 0.98, 1.65, cream, 1);
  p(bx + 2.8, 1.18, bz + 3.2, 2.75, 0.18, 1.8, mint, 1);
  p(bx + 2.8, 0.82, bz + 4.05, 1.8, 0.24, 0.08, oceanTeal, 10);
  // Moored cross-bay medical hydrofoil
  p(bx + 4.6, -0.34, bz + 6.9, 1.9, 0.42, 0.72, cream, 1);
  p(bx + 4.4, -0.02, bz + 6.9, 0.85, 0.34, 0.56, oceanTeal, 1);

  // =========================================================================
  // 1. 东北 · 星河洲 (25.5, 0, -23.5): 岛链与莫比乌斯竞价塔
  // =========================================================================
  const sx = 25.5,
    sz = -23.5;
  // 3-islet archipelago (岛链)
  p(sx - 5.2, -0.45, sz + 2.1, 4.8, 0.86, 4.2, 0x8d8270, 1);
  p(sx - 5.2, 0.08, sz + 2.1, 4.1, 0.24, 3.6, 0x779e76, 1);
  p(sx, -0.42, sz - 0.6, 6.4, 0.94, 5.4, 0x7e8386, 1);
  p(sx, 0.16, sz - 0.6, 5.6, 0.28, 4.6, 0xc7bfb0, 1);
  p(sx + 5.6, -0.46, sz + 1.8, 5.0, 0.84, 4.4, 0x8a8275, 1);
  p(sx + 5.6, 0.08, sz + 1.8, 4.2, 0.22, 3.7, 0x6f9875, 1);
  // 2 coral-red truss bridges linking the 3 islets cleanly edge-to-edge
  for (const [bxa, bza, bxb, bzb] of [
    [sx - 3.6, sz + 1.25, sx - 1.8, sz + 0.15],
    [sx + 1.9, sz + 0.15, sx + 3.9, sz + 1.15],
  ] as const) {
    const mx = (bxa + bxb) / 2,
      mz = (bza + bzb) / 2;
    const len = Math.hypot(bxb - bxa, bzb - bza) + 1.1;
    const ang = Math.atan2(bza - bzb, bxb - bxa);
    p(mx, 0.34, mz, len, 0.18, 0.92, coral, 1, 0, ang);
    p(mx, 0.56, mz, len - 0.1, 0.14, 0.86, cream, 0, 0, ang);
  }
  // Miniature shipyard cranes on west & east islets
  for (const [cx, cz] of [
    [sx - 5.6, sz + 2.3],
    [sx + 6.0, sz + 1.4],
  ] as const) {
    p(cx, 1.1, cz, 0.24, 1.8, 0.24, coral, 1);
    p(cx + 0.75, 1.98, cz, 2.1, 0.18, 0.2, coral, 1);
    p(cx, 0.48, cz - 1.1, 1.9, 0.72, 1.3, cream, 1);
  }

  // Sculpted 28-segment Möbius Bidding Tower (莫比乌斯竞价塔)
  const mobiusGroup = new T.Group();
  mobiusGroup.position.set(sx, 0.34, sz - 0.6);
  const mobiusMetalMat = new T.MeshStandardMaterial({
    color: 0xcbe8e6,
    roughness: 0.26,
    metalness: 0.58,
  });
  const mobiusRimMat = new T.MeshStandardMaterial({
    color: 0x2a7b82,
    roughness: 0.35,
    metalness: 0.45,
  });
  const segCount = 28;
  const rx = 2.05,
    ry = 2.85;
  for (let i = 0; i < segCount; i++) {
    const u = (i / segCount) * Math.PI * 2;
    const x = Math.cos(u) * rx;
    const y = 3.15 + Math.sin(u) * ry;
    const z = Math.sin(u * 2) * 0.48;
    const seg = new T.Mesh(
      new T.BoxGeometry(0.18, 0.92, 0.96),
      i % 2 === 0 ? mobiusMetalMat : mobiusRimMat,
    );
    seg.position.set(x, y, z);
    // Smooth tangent flow with gradual 180° Möbius half-twist
    seg.rotation.z = u;
    seg.rotation.y = Math.sin(u * 0.5) * 0.72;
    mobiusGroup.add(seg);
    mobiusSegments++;
  }
  const mobiusRingMat = new T.MeshBasicMaterial({ color: 0xffbe4f });
  const mobiusCoreRing = new T.Mesh(
    new T.TorusGeometry(0.86, 0.08, 8, 28),
    mobiusRingMat,
  );
  mobiusCoreRing.position.set(0, 3.05, 0);
  mobiusGroup.add(mobiusCoreRing);
  dynamic.add(mobiusGroup);
  // Central plinth base under Möbius loop
  p(sx, 0.64, sz - 0.6, 2.8, 0.85, 2.6, deepSlate, 1);

  // =========================================================================
  // 2. 正东 · 晴沙港 (30.0, 0, 5.5): 暖红色垂直瀑布塔
  // =========================================================================
  const qx = 30.0,
    qz = 5.5;
  // Golden sandbar crescent & coastal promenade
  p(qx, -0.58, qz, 13.8, 0.88, 12.2, sandGold, 1);
  p(qx - 0.8, -0.04, qz - 0.3, 11.4, 0.24, 10.0, 0xf5dfb8, 1);
  p(qx - 1.4, 0.16, qz + 0.2, 8.2, 0.2, 7.6, 0xd8cdb9, 1);
  // Warm coral mid-rise coastal arcade blocks
  for (const [ox, oz, h, col] of [
    [-3.6, -2.6, 2.1, coral],
    [-4.1, 1.4, 1.6, warmCoral],
    [-1.4, 3.2, 2.4, terracotta],
    [2.8, 2.8, 1.85, cream],
  ] as const) {
    p(qx + ox, h / 2 + 0.16, qz + oz, 1.85, h, 1.85, col, 1);
    p(qx + ox, h + 0.26, qz + oz, 1.98, 0.16, 1.98, cream, 1);
    p(qx + ox - 0.94, h * 0.6 + 0.2, qz + oz, 0.08, 0.32, 1.35, amber, 12);
  }
  // Soaring Warm-Red Vertical Waterfall Tower (暖红色垂直瀑布塔)
  const wtX = qx + 0.5,
    wtZ = qz - 1.25;
  p(wtX, 0.85, wtZ, 4.2, 1.35, 3.6, terracotta, 1);
  p(wtX, 2.75, wtZ, 3.3, 2.65, 2.8, warmCoral, 1);
  p(wtX, 4.75, wtZ - 0.15, 2.75, 1.75, 2.35, terracotta, 1);
  p(wtX, 6.08, wtZ - 0.25, 2.35, 1.15, 2.0, 0xe98c66, 1);
  p(wtX, 6.76, wtZ - 0.25, 2.68, 0.26, 2.32, cream, 1);
  // Warm golden viewing gallery ribbons on front (+Z) & east (+X) faces
  for (const ly of [1.85, 3.25, 4.65, 5.95]) {
    p(wtX + 1.48, ly, wtZ, 0.14, 0.28, 1.85, 0xffd073, 12);
    p(wtX, ly, wtZ + 1.42, 1.9, 0.24, 0.12, 0xffd073, 12);
  }
  // Cantilevered upper spillway basin + foaming plunge pool facing the viewer (+Z seaward front!)
  p(wtX, 5.55, wtZ + 1.45, 2.1, 0.34, 1.15, cream, 1);
  p(wtX, 0.22, wtZ + 2.35, 3.0, 0.24, 2.25, 0x3ebcb8, 1);
  const poolMat = new T.MeshBasicMaterial({
    color: 0xb7f7f2,
    transparent: true,
    opacity: 0.78,
  });
  const plungeFoam = new T.Mesh(new T.CylinderGeometry(1.18, 1.38, 0.12, 16), poolMat);
  plungeFoam.position.set(wtX, 0.38, wtZ + 2.35);
  dynamic.add(plungeFoam);

  // EXACT 2 Animated Cascading Waterfall Curtains plunging down the front (+Z) face
  const streamMat = new T.MeshBasicMaterial({
    color: 0x7ef2ee,
    transparent: true,
    opacity: 0.86,
    side: T.DoubleSide,
  });
  const streamMeshes: T.Mesh[] = [];
  for (const sxOff of [-0.52, 0.52]) {
    const curtain = new T.Mesh(new T.PlaneGeometry(0.76, 5.25), streamMat);
    curtain.position.set(wtX + sxOff, 2.95, wtZ + 1.98);
    curtain.userData = { baseY: 2.95, phase: sxOff > 0 ? 1.4 : 0 };
    dynamic.add(curtain);
    streamMeshes.push(curtain);
    waterfallStreams++;
  }

  root.add(m.finish());
  root.add(dynamic);

  function update(
    t: number,
    night: number,
    tiers: [number, number, number],
  ) {
    // North city cooling tower steam gentle rise
    for (const puff of steamPuffs) {
      const ph = puff.userData.phase as number;
      const cyc = (t * 0.42 + ph) % 1;
      puff.position.y = (puff.userData.baseY as number) + cyc * 1.15;
      const s = 0.65 + cyc * 0.95;
      puff.scale.set(s, s * 0.85, s);
    }
    steamMat.opacity = 0.36 + (1 - night) * 0.14;
    beichenBeaconMat.color.setHex(
      tiers[0] === 2 ? 0x52e0a4 : tiers[0] === 1 ? 0xffbe4f : 0x45e6df,
    );

    // Xinghe Möbius bidding ring slow rotation & tier glow
    mobiusCoreRing.rotation.y = t * 0.65;
    mobiusCoreRing.rotation.x = Math.sin(t * 0.45) * 0.25;
    mobiusRingMat.color.setHex(
      tiers[1] === 2 ? 0x52e0a4 : tiers[1] === 1 ? 0xffbe4f : 0xffd175,
    );

    // Qingsha waterfall shimmer & plunge pulse
    for (const sm of streamMeshes) {
      const ph = sm.userData.phase as number;
      sm.scale.x = 0.94 + Math.sin(t * 4.2 + ph) * 0.08;
    }
    streamMat.opacity = 0.72 + Math.sin(t * 3.1) * 0.12;
    plungeFoam.scale.setScalar(0.95 + Math.sin(t * 2.8) * 0.07);
    void glass;
  }

  return {
    group: root,
    stats: { coolingTowers, mobiusSegments, waterfallStreams },
    update,
  };
}
