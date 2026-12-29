import * as T from "three";
import { wardToWorld } from "./relief.ts";

export interface WardCullTarget {
  area: number;
  group: T.Group;
  skyline: T.Group;
  cells: { root: T.Group; key: string }[];
}

export interface HarborCullStats {
  visibleWards: number;
  culledWards: number;
  visibleCells: number;
  culledCells: number;
  wardSyncsSkipped: number;
  wardSyncsExecuted: number;
  forceShowAll: boolean;
}

export function computeWardStateDigest(
  w: number,
  isFocus: boolean,
  sel: number,
  stores: number,
  growth: number,
  portAuto: boolean,
  powUpg: boolean,
  assetFlags: string,
  wg: readonly number[],
  wp: readonly boolean[],
  retrofits: Record<number, string> | undefined,
  focusLabels = "",
): string {
  const base = w * 12;
  let ret = "";
  if (retrofits) {
    for (let i = 0; i < 12; i++) {
      const r = retrofits[base + i];
      if (r) ret += `${i}:${r},`;
    }
  }
  const gStr = wg.join(",");
  let pMask = 0;
  for (let i = 0; i < 12; i++) {
    if (wp[i]) pMask |= 1 << i;
  }
  return `${isFocus ? 1 : 0}|${isFocus ? sel : -1}|${stores}|${growth}|${portAuto ? 1 : 0}|${powUpg ? 1 : 0}|${assetFlags}|${gStr}|${pMask}|${ret}|${isFocus ? focusLabels : ""}`;
}

// 8 world-space corners of an oriented ward-local box (exact OBB, zero rotated-AABB bloat).
type OrientedBoxCorners = readonly T.Vector3[];

function makeOBBCorners(
  w: number,
  minLX: number,
  maxLX: number,
  minLZ: number,
  maxLZ: number,
  minY: number,
  maxY: number,
  padLocal: number,
): OrientedBoxCorners {
  const x0 = minLX - padLocal;
  const x1 = maxLX + padLocal;
  const z0 = minLZ - padLocal;
  const z1 = maxLZ + padLocal;
  const pts: [number, number][] = [
    wardToWorld(w, x0, z0),
    wardToWorld(w, x1, z0),
    wardToWorld(w, x0, z1),
    wardToWorld(w, x1, z1),
  ];
  const out: T.Vector3[] = [];
  for (const [wx, wz] of pts) {
    out.push(new T.Vector3(wx, minY, wz));
    out.push(new T.Vector3(wx, maxY, wz));
  }
  return out;
}

// Sea plane sits at y = -0.63 in optics.ts. We test tight real-world OBB bounds
// against BOTH mainVP and mirrorVP so reflections never pop while off-screen
// rotated wards cull tightly with zero empty-ocean AABB corner bloat.
const SEA_Y = -0.63;
const WARD_Y_MIN = -1.8;
const WARD_Y_MAX = 6.2;

export interface HarborWardCuller {
  stats: HarborCullStats;
  shouldSyncWard(w: number, digest: string): boolean;
  invalidateDigests(): void;
  syncCulling(
    camera: T.OrthographicCamera,
    cityWards: readonly WardCullTarget[],
    skylineArea: number,
    forceShowAll: boolean,
  ): void;
}

