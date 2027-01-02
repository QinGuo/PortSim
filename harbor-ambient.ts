import * as T from "three";
import { districtWaterKind } from "./architecture.ts";
import { createSailboatCraft, createSkiffCraft, createTurbineRotorCraft } from "./craft.ts";
import { weather } from "./finishes.ts";
import { WARD_POSES, wardToWorld } from "./relief.ts";
import { Model, amber, coral, cream, glass, illumination, ink, mint } from "./models.ts";

export interface HarborAmbientRig {
  turbines: T.Group[];
  beacon: T.Group;
  haloMat: T.ShaderMaterial;
  haloTmp: T.Object3D;
  haloCol: T.Color;
  halos: T.InstancedMesh;
  cafeStart: number;
  rectWaterGeo: T.PlaneGeometry;
  rectWaterMat: T.ShaderMaterial;
  train: T.Group;
  southShoreSails: T.Group;
  addLotWater(root: T.Group, areaIdx: number, i: number, k: number, slot: number): void;
  positionForCity(): void;
  positionForPrologue(): void;
  animate(t: number, useHdCraft: boolean, showCoolingVapor?: boolean, powerUpgraded?: boolean, activeArea?: number): void;
  getBeaconVector(out: T.Vector4): void;
  getBoatPositions(out: T.Vector4): void;
  dispose(): void;
}

