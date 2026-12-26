import * as T from "three";
import { bounce } from "./bounce";
import { WARD_POSES } from "./relief.ts";
import { createPlaceholderTrim } from "./trim-atlas";

export const illumination = { value: 0.05 };

// Synthesize a seamless 512x512 RGBA8 micro-surface detail texture (<12ms, 0 B bundle, ~1.33 MB VRAM).
//   R, G : periodic tangent-space normal XY (mineral plaster / stone grain)
//   B    : directional wood / brushed-metal streak fiber
//   A    : multi-scale pore cavity & roughness variation
function buildMicroDetailTexture(): T.DataTexture {
  const N = 512;
  const height = new Float32Array(N * N);
  const grain = new Float32Array(N * N);
  const pore = new Float32Array(N * N);

  const hash2 = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  const tileNoise = (u: number, v: number, freq: number, seed: number) => {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % freq) + freq) % freq;
    const y0 = ((iy % freq) + freq) % freq;
    const x1 = (x0 + 1) % freq;
    const y1 = (y0 + 1) % freq;
    const n00 = hash2(x0, y0, seed);
    const n10 = hash2(x1, y0, seed);
    const n01 = hash2(x0, y1, seed);
    const n11 = hash2(x1, y1, seed);
    return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
  };

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const idx = y * N + x;
      const o1 = tileNoise(u, v, 16, 11);
      const o2 = tileNoise(u, v, 32, 29);
      const o3 = tileNoise(u, v, 64, 53);
      const o4 = tileNoise(u, v, 128, 97);
      height[idx] = o1 * 0.42 + o2 * 0.28 + o3 * 0.20 + o4 * 0.10;
      const warp = tileNoise(u, v, 8, 7) * 0.12;
      const g1 = tileNoise(u, (v + warp) % 1, 64, 131);
      const g2 = Math.sin((v * 28 + warp * 14) * Math.PI * 2) * 0.5 + 0.5;
      grain[idx] = g1 * 0.55 + g2 * 0.45;
      pore[idx] = Math.min(1, Math.max(0, o2 * 0.45 + o3 * 0.35 + o4 * 0.20));
    }
  }

  const data = new Uint8Array(N * N * 4);
  const strength = 5.5;
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1 + N) % N) * N;
    const yp = ((y + 1) % N) * N;
    const yc = y * N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N;
      const xp = (x + 1) % N;
      const idx = yc + x;
      const dx = (height[yc + xp] - height[yc + xm]) * strength;
      const dy = (height[yp + x] - height[ym + x]) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const o = idx * 4;
      data[o] = Math.round(Math.min(1, Math.max(0, (-dx * inv) * 0.5 + 0.5)) * 255);
      data[o + 1] = Math.round(Math.min(1, Math.max(0, (-dy * inv) * 0.5 + 0.5)) * 255);
      data[o + 2] = Math.round(Math.min(1, Math.max(0, grain[idx])) * 255);
      data[o + 3] = Math.round(pore[idx] * 255);
    }
  }

  const tex = new T.DataTexture(data, N, N, T.RGBAFormat, T.UnsignedByteType);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export const microDetailTex = buildMicroDetailTexture();

export const weather = {
  sunVector: { value: new T.Vector3() },
  breeze: { value: 0 },
  dusk: { value: 0 },
  gold: { value: 0 },
  rain: { value: 0 },
  heat: { value: 0 },
  occupancy: { value: 0 },
  shopCount: { value: 4 },
  cool: { value: 0 },
  harborBounce: { value: bounce },
  bouncePose: { value: new T.Vector4(0, 0, 1, 0) },
  wardPoses: {
    value: WARD_POSES.map(
      (p) => new T.Vector4(p.x, p.z, Math.cos(p.yaw), Math.sin(p.yaw)),
    ),
  },
  cityMap: { value: 0 },
  microDetail: { value: microDetailTex },
  archTrim: { value: createPlaceholderTrim() as T.Texture },
};