export function createHarborWardCuller(): HarborWardCuller {
  const wardOBBs: OrientedBoxCorners[] = [];
  const skylineOBBs: OrientedBoxCorners[] = [];
  const cellOBBs: OrientedBoxCorners[][] = [];

  for (let w = 0; w < 4; w++) {
    // Include harbor dock rigs & Ward 3 east wind-farm bridge.
    const maxLX = w === 3 ? 19.5 : 13.5;
    wardOBBs.push(makeOBBCorners(w, -13.5, maxLX, -11.5, 10.5, WARD_Y_MIN, WARD_Y_MAX, 3.2));
    skylineOBBs.push(makeOBBCorners(w, -13.5, maxLX, -11.5, 10.5, WARD_Y_MIN, WARD_Y_MAX, 2.8));
    const cells: OrientedBoxCorners[] = [];
    for (let i = 0; i < 12; i++) {
      const cx = 4 * ((i % 4) - 1.5);
      const cz = 4 * (Math.floor(i / 4) - 1);
      cells.push(makeOBBCorners(w, cx - 2.3, cx + 2.3, cz - 2.3, cz + 2.3, -1.2, 5.8, 2.0));
    }
    cellOBBs.push(cells);
  }

  const lastDigests: string[] = ["", "", "", ""];
  const mainVP = new T.Matrix4();
  const mirrorVP = new T.Matrix4();
  const mirrorCam = new T.OrthographicCamera();
  const forward = new T.Vector3();
  const tmp = new T.Vector3();

  const stats: HarborCullStats = {
    visibleWards: 4,
    culledWards: 0,
    visibleCells: 48,
    culledCells: 0,
    wardSyncsSkipped: 0,
    wardSyncsExecuted: 0,
    forceShowAll: true,
  };

  function obbHitsVP(corners: OrientedBoxCorners, vp: T.Matrix4): boolean {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (let i = 0; i < 8; i++) {
      tmp.copy(corners[i]).applyMatrix4(vp);
      if (tmp.x < minX) minX = tmp.x;
      if (tmp.x > maxX) maxX = tmp.x;
      if (tmp.y < minY) minY = tmp.y;
      if (tmp.y > maxY) maxY = tmp.y;
      if (tmp.z < minZ) minZ = tmp.z;
      if (tmp.z > maxZ) maxZ = tmp.z;
    }
    return !(maxX < -1 || minX > 1 || maxY < -1 || minY > 1 || maxZ < -1 || minZ > 1);
  }

  function isVisible(corners: OrientedBoxCorners): boolean {
    return obbHitsVP(corners, mainVP) || obbHitsVP(corners, mirrorVP);
  }

  function shouldSyncWard(w: number, digest: string): boolean {
    if (w < 0 || w > 3) return true;
    if (lastDigests[w] === digest) {
      stats.wardSyncsSkipped++;
      return false;
    }
    lastDigests[w] = digest;
    stats.wardSyncsExecuted++;
    return true;
  }

  function invalidateDigests() {
    lastDigests[0] = "";
    lastDigests[1] = "";
    lastDigests[2] = "";
    lastDigests[3] = "";
  }

  function syncCulling(
    camera: T.OrthographicCamera,
    cityWards: readonly WardCullTarget[],
    skylineArea: number,
    forceShowAll: boolean,
  ) {
    if (!cityWards.length || skylineArea < 0) return;
    stats.forceShowAll = forceShowAll;
    if (forceShowAll) {
      for (const wObj of cityWards) {
        wObj.group.visible = true;
        wObj.skyline.visible = true;
        for (const c of wObj.cells) c.root.visible = true;
      }
      stats.visibleWards = cityWards.length;
      stats.culledWards = 0;
      stats.visibleCells = cityWards.length * 12;
      stats.culledCells = 0;
      return;
    }

    mainVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    mirrorCam.copy(camera);
    mirrorCam.position.y = 2 * SEA_Y - camera.position.y;
    camera.getWorldDirection(forward);
    forward.y *= -1;
    mirrorCam.lookAt(forward.add(mirrorCam.position));
    mirrorCam.updateProjectionMatrix();
    mirrorCam.updateMatrixWorld(true);
    mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse);

    let visW = 0,
      culW = 0,
      visC = 0,
      culC = 0;
    for (const wObj of cityWards) {
      const w = wObj.area;
      if (w === skylineArea) {
        wObj.group.visible = true;
        wObj.skyline.visible = true;
        for (const c of wObj.cells) c.root.visible = true;
        visW++;
        visC += 12;
        continue;
      }
      if (!isVisible(wardOBBs[w])) {
        wObj.group.visible = false;
        culW++;
        culC += 12;
        continue;
      }
      wObj.group.visible = true;
      wObj.skyline.visible = isVisible(skylineOBBs[w]);
      let anyCellVis = false;
      for (let i = 0; i < wObj.cells.length; i++) {
        const cv = isVisible(cellOBBs[w][i]);
        wObj.cells[i].root.visible = cv;
        if (cv) {
          visC++;
          anyCellVis = true;
        } else {
          culC++;
        }
      }
      if (anyCellVis || wObj.skyline.visible) visW++;
      else culW++;
    }
    stats.visibleWards = visW;
    stats.culledWards = culW;
    stats.visibleCells = visC;
    stats.culledCells = culC;
  }

  return {
    stats,
    shouldSyncWard,
    invalidateDigests,
    syncCulling,
  };
}
