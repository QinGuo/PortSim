/// <reference path="./art/runtime/glb.d.ts" />
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import shopGlbBase64 from "virtual:ah-tang-shop.glb";
import { resolveGlbSource } from "./glb-source.ts";
import { illumination, weather } from "./finishes";

type TangModelFn = (lite?: boolean) => T.Group;
type NeighborOverlayFn = (j: 0 | 1 | 3) => T.Group;
let lazyTangModelFn: TangModelFn | null = null;
let lazyNeighborFn: NeighborOverlayFn | null = null;
let closeupLoadStarted = false;

function ensureCloseupDetailLoaded() {
  if (closeupLoadStarted || (lazyTangModelFn && lazyNeighborFn)) return;
  closeupLoadStarted = true;
  Promise.all([import("./tang-model.ts"), import("./tang-neighbors.ts")])
    .then(([tm, tn]) => {
      lazyTangModelFn = tm.tangModel;
      lazyNeighborFn = tn.neighborDetailOverlay;
      for (const h of activeHandles) applyHandleState(h);
      applyCounterLightState();
      notify();
    })
    .catch((err) => {
      closeupLoadStarted = false;
      console.warn("[PortSim shop] Lazy closeup detail load failed:", err);
    });
}

export function isTangDetailedActive(): boolean {
  return Boolean(activeHandles.find((h) => h.j === 2)?.detailed?.visible);
}

export type ShopAssetMode = "hd" | "legacy";

type ShopHandle = {
  j: number;
  name: string;
  axis: "south" | "east" | "west";
  root: T.Group;
  open: boolean;
  lod: number;
  lod0: T.Object3D | null;
  lod1: T.Object3D | null;
  lod2: T.Object3D | null;
  shutter: T.Object3D | null;
  awning: T.Object3D | null;
  propsOpen: T.Object3D | null;
  detailed?: T.Group;
  detailedLampMat?: T.MeshStandardMaterial | null;
  interiorGlowMat: T.MeshStandardMaterial | null;
  lanternGlowMat: T.MeshStandardMaterial | null;
};

type StallHandle = {
  root: T.Group;
  lod: number;
  lod0: T.Object3D | null;
  lod1: T.Object3D | null;
  lod2: T.Object3D | null;
  glowMat: T.MeshStandardMaterial | null;
};

export type PerShopState = {
  j: number;
  name: string;
  open: boolean;
  lod: number;
  emissiveInterior: number;
  emissiveLantern: number;
  shutterScaleY: number;
  awningVisible: boolean;
  propsVisible: boolean;
};

type ShopStats = {
  status: "loading" | "ready" | "fallback" | "legacy";
  mode: ShopAssetMode;
  bytes: number;
  decodeMs: number;
  lod: number;
  open: boolean;
  instances: number;
  stalls: number;
  nodes: string[];
  emissiveInterior: number;
  emissiveLantern: number;
  shutterScaleY: number;
  awningScaleZ: number;
  propsVisible: boolean;
  shopStates: PerShopState[];
};

declare global {
  interface Window {
    __PORTSIM_SHOP_STATS__?: ShopStats;
  }
}

const ASSET_KEY = "portsim-assets";
const SCALE = 1 / 4.5; // 1.0 m in Blender = 0.222222 Three.js world units

const SHOP_DEFS: {
  j: number;
  name: string;
  rootName: string;
  prefix: string;
  lodPrefix: string;
  axis: "south" | "east" | "west";
  pos: [number, number, number];
}[] = [
  { j: 0, name: "海风粥铺", rootName: "Shop0_Root", prefix: "Shop0_", lodPrefix: "Shop0_", axis: "west", pos: [-0.725, 0.062, -0.76] },
  { j: 1, name: "潮音豆浆", rootName: "Shop1_Root", prefix: "Shop1_", lodPrefix: "Shop1_", axis: "east", pos: [0.725, 0.062, -0.76] },
  { j: 2, name: "阿棠早点", rootName: "AhTangShop_Root", prefix: "", lodPrefix: "Shop_", axis: "south", pos: [-0.725, 0.062, 0.76] },
  { j: 3, name: "临湾云吞", rootName: "Shop3_Root", prefix: "Shop3_", lodPrefix: "Shop3_", axis: "south", pos: [0.725, 0.062, 0.76] },
];

