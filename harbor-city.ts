import * as T from "three";
import { getRetrofitSpec, type RetrofitId } from "./evolution.ts";
import { weather } from "./finishes.ts";
import { city, ink, cream, coral, amber, mint } from "./models.ts";
import { shipMotion } from "./motion.ts";
import {
  WARD_POSES,
  CITY_RAIL_POINTS,
  BAY_CAPE,
  wardToWorld,
} from "./relief.ts";
import { read, type State } from "./game.ts";
import type { SceneAudioContext } from "./audio.ts";
import { computeSceneAudioProfile } from "./audio.ts";

export type CityCell = { root: T.Group; key: string };

export type NeighborDockRig = {
  ship: T.Group;
  hoist: T.Mesh;
  steamMat: T.ShaderMaterial;
  steamMesh: T.InstancedMesh;
  phaseOffset: number;
};

export type CityWard = {
  area: number;
  group: T.Group;
  skyline: T.Group;
  cells: CityCell[];
  dockRig: NeighborDockRig;
};

export interface HarborCityRig {
  cityRailCurve: T.CatmullRomCurve3;
  cityWards: CityWard[];
  ensureCityWards(): void;
  markSkyDirty(): void;
  syncNeighborHalos(activeW: number): void;
  createRetrofitAccent(rid: RetrofitId): T.Group | null;
  updateActiveCity(
    s: State,
    t: number,
    skylineArea: number,
    inPhoto: boolean,
    audioCtx: SceneAudioContext,
  ): void;
  hideOverlays(): void;
  dispose(): void;
}