export function createHarborAmbientRig(
  scene: T.Scene,
  activeStage: T.Group,
  film: { night: { value: number }; gold: { value: number }; time: { value: number }; tint: { value: T.Color } },
): HarborAmbientRig {
  const turbines = [9.6, 12.4, 15.2].map((x) => {
    const m = new Model();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      m.part(-Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0, 0.105, 1.35, 0.065, cream, 1, 0, 0, a);
      m.part(-Math.sin(a) * 1.34, Math.cos(a) * 1.34, 0, 0.11, 0.18, 0.07, coral, 0, 0, 0, a);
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
    rain: weather.rain,
    clock: film.time,
  };
  for (const [radius, length, strength, edgePow] of [
    [1.38, 9.8, 0.25, 2.35],
    [0.52, 7.6, 0.38, 1.65],
  ] as const) {
    const geo = new T.ConeGeometry(radius, length, 36, 1, true);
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
          vertexShader: `varying float beam;varying vec3 vN,vW;
 void main(){beam=uv.y;vN=normalize(normalMatrix*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying float beam;varying vec3 vN,vW;uniform float night,gold,rain,clock,strength,edgePow;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 // Cone uv.y is 1 at lantern apex and 0 at far open mouth; fade seamlessly at both ends!
 float dist=1.-beam;
 float edge=pow(abs(vN.z),edgePow+1.45);
 float nearFade=smoothstep(0.03,0.18,dist);
 float farFade=1.-smoothstep(0.28,1.0,dist);
 float along=nearFade*pow(farFade,1.45);
 float dust=0.82+0.24*n(vec2(dist*9.5-clock*0.42,vW.y*2.8+clock*0.18));
 vec3 col=mix(vec3(1.,.88,.60),vec3(1.,.70,.32),smoothstep(0.0,0.75,dist));
 float env=(night+gold*.42+rain*.20);
 float a=env*strength*edge*along*dust*0.76;
 gl_FragColor=vec4(col*a,1.);}`,
        }),
      ),
    );
  }
  // Subtle rotating lens star glint seated inside the lantern room
  const glintGeo = new T.PlaneGeometry(1.15, 1.15);
  const glintMat = new T.ShaderMaterial({
    uniforms: { night: film.night, gold: film.gold, rain: weather.rain, clock: film.time },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv;vec4 mv=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 v;uniform float night,gold,rain,clock;
 void main(){
 vec2 c=(v-.5)*2.;
 float d=length(c);
 float core=exp(-d*d*18.);
 float spikeH=exp(-abs(c.y)*22.)*exp(-abs(c.x)*3.6);
 float spikeV=exp(-abs(c.x)*22.)*exp(-abs(c.y)*3.6);
 float env=clamp(night+gold*.50+rain*.28,0.,1.2)*(0.88+0.12*sin(clock*2.6));
 gl_FragColor=vec4(vec3(1.,.86,.56)*(core*0.82+(spikeH+spikeV)*0.24)*env*(1.-smoothstep(.82,1.,d)),1.);}`,
  });
  const lanternGlint = new T.Mesh(glintGeo, glintMat);
  lanternGlint.renderOrder = 5;
  beacon.add(lanternGlint);
  beacon.renderOrder = 4;
  scene.add(beacon);

  // Subtle cooling-tower vapor wisps over Lot 3 (power = 6, 0, -4) for living industrial skyline
  const coolingGeo = new T.PlaneGeometry(1, 1);
  const coolingMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: film.time,
      dusk: weather.dusk,
      gold: weather.gold,
      rain: weather.rain,
      towerTopY: { value: 1.92 },
    },
    vertexShader: `uniform float clock,towerTopY;varying vec2 v;varying float alpha,seed,age;
 void main(){
 float id=float(gl_InstanceID),tw=floor(id/7.);
 float a=fract(id/7.+clock*(.22+.03*tw)+tw*.37);
 vec3 base=vec3(tw<0.5?5.28:6.62,towerTopY,-4.46);
 base.y+=a*2.25;
 base.x+=a*(0.92+0.28*sin(clock*.7+tw*2.1))+sin(id*3.1+a*4.)*.18*a;
 base.z+=a*(-0.24+0.18*cos(clock*.6+id*1.7));
 float rot=id*1.4+a*(mod(id,2.)>.5?1.1:-1.1);
 vec2 p=vec2(position.x*cos(rot)-position.y*sin(rot),position.x*sin(rot)+position.y*cos(rot));
 vec4 mv=modelViewMatrix*vec4(base,1.);
 mv.xy+=p*(0.36+1.18*a);
 gl_Position=projectionMatrix*mv;
 v=uv;seed=id;age=a;
 alpha=0.28*smoothstep(0.,.18,a)*(1.-smoothstep(.38,1.,a));
 }`,
    fragmentShader: `varying vec2 v;varying float alpha,seed,age;uniform float dusk,gold,rain;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 vec2 c=v-.5;
 float w=n(c*4.6+vec2(seed*1.7,age*1.9))*.6+n(c*9.2-vec2(age*2.2,seed*.8))*.4;
 float puff=(1.-smoothstep(.08,.48,length(c)+(w-.5)*.20))*mix(.65,1.15,w);
 float rim=smoothstep(-.18,.38,c.y);
 vec3 dayCol=mix(vec3(.82,.88,.94),vec3(1.,.98,.94),rim);
 vec3 sunCol=mix(vec3(.78,.60,.58),vec3(1.,.82,.58),rim);
 vec3 nightCol=mix(vec3(.16,.24,.40),vec3(.42,.54,.72),rim);
 vec3 col=mix(mix(dayCol,sunCol,gold*.82),nightCol,dusk*.80);
 col=mix(col,col*.82,rain*.35);
 gl_FragColor=vec4(col,alpha*puff);}`,
  });
  const coolingVapor = new T.InstancedMesh(coolingGeo, coolingMat, 14);
  coolingVapor.frustumCulled = false;
  coolingVapor.renderOrder = 3;
  activeStage.add(coolingVapor);

  // Pulsing red/amber aviation warning beacons on crane apex & offshore turbines (1 draw call)
  const navGeo = new T.PlaneGeometry(0.46, 0.46);
  const navSpecs: [number, number, number, number][] = [
    [1.32, 2.88, 4.20, 0xff5a3a],
    [9.6, 3.68, -3.8, 0xff5a3a],
    [12.4, 3.68, -3.8, 0xff5a3a],
    [15.2, 3.68, -3.8, 0xff5a3a],
    [-2.6, 3.24, 10.65, 0xffce64],
  ];
  const navMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { glow: illumination, clock: film.time, rain: weather.rain },
    vertexShader: `varying vec2 v;varying vec3 vCol;varying float vId;
 void main(){
 vId=float(gl_InstanceID);
 vec3 center=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 vec4 mv=viewMatrix*vec4(center,1.);
 mv.xy+=position.xy;
 gl_Position=projectionMatrix*mv;
 v=uv;
 #ifdef USE_INSTANCING_COLOR
 vCol=instanceColor;
 #else
 vCol=vec3(1.,.4,.3);
 #endif
 }`,
    fragmentShader: `varying vec2 v;varying vec3 vCol;varying float vId;uniform float glow,clock,rain;
 void main(){
 float d=length(v-.5)*2.;
 float pulse=0.35+0.65*pow(max(0.,sin(clock*2.2+vId*1.65)),4.);
 float core=exp(-d*d*11.)+exp(-d*d*2.4)*0.32;
 float vis=clamp(glow*1.25+rain*0.55+0.12,0.,1.2);
 gl_FragColor=vec4(vCol*core*pulse*vis*(1.-smoothstep(.8,1.,d))*0.85,1.);}`,
  });
  const navBeacons = new T.InstancedMesh(navGeo, navMat, navSpecs.length);
  navBeacons.frustumCulled = false;
  navBeacons.renderOrder = 5;
  const navTmp = new T.Object3D();
  const navCol = new T.Color();
  navSpecs.forEach(([x, y, z, c], idx) => {
    navTmp.position.set(x, y, z);
    navTmp.updateMatrix();
    navBeacons.setMatrixAt(idx, navTmp.matrix);
    navBeacons.setColorAt(idx, navCol.setHex(c));
  });
  navBeacons.instanceMatrix.needsUpdate = true;
  if (navBeacons.instanceColor) navBeacons.instanceColor.needsUpdate = true;
  activeStage.add(navBeacons);

  // 72 atmospheric motes: golden sun-pollen by morning/sunset, skimming sea-spray in rain/storm, warm mist at night
  const moteGeo = new T.PlaneGeometry(1, 1);
  const moteMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      clock: film.time,
      dusk: weather.dusk,
      gold: weather.gold,
      rain: weather.rain,
    },
    vertexShader: `uniform float clock,rain;varying vec2 v;varying float vSeed,vFade;
 float h(float n){return fract(sin(n)*43758.5453);}
 void main(){
 float id=float(gl_InstanceID);
 float s1=h(id*1.37+3.1),s2=h(id*2.91+7.3),s3=h(id*4.13+1.7);
 float spray=smoothstep(0.15,0.85,rain);
 float life=fract(clock*(0.06+0.09*s3+spray*0.18)+s1);
 float x=(s1-0.5)*24.0+sin(clock*(0.28+0.2*s2)+id)*(0.8-0.3*spray)+life*spray*9.0;
 float y=mix(0.35+s2*4.2+sin(clock*0.45+id*2.1)*0.45, -0.35+s2*1.45, spray);
 float z=(s3-0.5)*21.0+1.5+cos(clock*0.22+id*1.3)*0.7;
 x=mod(x+13.0,26.0)-13.0;
 vec4 mv=modelViewMatrix*vec4(x,y,z,1.);
 float sz=mix(0.11+0.09*s2, 0.42+0.34*s2, spray);
 mv.xy+=position.xy*sz;
 gl_Position=projectionMatrix*mv;
 v=uv;vSeed=s2;
 vFade=sin(life*3.14159);
 }`,
    fragmentShader: `varying vec2 v;varying float vSeed,vFade;uniform float dusk,gold,rain;
 void main(){
 float d=length(v-.5)*2.;
 float soft=exp(-d*d*mix(5.2,2.4,rain))*(1.-smoothstep(.82,1.,d));
 vec3 sunMote=mix(vec3(1.,.90,.66),vec3(1.,.72,.38),gold*.85);
 vec3 nightMote=vec3(.96,.72,.44);
 vec3 sprayCol=mix(vec3(.78,.88,.98),vec3(.42,.56,.76),dusk*.75);
 vec3 col=mix(mix(sunMote,nightMote,dusk*.75),sprayCol,rain);
 float alpha=mix(0.18+0.22*gold+0.12*dusk, 0.14, rain)*vFade*soft*(0.65+0.35*vSeed);
 gl_FragColor=vec4(col*alpha,1.);}`,
  });
  const atmosphereMotes = new T.InstancedMesh(moteGeo, moteMat, 72);
  atmosphereMotes.frustumCulled = false;
  atmosphereMotes.renderOrder = 4;
  activeStage.add(atmosphereMotes);

  // Subtle concentric water ripples around floating buoys (1 draw call, zero texture VRAM)
  const buoyRipGeo = new T.RingGeometry(0.28, 0.44, 24);
  buoyRipGeo.rotateX(-Math.PI / 2);
  const buoyRipMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: film.time, dusk: weather.dusk },
    vertexShader: `uniform float clock;varying float vAlpha,vR;
 void main(){
 float id=float(gl_InstanceID);
 float ph=fract(clock*0.58+id*0.5);
 float sc=0.85+ph*2.05;
 vR=(length(position.xz)-0.28)/0.16;
 vec3 p=position*sc;
 vec4 wp=instanceMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*modelViewMatrix*wp;
 vAlpha=(1.-ph)*(1.-ph)*0.34;
 }`,
    fragmentShader: `varying float vAlpha,vR;uniform float dusk;
 void main(){
 float soft=sin(clamp(vR,0.,1.)*3.14159);
 soft*=soft;
 gl_FragColor=vec4(mix(vec3(.88,.97,1.),vec3(.38,.60,.84),dusk*.72),vAlpha*soft);}`,
  });
  const buoyRipples = new T.InstancedMesh(buoyRipGeo, buoyRipMat, 2);
  buoyRipples.frustumCulled = false;
  buoyRipples.renderOrder = 2;
  activeStage.add(buoyRipples);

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
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1, 1), haloMat, haloSpecs.length);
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

  const trainModel = new Model();
  for (let j = 0; j < 4; j++) {
    const cx = j * 1.83;
    trainModel.part(cx, 0.28, 0, 1.72, 0.56, 0.56, cream, 1);
    trainModel.part(cx, 0.32, 0, 1.74, 0.23, 0.58, glass, 1);
    trainModel.part(cx, 0.11, 0, 1.74, 0.085, 0.58, coral);
    trainModel.part(cx, 0.175, 0, 1.742, 0.028, 0.584, mint);
    for (const side of [-1, 1]) {
      for (let q = -3; q <= 3; q++) {
        trainModel.part(cx + q * 0.205, 0.333, 0.293 * side, 0.15, 0.145, 0.019, (q + j) % 3 === 0 ? 0xffe4ad : 0xffd282, 10);
      }
      for (const dx of [-0.5, 0.5]) {
        trainModel.part(cx + dx, 0.27, 0.3 * side, 0.20, 0.42, 0.020, 0xcad6d2);
        trainModel.part(cx + dx, 0.27, 0.304 * side, 0.014, 0.41, 0.016, ink);
      }
    }
    for (const bx of [-0.52, 0.52]) {
      trainModel.part(cx + bx, 0.03, 0, 0.42, 0.07, 0.36, ink);
      for (const side of [-1, 1])
        for (const wx of [-0.14, 0.14])
          trainModel.part(cx + bx + wx, 0.01, side * 0.21, 0.12, 0.035, 0.12, 0x859aa0, 2, Math.PI / 2);
    }
    trainModel.part(cx, 0.576, 0, 0.67, 0.07, 0.29, 0xabbfc2, 1);
    trainModel.part(cx, 0.618, 0, 0.46, 0.019, 0.14, ink);
    if (j === 1 || j === 2) {
      trainModel.part(cx + 0.42, 0.61, 0, 0.18, 0.05, 0.22, ink);
      trainModel.part(cx + 0.42, 0.69, 0, 0.03, 0.14, 0.03, ink, 0, 0, 0, 0.35);
      trainModel.part(cx + 0.42, 0.76, 0, 0.03, 0.025, 0.34, cream);
    }
    if (j < 3) trainModel.part(cx + 0.915, 0.27, 0, 0.14, 0.46, 0.44, ink, 1);
  }
  const headX = 3 * 1.83 + 0.86;
  trainModel.part(headX + 0.16, 0.22, 0, 0.44, 0.42, 0.53, cream, 1, 0, 0, -0.26);
  trainModel.part(headX + 0.28, 0.11, 0, 0.28, 0.1, 0.54, coral, 1);
  trainModel.part(headX + 0.19, 0.32, 0, 0.28, 0.17, 0.48, glass, 1, 0, 0, -0.34);
  for (const side of [-1, 1]) trainModel.part(headX + 0.38, 0.16, side * 0.17, 0.04, 0.06, 0.08, 0xffeaa8, 12);
  trainModel.part(headX + 0.31, 0.36, 0, 0.035, 0.045, 0.22, 0x74ceca, 10);
  const tailX = -0.86;
  trainModel.part(tailX - 0.16, 0.22, 0, 0.44, 0.42, 0.53, cream, 1, 0, 0, 0.26);
  trainModel.part(tailX - 0.28, 0.11, 0, 0.28, 0.1, 0.54, coral, 1);
  trainModel.part(tailX - 0.19, 0.32, 0, 0.28, 0.17, 0.48, glass, 1, 0, 0, 0.34);
  for (const side of [-1, 1]) trainModel.part(tailX - 0.38, 0.16, side * 0.17, 0.04, 0.06, 0.08, 0xff4028, 12);
  trainModel.part(tailX - 0.31, 0.36, 0, 0.035, 0.045, 0.22, 0xff9d5c, 10);
  const train = trainModel.finish();
  scene.add(train);

  const buoyDefs: [number, number, number][] = [
    [-5.65, 9.85, coral],
    [4.45, 9.95, mint],
  ];
  const buoys = buoyDefs.map(([bx, bz, col], bIdx) => {
    const bm = new Model();
    bm.part(0, 0.04, 0, 0.48, 0.12, 0.48, col, 2);
    bm.part(0, 0.16, 0, 0.32, 0.14, 0.32, cream, 2);
    bm.part(0, 0.4, 0, 0.16, 0.38, 0.16, col, 4);
    bm.part(0, 0.62, 0, 0.14, 0.14, 0.14, col, 12);
    const bg = bm.finish();
    bg.position.set(bx, -0.62, bz);
    activeStage.add(bg);
    navTmp.position.set(bx, -0.615, bz);
    navTmp.rotation.set(0, 0, 0);
    navTmp.scale.setScalar(1);
    navTmp.updateMatrix();
    buoyRipples.setMatrixAt(bIdx, navTmp.matrix);
    return bg;
  });
  buoyRipples.instanceMatrix.needsUpdate = true;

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

  function addLotWater(root: T.Group, areaIdx: number, i: number, k: number, slot: number) {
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
    } else if (slot === 7) {
      const basin = new T.Mesh(pondGeo, pondMat);
      if (areaIdx === 0) {
        basin.position.set(0.06, 0.22, 0.18);
        basin.scale.set(0.46, 1, 0.46);
      } else if (areaIdx === 1) {
        basin.position.set(0, 0.185, 0);
        basin.scale.set(0.76, 1, 0.76);
      } else {
        basin.position.set(0.48, 0.206, 0.16);
        basin.scale.set(0.56, 1, 0.40);
      }
      root.add(basin);
    }
  }

  function positionForCity() {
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
  }

  function positionForPrologue() {
    turbines.forEach((g, idx) => {
      g.position.set([9.6, 12.4, 15.2][idx], 3.36, -3.8);
      g.rotation.y = 0;
      g.visible = true;
    });
    beacon.position.set(-2.6, 2.57, 10.65);
    beacon.visible = true;
    southShoreSails.rotation.y = 0;
    southShoreSails.visible = false;
  }

  let lastNavArea = -99;
  function animate(t: number, useHdCraft: boolean, showCoolingVapor = true, powerUpgraded = false, activeArea = -1) {
    if (activeArea !== lastNavArea) {
      lastNavArea = activeArea;
      const showTurb = activeArea < 0 || activeArea === 3;
      const showLight = activeArea < 0 || activeArea === 0;
      navSpecs.forEach(([x, y, z], idx) => {
        const vis = idx === 0 ? true : idx === 4 ? showLight : showTurb;
        navTmp.position.set(x, y, z);
        navTmp.rotation.set(0, 0, 0);
        navTmp.scale.setScalar(vis ? 1 : 0);
        navTmp.updateMatrix();
        navBeacons.setMatrixAt(idx, navTmp.matrix);
      });
      navBeacons.instanceMatrix.needsUpdate = true;
    }
    coolingVapor.visible = showCoolingVapor;
    if (showCoolingVapor) {
      coolingMat.uniforms.towerTopY.value = powerUpgraded ? 2.75 : 1.92;
    }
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
  }

  const _boatTmp = new T.Vector3();
  function getBeaconVector(out: T.Vector4) {
    const ry = beacon.rotation.y;
    out.set(beacon.position.x, beacon.position.z, Math.cos(ry), -Math.sin(ry));
  }
  function getBoatPositions(out: T.Vector4) {
    activeStage.updateMatrixWorld();
    _boatTmp.copy(sailboat.position).applyMatrix4(activeStage.matrixWorld);
    const sx = _boatTmp.x;
    const sz = _boatTmp.z;
    _boatTmp.copy(skiff.position).applyMatrix4(activeStage.matrixWorld);
    out.set(sx, sz, _boatTmp.x, _boatTmp.z);
  }

  function dispose() {
    pondGeo.dispose();
    rectWaterGeo.dispose();
    pondMat.dispose();
    rectWaterMat.dispose();
    haloMat.dispose();
    halos.geometry.dispose();
    halos.dispose();
    glintGeo.dispose();
    glintMat.dispose();
    coolingGeo.dispose();
    coolingMat.dispose();
    coolingVapor.dispose();
    navGeo.dispose();
    navMat.dispose();
    navBeacons.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    atmosphereMotes.dispose();
    buoyRipGeo.dispose();
    buoyRipMat.dispose();
    buoyRipples.dispose();
  }

  return {
    turbines,
    beacon,
    haloMat,
    haloTmp,
    haloCol,
    halos,
    cafeStart,
    rectWaterGeo,
    rectWaterMat,
    train,
    southShoreSails,
    addLotWater,
    positionForCity,
    positionForPrologue,
    animate,
    getBeaconVector,
    getBoatPositions,
    dispose,
  };
}
