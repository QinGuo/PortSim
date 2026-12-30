import * as T from "three";
import {
  waterfrontHomes,
  accents,
  DISTRICT_THEMES,
  districtTree,
  districtEmptyLot,
  districtBuiltPark,
  districtPowerPlant,
  districtShopsApron,
  districtHeadlandBeacon,
  districtBackdrop,
  coastalStreetProps,
} from "./architecture";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { home, port, shops, power, read, type State } from "./game.ts";
import { createBoardwalkStalls, createBreakfastStreet, isAhTangShopReady } from "./shop";
import {
  createComputeLandmark,
  createHomeLandmark,
  createLighthouseLandmark,
  createPavilionLandmark,
  createPowerLandmark,
  isLandmarksReady,
} from "./landmarks";
import {
  clearCraftPrefix,
  clearCraftSlot,
  createFacilityCraft,
  createTurbineTowerCraft,
  createWardBeaconCraft,
  createWardHomeCraft,
  createWardPowerCraft,
  isCraftReady,
} from "./craft";

// Miyazaki-style clustered billowing foliage crown (6 merged indexed lobes + dome normals + baked aShade AO).
function softCrown() {
  const specs: [number, number, number, number, number, number][] = [
    [0.0,   0.04,  0.0,   0.38, 0.34, 0.36],
    [0.24, -0.02,  0.14,  0.27, 0.25, 0.26],
    [-0.25,-0.04,  0.12,  0.28, 0.24, 0.26],
    [0.10, -0.04, -0.24,  0.27, 0.24, 0.27],
    [-0.18, 0.04, -0.19,  0.25, 0.24, 0.25],
    [-0.03, 0.24,  0.04,  0.26, 0.22, 0.25],
  ];
  const parts: T.BufferGeometry[] = [];
  const v = new T.Vector3();
  const nLocal = new T.Vector3();
  const nDome = new T.Vector3();
  for (let sIdx = 0; sIdx < specs.length; sIdx++) {
    const [ox, oy, oz, sx, sy, sz] = specs[sIdx];
    const g = new T.SphereGeometry(1, 8, 6);
    g.deleteAttribute("uv");
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const shades = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      nLocal.copy(v).normalize();
      const lump = 1 + 0.07 * Math.sin(v.x * 7 + sIdx * 1.9 + v.z * 5) + 0.05 * Math.cos(v.y * 8 - v.x * 4);
      v.set(v.x * sx * lump + ox, v.y * sy * lump + oy, v.z * sz * lump + oz);
      pos.setXYZ(i, v.x, v.y, v.z);
      nDome.set(v.x, v.y + 0.18, v.z).normalize();
      const nOut = nLocal.clone().lerp(nDome, 0.62);
      nOut.y += 0.24;
      nOut.normalize();
      nrm.setXYZ(i, nOut.x, nOut.y, nOut.z);
      const rCore = Math.hypot(v.x, v.y - 0.05, v.z);
      const hAO = T.MathUtils.clamp((v.y + 0.26) / 0.62, 0, 1);
      const crev = T.MathUtils.clamp((rCore - 0.22) / 0.30, 0, 1);
      shades[i] = -0.25 * (1 - hAO) - 0.10 * (1 - crev) + 0.09 * hAO * crev;
    }
    g.setAttribute("aShade", new T.BufferAttribute(shades, 1));
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

// Organic 4-tier sculpted coastal cypress/pine silhouette (Clustered boughs + sunlit dome normals + AO).
function softPine() {
  const lobes: [number, number, number, number, number, number][] = [
    // Lower skirt ring (3 offset drooping bough clusters)
    [ 0.17, -0.22,  0.12, 0.38, 0.24, 0.34],
    [-0.19, -0.20,  0.11, 0.36, 0.24, 0.35],
    [ 0.01, -0.23, -0.20, 0.37, 0.24, 0.34],
    // Mid-lower fuller tier
    [-0.08,  0.00,  0.09, 0.36, 0.25, 0.34],
    [ 0.11,  0.02, -0.08, 0.34, 0.24, 0.33],
    // Mid-upper tapered tier
    [ 0.02,  0.22,  0.02, 0.30, 0.25, 0.29],
    // Soft wind-tipped crown tuft
    [-0.01,  0.42, -0.01, 0.19, 0.22, 0.19],
  ];
  const parts: T.BufferGeometry[] = [];
  const v = new T.Vector3();
  const nLocal = new T.Vector3();
  const nDome = new T.Vector3();
  for (let lIdx = 0; lIdx < lobes.length; lIdx++) {
    const [ox, oy, oz, sx, sy, sz] = lobes[lIdx];
    const g = new T.SphereGeometry(1, 7, 5);
    g.deleteAttribute("uv");
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const shades = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      nLocal.copy(v).normalize();
      const a = Math.atan2(v.z, v.x);
      const flare = v.y < 0 ? 1 + (-v.y) * 0.22 : 1 - v.y * 0.18;
      const ruffle = 1 + 0.09 * Math.sin(a * 5 + lIdx * 1.7) + 0.05 * Math.cos(v.y * 6);
      v.set(v.x * sx * flare * ruffle + ox, v.y * sy * ruffle + oy, v.z * sz * flare * ruffle + oz);
      pos.setXYZ(i, v.x, v.y, v.z);
      nDome.set(v.x * 0.85, v.y + 0.28, v.z * 0.85).normalize();
      const nOut = nLocal.clone().lerp(nDome, 0.65);
      nOut.y += 0.28;
      nOut.normalize();
      nrm.setXYZ(i, nOut.x, nOut.y, nOut.z);
      const hFrac = T.MathUtils.clamp((v.y + 0.42) / 0.98, 0, 1);
      shades[i] = -0.26 * (1 - hFrac) + 0.10 * hFrac;
    }
    g.setAttribute("aShade", new T.BufferAttribute(shades, 1));
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

// Sculpted stratified coastal basalt boulder with cleavage planes & tidal base AO.
function sculptedRock() {
  const geo = new T.IcosahedronGeometry(0.52, 1);
  const pos = geo.attributes.position;
  const v = new T.Vector3();
  const planes: [T.Vector3, number][] = [
    [new T.Vector3(0.72, 0.58, 0.38).normalize(), 0.38],
    [new T.Vector3(-0.68, 0.42, 0.60).normalize(), 0.40],
    [new T.Vector3(0.18, 0.25, -0.95).normalize(), 0.39],
  ];
  const shades = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Horizontal sedimentary strata ledges
    const strata = 1 + 0.09 * Math.sin(v.y * 16 + v.x * 3.2) + 0.06 * Math.cos(v.z * 11 - v.x * 7);
    v.x *= strata;
    v.z *= strata;
    // Planar rock cleavage cuts
    for (const [pn, pd] of planes) {
      const d = v.dot(pn);
      if (d > pd) v.addScaledVector(pn, (pd - d) * 0.72);
    }
    // Flatten underside so reefs nest naturally in sand/water
    if (v.y < -0.22) v.y = -0.22 + (v.y + 0.22) * 0.32;
    pos.setXYZ(i, v.x, v.y, v.z);
    const up = T.MathUtils.clamp((v.y + 0.28) / 0.74, 0, 1);
    shades[i] = -0.22 * (1 - up) + 0.07 * up;
  }
  geo.setAttribute("aShade", new T.BufferAttribute(shades, 1));
  geo.computeVertexNormals();
  return geo;
}

const shapes = [
  new T.BoxGeometry(),
  new RoundedBoxGeometry(1, 1, 1, 2, 0.085),
  new T.CylinderGeometry(0.5, 0.5, 1, 20),
  new T.IcosahedronGeometry(0.5, 1),
  new T.CylinderGeometry(0.14, 0.5, 1, 10),
  softCrown(),
  softPine(),
  new T.SphereGeometry(0.5, 24, 14),
  sculptedRock(),
];
// Gentle vertical contact-shading gradient for procedural primitives (leaves softCrown/softPine/sculptedRock intact).
for (const idx of [0, 1, 2, 3, 4, 7]) {
  const g = shapes[idx];
  const pos = g.attributes.position;
  const shades = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    shades[i] = T.MathUtils.clamp(pos.getY(i) * 0.16 - 0.04, -0.12, 0.06);
  }
  g.setAttribute("aShade", new T.BufferAttribute(shades, 1));
}
import { finish, windows } from "./finishes";
export { illumination } from "./finishes";
const clay = finish("stone"),
  glazing = finish("glass"),
  bronze = finish("metal"),
  foliage = finish("leaf");
const glow = new T.MeshBasicMaterial(),
  homes = windows();
export const cream = 0xf3ebdd,
  glass = 0x416e7e,
  ink = 0x344e60,
  coral = 0xd16d4b,
  mint = 0x71b7af,
  amber = 0xecab59,
  grass = 0x9fbd7b;
