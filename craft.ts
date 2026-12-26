/// <reference path="./art/runtime/glb.d.ts" />
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import craftGlbBase64 from "virtual:harbor-craft.glb";
import { INTERIOR_WINDOW_GLSL, illumination, weather } from "./finishes";
import { getShopAssetMode, type ShopAssetMode } from "./shop";

export type CraftStats = {
  status: "loading" | "ready" | "fallback" | "legacy";
  mode: ShopAssetMode;
  bytes: number;
  decodeMs: number;
  facilitiesMounted: number;
  homesMounted: number;
  powersMounted: number;
  beaconsMounted: number;
  fleetMounted: number;
  turbinesMounted: number;
  detailVisible: boolean;
};

declare global {
  interface Window {
    __PORTSIM_CRAFT_STATS__?: CraftStats;
  }
}

type SlotKind = "facility" | "home" | "power" | "beacon" | "fleet" | "turbine";

type SlotRecord = {
  kind: SlotKind;
  materials: T.Material[];
  statusMats: { mat: T.MeshStandardMaterial; paused: boolean; isCyan: boolean; isLens: boolean }[];
  winMats: { mat: T.MeshStandardMaterial; paused: boolean }[];
  detailNodes: T.Object3D[];
};

const SCALE = 1 / 4.5;
const params = new URLSearchParams(location.search);
const forcedFail =
  params.get("craft") === "fail" ||
  params.get("landmarks") === "fail" ||
  params.get("shop") === "fail";

let protoRoot: T.Group | null = null;
let loadState: CraftStats["status"] =
  getShopAssetMode() === "legacy" ? "legacy" : forcedFail ? "fallback" : "loading";
let glbBytes = 0;
let decodeMs = 0;
let loadingStarted = false;
const listeners = new Set<() => void>();
const slots = new Map<string, SlotRecord>();

const stats: CraftStats = {
  status: loadState,
  mode: getShopAssetMode(),
  bytes: 0,
  decodeMs: 0,
  facilitiesMounted: 0,
  homesMounted: 0,
  powersMounted: 0,
  beaconsMounted: 0,
  fleetMounted: 0,
  turbinesMounted: 0,
  detailVisible: true,
};
if (typeof window !== "undefined") window.__PORTSIM_CRAFT_STATS__ = stats;

let lastSync = { night: 0, gold: 0, occupancy: 0.05, zoom: 1, qualityLevel: 1 };

const FACILITY_MAP: Record<number, string> = {
  4: "Craft_University",
  5: "Craft_Hospital",
  6: "Craft_Workshop",
  8: "Craft_Apartment",
  9: "Craft_Coop",
  10: "Craft_Institute",
  11: "Craft_Factory",
  12: "Craft_Creative",
  13: "Craft_SupplyCoop",
};

const POWER_MAP: Record<number, string> = {
  0: "Craft_Power_OldPort",
  1: "Craft_Power_Campus",
  2: "Craft_Power_South",
};

const BEACON_MAP: Record<number, string> = {
  1: "Craft_Beacon_Campus",
  2: "Craft_Beacon_South",
  3: "Craft_Beacon_East",
};

