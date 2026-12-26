import { CAMPAIGN_CHAPTER_META } from "./campaign-voyage.ts";
import { getRetrofitSpec, type RetrofitId } from "./evolution.ts";
import { computeSceneAudioProfile, type SceneAudioContext } from "./audio.ts";
import {followControls} from "./follow";
import { computePinchZoom } from "./gestures.ts";
import { clockLabel, daylight, quality, studioSky } from "./daylight";
import { bake } from "./bounce";
import { weather } from "./finishes";
import { lightingPanel } from "./controls";
import { areas, blocks } from "./society";
import type { HarborBubble } from "./bubbles.ts";
import {streetLife} from "./life";
import { street } from "./street";
import { waterfront } from "./waterfront";
import { optics } from "./optics";
import { shipMotion } from "./motion.ts";
import { clearActiveAhTangShop, clearActiveBoardwalkStalls, getShopAssetMode, isAhTangShopReady, onAhTangShopReady, syncAhTangShop } from "./shop";
import { onCharactersReady, syncCharacters } from "./characters";
import { clearLighthouseLandmark, clearLotLandmarks, isLandmarksReady, onLandmarksReady, syncLandmarks } from "./landmarks";
import { createSailboatCraft, createSkiffCraft, createTurbineRotorCraft, isCraftReady, onCraftReady, syncCraft } from "./craft";
import { DISTRICT_THEMES, districtWaterKind } from "./architecture";
import {
  WARD_POSES,
  WARD_X,
  CITY_RAIL_POINTS,
  BAY_CAPE,
  wardToWorld,
  worldToWard,
} from "./relief.ts";
import { DISTANT_CITY_POSES, createDistantCities } from "./distant-cities";
import { createHarborStageRig } from "./harbor-stage.ts";
import * as T from "three";
import {
  Model,
  illumination,
  district,
  city,
  cream,
  ink,
  coral,
  glass,
  amber,
  mint,
} from "./models";
import { home, port, power, shops, near, read, type State } from "./game";
const labels: Record<number, string> = {
  [home]: "住宅",
  [port]: "港口",
  [power]: "电站",
  [shops]: "早餐街",
};
export function harbor(canvas: HTMLCanvasElement, onFallback2D?: () => void) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-11, 11, 11, -11, 0.1, 140);
  const sky = new T.HemisphereLight(0xfff6ed, 0xcca7bb, 1.67);
  const sun = new T.DirectionalLight(0xffe2ac, 2.36);
  sun.position.set(-10, 16, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 17,
    bottom: -17,
    near: 0.1,
    far: 55,
  });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.028;
  let skyline = city(), skylineArea=-1, cityCamInit = false;
  let distantCities: ReturnType<typeof createDistantCities> | null = null;
  const ensureDistantCities = () => {
    if (!distantCities) {
      distantCities = createDistantCities();
      distantCities.group.visible = false;
      scene.add(distantCities.group);
    }
    return distantCities;
  };
  let activeLookCity = -1;
  let activeCampaignChapter = 0;
  const activeStage = new T.Group();
  const cityStage = new T.Group();
  cityStage.visible = false;
  scene.add(sun, sun.target, sky, skyline, activeStage, cityStage);
  const setSky = studioSky(renderer, scene);
  const rim = new T.DirectionalLight(0xffdcba, 0.34);
  rim.position.set(-10, 9, -10);
  scene.add(rim);
  const isCoarseMobile =
    matchMedia("(pointer: coarse)").matches ||
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const film = optics(renderer, scene, camera, isCoarseMobile);
  let unmaskedRenderer = "";
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) unmaskedRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
  } catch {}
  const turbines = [9.6, 12.4, 15.2].map((x) => {
    const m = new Model();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      m.part(
        -Math.sin(a) * 0.72,
        Math.cos(a) * 0.72,
        0,
        0.105,
        1.35,
        0.065,
        cream,
        1,
        0,
        0,
        a,
      );
      m.part(
        -Math.sin(a) * 1.34,
        Math.cos(a) * 1.34,
        0,
        0.11,
        0.18,
        0.07,
        coral,
        0,
        0,
        0,
        a,
      );
    }
    m.part(0, 0, 0.04, 0.28, 0.28, 0.26, coral, 3);
    const legacy = m.finish();
    const g = new T.Group();
    g.add(legacy);
    g.userData.legacy = legacy;
    g.userData.hd = null;
    g.position.set(x, 3.36, -3.8);
    scene.add(g);
    return g;
  });
  const beacon = new T.Group();
  beacon.position.set(-2.6, 2.57, 10.65);
  const beaconUniforms = {
    night: film.night,
    gold: film.gold,
    clock: film.time,
  };
  for (const [radius, length, strength, edgePow] of [
    [1.15, 8.2, 0.28, 2.1],
    [0.48, 6.6, 0.34, 1.5],
  ] as const) {
    const geo = new T.ConeGeometry(radius, length, 32, 1, true);
    geo.translate(0, -length / 2, 0);
    geo.rotateZ(Math.PI / 2);
    beacon.add(
      new T.Mesh(
        geo,
        new T.ShaderMaterial({
          uniforms: {
            ...beaconUniforms,
            strength: { value: strength },
            edgePow: { value: edgePow },
          },
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
          vertexShader: `varying float beam;varying vec3 vN;
 void main(){beam=uv.y;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying float beam;varying vec3 vN;uniform float night,gold,clock,strength,edgePow;
 void main(){
 float edge=pow(abs(vN.z),edgePow+.65);
 float along=smoothstep(0.,.14,beam)*pow(beam,1.25)*(1.-smoothstep(.76,1.,beam)*.35);
 float mist=.90+.10*sin(beam*11.-clock*1.9);
 vec3 col=mix(vec3(1.,.76,.38),vec3(1.,.90,.66),beam);
 float a=(night+gold*.42)*strength*edge*along*mist*.92;
 gl_FragColor=vec4(col*a,1.);}`,
        }),
      ),
    );
  }
  beacon.renderOrder = 4;
  scene.add(beacon);
  // Soft additive halos on the lighthouse, streetlamps, boardwalk and breakfast lanterns.
  const haloSpecs: [number, number, number, number, number][] = [
    [-2.6, 2.57, 10.65, 2.25, 0xffd278],
  ];
  for (const a of [-1, 0, 1])
    for (const b of [-2, 2])
      haloSpecs.push([a * 4 - 0.32, 0.64, b - 0.31, 0.88, 0xffcf7a]);
  for (let a = -7.8; a < 8; a += 0.51)
    if (Math.abs(a - 2) > 2 && Math.floor((a + 8) * 2) % 3 === 0)
      haloSpecs.push([a, 0.54, 6.39, 0.72, 0xffbd66]);
  const cafeStart = haloSpecs.length;
  for (let j = 0; j < 4; j++) {
    const sx = -2 + ((j % 2) - 0.5) * 1.45,
      sz = -4 + (Math.floor(j / 2) - 0.5) * 1.52;
    for (const dx of [-0.48, 0.48])
      haloSpecs.push([sx + dx, 0.6, sz + 0.87, 0.48, 0xff8a46]);
  }
  const haloMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { glow: illumination },
    vertexShader: `varying vec2 v;varying vec3 vCol;
 void main(){
 vec3 center=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 float sz=length(instanceMatrix[0].xyz);
 vec4 mv=viewMatrix*vec4(center,1.);
 mv.xy+=position.xy*sz;
 gl_Position=projectionMatrix*mv;
 v=uv;
 #ifdef USE_INSTANCING_COLOR
 vCol=instanceColor;
 #else
 vCol=vec3(1.,.8,.45);
 #endif
 }`,
    fragmentShader: `varying vec2 v;varying vec3 vCol;uniform float glow;
 void main(){
 float d=length(v-.5)*2.;
 float core=exp(-d*d*5.6);
 float haze=exp(-d*d*1.55)*.34;
 float mask=1.-smoothstep(.82,1.,d);
 gl_FragColor=vec4(vCol*(core+haze)*mask*glow*.38,1.);}`,
  });
  const halos = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    haloMat,
    haloSpecs.length,
  );
  halos.frustumCulled = false;
  const haloTmp = new T.Object3D(),
    haloCol = new T.Color();
  haloSpecs.forEach(([x, y, z, sz, c], idx) => {
    haloTmp.position.set(x, y, z);
    haloTmp.scale.setScalar(sz);
    haloTmp.updateMatrix();
    halos.setMatrixAt(idx, haloTmp.matrix);
    halos.setColorAt(idx, haloCol.setHex(c));
  });
  halos.instanceMatrix.needsUpdate = true;
  if (halos.instanceColor) halos.instanceColor.needsUpdate = true;
  activeStage.add(halos);
  const pondGeo = new T.CircleGeometry(1, 32);
  pondGeo.rotateX(-Math.PI / 2);
  const rectWaterGeo = new T.PlaneGeometry(1, 1);
  rectWaterGeo.rotateX(-Math.PI / 2);
  const pondMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: film.time,
      dusk: weather.dusk,
      gold: weather.gold,
      tint: film.tint,
    },
    vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock,dusk,gold;uniform vec3 tint;
 void main(){
 float r=length(v);
 if(r>1.)discard;
 float ring=sin(r*22.-clock*2.0)*.5+.5;
 float ring2=sin(length(v-vec2(.22,-.18))*18.-clock*1.5)*.5+.5;
 float ring3=sin(length(v+vec2(.28,.16))*15.-clock*1.2)*.5+.5;
 float shimmer=smoothstep(.64,.96,ring*.40+ring2*.35+ring3*.25);
 vec3 deepC=vec3(.012,.145,.235);
 vec3 midC=vec3(.048,.34,.395);
 vec3 base=mix(deepC,midC,smoothstep(0.,.86,1.-r*r*.85));
 vec3 sky=mix(mix(vec3(.42,.70,.88),vec3(.92,.50,.25),gold*.72),vec3(.04,.10,.26),dusk);
 float meniscus=smoothstep(.76,1.,r);
 vec3 col=mix(base*tint,sky,.16+shimmer*.24);
 col=mix(col,col*.62+sky*.14,meniscus*.72);
 gl_FragColor=vec4(col,.94);}`,
  });
  const rectWaterMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: film.time,
      dusk: weather.dusk,
      gold: weather.gold,
      tint: film.tint,
    },
    vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock,dusk,gold;uniform vec3 tint;
 void main(){
 float r=max(abs(v.x),abs(v.y));
 float ring=sin(v.x*22.+v.y*8.-clock*2.1)*.5+.5;
 float ring2=sin(v.x*13.-v.y*11.+clock*1.5)*.5+.5;
 float shimmer=smoothstep(.62,.96,ring*.52+ring2*.48);
 vec3 base=mix(vec3(.012,.16,.245),vec3(.048,.35,.41),1.-r*r*.62);
 vec3 sky=mix(mix(vec3(.44,.72,.88),vec3(.92,.52,.26),gold*.72),vec3(.04,.10,.26),dusk);
 float meniscus=smoothstep(.78,1.,r);
 vec3 col=mix(base*tint,sky,.18+shimmer*.24);
 col=mix(col,col*.60+sky*.14,meniscus*.68);
 gl_FragColor=vec4(col,.94);}`,
  });
  const harborLife = waterfront(activeStage),
    traffic = street(activeStage);
  const trainModel = new Model();
  for (let j = 0; j < 4; j++) {
    const cx = j * 1.83;
    trainModel.part(cx, 0.28, 0, 1.72, 0.56, 0.56, cream, 1);
    trainModel.part(cx, 0.32, 0, 1.74, 0.23, 0.58, glass, 1);
    trainModel.part(cx, 0.11, 0, 1.74, 0.085, 0.58, coral);
    trainModel.part(cx, 0.175, 0, 1.742, 0.028, 0.584, mint);
    for (const side of [-1, 1]) {
      for (let q = -3; q <= 3; q++) {
        trainModel.part(
          cx + q * 0.205,
          0.333,
          0.293 * side,
          0.15,
          0.145,
          0.019,
          (q + j) % 3 === 0 ? 0xffe4ad : 0xffd282,
          10,
        );
      }
      // Silver sliding passenger door frames & seam
      for (const dx of [-0.5, 0.5]) {
        trainModel.part(cx + dx, 0.27, 0.3 * side, 0.20, 0.42, 0.020, 0xcad6d2);
        trainModel.part(cx + dx, 0.27, 0.304 * side, 0.014, 0.41, 0.016, ink);
      }
    }
    // Under-car bogies & steel wheels.
    for (const bx of [-0.52, 0.52]) {
      trainModel.part(cx + bx, 0.03, 0, 0.42, 0.07, 0.36, ink);
      for (const side of [-1, 1])
        for (const wx of [-0.14, 0.14])
          trainModel.part(
            cx + bx + wx,
            0.01,
            side * 0.21,
            0.12,
            0.035,
            0.12,
            0x859aa0,
            2,
            Math.PI / 2,
          );
    }
    // Rooftop HVAC unit & pantograph on middle cars.
    trainModel.part(cx, 0.576, 0, 0.67, 0.07, 0.29, 0xabbfc2, 1);
    trainModel.part(cx, 0.618, 0, 0.46, 0.019, 0.14, ink);
    if (j === 1 || j === 2) {
      trainModel.part(cx + 0.42, 0.61, 0, 0.18, 0.05, 0.22, ink);
      trainModel.part(cx + 0.42, 0.69, 0, 0.03, 0.14, 0.03, ink, 0, 0, 0, 0.35);
      trainModel.part(cx + 0.42, 0.76, 0, 0.03, 0.025, 0.34, cream);
    }
    // Accordion rubber gangway bellows between cars.
    if (j < 3)
      trainModel.part(cx + 0.915, 0.27, 0, 0.14, 0.46, 0.44, ink, 1);
  }
  // Aerodynamic sloped bullet-nose cab on front (j=3, +X) & rear tail car (j=0, -X).
  const headX = 3 * 1.83 + 0.86;
  trainModel.part(headX + 0.16, 0.22, 0, 0.44, 0.42, 0.53, cream, 1, 0, 0, -0.26);
  trainModel.part(headX + 0.28, 0.11, 0, 0.28, 0.1, 0.54, coral, 1);
  trainModel.part(headX + 0.19, 0.32, 0, 0.28, 0.17, 0.48, glass, 1, 0, 0, -0.34);
  for (const side of [-1, 1])
    trainModel.part(headX + 0.38, 0.16, side * 0.17, 0.04, 0.06, 0.08, 0xffeaa8, 12);
  trainModel.part(headX + 0.31, 0.36, 0, 0.035, 0.045, 0.22, 0x74ceca, 10);
  const tailX = -0.86;
  trainModel.part(tailX - 0.16, 0.22, 0, 0.44, 0.42, 0.53, cream, 1, 0, 0, 0.26);
  trainModel.part(tailX - 0.28, 0.11, 0, 0.28, 0.1, 0.54, coral, 1);
  trainModel.part(tailX - 0.19, 0.32, 0, 0.28, 0.17, 0.48, glass, 1, 0, 0, 0.34);
  for (const side of [-1, 1])
    trainModel.part(tailX - 0.38, 0.16, side * 0.17, 0.04, 0.06, 0.08, 0xff4028, 12);
  trainModel.part(tailX - 0.31, 0.36, 0, 0.035, 0.045, 0.22, 0xff9d5c, 10);
  const train = trainModel.finish();
  scene.add(train);
  // Bobbing channel marker buoys framing the shipping lane.
  const buoyDefs: [number, number, number][] = [
    [-5.65, 9.85, coral],
    [4.45, 9.95, mint],
  ];
  const buoys = buoyDefs.map(([bx, bz, col]) => {
    const bm = new Model();
    bm.part(0, 0.04, 0, 0.48, 0.12, 0.48, col, 2);
    bm.part(0, 0.16, 0, 0.32, 0.14, 0.32, cream, 2);
    bm.part(0, 0.4, 0, 0.16, 0.38, 0.16, col, 4);
    bm.part(0, 0.62, 0, 0.14, 0.14, 0.14, col, 12);
    const bg = bm.finish();
    bg.position.set(bx, -0.62, bz);
    activeStage.add(bg);
    return bg;
  });
  // Bobbing coastal sailboat & moored wooden skiff near the headland.
  const sailM = new Model();
  sailM.part(0, 0.07, 0, 1.08, 0.16, 0.38, cream, 1);
  sailM.part(0.54, 0.09, 0, 0.28, 0.14, 0.24, cream, 1, 0, Math.PI / 4);
  sailM.part(0, 0.01, 0, 1.04, 0.08, 0.36, coral, 1);
  sailM.part(0, 0.17, 0, 0.56, 0.09, 0.28, 0xbc8654, 1);
  sailM.part(0.04, 0.72, 0, 0.036, 1.12, 0.036, ink, 2);
  sailM.part(-0.18, 0.72, 0, 0.44, 0.96, 0.045, 0xfffaf0, 4);
  sailM.part(0.24, 0.61, 0, 0.3, 0.74, 0.04, 0xfff4de, 4);
  sailM.part(0.04, 1.3, 0, 0.07, 0.07, 0.07, 0xffe49c, 12);
  const legacySail = sailM.finish();
  const sailboat = new T.Group();
  sailboat.add(legacySail);
  sailboat.userData.legacy = legacySail;
  sailboat.userData.hd = null;
  sailboat.position.set(2.25, -0.61, 10.35);
  sailboat.rotation.y = -0.35;
  activeStage.add(sailboat);
  const skiffM = new Model();
  skiffM.part(0, 0.05, 0, 0.72, 0.12, 0.28, 0xa86b3f, 1);
  skiffM.part(0.32, 0.07, 0, 0.18, 0.1, 0.18, 0xa86b3f, 1, 0, Math.PI / 4);
  skiffM.part(-0.08, 0.12, 0, 0.34, 0.04, 0.24, cream);
  skiffM.part(0.16, 0.18, 0, 0.16, 0.14, 0.18, coral, 1);
  const legacySkiff = skiffM.finish();
  const skiff = new T.Group();
  skiff.add(legacySkiff);
  skiff.userData.legacy = legacySkiff;
  skiff.userData.hd = null;
  skiff.position.set(-0.25, -0.61, 10.45);
  skiff.rotation.y = 0.52;
  activeStage.add(skiff);
  // Two resort sailboats visible strictly off South Shore's sandy bay (area === 2).
  const southShoreSails = new T.Group();
  southShoreSails.visible = false;
  const resortSailSpecs: [number, number, number, number][] = [
    [6.8, 9.8, -0.62, coral],
    [9.4, 9.2, 0.42, mint],
  ];
  const resortBoats = resortSailSpecs.map(([rx, rz, ry, stripeCol]) => {
    const rm = new Model();
    rm.part(0, 0.06, 0, 0.92, 0.14, 0.34, cream, 1);
    rm.part(0.46, 0.08, 0, 0.24, 0.12, 0.20, cream, 1, 0, Math.PI / 4);
    rm.part(0, 0.01, 0, 0.88, 0.07, 0.32, stripeCol, 1);
    rm.part(0.03, 0.64, 0, 0.032, 0.98, 0.032, ink, 2);
    rm.part(-0.15, 0.64, 0, 0.38, 0.84, 0.04, 0xfffaf0, 4);
    rm.part(0.20, 0.54, 0, 0.25, 0.64, 0.035, stripeCol, 4);
    const leg = rm.finish();
    const rg = new T.Group();
    rg.add(leg);
    rg.userData.legacy = leg;
    rg.userData.hd = null;
    rg.userData.stripeCol = stripeCol;
    rg.position.set(rx, -0.61, rz);
    rg.rotation.y = ry;
    southShoreSails.add(rg);
    return rg;
  });
  scene.add(southShoreSails);
  // 3D Substation Meter & Breaker Inspection Kiosk on Lot 3 (power) SW corner for 谁能停机 (mode === 0).
  const kiosk = new T.Group();
  kiosk.name = "SubstationInspectionKiosk";
  kiosk.position.set(4.58, 0.062, -2.38);
  kiosk.visible = false;
  const kSlate = new T.MeshStandardMaterial({ color: ink, roughness: 0.48, metalness: 0.35 });
  const kCream = new T.MeshStandardMaterial({ color: cream, roughness: 0.55, metalness: 0.05 });
  const kGlass = new T.MeshStandardMaterial({ color: 0x3b6978, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.62 });
  const kTeal = new T.MeshStandardMaterial({ color: 0x2f9e95, roughness: 0.32, metalness: 0.2 });
  const kOrange = new T.MeshStandardMaterial({ color: 0xe66a3c, roughness: 0.42, metalness: 0.2 });
  const kBrass = new T.MeshStandardMaterial({ color: amber, roughness: 0.28, metalness: 0.65 });
  const kLampMat = new T.MeshBasicMaterial({ color: 0x74ceca });
  const kBase = new T.Mesh(new T.BoxGeometry(0.66, 0.08, 0.46), kSlate);
  kBase.position.y = 0.04;
  kBase.castShadow = kBase.receiveShadow = true;
  const kBody = new T.Mesh(new T.BoxGeometry(0.56, 0.62, 0.34), kSlate);
  kBody.position.y = 0.39;
  kBody.castShadow = kBody.receiveShadow = true;
  const kCap = new T.Mesh(new T.BoxGeometry(0.62, 0.06, 0.40), kCream);
  kCap.position.y = 0.72;
  kCap.castShadow = true;
  // Dual feeder conduits connecting toward the substation yard (+X / -Z).
  const kPipe1 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.52, 8), kOrange);
  kPipe1.rotation.z = Math.PI / 2;
  kPipe1.position.set(0.42, 0.22, -0.06);
  const kPipe2 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.52, 8), kTeal);
  kPipe2.rotation.z = Math.PI / 2;
  kPipe2.position.set(0.42, 0.22, 0.08);
  // Meter window & spinning disc inside.
  const kMeterFrame = new T.Mesh(new T.BoxGeometry(0.24, 0.20, 0.04), kCream);
  kMeterFrame.position.set(-0.11, 0.49, 0.175);
  const kMeterGlass = new T.Mesh(new T.BoxGeometry(0.20, 0.16, 0.02), kGlass);
  kMeterGlass.position.set(-0.11, 0.49, 0.195);
  const meterSpinner = new T.Group();
  meterSpinner.position.set(-0.11, 0.49, 0.188);
  const discBar = new T.Mesh(new T.BoxGeometry(0.14, 0.025, 0.015), kOrange);
  const discHub = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.02, 8), kBrass);
  discHub.rotation.x = Math.PI / 2;
  meterSpinner.add(discBar, discHub);
  // Top status beacon lamp (blinks red/amber on desync_alert, calm green on isolated_safe).
  const kBeacon = new T.Mesh(new T.CylinderGeometry(0.055, 0.065, 0.10, 10), kLampMat);
  kBeacon.position.set(0.16, 0.79, 0);
  // Exhibit 1: Posted Duty Roster clipboard on the west side of the cabinet.
  const rosterBoard = new T.Group();
  const rBack = new T.Mesh(new T.BoxGeometry(0.03, 0.30, 0.22), new T.MeshStandardMaterial({ color: 0x8b5d3b, roughness: 0.7 }));
  const rSheet = new T.Mesh(new T.BoxGeometry(0.02, 0.24, 0.18), kCream);
  rSheet.position.x = -0.018;
  const rHeader = new T.Mesh(new T.BoxGeometry(0.016, 0.04, 0.14), kOrange);
  rHeader.position.set(-0.024, 0.08, 0);
  rosterBoard.position.set(-0.30, 0.42, 0);
  rosterBoard.add(rBack, rSheet, rHeader);
  // Exhibit 2: Physical manual knife-switch lever (up/open = isolated_safe, down = closed/running).
  const knifePivot = new T.Group();
  knifePivot.position.set(0.14, 0.36, 0.19);
  const leverArm = new T.Mesh(new T.BoxGeometry(0.035, 0.22, 0.035), kOrange);
  leverArm.position.y = 0.10;
  const leverGrip = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.10, 8), kCream);
  leverGrip.rotation.z = Math.PI / 2;
  leverGrip.position.y = 0.21;
  knifePivot.add(leverArm, leverGrip);
  // Exhibit 3: Official Audit Seal plaque on cabinet door (独立审计).
  const auditSealPlaque = new T.Group();
  const sealBase = new T.Mesh(new T.BoxGeometry(0.16, 0.12, 0.026), kTeal);
  const sealStrip = new T.Mesh(new T.BoxGeometry(0.12, 0.04, 0.030), kCream);
  auditSealPlaque.position.set(-0.11, 0.25, 0.182);
  auditSealPlaque.add(sealBase, sealStrip);
  // Exhibit 4: Insulated Manual Reset T-Wrench rack (人工演练).
  const manualWrenchRack = new T.Group();
  const wShaft = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.26, 8), kBrass);
  const wCross = new T.Mesh(new T.BoxGeometry(0.14, 0.032, 0.032), kOrange);
  wCross.position.y = 0.12;
  const wTag = new T.Mesh(new T.BoxGeometry(0.07, 0.09, 0.014), kCream);
  wTag.position.set(0.05, 0.02, 0.018);
  manualWrenchRack.position.set(0.30, 0.38, 0.08);
  manualWrenchRack.add(wShaft, wCross, wTag);
  kiosk.add(
    kBase,
    kBody,
    kCap,
    kPipe1,
    kPipe2,
    kMeterFrame,
    kMeterGlass,
    meterSpinner,
    kBeacon,
    rosterBoard,
    knifePivot,
    auditSealPlaque,
    manualWrenchRack,
  );
  // Post-vote Resolution Prop: Stamped short-term contract sheet pressed over unbroken meter seal (延期谈判).
  const extensionSealSheet = new T.Group();
  extensionSealSheet.name = "ExtensionSealSheet";
  extensionSealSheet.position.set(-0.11, 0.56, 0.215);
  extensionSealSheet.visible = false;
  const exPaper = new T.Mesh(new T.BoxGeometry(0.16, 0.13, 0.014), kCream);
  const exHeader = new T.Mesh(new T.BoxGeometry(0.13, 0.025, 0.018), kTeal);
  exHeader.position.y = 0.04;
  const exStamp = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.018, 12), new T.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.55 }));
  exStamp.rotation.x = Math.PI / 2;
  exStamp.position.set(0.035, -0.025, 0.006);
  extensionSealSheet.add(exPaper, exHeader, exStamp);
  kiosk.add(extensionSealSheet);
  activeStage.add(kiosk);

  // 3D Street Epilogue Prop A: 《昂贵的自由》 Ah Tang's new price board & old meal-voucher drawer box.
  const epWood = new T.MeshStandardMaterial({ color: 0x8f5f3b, roughness: 0.72 });
  const epCoral = new T.MeshStandardMaterial({ color: coral, roughness: 0.48 });
  const epSlate = new T.MeshStandardMaterial({ color: 0x26323f, roughness: 0.62 });
  const epPaper = new T.MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.85 });
  const costlyFreedomProp = new T.Group();
  costlyFreedomProp.name = "AhTangNewPriceBoard";
  costlyFreedomProp.position.set(-2.52, 0.062, -2.34);
  costlyFreedomProp.visible = false;
  const aFront = new T.Mesh(new T.BoxGeometry(0.28, 0.42, 0.032), epWood);
  aFront.position.set(0, 0.21, 0.05);
  aFront.rotation.x = -0.18;
  aFront.castShadow = aFront.receiveShadow = true;
  const aBack = new T.Mesh(new T.BoxGeometry(0.28, 0.42, 0.032), epWood);
  aBack.position.set(0, 0.21, -0.05);
  aBack.rotation.x = 0.18;
  aBack.castShadow = aBack.receiveShadow = true;
  const aBoard = new T.Mesh(new T.BoxGeometry(0.23, 0.30, 0.016), epPaper);
  aBoard.position.set(0, 0.23, 0.068);
  aBoard.rotation.x = -0.18;
  const aHeader = new T.Mesh(new T.BoxGeometry(0.24, 0.06, 0.022), epCoral);
  aHeader.position.set(0, 0.35, 0.050);
  aHeader.rotation.x = -0.18;
  const aLine1 = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 0.020), epSlate);
  aLine1.position.set(-0.01, 0.26, 0.068);
  aLine1.rotation.x = -0.18;
  const aLine2 = new T.Mesh(new T.BoxGeometry(0.14, 0.02, 0.020), epSlate);
  aLine2.position.set(-0.02, 0.20, 0.079);
  aLine2.rotation.x = -0.18;
  const aHingeL = new T.Mesh(new T.BoxGeometry(0.035, 0.025, 0.05), kBrass);
  aHingeL.position.set(-0.10, 0.42, 0);
  const aHingeR = new T.Mesh(new T.BoxGeometry(0.035, 0.025, 0.05), kBrass);
  aHingeR.position.set(0.10, 0.42, 0);
  // Compact wooden drawer box containing stacked old-price meal vouchers beside the A-frame.
  const vBox = new T.Mesh(new T.BoxGeometry(0.22, 0.10, 0.16), epWood);
  vBox.position.set(0.29, 0.05, 0.02);
  vBox.castShadow = vBox.receiveShadow = true;
  const vDrawer = new T.Mesh(new T.BoxGeometry(0.18, 0.065, 0.10), new T.MeshStandardMaterial({ color: 0xa9744d, roughness: 0.68 }));
  vDrawer.position.set(0.29, 0.048, 0.075);
  const vKnob = new T.Mesh(new T.SphereGeometry(0.016, 8, 6), kBrass);
  vKnob.position.set(0.29, 0.048, 0.132);
  const vCoupons = new T.Mesh(new T.BoxGeometry(0.12, 0.022, 0.07), epPaper);
  vCoupons.position.set(0.29, 0.088, 0.065);
  costlyFreedomProp.add(aFront, aBack, aBoard, aHeader, aLine1, aLine2, aHingeL, aHingeR, vBox, vDrawer, vKnob, vCoupons);
  activeStage.add(costlyFreedomProp);

  // 3D Street Epilogue Prop B: 《数字附庸》 priority-power application terminal & queue-ticket printer.
  const digitalVassalProp = new T.Group();
  digitalVassalProp.name = "PriorityPowerQueueTerminal";
  digitalVassalProp.position.set(1.34, 0.062, -2.38);
  digitalVassalProp.visible = false;
  const dvBase = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 0.34), kSlate);
  dvBase.position.y = 0.035;
  dvBase.castShadow = dvBase.receiveShadow = true;
  const dvPost = new T.Mesh(new T.BoxGeometry(0.32, 0.56, 0.24), epSlate);
  dvPost.position.y = 0.35;
  dvPost.castShadow = dvPost.receiveShadow = true;
  const dvCap = new T.Mesh(new T.BoxGeometry(0.36, 0.05, 0.28), kTeal);
  dvCap.position.y = 0.65;
  const dvScreen = new T.Mesh(new T.BoxGeometry(0.22, 0.16, 0.02), new T.MeshBasicMaterial({ color: 0x3ec5c0 }));
  dvScreen.position.set(0, 0.49, 0.125);
  const dvSlot = new T.Mesh(new T.BoxGeometry(0.18, 0.032, 0.04), kSlate);
  dvSlot.position.set(0, 0.32, 0.13);
  const vassalSlipPivot = new T.Group();
  vassalSlipPivot.position.set(0, 0.315, 0.148);
  const vassalSlip = new T.Mesh(new T.BoxGeometry(0.13, 0.21, 0.008), epPaper);
  vassalSlip.position.set(0, -0.105, 0.02);
  vassalSlipPivot.add(vassalSlip);
  const vassalLampMat = new T.MeshBasicMaterial({ color: 0x22efea });
  const dvLamp = new T.Mesh(new T.CylinderGeometry(0.042, 0.048, 0.08, 10), vassalLampMat);
  dvLamp.position.set(0.10, 0.71, 0);
  digitalVassalProp.add(dvBase, dvPost, dvCap, dvScreen, dvSlot, vassalSlipPivot, dvLamp);
  activeStage.add(digitalVassalProp);

  // Post-vote Resolution Prop: Dual overlapping grid maps at ferry pier apron (分区共存).
  const partitionMapStand = new T.Group();
  partitionMapStand.name = "PartitionDualGridMap";
  partitionMapStand.position.set(0.68, 0.062, 5.56);
  partitionMapStand.visible = false;
  const pmLegL = new T.Mesh(new T.BoxGeometry(0.04, 0.56, 0.04), kSlate);
  pmLegL.position.set(-0.24, 0.28, 0);
  const pmLegR = new T.Mesh(new T.BoxGeometry(0.04, 0.56, 0.04), kSlate);
  pmLegR.position.set(0.24, 0.28, 0);
  const pmFrame = new T.Mesh(new T.BoxGeometry(0.58, 0.36, 0.04), kCream);
  pmFrame.position.set(0, 0.44, 0);
  pmFrame.castShadow = true;
  const pmMapA = new T.Mesh(new T.BoxGeometry(0.26, 0.24, 0.015), kOrange);
  pmMapA.position.set(-0.08, 0.44, 0.022);
  const pmMapB = new T.Mesh(new T.BoxGeometry(0.26, 0.24, 0.015), new T.MeshStandardMaterial({ color: 0x22b8cf, roughness: 0.4, transparent: true, opacity: 0.78 }));
  pmMapB.position.set(0.08, 0.44, 0.032);
  const pmCardPost = new T.Mesh(new T.BoxGeometry(0.08, 0.28, 0.08), kTeal);
  pmCardPost.position.set(0.40, 0.14, 0.04);
  const pmCardPad = new T.Mesh(new T.BoxGeometry(0.11, 0.025, 0.11), kBrass);
  pmCardPad.position.set(0.40, 0.29, 0.04);
  partitionMapStand.add(pmLegL, pmLegR, pmFrame, pmMapA, pmMapB, pmCardPost, pmCardPad);
  activeStage.add(partitionMapStand);

  // 3D Street Epilogue Prop C: 《美丽新动物园》 Old Zhou's bench + unclaimed yellow helmet & holographic seawall pod.
  const braveNewZooProp = new T.Group();
  braveNewZooProp.name = "SimulatedSeawallPod";
  braveNewZooProp.position.set(-3.75, 0.062, 6.18);
  braveNewZooProp.visible = false;
  const bzLegL = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 0.22), kSlate);
  bzLegL.position.set(-0.24, 0.08, 0);
  const bzLegR = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 0.22), kSlate);
  bzLegR.position.set(0.24, 0.08, 0);
  const bzSeat = new T.Mesh(new T.BoxGeometry(0.62, 0.045, 0.24), epWood);
  bzSeat.position.set(0, 0.175, 0);
  bzSeat.castShadow = bzSeat.receiveShadow = true;
  const bzBack = new T.Mesh(new T.BoxGeometry(0.62, 0.16, 0.04), epWood);
  bzBack.position.set(0, 0.28, -0.10);
  bzBack.rotation.x = -0.12;
  bzBack.castShadow = true;
  // Unclaimed yellow safety helmet resting on the bench seat
  const bzHelmetMat = new T.MeshStandardMaterial({ color: 0xffd54a, roughness: 0.34, metalness: 0.1 });
  const bzHelmetDome = new T.Mesh(new T.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), bzHelmetMat);
  bzHelmetDome.position.set(0.14, 0.20, 0.01);
  bzHelmetDome.castShadow = true;
  const bzHelmetBrim = new T.Mesh(new T.CylinderGeometry(0.088, 0.092, 0.016, 12), bzHelmetMat);
  bzHelmetBrim.position.set(0.14, 0.205, 0.018);
  // Holographic simulated sea-breeze selector terminal beside the bench
  const bzPodBase = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 0.08, 12), kCream);
  bzPodBase.position.set(-0.56, 0.04, 0.02);
  bzPodBase.castShadow = bzPodBase.receiveShadow = true;
  const bzPodStem = new T.Mesh(new T.CylinderGeometry(0.055, 0.07, 0.34, 10), kSlate);
  bzPodStem.position.set(-0.56, 0.24, 0.02);
  const braveHoloMat = new T.MeshBasicMaterial({
    color: 0x7ff2f0,
    transparent: true,
    opacity: 0.52,
    side: T.DoubleSide,
  });
  const bzHoloScreen = new T.Mesh(new T.BoxGeometry(0.32, 0.24, 0.018), braveHoloMat);
  bzHoloScreen.position.set(-0.56, 0.46, 0.02);
  bzHoloScreen.rotation.y = 0.28;
  const bzHoloRim = new T.Mesh(new T.BoxGeometry(0.34, 0.022, 0.03), kTeal);
  bzHoloRim.position.set(-0.56, 0.34, 0.02);
  bzHoloRim.rotation.y = 0.28;
  braveNewZooProp.add(
    bzLegL,
    bzLegR,
    bzSeat,
    bzBack,
    bzHelmetDome,
    bzHelmetBrim,
    bzPodBase,
    bzPodStem,
    bzHoloScreen,
    bzHoloRim,
  );
  activeStage.add(braveNewZooProp);

  // 3D Street Epilogue Prop D: 《玻璃全景监狱》 notice board with peeled flyer, panning sensor mast & deletion ticket dispenser.
  const glassPanopticonProp = new T.Group();
  glassPanopticonProp.name = "PublicNoticeAndQueueDispenser";
  glassPanopticonProp.position.set(-2.92, 0.062, -2.38);
  glassPanopticonProp.visible = false;
  const gpLegL = new T.Mesh(new T.BoxGeometry(0.045, 0.56, 0.045), kSlate);
  gpLegL.position.set(-0.22, 0.28, 0);
  const gpLegR = new T.Mesh(new T.BoxGeometry(0.045, 0.56, 0.045), kSlate);
  gpLegR.position.set(0.22, 0.28, 0);
  const gpBoard = new T.Mesh(new T.BoxGeometry(0.50, 0.34, 0.045), epWood);
  gpBoard.position.set(0, 0.42, 0);
  gpBoard.castShadow = gpBoard.receiveShadow = true;
  const gpTrim = new T.Mesh(new T.BoxGeometry(0.54, 0.05, 0.08), kTeal);
  gpTrim.position.set(0, 0.60, 0);
  const gpFlyerA = new T.Mesh(new T.BoxGeometry(0.11, 0.14, 0.012), epPaper);
  gpFlyerA.position.set(-0.13, 0.44, 0.025);
  const gpFlyerB = new T.Mesh(new T.BoxGeometry(0.10, 0.12, 0.012), epCoral);
  gpFlyerB.position.set(0.14, 0.46, 0.025);
  // Pale rectangle showing where the missing-person notice was peeled off
  const gpPeeled = new T.Mesh(
    new T.BoxGeometry(0.13, 0.15, 0.008),
    new T.MeshStandardMaterial({ color: 0xcab08d, roughness: 0.9 }),
  );
  gpPeeled.position.set(0.0, 0.41, 0.024);
  // Slender camera mast with slow-panning cyan sensor dome
  const gpMast = new T.Mesh(new T.CylinderGeometry(0.026, 0.032, 0.92, 8), kSlate);
  gpMast.position.set(-0.32, 0.46, -0.04);
  gpMast.castShadow = true;
  const panopticonCamPivot = new T.Group();
  panopticonCamPivot.position.set(-0.32, 0.93, -0.04);
  const gpCamArm = new T.Mesh(new T.BoxGeometry(0.14, 0.038, 0.045), kCream);
  gpCamArm.position.set(0.06, 0, 0.04);
  const gpCamLens = new T.Mesh(new T.SphereGeometry(0.034, 8, 6), new T.MeshBasicMaterial({ color: 0x3ec5c0 }));
  gpCamLens.position.set(0.12, -0.01, 0.06);
  panopticonCamPivot.add(gpCamArm, gpCamLens);
  // Coral & cream deletion-request queue ticket dispenser with paper slip
  const gpDispBody = new T.Mesh(new T.BoxGeometry(0.18, 0.34, 0.14), epCoral);
  gpDispBody.position.set(0.36, 0.17, 0.04);
  gpDispBody.castShadow = gpDispBody.receiveShadow = true;
  const gpDispTop = new T.Mesh(new T.BoxGeometry(0.20, 0.045, 0.16), kCream);
  gpDispTop.position.set(0.36, 0.355, 0.04);
  const gpTicket = new T.Mesh(new T.BoxGeometry(0.08, 0.10, 0.01), epPaper);
  gpTicket.position.set(0.36, 0.21, 0.118);
  gpTicket.rotation.x = -0.25;
  glassPanopticonProp.add(
    gpLegL,
    gpLegR,
    gpBoard,
    gpTrim,
    gpFlyerA,
    gpFlyerB,
    gpPeeled,
    gpMast,
    panopticonCamPivot,
    gpDispBody,
    gpDispTop,
    gpTicket,
  );
  activeStage.add(glassPanopticonProp);

  // 3D Street Epilogue Prop E: 《赛博九龙城寨》 blueprint wooden crate & micro-lamp order wall.
  const cyberKowloonProp = new T.Group();
  cyberKowloonProp.name = "BlueprintCrateAndLampWall";
  cyberKowloonProp.position.set(1.52, 0.062, 0.72);
  cyberKowloonProp.visible = false;
  const ckCrate = new T.Mesh(new T.BoxGeometry(0.36, 0.20, 0.26), epWood);
  ckCrate.position.set(-0.14, 0.10, 0.02);
  ckCrate.castShadow = ckCrate.receiveShadow = true;
  const ckCrateRim = new T.Mesh(new T.BoxGeometry(0.40, 0.035, 0.30), kBrass);
  ckCrateRim.position.set(-0.14, 0.205, 0.02);
  const ckScrollMatA = epPaper;
  const ckScrollMatB = new T.MeshStandardMaterial({ color: 0x74ceca, roughness: 0.65 });
  const ckTube1 = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.36, 10), ckScrollMatA);
  ckTube1.position.set(-0.20, 0.28, 0.0);
  ckTube1.rotation.z = 0.28;
  const ckTube2 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.32, 10), ckScrollMatB);
  ckTube2.position.set(-0.08, 0.27, 0.05);
  ckTube2.rotation.z = -0.22;
  const ckTube3 = new T.Mesh(new T.CylinderGeometry(0.030, 0.030, 0.28, 10), ckScrollMatA);
  ckTube3.position.set(-0.14, 0.26, -0.05);
  ckTube3.rotation.x = 0.24;
  // Dark slate terminal rack studded with 3 rows of glowing order-waiting indicator lamps
  const ckRack = new T.Mesh(new T.BoxGeometry(0.38, 0.54, 0.14), epSlate);
  ckRack.position.set(0.24, 0.27, -0.04);
  ckRack.castShadow = ckRack.receiveShadow = true;
  const ckRackCap = new T.Mesh(new T.BoxGeometry(0.42, 0.04, 0.18), kSlate);
  ckRackCap.position.set(0.24, 0.555, -0.04);
  const kowloonAmberMat = new T.MeshBasicMaterial({ color: 0xffc65a });
  const kowloonCyanMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const lamp = new T.Mesh(
        new T.BoxGeometry(0.045, 0.045, 0.02),
        (row + col) % 2 === 0 ? kowloonAmberMat : kowloonCyanMat,
      );
      lamp.position.set(0.11 + col * 0.065, 0.19 + row * 0.125, 0.036);
      cyberKowloonProp.add(lamp);
    }
  }
  cyberKowloonProp.add(ckCrate, ckCrateRim, ckTube1, ckTube2, ckTube3, ckRack, ckRackCap);
  activeStage.add(cyberKowloonProp);

  // 3D Street Epilogue Prop F: 《玻璃棺里的食莲人》 glass waiting booth, rent-receipt fridge & late-ferry episode screen.
  const lotusInGlassProp = new T.Group();
  lotusInGlassProp.name = "LateFerryEpisodeShelter";
  lotusInGlassProp.position.set(-1.75, 0.062, 6.18);
  lotusInGlassProp.visible = false;
  const lgPostL = new T.Mesh(new T.BoxGeometry(0.042, 0.58, 0.042), kTeal);
  lgPostL.position.set(-0.30, 0.29, -0.10);
  const lgPostR = new T.Mesh(new T.BoxGeometry(0.042, 0.58, 0.042), kTeal);
  lgPostR.position.set(0.30, 0.29, -0.10);
  const lgPostFL = new T.Mesh(new T.BoxGeometry(0.038, 0.58, 0.038), kTeal);
  lgPostFL.position.set(-0.30, 0.29, 0.16);
  const lgPostFR = new T.Mesh(new T.BoxGeometry(0.038, 0.58, 0.038), kTeal);
  lgPostFR.position.set(0.30, 0.29, 0.16);
  const lgRoof = new T.Mesh(new T.BoxGeometry(0.68, 0.035, 0.36), kGlass);
  lgRoof.position.set(0, 0.59, 0.03);
  const lgBackWall = new T.Mesh(new T.BoxGeometry(0.60, 0.48, 0.025), kGlass);
  lgBackWall.position.set(0, 0.28, -0.10);
  // Community fridge/locker door with stamped rent receipt magnet note
  const lgFridge = new T.Mesh(
    new T.BoxGeometry(0.22, 0.40, 0.18),
    new T.MeshStandardMaterial({ color: 0xdfeee8, roughness: 0.38, metalness: 0.1 }),
  );
  lgFridge.position.set(-0.14, 0.20, 0.02);
  lgFridge.castShadow = lgFridge.receiveShadow = true;
  const lgFridgeHandle = new T.Mesh(new T.BoxGeometry(0.02, 0.12, 0.02), kBrass);
  lgFridgeHandle.position.set(-0.06, 0.24, 0.118);
  const lgReceipt = new T.Mesh(new T.BoxGeometry(0.085, 0.10, 0.01), epPaper);
  lgReceipt.position.set(-0.15, 0.27, 0.116);
  const lgMagnet = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.012, 10), epCoral);
  lgMagnet.rotation.x = Math.PI / 2;
  lgMagnet.position.set(-0.15, 0.31, 0.122);
  // Warm amber-violet late-ferry drama/timetable display screen
  const lgStand = new T.Mesh(new T.BoxGeometry(0.06, 0.24, 0.06), kSlate);
  lgStand.position.set(0.16, 0.12, 0.03);
  const lotusScreenMat = new T.MeshBasicMaterial({ color: 0xffb36c });
  const lgScreenFrame = new T.Mesh(new T.BoxGeometry(0.28, 0.21, 0.035), kSlate);
  lgScreenFrame.position.set(0.16, 0.30, 0.03);
  lgScreenFrame.castShadow = true;
  const lgScreen = new T.Mesh(new T.BoxGeometry(0.24, 0.165, 0.018), lotusScreenMat);
  lgScreen.position.set(0.16, 0.30, 0.048);
  lotusInGlassProp.add(
    lgPostL,
    lgPostR,
    lgPostFL,
    lgPostFR,
    lgRoof,
    lgBackWall,
    lgFridge,
    lgFridgeHandle,
    lgReceipt,
    lgMagnet,
    lgStand,
    lgScreenFrame,
    lgScreen,
  );
  activeStage.add(lotusInGlassProp);

  // 3D Foundry Prop (远期二 · 谁能开厂): Apprentice slipway cradle on open quay (-0.68, 0.062, 6.18).
  const slipwayCradle = new T.Group();
  slipwayCradle.name = "ApprenticeSlipwayCradle";
  slipwayCradle.position.set(-0.68, 0.062, 6.18);
  slipwayCradle.visible = false;
  const scTimber = new T.MeshStandardMaterial({ color: 0x8d6342, roughness: 0.85, metalness: 0.04 });
  const scHullCream = new T.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.45, metalness: 0.06 });
  const scHullTrim = new T.MeshStandardMaterial({ color: 0x2f6d74, roughness: 0.5, metalness: 0.12 });
  const scTarp = new T.MeshStandardMaterial({ color: 0xc86d51, roughness: 0.88, metalness: 0.0 });
  const cradleBeaconMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  const scBase = new T.Mesh(new T.BoxGeometry(0.92, 0.045, 0.44), kSlate);
  scBase.position.set(0, 0.0225, 0);
  scBase.receiveShadow = true;
  slipwayCradle.add(scBase);
  for (const sx of [-0.30, 0, 0.30]) {
    const sleeper = new T.Mesh(new T.BoxGeometry(0.08, 0.06, 0.38), scTimber);
    sleeper.position.set(sx, 0.07, 0);
    sleeper.castShadow = sleeper.receiveShadow = true;
    slipwayCradle.add(sleeper);
    for (const sz of [-0.15, 0.15]) {
      const chock = new T.Mesh(new T.BoxGeometry(0.06, 0.11, 0.045), scTimber);
      chock.position.set(sx, 0.125, sz);
      chock.castShadow = true;
      slipwayCradle.add(chock);
    }
  }
  const scPost = new T.Mesh(new T.BoxGeometry(0.045, 0.62, 0.045), kTeal);
  scPost.position.set(-0.42, 0.31, -0.17);
  scPost.castShadow = true;
  const scArm = new T.Mesh(new T.BoxGeometry(0.28, 0.035, 0.035), kTeal);
  scArm.position.set(-0.30, 0.60, -0.17);
  const scBeacon = new T.Mesh(new T.SphereGeometry(0.048, 12, 10), cradleBeaconMat);
  scBeacon.position.set(-0.18, 0.56, -0.17);
  slipwayCradle.add(scPost, scArm, scBeacon);

  const trialWorkRig = new T.Group();
  for (const rx of [-0.22, 0, 0.22]) {
    const rib = new T.Mesh(new T.BoxGeometry(0.035, 0.22, 0.26), scTimber);
    rib.position.set(rx, 0.18, 0);
    rib.castShadow = true;
    trialWorkRig.add(rib);
  }
  const keelBeam = new T.Mesh(new T.BoxGeometry(0.68, 0.045, 0.06), scTimber);
  keelBeam.position.set(0, 0.11, 0);
  const trialLampMat = new T.MeshBasicMaterial({ color: 0xffc65a });
  const trialLamp = new T.Mesh(new T.BoxGeometry(0.09, 0.06, 0.06), trialLampMat);
  trialLamp.position.set(0.32, 0.31, 0.16);
  trialWorkRig.add(keelBeam, trialLamp);
  trialWorkRig.visible = false;
  slipwayCradle.add(trialWorkRig);

  const finishedPrototypeHull = new T.Group();
  const hullBody = new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.24), scHullCream);
  hullBody.position.set(0, 0.18, 0);
  hullBody.castShadow = hullBody.receiveShadow = true;
  const hullBow = new T.Mesh(new T.ConeGeometry(0.12, 0.22, 4), scHullCream);
  hullBow.rotation.z = -Math.PI / 2;
  hullBow.rotation.x = Math.PI / 4;
  hullBow.position.set(0.45, 0.18, 0);
  hullBow.castShadow = true;
  const hullStripe = new T.Mesh(new T.BoxGeometry(0.70, 0.045, 0.252), scHullTrim);
  hullStripe.position.set(0, 0.22, 0);
  const cabin = new T.Mesh(new T.BoxGeometry(0.22, 0.13, 0.16), scHullCream);
  cabin.position.set(-0.08, 0.31, 0);
  cabin.castShadow = true;
  const hullFlagPole = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.26, 8), kBrass);
  hullFlagPole.position.set(-0.08, 0.48, 0);
  const hullFlag = new T.Mesh(new T.BoxGeometry(0.14, 0.085, 0.015), new T.MeshBasicMaterial({ color: 0x45e6df }));
  hullFlag.position.set(-0.01, 0.56, 0);
  finishedPrototypeHull.add(hullBody, hullBow, hullStripe, cabin, hullFlagPole, hullFlag);
  finishedPrototypeHull.visible = false;
  slipwayCradle.add(finishedPrototypeHull);

  const emptyCradleTarp = new T.Group();
  const tarpRoll = new T.Mesh(new T.BoxGeometry(0.54, 0.085, 0.24), scTarp);
  tarpRoll.position.set(0, 0.12, 0);
  tarpRoll.rotation.y = 0.08;
  tarpRoll.castShadow = tarpRoll.receiveShadow = true;
  const tarpTag = new T.Mesh(new T.BoxGeometry(0.11, 0.14, 0.018), epPaper);
  tarpTag.position.set(-0.36, 0.26, -0.13);
  emptyCradleTarp.add(tarpRoll, tarpTag);
  emptyCradleTarp.visible = false;
  slipwayCradle.add(emptyCradleTarp);
  activeStage.add(slipwayCradle);

  // 3D Treaty Prop (远期三 · 谁能退出): Three-city sea-cable relay post at Lot 3 SE corner (7.38, 0.062, -2.38).
  const treatyRelayPost = new T.Group();
  treatyRelayPost.name = "BayTreatyRelayPost";
  treatyRelayPost.position.set(7.38, 0.062, -2.38);
  treatyRelayPost.visible = false;
  const trPlinth = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.11, 8), kSlate);
  trPlinth.position.set(0, 0.055, 0);
  trPlinth.castShadow = trPlinth.receiveShadow = true;
  const trPylon = new T.Mesh(new T.CylinderGeometry(0.065, 0.09, 0.72, 10), kTeal);
  trPylon.position.set(0, 0.44, 0);
  trPylon.castShadow = true;
  const trCap = new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 0.07, 8), kBrass);
  trCap.position.set(0, 0.81, 0);
  const trBeaconMats = [
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
  ];
  // 3 directional beacon arms pointing NW (北辰), NE (星河), E (晴沙)
  const armAngles = [Math.PI * 1.25, Math.PI * 1.75, 0];
  armAngles.forEach((ang, idx) => {
    const armGrp = new T.Group();
    armGrp.position.set(0, 0.62 - idx * 0.11, 0);
    armGrp.rotation.y = ang;
    const boom = new T.Mesh(new T.BoxGeometry(0.26, 0.036, 0.036), kSlate);
    boom.position.set(0.14, 0, 0);
    const bulb = new T.Mesh(new T.SphereGeometry(0.056, 12, 10), trBeaconMats[idx]);
    bulb.position.set(0.27, 0.015, 0);
    armGrp.add(boom, bulb);
    treatyRelayPost.add(armGrp);
  });
  treatyRelayPost.add(trPlinth, trPylon, trCap);
  activeStage.add(treatyRelayPost);
  const parent = canvas.parentElement!;
  const stageRig = createHarborStageRig(parent, activeStage, cityStage, ink, cream, amber);
  const lots = Array.from({ length: 12 }, (_, i) => {
    const btn = document.createElement("button");
    btn.dataset.tile = String(i);
    btn.className = "pin";
    parent.insertBefore(btn, document.querySelector("#goal"));
    const x = 4 * ((i % 4) - 1.5),
      z = 4 * (Math.floor(i / 4) - 1);
    const root = new T.Group();
    root.position.set(x, 0, z);
    scene.add(root);
    return {
      btn,
      root,
      key: "",
      localPoint: new T.Vector3(x, 0, z),
      point: new T.Vector3(x, 0, z),
    };
  });
  // Unified 4-ward scene graph (active only when !!s.city; area === -1 keeps original scene untouched).
  const wardPose = (w = skylineArea) => (w >= 0 ? WARD_POSES[w] : { x: 0, z: 0, yaw: 0 });
  const wardDefaultYaw = (w = skylineArea) =>
    Math.PI / 4 + (w >= 0 ? WARD_POSES[w].yaw : 0);
  const cityRailCurve = new T.CatmullRomCurve3(
    CITY_RAIL_POINTS.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  // 1.8.0-x1.46: Cross-bay energy/traffic arteries & claimed spatial combo beacon rings (cityStage only).
  const arteryGroup = new T.Group();
  const bridgeCurve = new T.CatmullRomCurve3([
    new T.Vector3(BAY_CAPE[0], 1.35, BAY_CAPE[1]),
    new T.Vector3((BAY_CAPE[0] + WARD_POSES[3].x) * 0.5, 2.35, (BAY_CAPE[1] + WARD_POSES[3].z) * 0.5),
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
  type CityCell = { root: T.Group; key: string };
  type NeighborDockRig = {
    ship: T.Group;
    hoist: T.Mesh;
    steamMat: T.ShaderMaterial;
    steamMesh: T.InstancedMesh;
    phaseOffset: number;
  };
  type CityWard = {
    area: number;
    group: T.Group;
    skyline: T.Group;
    cells: CityCell[];
    dockRig: NeighborDockRig;
  };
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
  // G2: Tier-2 Retrofit 3D rooftop accent module (zero extra textures).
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
  // G3: Proactive Cradle AI pale-cyan inspection drones (strictly activeStage / city mode only).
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
  const wardPillLayer = document.createElement("div");
  wardPillLayer.className = "ward-pill-layer";
  wardPillLayer.hidden = true;
  const wardPills = areas.map((nm, w) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ward-pill";
    b.dataset.wardPill = String(w);
    b.textContent = nm;
    b.hidden = true;
    wardPillLayer.append(b);
    return b;
  });
  parent.insertBefore(wardPillLayer, document.querySelector("#goal"));
  // Glowing 3D arcs showing adjacency bonuses when previewing a buildable lot.
  const linkGroup = new T.Group();
  activeStage.add(linkGroup);
  const linkItems: {
    curve: T.QuadraticBezierCurve3;
    dot: T.Mesh;
    phase: number;
  }[] = [];
  const pulseGeo = new T.SphereGeometry(0.11, 10, 8);
  function rebuildLinks(sel: number, kind: number, s: State) {
    linkGroup.traverse((o) => {
      if (o instanceof T.Mesh) {
        if (o.geometry !== pulseGeo) o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    linkGroup.clear();
    linkItems.length = 0;
    const city = s.city;
    const rawTargets: [number, number, number][] = city ? [...city.links] : [];
    if (s.hintLinks?.length) rawTargets.push(...s.hintLinks);
    const focusTile = hoverTile >= 0 ? hoverTile : sel;
    if (focusTile >= 0 && s.hoverLinks?.[focusTile]?.length) {
      rawTargets.push(...s.hoverLinks[focusTile]);
    } else if (!city && sel >= 0 && !labels[sel] && kind <= 1) {
      if (near(sel, home)) rawTargets.push([sel, home, 0xffb347]);
      if (kind === 0 && near(sel, port)) rawTargets.push([sel, port, 0x45e0d4]);
    }
    if (hoverBubbleIdx >= 0) {
      const hb = currentBubbles[hoverBubbleIdx];
      if (hb && city && hb.area === city.area && hb.hoverLinks?.length) {
        rawTargets.push(...hb.hoverLinks);
      }
    }
    const seen = new Set<string>();
    const targets = rawTargets.filter(([source, tIdx]) => {
      const k = `${source}-${tIdx}`;
      if (seen.has(k) || !lots[source] || !lots[tIdx]) return false;
      seen.add(k);
      return true;
    });
    targets.forEach(([source, tIdx, hex], idx) => {
      const from = lots[source].localPoint;
      const to = lots[tIdx].localPoint;
      const mid = from
        .clone()
        .lerp(to, 0.5)
        .add(new T.Vector3(0, 3.25, 0));
      const curve = new T.QuadraticBezierCurve3(
        from.clone().add(new T.Vector3(0, 1.35, 0)),
        mid,
        to.clone().add(new T.Vector3(0, 1.55, 0)),
      );
      const tube = new T.Mesh(
        new T.TubeGeometry(curve, 28, 0.075, 8, false),
        new T.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          depthTest: false,
        }),
      );
      tube.renderOrder = 10;
      const dot = new T.Mesh(
        pulseGeo,
        new T.MeshBasicMaterial({ color: 0xfff8de, depthTest: false }),
      );
      dot.renderOrder = 11;
      linkGroup.add(tube, dot);
      linkItems.push({ curve, dot, phase: idx * 0.4 });
    });
  }
  let hoverTile = -1,
    hoverBubbleIdx = -1,
    lastSel = -1,
    lastKind = 0,
    currentBubbles: HarborBubble[] = [],
    currentBubbleTier = "";
  const bubbleLayer = document.createElement("div");
  bubbleLayer.className = "bubble-layer";
  bubbleLayer.hidden = true;
  const svgNs = "http://www.w3.org/2000/svg";
  const bubbleSvg = document.createElementNS(svgNs, "svg");
  bubbleSvg.setAttribute("class", "bubble-tethers");
  bubbleSvg.setAttribute("aria-hidden", "true");
  const bubbleLines = [0, 1].map(() => {
    const lineEl = document.createElementNS(svgNs, "path");
    lineEl.setAttribute("class", "bubble-line");
    lineEl.setAttribute("fill", "none");
    bubbleSvg.append(lineEl);
    return lineEl;
  });
  const bubbleDots = [0, 1].map(() => {
    const dotEl = document.createElementNS(svgNs, "circle");
    dotEl.setAttribute("class", "bubble-dot");
    dotEl.setAttribute("r", "3.2");
    bubbleSvg.append(dotEl);
    return dotEl;
  });
  bubbleLayer.append(bubbleSvg);
  const bubbleBtns = [0, 1].map((idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-bubble";
    b.dataset.cmd = "bubble" + idx;
    b.hidden = true;
    bubbleLayer.append(b);
    return b;
  });
  parent.insertBefore(bubbleLayer, document.querySelector("#goal"));
  const getBubbleTier = () =>
    width <= 360 || height <= 250
      ? "tiny"
      : width <= 520 || height <= 440
        ? "mid"
        : "wide";
  function clearBubbleTargetRings() {
    for (const lot of lots) lot.btn.classList.remove("bubble-target");
  }
  function syncBubbleDom() {
    const tier = getBubbleTier();
    currentBubbleTier = tier;
    bubbleLayer.className = `bubble-layer bubble-tier-${tier}`;
    const cityArea = lastState?.city?.area ?? -1;
    const show =
      currentBubbles.length > 0 &&
      !!lastState?.city &&
      lastState.city.layer === 0 &&
      !lastState.city.follow;
    bubbleLayer.hidden = !show;
    bubbleBtns.forEach((btn, idx) => {
      const b = show ? currentBubbles[idx] : undefined;
      if (!b) {
        btn.hidden = true;
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
        return;
      }
      const cross = b.area !== cityArea;
      const areaTag = cross ? `↗${areas[b.area]}` : "";
      btn.hidden = false;
      btn.className = `map-bubble bubble-${b.kind} tone-${b.tone}${cross ? " cross-area" : ""}`;
      btn.dataset.bubbleKind = b.kind;
      btn.dataset.bubbleId = b.id;
      btn.setAttribute(
        "aria-label",
        `${b.speaker}：${b.body}${cross ? `（${areas[b.area]}）` : ""}`,
      );
      if (tier === "tiny") {
        btn.innerHTML = `<span class="bb-pill">${cross ? `${areaTag}·` : ""}${b.badge}</span>`;
      } else if (tier === "mid") {
        btn.innerHTML = `<span class="bb-pill">${cross ? `${areaTag} · ` : ""}${b.text}</span>`;
      } else {
        btn.innerHTML =
          `<div class="bb-head"><strong>${b.speaker}</strong>` +
          (cross ? `<span class="bb-area">${areaTag}</span>` : "") +
          `</div><div class="bb-body">${b.body}</div>` +
          (b.sub ? `<div class="bb-sub">${b.sub}</div>` : "");
      }
    });
  }
  function layoutBubbles() {
    if (bubbleLayer.hidden || !width || !height || !lastState?.city) return;
    if (getBubbleTier() !== currentBubbleTier) syncBubbleDom();
    const tier = currentBubbleTier;
    const pRect = parent.getBoundingClientRect();
    if (!pRect.width || !pRect.height) return;
    bubbleSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    type Box = { l: number; t: number; r: number; b: number };
    const toBox = (el: Element | null, pad = 3): Box | null => {
      if (!el) return null;
      if ((el as HTMLElement).hidden) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return null;
      const rc = el.getBoundingClientRect();
      if (rc.width < 1 || rc.height < 1) return null;
      return {
        l: rc.left - pRect.left - pad,
        t: rc.top - pRect.top - pad,
        r: rc.right - pRect.left + pad,
        b: rc.bottom - pRect.top + pad,
      };
    };
    const overlapArea = (a: Box, b: Box) => {
      const ox = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l));
      const oy = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      return ox * oy;
    };
    const hardObstacles: Box[] = [];
    const pinObstacles: Box[] = [];
    const gBox = toBox(document.querySelector("#goal"), 4);
    const hBox = toBox(document.querySelector("#hint"), 4);
    const aBox = toBox(toolbar, 4);
    if (gBox) hardObstacles.push(gBox);
    if (hBox) hardObstacles.push(hBox);
    if (aBox) hardObstacles.push(aBox);
    for (const lot of lots) {
      const lb = toBox(lot.btn, 3);
      if (lb) pinObstacles.push(lb);
    }
    const placed: Box[] = [];
    const cityArea = lastState.city.area;
    const margin = tier === "tiny" ? 5 : 8;
    const goalBottom = gBox ? gBox.b + 4 : margin + 28;
    const hintTop = hBox ? hBox.t - 4 : height - margin - 24;
    const lineCols: Record<string, string> = {
      ai: "#1e8e94",
      auto: "#166f7d",
      warn: "#d4791b",
      street: "#8f6c47",
      urgent: "#c0392b",
    };
    bubbleBtns.forEach((btn, idx) => {
      const b = currentBubbles[idx];
      if (!b || btn.hidden) {
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
        return;
      }
      const bWidth = btn.offsetWidth || (tier === "tiny" ? 96 : tier === "mid" ? 132 : 196);
      const bHeight = btn.offsetHeight || (tier === "tiny" ? 22 : tier === "mid" ? 26 : 62);
      const sameArea = b.area === cityArea && !!lots[b.tile];
      const anchorPt = sameArea
        ? lots[b.tile].point.clone().project(camera)
        : null;
      const ax = anchorPt ? ((anchorPt.x + 1) * width) / 2 : width / 2;
      const ay = anchorPt ? ((1 - anchorPt.y) * height) / 2 - (tier === "wide" ? 22 : 12) : height / 2;
      const clampX = (x: number) =>
        Math.max(margin, Math.min(width - margin - bWidth, x));
      const clampY = (y: number) =>
        Math.max(margin, Math.min(height - margin - bHeight, y));
      const candidates: [number, number][] = [];
      if (tier === "wide") {
        if (sameArea) {
          candidates.push(
            [ax + 34, ay - bHeight - 28],
            [ax - bWidth - 34, ay - bHeight - 28],
            [ax - bWidth / 2, ay - bHeight - 48],
            [ax + 44, ay + 14],
            [ax - bWidth - 44, ay + 14],
          );
        }
        candidates.push(
          [margin + 4, goalBottom + 6],
          [width - margin - bWidth - 4, goalBottom + 6],
          [margin + 4, height * 0.22],
          [width - margin - bWidth - 4, height * 0.22],
          [margin + 4, hintTop - bHeight - 8],
          [width - margin - bWidth - 4, hintTop - bHeight - 8],
          [margin + 4, goalBottom + 6 + bHeight + 10],
          [width - margin - bWidth - 4, goalBottom + 6 + bHeight + 10],
          [margin + 4, height * 0.44],
          [width - margin - bWidth - 4, height * 0.44],
        );
      } else if (tier === "mid") {
        const isFirst = idx === 0;
        if (isFirst) {
          candidates.push(
            [margin, goalBottom + 4],
            [width - margin - bWidth, goalBottom + 4],
            [margin, hintTop - bHeight - 6],
            [width - margin - bWidth, hintTop - bHeight - 6],
          );
        } else {
          candidates.push(
            [width - margin - bWidth, goalBottom + 4],
            [margin, hintTop - bHeight - 6],
            [margin, goalBottom + 4],
            [width - margin - bWidth, hintTop - bHeight - 6],
          );
        }
        candidates.push(
          [margin, goalBottom + bHeight + 10],
          [width - margin - bWidth, goalBottom + bHeight + 10],
        );
      } else {
        // tiny (320x214): left/right upper sky pockets first, then mid-left/mid-right
        if (idx === 0) {
          candidates.push(
            [margin, goalBottom + 2],
            [width - margin - bWidth, goalBottom + 2],
            [margin, height - bHeight - 30],
            [width - margin - bWidth, height - bHeight - 30],
          );
        } else {
          candidates.push(
            [width - margin - bWidth, goalBottom + 2],
            [margin, height - bHeight - 30],
            [margin, goalBottom + 2],
            [width - margin - bWidth, height - bHeight - 30],
          );
        }
        candidates.push(
          [margin, Math.max(goalBottom + 2, height * 0.48 - bHeight / 2)],
          [width - margin - bWidth, Math.max(goalBottom + 2, height * 0.48 - bHeight / 2)],
        );
      }
      let bestX = clampX(candidates[0][0]);
      let bestY = clampY(candidates[0][1]);
      let bestScore = Infinity;
      const targetPinBox = sameArea ? toBox(lots[b.tile].btn, 3) : null;
      for (const [cx, cy] of candidates) {
        const x = clampX(cx);
        const y = clampY(cy);
        const cand: Box = { l: x, t: y, r: x + bWidth, b: y + bHeight };
        let hardPen = 0;
        for (const ob of hardObstacles) hardPen += overlapArea(cand, ob) * 100;
        for (const ob of placed) hardPen += overlapArea(cand, ob) * 100;
        if (targetPinBox) hardPen += overlapArea(cand, targetPinBox) * 50;
        let pinPen = 0;
        for (const ob of pinObstacles) pinPen += overlapArea(cand, ob) * 8;
        const distPen = sameArea ? Math.hypot(x + bWidth / 2 - ax, y + bHeight / 2 - ay) * 0.02 : 0;
        const score = hardPen + pinPen + distPen;
        if (score < bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
        if (hardPen === 0 && pinPen === 0) {
          bestX = x;
          bestY = y;
          break;
        }
      }
      btn.style.left = Math.round(bestX) + "px";
      btn.style.top = Math.round(bestY) + "px";
      placed.push({
        l: bestX - 4,
        t: bestY - 4,
        r: bestX + bWidth + 4,
        b: bestY + bHeight + 4,
      });
      if (sameArea && tier === "wide") {
        const sx = bestX + bWidth / 2 < ax ? bestX + bWidth : bestX;
        const sy = bestY + bHeight * 0.55;
        const mx = (sx + ax) / 2;
        const my = Math.min(sy, ay) - 18;
        bubbleLines[idx].setAttribute(
          "d",
          `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}`,
        );
        bubbleLines[idx].setAttribute("stroke", lineCols[b.tone] ?? "#1e8e94");
        bubbleLines[idx].style.opacity = "0.78";
        bubbleDots[idx].setAttribute("cx", ax.toFixed(1));
        bubbleDots[idx].setAttribute("cy", ay.toFixed(1));
        bubbleDots[idx].setAttribute("fill", lineCols[b.tone] ?? "#1e8e94");
        bubbleDots[idx].style.opacity = "0.92";
      } else {
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
      }
    });
  }
  bubbleLayer.addEventListener("pointerover", (e) => {
    const bb = (e.target as HTMLElement).closest<HTMLButtonElement>(".map-bubble");
    if (!bb || !lastState) return;
    const idx = Number((bb.dataset.cmd ?? "").replace("bubble", ""));
    if (Number.isNaN(idx) || idx === hoverBubbleIdx) return;
    hoverBubbleIdx = idx;
    clearBubbleTargetRings();
    const hb = currentBubbles[idx];
    if (hb && lastState.city && hb.area === lastState.city.area && lots[hb.tile]) {
      lots[hb.tile].btn.classList.add("bubble-target");
    }
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  bubbleLayer.addEventListener("pointerout", (e) => {
    if (!lastState || hoverBubbleIdx < 0) return;
    const fromBb = (e.target as HTMLElement).closest?.(".map-bubble");
    if (!fromBb) return;
    const nextBb = (e.relatedTarget as HTMLElement | null)?.closest?.(".map-bubble");
    if (nextBb === fromBb) return;
    hoverBubbleIdx = -1;
    clearBubbleTargetRings();
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  parent.addEventListener("pointerover", (e) => {
    const pin = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-tile]");
    if (!pin || !lastState) return;
    const idx = Number(pin.dataset.tile);
    if (idx === hoverTile) return;
    hoverTile = idx;
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  parent.addEventListener("pointerout", (e) => {
    if (!lastState || hoverTile < 0) return;
    const fromPin = (e.target as HTMLElement).closest?.("[data-tile]");
    if (!fromPin) return;
    const nextPin = (e.relatedTarget as HTMLElement | null)?.closest?.("[data-tile]");
    if (nextPin === fromPin) return;
    if (nextPin) return;
    hoverTile = -1;
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  let zoom = 1,
    yaw = Math.PI / 4,
    focus = new T.Vector3(0, 0.48, 0),
    width = 0,
    height = 0,
    lastTime = -1,
    level = -1,
    elapsed = 0;
  let rainMix = 0,
    heatMix = 0;
  let lastState:State|undefined
  let contextLost = false;
  let disposed = false;
  const webglGuard = {
    contextLost: false,
    lossCount: 0,
    restoreCount: 0,
    fallback2d: false,
  };
  (
    window as Window & { __PORTSIM_WEBGL_GUARD__?: typeof webglGuard }
  ).__PORTSIM_WEBGL_GUARD__ = webglGuard;
  const guardBanner = document.createElement("div");
  guardBanner.className = "webgl-guard-banner";
  guardBanner.hidden = true;
  guardBanner.setAttribute("role", "status");
  guardBanner.innerHTML =
    '<span>三维画面正在恢复…</span><button type="button" data-webgl-fallback="2d">切换二维简图</button>';
  guardBanner.querySelector("button")!.onclick = () => {
    webglGuard.fallback2d = true;
    onFallback2D?.();
  };
  parent.append(guardBanner);
  const portraitLight=new T.PointLight(0xffdeb0,1.2,2.3,2)
  let walkPhase:number|undefined
  let restoreWalk:{hour:number;speed:number;zoom:number;yaw:number;focus:T.Vector3}|undefined
  const track=followControls(
    parent,
    ()=>{if(!disposed&&!contextLost&&lastState?.city?.follow)paint(lastState,-1,4,lastTime,1)},
    (walk,ph)=>{if(walk.isXiaoManReturn)window.dispatchEvent(new CustomEvent("portsim:xiaoman-phase",{detail:ph}))},
  )
  function updateLife(s:State,t:number){
    const life=streetLife(s,panel.state.hour)
    harborLife(t,s,life.steam)
    traffic(t,illumination.value,weather.rain.value,life,s.city?.walkers,panel.state.hour,walkPhase)
    syncCharacters(activeStage,t,life,s.city?.walkers,panel.state.hour,walkPhase)
  }
  const panel = lightingPanel(parent, () => {
    if (disposed) return;
    rainMix = panel.state.rain || lastState?.city?.rain ? 1 : 0;
    weather.rain.value = rainMix;
    resize();
    light();
    // Reduced motion has no continuous frame loop. Refresh the street on manual time changes too.
    if(lastState)updateLife(lastState,lastTime)
    if (!contextLost) film.draw(true);
  });
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    webglGuard.contextLost = true;
    webglGuard.lossCount++;
    panel.stop();
    guardBanner.hidden = false;
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    webglGuard.contextLost = false;
    webglGuard.restoreCount++;
    guardBanner.hidden = true;
    setSky.rebuild();
    film.invalidate();
    stateKey = "";
    skylineArea = -2;
    citySkyDirty = true;
    lots.forEach((l) => (l.key = ""));
    cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    light();
    project();
    if (lastState) {
      paint(lastState, lastSel, lastKind, lastTime < 0 ? 4 : lastTime, 1);
    } else {
      film.draw(true);
    }
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  panel.guardStats.maxSamples = film.maxSafeSamples;
  panel.guardStats.compressedTrimFormat = film.trimFormat;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const forceSlowGuard = new URLSearchParams(location.search).get("autoguard") === "slow";
  if (
    !panel.state.locked &&
    !reducedMotion.matches &&
    /SwiftShader|llvmpipe|Software/i.test(unmaskedRenderer)
  ) {
    panel.autoDowngrade("software-webgl", 0);
  }
  let lastWallMs = 0;
  let slowFrames = 0;
  let slowSumMs = 0;
  let guardCooldownUntil = 0;
  onAhTangShopReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    citySkyDirty = true;
    lots.forEach((l) => (l.key = ""));
    cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onCharactersReady(() => {
    if (disposed) return;
    stateKey = "";
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onLandmarksReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    citySkyDirty = true;
    lots.forEach((l) => (l.key = ""));
    cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onCraftReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    citySkyDirty = true;
    lots.forEach((l) => (l.key = ""));
    cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  const path = new T.CatmullRomCurve3(
    [
      new T.Vector3(0, 0.48, 0),
      new T.Vector3(-2.5, 0.72, -2.65),
      new T.Vector3(-3.4, 0.65, 0.2),
      new T.Vector3(-5.27, 1.08, 3.56),
      new T.Vector3(-1, 0.74, 5.9),
      new T.Vector3(1.82, 1, 5.87),
      new T.Vector3(2.1, 0.78, 6.62),
      new T.Vector3(4.3, 0.85, 1.84),
      new T.Vector3(2, 0.76, -1.72),
    ],
    true,
  );
  const startPose = new T.Vector3();
  let startZoom = 1,
    startYaw = 0;
  function travel(dt: number) {
    if (!panel.state.playing) {
      elapsed = 0;
      return;
    }
    if (elapsed === 0) {
      startPose.copy(focus);
      startZoom = zoom;
      startYaw = yaw;
    }
    elapsed += dt;
    const blend = T.MathUtils.smoothstep(elapsed, 0, 4.5);
    const phase = (elapsed / 72) % 1;
    const theta = phase * Math.PI * 2;
    const target = path.getPoint(phase);
    const wp = wardPose();
    const [tx, tz] = skylineArea >= 0 ? wardToWorld(skylineArea, target.x, target.z) : [target.x, target.z];
    target.set(tx, target.y, tz);
    const cinemaZoom =
      1.02 +
      1.32 * Math.sin(Math.PI * phase) ** 2 +
      0.71 * Math.sin(theta) ** 2;
    focus.lerpVectors(startPose, target, blend);
    zoom = T.MathUtils.lerp(startZoom, cinemaZoom, blend);
    yaw =
      startYaw +
      blend *
        (Math.atan2(Math.sin(0.74 + wp.yaw - startYaw), Math.cos(0.74 + wp.yaw - startYaw)) +
          0.48 * Math.sin(theta - 0.6));
    project();
  }
  function resize() {
    if (
      width === canvas.clientWidth &&
      height === canvas.clientHeight &&
      level === panel.state.level
    )
      return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    level = panel.state.level;
    const q = quality[level];
    renderer.setPixelRatio(
      Math.min(
        q.ratio,
        Math.max(level >= 3 ? 2.35 : level >= 2 ? 2 : 1.5, devicePixelRatio),
        Math.sqrt(q.pixels / (width * height)),
      ),
    );
    renderer.setSize(width, height, false);
    film.detail.value = level;
    const shadowSize = Math.min(q.shadow, renderer.capabilities.maxTextureSize);
    if (sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(shadowSize, shadowSize);
    }
    project();
  }
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function world(x: number, y: number) {
    ray.setFromCamera(
      new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
      camera,
    );
    return ray.ray.intersectPlane(ground, new T.Vector3())!;
  }
  let laneView=0;
  let birdseyeBtn: HTMLButtonElement | null = null;
  let tacticalBtn: HTMLButtonElement | null = null;
  const minZoom = () => (skylineArea >= 0 ? 0.22 : 1);
  let flyState: {
    active: boolean;
    t: number;
    dur: number;
    fromFocus: T.Vector3;
    toFocus: T.Vector3;
    fromZoom: number;
    toZoom: number;
    fromYaw: number;
    toYaw: number;
  } | null = null;
  function flyTo(
    tx: number,
    ty: number,
    tz: number,
    tzoom: number,
    tyaw: number,
    dur = 0.26,
  ) {
    if (reducedMotion.matches || dur <= 0) {
      flyState = null;
      focus.set(tx, ty, tz);
      zoom = T.MathUtils.clamp(tzoom, minZoom(), 4.8);
      yaw = tyaw;
      light();
      project();
      return;
    }
    flyState = {
      active: true,
      t: 0,
      dur,
      fromFocus: focus.clone(),
      toFocus: new T.Vector3(tx, ty, tz),
      fromZoom: zoom,
      toZoom: T.MathUtils.clamp(tzoom, minZoom(), 4.8),
      fromYaw: yaw,
      toYaw: yaw + Math.atan2(Math.sin(tyaw - yaw), Math.cos(tyaw - yaw)),
    };
  }
  function syncWardPills() {
    const cityState = lastState?.city;
    const isUnified = skylineArea >= 0 && !!cityState;
    const isBirdseye = isUnified && zoom < 0.62;
    if (birdseyeBtn) {
      birdseyeBtn.hidden = !isUnified;
      birdseyeBtn.classList.toggle("active", isBirdseye);
    }
    if (tacticalBtn) {
      tacticalBtn.hidden = !isUnified;
      tacticalBtn.classList.toggle("active", parent.closest("main")?.dataset.deckOpen === "1");
      tacticalBtn.classList.toggle("has-cue", Boolean(cityState?.apexCue));
    }
    for (const lot of lots) lot.btn.classList.toggle("birdseye-hide", isBirdseye);
    bubbleLayer.classList.toggle("birdseye-hide", isBirdseye);
    const activeSpotId = parent.closest("main")?.dataset.fieldSpot ?? "";
    const showFieldSpots =
      isUnified &&
      !isBirdseye &&
      activeLookCity < 0 &&
      !cityState.follow &&
      !parent.closest(".photo") &&
      parent.closest("main")?.dataset.deckOpen !== "1";
    stageRig.syncFieldSpots(cityState?.fieldSpots, activeSpotId, showFieldSpots);
    const showLayer =
      isUnified &&
      activeLookCity < 0 &&
      !cityState.follow &&
      !parent.closest(".photo");
    wardPillLayer.hidden = !showLayer;
    if (!showLayer || !width || !height) {
      wardPills.forEach((b) => (b.hidden = true));
      return;
    }
    const fg = cityState.fullGrid;
    wardPills.forEach((b, w) => {
      if (!isBirdseye && w === skylineArea) {
        b.hidden = true;
        return;
      }
      const wp = WARD_POSES[w];
      const pt = new T.Vector3(wp.x, 3.2, wp.z).project(camera);
      const sx = ((pt.x + 1) * width) / 2;
      const sy = ((1 - pt.y) * height) / 2;
      if (
        !isBirdseye &&
        (sx < 44 || sx > width - 44 || sy < 48 || sy > height - 48)
      ) {
        b.hidden = true;
        return;
      }
      const count = fg
        ? fg.slice(w * 12, w * 12 + 12).filter((k) => k >= 0).length
        : 0;
      b.classList.toggle("is-active", w === skylineArea);
      if (isBirdseye) {
        b.innerHTML =
          areas[w] + (count > 0 ? `<small>${count}座</small>` : "");
      } else {
        b.textContent = sx < width / 2 ? `‹ ${areas[w]}` : `${areas[w]} ›`;
      }
      b.style.left = `${Math.max(40, Math.min(width - 40, sx))}px`;
      b.style.top = `${Math.max(36, Math.min(height - 36, sy))}px`;
      b.hidden = false;
    });
  }
  function project() {
    const span = Math.max(21.6, (16.8 * width) / height) / zoom;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = (span * height) / width / 2;
    camera.bottom = -camera.top;
    const isUnified = skylineArea >= 0;
    camera.far = isUnified ? 240 : 140;
    const camBack = isUnified && zoom < 1 ? (1 / zoom - 1) * 18 : 0;
    const camScale = 1 + camBack / 50.6;
    camera.position
      .set(Math.sin(yaw) * 40 * camScale, (31 + laneView * 17) * camScale, Math.cos(yaw) * 40 * camScale)
      .add(focus);
    camera.lookAt(focus);
    film.focusDepth.value = camera.position.distanceTo(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const lotScreenPts: { x: number; y: number }[] = [];
    for (const lot of lots) {
      if (skylineArea >= 0) {
        const [wx, wz] = wardToWorld(skylineArea, lot.localPoint.x, lot.localPoint.z);
        lot.point.set(wx, lot.localPoint.y, wz);
      } else {
        lot.point.copy(lot.localPoint);
      }
      const v = lot.point.clone().project(camera);
      const sx = ((v.x + 1) * width) / 2;
      const sy = ((1 - v.y) * height) / 2;
      lot.btn.style.left = sx + "px";
      lot.btn.style.top = sy + "px";
      lotScreenPts.push({ x: sx, y: sy });
    }
    syncWardPills();
    stageRig.projectFieldSpots(
      (lx, ly, lz) => {
        const [wx, wz] =
          skylineArea >= 0 ? wardToWorld(skylineArea, lx, lz) : [lx, lz];
        const pt = new T.Vector3(wx, ly, wz).project(camera);
        return {
          x: ((pt.x + 1) * width) / 2,
          y: ((1 - pt.y) * height) / 2,
          visible: pt.z >= -1 && pt.z <= 1,
        };
      },
      width,
      height,
      lotScreenPts,
    );
    syncAhTangShop(
      panel.state.hour,
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    syncLandmarks(
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    syncCraft(
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    layoutBubbles();
    (
      window as Window & {
        __PORTSIM_CAMERA__?: {
          zoom: number;
          yaw: number;
          focus: [number, number, number];
        };
        __PORTSIM_BIGMAP__?: {
          unified: boolean;
          activeArea: number;
          wardX: number[];
          birdseye: boolean;
        };
      }
    ).__PORTSIM_CAMERA__ = {
      zoom,
      yaw,
      focus: [focus.x, focus.y, focus.z],
    };
    (
      window as Window & {
        __PORTSIM_BIGMAP__?: {
          unified: boolean;
          activeArea: number;
          wardX: number[];
          wardPoses: { x: number; z: number; yaw: number }[];
          birdseye: boolean;
        };
      }
    ).__PORTSIM_BIGMAP__ = {
      unified: skylineArea >= 0,
      activeArea: skylineArea,
      wardX: [...WARD_X],
      wardPoses: WARD_POSES.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw })),
      birdseye: skylineArea >= 0 && zoom < 0.62,
    };
  }
  function pick(x: number, y: number) {
    const p = world(x, y);
    if (skylineArea >= 0) {
      if (zoom >= 0.62) {
        const [lx, lz] = worldToWard(skylineArea, p.x, p.z);
        const a = Math.floor((lx + 8) / 4),
          b = Math.floor((lz + 6) / 4);
        if (a >= 0 && a < 4 && b >= 0 && b < 3) return a + b * 4;
        for (let w = 0; w < 4; w++) {
          if (w === skylineArea) continue;
          const [wx, wz] = worldToWard(w, p.x, p.z);
          if (Math.abs(wx) <= 9.6 && Math.abs(wz) <= 8.8) return 100 + w;
        }
        return -1;
      }
      for (let w = 0; w < 4; w++) {
        const [wx, wz] = worldToWard(w, p.x, p.z);
        if (Math.abs(wx) <= 11.2 && Math.abs(wz) <= 10.5) return 100 + w;
      }
      return -1;
    }
    const a = Math.floor((p.x + 8) / 4),
      b = Math.floor((p.z + 6) / 4);
    return a >= 0 && a < 4 && b >= 0 && b < 3 ? a + b * 4 : -1;
  }
  const pointers = new Map<number, { x: number; y: number }>();
  let dragged = false,
    anchor: T.Vector3 | undefined,
    startX = 0,
    startY = 0,
    pinchDist = 0,
    pinchZoomStart = 1,
    pinchWorld: T.Vector3 | undefined,
    suppressClickUntil = 0;
  function pointerPair(): [{ x: number; y: number }, { x: number; y: number }] | null {
    if (pointers.size < 2) return null;
    const vals = [...pointers.values()];
    return [vals[0], vals[1]];
  }
  canvas.onpointerdown = (e) => {
    if (restoreWalk) return;
    panel.stop();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pointers.size === 1) {
      anchor = world(e.offsetX, e.offsetY);
      startX = e.offsetX;
      startY = e.offsetY;
      dragged = false;
      pinchDist = 0;
      pinchWorld = undefined;
      suppressClickUntil = 0;
    } else {
      const pair = pointerPair()!;
      dragged = true;
      anchor = undefined;
      pinchDist = Math.max(
        8,
        Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y),
      );
      pinchZoomStart = zoom;
      pinchWorld = world(
        (pair[0].x + pair[1].x) / 2,
        (pair[0].y + pair[1].y) / 2,
      );
    }
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    const pair = pointerPair();
    if (pair && pinchDist > 0 && pinchWorld) {
      dragged = true;
      const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
      const mx = (pair[0].x + pair[1].x) / 2;
      const my = (pair[0].y + pair[1].y) / 2;
      zoom = computePinchZoom(pinchZoomStart, pinchDist, dist, minZoom());
      project();
      focus.add(pinchWorld.clone().sub(world(mx, my)));
      const limX = skylineArea >= 0 ? 42 : 8;
      const limZ = skylineArea >= 0 ? 36 : 8;
      focus.x = T.MathUtils.clamp(focus.x, -limX, limX);
      focus.z = T.MathUtils.clamp(focus.z, -limZ, limZ);
      project();
      if (!contextLost) film.draw(true);
      return;
    }
    if (
      !anchor ||
      (Math.hypot(e.offsetX - startX, e.offsetY - startY) < 5 && !dragged)
    )
      return;
    flyState = null;
    dragged = true;
    focus.add(anchor.clone().sub(world(e.offsetX, e.offsetY)));
    const limX = skylineArea >= 0 ? 42 : 8;
    const limZ = skylineArea >= 0 ? 36 : 8;
    focus.x = T.MathUtils.clamp(focus.x, -limX, limX);
    focus.z = T.MathUtils.clamp(focus.z, -limZ, limZ);
    project();
    if (!contextLost) film.draw(true);
  };
  const endPointer = (e: PointerEvent) => {
    const wasMulti = pointers.size >= 2 || pinchDist > 0;
    pointers.delete(e.pointerId);
    if (wasMulti) {
      suppressClickUntil = performance.now() + 260;
      dragged = true;
    }
    if (pointers.size === 1) {
      const rem = [...pointers.values()][0];
      anchor = world(rem.x, rem.y);
      startX = rem.x;
      startY = rem.y;
      pinchDist = 0;
      pinchWorld = undefined;
      dragged = true;
    } else if (pointers.size === 0) {
      anchor = undefined;
      pinchDist = 0;
      pinchWorld = undefined;
    }
  };
  canvas.onpointerup = canvas.onpointercancel = endPointer;
  function light() {
    const skyAt = daylight(panel.state.hour);
    setSky(panel.state.hour);
    const { dir, night, gold, lit } = skyAt;
    renderer.toneMappingExposure = 1.26 + 0.08 * gold - 0.09 * night;
    sky.color.copy(skyAt.sky);
    sky.groundColor.set(0xe3b487).lerp(new T.Color(0x394773), night);
    sky.intensity = skyAt.strength * (0.74 + 0.12 * night);
    scene.environmentIntensity = skyAt.ibl * 0.66;
    rim.color.set(0xffdda2).lerp(new T.Color(0x689fff), night);
    rim.intensity = (1 - night) * 0.24 + gold * 0.29 + 0.1;
    sun.color.copy(skyAt.key);
    sun.intensity = skyAt.power * (1.04 - 0.16 * night);
    if (activeLookCity >= 0) {
      sun.target.position.copy(focus);
      sun.position.copy(dir).multiplyScalar(24).add(focus);
      Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 55 });
      sun.shadow.camera.updateProjectionMatrix();
    } else if (skylineArea >= 0) {
      sun.target.position.set(focus.x, 0, focus.z);
      sun.position.copy(dir).multiplyScalar(32).add(sun.target.position);
      const shHalf = zoom < 0.95 ? Math.min(58, 17 / Math.max(0.3, zoom)) : 17;
      Object.assign(sun.shadow.camera, {
        left: -shHalf,
        right: shHalf,
        top: shHalf,
        bottom: -shHalf,
        far: zoom < 0.95 ? 95 : 55,
      });
      sun.shadow.camera.updateProjectionMatrix();
    } else {
      sun.target.position.set(0, 0, 0);
      sun.position.copy(dir).multiplyScalar(24);
      Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 55 });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.shadow.radius = 1.4 + 1.62 * (1 - dir.y);
    film.tint.value.copy(skyAt.sea);
    const chIdx = activeCampaignChapter;
    if (chIdx > 0 && CAMPAIGN_CHAPTER_META[chIdx]) {
      const chTint = new T.Color(CAMPAIGN_CHAPTER_META[chIdx].seaTintHex);
      film.tint.value.lerp(chTint, 0.34);
      sky.color.lerp(chTint, 0.22);
      rim.color.lerp(chTint, 0.25);
    }
    film.night.value = night;
    film.gold.value = gold;
    film.mist.value = skyAt.mist;
    weather.sunVector.value.copy(dir);
    weather.dusk.value = night;
    weather.gold.value = gold;
    weather.occupancy.value = lit;
    illumination.value = Math.min(1, night * 1.32 + gold * 0.29);
    syncAhTangShop(panel.state.hour, night, gold, lit, zoom, panel.state.level);
    syncLandmarks(night, gold, lit, zoom, panel.state.level);
    syncCraft(night, gold, lit, zoom, panel.state.level);
  }
  light();
  const toolbar = document.createElement("aside");
  parent.append(toolbar);
  let photoButton: HTMLButtonElement | null = null;
  for (const [i, label] of ["＋", "−", "↻", "⌂", "全", "⚡", "☀", "观景"].entries()) {
    const b = document.createElement("button");
    b.textContent = label;
    b.title = ["放大", "缩小", "旋转", "回到全景", "全城总览", "战术直控舱", "切换光照", "观景模式"][i];
    b.setAttribute("aria-label", b.title);
    if (i === 4) {
      birdseyeBtn = b;
      b.dataset.birdseye = "1";
      b.hidden = true;
    }
    if (i === 5) {
      tacticalBtn = b;
      b.dataset.tacticalDock = "1";
      b.dataset.cmd = "toggleDeck";
      b.hidden = true;
    }
    if (i === 7) photoButton = b;
    b.onclick = () => {
      if (i === 5) return; // handled by governor document.onclick via data-cmd="toggleDeck"
      if (i !== 6) panel.stop();
      if (i < 2) {
        flyState = null;
        zoom = T.MathUtils.clamp(zoom * (i === 0 ? 1.35 : 1 / 1.35), minZoom(), 4.8);
      }
      if (i === 2) {
        flyState = null;
        yaw += Math.PI / 2;
      }
      if (i === 3) {
        flyState = null;
        zoom = 1;
        yaw = wardDefaultYaw();
        focus.set(wardPose().x, 0.48, wardPose().z);
      }
      if (i === 4) {
        toggleBirdseye();
        return;
      }
      if (i === 7) {
        const mode = parent.closest("main")!.classList.toggle("photo");
        b.textContent = mode ? "返回" : "观景";
        if (!mode) {
          flyState = null;
          zoom = 1;
          yaw = wardDefaultYaw();
          focus.set(wardPose().x, 0.48, wardPose().z);
        }
      }
      if (i === 6) {
        panel.open();
        return;
      }
      light();
      project();
      if (!contextLost) film.draw(true);
    };
    toolbar.append(b);
  }
  const stops = document.createElement("nav");
  stops.className = "stops";
  parent.append(stops);
  for (const [label, x, y, z, angle, mag] of [
    ["早餐街", -1.77, 0.74, -3.02, 0.56, 3.52],
    ["斑马线", 0.49, 0.27, -2.02, -0.32, 4.63],
    ["码头", 1.64, 0.91, 5.9, 0.83, 2.84],
    ["街坊", -5.8,1.15,4.24,.59,2.65],
    ["海湾", 0.6, 0.54, 7.6, 0.44, 1.64],
  ] as const) {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = () => {
      panel.stop();
      flyState = null;
      const wp = wardPose();
      const [wx, wz] = skylineArea >= 0 ? wardToWorld(skylineArea, x, z) : [x, z];
      focus.set(wx, y, wz);
      yaw = angle + wp.yaw;
      zoom = mag;
      project();
      if (!contextLost) film.draw(true);
    };
    stops.append(button);
  }
  const landscape=document.createElement("button")
  landscape.textContent="山海"
  landscape.onclick = () => {
    const [x, y, z, angle, scale] = [
      [-10.45, 1.88, 2.55, 0.65, 1.42],
      [-11.13, 0.35, 0.6, 0.55, 1.73],
      [10.2, 0.15, 1.34, 1.05, 1.88],
      [12.68, 1.14, 2, 0.47, 1.76],
    ][Math.max(0, skylineArea)];
    panel.stop();
    flyState = null;
    const wp = wardPose();
    const [wx, wz] = skylineArea >= 0 ? wardToWorld(skylineArea, x, z) : [x, z];
    focus.set(wx, y, wz);
    yaw = angle + wp.yaw;
    zoom = scale;
    project();
    if (!contextLost) film.draw(true);
  };
  stops.append(landscape);
  const postcard = document.createElement("button");
  postcard.textContent = "明信片";
  postcard.title = "导出当前画面为 PNG 明信片";
  postcard.onclick = () => {
    panel.stop();
    if (!contextLost) film.draw(true);
    const a = document.createElement("a");
    a.download =
      "portsim-" + clockLabel(panel.state.hour).replace(":", "") + ".png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    postcard.textContent = "已保存";
    window.setTimeout(() => (postcard.textContent = "明信片"), 1400);
  };
  stops.append(postcard);
  canvas.onwheel = (e) => {
    if(restoreWalk)return
    panel.stop();
    flyState = null;
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.002), minZoom(), 4.8);
    light();
    project();
    if (!contextLost) film.draw(true);
  };
  let stateKey = "";
  function paint(s: State, sel: number, kind: number, t: number, rise: number) {
    resize();
    const dt = lastTime < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastTime));
    lastTime = t;
    const shot=track(s.city?.follow,dt)
    walkPhase=shot?.phase
    if (shot) {
      if (!restoreWalk) {
        restoreWalk = {
          hour: panel.state.hour,
          speed: panel.state.speed,
          zoom,
          yaw,
          focus: focus.clone(),
        };
        panel.stop();
        scene.add(portraitLight);
      }
      panel.state.speed = 0;
      panel.state.hour = shot.hour;
      const march = s.city?.follow?.mode === "strike";
      const wp = wardPose();
      const localFx = shot.pose.x - (march ? 0.51 : 0);
      const [fwx, fwz] = skylineArea >= 0 ? wardToWorld(skylineArea, localFx, shot.pose.z) : [localFx, shot.pose.z];
      focus.set(fwx, march ? 0.44 : 0.32, fwz);
      const lane =
        s.city?.follow?.who === 1 && s.city.follow.mode === "work"
          ? T.MathUtils.smoothstep(shot.pose.z, -2.38, -1.3) *
            (1 - T.MathUtils.smoothstep(shot.pose.z, 4.25, 5.6))
          : 0;
      const [pwx, pwz] =
        skylineArea >= 0
          ? wardToWorld(skylineArea, shot.pose.x + 0.32 - lane * 0.45, shot.pose.z + 0.58)
          : [shot.pose.x + 0.32 - lane * 0.45, shot.pose.z + 0.58];
      portraitLight.position.set(pwx, 1.01, pwz);
      portraitLight.intensity =
        (shot.hour < 6.5 || shot.hour >= 19 ? 1.55 : 0.38) * (1 - 0.55 * lane);
      zoom =
        Math.max(21.6, (16.8 * width) / height) /
        Math.max(march ? 2.7 : 1.84, (3.2 * width) / height);
      laneView = lane;
      yaw = 0.42 - 0.55 * lane + wp.yaw;
      project();
    } else if (restoreWalk) {
      laneView=0;
      scene.remove(portraitLight);
      panel.state.speed = restoreWalk.speed;
      panel.state.hour = restoreWalk.hour;
      zoom = restoreWalk.zoom;
      yaw = restoreWalk.yaw;
      focus.copy(restoreWalk.focus);
      restoreWalk = undefined;
      project();
    }
    panel.tick(dt);
    travel(dt);
    let flyChanged = false;
    if (flyState?.active) {
      flyState.t += dt > 0 ? dt : flyState.dur;
      const u = Math.min(1, flyState.t / flyState.dur);
      const e = 1 - (1 - u) ** 3;
      focus.lerpVectors(flyState.fromFocus, flyState.toFocus, e);
      zoom = T.MathUtils.lerp(flyState.fromZoom, flyState.toZoom, e);
      yaw = T.MathUtils.lerp(flyState.fromYaw, flyState.toYaw, e);
      flyChanged = true;
      if (u >= 1) flyState = null;
      project();
    }
    weather.breeze.value = t;
    weather.cool.value = read(s).lost ? 0.64 : 0;
    const rainTarget = panel.state.rain || s.city?.rain ? 1 : 0;
    const heatTarget = (s.day === 4 || s.city?.hot) && !rainTarget ? 1 : 0;
    const blend = dt > 0 ? Math.min(1, dt * 3.5) : 1;
    rainMix += (rainTarget - rainMix) * blend;
    heatMix += (heatTarget - heatMix) * blend;
    weather.rain.value = rainMix;
    weather.heat.value = heatMix;
    activeCampaignChapter = s.city?.campaignChapter ?? 0;
    light();
    const newKey = [
      s.city ? JSON.stringify(s.city) : "",
      ...s.sites,
      ...s.off,
      s.action,
      s.tech,
      s.lost,
      s.day,
      sel,
      kind,
      s.pinHints
        ? Object.entries(s.pinHints)
            .map(([k, v]) => `${k}=${v.badge}`)
            .join(",")
        : "",
      s.hintLinks?.length ?? 0,
      s.hoverLinks ? Object.keys(s.hoverLinks).length : 0,
      s.bubbles
        ? s.bubbles.map((b) => `${b.id}:${b.area}:${b.tile}:${b.text}`).join("|")
        : "",
      s.city?.fieldSpots
        ? s.city.fieldSpots.map((sp) => `${sp.id}:${sp.label}:${sp.sub}`).join("|")
        : "",
      getShopAssetMode(),
      isLandmarksReady(),
    ].join(":");
    lastSel = sel;
    lastKind = kind;
    const changed = stateKey !== newKey;
    if (changed) {
      stateKey = newKey;
      const stores = read(s).stores;
      weather.shopCount.value = stores;
      let geometryChanged = false;
      const nextArea = s.city?.area ?? -1;
      const areaChanged = nextArea !== skylineArea;
      const prevArea = skylineArea;
      if (areaChanged) {
        skylineArea = nextArea;
        film.terrain(skylineArea);
      }
      const pinLabelFor = (i: number, btn: HTMLButtonElement) => {
        const slot = s.city?.grid[i] ?? s.sites.indexOf(i),
          chosen = sel === i;
        if (s.city) {
          const mark = s.city.marks[i];
          const hint =
            s.city.layer === 0 && !mark && slot < 0 && !labels[i]
              ? s.pinHints?.[i]
              : undefined;
          if (hint) {
            btn.className =
              "pin hintBadge hint-" + hint.tone + (chosen ? " active" : "");
            btn.textContent = hint.badge;
            btn.setAttribute("aria-label", "地块 " + (i + 1) + " " + hint.badge);
          } else {
            btn.className =
              "pin" +
              (mark || labels[i] || slot >= 0 ? " named" : "") +
              (chosen ? " active" : "") +
              (mark ? " dataMark layer" + s.city.layer : "");
            const rTag = s.city.retrofits?.[s.city.area * 12 + i] ? "★ " : "";
            btn.textContent =
              mark ||
              (s.city.paused[i] ? "Ⅱ " : "") +
                rTag +
                (slot >= 0 ? blocks[slot] : (labels[i] ?? "+"));
            btn.setAttribute("aria-label", "地块 " + (i + 1) + " " + btn.textContent);
          }
          btn.hidden = false;
          return;
        }
        const hint = !chosen && slot < 0 ? s.pinHints?.[i] : undefined;
        if (hint && !labels[i]) {
          btn.className = "pin hintBadge hint-" + hint.tone;
          btn.textContent = hint.badge;
        } else {
          btn.className =
            "pin" +
            (labels[i] || slot >= 0 ? " named" : "") +
            (chosen ? " active" : "");
          btn.textContent =
            (labels[i] ? labels[i] + (hint ? " " + hint.badge : "") : undefined) ??
            (slot === 0 ? "算力站" : slot === 1 ? "集市" : chosen ? "✓" : "+");
        }
        btn.hidden =
          !labels[i] &&
          slot < 0 &&
          (s.action >= 0 || (s.sites[0] >= 0 && s.sites[1] >= 0));
        btn.setAttribute(
          "aria-label",
          labels[i]
            ? labels[i] + (hint ? " " + hint.badge : "")
            : "地块 " + (i + 1) + " " + btn.textContent,
        );
      };
      const addLotWater = (root: T.Group, areaIdx: number, i: number, k: number, slot: number) => {
        if (areaIdx >= 0 && k < 0 && slot !== 7) {
          const wk = districtWaterKind(areaIdx, i);
          if (wk === "well") {
            const pond = new T.Mesh(pondGeo, pondMat);
            pond.position.set(0.08, 0.25, 0.04);
            pond.scale.set(0.48, 1, 0.48);
            root.add(pond);
          } else if (wk === "canal") {
            const w = new T.Mesh(rectWaterGeo, rectWaterMat);
            w.position.set(0, 0.145, 0);
            w.scale.set(0.92, 1, 1.92);
            root.add(w);
          } else if (wk === "quadPool") {
            const w = new T.Mesh(rectWaterGeo, rectWaterMat);
            w.position.set(0, 0.145, 0);
            w.scale.set(1.88, 1, 1.60);
            root.add(w);
          } else if (wk === "oasis") {
            const pond = new T.Mesh(pondGeo, pondMat);
            pond.position.set(0.06, 0.158, 0.04);
            pond.scale.set(0.88, 1, 0.68);
            root.add(pond);
          } else if (wk === "lagoon") {
            const pond = new T.Mesh(pondGeo, pondMat);
            pond.position.set(0.28, 0.145, 0.24);
            pond.scale.set(0.82, 1, 0.60);
            root.add(pond);
          } else if (wk === "mirror") {
            const w = new T.Mesh(rectWaterGeo, rectWaterMat);
            w.position.set(0, 0.158, -0.18);
            w.scale.set(1.88, 1, 1.18);
            root.add(w);
          }
        } else if (areaIdx < 0 && k < 0 && slot !== 7 && i !== 11 && i % 3 === 2) {
          const pond = new T.Mesh(pondGeo, pondMat);
          pond.position.set(0.1, 0.158, 0.07);
          pond.scale.set(1.12, 1, 0.785);
          root.add(pond);
        } else if (areaIdx < 0 && k < 0 && slot !== 7 && i === 6) {
          for (const [fx, fz] of [
            [-0.48, 0.46],
            [0.13, -0.28],
            [0.72, 0.33],
          ]) {
            const basin = new T.Mesh(pondGeo, pondMat);
            basin.position.set(fx, 0.203, fz);
            basin.scale.setScalar(0.38);
            root.add(basin);
          }
        }
      };

      if (s.city) {
        const wp = WARD_POSES[skylineArea];
        weather.cityMap.value = 1;
        weather.bouncePose.value.set(wp.x, wp.z, Math.cos(wp.yaw), Math.sin(wp.yaw));
        skyline.visible = false;
        lots.forEach((l) => (l.root.visible = false));
        cityStage.visible = true;
        ensureCityWards();
        activeStage.position.set(wp.x, 0, wp.z);
        activeStage.rotation.y = wp.yaw;
        turbines.forEach((g, idx) => {
          const [tx, tz] = wardToWorld(3, [9.6, 12.4, 15.2][idx], -3.8);
          g.position.set(tx, 3.36, tz);
          g.rotation.y = WARD_POSES[3].yaw;
          g.visible = true;
        });
        const [bx, bz] = wardToWorld(0, -2.6, 10.65);
        beacon.position.set(bx, 2.57, bz);
        beacon.visible = true;
        southShoreSails.position.set(WARD_POSES[2].x, 0, WARD_POSES[2].z);
        southShoreSails.rotation.y = WARD_POSES[2].yaw;
        southShoreSails.visible = true;
        syncNeighborHalos(skylineArea);
        if (areaChanged) {
          if (!cityCamInit) {
            cityCamInit = true;
            flyState = null;
            focus.set(wp.x, 0.48, wp.z);
            zoom = 1;
            yaw = wardDefaultYaw(skylineArea);
          } else if (prevArea >= 0) {
            const targetZoom = zoom < 0.72 ? 1 : zoom;
            flyTo(wp.x, 0.48, wp.z, targetZoom, wardDefaultYaw(skylineArea), 0.28);
          }
          geometryChanged = true;
        }
        const fg = s.city.fullGrid;
        const fp = s.city.fullPaused;
        const fGrowth = s.city.fullGrowth;
        const fPortAuto = s.city.fullPortAuto;
        const fPowUpg = s.city.fullPowerUpg;
        const buildOrder = [0, 1, 2, 3]
          .filter((w) => w !== skylineArea)
          .concat([skylineArea]);
        for (const w of buildOrder) {
          const isFocus = w === skylineArea;
          const wg = fg ? fg.slice(w * 12, w * 12 + 12) : s.city.grid;
          const wp = fp ? fp.slice(w * 12, w * 12 + 12) : s.city.paused;
          const wState: State = isFocus
            ? s
            : {
                ...s,
                sites: [
                  -1,
                  -1,
                  fPortAuto?.[w] ? port : -1,
                  fPowUpg?.[w] ? power : -1,
                ],
                city: {
                  ...s.city,
                  area: w,
                  grid: wg,
                  paused: wp,
                  growth: fGrowth?.[w] ?? 0,
                  stores,
                  active: fPortAuto?.[w] ?? false,
                  walkers: undefined,
                },
              };
          for (let i = 0; i < 12; i++) {
            const cell = cityWards[w].cells[i];
            const slot = wg[i];
            const chosen = isFocus && sel === i;
            const k = labels[i] ? 4 : slot === 7 ? -1 : slot;
            const linked = isFocus && near(sel, i);
            const retId = s.city.retrofits?.[w * 12 + i];
            const key = [
              k,
              chosen,
              linked,
              wp[i],
              w,
              isFocus ? 1 : 0,
              i === shops || i === home ? stores : 0,
              i === home ? (isFocus ? s.city.growth : fGrowth?.[w] ?? 0) : 0,
              slot,
              retId ?? "",
              i === shops || i === home || i === 11
                ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                : i === power
                  ? `${wState.sites[3] >= 0}:${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                  : i === port
                    ? `${read(wState).lost}:${wState.sites[2]}:${getShopAssetMode()}:${isCraftReady()}`
                    : k === 0 || k >= 4
                      ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                      : "",
            ].join(":");
            if (isFocus) pinLabelFor(i, lots[i].btn);
            if (cell.key === key) continue;
            if (isFocus) geometryChanged = true;
            cell.key = key;
            if (isFocus && i === shops) clearActiveAhTangShop();
            if (w === 3 && i === power) clearLotLandmarks("power");
            if (w === 2 && i === 11) clearLotLandmarks("pavilion");
            clearLotLandmarks("compute", w * 12 + i);
            cell.root.traverse((o) => {
              if (o instanceof T.InstancedMesh && !o.userData.sharedAsset)
                o.dispose();
            });
            cell.root.clear();
            cell.root.add(district(i, wState, k, chosen, linked, isFocus));
            if (retId && k >= 0) {
              const acc = createRetrofitAccent(retId);
              if (acc) cell.root.add(acc);
            }
            addLotWater(cell.root, w, i, k, slot);
          }
        }
        if (geometryChanged) {
          const wp = WARD_POSES[skylineArea];
          bake(
            [
              cityWards[skylineArea].skyline,
              ...cityWards[skylineArea].cells.map((c) => c.root),
            ],
            wp.x,
            wp.z,
            wp.yaw,
          );
        }
        project();
      } else {
        weather.cityMap.value = 0;
        weather.bouncePose.value.set(0, 0, 1, 0);
        cityStage.visible = false;
        skyline.visible = true;
        lots.forEach((l) => (l.root.visible = true));
        activeStage.position.set(0, 0, 0);
        activeStage.rotation.y = 0;
        if (areaChanged) {
          scene.remove(skyline);
          skyline.traverse((o) => {
            if (o instanceof T.InstancedMesh) o.dispose();
          });
          if (prevArea > 0) citySkyDirty = true;
          turbines.forEach((g, idx) => {
            g.position.set([9.6, 12.4, 15.2][idx], 3.36, -3.8);
            g.rotation.y = 0;
            g.visible = true;
          });
          beacon.position.set(-2.6, 2.57, 10.65);
          beacon.visible = true;
          southShoreSails.rotation.y = 0;
          southShoreSails.visible = false;
          skyline = city(-1);
          scene.add(skyline);
          geometryChanged = true;
        }
        lots.forEach((lot, i) => {
          const { btn, root } = lot;
          const slot = s.sites.indexOf(i),
            chosen = sel === i;
          const k = labels[i] ? 4 : chosen ? kind : slot;
          const linked = near(sel, i) && (i === home || i === port);
          const key = [
            k,
            chosen,
            linked,
            s.off[k],
            undefined,
            i === shops || i === home ? stores : 0,
            0,
            slot,
            i === shops || i === home || i === 11
              ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
              : i === power
                ? `${s.sites[3] >= 0}:${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                : i === port
                  ? `${read(s).lost}:${s.sites[2]}:${getShopAssetMode()}:${isCraftReady()}`
                  : k === 0 || k >= 4
                    ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                    : "",
          ].join(":");
          if (lot.key === key) {
            pinLabelFor(i, btn);
            return;
          }
          geometryChanged = true;
          lot.key = key;
          if (i === shops) clearActiveAhTangShop();
          if (i === home) {
            clearActiveBoardwalkStalls();
            clearLotLandmarks("home");
          }
          if (i === power) clearLotLandmarks("power");
          if (i === 11) clearLotLandmarks("pavilion");
          clearLotLandmarks("compute", i);
          root.traverse((o) => {
            if (o instanceof T.InstancedMesh && !o.userData.sharedAsset)
              o.dispose();
          });
          root.clear();
          root.add(district(i, s, k, chosen, linked));
          addLotWater(root, -1, i, k, slot);
          pinLabelFor(i, btn);
        });
        if (geometryChanged) bake([skyline, ...lots.map((l) => l.root)], 0, 0);
        syncWardPills();
        project();
      }
      lastState = s;
      currentBubbles = s.bubbles ?? [];
      hoverBubbleIdx = -1;
      clearBubbleTargetRings();
      syncBubbleDom();
      layoutBubbles();
      rebuildLinks(sel, kind, s);
      const hdStreet = isAhTangShopReady();
      for (let j = 0; j < 4; j++) {
        const sx = -2 + ((j % 2) - 0.5) * 1.45,
          sz = -4 + (Math.floor(j / 2) - 0.5) * 1.52;
        const open = j < stores;
        const scale = open ? (hdStreet ? 0.34 : 0.48) + Math.max(0, stores - 4) * 0.055 : 0;
        for (const [dxIdx, dx] of [-0.48, 0.48].entries()) {
          const idx = cafeStart + j * 2 + dxIdx;
          if (hdStreet && j === 0) {
            haloTmp.position.set(sx - 0.80, 0.54, sz + (dxIdx === 0 ? -0.411 : 0.411));
          } else if (hdStreet && j === 1) {
            haloTmp.position.set(sx + 0.80, 0.54, sz + (dxIdx === 0 ? -0.411 : 0.411));
          } else {
            haloTmp.position.set(sx + dx, 0.54, sz + 0.87);
          }
          haloTmp.scale.setScalar(scale);
          haloTmp.updateMatrix();
          halos.setMatrixAt(idx, haloTmp.matrix);
        }
      }
      halos.instanceMatrix.needsUpdate = true;
    }
    linkGroup.visible = !parent.closest(".photo");
    for (const item of linkItems) {
      const u = (t * 0.65 + item.phase) % 1;
      item.curve.getPoint(u, item.dot.position);
      item.dot.scale.setScalar(0.85 + 0.35 * Math.sin(u * Math.PI));
    }
    const sRise =
      rise >= 1 ? 1 : 1 + 2.2 * (rise - 1) ** 3 + 1.2 * (rise - 1) ** 2;
    for (let i = 0; i < lots.length; i++) {
      const sy =
        rise < 1 &&
        (s.erectedTile === i || (!s.city && s.action >= 0 && s.sites[s.action] === i))
          ? 0.15 + 0.85 * sRise
          : 1;
      if (s.city && cityWards[skylineArea]) {
        cityWards[skylineArea].cells[i].root.scale.y = sy;
      } else {
        lots[i].root.scale.y = sy;
      }
    }
    const useHdCraft = getShopAssetMode() === "hd" && isCraftReady();
    turbines.forEach((g, i) => {
      if (useHdCraft && !g.userData.hd) {
        const hd = createTurbineRotorCraft(`turb-rotor-${i}`);
        if (hd) {
          g.add(hd);
          g.userData.hd = hd;
        }
      }
      if (g.userData.hd) g.userData.hd.visible = useHdCraft;
      if (g.userData.legacy) g.userData.legacy.visible = !useHdCraft || !g.userData.hd;
      g.rotation.z = t * 0.77 + i;
    });
    beacon.rotation.y = t * 0.52;
    film.time.value = t;
    const sm = shipMotion(t);
    if (s.city) {
      const wp = WARD_POSES[skylineArea];
      const [swx, swz] = wardToWorld(skylineArea, sm.x, sm.z);
      film.shipYaw.value = wp.yaw;
      film.shipPose.value.set(swx, sm.y, swz, Math.min(1, sm.speed));
    } else {
      film.shipYaw.value = 0;
      film.shipPose.value.set(sm.x, sm.y, sm.z, Math.min(1, sm.speed));
    }
    film.animateCoast(t,s.city?.closed)
    lastState=s;
    updateLife(s,t);
    if (s.city) {
      const u = (t * 0.045) % 1;
      const tp = cityRailCurve.getPoint(u);
      const tt = cityRailCurve.getTangent(u);
      train.position.set(tp.x - tt.x * 2.75, 0.86, tp.z - tt.z * 2.75);
      train.rotation.y = Math.atan2(-tt.z, tt.x);
      const art = s.city.arteries;
      const sc = s.city.supplyChains;
      arteryGroup.visible = !parent.closest(".photo");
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
      // G1: Animate lightweight ships, crane hoists & steam across non-focus wards.
      let neighborShipsVisible = 0;
      for (const wObj of cityWards) {
        const isNeighbor = wObj.area !== skylineArea;
        const rig = wObj.dockRig;
        rig.ship.visible = isNeighbor;
        rig.hoist.visible = isNeighbor;
        rig.steamMesh.visible = isNeighbor;
        if (isNeighbor) {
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
      // G3: Orbit Cradle inspection drones when automation/coupling is elevated.
      const crVis = s.city.cradleVisual;
      const droneCount = crVis?.droneCount ?? 0;
      cradleDroneGroup.visible = droneCount > 0 && !parent.closest(".photo");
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
        audioProfile: computeSceneAudioProfile(getAudioContext()),
      };
      syncComboBeacons(s.city.comboAnchors);
      comboBeaconGroup.visible = !parent.closest(".photo") && !!s.city.comboAnchors?.length;
      if (comboBeaconGroup.visible) {
        const pulse = 0.96 + Math.sin(t * 2.6) * 0.05;
        comboBeaconGroup.children.forEach((ch) => {
          ch.scale.set(pulse, 1, pulse);
        });
      }
    } else {
      arteryGroup.visible = false;
      comboBeaconGroup.visible = false;
      cradleDroneGroup.visible = false;
      train.position.set(((t * 2.2 + 12) % 52) - 26, 0.86, -6.92);
      train.rotation.y = 0;
    }
    buoys.forEach((b, i) => {
      b.position.y = -0.62 + Math.sin(t * 1.8 + i * 2.1) * 0.045;
      b.rotation.z = Math.sin(t * 1.5 + i * 1.7) * 0.08;
      b.rotation.x = Math.cos(t * 1.3 + i * 2.4) * 0.06;
    });
    if (useHdCraft && !sailboat.userData.hd) {
      const hd = createSailboatCraft("sail-harbor", coral);
      if (hd) {
        sailboat.add(hd);
        sailboat.userData.hd = hd;
      }
    }
    if (sailboat.userData.hd) sailboat.userData.hd.visible = useHdCraft;
    if (sailboat.userData.legacy) sailboat.userData.legacy.visible = !useHdCraft || !sailboat.userData.hd;
    sailboat.position.y = -0.61 + Math.sin(t * 1.35 + 0.5) * 0.035;
    sailboat.rotation.z = Math.sin(t * 1.1) * 0.055;
    sailboat.rotation.x = Math.cos(t * 0.9) * 0.03;
    if (useHdCraft && !skiff.userData.hd) {
      const hd = createSkiffCraft("skiff-harbor");
      if (hd) {
        skiff.add(hd);
        skiff.userData.hd = hd;
      }
    }
    if (skiff.userData.hd) skiff.userData.hd.visible = useHdCraft;
    if (skiff.userData.legacy) skiff.userData.legacy.visible = !useHdCraft || !skiff.userData.hd;
    skiff.position.y = -0.61 + Math.sin(t * 1.65 + 1.9) * 0.03;
    skiff.rotation.z = Math.cos(t * 1.4) * 0.06;
    if (southShoreSails.visible) {
      resortBoats.forEach((rb, ri) => {
        if (useHdCraft && !rb.userData.hd) {
          const hd = createSailboatCraft(`sail-resort-${ri}`, rb.userData.stripeCol);
          if (hd) {
            rb.add(hd);
            rb.userData.hd = hd;
          }
        }
        if (rb.userData.hd) rb.userData.hd.visible = useHdCraft;
        if (rb.userData.legacy) rb.userData.legacy.visible = !useHdCraft || !rb.userData.hd;
        rb.position.y = -0.61 + Math.sin(t * 1.25 + ri * 1.8) * 0.035;
        rb.rotation.z = Math.sin(t * 1.05 + ri * 1.3) * 0.05;
      });
    }
    const sd = s.city?.shutdown;
    kiosk.visible = !!sd;
    if (sd) {
      rosterBoard.visible = sd.rosterPosted;
      auditSealPlaque.visible = sd.sealKind === "audit" || sd.sealKind === "dual";
      manualWrenchRack.visible = sd.sealKind === "drill" || sd.sealKind === "dual";
      if (sd.stage === "desync_alert") {
        meterSpinner.rotation.z = -t * 5.2;
        knifePivot.rotation.x = 0.15;
        kLampMat.color.setHex(Math.sin(t * 6.5) > 0 ? 0xff4632 : 0xffb84a);
      } else if (sd.stage === "isolated_safe") {
        meterSpinner.rotation.z = 0;
        knifePivot.rotation.x = 1.15;
        kLampMat.color.setHex(0x52e0a4);
      } else if (sd.stage === "blank_roster") {
        meterSpinner.rotation.z = -t * 1.8;
        knifePivot.rotation.x = 0.15;
        kLampMat.color.setHex(0xffbe4f);
      } else {
        meterSpinner.rotation.z = -t * 1.2;
        knifePivot.rotation.x = 0.25;
        kLampMat.color.setHex(sd.sharedWarning ? 0xff9a3e : 0x74ceca);
      }
    }
    (window as Window & { __PORTSIM_SHUTDOWN_3D__?: object }).__PORTSIM_SHUTDOWN_3D__ = {
      visible: !!sd,
      stage: sd?.stage ?? "hidden",
      sealKind: sd?.sealKind ?? "none",
      rosterPosted: sd?.rosterPosted ?? false,
      sharedWarning: sd?.sharedWarning ?? false,
    };
    const ep = s.city?.epilogue;
    costlyFreedomProp.visible = !!ep?.costlyFreedom;
    braveNewZooProp.visible = !!ep?.braveNewZoo;
    glassPanopticonProp.visible = !!ep?.glassPanopticon;
    cyberKowloonProp.visible = !!ep?.cyberKowloon;
    lotusInGlassProp.visible = !!ep?.lotusInGlass;
    digitalVassalProp.visible = !!ep?.digitalVassal;
    extensionSealSheet.visible = !!ep?.extensionSeal;
    partitionMapStand.visible = !!ep?.partitionMap;
    if (ep?.braveNewZoo) {
      braveHoloMat.opacity = 0.44 + Math.sin(t * 2.1) * 0.12;
      bzHoloScreen.position.y = 0.46 + Math.sin(t * 1.6) * 0.015;
    }
    if (ep?.glassPanopticon) {
      const pl = ep.panopticonLot;
      glassPanopticonProp.position.set(
        4 * ((pl % 4) - 1.5) - 0.92,
        0.062,
        4 * (Math.floor(pl / 4) - 1) + 1.62,
      );
      panopticonCamPivot.rotation.y = Math.sin(t * 0.9) * 0.45;
    }
    if (ep?.cyberKowloon) {
      const kl = ep.kowloonLot;
      cyberKowloonProp.position.set(
        4 * ((kl % 4) - 1.5) + 1.52,
        0.062,
        4 * (Math.floor(kl / 4) - 1) + 0.72,
      );
      kowloonAmberMat.color.setHex(Math.sin(t * 2.8) > -0.2 ? 0xffc65a : 0xd9922b);
      kowloonCyanMat.color.setHex(Math.cos(t * 2.3) > -0.2 ? 0x45e6df : 0x249c98);
    }
    if (ep?.lotusInGlass) {
      lotusScreenMat.color.setHex(Math.sin(t * 1.9) > 0 ? 0xffb36c : 0xe899c4);
    }
    if (ep?.digitalVassal) {
      const vl = ep.vassalLot;
      digitalVassalProp.position.set(
        4 * ((vl % 4) - 1.5) + 1.34,
        0.062,
        4 * (Math.floor(vl / 4) - 1) + 1.62,
      );
      vassalSlipPivot.rotation.x = -0.32 + Math.sin(t * 2.4) * 0.05;
      vassalLampMat.color.setHex(Math.sin(t * 3.8) > 0 ? 0x22efea : 0xffbe4f);
    }
    (window as Window & { __PORTSIM_EPILOGUE_3D__?: object }).__PORTSIM_EPILOGUE_3D__ = {
      active: !!ep,
      resolution: ep?.resolution ?? -1,
      costlyFreedom: !!ep?.costlyFreedom,
      braveNewZoo: !!ep?.braveNewZoo,
      glassPanopticon: !!ep?.glassPanopticon,
      panopticonLot: ep?.panopticonLot ?? -1,
      cyberKowloon: !!ep?.cyberKowloon,
      kowloonLot: ep?.kowloonLot ?? -1,
      lotusInGlass: !!ep?.lotusInGlass,
      digitalVassal: !!ep?.digitalVassal,
      vassalLot: ep?.vassalLot ?? -1,
      extensionSeal: !!ep?.extensionSeal,
      partitionMap: !!ep?.partitionMap,
    };
    const activeSpotId = parent.closest("main")?.dataset.fieldSpot ?? "";
    const fdVis = s.city?.foundry;
    slipwayCradle.visible = Boolean(
      fdVis?.visible || (s.city?.area === 0 && activeSpotId === "slipway"),
    );
    if (fdVis?.visible) {
      trialWorkRig.visible = fdVis.stage === "trial_running";
      finishedPrototypeHull.visible = fdVis.stage === "hull_ready";
      emptyCradleTarp.visible = fdVis.stage === "empty_cradle";
      hullFlag.visible = fdVis.publicBp;
      if (fdVis.stage === "trial_running") {
        cradleBeaconMat.color.setHex(Math.sin(t * 4.5) > 0 ? 0xffc65a : 0xff8c42);
        trialLampMat.color.setHex(Math.sin(t * 6.0) > -0.1 ? 0xffdf7e : 0xff9b38);
      } else if (fdVis.stage === "hull_ready") {
        cradleBeaconMat.color.setHex(0x52e0a4);
      } else if (fdVis.stage === "empty_cradle") {
        cradleBeaconMat.color.setHex(Math.sin(t * 3.5) > 0 ? 0xff5f45 : 0xc86d51);
      } else if (fdVis.stage === "quota_active") {
        cradleBeaconMat.color.setHex(0x45e6df);
      } else if (fdVis.stage === "central_rush") {
        cradleBeaconMat.color.setHex(0xffbe4f);
      } else {
        cradleBeaconMat.color.setHex(0x74ceca);
      }
    }
    (window as Window & { __PORTSIM_FOUNDRY_3D__?: object }).__PORTSIM_FOUNDRY_3D__ = {
      visible: !!fdVis?.visible,
      stage: fdVis?.stage ?? "hidden",
      exclusive: !!fdVis?.exclusive,
      publicBp: !!fdVis?.publicBp,
      hullVisible: finishedPrototypeHull.visible,
      emptyTarpVisible: emptyCradleTarp.visible,
    };
    const trVis = s.city?.treaty;
    treatyRelayPost.visible = Boolean(
      trVis?.visible || (s.city?.area === 0 && activeSpotId === "relay"),
    );
    if (trVis?.visible) {
      for (let i = 0; i < 3; i++) {
        const tier = trVis.tiers[i] ?? 0;
        const isAlert = trVis.alertCity === i;
        if (isAlert && Math.sin(t * 5.2) > 0) {
          trBeaconMats[i].color.setHex(0xff5a42);
        } else if (tier === 2) {
          trBeaconMats[i].color.setHex(0x52e0a4);
        } else if (tier === 1) {
          trBeaconMats[i].color.setHex(Math.sin(t * 2.4 + i) > -0.3 ? 0xffbe4f : 0xd9922b);
        } else {
          trBeaconMats[i].color.setHex(trVis.lensCity === i ? 0x45e6df : 0x6c7a89);
        }
      }
    }
    (window as Window & { __PORTSIM_TREATY_3D__?: object }).__PORTSIM_TREATY_3D__ = {
      visible: !!trVis?.visible,
      lensCity: trVis?.lensCity ?? -1,
      tiers: trVis?.tiers ?? [0, 0, 0],
      alertCity: trVis?.alertCity ?? -1,
    };
    stageRig.updateProps(
      t,
      s.city?.fieldRemedies,
      Boolean(s.city?.fieldSpots?.some((x) => x.kind === "evidence")),
      Boolean(s.city?.hasDriftOrMultiContract),
      s.city?.act4Visual,
      skylineArea,
      Boolean(s.city),
    );
    (window as Window & { __PORTSIM_ACT4_3D__?: object }).__PORTSIM_ACT4_3D__ = {
      active: Boolean(s.city?.act4Visual?.active),
      regime: s.city?.act4Visual?.regime ?? -1,
      custodyWards: s.city?.act4Visual?.custodyWards ?? [],
      gateVisible: Boolean(s.city && s.city.act4Visual?.active),
    };
    const nextLook = s.city?.lookCity ?? -1;
    let skylineChanged = false;
    if (nextLook !== activeLookCity) {
      activeLookCity = nextLook;
      if (activeLookCity >= 0 && activeLookCity <= 2) {
        const dc = ensureDistantCities();
        const pose = DISTANT_CITY_POSES[activeLookCity];
        panel.stop();
        focus.set(pose.focus[0], pose.focus[1], pose.focus[2]);
        yaw = pose.yaw;
        zoom = pose.zoom;
        dc.group.visible = true;
      } else {
        if (distantCities) distantCities.group.visible = false;
        flyState = null;
        focus.set(wardPose().x, 0.48, wardPose().z);
        yaw = wardDefaultYaw();
        zoom = 1;
      }
      light();
      project();
      skylineChanged = true;
    }
    if (activeLookCity >= 0) {
      ensureDistantCities().update(
        t,
        film.night.value,
        (s.city?.treaty?.tiers ?? [0, 0, 0]) as [number, number, number],
      );
    }
    (window as Window & { __PORTSIM_SKYLINE_3D__?: object }).__PORTSIM_SKYLINE_3D__ = {
      lookCity: activeLookCity,
      visible: distantCities ? distantCities.group.visible : false,
      coolingTowers: distantCities ? distantCities.stats.coolingTowers : 12,
      mobiusSegments: distantCities ? distantCities.stats.mobiusSegments : 28,
      waterfallStreams: distantCities ? distantCities.stats.waterfallStreams : 2,
      focus: [focus.x, focus.y, focus.z],
    };
    if (!contextLost) {
      film.draw(changed || skylineChanged || flyChanged || rise < 1 || (!!shot && !dt));
    }
    const nowWall = performance.now();
    if (!panel.state.locked && !reducedMotion.matches && nowWall >= guardCooldownUntil) {
      if (forceSlowGuard) {
        slowFrames++;
        slowSumMs += 48;
      } else if (t > 1.2 && lastWallMs > 0) {
        const dWall = nowWall - lastWallMs;
        if (dWall > 0 && dWall < 250) {
          slowFrames++;
          slowSumMs += dWall;
        }
      }
      if (slowFrames >= 18) {
        if (slowSumMs / slowFrames > 41.5 && panel.state.level > 0) {
          panel.autoDowngrade("low-fps");
          resize();
        }
        slowFrames = 0;
        slowSumMs = 0;
        guardCooldownUntil = nowWall + 2500;
      }
    }
    lastWallMs = nowWall;
  }
  let prior: {hour:number; speed:number; zoom:number; yaw:number; focus:T.Vector3} | undefined;
  function recall(day:State|null){
    if(day){
      prior ??= {hour:panel.state.hour,speed:panel.state.speed,zoom,yaw,focus:focus.clone()};
      panel.state.speed=0;
      panel.state.hour=[7.5,18.33,19,13,7.5,21][day.day-1];
      if(day.day===2){
        focus.set(1.64,.91,5.9); yaw=.83; zoom=2.84;
      }else if(day.day===3||day.day===4){
        focus.set(0,.48,0);yaw=Math.PI/4;zoom=1;
      }else{
        focus.set(-1.77,.74,-3.02);yaw=.56;zoom=3.52;
      }
    }else if(prior){
      panel.state.hour=prior.hour;panel.state.speed=prior.speed;
      zoom=prior.zoom;yaw=prior.yaw;focus.copy(prior.focus);
      prior=undefined;
    }
    project();
  }
  function zoomBy(factor: number) {
    if (disposed || restoreWalk) return;
    panel.stop();
    flyState = null;
    zoom = T.MathUtils.clamp(zoom * factor, minZoom(), 4.8);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function rotateQuarter() {
    if (disposed || restoreWalk) return;
    panel.stop();
    flyState = null;
    yaw += Math.PI / 2;
    project();
    if (!contextLost) film.draw(true);
  }
  function resetCamera() {
    if (disposed || restoreWalk) return;
    panel.stop();
    flyState = null;
    zoom = 1;
    yaw = wardDefaultYaw();
    focus.set(wardPose().x, 0.48, wardPose().z);
    const mainEl = parent.closest("main");
    if (mainEl?.classList.contains("photo")) {
      mainEl.classList.remove("photo");
      if (photoButton) photoButton.textContent = "观景";
    }
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function toggleBirdseye() {
    if (disposed || restoreWalk || skylineArea < 0) return;
    panel.stop();
    if (zoom < 0.62) {
      flyTo(wardPose().x, 0.48, wardPose().z, 1, wardDefaultYaw(), 0.28);
    } else {
      const spanRatio = Math.max(21.6, (16.8 * width) / Math.max(1, height));
      const fitZoom = T.MathUtils.clamp(spanRatio / 76, 0.25, 0.38);
      flyTo(1.0, 0.48, -1.0, fitZoom, Math.PI / 4, 0.28);
    }
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function focusArea(targetArea: number) {
    if (disposed || restoreWalk || skylineArea < 0) return;
    if (targetArea < 0 || targetArea > 3) return;
    panel.stop();
    const wp = WARD_POSES[targetArea];
    flyTo(wp.x, 0.48, wp.z, 1, wardDefaultYaw(targetArea), 0.28);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function focusLocal(lx: number, lz: number, targetZoom = 1.65) {
    if (disposed || restoreWalk || skylineArea < 0) return;
    panel.stop();
    const [wx, wz] = wardToWorld(skylineArea, lx, lz);
    flyTo(wx, 0.48, wz, targetZoom, yaw, 0.28);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function getAudioContext(): SceneAudioContext {
    const s = lastState;
    const isBirdseye = skylineArea >= 0 && zoom < 0.62;
    let zone: SceneAudioContext["zone"] = isBirdseye ? "overview" : "ward";
    if (!isBirdseye && zoom >= 1.65) {
      const [lx, lz] = skylineArea >= 0 ? worldToWard(skylineArea, focus.x, focus.z) : [focus.x, focus.z];
      const dShop = Math.hypot(lx + 2, lz + 4);
      const dPort = Math.hypot(lx - 1.8, lz - 5.6);
      if (dShop <= 3.6 && dShop <= dPort) zone = "shops";
      else if (dPort <= 4.2) zone = "port";
    }
    return {
      zoom,
      zone,
      stores: s ? read(s).stores : 4,
      automatedDock: s ? read(s).lost : false,
      aiLevel: s?.city?.aiLevel ?? 0,
      strike: Boolean(s?.city?.workerStrike),
      storm: Boolean(s?.city?.closed),
    };
  }
  function togglePhoto() {
    if (disposed || restoreWalk) return;
    photoButton?.click();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    panel.stop();
    toolbar.remove();
    stops.remove();
    guardBanner.remove();
    bubbleLayer.remove();
    wardPillLayer.remove();
    stageRig.dispose();
    lots.forEach((l) => l.btn.remove());
    parent
      .querySelectorAll(".lighting,.suntime,.cinema,.walk-ui")
      .forEach((el) => el.remove());
    try {
      renderer.dispose();
    } catch {}
  }
  return {
    recall,
    capture: () => {
      if (!contextLost && !disposed) film.draw(true);
    },
    paint: (s: State, sel: number, kind: number, t: number, rise: number) => {
      if (!disposed) paint(s, sel, kind, t, rise);
    },
    isRaining: () => panel.state.rain || !!lastState?.city?.rain,
    audioContext: getAudioContext,
    interval: () => quality[panel.state.level].ms,
    pick: (x: number, y: number) =>
      dragged || performance.now() < suppressClickUntil || parent.closest(".photo")
        ? -1
        : pick(x, y),
    zoomBy,
    rotateQuarter,
    resetCamera,
    toggleBirdseye,
    focusArea,
    focusLocal,
    togglePhoto,
    cameraState: () => ({
      zoom,
      yaw,
      focus: [focus.x, focus.y, focus.z] as [number, number, number],
      contextLost,
    }),
    dispose,
  };
}
