import * as T from "three";
import { WARD_POSES, wardToWorld } from "./relief.ts";

export interface GhostStats {
  active: boolean;
  area: number;
  tile: number;
  kind: number;
  landingActive: boolean;
}

declare global {
  interface Window {
    __PORTSIM_GHOST_STATS__?: GhostStats;
  }
}

function addBox(
  group: T.Group,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const geo = new T.BoxGeometry(w, h, d);
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 4;
  group.add(mesh);
}

function addCyl(
  group: T.Group,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  rt: number,
  rb: number,
  h: number,
  segs = 12,
) {
  const geo = new T.CylinderGeometry(rt, rb, h, segs);
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 4;
  group.add(mesh);
}

function populateSilhouette(group: T.Group, mat: T.Material, kind: number) {
  switch (kind) {
    case 0: // 算力站: twin cooling monoliths & bridge duct
      addBox(group, mat, -0.58, 0.72, -0.1, 0.92, 1.38, 1.5);
      addBox(group, mat, 0.56, 0.52, 0.16, 0.88, 0.98, 1.36);
      addBox(group, mat, 0, 0.98, -0.1, 0.6, 0.24, 0.44);
      addBox(group, mat, -0.58, 1.48, -0.1, 0.7, 0.18, 0.95);
      break;
    case 1: // 集市: 2x2 awning stalls
    case 9: // 合作社
    case 13: // 供销社
      for (const sx of [-0.68, 0.68]) {
        for (const sz of [-0.66, 0.66]) {
          addBox(group, mat, sx, 0.44, sz, 0.96, 0.76, 0.9);
          addBox(group, mat, sx, 0.92, sz, 1.12, 0.18, 1.06);
        }
      }
      break;
    case 2: // 无人港: portal gantry crane + containers
      for (const sx of [-0.95, 0.95]) {
        addBox(group, mat, sx, 1.05, -0.3, 0.2, 2.0, 1.6);
      }
      addBox(group, mat, 0, 2.08, 0.1, 2.55, 0.24, 0.52);
      addBox(group, mat, -0.52, 0.3, 0.58, 0.9, 0.46, 0.46);
      addBox(group, mat, 0.52, 0.3, 0.58, 0.9, 0.46, 0.46);
      break;
    case 3: // 独立电网: twin cooling/battery towers & wind mast
      addCyl(group, mat, -0.55, 0.78, -0.25, 0.36, 0.54, 1.48);
      addCyl(group, mat, 0.58, 0.64, -0.25, 0.3, 0.45, 1.2);
      addBox(group, mat, 0, 0.24, 0.65, 2.0, 0.34, 0.78);
      addCyl(group, mat, 0.98, 1.25, 0.55, 0.08, 0.12, 2.3, 8);
      break;
    case 4: // 大学: stepped hall + dome
      addBox(group, mat, 0, 0.48, 0.2, 2.25, 0.84, 1.45);
      addBox(group, mat, 0, 1.08, -0.35, 1.6, 0.75, 1.1);
      addCyl(group, mat, 0, 1.62, -0.35, 0.12, 0.58, 0.46, 14);
      break;
    case 5: // 医院: cross-wing clinic + beacon roof
      addBox(group, mat, 0, 0.68, 0, 2.2, 1.26, 0.96);
      addBox(group, mat, 0, 0.68, 0, 0.96, 1.26, 2.2);
      addBox(group, mat, 0, 1.42, 0, 0.78, 0.18, 0.24);
      addBox(group, mat, 0, 1.42, 0, 0.24, 0.18, 0.78);
      break;
    case 6: // 工坊
    case 11: // 工厂
      addBox(group, mat, -0.66, 0.56, 0, 1.2, 1.02, 2.3);
      addBox(group, mat, 0.66, 0.56, 0, 1.2, 1.02, 2.3);
      if (kind === 11) {
        addCyl(group, mat, -0.66, 1.65, -0.78, 0.18, 0.24, 1.3);
        addCyl(group, mat, 0.66, 1.65, -0.78, 0.18, 0.24, 1.3);
      }
      break;
    case 7: // 公园: canopy clusters & central pergola
      addBox(group, mat, 0, 0.42, 0, 1.4, 0.16, 1.2);
      for (const [cx, cz, h] of [
        [-0.85, -0.7, 0.9],
        [0.88, -0.65, 1.05],
        [-0.75, 0.78, 0.78],
        [0.82, 0.82, 0.86],
      ]) {
        addCyl(group, mat, cx, h * 0.5 + 0.12, cz, 0.08, 0.1, h, 8);
        addCyl(group, mat, cx, h + 0.25, cz, 0.22, 0.44, 0.55, 10);
      }
      break;
    case 8: // 住宅: stepped residential towers
      addBox(group, mat, -0.58, 1.15, -0.22, 1.36, 2.2, 1.56);
      addBox(group, mat, 0.72, 0.78, 0.28, 1.04, 1.46, 1.2);
      break;
    case 10: // 研究院: sleek lab spire
      addBox(group, mat, -0.28, 1.28, -0.34, 1.9, 2.48, 1.32);
      addBox(group, mat, 0.34, 0.46, 0.68, 1.85, 0.82, 1.12);
      break;
    case 12: // 创意楼: loft studio + skylight atrium
      addBox(group, mat, -0.25, 0.92, -0.28, 2.0, 1.74, 1.35);
      addBox(group, mat, 0.36, 0.44, 0.72, 1.7, 0.78, 1.0);
      break;
    default:
      addBox(group, mat, 0, 0.55, 0, 1.8, 1.0, 1.8);
      break;
  }
}

function disposeGroupGeos(group: T.Group) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  group.clear();
}