const leaves = [0x4a8974, 0x8cb05d, 0x6aa578, 0xb2c571, 0x387861, 0x668e45, 0xf2a8b8, 0xf6c2cf, 0xd4b85a];
const temp = new T.Object3D();
// Batch identical shapes, keeping only independently moving assemblies separate.
export class Model {
  batches = new Map<number, [T.Matrix4, number][]>();
  seed = 75;
  rand() {
    return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  }
  part(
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
  ) {
    if (shape < 10) {
      if (color === glass) shape += 20;
      else if (color === ink || color === 0x859aa0) shape += 30;
      else if (leaves.includes(color))
        shape = shape === 3 ? 45 : shape === 4 ? 46 : shape + 40;
    }
    temp.position.set(x, y, z);
    temp.rotation.set(rx, ry, rz);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    if (!this.batches.has(shape)) this.batches.set(shape, []);
    this.batches.get(shape)!.push([temp.matrix.clone(), color]);
  }
  finish(chunkSize = 0) {
    const g = new T.Group();
    const emit = (k: number, list: [T.Matrix4, number][]) => {
      const mesh = new T.InstancedMesh(
        shapes[k % 10],
        [clay, glow, glazing, bronze, foliage, homes][Math.floor(k / 10)],
        list.length,
      );
      list.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new T.Color(c));
      });
      mesh.receiveShadow = mesh.castShadow = k < 10 || (k >= 20 && k < 50);
      mesh.computeBoundingSphere();
      g.add(mesh);
    };
    for (const [k, list] of this.batches) {
      if (chunkSize <= 0 || list.length <= 16) {
        emit(k, list);
        continue;
      }
      const buckets = new Map<string, [T.Matrix4, number][]>();
      for (const item of list) {
        const e = item[0].elements;
        const bk = `${Math.floor(e[12] / chunkSize)}:${Math.floor(e[14] / chunkSize)}`;
        let b = buckets.get(bk);
        if (!b) buckets.set(bk, (b = []));
        b.push(item);
      }
      for (const b of buckets.values()) emit(k, b);
    }
    return g;
  }
  tree(x: number, z: number, h = 1, y = 0) {
    const c = leaves[Math.floor(this.rand() * 5)];
    const tiltX = (this.rand() - 0.5) * 0.08;
    const tiltZ = (this.rand() - 0.5) * 0.08;
    if (this.rand() < 0.24) {
      this.part(x, y + h * 0.06, z, 0.14 * h, 0.12 * h, 0.14 * h, 0x6c432b, 2);
      this.part(x, y + h * 0.72, z, 0.58 * h, 1.04 * h, 0.58 * h, c, 4, tiltX, 0, tiltZ);
      this.part(x, y + h * 1.02, z, 0.4 * h, 0.68 * h, 0.4 * h, 0x6aa578, 4, tiltX, 0.5, tiltZ);
      this.part(
        x,
        y + h * 0.26,
        z,
        0.076 * h,
        h * 0.51,
        0.076 * h,
        0x815134,
        2,
        tiltX * 0.5,
        0,
        tiltZ * 0.5,
      );
      return;
    }
    // Root flare collar for grounded tree silhouette.
    this.part(x, y + h * 0.05, z, 0.16 * h, 0.11 * h, 0.16 * h, 0x6b432c, 2);
    this.part(
      x,
      y + h * 0.29,
      z,
      0.085 * h,
      0.57 * h,
      0.085 * h,
      0x815134,
      2,
      tiltX * 0.6,
      0,
      tiltZ * 0.6,
    );
    // Layered spherical-normal clustered canopy (with deterministic Sakura pink & ginkgo gold accents).
    const baseLeaf = leaves[Math.floor(this.rand() * 4)];
    const crownRot = this.rand() * 4;
    const bh = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    const mainCol = bh < 0.11 ? 0xf2a8b8 : bh < 0.19 ? 0xd4b85a : c;
    const topCol = bh < 0.11 ? 0xf6c2cf : bh < 0.19 ? 0xb2c571 : baseLeaf;
    this.part(
      x + h * 0.13,
      y + h * 0.91,
      z - h * 0.09,
      h * 0.48,
      h * 0.54,
      h * 0.45,
      topCol,
      3,
      tiltX,
      h,
      tiltZ,
    );
    this.part(
      x,
      y + h * 0.74,
      z,
      h * 0.70,
      h * 0.84,
      h * 0.70,
      mainCol,
      3,
      0,
      crownRot,
    );
    this.part(
      x - 0.17 * h,
      y + h * 0.61,
      z + 0.1 * h,
      h * 0.45,
      h * 0.50,
      h * 0.46,
      mainCol,
      3,
    );
  }
  tower(
    x: number,
    z: number,
    w: number,
    d: number,
    n: number,
    accent: number,
    y = 0,
  ) {
    const p = this.part.bind(this);
    p(x, y + 0.19, z, w, 0.38, d, ink, 1);
    for (let i = 0; i < n; i++) {
      const a = y + i * 0.44 + 0.4;
      const cut = i >= n - 2 && n > 5 ? 0.78 : 1;
      const b = w * cut,
        f = d * cut;
      p(x, a, z, b, 0.43, f, glass, 1);
      p(
        x,
        a + 0.2,
        z,
        b + 0.12,
        0.105,
        f + 0.12,
        i === n - 1 ? accent : cream,
        1,
      );
      for (let j = -1; j <= 1; j++) {
        p(x + j * b * 0.28, a, z + f * 0.5, 0.055, 0.35, 0.065, cream);
        p(x + b * 0.5, a, z + j * f * 0.28, 0.058, 0.35, 0.055, cream);
        if (this.rand() < 0.56)
          p(
            x + b * 0.502,
            a,
            z + j * f * 0.258 + 0.12,
            0.024,
            0.22,
            0.18,
            this.rand() < 0.7 ? 0xffbc62 : 0xffe0a0,
            50,
          );
        if (this.rand() < 0.62)
          p(
            x + j * b * 0.25 + 0.12,
            a,
            z + f * 0.5,
            0.15,
            0.19,
            0.022,
            0xffca74,
            50,
          );
      }
      if (i % 3 === 1) {
        p(x, a - 0.14, z + f * 0.54, b * 0.96, 0.07, 0.29, cream, 1);
        p(x, a - 0.025, z + f * 0.54 + 0.13, b * 0.92, 0.032, 0.033, ink);
        for (const dx of [-0.44, 0, 0.44])
          p(x + b * dx, a - 0.08, z + f * 0.54 + 0.13, 0.024, 0.16, 0.028, ink);
        for (let j = 0; j < 4; j++)
          p(
            x + b * (0.19 - j * 0.11),
            a,
            z + f * 0.53,
            0.19,
            0.14 + this.rand() * 0.13,
            0.18,
            leaves[j],
            3,
          );
        // Split AC condenser mounted neatly beside the balcony flank.
        p(x - b * 0.44, a - 0.04, z + f * 0.56, 0.15, 0.13, 0.1, 0xd8dad6, 1);
        p(x - b * 0.44, a - 0.04, z + f * 0.614, 0.075, 0.075, 0.015, ink, 2, Math.PI / 2);
      }
      if (i % 4 === 2) {
        p(x + b * 0.52, a - 0.12, z, 0.22, 0.09, f * 0.77, accent, 1);
        p(x + b * 0.56, a, z, 0.11, 0.14, f * 0.74, 0x4a8974, 1);
      }
    }
    const top = y + n * 0.44 + 0.23;
    p(x, top, z, w * 0.64, 0.14, d * 0.62, cream, 1);
    p(x - 0.12, top + 0.16, z, 0.46, 0.24, 0.48, accent, 1);
    p(x + 0.24, top + 0.12, z, 0.19, 0.19, 0.19, 0x859aa0, 2);
    if (n % 2 === 0) {
      for (let j = 0; j < 3; j++)
        p(
          x - 0.39 + j * 0.36,
          top + 0.31,
          z - 0.13,
          0.32,
          0.047,
          0.58,
          glass,
          0,
          0.31,
        );
    } else {
      p(x, top + 0.12, z + 0.34, w * 0.65, 0.14, 0.19, 0x8cb05d, 1);
      this.tree(x - 0.33, z + 0.28, 0.54, top + 0.12);
      // Timber rooftop shade pergola next to the terrace tree.
      for (const px of [0.1, 0.46])
        for (const pz of [-0.18, 0.18])
          p(x + px, top + 0.29, z + pz, 0.036, 0.34, 0.036, 0x8f5b3a);
      for (let s2 = 0; s2 < 4; s2++)
        p(x + 0.1 + s2 * 0.12, top + 0.46, z, 0.04, 0.025, 0.42, 0xc28a54);
    }
    // Roof parapet safety railing wrapping the penthouse slab.
    p(x, top + 0.11, z + d * 0.31, w * 0.64, 0.032, 0.025, ink);
    p(x, top + 0.11, z - d * 0.31, w * 0.64, 0.032, 0.025, ink);
    for (let j = 0; j < 4; j++)
      p(x + 0.24, top + 0.224, z - 0.06 + j * 0.04, 0.15, 0.016, 0.022, ink);
    p(x + w * 0.49, y + 0.22, z, 0.25, 0.05, 0.76, accent);
    p(x + w * 0.5, y + 0.14, z, 0.04, 0.18, 0.58, 0xffc580, 10);
    if (n > 7) {
      p(x, top + 0.58, z, 0.045, 0.92, 0.045, ink);
      p(x, top + 1.04, z, 0.105, 0.105, 0.105, coral, 12);
    }
  }
  crane(x: number, z: number, automated = false, hdMode = true, area = -1) {
    const p = this.part.bind(this);
    const theme = area >= 0 ? DISTRICT_THEMES[area] : null;
    const cMain = theme ? theme.craneMain : coral;
    const cBoom = theme ? theme.craneBoom : amber;
    const cTrim = theme ? theme.craneTrim : ink;
    if (!hdMode) {
      for (const u of [-1, 1])
        for (const v of [-1, 1]) {
          p(x + u * 0.43, 0.85, z + v * 0.35, 0.15, 1.85, 0.15, cMain, 0, 0, 0, u * 0.24);
          p(x + u * 0.61, 0.15, z + v * 0.35, 0.3, 0.27, 0.34, cTrim);
        }
      p(x, 1.68, z, 1.45, 0.21, 1.12, cMain);
      p(x, 2.2, z - 0.26, 0.2, 1.2, 0.23, cMain);
      p(x, 2, z + 1.08, 0.23, 0.16, 4.05, cBoom);
      for (let i = 0; i < 9; i++)
        p(x, 2.13, z - 0.76 + i * 0.43, 0.075, 0.43, 0.065, cMain, 0, i % 2 ? 1.09 : -1.09);
      p(x, 2.25, z + 1.08, 0.11, 0.08, 4.05, cMain);
      p(x, 2.51, z + 0.96, 0.036, 2.55, 0.035, ink, 0, 1.81);
      p(x, 2.48, z - 0.88, 0.036, 1.38, 0.035, ink, 0, -1.12);
      p(x, 2.02, z - 1.24, 0.72, 0.34, 0.42, cTrim, 1);
      p(x, 2.02, z - 1.46, 0.68, 0.09, 0.03, cBoom);
      for (const v of [-1, 1]) {
        p(x, 0.96, z + v * 0.35, 0.055, 1.26, 0.055, cMain, 0, 0, 0, 0.68);
        p(x, 0.96, z + v * 0.35, 0.055, 1.26, 0.055, cMain, 0, 0, 0, -0.68);
      }
      for (let q = 0; q < 7; q++)
        p(x - 0.56 + q * 0.03, 0.42 + q * 0.18, z - 0.45, 0.14, 0.022, 0.022, ink);
      p(x, 2.86, z - 0.26, 0.11, 0.11, 0.11, cMain, 12);
      p(x + 0.37, 1.98, z + 0.3, 0.41, 0.45, 0.49, cream, 1);
      p(x + 0.58, 2, z + 0.3, 0.025, 0.22, 0.4, glass);
      return;
    }

    // HD Gantry Crane: steel rails, bogie wheels, outbound staging bolsters, open Warren truss boom,
    // pulley sheaves, and hollowed 3-sided glass cab (manned operator + warm light vs empty cab + cyan beacons).
    const steel = 0x5c6b75;
    const beaconHex = automated ? 0x74ceca : 0xffcf78;
    // Steel gantry rails along quay X-axis beneath both portal leg rows
    for (const v of [-1, 1]) {
      p(x, 0.068, z + v * 0.35, 1.62, 0.036, 0.075, steel);
      p(x, 0.090, z + v * 0.35, 1.62, 0.018, 0.045, 0x8ea0ab);
    }
    // Steel outbound staging bolsters at lot-local z = 0.57 (world z = 4.57, top at y = 0.185) so container never floats!
    for (const dx of [-0.24, 0.24]) {
      p(x + dx, 0.115, 0.57, 0.095, 0.14, 0.52, steel, 1);
      p(x + dx, 0.180, 0.57, 0.115, 0.02, 0.54, cBoom);
      for (const dz of [-0.23, 0.23]) {
        p(x + dx, 0.205, 0.57 + dz, 0.045, 0.04, 0.045, ink);
      }
    }
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        // Portal leg
        p(x + u * 0.43, 0.88, z + v * 0.35, 0.15, 1.76, 0.15, cMain, 0, 0, 0, u * 0.24);
        // Bogie wheel carriage housing + twin cylindrical steel wheels
        p(x + u * 0.61, 0.195, z + v * 0.35, 0.34, 0.14, 0.24, cTrim, 1);
        for (const wx of [-0.10, 0.10]) {
          p(x + u * 0.61 + wx, 0.125, z + v * 0.35, 0.105, 0.085, 0.105, 0x8a9aa4, 2, Math.PI / 2);
          p(x + u * 0.61 + wx, 0.125, z + v * 0.35, 0.045, 0.11, 0.045, cBoom, 2, Math.PI / 2);
        }
        // Automated mode pale-cyan positioning beacon on each lower leg corner
        if (automated) {
          p(x + u * 0.61, 0.285, z + v * 0.46, 0.08, 0.045, 0.04, 0x74ceca, 10);
        }
      }
    // Cross deck beam & apex A-frame tower
    p(x, 1.68, z, 1.48, 0.20, 1.12, cMain, 1);
    p(x, 1.79, z, 1.50, 0.03, 1.14, steel);
    p(x, 2.22, z - 0.26, 0.20, 1.24, 0.23, cMain, 1);
    // Twin open Warren truss boom chords (lower + upper)
    for (const bx of [-0.105, 0.105]) {
      p(x + bx, 2.00, z + 1.08, 0.055, 0.12, 4.08, cBoom);
      p(x + bx, 2.28, z + 1.08, 0.052, 0.065, 4.08, cMain);
    }
    for (let i = 0; i < 9; i++) {
      const bz = z - 0.76 + i * 0.43;
      const tilt = i % 2 ? 1.06 : -1.06;
      for (const bx of [-0.105, 0.105]) {
        p(x + bx, 2.14, bz, 0.038, 0.44, 0.038, cMain, 0, tilt);
      }
      p(x, 2.28, bz, 0.24, 0.036, 0.036, steel);
    }
    // Boom tip & rear pulley sheaves (cylindrical drums)
    for (const sz of [z + 3.04, z - 0.26, z - 0.90]) {
      p(x, 2.14, sz, 0.14, 0.16, 0.14, 0x8ea0ab, 2, 0, 0, Math.PI / 2);
      p(x, 2.14, sz, 0.16, 0.045, 0.16, ink, 2, 0, 0, Math.PI / 2);
    }
    // Tension stay cables from apex tower
    for (const bx of [-0.075, 0.075]) {
      p(x + bx, 2.51, z + 0.96, 0.026, 2.55, 0.026, ink, 0, 1.81);
      p(x + bx, 2.48, z - 0.88, 0.026, 1.38, 0.026, ink, 0, -1.12);
    }
    // Rear ballast counterweight block with hazard stripe
    p(x, 2.02, z - 1.24, 0.74, 0.34, 0.42, cTrim, 1);
    p(x, 2.02, z - 1.46, 0.70, 0.09, 0.03, cBoom);
    // Cross X-bracing & service ladder
    for (const v of [-1, 1]) {
      p(x, 0.96, z + v * 0.35, 0.055, 1.26, 0.055, cMain, 0, 0, 0, 0.68);
      p(x, 0.96, z + v * 0.35, 0.055, 1.26, 0.055, cMain, 0, 0, 0, -0.68);
    }
    for (let q = 0; q < 7; q++)
      p(x - 0.56 + q * 0.03, 0.42 + q * 0.18, z - 0.45, 0.14, 0.022, 0.022, ink);
    // Aviation / status beacon on top of apex tower
    p(x, 2.88, z - 0.26, 0.11, 0.11, 0.11, automated ? 0x74ceca : cMain, 12);

    // Hollowed 3-sided glass operator cab (floor, roof, rear wall, corner mullions, clear glazing)
    const cx = x + 0.38, cy = 2.00, cz = z + 0.30;
    const cw = 0.44, ch = 0.46, cd = 0.50;
    // Floor slab & roof cap
    p(cx, cy - ch * 0.5 + 0.025, cz, cw, 0.05, cd, cream, 1);
    p(cx, cy + ch * 0.5 - 0.025, cz, cw + 0.04, 0.05, cd + 0.04, cream, 1);
    // Rear solid bulkhead (-X side facing inner crane)
    p(cx - cw * 0.5 + 0.025, cy, cz, 0.05, ch, cd, cream, 1);
    // Corner mullions framing 3 transparent sides (+X, +Z, -Z)
    for (const mz of [-1, 1]) {
      p(cx + cw * 0.5 - 0.02, cy, cz + mz * (cd * 0.5 - 0.02), 0.038, ch, 0.038, ink);
      p(cx - cw * 0.5 + 0.02, cy, cz + mz * (cd * 0.5 - 0.02), 0.038, ch, 0.038, ink);
    }
    // Lower waist sill (glass panes are attached separately as translucent meshes in district())
    p(cx + cw * 0.5 - 0.02, cy - ch * 0.36, cz, 0.028, 0.09, cd - 0.04, cream);
    p(cx, cy - ch * 0.36, cz + cd * 0.5 - 0.02, cw - 0.04, 0.09, 0.028, cream);
    p(cx, cy - ch * 0.36, cz - cd * 0.5 + 0.02, cw - 0.04, 0.09, 0.028, cream);

    // Interior cab work light / cyan beacon underneath cab floor & ceiling
    p(cx + 0.02, cy + ch * 0.5 - 0.06, cz, 0.22, 0.024, 0.26, beaconHex, 10);
    p(cx, cy - ch * 0.5 - 0.015, cz + 0.18, 0.28, 0.024, 0.06, beaconHex, 10);

    if (!automated) {
      // Manned mode: clearly visible seated crane operator in harbor-navy jacket + safety-yellow helmet + console
      p(cx + 0.12, cy - 0.10, cz, 0.10, 0.09, 0.24, ink); // control console
      p(cx + 0.02, cy - 0.04, cz, 0.15, 0.19, 0.17, 0x284f75, 1); // navy torso
      p(cx + 0.04, cy + 0.09, cz, 0.125, 0.125, 0.125, 0xe5ae82, 3); // head
      p(cx + 0.04, cy + 0.145, cz, 0.155, 0.085, 0.155, 0xffdc36, 3); // yellow helmet dome
      p(cx + 0.04, cy + 0.125, cz, 0.175, 0.018, 0.175, 0xffdc36, 2); // yellow helmet brim
      // Warm amber side-glow strip on operator window sill so cab reads warm vs cold automated cyan
      p(cx + 0.04, cy - 0.13, cz + cd * 0.5 - 0.025, 0.24, 0.024, 0.024, 0xffcf78, 10);
    } else {
      // Automated mode (04.png errata): STRICTLY EMPTY cab (zero human figures!), cyan lidar bar on roof
      p(cx + 0.06, cy + ch * 0.5 + 0.025, cz, 0.14, 0.04, 0.14, ink, 2);
      p(cx + 0.06, cy + ch * 0.5 + 0.055, cz, 0.08, 0.025, 0.08, 0x74ceca, 12);
    }
  }
  market(s: number, area = -1, skipHero = false) {
    if (skipHero) return;
    const p=this.part.bind(this);
    for (let j = 0; j < 4; j++) {
      const x = ((j % 2) - 0.5) * 1.45,
        z = (Math.floor(j / 2) - 0.5) * 1.52,
        open = j < s;
      const c=open?(area<0?[coral,amber,mint,coral][j]:[accents[area],amber,area===0?mint:accents[area],accents[area]][j]):ink;
      if(!open){
        for(let slat=0;slat<9;slat++)p(x,.14+slat*.063,z+.642,1.11,.056,.026,0x687883)
        p(x,.37,z+.67,.38,.15,.02,cream)
        p(x,.37,z+.686,.27,.035,.01,coral)
      }
      this.part(x, 0.52, z, 1.32, 1.04, 1.21, cream, 1);
      this.part(
        x,
        0.39,
        z + 0.61,
        1.09,
        0.58,
        0.035,
        open ? 0xffbd56 : ink,
        open ? 10 : 0,
      );
      this.part(x, 1.07, z, 1.41, 0.19, 1.37, c, 1);
      if(open) for (let i = 0; i < 7; i++) {
        this.part(
          x - 0.54 + i * 0.18,
          0.79,
          z + 0.72,
          0.18,
          0.1,
          0.47,
          i % 2 ? cream : c,
          0,
          0.32,
        );
        // Scalloped valance fringe along front awning lip.
        this.part(
          x - 0.54 + i * 0.18,
          0.695,
          z + 0.945,
          0.168,
          0.08,
          0.045,
          i % 2 ? cream : c,
          2,
        );
      }
      for (let q = -1; q <= 1; q++) {
        p(
          x + 0.665,
          0.48,
          z + q * 0.32,
          0.035,
          0.53,
          0.267,
          open ? 0xffcd7b : glass,
          open ? 10 : 0,
        );
        p(x + q * 0.4, 0.41, z + 0.64, 0.04, 0.68, 0.039, 0x8c4937);
      }
      p(x + 0.69, 0.83, z, 0.27, 0.1, 1.19, c, 1, 0, 0, -0.23);
      p(x, 0.17, z + 0.67, 1.25, 0.13, 0.15, 0xa45e3a);
      if (open && j >= 2) {
        for (const u of [-0.3, 0.3]) {
          p(x + u, 0.284, z + 0.668, 0.198, 0.101, 0.198, 0xd99144, 2);
          for (const h of [0.25, 0.31])
            p(x + u, h, z + 0.668, 0.201, 0.015, 0.201, 0x955733, 2);
          for (const v of [-1, 0, 1])
            p(
              x + u + v * 0.051,
              0.338,
              z + 0.665 + (v === 0 ? 0.038 : -0.014),
              0.065,
              0.064,
              0.067,
              cream,
              3,
            );
        }
      }
      for (const a of [-0.48, 0.48]) {
        p(
          x + a,
          0.6,
          z + 0.87,
          0.114,
          0.2,
          0.114,
          open ? 0xff7435 : ink,
          open ? 12 : 2,
        );
        p(x + a, 0.72, z + 0.87, 0.125, 0.04, 0.125, ink, 2);
      }
      if (j % 2) {
        p(x + 0.3, 1.433, z + 0.19, 0.16, 0.19, 0.16, ink, 2);
        p(x + 0.3, 1.53, z + 0.19, 0.21, 0.05, 0.21, cream, 2);
        for (const a of [-1, 1])
          p(x + a * 0.33, 1.27, z, 0.79, 0.09, 1.41, c, 0, 0, 0, -a * 0.35);
        p(x, 1.41, z, 0.09, 0.1, 1.47, cream, 1);
      } else {
        p(x, 1.18, z, 1.24, 0.06, 1.15, 0xb8734a);
        for (let i = 0; i < 5; i++)
          p(x - 0.48 + i * 0.24, 1.24, z - 0.3, 0.16, 0.09, 0.41, 0xe6af6e);
        p(x + 0.3, 1.34, z + 0.19, 0.24, 0.31, 0.24, ink, 2);
        p(x + 0.3, 1.5, z + 0.19, 0.32, 0.06, 0.32, cream, 2);
        // Compact rooftop AC unit with dark fan grille.
        p(x - 0.34, 1.26, z - 0.26, 0.26, 0.16, 0.2, 0xd8dad6, 1);
        p(x - 0.34, 1.26, z - 0.156, 0.11, 0.11, 0.02, ink, 2, Math.PI / 2);
      }
      // Corner planter box with leafy tufts along open shop edges.
      if (open) {
        p(x - 0.61, 0.13, z + 0.72, 0.18, 0.12, 0.24, 0x8f5b3a);
        p(x - 0.61, 0.22, z + 0.68, 0.14, 0.12, 0.14, leaves[j % 5], 3);
        p(x - 0.61, 0.2, z + 0.78, 0.11, 0.1, 0.11, 0x8cb05d, 3);
      }
      // Outdoor chalkboard A-frame menu sign & bistro stool seating for open corner shops.
      if (open && j === 2) {
        p(x - 0.66, 0.19, z + 0.82, 0.18, 0.26, 0.03, ink, 0, -0.18, 0.24);
        p(x - 0.66, 0.2, z + 0.835, 0.14, 0.17, 0.015, cream, 0, -0.18, 0.24);
        p(x - 0.66, 0.23, z + 0.845, 0.1, 0.024, 0.012, coral, 0, -0.18, 0.24);
      }
      if (open && j >= 2) {
        const tx = x + 0.02,
          tz = z + 0.83;
        p(tx, 0.17, tz, 0.24, 0.032, 0.24, 0xd49a5d, 2);
        p(tx, 0.115, tz, 0.036, 0.11, 0.036, ink, 2);
        for (const sx of [-0.17, 0.17])
          p(tx + sx, 0.11, tz + 0.01, 0.09, 0.08, 0.09, 0xa86b3f, 2);
      }
      // Miniature parked bicycle leaning beside the east storefront.
      if (open && j === 3) {
        const bx = x + 0.84,
          bz = z + 0.22;
        for (const dz of [-0.11, 0.11]) {
          p(bx, 0.13, bz + dz, 0.12, 0.026, 0.12, ink, 2, 0, 0, Math.PI / 2);
          p(bx, 0.13, bz + dz, 0.07, 0.029, 0.07, cream, 2, 0, 0, Math.PI / 2);
        }
        p(bx, 0.18, bz, 0.022, 0.024, 0.22, mint);
        p(bx, 0.21, bz + 0.09, 0.09, 0.02, 0.02, ink);
        p(bx, 0.21, bz - 0.07, 0.03, 0.02, 0.06, 0x8f5b3a);
      }
    }
  }
}
export function district(
  i: number,
  s: State,
  k: number,
  selected: boolean,
  linked: boolean,
  isFocusedWard = true,
) {
  const m = new Model(),
    p = m.part.bind(m);
  m.seed = 432 + i * 781 + (s.city?.area??0)*2729;
  const park = k < 0;
  const area = s.city ? s.city.area : -1;
  const theme = area >= 0 ? DISTRICT_THEMES[area] : null;
  const slotKey = `${area >= 0 ? `w${area}` : "pro"}-lot${i}`;
  clearCraftSlot(slotKey);
  p(0, -0.055, 0, 3.47, 0.16, 3.47, theme ? theme.lotRim : cream, 1);
  p(
    0,
    0.027,
    0,
    3.31,
    0.07,
    3.31,
    park ? (theme ? theme.turf : grass) : theme ? theme.lotPad : 0xd8c6ac,
    1,
  );
  // Subtle chamfered corner curbstones & cast-iron storm drains (zero PRNG touch).
  const curbCol = theme ? theme.coping : 0xe4dac6;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p(sx * 1.56, 0.058, sz * 1.66, 0.34, 0.042, 0.14, curbCol, 1);
      p(sx * 1.66, 0.058, sz * 1.56, 0.14, 0.042, 0.34, curbCol, 1);
    }
  }
  p(-0.92, 0.046, 1.71, 0.26, 0.018, 0.10, 0x44535d);
  p(0.92, 0.046, -1.71, 0.26, 0.018, 0.10, 0x44535d);
  if (selected || linked)
    for (const a of [-1, 1]) {
      p(
        1.68 * a,
        0.09,
        0,
        0.11,
        0.08,
        3.42,
        selected ? 0xffaf23 : 0xfff7bb,
        10,
      );
      p(
        0,
        0.09,
        1.68 * a,
        3.42,
        0.08,
        0.11,
        selected ? 0xffaf23 : 0xfff7bb,
        10,
      );
    }
  if (park && s.city?.grid[i] === 7) {
    districtBuiltPark(m, area);
  } else if (park && s.city) {
    districtEmptyLot(m, area, i);
    if (i === 11 && area === 2) {
      const pav = isLandmarksReady() ? createPavilionLandmark() : null;
      if (pav) {
        (m as unknown as { __pavilion?: T.Group }).__pavilion = pav;
      } else {
        // Procedural pavilion fallback for South Shore sand-bay lot 11 (?landmarks=fail)
        p(0.14, 0.09, 0.07, 2.02, 0.08, 2.02, 0xc9bca4, 2);
        p(0.14, 0.15, 0.07, 1.82, 0.08, 1.82, 0xcfa679, 2);
        for (let a = 0; a < 8; a++) {
          const t = (a * Math.PI) / 4;
          p(0.14 + 0.66 * Math.cos(t), 0.58, 0.07 + 0.66 * Math.sin(t), 0.072, 0.86, 0.072, 0xae5233, 2);
        }
        p(0.14, 1.01, 0.07, 2.08, 0.09, 2.08, cream, 2);
        p(0.14, 1.24, 0.07, 2.12, 0.38, 2.12, 0x428684, 4);
        p(0.14, 1.44, 0.07, 1.28, 0.075, 1.28, cream, 2);
        p(0.14, 1.62, 0.07, 1.24, 0.3, 1.24, 0x357472, 4);
        p(0.14, 1.79, 0.07, 0.34, 0.08, 0.34, amber, 2);
      }
    }
  } else if (park) {
    if (i === 11) {
      const pav = isLandmarksReady() ? createPavilionLandmark() : null;
      if (pav) {
        // Keep exact surrounding park benches/flowers/trees/stepping stones below, then append HD pavilion at end!
        (m as unknown as { __pavilion?: T.Group }).__pavilion = pav;
      } else {
        // Procedural fallback pavilion
        p(0.14, 0.09, 0.07, 2.02, 0.08, 2.02, 0xc9bca4, 2);
      p(0.14, 0.15, 0.07, 1.82, 0.08, 1.82, 0xcfa679, 2);
      // Front entrance steps facing the park path.
      p(0.14, 0.09, 1.04, 0.62, 0.06, 0.24, cream, 1);
      p(0.14, 0.135, 0.94, 0.58, 0.05, 0.18, 0xc9bca4, 1);
      for (let a = 0; a < 8; a++) {
        const t = (a * Math.PI) / 4;
        const cx = 0.14 + 0.66 * Math.cos(t),
          cz = 0.07 + 0.66 * Math.sin(t);
        p(cx, 0.58, cz, 0.072, 0.86, 0.072, 0xae5233, 2);
        p(cx, 0.19, cz, 0.12, 0.07, 0.12, cream, 2);
        p(
          0.14 + 0.7 * Math.cos(t),
          0.86,
          0.07 + 0.7 * Math.sin(t),
          0.097,
          0.14,
          0.097,
          0xffbc74,
          12,
        );
        // Waist-high balustrade rails between columns (keep south entrance bay open).
        if (a !== 1 && a !== 2) {
          const tNext = ((a + 1) * Math.PI) / 4;
          const mx = 0.14 + 0.63 * Math.cos((t + tNext) * 0.5);
          const mz = 0.07 + 0.63 * Math.sin((t + tNext) * 0.5);
          const ang = -((t + tNext) * 0.5);
          p(mx, 0.34, mz, 0.036, 0.04, 0.48, 0x9b4b31, 0, 0, ang);
          p(mx, 0.25, mz, 0.028, 0.14, 0.44, 0xd8a875, 0, 0, ang);
        }
      }
      // Curved interior timber bench & bronze estuary viewing telescope.
      p(0.14, 0.28, -0.34, 0.78, 0.055, 0.2, 0xb87643, 1);
      for (const bx of [-0.26, 0.26]) p(0.14 + bx, 0.22, -0.34, 0.05, 0.1, 0.16, ink);
      p(0.46, 0.34, 0.42, 0.032, 0.32, 0.032, ink, 2);
      p(0.49, 0.51, 0.46, 0.055, 0.22, 0.055, 0xd5a454, 2, 1.32, 0.42);
      // Double-tier sweeping teal eaves roof with upturned trim & golden finial spire.
      p(0.14, 1.01, 0.07, 2.08, 0.09, 2.08, cream, 2);
      p(0.14, 1.24, 0.07, 2.12, 0.38, 2.12, 0x428684, 4);
      p(0.14, 1.44, 0.07, 1.28, 0.075, 1.28, cream, 2);
      p(0.14, 1.62, 0.07, 1.24, 0.3, 1.24, 0x357472, 4);
      p(0.14, 1.79, 0.07, 0.34, 0.08, 0.34, amber, 2);
      p(0.14, 1.94, 0.07, 0.08, 0.24, 0.08, 0xf2c25c, 2);
      }
    } else if (i === 6) {
      for (const [x, z, h] of [
        [-0.48, 0.46, 0.73],
        [0.13, -0.28, 1.17],
        [0.72, 0.33, 0.87],
      ]) {
        p(x, 0.1, z, 0.87, 0.11, 0.87, cream, 2);
        p(x, 0.17, z, 0.76, 0.06, 0.76, mint, 2);
        p(x, h * 0.5 + 0.17, z, 0.044, h, 0.044, cream, 2);
        p(x, h + 0.14, z, 0.57, 0.31, 0.58, 0x8cb05d, 3);
        p(x, h + 0.16, z, 0.12, 0.41, 0.13, 0xffb746, 3);
      }
    } else if (i % 3 === 2) {
      p(0.1, 0.085, 0.07, 2.42, 0.06, 1.75, cream, 2);
      p(0.1, 0.13, 0.07, 2.25, 0.05, 1.57, mint, 2);
      for (let j = 0; j < 4; j++)
        p(-0.54 + j * 0.36, 0.17, 0.54, 0.25, 0.08, 0.19, cream, 2);
      // Nestled river pebbles around the elliptical pond rim (preserve PRNG for trees).
      const savedSeed = m.seed;
      const pebbles = [0xbeb2a1, 0x9ca29c, 0xd4c7b4, 0x8b867d];
      for (let k2 = 0; k2 < 22; k2++) {
        const a = (k2 / 22) * Math.PI * 2 + m.rand() * 0.18;
        const rx = 1.15 + (m.rand() - 0.5) * 0.1;
        const rz = 0.82 + (m.rand() - 0.5) * 0.08;
        const sz = 0.11 + m.rand() * 0.1;
        p(
          0.1 + Math.cos(a) * rx,
          0.125 + sz * 0.2,
          0.07 + Math.sin(a) * rz,
          sz * 1.3,
          sz * 0.65,
          sz,
          pebbles[k2 % 4],
          8,
          0,
          m.rand() * 3,
        );
      }
      m.seed = savedSeed;
      // Floating lily pads & subtle pink/cream lotus blossoms.
      for (const [lx, lz, ls, bloom] of [
        [-0.45, -0.22, 0.22, true],
        [-0.22, -0.34, 0.16, false],
        [0.48, -0.18, 0.24, true],
        [0.64, 0.05, 0.15, false],
        [0.24, -0.44, 0.17, true],
        [-0.68, 0.08, 0.18, false],
      ] as const) {
        p(lx, 0.164, lz, ls, 0.018, ls, 0x5c9c5e, 2);
        if (bloom) p(lx + 0.02, 0.185, lz, 0.085, 0.055, 0.085, lx > 0 ? 0xf6b8c4 : 0xfff3dc, 3);
      }
    } else if (i % 3 === 1) {
      // Miniature coastal meadow, limestone stepping stones & surveyor range poles (preserve PRNG).
      const savedSeed = m.seed;
      p(0, 0.068, 0.02, 2.72, 0.036, 2.48, 0x8fb56d, 1);
      p(-0.42, 0.079, -0.26, 1.54, 0.032, 1.24, 0xa3c47c, 1);
      p(0.56, 0.078, 0.34, 1.28, 0.03, 1.12, 0x99bd74, 1);
      for (const [fx, fz, fw, fd, ry] of [
        [-0.78, 0.66, 0.44, 0.28, 0.18],
        [-0.28, 0.42, 0.38, 0.24, -0.08],
        [0.18, 0.16, 0.42, 0.26, 0.12],
        [0.64, -0.14, 0.36, 0.24, -0.15],
        [0.98, -0.48, 0.32, 0.22, 0.22],
      ] as const) {
        p(fx, 0.09, fz, fw, 0.028, fd, 0xe6dcc8, 1, 0, ry);
      }
      // Corner timber rail fences framing the undeveloped harbor plot.
      for (const sx of [-1, 1]) {
        p(sx * 1.18, 0.16, -1.04, 0.055, 0.22, 0.055, 0x8f6239, 1);
        p(sx * 1.18, 0.16, -0.48, 0.055, 0.22, 0.055, 0x8f6239, 1);
        p(sx * 1.18, 0.21, -0.76, 0.035, 0.04, 0.62, 0xb88656, 1);
      }
      // Two red-white miniature surveyor stakes marking buildable bounds.
      for (const [px, pz] of [
        [-1.08, 0.96],
        [1.06, 0.92],
      ] as const) {
        p(px, 0.19, pz, 0.048, 0.28, 0.048, cream, 2);
        p(px, 0.31, pz, 0.052, 0.08, 0.052, coral, 2);
      }
      for (let w = 0; w < 9; w++) {
        const wx = -0.95 + m.rand() * 1.9;
        const wz = -0.88 + m.rand() * 1.72;
        p(wx, 0.105, wz, 0.095, 0.075, 0.095, w % 3 === 0 ? 0xffe07d : w % 3 === 1 ? 0xf6b8c4 : 0x74a85d, 3);
      }
      m.seed = savedSeed;
    }

    for (const a of [-0.7, 0.4]) {
      p(a, 0.23, 1.29, 0.69, 0.072, 0.23, 0xbf7d47);
      for (const dx of [-0.23, 0.23])
        p(a + dx, 0.15, 1.29, 0.057, 0.18, 0.17, ink);
      p(a, 0.34, 1.38, 0.68, 0.115, 0.04, 0xd79a5b);
    }
    for (let v = 0; v < 14; v++) {
      // Keep SW park flower cluster clear of the ±1.677 perimeter sidewalk & crosswalk corner
      const x = -1.22 + m.rand() * 0.36,
        z = 0.94 + m.rand() * 0.32;
      p(x, 0.14, z, 0.16, 0.17, 0.17, leaves[v % 5], 3);
      p(x, 0.24, z, 0.087, 0.067, 0.086, v % 2 ? 0xffb241 : 0xff8879, 3);
    }
    for (let a = 0; a < 9; a++) {
      // Inset west-edge trees/bushes clear of crosswalk sightlines (exact same m.rand() count!)
      const x = a < 5 ? -1.04 + m.rand() * 0.38 : -0.5 + m.rand() * 1.87,
        z = a < 5 ? -1.16 + a * 0.52 : -1.2 + m.rand() * 0.32;
      const height = 0.62 + m.rand() * 0.84;
      if (i === 6 && a < 6)
        m.part(x, 0.164, z, 0.36, 0.241, 0.36, leaves[a % 5], 3);
      // Leave the west pavement clear for the breakfast street commute.
      else if (s.city?.walkers && i === 9 && a < 5)
        m.tree(x + 0.58, z, height * 0.92);
      else m.tree(x, z, height);
    }
    for (let j = 0; j < (i % 3 ? 4 : 20); j++)
      p(
        m.rand() * 2.75 - 1.35,
        0.09,
        m.rand() * 2.75 - 1.35,
        0.13,
        0.13,
        0.12,
        j % 3 ? 0x78b648 : 0xffdd67,
        3,
      );
    for (let j = 0; j < 6; j++)
      p(
        0.56 + j * 0.14,
        0.075,
        1.42 - j * 0.3,
        0.42,
        0.025,
        0.21,
        0xffedb5,
        1,
        0,
        -0.4,
      );
  } else if (s.city && ![home,shops,power,port].includes(i) && k>=4){
    const faded = s.city.paused[i];
    const wardWall = [0xb7583d, cream, 0xf5ead4, 0x344e60][area];
    const wardTrim = [0xd99b43, 0x3c9189, 0xe88767, 0x74ceca][area];
    const accent = faded
      ? ink
      : area >= 0
        ? [wardTrim, coral, amber, mint, 0x448eb1, wardTrim, glass, coral, mint, amber][k - 4]
        : [mint, coral, amber, mint, coral, amber, glass, coral, mint, amber][k - 4];
    const craftFac = isCraftReady()
      ? createFacilityCraft(slotKey, k, area, faded, accent)
      : null;
    if (craftFac) {
      for (const z of [0.12, 0.73, 1.34]) districtTree(m, area, -1.4, z, 0.63);
      const out = m.finish();
      out.add(craftFac);
      return out;
    }
    if(k===8){
      m.tower(-.63,-.32,1.54,1.82,6,accent);
      m.tower(.84,.36,1.05,1.26,4,wardTrim);
    }else if(k===9||k===13){
      m.market(faded?0:4, area);
    }else if(k===6||k===11){
      for(const x of [-.72,.72]){
        p(x,.54,0,1.33,1,2.47,wardWall,1);
        p(x,1.08,0,1.38,.18,2.53,accent,1);
        for(let j=0;j<6;j++)p(x,1.2,-1+j*.4,1.19,.09,.32,glass,0,.22);
        p(x,.42,1.245,.86,.64,.04,ink);
        for(let j=0;j<5;j++)p(x,.17+j*.115,1.28,.78,.04,.025,accent);
        if(k===11){
          p(x,1.73,-.85,.34,1.43,.34,wardWall,2);
          for(const h of [2.08,2.33])p(x,h,-.85,.36,.12,.36,wardTrim,2);
        }
      }
    }else{
      m.tower(-.34,-.52,2.25,1.46,k===10?7:k===12?5:3,accent);
      p(.38,.41,.72,2.22,.75,1.24,wardWall,1);
      p(.38,.83,.72,2.31,.12,1.32,accent,1);
      for(let q=0;q<6;q++)p(-.48+q*.34,.45,1.35,.25,.5,.04,glass);
      if(k===5){
        for(const a of [0,1])p(.38,.914,.72,a?.19:.77,.06,a?.77:.19,coral);
      }else if(k===4){
        for(let q=0;q<5;q++)p(-.5+q*.44,.43,1.46,.09,.75,.09,cream,2);
        p(.38,.86,1.45,2.19,.12,.34,wardTrim);
      }else{
        p(.38,.98,.72,.84,.27,.84,ink,2);
        p(.38,1.13,.72,.72,.7,.72,area===2?0xf2a8b8:wardTrim,3);
      }
    }
    for(const z of [.12,.73,1.34]) districtTree(m, area, -1.4, z, 0.63);
  }else if(i===home&&s.city){
    const craftHome = isCraftReady()
      ? createWardHomeCraft(slotKey, s.city.area, s.city.growth)
      : null;
    if (craftHome) {
      const overflow = Math.max(0, read(s).stores - 4);
      const hdStalls = isAhTangShopReady() ? createBoardwalkStalls(overflow) : null;
      const out = m.finish();
      out.add(craftHome);
      if (hdStalls) out.add(hdStalls);
      return out;
    }
    waterfrontHomes(m,s.city.area,s.city.growth)
  } else if (i === home) {
    if (isLandmarksReady()) {
      const lm = createHomeLandmark();
      if (lm) {
        const overflow = Math.max(0, read(s).stores - 4);
        const hdStalls = isAhTangShopReady() ? createBoardwalkStalls(overflow) : null;
        const out = m.finish();
        out.add(lm);
        if (hdStalls) out.add(hdStalls);
        return out;
      }
    }
    m.tower(-0.64, -0.56, 1.45, 1.55, 7+(s.city?.area??0), [coral,mint,amber,glass][s.city?.area??0]);
    m.tower(0.82, -0.31, 1.14, 1.4, 5, amber);
    m.tower(0.28, 1, 1.44, 0.83, 2, coral);
    for (let j = 0; j < 4; j++) m.tree(-1.24 + j * 0.18, 0.24 + j * 0.38, 0.8);
  } else if (i === shops || k === 1) {
    const stores = i === shops ? read(s).stores : (s.city?.paused[i] ?? s.off[1]) ? 0 : 4;
    const useHero = isFocusedWard && i === shops && isAhTangShopReady();
    if (i === shops && area >= 0) districtShopsApron(m, area);
    m.market(stores, s.city?.area, useHero);
    const out = m.finish();
    if (useHero) {
      const streetGroup = createBreakfastStreet(stores);
      if (streetGroup) out.add(streetGroup);
    }
    return out;
  }
  else if (i === port) {
    const portAutomated = read(s).lost;
    const hdPort = isAhTangShopReady();
    m.crane(-0.68, 0.46, portAutomated, hdPort, area);
    if (s.sites[2] >= 0) m.crane(0.64, 0.46, portAutomated, hdPort, area);
    const cPalette = theme ? theme.containers : [coral, glass, amber, mint];
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const x = -1.03 + a * 1.02,
          z = -1.33 + b * 0.45;
        const cHex = cPalette[(a + b) % 4];
        p(x, 0.23, z, 0.96, 0.41, 0.4, cHex);
        // Matched steel frame rails, shipping-code plaque & corner castings (no mismatched brown ribs!)
        const ribCol = new T.Color(cHex).multiplyScalar(0.84).getHex();
        for (let q = 0; q < 7; q++)
          p(x - 0.38 + q * 0.13, 0.234, z + 0.201, 0.033, 0.35, 0.018, ribCol);
        p(x - 0.24, 0.34, z + 0.208, 0.20, 0.04, 0.008, cream);
        for (const cx of [-0.46, 0.46])
          for (const cy of [0.05, 0.41]) p(x + cx, cy, z + 0.195, 0.045, 0.042, 0.04, ink);
        if (b === 0) {
          const topHex = theme ? cPalette[(a + 1) % 4] : [amber, cream, coral][a];
          p(x, 0.62, z, 0.96, 0.38, 0.4, topHex);
          const topRib = new T.Color(topHex).multiplyScalar(0.84).getHex();
          for (let q = 0; q < 7; q++)
            p(x - 0.38 + q * 0.13, 0.624, z + 0.201, 0.032, 0.32, 0.018, topRib);
          p(x - 0.24, 0.72, z + 0.208, 0.20, 0.038, 0.008, cream);
        }
      }
    // Yellow/black safety hazard apron stripe & stacked wooden pallets (or district port shed).
    for (let s2 = 0; s2 < 10; s2++)
      p(
        -1.44 + s2 * 0.32,
        0.066,
        1.54,
        0.2,
        0.012,
        0.08,
        s2 % 2 ? (theme ? theme.craneTrim : ink) : theme ? theme.craneBoom : amber,
      );
    if (area === 0) {
      // 旧港：红砖记账小屋
      p(-1.28, 0.24, 1.08, 0.46, 0.36, 0.40, 0xb7583d, 1);
      p(-1.28, 0.45, 1.08, 0.52, 0.08, 0.46, cream, 1);
      p(-1.28, 0.26, 1.29, 0.20, 0.16, 0.02, 0xffd078, 10);
    } else if (area === 1) {
      // 学园湾：铜绿监测棚
      p(-1.28, 0.22, 1.08, 0.46, 0.32, 0.40, cream, 1);
      p(-1.28, 0.41, 1.08, 0.52, 0.07, 0.46, 0x3c9189, 1);
      p(-1.28, 0.25, 1.29, 0.26, 0.14, 0.02, glass);
    } else if (area === 2) {
      // 南岸：条纹海港遮阳棚
      for (const dx of [-0.18, 0.18]) p(-1.28 + dx, 0.25, 1.08, 0.04, 0.36, 0.04, 0x965b36);
      p(-1.28, 0.44, 1.08, 0.52, 0.07, 0.46, 0xe88767, 1, 0.15);
      p(-1.28, 0.46, 1.08, 0.22, 0.07, 0.48, cream, 1, 0.15);
    } else if (area === 3) {
      // 东堤：深板岩青色 AGV 调度舱
      p(-1.28, 0.25, 1.08, 0.48, 0.38, 0.42, 0x344e60, 1);
      p(-1.28, 0.46, 1.08, 0.52, 0.06, 0.46, 0x74ceca, 10);
      p(-1.28, 0.27, 1.30, 0.28, 0.14, 0.02, 0x74ceca, 10);
    } else {
      p(-1.28, 0.095, 1.05, 0.42, 0.05, 0.36, 0xb8844c);
      p(-1.28, 0.175, 1.05, 0.34, 0.12, 0.28, 0xd49d5e, 1);
      p(-1.28, 0.295, 1.05, 0.22, 0.12, 0.2, coral, 1);
    }
    if (hdPort) {
      const out = m.finish();
      const paneMat = new T.MeshStandardMaterial({
        color: portAutomated ? 0x8cdcd8 : 0xbbe2eb,
        transparent: true,
        opacity: 0.24,
        roughness: 0.08,
        metalness: 0.12,
        depthWrite: false,
        side: T.DoubleSide,
      });
      const xs = s.sites[2] >= 0 ? [-0.68, 0.64] : [-0.68];
      for (const gx of xs) {
        const cx = gx + 0.38, cy = 2.04, cz = 0.76;
        const cw = 0.44, cd = 0.50, ph = 0.26;
        const front = new T.Mesh(new T.PlaneGeometry(cd - 0.06, ph), paneMat);
        front.position.set(cx + cw * 0.5 - 0.015, cy, cz);
        front.rotation.y = Math.PI / 2;
        const sea = new T.Mesh(new T.PlaneGeometry(cw - 0.06, ph), paneMat);
        sea.position.set(cx, cy, cz + cd * 0.5 - 0.015);
        const yard = new T.Mesh(new T.PlaneGeometry(cw - 0.06, ph), paneMat);
        yard.position.set(cx, cy, cz - cd * 0.5 + 0.015);
        out.add(front, sea, yard);
      }
      return out;
    }
  } else if (i === power) {
    const upgraded = s.city ? s.city.grid[i] === 3 : s.sites[3] >= 0;
    if (area >= 0 && area !== 3) {
      const craftPower = isCraftReady()
        ? createWardPowerCraft(slotKey, area, upgraded)
        : null;
      if (craftPower) {
        const out = m.finish();
        out.add(craftPower);
        return out;
      }
      districtPowerPlant(m, area, upgraded);
      return m.finish();
    }
    if (area === 3) {
      // Sleek slate/cyan GIS portal frame framing Landmark_Power in East Embankment (north edge z = -1.28)
      p(0, 0.08, -1.28, 2.72, 0.06, 0.22, 0x344e60, 1);
      for (const px of [-1.18, 1.18]) p(px, 0.48, -1.28, 0.12, 0.78, 0.12, 0x344e60, 1);
      p(0, 0.88, -1.28, 2.52, 0.09, 0.12, 0x74ceca, 10);
    }
    if (isLandmarksReady()) {
      const lm = createPowerLandmark(upgraded);
      if (lm) {
        const out = m.finish();
        out.add(lm);
        return out;
      }
    }
    // Unified concrete foundation apron under cooling towers & solar bays.
    p(0, 0.085, 0.05, 3.04, 0.09, 2.86, 0xcbd0cc, 1);
    for (const x of [-0.75, 0.65]) {
      const h = s.sites[3] >= 0 ? 2.8 : 1.86;
      p(x, h * 0.5, -0.46, 1.14, h, 1.14, cream, 2);
      // Base stone collar ring for solid grounding.
      p(x, 0.16, -0.46, 1.22, 0.14, 1.22, 0x859aa0, 2);
      for (let a = 0; a < 3; a++)
        p(x, h - 0.13 - a * 0.29, -0.46, 1.17, 0.12, 1.17, a ? mint : coral, 2);
      p(x, h, -0.46, 0.87, 0.035, 0.87, ink, 2);
      p(x, h + 0.04, -0.46, 0.21, 0.12, 0.21, cream, 2);
      for (let j = 0; j < 9; j++) {
        const a = (j * Math.PI * 2) / 9;
        p(
          x + 0.26 * Math.cos(a),
          h + 0.03,
          -0.46 + 0.26 * Math.sin(a),
          0.29,
          0.042,
          0.092,
          0x859aa0,
          0,
          0.2,
          -a + 0.27,
        );
        p(
          x + 0.566 * Math.cos(a),
          0.54,
          -0.46 + 0.566 * Math.sin(a),
          0.043,
          0.92,
          0.048,
          0x859aa0,
        );
      }
      for (const u of [-1, 1])
        p(x + 0.09 * u, 0.52, 0.107, 0.027, 0.94, 0.039, ink);
      for (let q = 0; q < 7; q++)
        p(x, 0.17 + q * 0.124, 0.13, 0.21, 0.023, 0.02, ink);
      p(x, h - 0.32, -0.46, 1.18, 0.043, 1.18, 0x80ffe7, 12);
    }
    // Overhead coolant bridge pipe & flange collars connecting the twin towers.
    p(-0.05, 1.24, -0.46, 1.05, 0.12, 0.12, mint, 2, 0, 0, Math.PI / 2);
    for (const fx of [-0.28, -0.05, 0.18])
      p(fx, 1.24, -0.46, 0.16, 0.04, 0.16, ink, 2, 0, 0, Math.PI / 2);
    // Transformer substation cabinet with ceramic insulators & beacon lamp.
    p(1.28, 0.34, -0.08, 0.34, 0.44, 0.52, 0x7b9094, 1);
    for (const iz of [-0.22, -0.08, 0.06])
      p(1.28, 0.63, iz, 0.065, 0.16, 0.065, cream, 2);
    p(1.28, 0.72, 0.14, 0.075, 0.075, 0.075, amber, 12);
    // Solar array steel mounting rack legs & tilted photovoltaic panels.
    for (let a = 0; a < 4; a++) {
      p(-1.08 + a * 0.71, 0.51, 0.96, 0.65, 0.12, 1.09, glass, 0, 0.39);
      p(-1.08 + a * 0.71, 0.34, 0.58, 0.055, 0.42, 0.055, ink);
      p(-1.08 + a * 0.71, 0.23, 1.32, 0.055, 0.2, 0.055, ink);
    }
    p(0, 0.22, 0.96, 2.86, 0.22, 0.96, cream, 1);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++)
        p(
          -1.08 + i * 0.71,
          0.57 + (1.5 - j) * 0.091,
          0.984 + (j - 1.5) * 0.222,
          0.65,
          0.017,
          0.018,
          cream,
        );
      p(-1.08 + i * 0.71, 0.568, 0.984, 0.02, 0.02, 1.09, cream, 0, 0.39);
    }
  } else if (k === 0) {
    if (theme) {
      const curbCol = [0xb7583d, 0x3c9189, 0xe88767, 0x74ceca][area];
      for (const a of [-1, 1]) {
        p(1.56 * a, 0.075, 0, 0.09, 0.06, 3.16, curbCol, area === 3 ? 10 : 1);
        p(0, 0.075, 1.56 * a, 3.16, 0.06, 0.09, curbCol, area === 3 ? 10 : 1);
      }
    }
    if (isLandmarksReady()) {
      const active = !(s.city?.paused[i] ?? s.off[0]);
      const lm = createComputeLandmark(area >= 0 ? area * 12 + i : i, active);
      if (lm) {
        const out = m.finish();
        out.add(lm);
        return out;
      }
    }
    // Sculpted modular Edge Compute Station: stepped plinth, twin server wings,
    // glass skybridge gallery, cylindrical chillers & exposed cooling manifold.
    const active = !(s.city?.paused[i] ?? s.off[0]);
    const ledCol = active ? 0x68fff3 : glass;
    // Stepped concrete foundation plinth + recessed dark shadow reveal + entry steps.
    p(0, 0.1, 0, 3.04, 0.14, 2.94, cream, 1);
    p(0, 0.18, 0, 2.92, 0.05, 2.82, ink);
    for (let st = 0; st < 2; st++)
      p(-0.98 + st * 0.14, 0.07 + st * 0.05, 1.48, 0.46, 0.06, 0.22 - st * 0.08, cream);
    // Twin asymmetric modular server wings with vertical cooling louvers.
    for (const [wx, h, wz, wd] of [
      [-0.86, 2.15, -0.05, 2.38],
      [0.86, 1.62, 0.12, 2.08],
    ] as const) {
      p(wx, h / 2 + 0.2, wz, 0.96, h, wd, ink, 1);
      // Light anodized architectural cornice & base skirt.
      p(wx, h + 0.26, wz, 1.06, 0.16, wd + 0.1, cream, 1);
      p(wx, 0.29, wz, 1.02, 0.12, wd + 0.06, 0x859aa0, 1);
      // Vertical cooling louver fins on outer sides.
      const out = wx < 0 ? -0.495 : 0.495;
      for (let q = -3; q <= 3; q++)
        p(wx + out, h / 2 + 0.22, wz + q * (wd * 0.125), 0.04, h - 0.36, 0.055, cream);
      // Horizontal glowing status strips.
      for (let a = 0; a < Math.floor(h / 0.38); a++)
        p(wx, 0.48 + a * 0.36, wz, 1.0, 0.055, wd + 0.04, ledCol, 10);
      // Rear/front fiber glass accent strip.
      p(wx, h * 0.56, wz + wd * 0.51, 0.38, h * 0.72, 0.04, glass, 1);
    }
    // Framed glass skybridge gallery joining the two server wings.
    p(0, 1.18, 0.04, 0.92, 0.52, 0.86, glass, 1);
    p(0, 1.46, 0.04, 0.96, 0.08, 0.92, cream, 1);
    p(0, 0.91, 0.04, 0.96, 0.08, 0.92, cream, 1);
    for (const bx of [-0.24, 0, 0.24])
      p(bx, 1.18, 0.48, 0.032, 0.48, 0.04, cream);
    // Rooftop eco-planter bed on the lower wing.
    p(0.86, 1.97, 0.84, 0.74, 0.09, 0.42, 0x8cb05d, 1);
    for (let t = 0; t < 4; t++)
      p(0.62 + t * 0.16, 2.06, 0.84, 0.16, 0.14, 0.16, leaves[t % 5], 3);
    // Rooftop cylindrical chiller cooling towers with recessed wells & intake fans.
    for (const [cx, cz, cy] of [
      [-0.86, -0.56, 2.41],
      [-0.86, 0.44, 2.41],
      [0.86, -0.32, 1.88],
    ] as const) {
      p(cx, cy + 0.15, cz, 0.68, 0.26, 0.68, cream, 2);
      p(cx, cy + 0.29, cz, 0.54, 0.05, 0.54, ink, 2);
      p(cx, cy + 0.31, cz, 0.16, 0.06, 0.16, coral, 2);
      for (let b = 0; b < 3; b++)
        p(cx, cy + 0.305, cz, 0.46, 0.02, 0.07, 0x859aa0, 0, 0, (b * Math.PI) / 3);
    }
    // Exposed overhead cooling pipe manifold linking towers across the roof bridge.
    for (const pz of [-0.22, 0.24]) {
      p(0, 1.72, pz, 1.82, 0.09, 0.09, mint, 2, 0, 0, Math.PI / 2);
      for (const px of [-0.42, 0.42]) p(px, 1.56, pz, 0.06, 0.32, 0.06, ink, 2);
    }
    // Corner telemetry mast with glowing beacon tip.
    p(-1.26, 2.95, -0.95, 0.05, 1.12, 0.05, ink, 2);
    p(-1.26, 3.55, -0.95, 0.11, 0.11, 0.11, active ? coral : ink, 12);
  }
  if(i===home){
    const overflow = Math.max(0, read(s).stores - 4);
    const hdStalls = isAhTangShopReady() ? createBoardwalkStalls(overflow) : null;
    if (hdStalls) {
      const out = m.finish();
      out.add(hdStalls);
      return out;
    }
    // Pop-up stalls along the harbour promenade, one for each overflow business.
    for(let n=0;n<overflow;n++){
      const x=-.93+n*.92,z=2.19
      p(x,.2,z,.69,.34,.32,cream,1)
      for(const sign of [-1,1]){
        p(x+sign*.29,.48,z,.035,.62,.035,ink,2)
        p(x+sign*.24,.09,z+.17,.15,.043,.15,ink,2,Math.PI/2)
      }
      for(let j=-2;j<=2;j++){
        p(x+j*.157,.8,z,.16,.07,.55,j%2?cream:[coral,mint,amber][n],0,.12)
        p(x+j*.13,.424,z,.095,.115,.11,j%2?amber:coral,3)
      }
      p(x,.695,z+.08,.52,.046,.054,0xffcf71,10)
    }
  }
  const out = m.finish();
  const pav = (m as unknown as { __pavilion?: T.Group }).__pavilion;
  if (pav) out.add(pav);
  return out;
}
export function city(area = -1, viaductHalfSpan = 25) {
  void viaductHalfSpan;
  const m = new Model(),
    p = m.part.bind(m);
  const theme = area >= 0 ? DISTRICT_THEMES[area] : null;
  const skyPrefix = `${area >= 0 ? `w${area}` : "pro"}-sky`;
  clearCraftPrefix(`${skyPrefix}-`);
  const extraGroups: T.Group[] = [];
  p(0, -0.49, 0, 16.48, 0.8, 12.48, theme ? theme.seawall : 0x92796c, 1);
  p(0, -0.105, 0, 16.36, 0.14, 12.36, theme ? theme.road : 0x75818b);
  const dashCol = theme ? theme.mark : 0xe7dfd0;
  for (let i = -8; i <= 8; i += 4)
    for (let j = -5.9; j < 6; j += 0.65)
      p(i, -0.028, j, 0.032, 0.01, 0.24, dashCol);
  for (let i = -6; i <= 6; i += 4)
    for (let j = -7.9; j < 8; j += 0.65)
      p(j, -0.027, i, 0.24, 0.01, 0.032, dashCol);
  // Subtle north/south granite shoulder curbs framing the quay street edge.
  p(0, -0.032, -6.14, 16.32, 0.036, 0.12, theme ? theme.coping : 0xd8cdb9);
  p(0, -0.032, 5.99, 16.32, 0.032, 0.1, theme ? theme.coping : 0xd8cdb9);
  if (theme && theme.laneAccent) {
    for (const edge of [-1, 1]) {
      for (const i of [-4, 0, 4])
        p(i + edge * 0.24, -0.028, 0, 0.026, 0.01, 11.7, theme.laneAccent, area === 3 ? 10 : 0);
      for (const i of [-2, 2])
        p(0, -0.028, i + edge * 0.24, 15.6, 0.01, 0.026, theme.laneAccent, area === 3 ? 10 : 0);
    }
  }
  for (let a = -1; a <= 1; a++)
    for (let b of [-2, 2]) {
      for (let j = -2; j <= 2; j++)
        p(a * 4 + j * 0.102, -0.019, b + 0.37, 0.06, 0.018, 0.24, theme ? theme.mark : cream);
      p(a * 4 - 0.32, 0.31, b - 0.31, 0.038, 0.65, 0.038, ink);
      p(a * 4 - 0.32, 0.64, b - 0.31, 0.13, 0.18, 0.13, 0xffdc91, 12);
    }
  for (const side of [-1, 1]) {
    for (let j = -2; j <= 2; j++)
      p(-side * 0.69, -0.019, side * 2 + j * 0.1, 0.37, 0.018, 0.065, theme ? theme.mark : cream);
    p(-side * 0.97, 0.33, side * 2.33, 0.045, 0.75, 0.045, ink);
    p(-side * 0.97, 0.704, side * 2.33, 0.09, 0.26, 0.123, ink);
  }
  for (let a = -7.8; a < 8; a += 0.51) {
    p(a, -0.045, 6.24, 0.49, 0.13, 0.46, theme ? theme.boardwalk : 0xc08b5e);
    p(a, 0.03, 6.32, 0.038, 0.03, 0.05, ink);
    if (Math.abs(a - 2) > 2 && Math.floor((a + 8) * 2) % 3 === 0) {
      p(a, 0.277, 6.39, 0.059, 0.48, 0.059, ink);
      p(a, 0.54, 6.39, 0.12, 0.14, 0.12, area === 3 ? 0x74ceca : 0xffc46b, 12);
    }
    if (Math.floor((a + 8) * 2) % 5 === 0) {
      if (!theme || theme.fenders) {
        // Cast-iron mooring bollards, coiled rope & heavy rubber tire fenders along industrial quay.
        p(a + 0.12, 0.095, 6.38, 0.1, 0.14, 0.1, ink, 2);
        p(a + 0.12, 0.17, 6.38, 0.135, 0.036, 0.135, ink, 2);
        p(a + 0.12, 0.06, 6.38, 0.16, 0.035, 0.16, 0xc99f62, 2);
        p(a + 0.12, -0.22, 6.49, 0.34, 0.34, 0.12, 0x1e232e, 2, Math.PI / 2);
        p(a + 0.12, -0.22, 6.535, 0.15, 0.15, 0.08, 0x3b444f, 2, Math.PI / 2);
        p(a + 0.12, -0.02, 6.44, 0.08, 0.22, 0.05, ink);
        if (area === 3) p(a + 0.12, 0.21, 6.38, 0.08, 0.05, 0.08, 0x74ceca, 12);
      } else {
        // White/copper coastal promenade balustrade posts (学园湾 / 南岸)
        const postCol = area === 1 ? 0x3c9189 : cream;
        p(a + 0.12, 0.14, 6.39, 0.08, 0.26, 0.08, postCol, 2);
        p(a + 0.12, 0.28, 6.39, 0.11, 0.05, 0.11, area === 1 ? 0xecab59 : 0xe88767, 2);
      }
    }
  }
  // Continuous dressed granite coping blocks framing the harbor quay rim (zero PRNG touch).
  for (let a = -7.6; a <= 7.8; a += 1.02) {
    p(a, -0.015, 6.45, 0.98, 0.075, 0.14, theme ? theme.coping : 0xd8cdb9, 1);
  }
  for (let a = -8; a <= 8; a += 0.53) {
    p(a, -0.27, 6.2, 0.18, 0.69, 0.18, ink, 2);
    p(a, 0.048, 6.2, 0.14, 0.042, 0.14, theme ? theme.seawall : 0x5c6b75, 2);
  }
  for (let a = -6; a < 6; a += 0.58) {
    if (area === 1 || area === 2) continue;
    p(8.2, -0.23, a, 0.21, 0.68, 0.21, ink, 2);
    if ((!theme || theme.fenders) && Math.floor((a + 6) * 2) % 4 === 0) {
      p(8.26, -0.22, a, 0.11, 0.30, 0.30, 0x1e232e, 2, 0, 0, Math.PI / 2);
    }
  }
  coastalStreetProps(m, area);
  if (area >= 0) {
    districtBackdrop(m, area);
  } else {
  // Neighbouring district across the channel
  p(-6, -0.51, -10.7, 23, 0.99, 6.2, theme ? theme.seawall : 0xc5aa87, 1);
  p(-6, -0.05, -10.7, 23, 0.17, 6.1, theme ? theme.turf : grass, 1);
  for (let i = 0; i < 11; i++) {
    const x = i * 1.91 - 15;
    if (i === 8 || i === 5) {
      // Stepped glass observatory with a planted sky deck
      for (let j = 0; j < 3; j++) {
        const w = 1.86 - j * 0.32,
          h = 2.05 - j * 0.14;
        p(x, j * 2 + 1, -11.5, w, h, 2.08 - j * 0.25, glass, 1);
        for (let b = -2; b <= 2; b++) {
          p(
            x + w * b * 0.19,
            j * 2 + 1,
            -10.46 - j * 0.125,
            0.06,
            h,
            0.075,
            cream,
          );
          p(x + w * 0.5, j * 2 + 1, -11.5 + b * 0.32, 0.075, h, 0.065, cream);
        }
        p(x, j * 2 + h, -11.5, w + 0.16, 0.16, 2.18 - j * 0.25, cream, 1);
        p(x, j * 2 + h + 0.12, -11.5, w, 0.15, 2.08 - j * 0.25, mint, 1);
        for (let t = 0; t < 6; t++)
          p(
            x - 0.42 + t * 0.17,
            j * 2 + h + 0.22,
            -10.54 - j * 0.125,
            0.2,
            0.23,
            0.21,
            leaves[t % 5],
            3,
          );
      }
      p(x, 6.19, -11.5, 0.66, 0.82, 0.76, glass, 1);
      p(x, 6.67, -11.5, 0.81, 0.12, 0.91, cream, 1);
      p(x, 7.06, -11.5, 0.045, 0.78, 0.045, ink);
      p(x, 7.46, -11.5, 0.1, 0.1, 0.1, coral, 12);
    } else
      m.tower(
        x,
        -11.43,
        1.78,
        2.1,
        [6, 9, 5, 7, 10, 9, 13, 10, 8, 12, 5][i],
        i % 2 ? mint : coral,
      );
    if (i % 3 !== 0) m.tower(x, -9.32, 1.5, 1.44, 3 + (i % 4), cream);
  }
  for (let j = 0; j < 55; j++) {
    const tx = -16 + m.rand() * 21;
    const tz = -7.91 - m.rand() * 0.58;
    const th = 0.63 + m.rand() * 0.92;
    m.tree(tx, tz, th);
  }
  for (let j = 0; j < 22; j++) {
    const tx = -10.3 + m.rand() * 2;
    const tz = -7.8 - m.rand() * 4;
    m.tree(tx, tz, 1.3);
  }
  // Elevated rail crossing with flared pier capitals, footings, steel rails & catenary portals.
    for (let x = -24; x <= 24; x += 3) {
      p(x, -0.1, -6.92, 0.34, 1.56, 0.44, cream, 1);
      p(x, 0.52, -6.92, 0.56, 0.16, 0.68, cream, 1);
      p(x, -0.72, -6.92, 0.62, 0.24, 0.68, 0x859aa0, 1);
    }
    p(0, 0.68, -6.92, 50, 0.26, 0.68, cream);
    p(0, 0.81, -6.92, 50, 0.06, 0.48, ink);
    for (const rz of [-6.78, -7.06])
      p(0, 0.855, rz, 50, 0.032, 0.04, 0x859aa0);
    // Overhead catenary portal masts spanning the viaduct.
    for (let x = -18; x <= 18; x += 6) {
      for (const z of [-6.58, -7.26])
        p(x, 1.32, z, 0.055, 1.05, 0.055, ink);
      p(x, 1.82, -6.92, 0.05, 0.05, 0.72, ink);
    }
    // Curbs and safety lights on the elevated guideway.
    for (const z of [-6.61, -7.23]) {
      p(0, 0.85, z, 50, 0.064, 0.07, 0x99afb6);
      for (let a = -17; a <= 17; a += 1.25)
        p(a, 0.9, z, 0.29, 0.05, 0.055, 0xffcc84, 10);
    }
  }
  if (!theme || theme.turbines) {
    [9.6, 12.4, 15.2].forEach((x, idx) => {
      const tw = isCraftReady()
        ? createTurbineTowerCraft(`${skyPrefix}-turb${idx}`, x, -3.95)
        : null;
      if (tw) {
        extraGroups.push(tw);
      } else {
        p(x, 1.32, -3.95, 0.13, 4.12, 0.13, cream, 2);
        p(x, -0.41, -3.95, 0.48, 0.68, 0.48, amber, 2);
      }
    });
  }
  if (area > 0) {
    const bcn = isCraftReady()
      ? createWardBeaconCraft(`${skyPrefix}-beacon`, area)
      : null;
    if (bcn) {
      extraGroups.push(bcn);
    } else {
      districtHeadlandBeacon(m, area);
    }
    const out = m.finish();
    extraGroups.forEach((eg) => out.add(eg));
    return out;
  }
  if (isLandmarksReady()) {
    const lm = createLighthouseLandmark();
    if (lm) {
      const out = m.finish();
      extraGroups.forEach((eg) => out.add(eg));
      out.add(lm);
      return out;
    }
  }
  const x = -2.6,
    z = 10.65;
  // Two-tier masonry lighthouse terrace & stone landing steps down to shore.
  p(x, -0.04, z, 1.46, 0.48, 1.46, 0xd2ab7a, 2);
  p(x, 0.22, z, 1.14, 0.12, 1.14, cream, 2);
  for (let st = 0; st < 3; st++)
    p(x + 0.68 + st * 0.16, 0.12 - st * 0.1, z + 0.28, 0.22, 0.12, 0.42, 0xcab393);
  // Whitewashed keeper's cottage beside the lighthouse with coral pitched roof & warm window.
  p(x - 0.78, 0.32, z + 0.14, 0.66, 0.48, 0.56, cream, 1);
  p(x - 0.78, 0.62, z + 0.02, 0.74, 0.08, 0.4, coral, 0, -0.46);
  p(x - 0.78, 0.62, z + 0.26, 0.74, 0.08, 0.4, coral, 0, 0.46);
  p(x - 0.78, 0.33, z + 0.43, 0.2, 0.18, 0.03, 0xffcc70, 10);
  p(x - 1.02, 0.69, z + 0.04, 0.1, 0.22, 0.1, ink);
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    p(
      x + 0.54 * Math.cos(a),
      2.45,
      z + 0.54 * Math.sin(a),
      0.036,
      0.29,
      0.036,
      ink,
    );
    p(
      x + 0.54 * Math.cos(a),
      2.6,
      z + 0.54 * Math.sin(a),
      0.04,
      0.035,
      0.3,
      ink,
      0,
      -a,
    );
    if (j % 2 === 0)
      p(
        x + 0.346 * Math.cos(a),
        2.58,
        z + 0.346 * Math.sin(a),
        0.044,
        0.5,
        0.043,
        ink,
      );
  }
  for (const h of [0.6, 1.43, 2.03]) p(x + 0.43, h, z, 0.046, 0.29, 0.149, ink);
  // Recessed maritime timber door facing the quay.
  p(x + 0.41, 0.34, z + 0.16, 0.06, 0.34, 0.2, 0x8f4e32);
  p(x, 3.3, z, 0.04, 0.52, 0.04, ink);
  p(x + 0.14, 3.45, z, 0.29, 0.16, 0.03, coral);
  // Flared base skirt + classic red/white striped tower + cantilevered gallery collar.
  p(x, 0.26, z, 0.98, 0.42, 0.98, cream, 2);
  p(x, 1, z, 0.86, 2.5, 0.86, cream, 2);
  for (let j = 0; j < 3; j++)
    p(x, 0.19 + j * 0.84, z, 0.88, 0.37, 0.88, coral, 2);
  p(x, 2.18, z, 1.06, 0.1, 1.06, cream, 2);
  p(x, 2.28, z, 1.21, 0.13, 1.21, ink, 2);
  p(x, 2.57, z, 0.69, 0.54, 0.69, 0xffce4e, 12);
  p(x, 3, z, 1.06, 0.42, 1.06, coral, 4);
  p(x, 3.22, z, 0.26, 0.14, 0.26, amber, 2);
  const out = m.finish();
  extraGroups.forEach((eg) => out.add(eg));
  return out;
}
function hullGeometry(halfLen: number, halfBeam: number, depth: number) {
  const s = new T.Shape();
  s.moveTo(halfLen, 0);
  s.quadraticCurveTo(halfLen * 0.78, halfBeam * 0.92, halfLen * 0.25, halfBeam);
  s.lineTo(-halfLen * 0.72, halfBeam);
  s.quadraticCurveTo(-halfLen * 1.02, halfBeam * 0.88, -halfLen * 0.96, 0);
  s.quadraticCurveTo(-halfLen * 1.02, -halfBeam * 0.88, -halfLen * 0.72, -halfBeam);
  s.lineTo(halfLen * 0.25, -halfBeam);
  s.quadraticCurveTo(halfLen * 0.78, -halfBeam * 0.92, halfLen, 0);
  const geo = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}