// Shared GLSL snippet for true 3D Orthographic Ray-Box Interior Mapping + Glass Fresnel.
export const INTERIOR_WINDOW_GLSL = `
vec3 interiorWindow(vec3 wPos, vec3 wNrm, vec3 viewVec, vec3 sunVec, float unitSeed, float occ, float duskV, float goldV, float coolV, vec3 baseWarm){
  vec3 Nw = normalize(vec3(wNrm.x, 0., wNrm.z) + vec3(1e-5, 0., 0.));
  vec3 Up = vec3(0., 1., 0.);
  vec3 Tw = normalize(cross(Up, Nw));
  float roomW = 0.34;
  float roomH = 0.44;
  float roomD = 0.38;
  float uCoord = dot(wPos, Tw) / roomW;
  float vCoord = (wPos.y - 0.16) / roomH;
  vec2 cell = floor(vec2(uCoord, vCoord));
  vec2 uv0 = fract(vec2(uCoord, vCoord));
  float rSeed = fract(sin(cell.x * 19.7 + cell.y * 47.3 + unitSeed * 91.1) * 43758.5453);
  float rSeed2 = fract(sin(cell.x * 73.1 + cell.y * 13.7 + unitSeed * 27.3) * 19381.23);

  // Orthographic ray marching inward into the virtual room box [0,1]x[0,1]x[0,1]
  vec3 I = -normalize(viewVec);
  vec3 rd = vec3(dot(I, Tw) / roomW, dot(I, Up) / roomH, max(0.10, dot(I, -Nw)) / roomD);
  vec3 tSide = ((step(0., rd) - vec3(uv0, 0.)) / (rd + vec3(1e-5 * step(abs(rd), vec3(1e-5)))));
  float tx = abs(rd.x) > 1e-4 ? tSide.x : 99.;
  float ty = abs(rd.y) > 1e-4 ? tSide.y : 99.;
  float tz = 1. / rd.z;
  float tHit = max(0., min(min(tx, ty), tz));
  vec3 hit = vec3(uv0, 0.) + rd * tHit;

  // Interior architectural colors (varied warm plaster, terracotta & sage rooms)
  vec3 wallCol = mix(vec3(.78, .66, .52), vec3(.62, .72, .68), smoothstep(.45, .85, rSeed));
  wallCol = mix(wallCol, vec3(.80, .58, .48), smoothstep(.78, .98, rSeed2) * .45);
  vec3 floorCol = vec3(.42, .27, .17);
  vec3 ceilCol = vec3(.90, .86, .78);

  vec3 roomCol = wallCol;
  if (hit.y > 0.96) {
    float lampPool = exp(-dot(hit.xz - vec2(.5, .45), hit.xz - vec2(.5, .45)) * 10.);
    roomCol = mix(ceilCol, vec3(1., .92, .72) * 1.45, lampPool);
  } else if (hit.y < 0.04) {
    roomCol = floorCol * (0.75 + 0.55 * exp(-dot(hit.xz - vec2(.5, .45), hit.xz - vec2(.5, .45)) * 5.));
  } else if (hit.z > 0.96) {
    // Back wall frame/bookshelf & lower credenza silhouettes
    float shelf = step(0.18, hit.x) * step(hit.x, 0.82) * step(0.05, hit.y) * step(hit.y, 0.34);
    float art = step(0.32, hit.x) * step(hit.x, 0.68) * step(0.46, hit.y) * step(hit.y, 0.78) * step(0.38, rSeed2);
    vec3 backLamp = vec3(1., .84, .56) * exp(-dot(hit.xy - vec2(.5, .82), hit.xy - vec2(.5, .82)) * 3.8);
    roomCol = mix(wallCol, wallCol * .46, shelf * .72);
    roomCol = mix(roomCol, mix(vec3(.24, .34, .40), vec3(.78, .46, .34), rSeed), art * .68);
    roomCol += backLamp * .55;
  } else {
    // Side walls vertical warm gradient
    roomCol = wallCol * (0.76 + 0.44 * hit.y);
  }
  // Corner depth AO & subtle vertical curtain on some rooms
  roomCol *= (1. - 0.38 * hit.z) * (0.82 + 0.28 * smoothstep(0., 0.14, min(uv0.x, 1. - uv0.x)));
  float curtain = step(0.50, rSeed) * (1. - smoothstep(0.08, 0.22, uv0.x));
  roomCol = mix(roomCol, vec3(.86, .80, .72), curtain * 0.42);

  // Exterior sky Fresnel reflection for daytime glass depth
  vec3 refl = reflect(I, Nw);
  float fres = 0.08 + 0.52 * pow(1. - clamp(dot(Nw, normalize(viewVec)), 0., 1.), 3.0);
  vec3 daySky = mix(vec3(.08, .20, .30), vec3(.44, .70, .82), smoothstep(-.35, .80, refl.y));
  vec3 duskSky = mix(vec3(.14, .09, .18), vec3(.84, .46, .26), smoothstep(-.30, .60, refl.y));
  vec3 nightSky = mix(vec3(.015, .035, .075), vec3(.08, .16, .30), smoothstep(-.5, .85, refl.y));
  vec3 skyCol = mix(mix(daySky, duskSky, goldV * .82), nightSky, duskV);
  float glint = pow(max(dot(refl, normalize(sunVec)), 0.), 20.) * (1. - duskV * .85);

  float activeLight = smoothstep(unitSeed * .82 + .01, unitSeed * .82 + .12, occ);
  vec3 litTint = mix(baseWarm * mix(0.92, 1.56, fract(rSeed * 7.3)), vec3(.66, .95, 1.18), coolV * .52);
  vec3 litRoom = roomCol * litTint * (0.98 + 0.50 * duskV);
  vec3 darkRoom = mix(roomCol * 0.18, skyCol, clamp(fres * 1.15 + 0.28, 0., 0.86)) + vec3(1., .76, .48) * glint * 0.58;

  // Fine dark window mullion cross-bar
  float mullion = step(0.47, abs(uv0.x - 0.5)) * 0.45;
  vec3 outCol = mix(darkRoom, mix(litRoom, skyCol, fres * 0.30 * (1. - duskV * .65)), activeLight);
  outCol = mix(outCol, vec3(.14, .22, .26), mullion);
  return outCol;
}
`;