const params = new URLSearchParams(location.search);
const forcedParam = params.get("shop");
let mode: ShopAssetMode = "hd";
if (forcedParam === "legacy") {
  mode = "legacy";
} else {
  try {
    const saved = localStorage.getItem(ASSET_KEY);
    if (saved === "legacy" || saved === "hd") mode = saved;
  } catch {}
}

let protoScene: T.Group | null = null;
const protoShops: (T.Object3D | null)[] = [null, null, null, null];
let protoStall: T.Object3D | null = null;

let loadState: ShopStats["status"] = mode === "legacy" ? "legacy" : "loading";
let decodeMs = 0;
let glbBytes = 0;
let nodeNames: string[] = [];
let activeHandles: ShopHandle[] = [];
let activeCounterLight: T.PointLight | null = null;
let activeStalls: StallHandle[] = [];
let lastSync = { hour: 7.5, night: 0, gold: 0, occupancy: 0.05, zoom: 1, qualityLevel: 1 };
const listeners = new Set<() => void>();

const stats: ShopStats = {
  status: loadState,
  mode,
  bytes: 0,
  decodeMs: 0,
  lod: 2,
  open: true,
  instances: 0,
  stalls: 0,
  nodes: [],
  emissiveInterior: 0,
  emissiveLantern: 0,
  shutterScaleY: 0.05,
  awningScaleZ: 1,
  propsVisible: true,
  shopStates: [],
};
window.__PORTSIM_SHOP_STATS__ = stats;

function computeLod(zoom: number, qualityLevel: number) {
  return zoom >= (qualityLevel >= 3 ? 1.45 : 1.85) && (qualityLevel >= 1 || zoom >= 2.5)
    ? 0
    : zoom >= 1.18 || qualityLevel >= 2
      ? 1
      : 2;
}

function publishStats() {
  stats.status = loadState;
  stats.mode = mode;
  stats.bytes = glbBytes;
  stats.decodeMs = decodeMs;
  stats.nodes = nodeNames;
  stats.instances = activeHandles.length;
  stats.stalls = activeStalls.length;
  stats.shopStates = activeHandles.map((h) => ({
    j: h.j,
    name: h.name,
    open: h.open,
    lod: h.lod,
    emissiveInterior: h.interiorGlowMat?.emissiveIntensity ?? 0,
    emissiveLantern: h.lanternGlowMat?.emissiveIntensity ?? 0,
    shutterScaleY: h.shutter?.scale.y ?? 0,
    awningVisible: !!h.detailed?.visible || !!h.awning?.visible,
    propsVisible: !!h.detailed?.visible || !!h.propsOpen?.visible,
  }));
  const hero = activeHandles.find((h) => h.j === 2) ?? activeHandles[0] ?? null;
  if (hero) {
    stats.lod = hero.lod;
    stats.open = hero.open;
    stats.emissiveInterior = hero.interiorGlowMat?.emissiveIntensity ?? 0;
    stats.emissiveLantern = hero.lanternGlowMat?.emissiveIntensity ?? 0;
    stats.shutterScaleY = hero.shutter?.scale.y ?? 0;
    stats.awningScaleZ = hero.detailed?.visible || hero.awning?.visible ? 1 : 0.16;
    stats.propsVisible = !!hero.detailed?.visible || !!hero.propsOpen?.visible;
  } else {
    stats.lod = computeLod(lastSync.zoom, lastSync.qualityLevel);
  }
}

function notify() {
  publishStats();
  listeners.forEach((fn) => fn());
}