const HOME_MAP: Record<number, string> = {
  0: "Craft_Home_OldPort",
  1: "Craft_Home_Campus",
  2: "Craft_Home_South",
  3: "Craft_Home_East",
};

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function hookCraftLighting(mat: T.MeshStandardMaterial, key: string) {
  mat.vertexColors = true;
  mat.envMapIntensity = 0.88;
  mat.roughness = 0.62;
  mat.metalness = 0.08;
  mat.customProgramCacheKey = () => "craft-ultra-v1-" + key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vCrWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vCrWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float lamps,breeze,dusk,gold,rain,cool,cityMap;
 uniform vec4 bouncePose;
 uniform sampler2D harborBounce, microDetail, archTrim;
 varying vec3 vCrWorld;
 vec4 crTrim(float band, float u, float v){
 float vIn = band * 0.25 + 0.015 + fract(v) * 0.22;
 return texture2D(archTrim, vec2(u, vIn));
 }
 vec3 crMicroPerturb(vec3 nView, vec3 wPos, vec3 nWorld, float mFade){
 vec3 _n2 = nWorld * nWorld;
 vec3 w = _n2 * _n2;
 w /= max(w.x + w.y + w.z, 1e-4);
 vec4 sx = texture2D(microDetail, wPos.zy * 1.25);
 vec4 sy = texture2D(microDetail, wPos.xz * 1.25);
 vec4 sz = texture2D(microDetail, wPos.xy * 1.25);
 vec4 s = sx * w.x + sy * w.y + sz * w.z;
 vec2 gn = (s.rg * 2. - 1.) * 0.12;
 vec3 d = vec3(gn.x, gn.y * .5, gn.y) * mFade;
 return normalize(nView + mat3(viewMatrix) * d);
 }
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float crPx=max(fwidth(vCrWorld.x),fwidth(vCrWorld.z));
 float crFade=1.-smoothstep(.016,.088,crPx);
 vec4 crTap=texture2D(microDetail,vCrWorld.xz*0.9+vCrWorld.y*0.6);
 diffuseColor.rgb*=1.+(crTap.a-.5)*.08*crFade;
 vec3 _crGn = normalize(cross(dFdx(vCrWorld), dFdy(vCrWorld)) + vec3(0., 1e-5, 0.));
 float _crSlope = step(0.24, _crGn.y) * (1. - smoothstep(0.88, 0.96, _crGn.y));
 float _isTealRoof = step(diffuseColor.r * 1.05, diffuseColor.g) * step(0.14, diffuseColor.b);
 float _isCoralRoof = step(0.28, diffuseColor.r) * step(diffuseColor.g * 1.25, diffuseColor.r);
 float _isRoofTile = _crSlope * max(_isTealRoof, _isCoralRoof);
 float _isConcWall = (1. - smoothstep(0.22, 0.55, _crGn.y)) * step(0.42, diffuseColor.r) * step(0.40, diffuseColor.g) * step(0.35, diffuseColor.b);
 float _isMetalLouv = (1. - _isRoofTile) * (1. - _isConcWall) * step(0.10, diffuseColor.b) * step(diffuseColor.r, 0.28);
 vec2 _rHoriz = normalize(vec2(_crGn.x, _crGn.z) + vec2(1e-4, 0.));
 vec2 _rTang = vec2(-_rHoriz.y, _rHoriz.x);
 float _ru = dot(vCrWorld.xz, _rTang) * 1.65;
 float _rv = vCrWorld.y * 1.85;
 vec4 _roofT = crTrim(0., _ru, _rv);
 diffuseColor.rgb *= mix(1., 0.72 + 0.48 * _roofT.a, _isRoofTile * crFade);
 vec4 _concT = crTrim(2., (vCrWorld.x + vCrWorld.z) * 0.52, vCrWorld.y * 0.52);
 diffuseColor.rgb *= mix(1., 0.86 + 0.24 * _concT.a, _isConcWall * crFade * 0.65);
 vec4 _metT = crTrim(3., (vCrWorld.x + vCrWorld.z) * 0.9, vCrWorld.y * 0.9);
 diffuseColor.rgb *= mix(1., 0.88 + 0.22 * _metT.a, _isMetalLouv * crFade * 0.55);
 if(vCrWorld.y<.14&&rain>.01){diffuseColor.rgb*=1.-.13*rain;}`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(.42+.32*crTap.a,.38,.76);
 roughnessFactor=mix(roughnessFactor,0.18+0.22*_roofT.b,_isRoofTile*crFade);
 roughnessFactor=mix(roughnessFactor,0.68+0.20*_concT.b,_isConcWall*crFade*0.5);
 roughnessFactor=mix(roughnessFactor,0.22+0.30*_metT.b,_isMetalLouv*crFade*0.65);
 if(vCrWorld.y<.14&&rain>.01){roughnessFactor=mix(roughnessFactor,.22,rain*.7);}`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec3 _crNw = normalize(inverseTransformDirection(normal, viewMatrix));
 normal = crMicroPerturb(normal, vCrWorld, _crNw, crFade);
 vec2 _tDelta = (_roofT.rg - 0.5) * 0.42 * _isRoofTile + (_concT.rg - 0.5) * 0.16 * _isConcWall + (_metT.rg - 0.5) * 0.20 * _isMetalLouv;
 normal = normalize(normal + mat3(viewMatrix) * vec3(_tDelta.x, _tDelta.y * 0.65, _tDelta.x * 0.45) * crFade);
 vec3 _cdNdx=dFdx(normal); vec3 _cdNdy=dFdy(normal);
 float _cVar=min(2.0*max(dot(_cdNdx,_cdNdx),dot(_cdNdy,_cdNdy)),0.16);
 roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+_cVar,0.02,1.0));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 crSpill;
 if(cityMap>0.5){
   vec2 bd=vCrWorld.xz-bouncePose.xy;
   vec2 lbu=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float lbM=1.-smoothstep(.44,.50,max(abs(lbu.x-.5),abs(lbu.y-.5)));
   crSpill=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,lbu),lbM);
 }else{
   crSpill=texture2D(harborBounce,vCrWorld.xz/32.+.5);
 }
 float crGnd=exp(-.75*max(vCrWorld.y,0.));
 outgoingLight*=mix(1.,crSpill.a,crGnd*.62);
 outgoingLight+=crSpill.rgb*diffuseColor.rgb*crGnd*(.16-.11*dusk);
 float crCloud=sin(vCrWorld.x*.39+vCrWorld.z*.12-breeze*.18)+sin(vCrWorld.z*.47-breeze*.12)+.39*sin(vCrWorld.x*.76+vCrWorld.z*.9+breeze*.15);
 outgoingLight*=1.-.20*smoothstep(.3,1.9,crCloud)*(1.-dusk);
 outgoingLight+=mix(vec3(1.,.46,.12),vec3(.6,.86,1.),cool*.47)*lamps*.12*exp(-1.1*abs(vCrWorld.y))*(diffuseColor.rgb+.12);
 #include <opaque_fragment>`,
        );
  };
}

