import * as T from "three";
import { read, type State } from "./game";
import { Model, vessel, ink, amber, cream, mint, coral, glass } from "./models";
import { weather } from "./finishes";
import { getShopAssetMode, isTangDetailedActive } from "./shop";
import { createCargoShipCraft, isCraftReady } from "./craft";
import { ease, lift, shipMotion } from "./motion.ts";

export type PortStats = {
  mode: "hd" | "legacy";
  automated: boolean;
  carrierKind: "truck" | "agv" | "shuttle";
  cabOperators: number;
  cranesInstalled: number;
  shipPhase: number;
  shipX: number;
  yardBonusContainers: number;
  containers: {
    id: string;
    x: number;
    y: number;
    z: number;
    visible: boolean;
  }[];
};

declare global {
  interface Window {
    __PORTSIM_PORT_STATS__?: PortStats;
  }
}

const portStats: PortStats = {
  mode: "hd",
  automated: false,
  carrierKind: "truck",
  cabOperators: 1,
  cranesInstalled: 1,
  shipPhase: 0,
  shipX: 0,
  yardBonusContainers: 0,
  containers: [],
};
if (typeof window !== "undefined") window.__PORTSIM_PORT_STATS__ = portStats;

function makeCarrierTruck(): { group: T.Group; wheels: T.Mesh[] } {
  const m = new Model();
  // Low-bed trailer frame & bolsters
  m.part(0, 0.142, 0, 0.72, 0.048, 0.48, ink);
  for (const dx of [-0.28, 0.28])
    m.part(dx, 0.168, 0, 0.068, 0.045, 0.50, amber);
  // Forward tractor cab (+Z facing sea / quay) with windshield, roof amber beacon & bumper
  m.part(0, 0.245, 0.34, 0.34, 0.18, 0.19, coral, 1);
  m.part(0, 0.282, 0.435, 0.28, 0.095, 0.025, glass);
  m.part(0, 0.352, 0.33, 0.07, 0.048, 0.07, 0xffcf78, 12);
  m.part(0, 0.145, 0.44, 0.35, 0.04, 0.03, cream);
  // Tiny seated driver silhouette behind windshield
  m.part(0.06, 0.265, 0.38, 0.06, 0.06, 0.05, 0xffdc36, 3);
  const group = m.finish();

  const wheelGeo = new T.CylinderGeometry(0.055, 0.055, 0.045, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new T.MeshStandardMaterial({ color: 0x222838, roughness: 0.75 });
  const rimGeo = new T.BoxGeometry(0.052, 0.072, 0.016);
  const rimMat = new T.MeshStandardMaterial({ color: 0xc8d2cf, roughness: 0.35 });
  const wheels: T.Mesh[] = [];
  for (const sx of [-0.21, 0.21]) {
    for (const sz of [-0.18, 0.04, 0.32]) {
      const w = new T.Mesh(wheelGeo, wheelMat);
      w.position.set(sx, 0.105, sz);
      w.castShadow = true;
      const spoke = new T.Mesh(rimGeo, rimMat);
      w.add(spoke);
      group.add(w);
      wheels.push(w);
    }
  }
  return { group, wheels };
}

function makeCarrierAGV(): { group: T.Group; wheels: T.Mesh[] } {
  const m = new Model();
  // Sleek low-profile autonomous flatbed AGV (zero cab, zero human!)
  m.part(0, 0.142, 0, 0.70, 0.062, 0.54, 0x2a3946, 1);
  m.part(0, 0.168, 0, 0.62, 0.025, 0.48, 0x455866);
  for (const dx of [-0.26, 0.26])
    m.part(dx, 0.172, 0, 0.065, 0.036, 0.50, 0x74ceca);
  // Dual pale-cyan LED guidance bars + corner lidar domes
  for (const sz of [-0.275, 0.275]) {
    m.part(0, 0.135, sz, 0.54, 0.022, 0.018, 0x74ceca, 10);
    for (const sx of [-0.27, 0.27]) {
      m.part(sx, 0.185, sz * 0.88, 0.062, 0.045, 0.062, ink, 2);
      m.part(sx, 0.212, sz * 0.88, 0.042, 0.02, 0.042, 0x74ceca, 12);
    }
  }
  const group = m.finish();

  const wheelGeo = new T.CylinderGeometry(0.048, 0.048, 0.042, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new T.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.7 });
  const rimGeo = new T.BoxGeometry(0.048, 0.064, 0.014);
  const rimMat = new T.MeshStandardMaterial({ color: 0x74ceca, roughness: 0.35 });
  const wheels: T.Mesh[] = [];
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.18, 0.18]) {
      const w = new T.Mesh(wheelGeo, wheelMat);
      w.position.set(sx, 0.098, sz);
      w.castShadow = true;
      const spoke = new T.Mesh(rimGeo, rimMat);
      w.add(spoke);
      group.add(w);
      wheels.push(w);
    }
  }
  return { group, wheels };
}

