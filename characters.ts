/// <reference path="./art/runtime/glb.d.ts" />
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import charsGlbBase64 from "virtual:harbor-characters.glb";
import { resolveGlbSource } from "./glb-source.ts";
import { illumination, weather } from "./finishes";
import { getShopAssetMode, isAhTangShopReady, type ShopAssetMode } from "./shop";
import { walkPose, dailyPhase, type Walk } from "./walks.ts";

export type CharacterStats = {
  status: "loading" | "ready" | "fallback" | "legacy";
  mode: ShopAssetMode;
  bytes: number;
  decodeMs: number;
  skins: number;
  joints: number;
  animations: string[];
  counterActive: boolean;
  customerRole: "none" | "oldzhou" | "resident";
  handGap: number;
  bagVisible: boolean;
  bagWorldPos: [number, number, number];
  activeWalkers: number;
  strideLocked: boolean;
};

declare global {
  interface Window {
    __PORTSIM_CHAR_STATS__?: CharacterStats;
  }
}

const SCALE = 1 / 4.5; // 1.0 m in Blender = 0.222222 Three.js world units
const WALK_STRIDE_WORLD = 0.242 * 1.12;
const COUNTER_X = -2.725; // Lot 1 (-2) + j=2 (-0.725)
const COUNTER_Z = -2.573; // Lot 1 (-4) + j=2 (0.76) + ServiceCounter_Anchor (3.00 / 4.5)
const HANDOVER_CYCLE = 2.4;

type RigInstance = {
  root: T.Object3D;
  mixer: T.AnimationMixer;
  actions: Record<string, T.AnimationAction>;
  meshes: Record<string, T.Object3D | null>;
  handR: T.Object3D | null;
  activeClip: string;
};

const params = new URLSearchParams(location.search);
const forcedFail = params.get("chars") === "fail" || params.get("shop") === "fail";

let protoRoot: T.Group | null = null;
let protoBag: T.Object3D | null = null;
let clipsByName: Record<string, T.AnimationClip> = {};
let glbBytes = 0;
let decodeMs = 0;
let skinCount = 0;
let jointCount = 0;
let loadState: CharacterStats["status"] =
  getShopAssetMode() === "legacy" ? "legacy" : forcedFail ? "fallback" : "loading";
let loadingStarted = false;
const listeners = new Set<() => void>();

let mountScene: T.Object3D | null = null;
let ahTangCounter: RigInstance | null = null;
let custCounter: RigInstance | null = null;
let bunnyBag: T.Object3D | null = null;
const walkerInstances: (RigInstance | null)[] = [null, null, null];

const tmpAhHand = new T.Vector3();
const tmpCustHand = new T.Vector3();
const tmpBagPos = new T.Vector3();

const stats: CharacterStats = {
  status: loadState,
  mode: getShopAssetMode(),
  bytes: 0,
  decodeMs: 0,
  skins: 0,
  joints: 0,
  animations: [],
  counterActive: false,
  customerRole: "none",
  handGap: 0,
  bagVisible: false,
  bagWorldPos: [0, 0, 0],
  activeWalkers: 0,
  strideLocked: false,
};
if (typeof window !== "undefined") window.__PORTSIM_CHAR_STATS__ = stats;

function hookCharLighting(mat: T.MeshStandardMaterial, key: string) {
  mat.vertexColors = true;
  mat.envMapIntensity = 0.88;
  mat.roughness = 0.62;
  mat.metalness = 0.0;
  mat.customProgramCacheKey = () => "char-" + key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vCharWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vCharWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      "uniform float lamps,breeze,dusk,gold,rain,cool; uniform sampler2D harborBounce; varying vec3 vCharWorld;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 if(vCharWorld.y<.14&&rain>.01){diffuseColor.rgb*=1.-.10*rain;}`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 charSpill=texture2D(harborBounce,vCharWorld.xz/32.+.5);
 float charGnd=exp(-.9*max(vCharWorld.y,0.));
 outgoingLight*=mix(1.,charSpill.a,charGnd*.45);
 outgoingLight+=charSpill.rgb*diffuseColor.rgb*charGnd*(.14-.09*dusk);
 float charCloud=sin(vCharWorld.x*.39+vCharWorld.z*.12-breeze*.18)+sin(vCharWorld.z*.47-breeze*.12)+.39*sin(vCharWorld.x*.76+vCharWorld.z*.9+breeze*.15);
 outgoingLight*=1.-.16*smoothstep(.3,1.9,charCloud)*(1.-dusk);
 outgoingLight+=mix(vec3(1.,.48,.14),vec3(.6,.86,1.),cool*.47)*lamps*.18*exp(-1.1*abs(vCharWorld.y))*(diffuseColor.rgb+.12);
 #include <opaque_fragment>`,
        );
  };
}

