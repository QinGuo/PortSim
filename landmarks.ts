/// <reference path="./art/runtime/glb.d.ts" />
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import landmarksGlbBase64 from "virtual:harbor-landmarks.glb";
import { INTERIOR_WINDOW_GLSL, illumination, weather } from "./finishes";
import { getShopAssetMode, type ShopAssetMode } from "./shop";

export type LandmarkStats = {
  status: "loading" | "ready" | "fallback" | "legacy";
  mode: ShopAssetMode;
  bytes: number;
  decodeMs: number;
  lighthouseMounted: boolean;
  homeMounted: boolean;
  powerMounted: boolean;
  powerUpgraded: boolean;
  pavilionMounted: boolean;
  computeInstances: number;
  computeActiveCount: number;
  detailVisible: boolean;
};

declare global {
  interface Window {
    __PORTSIM_LANDMARK_STATS__?: LandmarkStats;
  }
}

const SCALE = 1 / 4.5;
const params = new URLSearchParams(location.search);
const forcedFail = params.get("landmarks") === "fail" || params.get("shop") === "fail";

let protoRoot: T.Group | null = null;
let loadState: LandmarkStats["status"] =
  getShopAssetMode() === "legacy" ? "legacy" : forcedFail ? "fallback" : "loading";
let glbBytes = 0;
let decodeMs = 0;
let loadingStarted = false;
const listeners = new Set<() => void>();

let detailNodes: T.Object3D[] = [];
let lensGlowMats: T.MeshStandardMaterial[] = [];
let cottageGlowMats: T.MeshStandardMaterial[] = [];
let homeGlowMats: T.MeshStandardMaterial[] = [];
let powerGlowMats: T.MeshStandardMaterial[] = [];
let pavilionGlowMats: T.MeshStandardMaterial[] = [];
let computeHandles: { lot: number; active: boolean; mat: T.MeshStandardMaterial }[] = [];

const stats: LandmarkStats = {
  status: loadState,
  mode: getShopAssetMode(),
  bytes: 0,
  decodeMs: 0,
  lighthouseMounted: false,
  homeMounted: false,
  powerMounted: false,
  powerUpgraded: false,
  pavilionMounted: false,
  computeInstances: 0,
  computeActiveCount: 0,
  detailVisible: true,
};
if (typeof window !== "undefined") window.__PORTSIM_LANDMARK_STATS__ = stats;