function container(c: number) {
  const m = new Model();
  m.part(0, 0.176, 0, 0.596, 0.343, 0.451, c);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      m.part(-0.253 + i * 0.084, 0.177, side * 0.227, 0.019, 0.313, 0.014, c);
    for (const y of [0.025, 0.323])
      m.part(0, y, side * 0.227, 0.61, 0.024, 0.024, ink);
    // Crisp white shipping-code plaque stripe on upper side flank
    m.part(-0.14, 0.275, side * 0.232, 0.16, 0.032, 0.008, cream);
    // Twin vertical silver door locking bars on each end
    for (const z of [-0.12, 0.12])
      m.part(side * 0.299, 0.179, z, 0.013, 0.297, 0.02, cream);
    for (const z of [-0.06, 0.06])
      m.part(side * 0.304, 0.179, z, 0.010, 0.285, 0.010, 0xcad6d2);
    // Dark steel corner twist-lock castings
    for (const cx of [-0.298, 0.298]) {
      for (const cy of [0.022, 0.334]) {
        m.part(cx, cy, side * 0.225, 0.034, 0.034, 0.034, 0x202b36);
      }
    }
  }
  return m.finish();
}
function gantry(scene: T.Object3D, index: number) {
  const x = 1.32 + index * 1.32;
  const spreader = new Model(),
    trolley = new Model();
  trolley.part(0, 0, 0, 0.43, 0.17, 0.31, ink);
  trolley.part(0, -0.072, 0, 0.45, 0.055, 0.33, amber);
  for (const sx of [-0.16, 0.16])
    trolley.part(sx, 0.095, 0, 0.08, 0.06, 0.12, 0x8ea0ab, 2, 0, 0, Math.PI / 2);
  spreader.part(0, 0.044, 0, 0.6, 0.083, 0.423, amber);
  for (const side of [-1, 1]) {
    spreader.part(side * 0.272, 0.017, 0, 0.052, 0.08, 0.468, ink);
    spreader.part(side * 0.212, 0.093, 0, 0.049, 0.058, 0.34, cream);
    // Corner twist-lock flippers
    for (const sz of [-0.20, 0.20])
      spreader.part(side * 0.272, -0.025, sz, 0.038, 0.035, 0.038, ink);
  }
  const hoist = spreader.finish(),
    cart = trolley.finish(),
    inbound = container(index ? mint : coral),
    outbound = container(index ? coral : amber);
  const cable = new Model();
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      cable.part(dx * 0.163, 0.5, dz * 0.109, 0.016, 1, 0.016, ink);
  const carrier = new Model();
  carrier.part(0, 0.148, 0, 0.71, 0.052, 0.5, ink);
  for (const dx of [-0.28, 0.28])
    carrier.part(dx, 0.16, 0, 0.083, 0.066, 0.52, amber);
  const shuttle = carrier.finish();
  const mannedCarrier = makeCarrierTruck();
  const agvCarrier = makeCarrierAGV();
  const rollers = new Model();
  for (let j = 0; j < 12; j++)
    rollers.part(
      x,
      0.137,
      4.33 + j * 0.1,
      0.064,
      0.73,
      0.064,
      ink,
      2,
      0,
      0,
      Math.PI / 2,
    );
  const track = rollers.finish();
  const agvTrackM = new Model();
  for (const dx of [-0.30, 0.30])
    agvTrackM.part(x + dx, 0.070, 4.89, 0.032, 0.014, 1.18, 0x74ceca, 10);
  for (let j = 0; j < 6; j++)
    agvTrackM.part(x, 0.068, 4.44 + j * 0.18, 0.38, 0.010, 0.045, 0x74ceca, 10);
  const agvGuide = agvTrackM.finish();
  scene.add(track, agvGuide);
  const lines = cable.finish();
  scene.add(shuttle, mannedCarrier.group, agvCarrier.group);
  scene.add(hoist, cart, lines, inbound, outbound);
  return (
    ship: ReturnType<typeof shipMotion>,
    installed: boolean,
    running: boolean,
    odd: boolean,
    automated: boolean,
    hdMode: boolean,
  ) => {
    const arriving = odd ? outbound : inbound,
      departing = odd ? inbound : outbound;
    const p = ship.phase;
    const transfer = 5.21 - 0.64 * ease(p, 26, 31);
    const shuttleZ = p < 26 ? 4.57 + 0.64 * ease(p, 1, 7) : transfer;
    const useAgv = hdMode && automated;
    const useTruck = hdMode && !automated;
    track.visible = running && !useAgv;
    agvGuide.visible = running && useAgv;
    shuttle.visible = running && !hdMode;
    mannedCarrier.group.visible = running && useTruck;
    agvCarrier.group.visible = running && useAgv;
    shuttle.position.set(x, 0, shuttleZ);
    mannedCarrier.group.position.set(x, 0, shuttleZ);
    agvCarrier.group.position.set(x, 0, shuttleZ);
    const wheelAngle = (shuttleZ - 4.57) / 0.055;
    for (const w of mannedCarrier.wheels) w.rotation.x = wheelAngle;
    for (const w of agvCarrier.wheels) w.rotation.x = wheelAngle * 1.15;
    const job = lift(p, ship.y);
    for (const obj of [hoist, cart, lines]) obj.visible = installed;
    const z = running ? job.z : 4.98,
      y = running ? job.bottom + 0.352 : 1.42;
    hoist.position.set(x, y, z);
    cart.position.set(x, 1.894, z);
    lines.position.set(x, y + 0.073, z);
    lines.scale.y = 1.82 - y - 0.073;
    const deckX = ship.x + x - 1.84;
    arriving.visible = true;
    arriving.position.set(deckX, ship.y + 0.93, ship.z - 0.255);
    departing.position.set(x, 0.185, 4.57);
    if (!running) {
      departing.visible = false;
      return [
        { id: `c${index}_arr`, x: arriving.position.x, y: arriving.position.y, z: arriving.position.z, visible: arriving.visible },
        { id: `c${index}_dep`, x: departing.position.x, y: departing.position.y, z: departing.position.z, visible: false },
      ];
    }
    departing.visible = true;
    if (job.load || job.landed) arriving.position.set(x, 0.185, transfer);
    if (job.load && job.landed)
      departing.position.set(deckX, ship.y + 0.93, ship.z - 0.255);
    if (job.attached)
      (job.load ? departing : arriving).position.set(x, job.bottom, job.z);
    return [
      { id: `c${index}_arr`, x: Number(arriving.position.x.toFixed(3)), y: Number(arriving.position.y.toFixed(3)), z: Number(arriving.position.z.toFixed(3)), visible: arriving.visible },
      { id: `c${index}_dep`, x: Number(departing.position.x.toFixed(3)), y: Number(departing.position.y.toFixed(3)), z: Number(departing.position.z.toFixed(3)), visible: departing.visible },
    ];
  };
}