function hookHarborLighting(mat: T.MeshStandardMaterial, key: string) {
  mat.envMapIntensity = 0.92;
  mat.customProgramCacheKey = () => "shop-" + key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vShopWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vShopWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      "uniform float lamps,breeze,dusk,gold,rain,cool,cityMap; uniform vec4 bouncePose; uniform sampler2D harborBounce; varying vec3 vShopWorld;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 if(vShopWorld.y<.14&&rain>.01){diffuseColor.rgb*=1.-.14*rain;}`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 if(vShopWorld.y<.14&&rain>.01){roughnessFactor=mix(roughnessFactor,.24,rain*.65);}`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 shopSpill;
 if(cityMap>0.5){
   vec2 bd=vShopWorld.xz-bouncePose.xy;
   vec2 sbuv=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float sbIn=1.-smoothstep(.44,.50,max(abs(sbuv.x-.5),abs(sbuv.y-.5)));
   shopSpill=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,sbuv),sbIn);
 }else{
   shopSpill=texture2D(harborBounce,vShopWorld.xz/32.+.5);
 }
 float shopGnd=exp(-.85*max(vShopWorld.y,0.));
 outgoingLight*=mix(1.,shopSpill.a,shopGnd*.72);
 outgoingLight+=shopSpill.rgb*diffuseColor.rgb*shopGnd*(.17-.12*dusk);
 float shopCloud=sin(vShopWorld.x*.39+vShopWorld.z*.12-breeze*.18)+sin(vShopWorld.z*.47-breeze*.12)+.39*sin(vShopWorld.x*.76+vShopWorld.z*.9+breeze*.15);
 outgoingLight*=1.-.22*smoothstep(.3,1.9,shopCloud)*(1.-dusk);
 outgoingLight+=mix(vec3(1.,.46,.12),vec3(.6,.86,1.),cool*.47)*lamps*.16*exp(-1.1*abs(vShopWorld.y))*(diffuseColor.rgb+.12);
 #include <opaque_fragment>`,
        );
  };
}

let loadingStarted = false;
function ensureLoaded() {
  if (loadingStarted || protoScene || loadState === "fallback") return;
  loadingStarted = true;
  if (forcedParam === "fail") {
    console.warn("[PortSim shop] Simulated GLB load failure (?shop=fail); falling back to procedural shop.");
    loadState = "fallback";
    notify();
    return;
  }
  const t0 = performance.now();
  const handleFail = (err: unknown) => {
    console.warn("[PortSim shop] GLB decode error; falling back to procedural shop:", err);
    loadState = "fallback";
    notify();
  };
  resolveGlbSource(
    shopGlbBase64,
    (buffer) => {
      try {
        glbBytes = buffer.byteLength;
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        loader.parse(
          buffer,
          "",
          (gltf) => {
        const root = gltf.scene;
        const found: string[] = [];
        root.traverse((obj) => {
          if (obj.name) found.push(obj.name);
          if (obj instanceof T.Mesh) {
            obj.geometry.userData.sharedAsset = true;
            const isGlass = obj.name.includes("Glass");
            const isGlow = obj.name.includes("Glow");
            const isProp = obj.name.includes("Props_");
            const isMinor = obj.name.includes("Frame") || obj.name.includes("Shutter");
            obj.castShadow = !isGlass && !isGlow && !isProp && !isMinor;
            obj.receiveShadow = !isGlow;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof T.MeshStandardMaterial) {
                m.userData.sharedAsset = true;
                if (m.map) m.map.userData.sharedAsset = true;
                if (m.normalMap) m.normalMap.userData.sharedAsset = true;
                if (m.roughnessMap) m.roughnessMap.userData.sharedAsset = true;
                if (m.metalnessMap) m.metalnessMap.userData.sharedAsset = true;
                if (m.name === "Mat_Shop_Atlas" || m.name === "Mat_Shop_TrimProps") {
                  if (m.name === "Mat_Shop_TrimProps") m.vertexColors = true;
                  hookHarborLighting(m, m.name);
                } else if (m.name === "Mat_WindowGlass") {
                  m.transparent = true;
                  m.opacity = 0.34;
                  m.depthWrite = false;
                }
              }
            });
          }
        });
        nodeNames = found;
        protoScene = root;
        SHOP_DEFS.forEach((d, idx) => {
          protoShops[idx] = root.getObjectByName(d.rootName) ?? null;
        });
        protoStall = root.getObjectByName("BoardwalkStall_Root") ?? null;
        decodeMs = Number((performance.now() - t0).toFixed(2));
        loadState = "ready";
        notify();
      },
      (err) => {
        console.warn("[PortSim shop] GLB parse failed; falling back to procedural shop:", err);
        loadState = "fallback";
        notify();
      },
    );
      } catch (err) {
        handleFail(err);
      }
    },
    handleFail,
  );
}

ensureLoaded();