let lastSync = { night: 0, gold: 0, occupancy: 0.05, zoom: 1, qualityLevel: 1 };

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function hookLandmarkLighting(mat: T.MeshStandardMaterial, key: string) {
  mat.vertexColors = true;
  mat.envMapIntensity = 0.88;
  mat.roughness = 0.64;
  mat.metalness = 0.08;
  mat.customProgramCacheKey = () => "landmark-ultra-v3-" + key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vLmWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vLmWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float lamps,breeze,dusk,gold,rain,cool,cityMap;
 uniform vec4 bouncePose;
 uniform sampler2D harborBounce, microDetail, archTrim;
 varying vec3 vLmWorld;
 vec4 lmTrim(float band, float u, float v){
 float vIn = band * 0.25 + 0.015 + fract(v) * 0.22;
 return texture2D(archTrim, vec2(u, vIn));
 }
 vec3 lmMicroPerturb(vec3 nView, vec3 wPos, vec3 nWorld, float mFade){
 vec3 w = pow(abs(nWorld), vec3(4.));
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
 float lmPx=max(fwidth(vLmWorld.x),fwidth(vLmWorld.z));
 float lmFade=1.-smoothstep(.016,.088,lmPx);
 vec4 lmTap=texture2D(microDetail,vLmWorld.xz*0.9+vLmWorld.y*0.6);
 diffuseColor.rgb*=1.+(lmTap.a-.5)*.08*lmFade;
 vec3 _lmGn = normalize(cross(dFdx(vLmWorld), dFdy(vLmWorld)) + vec3(0., 1e-5, 0.));
 float _lmSlope = step(0.24, _lmGn.y) * (1. - smoothstep(0.88, 0.96, _lmGn.y));
 float _isTealRoof = step(diffuseColor.r * 1.05, diffuseColor.g) * step(0.14, diffuseColor.b);
 float _isCoralRoof = step(0.28, diffuseColor.r) * step(diffuseColor.g * 1.25, diffuseColor.r);
 float _isRoofTile = _lmSlope * max(_isTealRoof, _isCoralRoof);
 float _isConcWall = (1. - smoothstep(0.22, 0.55, _lmGn.y)) * step(0.42, diffuseColor.r) * step(0.40, diffuseColor.g) * step(0.35, diffuseColor.b);
 float _isMetalLouv = (1. - _isRoofTile) * (1. - _isConcWall) * step(0.10, diffuseColor.b) * step(diffuseColor.r, 0.28);
 // Band 0: glazed ceramic roof tile scallops oriented down-slope around pavilion / cottage roofs
 vec2 _rHoriz = normalize(vec2(_lmGn.x, _lmGn.z) + vec2(1e-4, 0.));
 vec2 _rTang = vec2(-_rHoriz.y, _rHoriz.x);
 float _ru = dot(vLmWorld.xz, _rTang) * 1.65;
 float _rv = vLmWorld.y * 1.85;
 vec4 _roofT = lmTrim(0., _ru, _rv);
 diffuseColor.rgb *= mix(1., 0.72 + 0.48 * _roofT.a, _isRoofTile * lmFade);
 // Band 2: board-formed concrete & form-tie dimples on cooling towers / ivory apartments
 vec4 _concT = lmTrim(2., (vLmWorld.x + vLmWorld.z) * 0.52, vLmWorld.y * 0.52);
 diffuseColor.rgb *= mix(1., 0.86 + 0.24 * _concT.a, _isConcWall * lmFade * 0.65);
 // Band 3: riveted steel / compute louver sheen
 vec4 _metT = lmTrim(3., (vLmWorld.x + vLmWorld.z) * 0.9, vLmWorld.y * 0.9);
 diffuseColor.rgb *= mix(1., 0.88 + 0.22 * _metT.a, _isMetalLouv * lmFade * 0.55);
 if(vLmWorld.y<.14&&rain>.01){diffuseColor.rgb*=1.-.13*rain;}`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(.42+.32*lmTap.a,.38,.76);
 roughnessFactor=mix(roughnessFactor,0.18+0.22*_roofT.b,_isRoofTile*lmFade);
 roughnessFactor=mix(roughnessFactor,0.68+0.20*_concT.b,_isConcWall*lmFade*0.5);
 roughnessFactor=mix(roughnessFactor,0.22+0.30*_metT.b,_isMetalLouv*lmFade*0.65);
 if(vLmWorld.y<.14&&rain>.01){roughnessFactor=mix(roughnessFactor,.22,rain*.7);}`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec3 _lmNw = normalize(inverseTransformDirection(normal, viewMatrix));
 normal = lmMicroPerturb(normal, vLmWorld, _lmNw, lmFade);
 vec2 _tDelta = (_roofT.rg - 0.5) * 0.42 * _isRoofTile + (_concT.rg - 0.5) * 0.16 * _isConcWall + (_metT.rg - 0.5) * 0.20 * _isMetalLouv;
 normal = normalize(normal + mat3(viewMatrix) * vec3(_tDelta.x, _tDelta.y * 0.65, _tDelta.x * 0.45) * lmFade);
 vec3 _ldNdx=dFdx(normal); vec3 _ldNdy=dFdy(normal);
 float _lVar=min(2.0*max(dot(_ldNdx,_ldNdx),dot(_ldNdy,_ldNdy)),0.16);
 roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+_lVar,0.02,1.0));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 lmSpill;
 if(cityMap>0.5){
   vec2 bd=vLmWorld.xz-bouncePose.xy;
   vec2 lbu=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float lbM=1.-smoothstep(.44,.50,max(abs(lbu.x-.5),abs(lbu.y-.5)));
   lmSpill=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,lbu),lbM);
 }else{
   lmSpill=texture2D(harborBounce,vLmWorld.xz/32.+.5);
 }
 float lmGnd=exp(-.75*max(vLmWorld.y,0.));
 outgoingLight*=mix(1.,lmSpill.a,lmGnd*.62);
 outgoingLight+=lmSpill.rgb*diffuseColor.rgb*lmGnd*(.16-.11*dusk);
 float lmCloud=sin(vLmWorld.x*.39+vLmWorld.z*.12-breeze*.18)+sin(vLmWorld.z*.47-breeze*.12)+.39*sin(vLmWorld.x*.76+vLmWorld.z*.9+breeze*.15);
 outgoingLight*=1.-.20*smoothstep(.3,1.9,lmCloud)*(1.-dusk);
 outgoingLight+=mix(vec3(1.,.46,.12),vec3(.6,.86,1.),cool*.47)*lamps*.12*exp(-1.1*abs(vLmWorld.y))*(diffuseColor.rgb+.12);
 #include <opaque_fragment>`,
        );
  };
}