export function createHarborGhostRig(parent: T.Object3D) {
  const ghostMat = new T.MeshStandardMaterial({
    color: 0x62ece6,
    emissive: 0x2fd0c9,
    emissiveIntensity: 0.48,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const bracketMat = new T.MeshBasicMaterial({
    color: 0xffd268,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const root = new T.Group();
  root.visible = false;
  const silhouette = new T.Group();
  const brackets = new T.Group();
  const armGeo = new T.BoxGeometry(0.72, 0.06, 0.12);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hArm = new T.Mesh(armGeo, bracketMat);
      hArm.position.set(sx * 1.24, 0.11, sz * 1.54);
      hArm.renderOrder = 5;
      const vArm = new T.Mesh(armGeo, bracketMat);
      vArm.rotation.y = Math.PI / 2;
      vArm.position.set(sx * 1.54, 0.11, sz * 1.24);
      vArm.renderOrder = 5;
      brackets.add(hArm, vArm);
    }
  }
  root.add(silhouette, brackets);
  parent.add(root);

  // Reusable landing shockwave ring + 8 rising dust puffs.
  const fxRoot = new T.Group();
  fxRoot.visible = false;
  const ringGeo = new T.RingGeometry(0.45, 0.64, 28);
  const ringMat = new T.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const ring = new T.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  ring.renderOrder = 5;
  fxRoot.add(ring);

  const puffGeo = new T.IcosahedronGeometry(0.22, 0);
  const puffMat = new T.MeshBasicMaterial({
    color: 0xf4ead4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const puffs = Array.from({ length: 8 }, () => {
    const m = new T.Mesh(puffGeo, puffMat);
    m.renderOrder = 5;
    fxRoot.add(m);
    return m;
  });
  parent.add(fxRoot);

  let curArea = -99;
  let curTile = -1;
  let curKind = -1;
  let popStart = -10;
  let landingStart = -10;

  function placeAt(obj: T.Object3D, area: number, tileIdx: number) {
    const lx = 4 * ((tileIdx % 4) - 1.5);
    const lz = 4 * (Math.floor(tileIdx / 4) - 1);
    if (area >= 0 && WARD_POSES[area]) {
      const [wx, wz] = wardToWorld(area, lx, lz);
      obj.position.set(wx, 0.06, wz);
      obj.rotation.y = WARD_POSES[area].yaw;
    } else {
      obj.position.set(lx, 0.06, lz);
      obj.rotation.y = 0;
    }
  }

  function syncGhost(area: number, tileIdx: number, kind: number, t: number) {
    const active = tileIdx >= 0 && tileIdx < 12 && kind >= 0;
    if (!active) {
      root.visible = false;
      curTile = -1;
      curKind = -1;
      if (typeof window !== "undefined") {
        window.__PORTSIM_GHOST_STATS__ = {
          active: false,
          area,
          tile: -1,
          kind: -1,
          landingActive: fxRoot.visible,
        };
      }
      return;
    }
    if (tileIdx !== curTile || kind !== curKind || area !== curArea) {
      curArea = area;
      curTile = tileIdx;
      curKind = kind;
      popStart = t;
      disposeGroupGeos(silhouette);
      const isAuto = kind === 2;
      ghostMat.color.setHex(isAuto ? 0xffb95f : 0x62ece6);
      ghostMat.emissive.setHex(isAuto ? 0xf28d30 : 0x2fd0c9);
      bracketMat.color.setHex(isAuto ? 0xff9f45 : 0xffd268);
      populateSilhouette(silhouette, ghostMat, kind);
      placeAt(root, area, tileIdx);
    }
    root.visible = true;
    const popU = Math.min(1, Math.max(0, (t - popStart) / 0.16));
    const popS =
      popU >= 1 ? 1 : 0.82 + 0.24 * Math.sin(popU * Math.PI * 0.75) + 0.18 * popU;
    silhouette.scale.set(popS, popS, popS);
    ghostMat.opacity = 0.42 + 0.13 * Math.sin(t * 5.2);
    bracketMat.opacity = 0.74 + 0.22 * Math.sin(t * 4.4);
    if (typeof window !== "undefined") {
      window.__PORTSIM_GHOST_STATS__ = {
        active: true,
        area,
        tile: tileIdx,
        kind,
        landingActive: fxRoot.visible,
      };
    }
  }

  function triggerLanding(area: number, tileIdx: number, t: number) {
    if (tileIdx < 0 || tileIdx >= 12) return;
    placeAt(fxRoot, area, tileIdx);
    landingStart = t;
    fxRoot.visible = true;
  }

  function update(t: number) {
    if (!fxRoot.visible) return;
    const u = (t - landingStart) / 0.65;
    if (u < 0 || u >= 1) {
      fxRoot.visible = false;
      ringMat.opacity = 0;
      puffMat.opacity = 0;
      return;
    }
    const ease = 1 - (1 - u) ** 3;
    const rScale = 1 + ease * 3.1;
    ring.scale.set(rScale, rScale, 1);
    ringMat.opacity = (1 - u) * 0.78;
    puffMat.opacity = (1 - u) * 0.62;
    puffs.forEach((m, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const dist = 0.85 + ease * 1.45;
      m.position.set(
        Math.cos(a) * dist,
        0.16 + Math.sin(u * Math.PI) * 0.58 + (i % 2) * 0.12,
        Math.sin(a) * dist,
      );
      const s = 0.7 + ease * 0.9;
      m.scale.setScalar(s);
    });
  }

  function dispose() {
    disposeGroupGeos(silhouette);
    armGeo.dispose();
    ringGeo.dispose();
    puffGeo.dispose();
    ghostMat.dispose();
    bracketMat.dispose();
    ringMat.dispose();
    puffMat.dispose();
    root.removeFromParent();
    fxRoot.removeFromParent();
  }

  return { syncGhost, triggerLanding, update, dispose };
}