export function onAhTangShopReady(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getShopAssetMode(): ShopAssetMode {
  return mode;
}

export function setShopAssetMode(next: ShopAssetMode) {
  if (mode === next) return;
  mode = next;
  try {
    localStorage.setItem(ASSET_KEY, next);
  } catch {}
  if (next === "hd" && !protoScene && loadState !== "fallback") {
    loadState = "loading";
    ensureLoaded();
  }
  notify();
}

export function isAhTangShopReady() {
  return mode === "hd" && loadState === "ready" && protoScene !== null;
}

export function clearActiveAhTangShop() {
  for (const h of activeHandles) {
    h.interiorGlowMat?.dispose();
    h.lanternGlowMat?.dispose();
    h.detailedLampMat?.dispose();
  }
  activeHandles = [];
  activeCounterLight = null;
  publishStats();
}

export function clearActiveBoardwalkStalls() {
  for (const st of activeStalls) {
    st.glowMat?.dispose();
  }
  activeStalls = [];
  publishStats();
}

function applyHandleState(h: ShopHandle) {
  const { night, gold, occupancy, zoom, qualityLevel } = lastSync;
  const lod = computeLod(zoom, qualityLevel);
  h.lod = lod;
  if (h.lod0) h.lod0.visible = lod === 0;
  if (h.lod1) h.lod1.visible = lod === 1;
  if (h.lod2) h.lod2.visible = lod === 2;

  if (h.shutter) {
    if (h.axis === "south") {
      h.shutter.scale.set(1, h.open ? 0.05 : 1.0, 1);
    } else {
      h.shutter.scale.set(1, h.open ? 0.05 : 1.0, 1);
    }
    h.shutter.visible = !h.open || lod === 0;
  }
  if (h.awning) {
    if (h.open) {
      h.awning.rotation.set(0, 0, 0);
      h.awning.scale.set(1, 1, 1);
    } else {
      if (h.axis === "south") {
        h.awning.rotation.x = 0.58;
        h.awning.scale.set(1, 0.55, 0.16);
      } else {
        h.awning.rotation.z = h.axis === "east" ? -0.58 : 0.58;
        h.awning.scale.set(0.16, 0.55, 1);
      }
    }
    h.awning.visible = h.open;
  }
  if (h.propsOpen) {
    h.propsOpen.visible = h.open && lod <= 1;
  }

  // The extra-detail model sits on the same anchor as the GLB. Leave the
  // shutter, low-detail meshes and original unlit closed shop intact.
  const warmth = Math.min(1, night * 1.18 + gold * 0.42);
  if (mode === "hd" && qualityLevel >= 1 && zoom >= 2.2) {
    ensureCloseupDetailLoaded();
  }
  const detailed = h.open && lod === 0 && qualityLevel >= 1 && zoom >= 3;
  if (h.j === 2) {
    if (detailed && !h.detailed && lazyTangModelFn) {
      h.detailed = lazyTangModelFn(true);
      let lampMat: T.MeshStandardMaterial | null = null;
      h.detailed.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
          const m = obj.material;
          if (m.name === "Warm opaline light") {
            if (!lampMat) {
              lampMat = m.clone();
              lampMat.userData.sharedAsset = false;
            }
            obj.material = lampMat;
          } else if (!m.transparent && !m.userData.harborHooked) {
            m.userData.harborHooked = true;
            hookHarborLighting(m, "tang-" + m.name);
            m.needsUpdate = true;
          }
        }
      });
      h.detailedLampMat = lampMat;
      h.root.add(h.detailed);
    }
    if (h.detailed) {
      const showDetailed = detailed && Boolean(h.detailed);
      h.detailed.visible = showDetailed;
      for (const name of ["Lantern_L", "Lantern_R"]) {
        const lamp = h.root.getObjectByName(name);
        if (lamp) lamp.visible = !showDetailed;
      }
      if (showDetailed) {
        for (const n of [h.lod0, h.awning, h.propsOpen, h.shutter]) if (n) n.visible = false;
      }
    }
  } else if (h.j === 0 || h.j === 1 || h.j === 3) {
    if (detailed && !h.detailed && lazyNeighborFn) {
      h.detailed = lazyNeighborFn(h.j);
      let lampMat: T.MeshStandardMaterial | null = null;
      h.detailed.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
          const m = obj.material;
          if (m.name === "Warm opaline light") {
            if (!lampMat) {
              lampMat = m.clone();
              lampMat.userData.sharedAsset = false;
            }
            obj.material = lampMat;
          } else if (!m.transparent && !m.userData.harborHooked) {
            m.userData.harborHooked = true;
            hookHarborLighting(m, "nb-" + m.name);
            m.needsUpdate = true;
          }
        }
      });
      h.detailedLampMat = lampMat;
      h.root.add(h.detailed);
    }
    if (h.detailed) {
      h.detailed.visible = detailed;
    }
  }
  if (h.detailedLampMat) {
    if (h.open) {
      h.detailedLampMat.color.setHex(0xffdf9e);
      h.detailedLampMat.emissive.setHex(0xffb454);
      h.detailedLampMat.emissiveIntensity = 0.38 + 0.78 * warmth * (0.45 + 0.55 * occupancy);
    } else {
      h.detailedLampMat.emissiveIntensity = 0;
    }
  }

  // Day/night + open/closed lighting (STRICTLY 0 when closed!)
  if (h.interiorGlowMat) {
    if (h.open) {
      h.interiorGlowMat.color.setHex(0xffd792);
      h.interiorGlowMat.emissive.setHex(0xffb454);
      h.interiorGlowMat.emissiveIntensity = 0.36 + 0.72 * warmth * (0.45 + 0.55 * occupancy);
    } else {
      h.interiorGlowMat.color.setHex(0x2d3f4d);
      h.interiorGlowMat.emissive.setHex(0x000000);
      h.interiorGlowMat.emissiveIntensity = 0;
    }
  }
  if (h.lanternGlowMat) {
    if (h.open) {
      h.lanternGlowMat.color.setHex(0xffa652);
      h.lanternGlowMat.emissive.setHex(0xff7e30);
      h.lanternGlowMat.emissiveIntensity = 0.18 + 0.88 * Math.min(1, night * 1.25 + gold * 0.35);
    } else {
      h.lanternGlowMat.color.setHex(0x3a4d5c);
      h.lanternGlowMat.emissive.setHex(0x000000);
      h.lanternGlowMat.emissiveIntensity = 0;
    }
  }
}