export function vessel() {
  const g = new T.Group();
  // Streamlined curved V-bow hull + anti-fouling red waterline boot + deck cap.
  const mainHull = new T.Mesh(hullGeometry(2.22, 0.62, 0.34), clay);
  mainHull.position.y = 0.34;
  mainHull.material = clay.clone();
  (mainHull.material as T.MeshStandardMaterial).color.setHex(ink);
  mainHull.castShadow = mainHull.receiveShadow = true;
  const bootHull = new T.Mesh(hullGeometry(2.14, 0.59, 0.22), clay);
  bootHull.position.y = 0.07;
  bootHull.material = clay.clone();
  (bootHull.material as T.MeshStandardMaterial).color.setHex(coral);
  bootHull.castShadow = bootHull.receiveShadow = true;
  // Crisp white Plimsoll waterline stripe between anti-fouling red boot and navy hull.
  const stripeHull = new T.Mesh(hullGeometry(2.185, 0.615, 0.032), clay);
  stripeHull.position.y = 0.095;
  stripeHull.material = clay.clone();
  (stripeHull.material as T.MeshStandardMaterial).color.setHex(cream);
  g.add(mainHull, bootHull, stripeHull);

  const m = new Model(),
    p = m.part.bind(m);
  // Crisp white weather deck & raised forecastle bow deck.
  p(-0.18, 0.38, 0, 3.35, 0.06, 1.08, cream, 1);
  p(1.52, 0.44, 0, 0.82, 0.14, 0.72, cream, 1);
  p(1.88, 0.5, 0, 0.28, 0.18, 0.36, ink, 1);
  // Bulbous bow nose & twin bow anchors with hawsepipe pockets.
  p(2.2, -0.02, 0, 0.28, 0.18, 0.2, coral, 2, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    p(1.68, 0.26, side * 0.46, 0.14, 0.14, 0.05, ink);
    p(1.68, 0.26, side * 0.485, 0.06, 0.06, 0.025, 0x1b222a, 2, Math.PI / 2);
    // Bridge wing safety rail bars.
    p(-1.42, 1.27, side * 0.61, 0.72, 0.026, 0.026, cream);
    // Black rubber pier fenders along the side hull.
    for (let f = 0; f < 4; f++)
      p(-1.1 + f * 0.72, 0.16, side * 0.635, 0.14, 0.16, 0.045, 0x222838, 2, Math.PI / 2);
  }
  // Stepped superstructure, angled bridge wings & wheelhouse windows.
  p(-1.38, 0.72, 0, 0.88, 0.66, 0.96, cream, 1);
  p(-1.42, 1.11, 0, 0.72, 0.26, 1.24, cream, 1);
  p(-1.38, 1.13, 0, 0.74, 0.14, 1.26, glass, 1);
  p(-1.44, 1.28, 0, 0.78, 0.06, 0.96, cream, 1);
  // Striped funnel with exhaust stack.
  p(-1.58, 1.51, 0, 0.29, 0.42, 0.44, coral, 1);
  p(-1.58, 1.54, 0, 0.3, 0.08, 0.46, cream);
  p(-1.58, 1.74, 0, 0.22, 0.09, 0.32, ink);
  // Twin bright orange lifeboats on side davits.
  for (const side of [-1, 1]) {
    p(-1.32, 0.66, side * 0.56, 0.42, 0.14, 0.17, 0xff7632, 2, 0, 0, Math.PI / 2);
    p(-1.32, 0.68, side * 0.56, 0.38, 0.05, 0.18, cream);
  }
  // Navigation lights (port red, starboard mint, masthead amber).
  p(-1.38, 1.24, 0.635, 0.08, 0.08, 0.05, 0x56ffaa, 12);
  p(-1.38, 1.24, -0.635, 0.08, 0.08, 0.05, 0xff4632, 12);
  // Cargo containers stacked on deck.
  for (let j = 0; j < 4; j++)
    for (let k = 0; k < 2; k++)
      p(
        -0.52 + j * 0.62,
        0.61,
        k * 0.49 - 0.245,
        0.57,
        j % 2 ? 0.42 : 0.66,
        0.44,
        [coral, mint, amber, cream, glass][j + k],
      );
  for (let i = -2; i <= 2; i++)
    p(-1.01, 1.13, i * 0.18, 0.03, 0.15, 0.03, cream);
  // Radar & signal mast (rotating radar scanner bar mounted separately).
  p(-1.2, 1.62, 0, 0.044, 0.72, 0.044, ink);
  p(-1.2, 1.88, 0, 0.04, 0.045, 0.66, cream);
  p(-1.2, 2.0, 0, 0.09, 0.09, 0.09, 0xffdf80, 12);
  const radarScanner = new T.Mesh(
    new T.BoxGeometry(0.055, 0.036, 0.46),
    new T.MeshStandardMaterial({ color: cream, roughness: 0.35, metalness: 0.2 }),
  );
  radarScanner.name = "ShipRadar";
  radarScanner.position.set(-1.2, 1.94, 0);
  g.add(radarScanner);
  // Foremast at the bow.
  p(1.56, 0.88, 0, 0.036, 0.78, 0.036, cream);
  p(1.56, 1.28, 0, 0.075, 0.075, 0.075, 0xffe49c, 12);
  // Side deck railings.
  for (const a of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      p(-1.66 + j * 0.44, 0.48, a * 0.52, 0.03, 0.16, 0.03, cream);
    p(-0.12, 0.56, a * 0.52, 3.24, 0.03, 0.034, cream);
  }
  g.add(m.finish());
  return g;
}