export function finish(kind: "stone" | "glass" | "metal" | "leaf") {
  const mat = new T.MeshStandardMaterial({
    roughness: { stone: 0.85, glass: 0.16, metal: 0.34, leaf: 0.90 }[kind],
    metalness: kind === "metal" ? 0.48 : kind === "glass" ? 0.20 : 0,
  });
  mat.customProgramCacheKey = () => "ultra-v6-" + kind;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);

    shader.vertexShader =
      `attribute float aShade; varying float vShade; varying vec3 world; varying vec2 vWLoc;
 uniform float breeze,rain,cityMap; uniform vec4 wardPoses[4];
 vec2 _vertWardLocal(vec2 wp){
   if(cityMap<0.5) return wp;
   float bestD=1e9; vec2 bestL=wp;
   for(int i=0;i<4;i++){
     vec2 d=wp-wardPoses[i].xy;
     vec2 lp=vec2(d.x*wardPoses[i].z-d.y*wardPoses[i].w, d.x*wardPoses[i].w+d.y*wardPoses[i].z);
     float boxD=length(max(abs(lp)-vec2(8.35,6.35),0.));
     if(boxD<bestD){bestD=boxD;bestL=lp;}
   }
   return bestL;
 }\n` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vShade = aShade;
 ${
   kind === "leaf"
     ? `
 vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
 float gust=.58+.42*sin(root.x*.23-root.z*.38-breeze*.92+.6*sin(root.x*.11+breeze*.34));
 float windAmp=1.+rain*.45;
 transformed.x+=.062*gust*windAmp*sin(root.x*1.17+root.z*.7+breeze*1.94)*(.72+position.y);
 transformed.z+=.038*gust*windAmp*cos(root.z*1.71+breeze*2.4)*(.72+position.y);`
     : ""
 }
 world=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 vWLoc=_vertWardLocal(world.xz);
 #include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float shopCount,lamps,breeze,dusk,gold,rain,heat,cool,cityMap;
 uniform vec3 sunVector;
 uniform vec4 bouncePose;
 uniform sampler2D harborBounce, microDetail, archTrim;
 varying vec3 world;
 varying vec2 vWLoc;
 varying float vShade;
 float grain(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 vec4 sampleTrim(float band, float u, float v){
 float vIn = band * 0.25 + 0.015 + fract(v) * 0.22;
 return texture2D(archTrim, vec2(u, vIn));
 }
 float waterCaustic(vec2 p, float t){
 vec2 a=p*2.15+vec2(t*.21,-t*.16);
 vec2 b=p*3.05-vec2(t*.17,t*.23);
 float c1=abs(sin(a.x+sin(a.y*1.25+t*.45))*cos(a.y+cos(a.x*1.12-t*.35)));
 float c2=abs(sin(b.x*1.18-cos(b.y+t*.38))*cos(b.y*1.08+sin(b.x-t*.29)));
 return pow(clamp(1.-min(c1,c2),0.,1.),4.0);
 }
 vec3 microPerturb(vec3 nView, vec3 wPos, vec3 nWorld, float microFade, float amp, float grainMul){
 vec3 n2 = nWorld * nWorld;
 vec3 w = n2 * n2;
 w /= max(w.x + w.y + w.z, 1e-4);
 vec4 sx = texture2D(microDetail, wPos.zy * 1.15);
 vec4 sy = texture2D(microDetail, wPos.xz * 1.15);
 vec4 sz = texture2D(microDetail, wPos.xy * 1.15);
 vec4 s = sx * w.x + sy * w.y + sz * w.z;
 vec2 gn = (s.rg * 2. - 1.) * amp;
 float fib = (s.b - .5) * grainMul;
 vec3 wDelta = vec3(gn.x + fib, gn.y * .5, gn.y - fib * .5) * microFade;
 return normalize(nView + mat3(viewMatrix) * wDelta);
 }
 vec3 grooveBump(vec3 vPos, vec3 n, float h, float scale){
 vec3 dPdx = dFdx(vPos), dPdy = dFdy(vPos);
 float dHdx = dFdx(h), dHdy = dFdy(h);
 vec3 r1 = cross(dPdy, n);
 vec3 r2 = cross(n, dPdx);
 float det = dot(dPdx, r1);
 if (abs(det) < 1e-8) return n;
 return normalize(abs(det) * n - sign(det) * (dHdx * r1 + dHdy * r2) * scale);
 }
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec3 baseCol = diffuseColor.rgb;
 vec2 wLoc = vWLoc;
 float pxSize=max(fwidth(world.x),fwidth(world.z));
 float microFade=1.-smoothstep(.016,.082,pxSize);
 float tileFade=1.-smoothstep(.10,.40,pxSize);
 vec3 face=cross(dFdx(world),dFdy(world));
 float nUp=abs(face.y)/max(length(face),.0000001);
 float wall=1.-smoothstep(.1,.65,nUp);
 float flatTop=smoothstep(.75,.95,nUp);
 vec4 mTap=texture2D(microDetail, world.xz * 0.95 + world.y * 0.55);
 diffuseColor.rgb *= clamp(1.0 + vShade, 0.58, 1.16);
 float freckle=grain(floor(world*32.));
 diffuseColor.rgb*=1.+(freckle-.5)*.09*microFade + (mTap.a-.5)*.075*microFade;
 float microGroove = 0.;
 float puddleNoise = texture2D(microDetail, world.xz * 0.22).a;
 float wetness = 0.;
 ${
   kind === "stone"
     ? `
 float tile=grain(floor(world*vec3(2.,2.,2.)));
 diffuseColor.rgb*=1.+(tile-.5)*.085*tileFade;
 // Brick facades: strictly match red-brick masonry (0xb7583d -> linear 0.4735, 0.0976, 0.0467),
 // excluding painted coral containers/cranes (0xd16d4b), timber benches, and tree trunks.
 float brick=1.-smoothstep(.024,.036,distance(baseCol,vec3(.4735,.0976,.0467)));
 vec2 course=vec2((world.x+world.z)/.245,world.y/.107);
 course.x+=.5*mod(floor(course.y),2.);
 vec2 joint=abs(fract(course)-.5);
 float mortar=smoothstep(.405,.5,max(joint.y,joint.x*.94));
 float clay=grain(vec3(floor(course),7.));
 float masonry=wall*microFade*brick*smoothstep(.08,.18,world.y);
 diffuseColor.rgb*=1.+(clay-.5)*.22*masonry;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.54,.38),.42*mortar*masonry);
 microGroove -= mortar * masonry * 0.65;

 // Harbor granite ashlar seawall courses + glossy wet tidal band + olive-moss waterline
 float seawall = wall * step(-0.92, world.y) * step(world.y, 0.04) * max(step(8.02, abs(wLoc.x)), step(6.02, abs(wLoc.y)));
 vec2 gCourse = vec2((wLoc.x + wLoc.y) / 0.62, (world.y + 0.85) / 0.26);
 gCourse.x += 0.5 * mod(floor(gCourse.y), 2.);
 vec2 gJoint = abs(fract(gCourse) - 0.5);
 float gMortar = smoothstep(0.42, 0.50, max(gJoint.y, gJoint.x * 0.92));
 float gBlock = grain(vec3(floor(gCourse), 19.));
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.86 + 0.22 * gBlock), seawall * tileFade);
 diffuseColor.rgb *= 1. - 0.28 * gMortar * seawall * microFade;
 microGroove -= gMortar * seawall * microFade * 1.15;
 float mossBand = seawall * smoothstep(-0.66, -0.54, world.y) * (1. - smoothstep(-0.46, -0.32, world.y));
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.28, 0.19), mossBand * (0.55 + 0.35 * mTap.a));

 // Cut-stone sidewalks & lot paver plazas (ward-local coordinates across all 4 districts!)
 float inWardPad = step(abs(wLoc.x), 8.50) * step(abs(wLoc.y), 6.55);
 float paverMask = flatTop * inWardPad * step(0.005, world.y) * step(world.y, 0.075) * step(diffuseColor.g * 0.92, diffuseColor.r);
 float isBoardwalk = inWardPad * step(5.95, wLoc.y) * step(diffuseColor.b, diffuseColor.r);
 paverMask *= (1. - isBoardwalk);
 vec2 pCell = wLoc / 0.34;
 pCell.x += 0.5 * mod(floor(pCell.y), 2.);
 vec2 pJoint = abs(fract(pCell) - 0.5);
 float pSeam = smoothstep(0.44, 0.50, max(pJoint.x, pJoint.y));
 float pVar = grain(vec3(floor(pCell), 3.));
 diffuseColor.rgb *= 1. + (pVar - 0.5) * 0.09 * paverMask * tileFade;
 diffuseColor.rgb *= 1. - 0.16 * pSeam * paverMask * microFade;
 microGroove -= pSeam * paverMask * microFade * 0.55;

 // Deep wet coastal band on seawalls/pilings
 wetness = (1. - smoothstep(-0.56, -0.14, world.y)) * step(-0.90, world.y);
 diffuseColor.rgb *= mix(1., 0.66, wetness);
 // Board-formed concrete joints & form-tie dimples on tall vertical low-saturation ivory/gray walls
 float concreteMask = wall * smoothstep(0.18, 0.55, world.y) * step(0.45, baseCol.r) * step(baseCol.r * 0.62, baseCol.b) * (1. - brick) * microFade;
 vec4 trimConc = sampleTrim(2., (world.x + world.z) * 0.55, world.y * 0.55);
 diffuseColor.rgb *= mix(1., 0.88 + 0.24 * trimConc.a, concreteMask * 0.55);
 microGroove += (trimConc.a - 0.85) * concreteMask * 0.42;

 // Asphalt roads: richer slate-charcoal mineral depth + rain puddle sheen (ward-local!)
 float isRoad = step(-0.12, world.y) * step(world.y, 0.0) * step(abs(wLoc.x), 8.35) * step(abs(wLoc.y), 6.35) * step(diffuseColor.r, diffuseColor.b);
 diffuseColor.rgb *= mix(1., 0.90, isRoad);
 float puddleMask = isRoad * smoothstep(0.54, 0.72, puddleNoise) * (0.20 + 0.80 * rain);
 diffuseColor.rgb *= mix(1., 0.74, puddleMask * 0.58);
 if (world.y < 0.14 && rain > 0.01) {
   diffuseColor.rgb *= 1. - 0.15 * rain;
 }

 // Teak boardwalk plank bevels & satin grain (ward-local!)
 if (world.y > -0.05 && world.y < 0.07 && inWardPad > 0.5 && wLoc.y > 5.95 && diffuseColor.r > diffuseColor.b) {
   float seamX = 1. - smoothstep(0., 0.06, abs(fract((wLoc.x + 8.) / 0.51) - 0.5) - 0.44);
   float seamZ = 1. - smoothstep(0., 0.08, abs(fract(wLoc.y / 0.16) - 0.5) - 0.42);
   diffuseColor.rgb *= 1. - (0.14 * seamX + 0.11 * seamZ) * microFade;
   diffuseColor.rgb *= 0.94 + 0.12 * mTap.b * microFade;
   microGroove -= (seamX * 0.6 + seamZ * 0.55) * microFade;
 }
 if (world.y < 0.085 && world.y > 0.0 && diffuseColor.g > diffuseColor.r) {
   float grassFade = 1. - smoothstep(.02, .09, pxSize);
   float grassBlade = sin(world.x * 48. + world.z * 11. + sin(breeze * 2. + world.z * 6.));
   diffuseColor.rgb *= .957 + .07 * sin(world.x * 3. + world.z * 4. + .56 * sin(breeze)) + .074 * (tile - .5) * tileFade + .053 * grassBlade * grassFade;
 }`
     : ""
 }
 ${kind === "leaf" ? `diffuseColor.rgb *= .92 + .18 * max(0., vNormal.y);` : ""}
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 float rNoise=grain(floor(world*18.));
 float rFade=1.-smoothstep(.03,.15,pxSize);
 ${
   kind === "stone"
     ? `
 roughnessFactor=mix(roughnessFactor,clamp(.64+.28*mTap.a,0.,1.),.56*rFade);
 float paintedEnamel = 1. - smoothstep(0.028, 0.052, min(distance(baseCol, vec3(0.6376, 0.1529, 0.0704)), distance(baseCol, vec3(0.6795, 0.0931, 0.0395))));
 roughnessFactor = mix(roughnessFactor, clamp(0.42 + 0.16 * mTap.b, 0.36, 0.68), paintedEnamel * 0.68 * rFade);
 if(world.y>-.12&&world.y<.0&&abs(wLoc.x)<8.35&&abs(wLoc.y)<6.35&&diffuseColor.b>=diffuseColor.r){
   float pM=smoothstep(0.54,0.72,puddleNoise)*(0.22+0.78*rain);
   roughnessFactor=mix(roughnessFactor,.42+.20*mTap.a,.58*(.55+.45*dusk));
   roughnessFactor=mix(roughnessFactor,.10,pM);
 }
 if(world.y>-.05&&world.y<.07&&abs(wLoc.x)<8.50&&wLoc.y>5.95&&wLoc.y<6.55&&diffuseColor.r>diffuseColor.b){
   roughnessFactor=mix(roughnessFactor,.34+.18*mTap.b,.62*rFade);
 }
 roughnessFactor=mix(roughnessFactor,.15,wetness*.88);
 if(world.y<.14&&rain>.01){
   roughnessFactor=mix(roughnessFactor,.18+.1*rNoise,rain*.76);
 }`
     : kind === "metal"
       ? `
 vec4 _mTrim = sampleTrim(3., (world.x + world.z) * 0.85, world.y * 0.85);
 roughnessFactor=clamp(mix(.24+.32*mTap.b,.22+.36*_mTrim.b,.55*microFade)+(rNoise-.5)*.10*microFade,.20,.62);`
       : kind === "leaf"
         ? `roughnessFactor=clamp(.76+.20*mTap.a,.68,.95);`
         : ""
 }
 // Kaplanyan geometric specular AA runs at the end of normal_fragment_maps.`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec3 _nw = normalize(inverseTransformDirection(normal, viewMatrix));
 ${
   kind === "stone"
     ? `
 normal = microPerturb(normal, world, _nw, microFade, 0.14, 0.04);
 normal = grooveBump(-vViewPosition, normal, microGroove, 0.048 * microFade);`
     : kind === "metal"
       ? `
 normal = microPerturb(normal, world, _nw, microFade, 0.06, 0.14);
 vec4 _mt = sampleTrim(3., (world.x + world.z) * 0.85, world.y * 0.85);
 normal = normalize(normal + mat3(viewMatrix) * vec3((_mt.r - 0.5) * 0.16, (_mt.g - 0.5) * 0.10, (_mt.r - 0.5) * 0.08) * microFade);`
       : kind === "leaf"
         ? `
 normal = microPerturb(normal, world, _nw, microFade, 0.12, 0.02);`
         : ""
 }
 ${
   kind !== "leaf"
     ? `vec3 _dNdx = dFdx(normal); vec3 _dNdy = dFdy(normal);
 float _nVar = min(2.0 * max(dot(_dNdx, _dNdx), dot(_dNdy, _dNdy)), 0.16);
 roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + _nVar, 0.02, 1.0));`
     : ""
 }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 ${
   kind === "glass"
     ? `
 vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float glint=pow(max(dot(r,sunVector),0.),14.);
 vec3 daySky=mix(vec3(.038,.092,.13),vec3(.38,.63,.73),smoothstep(-.75,.85,r.y+.35*sin(world.y*.96+world.x*.5)));
 vec3 duskSky=mix(vec3(.12,.06,.11),vec3(.78,.42,.24),smoothstep(-.4,.55,r.y));
 vec3 nightSky=mix(vec3(.018,.03,.065),vec3(.09,.17,.32),smoothstep(-.6,.85,r.y));
 vec3 sky=mix(mix(daySky,duskSky,gold*.78),nightSky,dusk);
 float pane=grain(vec3(floor((world.x+world.z)*2.5),floor(world.y*2.),4.));
 sky*=1.+(pane-.5)*.16*tileFade;
 sky+=vec3(.12,.16,.17)*smoothstep(.76,.99,cos(r.y*14.+r.x*3.))*(1.-dusk)*tileFade;
 outgoingLight=mix(outgoingLight,sky*(1.-lamps*.72),.55)+mix(vec3(.7,.44,.24),vec3(1.,.55,.2),gold)*glint*(1.-dusk*.85);`
     : ""
 }
 vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
 vec4 spill;
 if(cityMap>0.5){
   vec2 bd=world.xz-bouncePose.xy;
   vec2 buv=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float bIn=1.-smoothstep(.44,.50,max(abs(buv.x-.5),abs(buv.y-.5)));
   spill=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,buv),bIn);
 }else{
   spill=texture2D(harborBounce,world.xz/32.+.5);
 }
 float ground=exp(-.85*max(world.y,0.));
 outgoingLight*=mix(1.,spill.a,ground);
 outgoingLight+=spill.rgb*diffuseColor.rgb*ground*(.19-.15*dusk);
 float cloud=sin(world.x*.39+world.z*.12-breeze*.18)+sin(world.z*.47-breeze*.12)+.39*sin(world.x*.76+world.z*.9+breeze*.15);
 outgoingLight*=1.-.22*smoothstep(.3,1.9,cloud)*(1.-dusk);
 ${
   kind === "leaf"
     ? `
 float edge=pow(max(dot(-nWorld,sunVector),0.),1.8);
 float isPink=step(diffuseColor.g*1.12,diffuseColor.r);
 vec3 sssCol=mix(vec3(.96,1.,.56),vec3(1.,.84,.78),isPink);
 outgoingLight+=diffuseColor.rgb*sssCol*(.065+.44*edge)*(1.-dusk);`
     : ""
 }
 vec2 lamp=mod(wLoc+vec2(2.32,4.31),4.)-2.;
 float inLampWard=step(abs(wLoc.x),8.4)*step(abs(wLoc.y),6.6);
 float street=exp(-2.05*dot(lamp,lamp))*step(abs(wLoc.x),5.6)*step(abs(wLoc.y),3.6);
 float quay=exp(-4.0*pow(abs(wLoc.y-6.24),2.))*step(abs(wLoc.x),7.86);
 float cafe=exp(-1.65*pow(abs(wLoc.y+2.42),2.))*step(abs(wLoc.x+2.),1.71);
 cafe*=.08+.92*step(2.5+step(-2.,wLoc.x),shopCount);
 cafe*=1.+.20*max(0.,shopCount-4.);
 float porch=exp(-2.1*pow(abs(wLoc.x+4.46),2.))*step(abs(wLoc.y-4.),1.59);
 float rainPool=1.+rain*0.42*inLampWard*(1.-smoothstep(-0.08,0.08,world.y));
 outgoingLight+=mix(vec3(1.,.46,.115),vec3(.6,.86,1.),cool*.47)*lamps*rainPool*inLampWard*(street*.64+quay*.24+cafe*.46+porch*.48)*exp(-1.18*abs(world.y))*(diffuseColor.rgb+.18);
 // Submerged 3D reefs, rocks and seawall footings receive shallow turquoise attenuation & solar caustics.
 if(world.y<-0.63){
   float subDepth=clamp(-0.63-world.y,0.,0.95);
   float subFade=smoothstep(0.95,0.02,subDepth);
   float caus=waterCaustic(world.xz-sunVector.xz*subDepth*0.55,breeze)*subFade*(1.-dusk*0.88);
   outgoingLight=mix(outgoingLight,vec3(0.05,0.34,0.38),subDepth*0.62);
   outgoingLight+=vec3(0.48,0.95,0.82)*caus*0.36;
 }
 #include <opaque_fragment>`,
        );
  };
  return mat;
}

export function windows() {
  const mat = new T.MeshBasicMaterial();
  mat.customProgramCacheKey = () => "ultra-interior-windows-v2";
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying float unitId; varying vec3 vWinWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec3 apartment=(modelMatrix*instanceMatrix[3]).xyz;
 unitId=fract(sin(dot(apartment,vec3(41.3,7.37,9.19)))*1542.37);
 vWinWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>`,
      );
    shader.fragmentShader =
      `varying float unitId; varying vec3 vWinWorld;
 uniform float occupancy, dusk, gold, cool;
 uniform vec3 sunVector;
 ` +
      INTERIOR_WINDOW_GLSL +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 _fn = normalize(cross(dFdx(vWinWorld), dFdy(vWinWorld)) + vec3(1e-5, 0., 0.));
 vec3 _viewW = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
 outgoingLight = interiorWindow(vWinWorld, _fn, _viewW, sunVector, unitId, occupancy, dusk, gold, cool, outgoingLight);
 #include <opaque_fragment>`,
      );
  };
  return mat;
}