function hookLandmarkInteriorWindow(mat: T.MeshStandardMaterial, key: string) {
  mat.side = T.DoubleSide;
  mat.customProgramCacheKey = () => "landmark-interior-v2-" + key;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vLmWinW;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vLmWinW=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `varying vec3 vLmWinW;
 uniform float occupancy, dusk, gold, cool;
 uniform vec3 sunVector;
 ` +
      INTERIOR_WINDOW_GLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 _lwN = normalize(cross(dFdx(vLmWinW), dFdy(vLmWinW)) + vec3(1e-5, 0., 0.));
 vec3 _lwV = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
 float _lwSeed = fract(sin(dot(floor(vLmWinW * 2.2), vec3(12.98, 78.23, 37.71))) * 43758.5453);
 outgoingLight = interiorWindow(vLmWinW, _lwN, _lwV, sunVector, _lwSeed, occupancy, dusk, gold, cool, vec3(1.0, 0.80, 0.46));
 #include <opaque_fragment>`,
      );
  };
}

function ensureLoaded() {
  if (loadingStarted || protoRoot || loadState === "fallback") return;
  loadingStarted = true;
  if (forcedFail) {
    console.warn("[PortSim landmarks] Simulated GLB load failure (?landmarks=fail); using procedural landmarks.");
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
    return;
  }
  const t0 = performance.now();
  try {
    const buffer = base64ToArrayBuffer(landmarksGlbBase64);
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
            const isGlow = obj.name.includes("_Glow");
            const isGlass = obj.name.includes("_Glass");
            obj.castShadow = !isDetail && !isGlow && !isGlass;
            obj.receiveShadow = !isGlow;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof T.MeshStandardMaterial) {
                m.userData.sharedAsset = true;
                if (m.name === "Mat_Landmark_Solid") {
                  hookLandmarkLighting(m, "solid");
                } else if (m.name === "Mat_Landmark_Glass") {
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
        console.warn("[PortSim landmarks] GLB parse failed; falling back to procedural landmarks:", err);
        loadState = "fallback";
        stats.status = "fallback";
        listeners.forEach((fn) => fn());
      },
    );
  } catch (err) {
    console.warn("[PortSim landmarks] GLB decode error; falling back to procedural landmarks:", err);
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
  }
}

ensureLoaded();

