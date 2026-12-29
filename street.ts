import {walkPose,dailyPhase,type Walk} from "./walks.ts";
import * as T from "three";
import { circuit, cycle, ease, traffic } from "./motion.ts";
import { cream, ink, coral, amber, mint } from "./models";
import { commutePose, type streetLife } from "./life";
import { isCharacterRigReady } from "./characters";
import { getShopAssetMode, isAhTangShopReady } from "./shop";
import { illumination, weather } from "./finishes";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type QueueStats = {
  crowdKind: ReturnType<typeof streetLife>["crowdKind"];
  totalCustomers: number;
  shopQueues: [number, number, number, number];
  stallCustomers: number;
  workerCountInQueue: number;
  basketResidentCountInQueue: number;
};

declare global {
  interface Window {
    __PORTSIM_QUEUE_STATS__?: QueueStats;
  }
}

const queueStats: QueueStats = {
  crowdKind: "workers",
  totalCustomers: 0,
  shopQueues: [0, 0, 0, 0],
  stallCustomers: 0,
  workerCountInQueue: 0,
  basketResidentCountInQueue: 0,
};
if (typeof window !== "undefined") window.__PORTSIM_QUEUE_STATS__ = queueStats;

const palette = [
  0xf86245, 0x6b7fd4, 0x2a8fa4, 0x164564, 0xf8ecd4, 0xb64f6f, 0x498c64,
  0xebb983,
];
const skin = [0xf9bb86, 0xcf885e, 0xffd7ac, 0x98553a];
const rubber = 0x222838;
// Each animated part writes into one of a few shared GPU buffers.
export function street(scene: T.Object3D) {
  const basic = new T.MeshStandardMaterial({ roughness: 0.42, metalness: 0.08 });
  basic.customProgramCacheKey = () => "street-pbr-v3";
  basic.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vStW;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vStW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float lamps, dusk, cool, cityMap;
 uniform vec4 bouncePose;
 uniform sampler2D harborBounce;
 varying vec3 vStW;
 ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `vec4 stSp;
 if(cityMap>0.5){
   vec2 bd=vStW.xz-bouncePose.xy;
   vec2 sbu=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float sbM=1.-smoothstep(.44,.50,max(abs(sbu.x-.5),abs(sbu.y-.5)));
   stSp=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,sbu),sbM);
 }else{
   stSp=texture2D(harborBounce,vStW.xz/32.+.5);
 }
 float stG=exp(-.95*max(vStW.y,0.));
 outgoingLight*=mix(1.,stSp.a,stG*0.42);
 outgoingLight+=stSp.rgb*diffuseColor.rgb*stG*(0.14-0.10*dusk);
 outgoingLight+=mix(vec3(1.,.48,.14),vec3(.6,.86,1.),cool*.45)*lamps*0.24*exp(-1.3*max(vStW.y,0.))*(diffuseColor.rgb+0.12);
 #include <opaque_fragment>`,
      );
  };
  const lit = new T.MeshBasicMaterial();
  const batches = [
    new T.InstancedMesh(new T.BoxGeometry(), basic, 3600),
    new T.InstancedMesh(new T.SphereGeometry(0.5, 10, 8), basic, 1100),
    new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 12), basic, 1400),
    new T.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.18), basic, 1200),
    new T.InstancedMesh(new T.BoxGeometry(), lit, 480),
  ];
  batches.forEach((m, k) => {
    m.frustumCulled = false;
    m.castShadow = k !== 4;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  });
  // Additive ground-projected headlight fans & brake glows for night/dusk traffic.
  const beamGeo = new T.PlaneGeometry(1, 1);
  beamGeo.rotateX(-Math.PI / 2);
  const beamGlow = { value: 0 };
  const headlightMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { glow: beamGlow },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float glow;
 void main(){
 float u=v.x;
 float y=(v.y-.5)*2.;
 float spread=.28+u*.52;
 float pair=exp(-pow((abs(y)-spread*.48)/(.18+.26*u),2.));
 float body=exp(-pow(y/spread,2.))*.58;
 float along=smoothstep(0.,.07,u)*pow(1.-u,1.45);
 float a=(pair+body)*along*glow*.44;
 vec3 col=mix(vec3(1.,.86,.56),vec3(1.,.66,.30),u*.6);
 gl_FragColor=vec4(col*a,1.);}`,
  });
  const brakeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { glow: beamGlow },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float glow;
 void main(){
 vec2 c=(v-.5)*vec2(1.4,1.9);
 float a=exp(-dot(c,c)*3.8)*(glow*.85+.25);
 gl_FragColor=vec4(vec3(1.,.18,.08)*a,1.);}`,
  });
  const headlightMesh = new T.InstancedMesh(beamGeo, headlightMat, 12);
  const brakeMesh = new T.InstancedMesh(beamGeo, brakeMat, 12);
  [headlightMesh, brakeMesh].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  });
  // Colorful dome umbrellas automatically opened by pedestrians in coastal drizzle.
  const umbrellaGeo = new T.SphereGeometry(
    0.165,
    12,
    6,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52,
  );
  const umbrellaColors = [
    coral,
    amber,
    mint,
    0x5a8cd8,
    0xe37da3,
    0x7ec278,
    cream,
  ];
  const umbrellas = new T.InstancedMesh(
    umbrellaGeo,
    new T.MeshStandardMaterial({ roughness: 0.32, side: T.DoubleSide }),
    72,
  );
  umbrellas.frustumCulled = false;
  umbrellas.castShadow = true;
  umbrellas.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(umbrellas);
  const origin = new T.Object3D(),
    local = new T.Object3D(),
    color = new T.Color();
  function place(x: number, y: number, z: number, heading: number, scale = 1) {
    origin.position.set(x, y, z);
    origin.rotation.y = -heading;
    origin.scale.setScalar(scale);
    origin.updateMatrix();
  }
  function part(
    k: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    rz = 0,
    rx = 0,
    ry = 0,
  ) {
    const batch = batches[k],
      i = batch.count;
    if (i >= batch.instanceMatrix.count) return;
    batch.count = i + 1;
    local.position.set(x, y, z);
    local.rotation.set(rx, ry, rz, "YXZ");
    local.scale.set(w, h, d);
    local.updateMatrix();
    batch.setMatrixAt(i, local.matrix.premultiply(origin.matrix));
    batch.setColorAt(i, color.setHex(c));
  }
  let isBirdseye = false;
  let lastBirdseyeT = -10;
  let lastBirdseyeKey = "";
  function walker(
    i: number,
    dist: number,
    stride: number,
    energy: number,
    t: number,
    worker = false,
    rain = 0,
    kit = -1,
    role: "" | "dock_lead" | "dock" | "basket" | "child" | "group" | "resident" = "",
    headYaw = 0,
  ) {
    const gait = (dist * 2 * Math.PI) / stride,
      swing = Math.cos(gait) * energy;
    const isDockRole = role === "dock" || role === "dock_lead";
    const marketPalette = [0x3d9a7c, 0xde5c4b, 0xf6efe0, 0x4b84ad, 0xb86588];
    const shirt =
      kit >= 0
        ? [0xed7723, 0xd94838, 0x12999a, 0x657894, 0x236aa0, 0xffbb14, 0x82466f, 0x577461][kit]
        : isDockRole
          ? 0x183049
          : role === "basket" || role === "child"
            ? marketPalette[i % marketPalette.length]
            : role === "group"
              ? [0x3d8a86, 0x52968e, 0xe8d9be][i % 3]
              : worker
                ? amber
                : palette[i % 8];
    const pants = isDockRole ? 0x1b3047 : i % 3 ? 0x25445b : 0x674e41;
    const hip = 0.146 + 0.009 * Math.cos(2 * gait) * energy;
    const head = hip + 0.166 + 0.002 * Math.sin(t * 2 + i);
    const hair = [0x342633, 0x76452e, 0x272e3a, 0x563e33][i % 4],
      face = skin[(i * 7 + Math.floor(i / 7)) % 4];
    part(3, 0.004, hip + 0.061, 0, 0.081, 0.134, 0.109, shirt, -0.065 * energy);
    part(1, 0.012, head, 0, 0.103, 0.11, 0.103, face, 0, 0, headYaw);
    part(1, 0.003, head + 0.031, 0, 0.117, 0.068, 0.111, hair, 0, 0, headYaw);
    if (!isBirdseye) {
      for (const side of [-1, 1])
        part(
          0,
          0.012 + Math.cos(headYaw) * 0.046 + Math.sin(headYaw) * side * 0.021,
          head + 0.007,
          -Math.sin(headYaw) * 0.046 + Math.cos(headYaw) * side * 0.021,
          0.011,
          0.012,
          0.009,
          0x412826,
          0,
          0,
          headYaw,
        );
    }
    if (kit >= 0) {
      const helmet = kit === 0 || kit === 2 || kit === 4;
      if (helmet) {
        const hat = kit === 2 ? cream : amber;
        part(1, 0.003, head + 0.048, 0, 0.132, 0.093, 0.136, hat);
        part(2, 0.017, head + 0.028, 0, 0.15, 0.015, 0.145, hat);
        part(0, 0.022, head + 0.081, 0, 0.067, 0.016, 0.014, cream);
        part(0, 0, hip + 0.043, 0, 0.089, 0.018, 0.118, 0xffed98);
        for (const side of [-1, 1])
          part(0, 0.044, hip + 0.082, side * 0.029, 0.009, 0.081, 0.014, cream);
        part(0, -0.046, hip + 0.085, 0, 0.026, 0.055, 0.088, ink);
      } else if (kit === 1 || kit === 6) {
        part(1, -0.043, head + 0.048, 0, 0.085, 0.077, 0.092, kit === 1 ? 0x452322 : 0x919088);
        part(0, 0.048, hip + 0.051, 0, 0.013, 0.119, 0.094, cream);
        part(0, 0.058, hip + 0.026, 0, 0.009, 0.034, 0.065, coral);
        part(2, 0, head + 0.031, 0, 0.123, 0.021, 0.12, kit === 1 ? coral : cream);
      } else if (kit === 5) {
        part(3, -0.05, hip + 0.057, 0, 0.062, 0.1, 0.095, coral);
        for (const side of [-1, 1])
          part(1, -0.02, head + 0.031, 0.058 * side, 0.063, 0.064, 0.063, hair);
      } else {
        part(1, 0, head + 0.035, 0, 0.12, 0.068, 0.115, kit === 7 ? 0xb5b0aa : 0x344656);
        part(0, 0.06, head + 0.003, 0, 0.012, 0.012, 0.086, ink);
      }
    } else if (isDockRole) {
      // Harbor-navy night-shift worker: hi-vis reflective bands + glossy safety-yellow hard hat
      part(0, 0, hip + 0.048, 0, 0.091, 0.02, 0.122, 0xfff08a);
      for (const side of [-1, 1])
        part(0, 0.043, hip + 0.082, side * 0.029, 0.011, 0.081, 0.016, cream);
      if (role === "dock_lead") {
        // Lead worker tucks yellow helmet under arm and carries kraft bunny-bun bag
        part(1, 0.015, hip + 0.022, -0.084, 0.092, 0.082, 0.092, 0xffc400);
        part(3, 0.064, hip + 0.016, 0.062, 0.068, 0.094, 0.052, 0xc89a64);
        part(0, 0.098, hip + 0.02, 0.062, 0.012, 0.042, 0.026, cream);
      } else {
        part(1, 0.003, head + 0.049, 0, 0.138, 0.094, 0.14, 0xffc400);
        part(2, 0.018, head + 0.029, 0, 0.158, 0.015, 0.152, 0xffc400);
        part(0, -0.049, hip + 0.062, 0, 0.032, 0.064, 0.09, ink);
      }
    } else if (role === "basket") {
      // Market resident: ZERO yellow headgear (hair bun or mint/coral cloth headscarf)
      if (i % 2 === 0) {
        part(1, -0.036, head + 0.048, 0, 0.072, 0.068, 0.072, hair);
      } else {
        const scarf = i % 4 === 1 ? 0x36967c : 0xd9564a;
        part(1, -0.004, head + 0.042, 0, 0.124, 0.064, 0.122, scarf);
        part(1, -0.058, head + 0.024, 0, 0.046, 0.042, 0.054, scarf);
      }
      // Enlarged walnut/bamboo market basket clearly offset outward with vivid produce
      part(3, 0.026, hip + 0.005, 0.135, 0.128, 0.102, 0.094, 0xba7838);
      part(0, 0.026, hip + 0.071, 0.135, 0.016, 0.058, 0.094, 0x63391e);
      part(1, 0.008, hip + 0.061, 0.127, 0.068, 0.054, 0.052, 0x2eb84a);
      part(1, 0.054, hip + 0.061, 0.143, 0.052, 0.048, 0.048, 0xe8382e);
      part(1, 0.024, hip + 0.065, 0.153, 0.042, 0.046, 0.038, 0xfaf4e6);
      if (i % 2 === 1) {
        // Upright two-wheeled rolling grocery cart (买菜小拉车)
        part(3, -0.055, hip - 0.01, -0.135, 0.115, 0.19, 0.105, 0xd94e48);
        part(0, -0.055, hip + 0.11, -0.135, 0.016, 0.08, 0.085, 0xd8dee4);
        part(1, -0.055, hip + 0.10, -0.135, 0.075, 0.065, 0.065, 0x28c848);
      } else {
        // Secondary mint-cream cloth tote on left hand
        part(3, 0.02, hip - 0.026, -0.102, 0.082, 0.092, 0.058, 0x72cbb7);
        part(0, 0.02, hip + 0.034, -0.102, 0.012, 0.036, 0.048, cream);
      }
    } else if (role === "child") {
      // Accompanied child with twin hair buns and coral schoolbag (03.png panel 3)
      for (const side of [-1, 1])
        part(1, -0.022, head + 0.032, 0.058 * side, 0.06, 0.062, 0.06, hair);
      part(3, -0.052, hip + 0.058, 0, 0.062, 0.1, 0.094, coral);
    } else if (role === "group") {
      // Community group-buy shopper carrying mint-teal insulated bag (zero helmet!)
      part(3, 0.024, hip - 0.02, 0.095, 0.086, 0.096, 0.064, 0x5ec4bc);
      part(0, 0.024, hip + 0.036, 0.095, 0.012, 0.036, 0.048, cream);
    } else if (role === "resident") {
      // General civilian carrying cream canvas tote
      part(3, 0.02, hip - 0.022, 0.092, 0.074, 0.088, 0.054, 0xf4ead5);
    } else if (i % 4 === 0 || worker) {
      const casualCaps = [0x4b84ad, 0x528f72, 0xc86454, 0x7c688c, 0xd8cfc0];
      const hat = worker ? 0xffc400 : casualCaps[(i + 3) % casualCaps.length];
      part(1, 0.009, head + 0.044, 0, 0.128, 0.058, 0.126, hat);
      part(0, 0.065, head + 0.032, 0, 0.077, 0.012, 0.113, hat);
    } else if (i % 3 === 0)
      part(1, -0.049, head + 0.006, 0, 0.057, 0.086, 0.067, hair);
    else if (i % 5 === 0)
      part(0, 0.061, head + 0.008, 0, 0.012, 0.021, 0.081, ink);
    if (!role && kit < 0) {
      if (worker) {
        part(0, 0.002, hip + 0.043, 0, 0.088, 0.018, 0.118, cream);
      } else if (i % 2) {
        part(0, -0.054, hip + 0.062, 0, 0.049, 0.097, 0.091, palette[(i + 2) % 8]);
        part(0, -0.08, hip + 0.043, 0, 0.016, 0.045, 0.07, ink);
      }
    }
    for (const side of [-1, 1]) {
      const phase = cycle(gait / (2 * Math.PI) + (side === 1 ? 0 : 0.5), 1);
      // The planted foot travels backwards by exactly half a stride in body space.
      const u = phase * 2,
        lift = u > 1 ? Math.sin(Math.PI * (u - 1)) : 0;
      const ankleX =
        (u < 1 ? 0.5 - u : ease(u, 1, 2) - 0.5) * stride * 0.5 * energy;
      const ankleY = 0.019 + 0.038 * lift * energy;
      const reach = Math.hypot(ankleX, hip - ankleY);
      const bend = Math.sqrt(Math.max(0, 0.074 ** 2 - (reach * 0.5) ** 2));
      const kneeX = ankleX * 0.5 + (bend * (hip - ankleY)) / reach,
        kneeY = (ankleY + hip) * 0.5 + (bend * ankleX) / reach;
      const z = side * 0.028;
      part(
        2,
        kneeX * 0.5,
        (hip + kneeY) * 0.5,
        z,
        0.041,
        0.083,
        0.044,
        pants,
        Math.atan2(kneeX, hip - kneeY),
      );
      part(
        2,
        (kneeX + ankleX) * 0.5,
        (kneeY + ankleY) * 0.5,
        z,
        0.036,
        0.083,
        0.038,
        pants,
        Math.atan2(ankleX - kneeX, kneeY - ankleY),
      );
      if (!isBirdseye)
        part(
          3,
          ankleX + 0.011,
          ankleY - 0.006,
          z,
          0.064,
          0.026,
          0.044,
          i % 3 ? cream : rubber,
          -lift * 0.24,
        );
      const arm = -side * swing * 0.047;
      part(
        2,
        arm * 0.5,
        hip + 0.068,
        side * 0.067,
        0.034,
        0.085,
        0.034,
        shirt,
        Math.atan2(arm, 0.071),
      );
      part(
        1,
        arm + 0.014,
        hip + 0.012 + Math.abs(arm) * 0.33,
        side * 0.066,
        0.034,
        0.064,
        0.036,
        face,
        0.39,
      );
      if (kit<0 && i % 5 === 2 && side === 1)
        part(
          0,
          arm + 0.02,
          hip - 0.034,
          side * 0.079,
          0.076,
          0.067,
          0.044,
          0x7a543e,
        );
    }
    if (!worker && rain > 0.15) {
      const open = Math.min(1, (rain - 0.15) / 0.35);
      // Thin dark umbrella shaft held near the pedestrian's shoulder.
      part(0, 0.035, hip + 0.19, 0.062, 0.012, 0.25 * open, 0.012, ink);
      local.position.set(0.035, hip + 0.28 * open, 0.062);
      local.rotation.set(0.14, 0, -0.09);
      local.scale.setScalar(0.35 + 0.65 * open);
      local.updateMatrix();
      const idx = umbrellas.count++;
      if (idx < 72) {
        umbrellas.setMatrixAt(idx, local.matrix.premultiply(origin.matrix));
        umbrellas.setColorAt(
          idx,
          color.setHex(umbrellaColors[i % umbrellaColors.length]),
        );
      }
    }
  }
  function vehicle(
    t: number,
    i: number,
    night: number,
    lead?: { x: number; z: number },
  ) {
    const tr = traffic(t, i);
    const { x, z, angle, turn, distance } = tr;
    let braking = tr.braking;
    if (lead) {
      const fx = Math.cos(angle), fz = Math.sin(angle);
      const dx = lead.x - x, dz = lead.z - z;
      const ahead = dx * fx + dz * fz;
      const lat = Math.abs(-dx * fz + dz * fx);
      if (ahead > 0.15 && ahead < 0.98 && lat < 0.48) braking = true;
    }
    const bus = i === 1 || i === 9,
      van = i === 3 || i === 6 || i === 10,
      taxi = i === 0 || i === 8;
    const len = bus ? 1.09 : van ? 0.83 : 0.691,
      width = bus || van ? 0.319 : 0.293,
      c = taxi
        ? amber
        : [coral, mint, cream, 0x3185a2, 0x8cb652, coral, amber, 0x72b9cb][
            i % 8
          ];
    place(x, -0.034, z, angle);
    const hdVeh = getShopAssetMode() === "hd";
    part(3, 0, 0.137, 0, len, 0.162, width, c);
    part(0, 0, 0.062, 0, len * 0.89, 0.04, width * 0.87, ink);
    if (bus) {
      part(3, 0, 0.28, 0, len * 0.98, 0.177, width * 0.98, ink);
      part(3, 0, 0.384, 0, len, 0.062, width, cream);
      part(0, -0.14, 0.428, 0, 0.32, 0.041, 0.22, 0xadbeb6);
      for (const side of [-1, 1])
        for (let j = 0; j < 6; j++) {
          part(
            4,
            -0.421 + j * 0.169,
            0.283,
            side * width * 0.49,
            0.14,
            0.105,
            0.01,
            night > 0.4 ? 0xffcf83 : 0x6c9da3,
          );
        }
      part(4, len * 0.491, 0.335, 0, 0.012, 0.04, 0.19, amber);
      if (hdVeh) {
        // Two-tone coastal livery beltline, angled windshield, wing mirrors, bumper & rear engine louver slats.
        for (const side of [-1, 1]) {
          part(0, 0, 0.168, side * (width * 0.502), len * 0.94, 0.032, 0.008, cream);
          part(3, len * 0.43, 0.255, side * (width * 0.57), 0.046, 0.062, 0.038, ink);
          part(0, len * 0.43, 0.265, side * (width * 0.525), 0.055, 0.014, 0.075, ink);
        }
        part(3, len * 0.486, 0.278, 0, 0.048, 0.156, width * 0.92, night > 0.4 ? 0xffe4aa : 0x5c8c96, 0.10);
        part(0, len * 0.504, 0.092, 0, 0.022, 0.038, width * 0.96, 0xcad6d2);
        part(0, -len * 0.504, 0.092, 0, 0.022, 0.038, width * 0.96, 0xcad6d2);
        for (let lv = 0; lv < 3; lv++)
          part(0, -len * 0.501, 0.16 + lv * 0.024, 0, 0.012, 0.011, width * 0.62, 0x202d38);
      }
    } else if (van) {
      part(3, -0.144, 0.281, 0, 0.52, 0.324, width, cream);
      part(3, 0.249, 0.246, 0, 0.24, 0.148, width * 0.93, ink, hdVeh ? -0.14 : 0);
      part(0, 0.242, 0.333, 0, 0.252, 0.033, width, c);
      for (const side of [-1, 1]) {
        part(0, -0.145, 0.27, side * width * 0.5, 0.486, 0.043, 0.01, c);
        part(0, -0.209, 0.33, side * width * 0.5, 0.113, 0.058, 0.012, coral);
        if (hdVeh) {
          // Wing mirrors, sliding-door rail & handle
          part(3, 0.29, 0.232, side * (width * 0.555), 0.048, 0.036, 0.046, ink);
          part(0, -0.09, 0.185, side * (width * 0.505), 0.34, 0.012, 0.01, ink);
          part(0, 0.04, 0.17, side * (width * 0.508), 0.046, 0.016, 0.012, cream);
        }
      }
      if (hdVeh) {
        // Rear double-door seam, step bumper & front trim
        part(0, -0.408, 0.255, 0, 0.012, 0.27, 0.012, ink);
        part(0, -len * 0.502, 0.09, 0, 0.032, 0.032, width * 0.94, 0xcad6d2);
        part(0, len * 0.502, 0.09, 0, 0.022, 0.032, width * 0.92, 0xcad6d2);
      }
    } else {
      if (hdVeh) {
        // Sloped die-cast sedan/taxi greenhouse + windshield + rear fastback glass
        part(3, -0.025, 0.234, 0, 0.38, 0.148, width * 0.89, ink);
        part(3, 0.155, 0.232, 0, 0.145, 0.132, width * 0.85, night > 0.4 ? 0x6f8fa2 : 0x567e8a, -0.46);
        part(3, -0.205, 0.232, 0, 0.14, 0.132, width * 0.84, 0x3b5968, 0.48);
        part(3, -0.026, 0.304, 0, 0.33, 0.042, width * 0.87, c);
        part(0, len * 0.502, 0.115, 0, 0.016, 0.022, width * 0.72, 0xcad6d2);
        part(0, len * 0.503, 0.088, 0, 0.018, 0.028, width * 0.92, 0xcad6d2);
        part(0, -len * 0.503, 0.088, 0, 0.018, 0.028, width * 0.92, 0xcad6d2);
      } else {
        part(3, -0.025, 0.236, 0, 0.419, 0.157, width * 0.9, ink);
        part(3, -0.026, 0.306, 0, 0.349, 0.039, width * 0.89, c);
      }
      for (const side of [-1, 1]) {
        part(0, -0.024, 0.252, side * 0.132, 0.023, 0.122, 0.01, c);
        part(0, 0.151, 0.237, side * 0.158, 0.053, 0.028, 0.042, c);
        part(0, 0, 0.163, side * 0.147, 0.56, 0.025, 0.005, taxi ? ink : cream);
        if (hdVeh) {
          for (const axle of [-1, 1])
            part(2, axle * len * 0.312, 0.105, side * width * 0.455, 0.165, 0.034, 0.165, ink, 0, Math.PI / 2);
        }
      }
      if (taxi) {
        part(4, 0, 0.352, 0, 0.085, 0.05, 0.119, 0xffcf41);
        if (hdVeh) {
          for (const side of [-1, 1])
            part(0, 0, 0.352, side * 0.064, 0.072, 0.046, 0.014, ink);
        }
      }
    }
    for (const side of [-1, 1]) {
      part(
        4,
        len * 0.499,
        0.15,
        side * 0.096,
        0.019,
        0.042,
        0.077,
        night > 0.4 ? 0xffe69f : 0xfff8db,
      );
      part(
        4,
        -len * 0.499,
        0.152,
        side * 0.097,
        0.019,
        braking ? 0.068 : 0.037,
        0.075,
        braking ? 0xff3010 : 0x9c3028,
      );
      for (const axle of [-1, 1]) {
        const steer = axle > 0 ? -turn * 0.31 : 0;
        part(
          2,
          axle * len * 0.312,
          0.074,
          side * width * 0.46,
          0.145,
          0.049,
          0.145,
          rubber,
          0,
          Math.PI / 2,
          steer,
        );
        if (!isBirdseye) {
          part(
            2,
            axle * len * 0.312,
            0.074,
            side * (width * 0.46 + 0.026),
            0.086,
            0.012,
            0.086,
            0xc4d1ca,
            0,
            Math.PI / 2,
            steer,
          );
          part(
            0,
            axle * len * 0.312,
            0.074,
            side * (width * 0.46 + 0.034),
            0.074,
            0.014,
            0.01,
            ink,
            -distance / 0.074,
            0,
            steer,
          );
          part(
            0,
            axle * len * 0.312,
            0.074,
            side * (width * 0.46 + 0.034),
            0.074,
            0.014,
            0.01,
            ink,
            -distance / 0.074 + Math.PI / 2,
            0,
            steer,
          );
        }
        part(
          2,
          axle * len * 0.312,
          0.074,
          side * (width * 0.46 + 0.036),
          0.024,
          0.012,
          0.024,
          amber,
          0,
          Math.PI / 2,
          steer,
        );
      }
    }
    if (turn && cycle(t, 0.56) < 0.28)
      part(4, len * 0.502, 0.172, width * 0.421, 0.018, 0.047, 0.047, 0xffb419);
    part(0, len * 0.501, 0.109, 0, 0.009, 0.046, 0.103, ink);
    part(0, -len * 0.501, 0.12, 0, 0.012, 0.035, 0.089, cream);
    if (night > 0.24) {
      local.position.set(len * 0.5 + 0.78, 0.022, 0);
      local.rotation.set(0, 0, 0);
      local.scale.set(1.55, 1, 0.82);
      local.updateMatrix();
      headlightMesh.setMatrixAt(
        headlightMesh.count++,
        local.matrix.premultiply(origin.matrix),
      );
    }
    if (braking) {
      local.position.set(-len * 0.5 - 0.16, 0.022, 0);
      local.rotation.set(0, 0, 0);
      local.scale.set(0.56, 1, 0.54);
      local.updateMatrix();
      brakeMesh.setMatrixAt(
        brakeMesh.count++,
        local.matrix.premultiply(origin.matrix),
      );
    }
  }
  const placards:T.Mesh[][]=[]
  function makeSigns(){
    const face=new T.PlaneGeometry(.449,.156)
    for(const slogans of [["我要转岗","保住工作","公开招工"],["守住小店","分享收益","还我客流"],["独立审计","公开记录","人工复核"]]){
      placards.push(slogans.map(s=>{
        const cv=document.createElement("canvas")
        cv.width=384;cv.height=128
        const ctx=cv.getContext("2d")!
        ctx.fillStyle="#fff2ca";ctx.fillRect(0,0,384,128)
        ctx.fillStyle="#7d291d";ctx.font="bold 80px sans-serif";ctx.textAlign="center";ctx.fillText(s,192,92)
        const texture=new T.CanvasTexture(cv)
        texture.colorSpace=T.SRGBColorSpace
        const sign=new T.Mesh(face,new T.MeshBasicMaterial({map:texture}))
        sign.visible=false
        scene.add(sign)
        return sign
      }))
    }
  }
  // Shared walking skeleton, with a personal costume and hand props.
  function resident(w: Walk, phase: number, t: number, following: boolean) {
    const a = walkPose(w, phase);
    const march = w.mode === "strike" && phase > 0.025 && phase < 0.975;
    const moving = w.mode === "move";
    const [hx, hz] = moving ? w.points.at(-1)! : w.points[0];
    const tint = [0xffa435, 0xdf503f, 0x158f9b][w.who];
    // Entry portico, glazed transom, mail slot and a lamp on the home frontage.
    place(hx, 0.062, hz - 0.21, 0);
    part(0, 0, 0.255, 0, 0.39, 0.51, 0.09, ink);
    part(0, 0, 0.22, 0.05, 0.276, 0.435, 0.024, tint);
    part(4, 0, 0.34, 0.068, 0.2, 0.13, 0.01, 0xffda86);
    part(0, 0, 0.34, 0.079, 0.014, 0.14, 0.01, cream);
    part(0, 0, 0.21, 0.072, 0.122, 0.025, 0.014, ink);
    part(1, 0.102, 0.16, 0.079, 0.03, 0.03, 0.03, amber);
    part(0, 0, 0.495, 0.055, 0.46, 0.048, 0.23, cream);
    part(4, -0.219, 0.41, 0.085, 0.056, 0.091, 0.059, 0xffc050);
    if (w.mode === "search") {
      place(-1.43, 0.069, 5.38, 0);
      part(0, 0, 0.27, 0, 0.53, 0.38, 0.045, 0x975a32);
      for (const side of [-1, 1]) {
        part(0, 0.21 * side, 0.19, 0, 0.036, 0.38, 0.05, ink);
        part(
          0,
          0.108 * side,
          0.27,
          0.026,
          0.17,
          0.23,
          0.012,
          cream,
          0.065 * side,
        );
        for (let j = 0; j < 4; j++)
          part(
            0,
            0.108 * side,
            0.34 - j * 0.041,
            0.035,
            0.11,
            0.012,
            0.005,
            j ? ink : coral,
          );
      }
    }
    const ratio = 1.12;
    place(a.x, 0.067, a.z, a.angle, ratio);
    const energy = a.moving ? 1 : 0;
    if (!isCharacterRigReady()) {
      walker(101 + w.who * 2, a.dist, 0.242 * ratio, energy, t, false, 0, w.kit);
    }
    if (moving) {
      part(0, 0.127, 0.214, 0, 0.166, 0.143, 0.17, 0xcf8b53);
      part(0, 0.128, 0.222, 0, 0.171, 0.136, 0.035, 0xffdb98);
      part(0, 0.144, 0.233, 0.087, 0.053, 0.036, 0.007, cream);
    } else if (w.who === 1 && !march) {
      for (let j = 0; j < 2; j++)
        part(
          2,
          0.09,
          0.177 + j * 0.046,
          0.086,
          0.125,
          0.044,
          0.125,
          j ? 0xffd38b : 0xd18f45,
        );
      part(2, 0.09, 0.25, 0.086, 0.135, 0.014, 0.135, 0xffdf9c);
    } else if ((w.kit === 2 || w.kit === 4) && !march) {
      part(
        3,
        0.026,
        0.092,
        0.102,
        0.117,
        0.085,
        0.048,
        w.kit === 2 ? amber : coral,
      );
      part(0, 0.019, 0.15, 0.101, 0.06, 0.02, 0.02, ink);
    }
    if (following) {
      // A small brass locator under the subject, clear of faces and props.
      for (let j = 0; j < 16; j++) {
        const angle = (Math.PI * j) / 8;
        part(
          4,
          Math.cos(angle) * 0.168,
          0.009,
          Math.sin(angle) * 0.168,
          0.054,
          0.006,
          0.013,
          0xffde80,
          0,
          0,
          -angle - Math.PI / 2,
        );
      }
    }
    if (march) {
      for (let j = 0; j < 6; j++) {
        const x = a.x - 0.355 * j;
        if(x< -7.78)continue;
        if (j) {
          place(x, 0.068, a.z - 0.046 * (j % 2), a.returning ? Math.PI : 0, 1);
          walker(26 + j, a.dist, 0.242, energy, t, false);
        }
        if (j % 2 === 0) {
          const y = 0.735 + 0.013 * Math.sin(a.dist * 19 + j);
          place(x, 0.065, a.z + 0.09, 0);
          part(0, 0.054, y * 0.6, 0, 0.018, y * 0.85, 0.018, 0x855839);
          part(0, 0.054, y, 0, 0.49, 0.197, 0.032, tint);
          part(0, 0.054, y, 0.018, 0.45, 0.157, 0.01, cream);
          for (let k = -1; k <= 1; k++)
            part(0, 0.054 + k * 0.125, y, 0.026, 0.08, 0.09, 0.009, tint);
          const sign = placards[w.who][j / 2];
          sign.visible = true;
          sign.position.set(x + 0.054, y + 0.065, a.z + 0.122);
        }
      }
    } else if (
      (!a.moving && phase < 0.03) ||
      moving ||
      (w.who === 0 && a.returning && w.kit === 4)
    ) {
      const size = w.who === 0 ? 0.73 : 0.97;
      const dir = a.moving ? Math.cos(a.angle) : 1;
      place(
        a.x - 0.27 * dir,
        0.067,
        a.z - (a.moving ? Math.sin(a.angle) * 0.27 : 0),
        a.angle,
        size,
      );
      walker(113 + w.who, a.dist, 0.235 * size, energy, t, false, 0, 5 + w.who);
    }
  }

  return (
    t: number,
    night: number,
    rain: number,
    life: ReturnType<typeof streetLife>,
    cast: Walk[] = [],
    hour = 8,
    phase?: number,
    zoom = 1,
  ) => {
    isBirdseye = zoom < 0.62 && phase === undefined;
    if (isBirdseye) {
      const bKey = `${life.stores}|${life.customers}|${life.workers}|${life.lost ? 1 : 0}|${life.crowdKind}|${Math.round(hour * 4)}|${Math.round(rain * 10)}|${cast.length}`;
      if (bKey === lastBirdseyeKey && Math.abs(t - lastBirdseyeT) < 0.048) {
        return;
      }
      lastBirdseyeKey = bKey;
      lastBirdseyeT = t;
    } else {
      lastBirdseyeKey = "";
    }
    if (!placards.length && cast.some((w) => w.mode === "strike")) makeSigns();
    for (const group of placards)
      for (const sign of group) sign.visible = false;

    batches.forEach((m) => (m.count = 0));
    headlightMesh.count = 0;
    brakeMesh.count = 0;
    umbrellas.count = 0;
    beamGlow.value = Math.min(1, Math.max(0, (night - 0.24) * 1.15));
    const lead = phase !== undefined ? walkPose(cast[0], phase) : undefined;
    const clear = (x: number, z: number) =>
      !lead ||
      Math.abs(z - lead.z) > 0.24 ||
      Math.abs(x - lead.x) > (cast[0].mode === "strike" ? 2.2 : 0.38);
    // Alternate inner and waterfront traffic, keeping a bus and cargo route at night.
    const lanes = [1, 6, 8, 3, 10, 5, 0, 9, 2, 4, 7, 11];
    for (let i = 0; i < life.cars; i++) vehicle(t, lanes[i], night, lead);
    for (let i = 0; i < life.commute; i++) {
      const a = commutePose(t, i, life.evening > life.morning);
      if (a.scale < 0.02 || !clear(a.x, a.z)) continue;
      place(a.x, 0.069, a.z, a.angle, 0.98 * a.scale);
      walker(80 + i, a.d, 0.237, 1, t, !life.lost && i % 2 === 0, rain);
    }
    for (let i = 0; i < 48; i++) {
      const block = i % 12,
        rank = Math.floor(i / 12);
      const weight = rank * 0.25 + ((block * 7) % 12) / 48;
      if (weight >= life.activity || (life.lost && rank === 3 && block !== 1))
        continue;
      const size = 0.84 + ((i * 17) % 11) * 0.026,
        speed = 0.322 + ((block * 5) % 13) * 0.014;
      const dist = speed * t + block * 1.71 + rank * 3.59;
      const { x, z, angle } = circuit(dist, 1.677, 1.677, 0.26);
      if (!clear((block % 4) * 4 - 6 + x, Math.floor(block / 4) * 4 - 4 + z))
        continue;
      place(
        (block % 4) * 4 - 6 + x,
        0.069,
        Math.floor(block / 4) * 4 - 4 + z,
        angle,
        size,
      );
      walker(i, dist, 0.242 * size, 1, t, false, rain);
    }
    for (const side of [-1, 1]) {
      place(-side * 0.97, 0.704, side * 2.33, 0);
      const stop = cycle(t, 13) < 3;
      for (const a of [-1, 1]) {
        part(
          4,
          a * 0.047,
          0.061,
          0,
          0.018,
          0.072,
          0.079,
          stop ? 0xff3825 : 0x471c18,
        );
        part(
          4,
          a * 0.047,
          -0.061,
          0,
          0.018,
          0.072,
          0.079,
          stop ? 0x143727 : 0x51ff89,
        );
      }
      const u = cycle(t, 26),
        a = ease(u, 0.12, 2.86) - ease(u, 13.12, 15.86);
      const speed = Math.abs(
        Math.sin(Math.PI * Math.min(1, Math.max(0, ((u % 13) - 0.12) / 2.74))),
      );
      place(
        -side * 0.69,
        -0.032 + 0.1 * ease(Math.abs(a - 0.5), 0.21, 0.39),
        side * 2 + (a - 0.5) * 0.97,
        Math.PI / 2 + Math.PI * (ease(u, 4, 5) - ease(u, 18, 19)),
      );
      const headYaw = speed < 0.08 ? 0.42 * Math.sin(t * 2.6 + side) : 0;
      walker(
        side + 64,
        (u > 13 ? 1 - a : a) * 0.97,
        0.237,
        speed,
        t,
        false,
        rain,
        -1,
        "",
        headYaw,
      );
    }
    // Strict closed-shop queue routing (closed shop j >= life.stores ALWAYS gets 0 customers)
    // and live-state crowd distinction (workers vs market basket residents vs group-buy shoppers).
    const stallCap = Math.max(0, life.stores - 4);
    const stallCust = Math.min(stallCap, Math.max(0, life.customers - 4));
    const streetCust = life.customers - stallCust;
    const shopQueues: [number, number, number, number] = [0, 0, 0, 0];
    let workerCountInQueue = 0;
    let basketResidentCountInQueue = 0;

    const hdCounterActive = isCharacterRigReady() && isAhTangShopReady() && life.tangOpen;
    // A pinned order slip stays on the same lintel after the shutter comes
    // down. Use the street's existing instance buffers, including reduced motion.
    if (life.prologue && isAhTangShopReady()) {
      place(-2.405, 0.785, -2.566, 0);
      part(0, 0, 0, -0.04, 0.04, 0.038, 0.15, 0x754734);
      part(0, 0, -0.048, 0.028, 0.012, 0.098, 0.012, 0x87522d);
      part(0, 0, -0.19, 0.026, 0.155, 0.215, 0.012, 0xffedbd);
      part(0, 0, -0.093, 0.036, 0.068, 0.033, 0.024, 0x804937);
      const stripe = !life.tangOpen ? coral : life.crowdKind === "workers" ? amber : mint;
      part(0, 0, -0.134, 0.034, 0.13, 0.027, 0.005, stripe);
      for (let row = 0; row < 3; row++)
        part(0, -0.01, -0.174 - row * 0.033, 0.034, 0.10, 0.009, 0.005, ink);
      if (!life.tangOpen)
        part(0, 0, -0.204, 0.04, 0.183, 0.019, 0.006, coral, 0.76);
    }
    let hdLeadSkipped = false;
    let hdExtra2Idx = 0;

    for (let i = 0; i < streetCust; i++) {
      const step = cycle(t / 5.4 + i * 0.017, 1);
      const shuffle = ease(step, 0.55, 0.78) - ease(step, 0.78, 1);
      const moving = step > 0.55;
      let x = -3.14, z = -2.38, heading = -Math.PI * 0.5, scale = 0.96, targetShop = 2;

      if (life.stores >= 4) {
        if (i < 6) {
          // Distribute front 6 evenly across j=2 (阿棠早点) and j=3 (临湾云吞)
          const side = i % 2;
          const col = Math.floor(i / 2);
          targetShop = side === 0 ? 2 : 3;
          x = (side === 0 ? -3.14 : -1.69) + col * 0.28 + 0.03 * shuffle;
          z = -2.29 + 0.016 * Math.cos(i + t);
          heading = -Math.PI * 0.5 + 0.14 * Math.sin(i + t);
        } else {
          const extra = i - 6;
          targetShop = 1;
          x = -0.34;
          z = -4.92 + extra * 0.32 + 0.03 * shuffle;
          heading = Math.PI;
        }
      } else if (life.stores === 3) {
        // Shop j=3 MUST get 0 customers! Queue stays strictly under reopened j=2 (x <= -2.38)
        if (i < 4) {
          targetShop = 2;
          x = -3.16 + i * 0.26 + 0.025 * shuffle;
          z = -2.29 + 0.015 * Math.cos(i + t);
          heading = -Math.PI * 0.5 + 0.14 * Math.sin(i + t);
        } else {
          const extra = i - 4;
          targetShop = 1;
          x = -0.34;
          z = -4.76 + extra * 0.32;
          heading = Math.PI;
        }
      } else if (life.stores === 2) {
        // Both front shops j=2 and j=3 get 0 customers! Any active customer goes to j=1 East counter
        targetShop = 1;
        x = -0.34;
        z = -4.92 + i * 0.32;
        heading = Math.PI;
      } else {
        targetShop = 0;
        x = -3.66;
        z = -4.76 + i * 0.30;
        heading = 0;
      }

      if (!clear(x, z)) continue;
      let role: "dock_lead" | "dock" | "basket" | "child" | "group" | "resident" = "resident";
      if (!life.lost && i < 4) {
        role = i === 0 ? "dock_lead" : "dock";
        workerCountInQueue++;
      } else if (life.marketOn && (life.lost || i >= 4)) {
        role = i === 2 ? "child" : "basket";
        if (role === "child") scale = 0.74;
        basketResidentCountInQueue++;
      } else if (life.groupBuyOn) {
        role = "group";
      } else {
        role = "resident";
      }

      shopQueues[targetShop]++;
      if (hdCounterActive && targetShop === 2) {
        if (!hdLeadSkipped) {
          // Lead j=2 customer is rendered by shared-skeleton characters.ts (handover pair)
          hdLeadSkipped = true;
          continue;
        }
        // Shift additional j=2 queue customers cleanly left beside the handover customer
        x = -3.00 - hdExtra2Idx * 0.25 + 0.02 * shuffle;
        hdExtra2Idx++;
      }
      place(x, 0.073, z, heading, scale);
      walker(i + 51, shuffle * 0.06, 0.23, moving ? 0.3 : 0, t, false, rain, -1, role);
    }

    // Route overflow customers to active boardwalk stalls on Lot 8 (home promenade)
    let placedStallCust = 0;
    for (let n = 0; n < stallCust; n++) {
      const sx = -6.93 + n * 0.92;
      const sz = 6.62;
      if (!clear(sx, sz)) continue;
      const role: "basket" | "group" | "resident" = life.marketOn
        ? "basket"
        : life.groupBuyOn
          ? "group"
          : "resident";
      if (role === "basket") basketResidentCountInQueue++;
      placedStallCust++;
      place(sx, 0.069, sz, -Math.PI * 0.5 + 0.12 * Math.sin(n + t), 0.96);
      walker(92 + n, 0, 0.23, 0, t, false, rain, -1, role);
    }

    queueStats.crowdKind = life.crowdKind;
    queueStats.totalCustomers = shopQueues[0] + shopQueues[1] + shopQueues[2] + shopQueues[3] + placedStallCust;
    queueStats.shopQueues = shopQueues;
    queueStats.stallCustomers = placedStallCust;
    queueStats.workerCountInQueue = workerCountInQueue;
    queueStats.basketResidentCountInQueue = basketResidentCountInQueue;
    for (let j = 0; j < life.workers; j++) {
      if (!clear(0.57 + j * 0.61, 5.53)) continue;
      place(0.57 + j * 0.61, 0.069, 5.53, 1.1 + 0.32 * Math.sin(j + t), 1.02);
      walker(61 + j, 0, 0.23, 0, t, true, rain);
    }
    for (const w of cast)
      resident(w, phase ?? dailyPhase(w, hour), t, phase !== undefined);
    batches.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    headlightMesh.instanceMatrix.needsUpdate = true;
    brakeMesh.instanceMatrix.needsUpdate = true;
    umbrellas.count = Math.min(umbrellas.count, 72);
    umbrellas.instanceMatrix.needsUpdate = true;
    if (umbrellas.instanceColor) umbrellas.instanceColor.needsUpdate = true;
  };
}