function applyCounterLightState() {
  if (!activeCounterLight) return;
  const { night, gold, zoom } = lastSync;
  const warmth = Math.min(1, night * 1.18 + gold * 0.42);
  const openFront = activeHandles.filter((h) => h.open && (h.j === 2 || h.j === 3));
  const openAny = activeHandles.filter((h) => h.open);
  const targets = openFront.length ? openFront : openAny;
  if (!targets.length || !(zoom > 1.55 || night > 0.08 || gold > 0.15)) {
    activeCounterLight.intensity = 0;
    return;
  }
  let cx = 0, cz = 0;
  for (const h of targets) {
    const tangShift = h.j === 2 && h.detailed?.visible ? -0.08 : 0;
    cx += h.root.position.x + tangShift + (h.axis === "east" ? 0.74 : h.axis === "west" ? -0.74 : 0);
    cz += h.root.position.z + (h.axis === "south" ? 0.78 : 0);
  }
  activeCounterLight.position.set(cx / targets.length, 0.60, cz / targets.length);
  activeCounterLight.intensity = 0.22 + 0.74 * warmth;
}

function applyStallState(st: StallHandle) {
  const { night, gold, occupancy, zoom, qualityLevel } = lastSync;
  const lod = computeLod(zoom, qualityLevel);
  st.lod = lod;
  if (st.lod0) st.lod0.visible = lod === 0;
  if (st.lod1) st.lod1.visible = lod === 1;
  if (st.lod2) st.lod2.visible = lod === 2;
  if (st.glowMat) {
    const warmth = Math.min(1, night * 1.18 + gold * 0.42);
    st.glowMat.color.setHex(0xffd792);
    st.glowMat.emissive.setHex(0xffb454);
    st.glowMat.emissiveIntensity = 0.34 + 0.68 * warmth * (0.45 + 0.55 * occupancy);
  }
}