// Billboards expand, drift and billow as vapour rises above each open roof.
function steam(scene: T.Object3D) {
  const geo = new T.PlaneGeometry(1, 1);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      count: { value: 4 },
      volume:{value:1},
      tangDetail: { value: 0 },
      dusk: weather.dusk,
      gold: weather.gold,
    },
    vertexShader: `uniform float clock,count,volume,tangDetail;varying vec2 v;varying float alpha,seed,age;
 void main(){
 float id=float(gl_InstanceID),shop=floor(id/12.);
 bool basket=shop>=4.;
 if(basket)shop-=2.;
 float a=fract(id/12.+clock*(.39+.037*shop)+shop*.171);
 float k=mod(shop,2.);
 vec3 at=vec3(-2.+(k-.5)*1.45+.3,1.54,-4.+(floor(shop/2.)-.5)*1.52+.19);
 if(basket)at+=vec3(0.,-1.205,.505);
 if(tangDetail>0.5&&basket&&abs(shop-2.)<.1)at+=vec3(-.02,.07,-.075);
 at.y+=(basket?.45:1.34)*a;
 at.x+=(basket?.27:1.08)*a*(.38+.22*sin(id*5.+a*4.2+clock*.9));
 at.z+=(basket?.06:.21)*a*cos(id*7.+a*7.4);
 float rot=id*1.7+a*(mod(id,2.)>.5?1.4:-1.4);
 vec2 p=vec2(position.x*cos(rot)-position.y*sin(rot),position.x*sin(rot)+position.y*cos(rot));
 vec4 mv=modelViewMatrix*vec4(at,1.);
 mv.xy+=p*(.2+.86*a)*(basket?.42:1.06);
 gl_Position=projectionMatrix*mv;
 v=uv;seed=id;age=a;
 alpha=volume*step(shop+.5,count)*.33*smoothstep(0.,.18,a)*(1.-smoothstep(.26,1.,a));
 }`,
    fragmentShader: `varying vec2 v;varying float alpha,seed,age;uniform float dusk,gold;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 vec2 c=v-.5;
 float w=n(c*5.2+vec2(seed*1.3,age*2.1))*.55+n(c*10.7-vec2(age*2.8,seed*.9))*.45;
 float d=length(c)+(w-.5)*.22;
 float puff=(1.-smoothstep(.04,.48,d))*mix(.68,1.15,w);
 float topRim=smoothstep(-.15,.38,c.y);
 vec3 dayCol=mix(vec3(.84,.90,.96),vec3(1.,.98,.93),topRim);
 vec3 sunsetCol=mix(vec3(.82,.64,.58),vec3(1.,.86,.66),topRim);
 vec3 nightCol=mix(vec3(.30,.38,.52),vec3(1.,.74,.44),smoothstep(.12,-.42,c.y));
 vec3 col=mix(mix(dayCol,sunsetCol,gold*.78),nightCol,dusk*.76);
 gl_FragColor=vec4(col,alpha*puff);}`,
  });
  const mesh = new T.InstancedMesh(geo, mat, 72);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return (t: number, count: number, volume:number) => {
    mat.uniforms.volume.value=volume;
    mat.uniforms.clock.value = t;
    mat.uniforms.count.value = count;
    mat.uniforms.tangDetail.value = isTangDetailedActive() ? 1 : 0;
  };
}