function hookCraftInteriorWindow(
  mat: T.MeshStandardMaterial,
  key: string,
  paused: boolean,
) {
  mat.side = T.DoubleSide;
  const uPaused = { value: paused ? 1.0 : 0.0 };
  mat.userData.uPaused = uPaused;
  mat.customProgramCacheKey = () => "craft-interior-v1-" + key;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.uniforms.uPaused = uPaused;
    shader.vertexShader =
      "varying vec3 vCrWinW;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vCrWinW=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `varying vec3 vCrWinW;
 uniform float occupancy, dusk, gold, cool, uPaused;
 uniform vec3 sunVector;
 ` +
      INTERIOR_WINDOW_GLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 _cwN = normalize(cross(dFdx(vCrWinW), dFdy(vCrWinW)) + vec3(1e-5, 0., 0.));
 vec3 _cwV = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
 float _cwSeed = fract(sin(dot(floor(vCrWinW * 2.2), vec3(12.98, 78.23, 37.71))) * 43758.5453);
 float _effOcc = mix(occupancy, 0.04, uPaused);
 outgoingLight = interiorWindow(vCrWinW, _cwN, _cwV, sunVector, _cwSeed, _effOcc, dusk, gold, cool, vec3(1.0, 0.80, 0.46)) * mix(1.0, 0.42, uPaused);
 #include <opaque_fragment>`,
      );
  };
}

function ensureLoaded() {
  if (loadingStarted || protoRoot || loadState === "fallback") return;
  loadingStarted = true;
  if (forcedFail) {
    console.warn("[PortSim craft] Simulated GLB load failure (?craft=fail); using procedural fallback.");
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
    return;
  }
  const t0 = performance.now();
  try {
    const buffer = base64ToArrayBuffer(craftGlbBase64);
    glbBytes = buffer.byteLength;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(
      buffer,
      "",
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            obj.geometry.userData.sharedAsset = true;
            const isDetail = obj.name.includes("_Detail");
            const isGlow = obj.name.includes("_Glow") || obj.name.includes("_Win");
            const isGlass = obj.name.includes("_Glass");
            obj.castShadow = !isDetail && !isGlow && !isGlass;
            obj.receiveShadow = !isGlow;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof T.MeshStandardMaterial) {
                m.userData.sharedAsset = true;
                if (m.name === "Mat_Craft_Solid") {
                  hookCraftLighting(m, "solid");
                } else if (m.name === "Mat_Craft_Glass") {
                  m.transparent = true;
                  m.opacity = 0.28;
                  m.roughness = 0.08;
                  m.metalness = 0.16;
                  m.depthWrite = false;
                  m.side = T.DoubleSide;
                }
              }
            });
          }
        });
        protoRoot = root;
        decodeMs = Number((performance.now() - t0).toFixed(2));
        loadState = "ready";
        stats.status = "ready";
        stats.bytes = glbBytes;
        stats.decodeMs = decodeMs;
        listeners.forEach((fn) => fn());
      },
      (err) => {
        console.warn("[PortSim craft] GLB parse failed; falling back to procedural geometry:", err);
        loadState = "fallback";
        stats.status = "fallback";
        listeners.forEach((fn) => fn());
      },
    );
  } catch (err) {
    console.warn("[PortSim craft] GLB decode error; falling back to procedural geometry:", err);
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
  }
}

