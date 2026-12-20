/// <reference path="./art/runtime/glb.d.ts" />
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import shopGlbBase64 from "virtual:ah-tang-shop.glb";
import { illumination, weather } from "./finishes";

export type ShopAssetMode = "hd" | "legacy";

type ShopHandle = {
  root: T.Group;
  open: boolean;
  lod: number;
  lod0: T.Object3D | null;
  lod1: T.Object3D | null;
  lod2: T.Object3D | null;
  shutter: T.Object3D | null;
  awning: T.Object3D | null;
  propsOpen: T.Object3D | null;
  lanternL: T.Object3D | null;
  lanternR: T.Object3D | null;
  interiorGlowMat: T.MeshStandardMaterial | null;
  lanternGlowMat: T.MeshStandardMaterial | null;
  counterLight: T.PointLight;
};

type ShopStats = {
  status: "loading" | "ready" | "fallback" | "legacy";
  mode: ShopAssetMode;
  bytes: number;
  decodeMs: number;
  lod: number;
  open: boolean;
  instances: number;
  nodes: string[];
  emissiveInterior: number;
  emissiveLantern: number;
  shutterScaleY: number;
  awningScaleZ: number;
  propsVisible: boolean;
};

declare global {
  interface Window {
    __PORTSIM_SHOP_STATS__?: ShopStats;
  }
}

const ASSET_KEY = "portsim-assets";
const SCALE = 1 / 4.5; // 1.0 m in Blender = 0.222222 Three.js world units
const SLOT_POS: [number, number, number] = [-0.725, 0.062, 0.76]; // Lot 1 (shops), corner slot j=2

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
let loadState: ShopStats["status"] = mode === "legacy" ? "legacy" : "loading";
let decodeMs = 0;
let glbBytes = 0;
let nodeNames: string[] = [];
let activeHandle: ShopHandle | null = null;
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
  nodes: [],
  emissiveInterior: 0,
  emissiveLantern: 0,
  shutterScaleY: 0.05,
  awningScaleZ: 1,
  propsVisible: true,
};
window.__PORTSIM_SHOP_STATS__ = stats;

function publishStats() {
  stats.status = loadState;
  stats.mode = mode;
  stats.bytes = glbBytes;
  stats.decodeMs = decodeMs;
  stats.nodes = nodeNames;
  stats.instances = activeHandle ? 1 : 0;
  if (activeHandle) {
    stats.lod = activeHandle.lod;
    stats.open = activeHandle.open;
    stats.emissiveInterior = activeHandle.interiorGlowMat?.emissiveIntensity ?? 0;
    stats.emissiveLantern = activeHandle.lanternGlowMat?.emissiveIntensity ?? 0;
    stats.shutterScaleY = activeHandle.shutter?.scale.y ?? 0;
    stats.awningScaleZ = activeHandle.awning?.scale.z ?? 0;
    stats.propsVisible = activeHandle.propsOpen?.visible ?? false;
  }
}

function notify() {
  publishStats();
  listeners.forEach((fn) => fn());
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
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
      "uniform float lamps,breeze,dusk,gold,rain,cool; uniform sampler2D harborBounce; varying vec3 vShopWorld;\n" +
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
          `vec4 shopSpill=texture2D(harborBounce,vShopWorld.xz/32.+.5);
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
  try {
    const buffer = base64ToArrayBuffer(shopGlbBase64);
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
            const isProp = obj.name.includes("Props_OpenOnly");
            obj.castShadow = !isGlass && !isGlow && !isProp;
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
    console.warn("[PortSim shop] GLB decode error; falling back to procedural shop:", err);
    loadState = "fallback";
    notify();
  }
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
  if (activeHandle) {
    activeHandle.interiorGlowMat?.dispose();
    activeHandle.lanternGlowMat?.dispose();
    activeHandle = null;
  }
  publishStats();
}

function applyHandleState(h: ShopHandle) {
  const { night, gold, occupancy, zoom, qualityLevel } = lastSync;
  const lod =
    zoom >= 1.85 && (qualityLevel >= 1 || zoom >= 2.5)
      ? 0
      : zoom >= 1.18 || qualityLevel === 2
        ? 1
        : 2;
  h.lod = lod;
  if (h.lod0) h.lod0.visible = lod === 0;
  if (h.lod1) h.lod1.visible = lod === 1;
  if (h.lod2) h.lod2.visible = lod === 2;

  if (h.shutter) {
    // Open tucks corrugated steel shutter into lintel; closed drops flush to ground.
    h.shutter.scale.y = h.open ? 0.05 : 1.0;
    h.shutter.visible = !h.open || lod === 0;
  }
  if (h.awning) {
    if (h.open) {
      h.awning.rotation.x = 0;
      h.awning.scale.set(1, 1, 1);
    } else {
      h.awning.rotation.x = 0.58;
      h.awning.scale.set(1, 0.55, 0.16);
    }
    h.awning.visible = h.open;
  }
  if (h.propsOpen) {
    h.propsOpen.visible = h.open && lod <= 1;
  }

  // Day/night + open/closed lighting (strictly 0 when closed!)
  const warmth = Math.min(1, night * 1.18 + gold * 0.42);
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
  h.counterLight.intensity =
    h.open && (zoom > 1.55 || night > 0.08 || gold > 0.15)
      ? 0.22 + 0.78 * warmth
      : 0;
  publishStats();
}

export function createAhTangShop(open: boolean): T.Group | null {
  if (!protoScene || mode !== "hd") return null;
  const clone = protoScene.clone(true);
  clone.name = "AhTangCornerShop";
  clone.position.set(SLOT_POS[0], SLOT_POS[1], SLOT_POS[2]);
  clone.scale.setScalar(SCALE);

  let interiorGlowMat: T.MeshStandardMaterial | null = null;
  let lanternGlowMat: T.MeshStandardMaterial | null = null;

  clone.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
      if (obj.name.includes("Lantern_") && obj.name.includes("Glow")) {
        if (!lanternGlowMat) lanternGlowMat = obj.material.clone();
        obj.material = lanternGlowMat;
      } else if (obj.material.name === "Mat_WarmGlow_Open") {
        if (!interiorGlowMat) interiorGlowMat = obj.material.clone();
        obj.material = interiorGlowMat;
      }
    }
  });

  // Short-range shadowless warm counter fill light bathing bunny buns & customer
  const counterLight = new T.PointLight(0xffcb78, 0.5, 1.38, 2);
  counterLight.position.set(0, 2.35, 2.55); // Blender (0, -2.55, 2.35) => Three.js (0, 2.35, 2.55)
  clone.add(counterLight);

  clearActiveAhTangShop();
  activeHandle = {
    root: clone,
    open,
    lod: lastSync.zoom >= 1.85 ? 0 : 2,
    lod0: clone.getObjectByName("Shop_LOD0") ?? null,
    lod1: clone.getObjectByName("Shop_LOD1") ?? null,
    lod2: clone.getObjectByName("Shop_LOD2") ?? null,
    shutter: clone.getObjectByName("RollerShutter_Pivot") ?? null,
    awning: clone.getObjectByName("Awning_Pivot") ?? null,
    propsOpen: clone.getObjectByName("Props_OpenOnly") ?? null,
    lanternL: clone.getObjectByName("Lantern_L") ?? null,
    lanternR: clone.getObjectByName("Lantern_R") ?? null,
    interiorGlowMat,
    lanternGlowMat,
    counterLight,
  };
  applyHandleState(activeHandle);
  return clone;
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
  if (activeHandle) applyHandleState(activeHandle);
  else publishStats();
}