export function onLandmarksReady(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isLandmarksReady(): boolean {
  return (
    getShopAssetMode() === "hd" &&
    !forcedFail &&
    loadState === "ready" &&
    protoRoot !== null
  );
}

function registerDetails(root: T.Object3D) {
  root.traverse((o) => {
    if (o.name.includes("_Detail")) detailNodes.push(o);
  });
}

function cloneGlowMat(root: T.Object3D, meshName: string, colorHex: number): T.MeshStandardMaterial | null {
  const obj = root.getObjectByName(meshName);
  if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return null;
  const mat = obj.material.clone();
  mat.color.setHex(colorHex);
  mat.emissive.setHex(colorHex);
  obj.material = mat;
  return mat;
}

export function clearLighthouseLandmark() {
  lensGlowMats.forEach((m) => m.dispose());
  cottageGlowMats.forEach((m) => m.dispose());
  lensGlowMats = [];
  cottageGlowMats = [];
  detailNodes = detailNodes.filter((n) => n.parent !== null);
  stats.lighthouseMounted = false;
}

export function clearLotLandmarks(kind: "home" | "power" | "compute" | "pavilion", lotIndex = -1) {
  if (kind === "home") {
    homeGlowMats.forEach((m) => m.dispose());
    homeGlowMats = [];
    stats.homeMounted = false;
  } else if (kind === "power") {
    powerGlowMats.forEach((m) => m.dispose());
    powerGlowMats = [];
    stats.powerMounted = false;
    stats.powerUpgraded = false;
  } else if (kind === "pavilion") {
    pavilionGlowMats.forEach((m) => m.dispose());
    pavilionGlowMats = [];
    stats.pavilionMounted = false;
  } else {
    computeHandles = computeHandles.filter((h) => {
      if (lotIndex < 0 || h.lot === lotIndex) {
        h.mat.dispose();
        return false;
      }
      return true;
    });
    stats.computeInstances = computeHandles.length;
    stats.computeActiveCount = computeHandles.filter((h) => h.active).length;
  }
  detailNodes = detailNodes.filter((n) => n.parent !== null);
}

function applySync() {
  const { night, gold, occupancy, zoom, qualityLevel } = lastSync;
  const showDetail = qualityLevel >= 1 || zoom >= 1.25;
  detailNodes = detailNodes.filter((n) => {
    if (!n.parent) return false;
    n.visible = showDetail;
    return true;
  });
  stats.detailVisible = showDetail;

  const lensI = 0.35 + 1.15 * Math.min(1, night + gold * 0.45);
  lensGlowMats.forEach((m) => (m.emissiveIntensity = lensI));

  const cotI = 0.08 + 0.92 * Math.max(occupancy, night * 0.72);
  cottageGlowMats.forEach((m) => (m.emissiveIntensity = cotI));

  const homeI = 0.04 + 0.98 * occupancy;
  homeGlowMats.forEach((m) => (m.emissiveIntensity = homeI));

  const pwrI = 0.55 + 0.45 * night;
  powerGlowMats.forEach((m) => (m.emissiveIntensity = pwrI));

  const pavI = 0.16 + 1.15 * Math.min(1, night + gold * 0.55);
  pavilionGlowMats.forEach((m) => (m.emissiveIntensity = pavI));

  computeHandles.forEach((h) => {
    if (h.active) {
      h.mat.color.setHex(0x68fff3);
      h.mat.emissive.setHex(0x68fff3);
      h.mat.emissiveIntensity = 0.78 + 0.36 * night;
    } else {
      h.mat.color.setHex(0x3a4f5e);
      h.mat.emissive.setHex(0x000000);
      h.mat.emissiveIntensity = 0.0;
    }
  });
}

export function createLighthouseLandmark(): T.Group | null {
  if (!isLandmarksReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName("Landmark_Lighthouse");
  if (!src) return null;
  clearLighthouseLandmark();
  const clone = src.clone(true);
  clone.position.set(-2.6, 0, 10.65);
  clone.scale.setScalar(SCALE);
  registerDetails(clone);
  const lm = cloneGlowMat(clone, "Lighthouse_Lens_Glow", 0xffcf70);
  if (lm) lensGlowMats.push(lm);
  const cm = cloneGlowMat(clone, "Lighthouse_Cottage_Glow", 0xffd580);
  if (cm) {
    hookLandmarkInteriorWindow(cm, "cottage");
    cottageGlowMats.push(cm);
  }
  stats.lighthouseMounted = true;
  applySync();
  const g = new T.Group();
  g.add(clone);
  return g;
}

export function createHomeLandmark(): T.Group | null {
  if (!isLandmarksReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName("Landmark_Home");
  if (!src) return null;
  clearLotLandmarks("home");
  const clone = src.clone(true);
  clone.position.set(0, 0.062, 0);
  clone.scale.setScalar(SCALE);
  registerDetails(clone);
  const hm = cloneGlowMat(clone, "Home_Windows_Glow", 0xffd580);
  if (hm) {
    hookLandmarkInteriorWindow(hm, "home");
    homeGlowMats.push(hm);
  }
  stats.homeMounted = true;
  applySync();
  const g = new T.Group();
  g.add(clone);
  return g;
}

export function createPowerLandmark(upgraded: boolean): T.Group | null {
  if (!isLandmarksReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName("Landmark_Power");
  if (!src) return null;
  clearLotLandmarks("power");
  const clone = src.clone(true);
  clone.position.set(0, 0.062, 0);
  clone.scale.setScalar(SCALE);
  const towers = clone.getObjectByName("Power_Towers");
  if (towers) {
    towers.scale.set(1, upgraded ? 1.0 : 0.68, 1);
  }
  registerDetails(clone);
  const pm = cloneGlowMat(clone, "Power_Tower_Glow", 0x68fff3);
  if (pm) powerGlowMats.push(pm);
  stats.powerMounted = true;
  stats.powerUpgraded = upgraded;
  applySync();
  const g = new T.Group();
  g.add(clone);
  return g;
}

export function createComputeLandmark(lotIndex: number, active: boolean): T.Group | null {
  if (!isLandmarksReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName("Landmark_Compute");
  if (!src) return null;
  clearLotLandmarks("compute", lotIndex);
  const clone = src.clone(true);
  clone.position.set(0, 0.062, 0);
  clone.scale.setScalar(SCALE);
  registerDetails(clone);
  const cm = cloneGlowMat(clone, "Compute_Status_Glow", active ? 0x68fff3 : 0x3a4f5e);
  if (cm) {
    computeHandles.push({ lot: lotIndex, active, mat: cm });
  }
  stats.computeInstances = computeHandles.length;
  stats.computeActiveCount = computeHandles.filter((h) => h.active).length;
  applySync();
  const g = new T.Group();
  g.add(clone);
  return g;
}

export function createPavilionLandmark(): T.Group | null {
  if (!isLandmarksReady() || !protoRoot) return null;
  const src = protoRoot.getObjectByName("Landmark_Pavilion");
  if (!src) return null;
  clearLotLandmarks("pavilion");
  const clone = src.clone(true);
  clone.position.set(0.14, 0.062, 0.07);
  clone.scale.setScalar(SCALE);
  registerDetails(clone);
  const pm = cloneGlowMat(clone, "Pavilion_Lantern_Glow", 0xffd580);
  if (pm) pavilionGlowMats.push(pm);
  stats.pavilionMounted = true;
  applySync();
  const g = new T.Group();
  g.add(clone);
  return g;
}

export function syncLandmarks(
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