export function createBreakfastStreet(stores: number): T.Group | null {
  if (!protoScene || mode !== "hd") return null;
  clearActiveAhTangShop();

  const group = new T.Group();
  group.name = "BreakfastStreetHD";

  const handles: ShopHandle[] = [];
  for (const def of SHOP_DEFS) {
    const proto = protoShops[def.j];
    if (!proto) continue;
    const clone = proto.clone(true) as T.Group;
    clone.name = def.j === 2 ? "AhTangCornerShop" : `BreakfastShop_${def.j}`;
    clone.position.set(def.pos[0], def.pos[1], def.pos[2]);
    clone.scale.setScalar(SCALE);

    let interiorGlowMat: T.MeshStandardMaterial | null = null;
    let lanternGlowMat: T.MeshStandardMaterial | null = null;
    clone.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
        if (obj.name.includes("Lantern") && obj.name.includes("Glow")) {
          if (!lanternGlowMat) lanternGlowMat = obj.material.clone();
          obj.material = lanternGlowMat;
        } else if (obj.material.name === "Mat_WarmGlow_Open") {
          if (!interiorGlowMat) interiorGlowMat = obj.material.clone();
          obj.material = interiorGlowMat;
        }
      }
    });

    const handle: ShopHandle = {
      j: def.j,
      name: def.name,
      axis: def.axis,
      root: clone,
      open: def.j < stores,
      lod: computeLod(lastSync.zoom, lastSync.qualityLevel),
      lod0: clone.getObjectByName(`${def.lodPrefix}LOD0`) ?? null,
      lod1: clone.getObjectByName(`${def.lodPrefix}LOD1`) ?? null,
      lod2: clone.getObjectByName(`${def.lodPrefix}LOD2`) ?? null,
      shutter: clone.getObjectByName(`${def.prefix}RollerShutter_Pivot`) ?? null,
      awning: clone.getObjectByName(`${def.prefix}Awning_Pivot`) ?? null,
      propsOpen: clone.getObjectByName(`${def.prefix}Props_OpenOnly`) ?? null,
      interiorGlowMat,
      lanternGlowMat,
    };
    applyHandleState(handle);
    handles.push(handle);
    group.add(clone);
  }

  // Single shadowless counter fill PointLight across the entire street (NUM_POINT_LIGHTS stays 1!)
  const counterLight = new T.PointLight(0xffcb78, 0.5, 2.05, 2);
  activeCounterLight = counterLight;
  activeHandles = handles;
  applyCounterLightState();
  group.add(counterLight);

  publishStats();
  return group;
}

export function createBoardwalkStalls(overflowCount: number): T.Group | null {
  if (!protoStall || mode !== "hd") return null;
  clearActiveBoardwalkStalls();
  const count = Math.max(0, Math.min(3, overflowCount));
  if (count === 0) return null;

  const group = new T.Group();
  group.name = "BoardwalkStallsHD";
  const handles: StallHandle[] = [];
  for (let n = 0; n < count; n++) {
    const clone = protoStall.clone(true) as T.Group;
    clone.name = `BoardwalkStall_${n}`;
    clone.position.set(-0.93 + n * 0.92, 0.03, 2.19);
    clone.scale.setScalar(SCALE);
    for (let c = 0; c < 3; c++) {
      const cp = clone.getObjectByName(`Stall_Canopy_${c}`);
      if (cp) cp.visible = c === n;
    }
    let glowMat: T.MeshStandardMaterial | null = null;
    clone.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial && obj.material.name === "Mat_WarmGlow_Open") {
        if (!glowMat) glowMat = obj.material.clone();
        obj.material = glowMat;
      }
    });
    const st: StallHandle = {
      root: clone,
      lod: computeLod(lastSync.zoom, lastSync.qualityLevel),
      lod0: clone.getObjectByName("Stall_LOD0") ?? null,
      lod1: clone.getObjectByName("Stall_LOD1") ?? null,
      lod2: clone.getObjectByName("Stall_LOD2") ?? null,
      glowMat,
    };
    applyStallState(st);
    handles.push(st);
    group.add(clone);
  }
  activeStalls = handles;
  publishStats();
  return group;
}

// Legacy alias kept for compatibility
export function createAhTangShop(open: boolean): T.Group | null {
  return createBreakfastStreet(open ? 4 : 2);
}

export function syncAhTangShop(
  hour: number,
  night: number,
  gold: number,
  occupancy: number,
  zoom: number,
  qualityLevel: number,
) {
  lastSync = { hour, night, gold, occupancy, zoom, qualityLevel };
  for (const h of activeHandles) applyHandleState(h);
  applyCounterLightState();
  for (const st of activeStalls) applyStallState(st);
  publishStats();
}