export function createHarborCityRig(
  cityStage: T.Group,
  activeStage: T.Group,
  haloMat: T.ShaderMaterial,
  haloTmp: T.Object3D,
  haloCol: T.Color,
  rectWaterGeo: T.PlaneGeometry,
  rectWaterMat: T.ShaderMaterial,
): HarborCityRig {
  const cityRailCurve = new T.CatmullRomCurve3(
    CITY_RAIL_POINTS.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );

  // Cross-bay energy/traffic arteries
  const arteryGroup = new T.Group();
  const bridgeCurve = new T.CatmullRomCurve3([
    new T.Vector3(BAY_CAPE[0], 1.35, BAY_CAPE[1]),
    new T.Vector3(
      (BAY_CAPE[0] + WARD_POSES[3].x) * 0.5,
      2.35,
      (BAY_CAPE[1] + WARD_POSES[3].z) * 0.5,
    ),
    new T.Vector3(WARD_POSES[3].x, 1.35, WARD_POSES[3].z),
  ]);
  const ferryCurve = new T.CatmullRomCurve3([
    new T.Vector3(WARD_POSES[0].x + 2, 0.25, WARD_POSES[0].z + 5),
    new T.Vector3(-4, 0.25, 3),
    new T.Vector3(WARD_POSES[2].x + 1, 0.25, WARD_POSES[2].z - 5),
    new T.Vector3(WARD_POSES[3].x - 5, 0.25, WARD_POSES[3].z + 3),
  ]);
  const artDotGeo = new T.SphereGeometry(0.28, 10, 8);
  const bridgeDotMat = new T.MeshBasicMaterial({ color: 0x45e0d4, depthTest: false });
  const railDotMat = new T.MeshBasicMaterial({ color: 0x7be08a, depthTest: false });
  const ferryDotMat = new T.MeshBasicMaterial({ color: 0xffc65a, depthTest: false });
  const bridgeDots = [0, 1, 2].map(() => {
    const m = new T.Mesh(artDotGeo, bridgeDotMat);
    m.renderOrder = 12;
    arteryGroup.add(m);
    return m;
  });
  const railDots = [0, 1].map(() => {
    const m = new T.Mesh(artDotGeo, railDotMat);
    m.renderOrder = 12;
    arteryGroup.add(m);
    return m;
  });
  const ferryDots = [0, 1].map(() => {
    const m = new T.Mesh(artDotGeo, ferryDotMat);
    m.renderOrder = 12;
    arteryGroup.add(m);
    return m;
  });
  cityStage.add(arteryGroup);

  // Claimed spatial combo beacon rings
  const comboBeaconGroup = new T.Group();
  const comboRingGeo = new T.RingGeometry(1.55, 1.88, 28);
  comboRingGeo.rotateX(-Math.PI / 2);
  let lastComboKey = "";
  cityStage.add(comboBeaconGroup);
  const syncComboBeacons = (anchors?: { ward: number; tile: number; color: number }[]) => {
    const key = anchors?.map((a) => `${a.ward}:${a.tile}:${a.color}`).join("|") ?? "";
    if (key === lastComboKey) return;
    lastComboKey = key;
    comboBeaconGroup.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.Material) o.material.dispose();
    });
    comboBeaconGroup.clear();
    if (!anchors?.length) return;
    for (const a of anchors) {
      const lx = 4 * ((a.tile % 4) - 1.5);
      const lz = 4 * (Math.floor(a.tile / 4) - 1);
      const [wx, wz] = wardToWorld(a.ward, lx, lz);
      const ring = new T.Mesh(
        comboRingGeo,
        new T.MeshBasicMaterial({
          color: a.color,
          transparent: true,
          opacity: 0.72,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.set(wx, 0.22, wz);
      comboBeaconGroup.add(ring);
    }
  };

  // Neighbor ward night halos
  const wardHaloSpecs: [number, number, number, number, number][] = [];
  const wardHaloOwner: number[] = [];
  for (let w = 0; w < 4; w++) {
    const pushHalo = (lx: number, y: number, lz: number, sz: number, c: number) => {
      const [wx, wz] = wardToWorld(w, lx, lz);
      wardHaloSpecs.push([wx, y, wz, sz, c]);
      wardHaloOwner.push(w);
    };
    if (w === 0) pushHalo(-2.6, 2.57, 10.65, 2.25, 0xffd278);
    for (const a of [-1, 0, 1])
      for (const b of [-2, 2])
        pushHalo(a * 4 - 0.32, 0.64, b - 0.31, 0.88, 0xffcf7a);
    for (let a = -7.8; a < 8; a += 0.51)
      if (Math.abs(a - 2) > 2 && Math.floor((a + 8) * 2) % 3 === 0)
        pushHalo(a, 0.54, 6.39, 0.72, w === 3 ? 0x74ceca : 0xffbd66);
  }
  const neighborHalos = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    haloMat,
    wardHaloSpecs.length,
  );
  neighborHalos.frustumCulled = false;
  const syncNeighborHalos = (activeW: number) => {
    wardHaloSpecs.forEach(([x, y, z, sz, c], idx) => {
      haloTmp.position.set(x, y, z);
      haloTmp.scale.setScalar(wardHaloOwner[idx] === activeW ? 0 : sz);
      haloTmp.updateMatrix();
      neighborHalos.setMatrixAt(idx, haloTmp.matrix);
      neighborHalos.setColorAt(idx, haloCol.setHex(c));
    });
    neighborHalos.instanceMatrix.needsUpdate = true;
    if (neighborHalos.instanceColor) neighborHalos.instanceColor.needsUpdate = true;
  };
  cityStage.add(neighborHalos);

  // Shared neighbor dock rigs (G1)
  const sharedNeighborSteamGeo = new T.PlaneGeometry(1, 1);
  const sharedHullGeo = new T.BoxGeometry(2.8, 0.56, 0.96);
  const sharedCabinGeo = new T.BoxGeometry(0.68, 0.58, 0.74);
  const sharedBoxGeo = new T.BoxGeometry(0.62, 0.34, 0.48);
  const sharedHoistGeo = new T.BoxGeometry(0.45, 0.14, 0.36);
  const sharedHullMat = new T.MeshStandardMaterial({ color: ink, roughness: 0.62, metalness: 0.2 });
  const sharedCabinMat = new T.MeshStandardMaterial({ color: cream, roughness: 0.58 });
  const sharedBoxAMat = new T.MeshStandardMaterial({ color: coral, roughness: 0.56 });
  const sharedBoxBMat = new T.MeshStandardMaterial({ color: mint, roughness: 0.56 });
  const sharedHoistMat = new T.MeshStandardMaterial({ color: amber, roughness: 0.45, metalness: 0.3 });

  const makeNeighborDockRig = (w: number): NeighborDockRig => {
    const ship = new T.Group();
    const hull = new T.Mesh(sharedHullGeo, sharedHullMat);
    hull.position.y = 0.22;
    const cabin = new T.Mesh(sharedCabinGeo, sharedCabinMat);
    cabin.position.set(-0.92, 0.74, 0);
    const c1 = new T.Mesh(sharedBoxGeo, sharedBoxAMat);
    c1.position.set(0.15, 0.66, 0);
    const c2 = new T.Mesh(sharedBoxGeo, sharedBoxBMat);
    c2.position.set(0.82, 0.66, 0);
    ship.add(hull, cabin, c1, c2);
    ship.position.set(1.84, -0.58, 7.28);
    const hoist = new T.Mesh(sharedHoistGeo, sharedHoistMat);
    hoist.position.set(1.32, 1.42, 4.98);
    const steamMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        clock: { value: 0 },
        count: { value: 4 },
        volume: { value: 0.85 },
        dusk: weather.dusk,
        gold: weather.gold,
      },
      vertexShader: `uniform float clock,count,volume;varying vec2 v;varying float alpha,age;
 void main(){
 float id=float(gl_InstanceID),shop=floor(id/6.);
 float a=fract(id/6.+clock*.34+shop*.21);
 float k=mod(shop,2.);
 vec3 at=vec3(-2.+(k-.5)*1.45+.3,1.48,-4.+(floor(shop/2.)-.5)*1.52+.19);
 at.y+=1.2*a;at.x+=0.85*a*(.38+.2*sin(id*4.+a*3.8+clock*.8));
 vec4 mv=modelViewMatrix*vec4(at,1.);
 mv.xy+=position.xy*(.22+.75*a)*0.95;
 gl_Position=projectionMatrix*mv;v=uv;age=a;
 alpha=volume*step(shop+.5,count)*.30*smoothstep(0.,.18,a)*(1.-smoothstep(.26,1.,a));
 }`,
      fragmentShader: `varying vec2 v;varying float alpha,age;uniform float dusk,gold;
 void main(){
 vec2 c=v-.5;float d=length(c);float puff=1.-smoothstep(.08,.48,d);
 vec3 col=mix(mix(vec3(.92,.95,.98),vec3(1.,.86,.68),gold*.7),vec3(.42,.50,.66),dusk*.72);
 gl_FragColor=vec4(col,alpha*puff);}`,
    });
    const steamMesh = new T.InstancedMesh(sharedNeighborSteamGeo, steamMat, 24);
    steamMesh.frustumCulled = false;
    steamMesh.renderOrder = 3;
    return { ship, hoist, steamMat, steamMesh, phaseOffset: w * 9.5 };
  };

  let cityWards: CityWard[] = [];
  let citySkyDirty = true;
  const ensureCityWards = () => {
    if (cityWards.length === 4 && !citySkyDirty) return;
    if (cityWards.length === 4 && citySkyDirty) {
      cityWards.forEach((w) => {
        w.group.remove(w.skyline);
        w.skyline.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose();
        });
        w.skyline = city(w.area);
        w.group.add(w.skyline);
      });
      citySkyDirty = false;
      return;
    }
    cityWards = [0, 1, 2, 3].map((w) => {
      const wp = WARD_POSES[w];
      const group = new T.Group();
      group.position.set(wp.x, 0, wp.z);
      group.rotation.y = wp.yaw;
      const skyG = city(w);
      group.add(skyG);
      if (w === 1) {
        const canalWater = new T.Mesh(rectWaterGeo, rectWaterMat);
        canalWater.position.set(0, -0.105, -6.92);
        canalWater.scale.set(16.2, 1, 0.88);
        group.add(canalWater);
      }
      const dockRig = makeNeighborDockRig(w);
      group.add(dockRig.ship, dockRig.hoist, dockRig.steamMesh);
      const cells = Array.from({ length: 12 }, (_, i) => {
        const cx = 4 * ((i % 4) - 1.5),
          cz = 4 * (Math.floor(i / 4) - 1);
        const root = new T.Group();
        root.position.set(cx, 0, cz);
        group.add(root);
        return { root, key: "" };
      });
      cityStage.add(group);
      return { area: w, group, skyline: skyG, cells, dockRig };
    });
    citySkyDirty = false;
  };

  // G2: Tier-2 Retrofit 3D rooftop accent module
  const retrofitRingGeo = new T.TorusGeometry(0.46, 0.065, 8, 20);
  retrofitRingGeo.rotateX(Math.PI / 2);
  const retrofitPodGeo = new T.BoxGeometry(0.32, 0.24, 0.32);
  const createRetrofitAccent = (rid: RetrofitId): T.Group | null => {
    const sp = getRetrofitSpec(rid);
    if (!sp) return null;
    const g = new T.Group();
    g.name = "RetrofitAccent_" + rid;
    const mat = new T.MeshStandardMaterial({
      color: sp.accentHex,
      emissive: sp.accentHex,
      emissiveIntensity: 0.32,
      roughness: 0.38,
      metalness: 0.28,
    });
    const ring = new T.Mesh(retrofitRingGeo, mat);
    ring.position.set(0, 1.38, 0);
    const podA = new T.Mesh(retrofitPodGeo, mat);
    podA.position.set(-0.42, 1.46, -0.35);
    const podB = new T.Mesh(retrofitPodGeo, mat);
    podB.position.set(0.42, 1.46, 0.35);
    g.add(ring, podA, podB);
    return g;
  };

  // G3: Proactive Cradle AI pale-cyan inspection drones
  const cradleDroneGroup = new T.Group();
  cradleDroneGroup.name = "CradleInspectionDrones";
  cradleDroneGroup.visible = false;
  const droneBodyGeo = new T.CylinderGeometry(0.14, 0.16, 0.075, 8);
  const droneArmGeo = new T.BoxGeometry(0.48, 0.025, 0.045);
  const droneMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  const droneFrameMat = new T.MeshStandardMaterial({ color: ink, roughness: 0.4, metalness: 0.6 });
  const cradleDrones = Array.from({ length: 4 }, (_, idx) => {
    const dg = new T.Group();
    const core = new T.Mesh(droneBodyGeo, droneFrameMat);
    const armA = new T.Mesh(droneArmGeo, droneFrameMat);
    const armB = new T.Mesh(droneArmGeo, droneFrameMat);
    armB.rotation.y = Math.PI / 2;
    const eye = new T.Mesh(new T.SphereGeometry(0.068, 8, 6), droneMat);
    eye.position.y = -0.05;
    dg.add(core, armA, armB, eye);
    dg.position.set(idx * 1.4 - 2, 2.35, 0);
    cradleDroneGroup.add(dg);
    return dg;
  });
  activeStage.add(cradleDroneGroup);

  function updateActiveCity(
    s: State,
    t: number,
    skylineArea: number,
    inPhoto: boolean,
    audioCtx: SceneAudioContext,
  ) {
    if (!s.city) return;
    const art = s.city.arteries;
    const sc = s.city.supplyChains;
    arteryGroup.visible = !inPhoto;
    if (arteryGroup.visible) {
      const bState =
        art?.bridge && art.bridge !== "idle"
          ? art.bridge
          : sc?.severed
            ? "blocked"
            : sc?.bridge
              ? "active"
              : "idle";
      bridgeDotMat.color.setHex(
        bState === "blocked" ? 0xff5a42 : bState === "backup" ? 0x52e0a4 : 0x45e0d4,
      );
      const bSpeed = bState === "blocked" ? 0.06 : bState === "active" ? 0.28 : 0.14;
      bridgeDots.forEach((d, idx) => {
        d.visible = bState !== "idle";
        if (d.visible) bridgeCurve.getPoint((t * bSpeed + idx / 3) % 1, d.position);
      });
      railDots.forEach((d, idx) => {
        d.visible = Boolean(art?.rail || sc?.rail);
        if (d.visible) cityRailCurve.getPoint((t * 0.14 + idx * 0.5) % 1, d.position);
      });
      ferryDots.forEach((d, idx) => {
        d.visible = Boolean(art?.ferry || sc?.ferry);
        if (d.visible) ferryCurve.getPoint((t * 0.1 * (art?.cargoScale ?? 1) + idx * 0.5) % 1, d.position);
      });
    }
    let neighborShipsVisible = 0;
    for (const wObj of cityWards) {
      const isNeighbor = wObj.area !== skylineArea;
      const rig = wObj.dockRig;
      rig.ship.visible = isNeighbor;
      rig.hoist.visible = isNeighbor;
      rig.steamMesh.visible = isNeighbor;
      if (isNeighbor && wObj.group.visible) {
        neighborShipsVisible++;
        const nsm = shipMotion(t + rig.phaseOffset);
        rig.ship.position.set(nsm.x, nsm.y, nsm.z);
        const running = Boolean(s.city.fullPortAuto?.[wObj.area]);
        rig.hoist.position.set(
          1.32,
          running ? 0.92 + Math.sin(t * 1.4 + wObj.area) * 0.34 : 1.42,
          running ? 4.98 + Math.cos(t * 0.9 + wObj.area) * 0.32 : 4.98,
        );
        rig.steamMat.uniforms.clock.value = t + wObj.area * 1.3;
        rig.steamMat.uniforms.count.value = s.city.wardShops?.[wObj.area] ?? read(s).stores;
        rig.steamMat.uniforms.volume.value = s.city.rain ? 0.35 : 0.85;
      }
    }
    const crVis = s.city.cradleVisual;
    const droneCount = crVis?.droneCount ?? 0;
    cradleDroneGroup.visible = droneCount > 0 && !inPhoto;
    if (cradleDroneGroup.visible) {
      droneMat.color.setHex(
        crVis?.driftAlert
          ? Math.sin(t * 7.2) > 0
            ? 0xff5a42
            : 0xffb84a
          : crVis?.audited
            ? 0x52e0a4
            : 0x45e6df,
      );
      cradleDrones.forEach((dg, idx) => {
        dg.visible = idx < droneCount;
        if (dg.visible) {
          const ang = t * (0.48 + idx * 0.08) + idx * (Math.PI / 2);
          dg.position.set(
            Math.cos(ang) * (3.2 + (idx % 2) * 1.8),
            2.25 + Math.sin(t * 2.1 + idx) * 0.24,
            Math.sin(ang) * (2.6 + (idx % 2) * 1.2) + 1.0,
          );
          dg.rotation.y = -ang;
        }
      });
    }
    (window as Window & { __PORTSIM_UPGRADE_X50__?: object }).__PORTSIM_UPGRADE_X50__ = {
      neighborShipsVisible,
      activeRetrofits: Object.keys(s.city.retrofits ?? {}).length,
      droneCount,
      campaignChapter: s.city.campaignChapter ?? 0,
      supplyChains: s.city.supplyChains ?? null,
      audioProfile: computeSceneAudioProfile(audioCtx),
    };
    syncComboBeacons(s.city.comboAnchors);
    comboBeaconGroup.visible = !inPhoto && !!s.city.comboAnchors?.length;
    if (comboBeaconGroup.visible) {
      const pulse = 0.96 + Math.sin(t * 2.6) * 0.05;
      comboBeaconGroup.children.forEach((ch) => {
        ch.scale.set(pulse, 1, pulse);
      });
    }
  }

  function hideOverlays() {
    arteryGroup.visible = false;
    comboBeaconGroup.visible = false;
    cradleDroneGroup.visible = false;
  }

  function dispose() {
    artDotGeo.dispose();
    bridgeDotMat.dispose();
    railDotMat.dispose();
    ferryDotMat.dispose();
    comboRingGeo.dispose();
    sharedNeighborSteamGeo.dispose();
    sharedHullGeo.dispose();
    sharedCabinGeo.dispose();
    sharedBoxGeo.dispose();
    sharedHoistGeo.dispose();
    sharedHullMat.dispose();
    sharedCabinMat.dispose();
    sharedBoxAMat.dispose();
    sharedBoxBMat.dispose();
    sharedHoistMat.dispose();
    retrofitRingGeo.dispose();
    retrofitPodGeo.dispose();
    droneBodyGeo.dispose();
    droneArmGeo.dispose();
    droneMat.dispose();
    droneFrameMat.dispose();
    comboBeaconGroup.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.Material) o.material.dispose();
    });
    cityWards.forEach((w) => {
      w.dockRig.steamMat.dispose();
      w.dockRig.steamMesh.dispose();
    });
    neighborHalos.geometry.dispose();
    neighborHalos.dispose();
  }

  return {
    cityRailCurve,
    get cityWards() {
      return cityWards;
    },
    ensureCityWards,
    markSkyDirty: () => {
      citySkyDirty = true;
    },
    syncNeighborHalos,
    createRetrofitAccent,
    updateActiveCity,
    hideOverlays,
    dispose,
  };
}