function ensureLoaded() {
  if (loadingStarted || protoRoot || loadState === "fallback") return;
  loadingStarted = true;
  if (forcedFail) {
    console.warn("[PortSim chars] Simulated GLB load failure (?chars=fail); using procedural figures.");
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
    return;
  }
  const t0 = performance.now();
  const handleFail = (err: unknown) => {
    console.warn("[PortSim chars] GLB decode error; falling back to procedural figures:", err);
    loadState = "fallback";
    stats.status = "fallback";
    listeners.forEach((fn) => fn());
  };
  resolveGlbSource(
    charsGlbBase64,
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
        const skins = new Set<T.Skeleton>();
        root.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            obj.geometry.userData.sharedAsset = true;
            if (obj.name === "Char_Resident") {
              const col = obj.geometry.getAttribute("color");
              const pos = obj.geometry.getAttribute("position");
              if (col && pos) {
                for (let vi = 0; vi < col.count; vi++) {
                  const r = col.getX(vi), g = col.getY(vi), b = col.getZ(vi), y = pos.getY(vi);
                  if (y >= 1.50 && r > 0.5 && g > 0.2 && b < 0.1) {
                    // Golden-yellow straw hat -> coastal mint-sage sun hat (keeps red ribbon 131,3,1 intact)
                    col.setXYZ(vi, 0.06, 0.30, 0.22);
                  } else if (y >= 0.58 && y < 1.50 && r > 0.8 && g > 0.3 && b < 0.25) {
                    // Bright hi-vis orange shirt -> soft plum-rose civilian cardigan
                    col.setXYZ(vi, 0.42, 0.12, 0.24);
                  }
                }
                col.needsUpdate = true;
              }
            }
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            if (obj instanceof T.SkinnedMesh && obj.skeleton) {
              skins.add(obj.skeleton);
              jointCount = Math.max(jointCount, obj.skeleton.bones.length);
            }
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof T.MeshStandardMaterial) {
                m.userData.sharedAsset = true;
                hookCharLighting(m, m.name || "vc");
              }
            });
          }
        });
        skinCount = skins.size;
        clipsByName = {};
        for (const clip of gltf.animations) {
          clipsByName[clip.name] = clip;
        }
        protoBag = root.getObjectByName("Prop_BunnyBag") ?? null;
        if (protoBag) {
          protoBag.removeFromParent();
        }
        protoRoot = root;
        decodeMs = Number((performance.now() - t0).toFixed(2));
        loadState = "ready";
        stats.status = "ready";
        stats.bytes = glbBytes;
        stats.decodeMs = decodeMs;
        stats.skins = skinCount;
        stats.joints = jointCount;
        stats.animations = Object.keys(clipsByName);
        listeners.forEach((fn) => fn());
      },
      (err) => {
        console.warn("[PortSim chars] GLB parse failed; falling back to procedural figures:", err);
        loadState = "fallback";
        stats.status = "fallback";
        listeners.forEach((fn) => fn());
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

export function onCharactersReady(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isCharacterRigReady(): boolean {
  return (
    getShopAssetMode() === "hd" &&
    !forcedFail &&
    loadState === "ready" &&
    protoRoot !== null
  );
}

function spawnRigInstance(scene: T.Object3D): RigInstance {
  const root = cloneSkinned(protoRoot!);
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const meshes: Record<string, T.Object3D | null> = {
    ahTang: root.getObjectByName("Char_AhTang") ?? null,
    oldZhou: root.getObjectByName("Char_OldZhou") ?? null,
    helmetHead: root.getObjectByName("OldZhou_Helmet_Head") ?? null,
    helmetArm: root.getObjectByName("OldZhou_Helmet_Arm") ?? null,
    resident: root.getObjectByName("Char_Resident") ?? null,
  };
  const handR = root.getObjectByName("Hand_R") ?? null;
  const mixer = new T.AnimationMixer(root);
  const actions: Record<string, T.AnimationAction> = {};
  for (const [nm, clip] of Object.entries(clipsByName)) {
    const act = mixer.clipAction(clip);
    act.enabled = true;
    act.clampWhenFinished = false;
    act.setLoop(T.LoopRepeat, Infinity);
    actions[nm] = act;
  }
  scene.add(root);
  return { root, mixer, actions, meshes, handR, activeClip: "" };
}

function setPoseTime(inst: RigInstance, clipName: string, timeSec: number) {
  const act = inst.actions[clipName];
  if (!act) return;
  if (inst.activeClip !== clipName) {
    for (const [nm, a] of Object.entries(inst.actions)) {
      if (nm === clipName) {
        a.reset();
        a.setEffectiveWeight(1);
        a.play();
      } else {
        a.stop();
      }
    }
    inst.activeClip = clipName;
  }
  const dur = act.getClip().duration || 1;
  act.time = ((timeSec % dur) + dur) % dur;
  inst.mixer.update(0);
  inst.root.updateMatrixWorld(true);
}

function showVariant(
  inst: RigInstance,
  who: "ahtang" | "oldzhou" | "resident",
  helmetMode: "none" | "head" | "arm" = "none",
) {
  if (inst.meshes.ahTang) inst.meshes.ahTang.visible = who === "ahtang";
  if (inst.meshes.oldZhou) inst.meshes.oldZhou.visible = who === "oldzhou";
  if (inst.meshes.helmetHead) inst.meshes.helmetHead.visible = who === "oldzhou" && helmetMode === "head";
  if (inst.meshes.helmetArm) inst.meshes.helmetArm.visible = who === "oldzhou" && helmetMode === "arm";
  if (inst.meshes.resident) inst.meshes.resident.visible = who === "resident";
}

function ensureInstances(scene: T.Object3D) {
  if (mountScene !== scene) {
    mountScene = scene;
    ahTangCounter = null;
    custCounter = null;
    bunnyBag = null;
    walkerInstances[0] = null;
    walkerInstances[1] = null;
    walkerInstances[2] = null;
  }
  if (!ahTangCounter) ahTangCounter = spawnRigInstance(scene);
  if (!custCounter) custCounter = spawnRigInstance(scene);
  if (!bunnyBag && protoBag) {
    bunnyBag = protoBag.clone();
    bunnyBag.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    scene.add(bunnyBag);
  }
}

function smoothstep(x: number, e0: number, e1: number): number {
  const s = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return s * s * (3 - 2 * s);
}

export function syncCharacters(
  scene: T.Object3D,
  t: number,
  life: { stores: number; customers: number; lost: boolean; tangOpen: boolean },
  cast: Walk[] = [],
  hour = 8,
  phase?: number,
) {
  const mode = getShopAssetMode();
  stats.mode = mode;
  stats.status = mode === "legacy" ? "legacy" : loadState;
  stats.bytes = glbBytes;
  stats.decodeMs = decodeMs;
  stats.skins = skinCount;
  stats.joints = jointCount;
  stats.animations = Object.keys(clipsByName);

  if (!isCharacterRigReady()) {
    if (ahTangCounter) ahTangCounter.root.visible = false;
    if (custCounter) custCounter.root.visible = false;
    if (bunnyBag) bunnyBag.visible = false;
    for (const w of walkerInstances) if (w) w.root.visible = false;
    stats.counterActive = false;
    stats.customerRole = "none";
    stats.handGap = 0;
    stats.bagVisible = false;
    stats.activeWalkers = 0;
    stats.strideLocked = false;
    return;
  }

  ensureInstances(scene);

  // 1. Ah Tang's open j=2 counter window bunny-bun handover
  const stallCap = Math.max(0, life.stores - 4);
  const stallCust = Math.min(stallCap, Math.max(0, life.customers - 4));
  const streetCust = life.customers - stallCust;
  const shop2Open = isAhTangShopReady() && life.tangOpen;

  if (shop2Open && ahTangCounter && custCounter) {
    ahTangCounter.root.visible = true;
    ahTangCounter.root.position.set(COUNTER_X, 0.088, COUNTER_Z - 0.095);
    ahTangCounter.root.rotation.set(0, 0, 0); // facing +Z streetfront
    ahTangCounter.root.scale.setScalar(SCALE * 1.02);
    showVariant(ahTangCounter, "ahtang");

    if (streetCust > 0) {
      // Under prefers-reduced-motion: reduce, main.ts passes t = 6.
      // (6 + 2.20) % 2.4 = 1.00 s (frame 30/72): full forward reach on ServeBag & ReceiveBag!
      const u = ((t + 2.20) % HANDOVER_CYCLE + HANDOVER_CYCLE) % HANDOVER_CYCLE;
      const role: "oldzhou" | "resident" = life.lost ? "resident" : "oldzhou";
      custCounter.root.visible = true;
      // Align customer Hand_R tightly with Ah Tang Hand_R over the counter window
      custCounter.root.position.set(COUNTER_X - 0.038, 0.068, COUNTER_Z + 0.102);
      custCounter.root.rotation.set(0, Math.PI, 0); // facing -Z toward Ah Tang
      custCounter.root.scale.setScalar(SCALE * 1.02);
      showVariant(custCounter, role, role === "oldzhou" ? "arm" : "none");

      setPoseTime(ahTangCounter, "ServeBag", u);
      setPoseTime(custCounter, "ReceiveBag", u);

      if (ahTangCounter.handR && custCounter.handR) {
        ahTangCounter.handR.getWorldPosition(tmpAhHand);
        custCounter.handR.getWorldPosition(tmpCustHand);
        // Slightly lower target to bag grip center
        const gap = tmpAhHand.distanceTo(tmpCustHand);
        stats.handGap = Number(gap.toFixed(4));

        if (bunnyBag) {
          // Smooth transfer from Ah Tang's Hand_R -> Customer's Hand_R across [0.80..1.25],
          // stay with customer's hand drawing back [1.25..2.08], return softly [2.08..2.38]
          const transfer =
            smoothstep(u, 0.80, 1.25) * (1 - smoothstep(u, 2.08, 2.38));
          tmpBagPos.lerpVectors(tmpAhHand, tmpCustHand, transfer);
          tmpBagPos.y -= 0.012;
          bunnyBag.visible = true;
          bunnyBag.position.copy(tmpBagPos);
          bunnyBag.rotation.set(0, 0.08 * Math.sin((u / HANDOVER_CYCLE) * Math.PI * 2), 0);
          bunnyBag.scale.setScalar(SCALE * 0.92);
          stats.bagVisible = true;
          stats.bagWorldPos = [
            Number(tmpBagPos.x.toFixed(3)),
            Number(tmpBagPos.y.toFixed(3)),
            Number(tmpBagPos.z.toFixed(3)),
          ];
        }
      }
      stats.counterActive = true;
      stats.customerRole = role;
    } else {
      // Quiet night / zero queue: Ah Tang idles warmly behind open counter
      setPoseTime(ahTangCounter, "Idle", t);
      custCounter.root.visible = false;
      if (bunnyBag) bunnyBag.visible = false;
      stats.counterActive = true;
      stats.customerRole = "none";
      stats.handGap = 0;
      stats.bagVisible = false;
    }
  } else {
    if (ahTangCounter) ahTangCounter.root.visible = false;
    if (custCounter) custCounter.root.visible = false;
    if (bunnyBag) bunnyBag.visible = false;
    stats.counterActive = false;
    stats.customerRole = "none";
    stats.handGap = 0;
    stats.bagVisible = false;
  }

  // 2. Standard Game Protagonists (cast: Walk[]) with stride-locked Walk animation
  let activeWalkers = 0;
  let anyStrideLocked = false;
  for (let idx = 0; idx < 3; idx++) {
    const w = cast[idx];
    const inst = walkerInstances[idx];
    if (!w) {
      if (inst) inst.root.visible = false;
      continue;
    }
    if (!walkerInstances[idx]) walkerInstances[idx] = spawnRigInstance(scene);
    const r = walkerInstances[idx]!;
    const a = walkPose(w, phase ?? dailyPhase(w, hour));
    r.root.visible = true;
    r.root.position.set(a.x, 0.067, a.z);
    // GLB forward is +Z; street.ts heading 0 is +X, +PI/2 is +Z -> rotation.y = PI/2 - angle
    r.root.rotation.set(0, Math.PI / 2 - a.angle, 0);
    r.root.scale.setScalar(SCALE * 1.12);

    if (w.who === 0) {
      const wearHelmet = w.kit === 0 || w.kit === 2 || w.kit === 4;
      showVariant(r, "oldzhou", wearHelmet ? "head" : "none");
    } else if (w.who === 1) {
      showVariant(r, "ahtang");
    } else {
      showVariant(r, "resident");
    }

    if (a.moving) {
      const walkDur = clipsByName.Walk?.duration ?? 1;
      const cycleU = (((a.dist / WALK_STRIDE_WORLD) % 1) + 1) % 1;
      setPoseTime(r, "Walk", cycleU * walkDur);
      anyStrideLocked = true;
    } else {
      setPoseTime(r, "Idle", t + idx * 0.7);
    }
    activeWalkers++;
  }
  stats.activeWalkers = activeWalkers;
  stats.strideLocked = anyStrideLocked;
}