if (typeof requestAnimationFrame === "function") {
  requestAnimationFrame(() => setTimeout(ensureLoaded, 0));
} else {
  setTimeout(ensureLoaded, 0);
}

export function onCraftReady(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isCraftReady(): boolean {
  return (
    getShopAssetMode() === "hd" &&
    !forcedFail &&
    loadState === "ready" &&
    protoRoot !== null
  );
}

function updateCounts() {
  let facilitiesMounted = 0;
  let homesMounted = 0;
  let powersMounted = 0;
  let beaconsMounted = 0;
  let fleetMounted = 0;
  let turbinesMounted = 0;
  slots.forEach((rec) => {
    if (rec.kind === "facility") facilitiesMounted++;
    else if (rec.kind === "home") homesMounted++;
    else if (rec.kind === "power") powersMounted++;
    else if (rec.kind === "beacon") beaconsMounted++;
    else if (rec.kind === "fleet") fleetMounted++;
    else if (rec.kind === "turbine") turbinesMounted++;
  });
  stats.facilitiesMounted = facilitiesMounted;
  stats.homesMounted = homesMounted;
  stats.powersMounted = powersMounted;
  stats.beaconsMounted = beaconsMounted;
  stats.fleetMounted = fleetMounted;
  stats.turbinesMounted = turbinesMounted;
}

export function clearCraftSlot(slotKey: string) {
  const rec = slots.get(slotKey);
  if (!rec) return;
  rec.materials.forEach((m) => m.dispose());
  slots.delete(slotKey);
  updateCounts();
}

export function clearCraftPrefix(prefix: string) {
  const doomed: string[] = [];
  slots.forEach((_rec, k) => {
    if (k.startsWith(prefix)) doomed.push(k);
  });
  if (doomed.length === 0) return;
  for (const k of doomed) {
    slots.get(k)?.materials.forEach((m) => m.dispose());
    slots.delete(k);
  }
  updateCounts();
}

function applySync() {
  const { night, gold, occupancy, zoom, qualityLevel } = lastSync;
  const showDetail = qualityLevel >= 1 || zoom >= 1.25;
  stats.detailVisible = showDetail;

  slots.forEach((rec) => {
    for (const d of rec.detailNodes) {
      d.visible = showDetail;
    }
    for (const wm of rec.winMats) {
      wm.mat.emissiveIntensity = wm.paused ? 0.04 : 0.08 + 0.94 * Math.max(occupancy, night * 0.72);
    }
    for (const sm of rec.statusMats) {
      if (sm.paused) {
        sm.mat.color.setHex(0x3a4f5e);
        sm.mat.emissive.setHex(0x000000);
        sm.mat.emissiveIntensity = 0.0;
      } else if (sm.isLens) {
        sm.mat.emissiveIntensity = 0.35 + 1.15 * Math.min(1, night + gold * 0.45);
      } else if (sm.isCyan) {
        sm.mat.emissiveIntensity = 0.62 + 0.42 * night;
      } else {
        sm.mat.emissiveIntensity = 0.34 + 0.86 * Math.min(1, night + gold * 0.45);
      }
    }
  });
}

function mountClone(
  slotKey: string,
  kind: SlotKind,
  rootName: string,
  opts: {
    paused?: boolean;
    accentHex?: number;
    isLens?: boolean;
    pos?: [number, number, number];
  } = {},
): { group: T.Group; clone: T.Object3D } | null {
  if (!isCraftReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName(rootName);
  if (!src) return null;
  clearCraftSlot(slotKey);
  const clone = src.clone(true);
  const [px, py, pz] = opts.pos ?? [0, 0.062, 0];
  clone.position.set(px, py, pz);
  clone.scale.setScalar(SCALE);

  const rec: SlotRecord = {
    kind,
    materials: [],
    statusMats: [],
    winMats: [],
    detailNodes: [],
  };
  const paused = opts.paused ?? false;

  clone.traverse((obj) => {
    if (obj.name.includes("_Detail")) rec.detailNodes.push(obj);
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
    if (obj.name.includes("_Accent") && opts.accentHex !== undefined) {
      const m = obj.material.clone();
      m.color.setHex(paused ? 0x566977 : opts.accentHex);
      obj.material = m;
      rec.materials.push(m);
    } else if (obj.name.includes("_Win")) {
      const m = obj.material.clone();
      hookCraftInteriorWindow(m, "win", paused);
      obj.material = m;
      rec.materials.push(m);
      rec.winMats.push({ mat: m, paused });
    } else if (obj.name.includes("_Glow")) {
      const m = obj.material.clone();
      const isCyan = m.name.includes("Cyan");
      if (paused) {
        m.color.setHex(0x3a4f5e);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0.0;
      }
      obj.material = m;
      rec.materials.push(m);
      rec.statusMats.push({ mat: m, paused, isCyan, isLens: opts.isLens ?? false });
    }
  });

  slots.set(slotKey, rec);
  updateCounts();
  applySync();
  const group = new T.Group();
  group.add(clone);
  return { group, clone };
}

export function createFacilityCraft(
  slotKey: string,
  k: number,
  _area: number,
  paused: boolean,
  accentHex: number,
): T.Group | null {
  const name = FACILITY_MAP[k];
  if (!name) return null;
  const mounted = mountClone(slotKey, "facility", name, {
    paused,
    accentHex,
    pos: [0, 0.062, 0],
  });
  return mounted ? mounted.group : null;
}

export function createWardPowerCraft(
  slotKey: string,
  area: number,
  upgraded: boolean,
): T.Group | null {
  const name = POWER_MAP[area];
  if (!name) return null;
  const mounted = mountClone(slotKey, "power", name, { pos: [0, 0.062, 0] });
  if (!mounted) return null;
  const tier = mounted.clone.getObjectByName("Power_Upgrade_Tier");
  if (tier) tier.scale.set(1, upgraded ? 1.0 : 0.66, 1);
  return mounted.group;
}

export function createWardBeaconCraft(slotKey: string, area: number): T.Group | null {
  const name = BEACON_MAP[area];
  if (!name) return null;
  const mounted = mountClone(slotKey, "beacon", name, {
    isLens: true,
    pos: [-2.6, 0, 10.65],
  });
  return mounted ? mounted.group : null;
}

export function createWardHomeCraft(
  slotKey: string,
  area: number,
  growth: number,
): T.Group | null {
  const name = HOME_MAP[area];
  if (!name) return null;
  const mounted = mountClone(slotKey, "home", name, { pos: [0, 0.062, 0] });
  if (!mounted) return null;
  const tier = mounted.clone.getObjectByName("Home_Growth_Tier");
  if (tier) {
    tier.visible = growth > 0;
    if (growth > 0) {
      tier.scale.set(1, 0.66 + Math.min(3, Math.max(1, growth)) * 0.12, 1);
    }
  }
  return mounted.group;
}

export function createCargoShipCraft(slotKey: string): T.Group | null {
  const mounted = mountClone(slotKey, "fleet", "Craft_CargoShip", { pos: [0, 0, 0] });
  return mounted ? mounted.group : null;
}

export function createFerryCraft(slotKey: string): T.Group | null {
  const mounted = mountClone(slotKey, "fleet", "Craft_Ferry", { pos: [0, 0, 0] });
  return mounted ? mounted.group : null;
}

export function createSailboatCraft(slotKey: string, stripeHex: number): T.Group | null {
  const mounted = mountClone(slotKey, "fleet", "Craft_Sailboat", {
    accentHex: stripeHex,
    pos: [0, 0, 0],
  });
  return mounted ? mounted.group : null;
}

export function createSkiffCraft(slotKey: string): T.Group | null {
  const mounted = mountClone(slotKey, "fleet", "Craft_Skiff", { pos: [0, 0, 0] });
  return mounted ? mounted.group : null;
}

export function createTurbineTowerCraft(
  slotKey: string,
  x: number,
  z = -3.95,
): T.Group | null {
  const mounted = mountClone(slotKey, "turbine", "Craft_TurbineTower", { pos: [x, 0, z] });
  return mounted ? mounted.group : null;
}

export function createTurbineRotorCraft(slotKey: string): T.Group | null {
  const mounted = mountClone(slotKey, "turbine", "Craft_TurbineRotor", { pos: [0, 0, 0] });
  return mounted ? mounted.group : null;
}

export function syncCraft(
  night: number,
  gold: number,
  occupancy: number,
  zoom: number,
  qualityLevel: number,
) {
  const mode = getShopAssetMode();
  stats.mode = mode;
  stats.status = mode === "legacy" ? "legacy" : loadState;
  stats.bytes = glbBytes;
  stats.decodeMs = decodeMs;
  lastSync = { night, gold, occupancy, zoom, qualityLevel };
  applySync();
}