function gulls(scene: T.Object3D) {
  // Two tapered, articulated panels per wing. The outer feathers trail the wrist.
  const body = new Model();
  body.part(0, 0, 0, 0.325, 0.112, 0.12, cream, 3);
  body.part(0.117, 0.05, 0, 0.113, 0.102, 0.107, cream, 3);
  body.part(0.202, 0.043, 0, 0.097, 0.031, 0.037, amber);
  body.part(-0.151, 0.006, 0, 0.143, 0.034, 0.177, cream);
  const template = body.finish();
  const wings = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(5 * 2 * 8 * 3), 3);
  const colors = [],
    indices = [];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 8; j++)
      colors.push(...new T.Color(j > 5 ? ink : 0xfffdf1).toArray());
    for (let j = 0; j < 6; j += 2) {
      const a = i * 8 + j;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  wings.setAttribute("position", positions);
  wings.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  wings.setIndex(indices);
  const flock = new T.Mesh(
    wings,
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  flock.castShadow = true;
  flock.frustumCulled = false;
  scene.add(flock);
  const birds = Array.from({ length: 5 }, () => {
    const b = template.clone();
    scene.add(b);
    return b;
  });
  const v = new T.Vector3();
  return (t: number, shipX: number) => {
    birds.forEach((b, i) => {
      const a = t * 0.31 + i * 0.167;
      const x = 8.27 * Math.sin(a) + 0.2,
        z = 8.8 + Math.cos(a) * 0.61 + (i % 3) * 0.17;
      const bank = 0.47 * Math.sin(a) ** 7,
        flap = (1 + Math.sin(t * 2.3 + i)) * 0.5;
      const phase = t * 10 + i * 1.67;
      const lift = 1 - ease(Math.abs(x - shipX), 1.8, 3.7);
      b.position.set(
        x,
        -0.23 +
          0.93 * (1 + Math.sin(a * 2.3 + i * 0.7)) * 0.5 +
          lift * 1.43 +
          Math.abs(bank) * 2,
        z,
      );
      b.rotation.set(
        bank,
        Math.atan2(0.61 * Math.sin(a), 8.27 * Math.cos(a)),
        0.083 * Math.sin(phase) * flap,
        "YXZ",
      );
      b.scale.setScalar(0.82 + (i % 3) * 0.1);
      b.updateMatrix();
      for (let k = 0; k < 2; k++) {
        const side = 2 * k - 1,
          angle = 0.22 + Math.sin(phase) * flap * 0.7,
          tip = flap * Math.sin(phase - 0.8) * 0.71 - 0.13;
        const wristY = Math.sin(angle) * 0.255,
          wristZ = Math.cos(angle) * 0.255;
        for (let j = 0; j < 4; j++) {
          const ext = Math.max(0, j - 1) * 0.145;
          const y = j ? wristY + ext * Math.sin(tip) : 0;
          const z = j ? wristZ + ext * Math.cos(tip) : 0.027;
          for (let edge = 0; edge < 2; edge++) {
            v.set(
              [0.085, 0.132, 0.036, -0.12][j] -
                edge * [0.164, 0.153, 0.124, 0.015][j],
              y,
              side * z,
            ).applyMatrix4(b.matrix);
            positions.setXYZ(i * 16 + k * 8 + j * 2 + edge, v.x, v.y, v.z);
          }
        }
      }
    });
    positions.needsUpdate = true;
    wings.computeVertexNormals();
  };
}
export function waterfront(scene: T.Object3D) {
  const ship = new T.Group(),
    legacyShip = vessel(),
    birds = gulls(scene),
    puffs = steam(scene);
  ship.add(legacyShip);
  const legacyRadar = legacyShip.getObjectByName("ShipRadar");
  let hdShip: T.Group | null = null;
  let hdRadar: T.Object3D | undefined;
  const cranes = [gantry(scene, 0), gantry(scene, 1)];
  const wakeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      speed: { value: 0 },
      dusk: weather.dusk,
      gold: weather.gold,
      rain: weather.rain,
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock,speed,dusk,gold,rain;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 // Plane length = 8.8, width = 3.2; u=0 at bulbous bow (motion.x + 2.2), stern ≈ u=0.50.
 float u=1.-v.x;
 float y=(v.y-.5)*2.;
 float ay=abs(y);
 // Kelvin bow V-wake diverging at ~19.5° + secondary echelon ripples.
 float bowU=max(0.,u-.02);
 float spread=.07+bowU*.78;
 float outerArm=exp(-pow((ay-spread)/(.045+.095*bowU),2.))*smoothstep(.0,.06,u);
 float innerRipple=exp(-pow((ay-spread*.74)/(.04+.07*bowU),2.))*(.5+.5*sin(bowU*46.-ay*14.-clock*4.2))*smoothstep(.08,.22,u);
 // Soft bow moustache crest hugging the V-bow outside the deck silhouette.
 float bowCrest=exp(-pow((u-.038)/.034,2.))*exp(-pow((ay-.13)/.13,2.))*1.25;
 // Frothy twin-propeller stern wash starting behind the transom (u ≈ 0.45..0.54).
 float sternMask=smoothstep(.45,.54,u);
 float sternWash=exp(-pow(y/(.15+.24*max(0.,u-.48)),2.))*sternMask*(1.-smoothstep(.62,1.,u));
 float tex=n(vec2(u*18.-clock*2.5,y*11.))*.6+n(vec2(u*36.-clock*3.6,y*22.))*.4;
 float env=1.-smoothstep(.52,1.,u);
 float bowMask=smoothstep(.01,.05,u);
 float armVal=(outerArm*.88+innerRipple*.34)*env*bowMask+bowCrest*.72;
 float alpha=clamp((armVal+sternWash*.84)*smoothstep(.16,.84,tex+.08)*pow(speed,.75)*(1.22+.24*rain),0.,.76);
 vec3 dayCol=vec3(.90,.98,1.);
 vec3 sunsetCol=vec3(1.,.86,.72);
 vec3 nightCol=vec3(.46,.66,.86);
 vec3 col=mix(mix(dayCol,sunsetCol,gold*.72),nightCol,dusk*.78);
 gl_FragColor=vec4(col,alpha);}`,
  });
  const wake = new T.Mesh(new T.PlaneGeometry(8.8, 3.2), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  wake.renderOrder = 2;
  scene.add(ship, wake);
  // Diegetic cargo-driven bonus container stacks staged on the port apron (clear of crane track & traffic).
  const bonusColors = [coral, mint, amber, glass, cream, coral, mint, amber];
  const bonusSlots: [number, number, number][] = [
    [1.06, 0.42, 3.22],
    [1.76, 0.42, 3.22],
    [2.46, 0.42, 3.22],
    [1.06, 0.42, 3.74],
    [1.76, 0.42, 3.74],
    [2.46, 0.42, 3.74],
    [1.41, 0.77, 3.48],
    [2.11, 0.77, 3.48],
  ];
  const bonusContainers = bonusSlots.map(([bx, by, bz], idx) => {
    const c = container(bonusColors[idx]);
    c.position.set(bx, by - 0.35, bz);
    c.visible = false;
    scene.add(c);
    return c;
  });
  return (t: number, s: State,volume:number) => {
    const surge = Math.max(0, Math.min(1, s.sailSurge ?? 0));
    const motion = shipMotion(t);
    const hdMode = getShopAssetMode() === "hd";
    const useHdShip = hdMode && isCraftReady();
    if (useHdShip && !hdShip) {
      hdShip = createCargoShipCraft("cargo-ship");
      if (hdShip) {
        hdRadar = hdShip.getObjectByName("ShipRadar");
        ship.add(hdShip);
      }
    }
    if (hdShip) hdShip.visible = useHdShip;
    legacyShip.visible = !useHdShip || !hdShip;
    ship.position.set(motion.x, motion.y, motion.z + surge * 0.14 * Math.sin(surge * Math.PI));
    if (legacyRadar) legacyRadar.rotation.y = t * (2.6 + surge * 3.0);
    if (hdRadar) hdRadar.rotation.y = t * (2.6 + surge * 3.0);
    wake.visible = motion.speed > 0.03 || surge > 0.04;
    wakeMat.uniforms.clock.value = t;
    wakeMat.uniforms.speed.value = Math.min(1, motion.speed + surge * 0.58);
    wake.position.set(motion.x - 2.2, -0.616, motion.z);
    const weeklyCargo = s.city?.weeklyCargo ?? read(s).cargo;
    const yardBonus = s.city?.workerStrike
      ? 0
      : Math.max(0, Math.min(8, Math.floor((weeklyCargo - 11) / 3)));
    for (let bi = 0; bi < bonusContainers.length; bi++) {
      bonusContainers[bi].visible = bi < yardBonus;
    }
    const odd = Math.floor(t / 38) % 2 === 1;
    const automated = read(s).lost;
    const crane2 = s.sites[2] >= 0;
    const c0 = cranes[0](motion, true, true, odd, automated, hdMode);
    const c1 = cranes[1](motion, crane2, crane2 && !s.off[2], odd, automated, hdMode);
    const cranesInstalled = crane2 ? 2 : 1;
    portStats.mode = hdMode ? "hd" : "legacy";
    portStats.automated = automated;
    portStats.carrierKind = hdMode ? (automated ? "agv" : "truck") : "shuttle";
    portStats.cabOperators = hdMode && !automated ? cranesInstalled : 0;
    portStats.cranesInstalled = cranesInstalled;
    portStats.shipPhase = Number(motion.phase.toFixed(3));
    portStats.shipX = Number(motion.x.toFixed(3));
    portStats.yardBonusContainers = yardBonus;
    portStats.containers = [...c0, ...c1];
    birds(t, motion.x);
    puffs(t, read(s).stores,volume);
  };
}
