import * as T from "three";
import { Model } from "./models";

import {
  elevation,
  elevationCity,
  nearestWard,
  WARD_POSES,
  wardToWorld,
  worldToWard,
  BAY_CAPE,
  ISLAND_LANDING,
} from "./relief.ts";
import { coastalStructures, interWardConnectors } from "./structures";
import { districtTree } from "./architecture";
import { illumination, weather } from "./finishes";
export function shoreline(area = -1) {
  const isCity = area === 99;
  const sizeX = isCity ? 416 : 224,
    sizeZ = isCity ? 352 : 224,
    extentX = isCity ? 112 : 44,
    extentZ = isCity ? 96 : 44;
  const terrain = new T.PlaneGeometry(extentX, extentZ, sizeX, sizeZ);
  terrain.rotateX(-Math.PI / 2);
  const vertices = terrain.attributes.position;
  const colors = [],
    depth = new Float32Array(vertices.count),
    seabedVar = new Float32Array(vertices.count),
    obstacle = new Float32Array(vertices.count),
    sandbar = new Float32Array(vertices.count),
    props = new Model();
  const stone = new T.Color(0x84756b),
    pale = new T.Color(0xffdfad);
  const sand = new T.Color(0xf2d8af),
    wet = new T.Color(0xbf9365),
    green = new T.Color(0x85a872),
    pine = new T.Color(0x386c62);
  props.seed = 987;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i),
      h = isCity ? elevationCity(x, z) : elevation(x, z, area);
    vertices.setY(i, h - 0.63);
    depth[i] = T.MathUtils.clamp((h + 1.5) / 2, 0, 1);
    const micro = 0.5 + 0.5 * Math.sin(x * 3.1 + z * 2.7) * Math.cos(z * 4.3 - x * 1.9);
    seabedVar[i] = T.MathUtils.clamp(micro, 0, 1);
    sandbar[i] = T.MathUtils.clamp(1 - T.MathUtils.smoothstep(h, -0.58, 0.08), 0, 1) * T.MathUtils.smoothstep(h, -1.18, -0.52);
    const c = wet
      .clone()
      .lerp(sand, T.MathUtils.smoothstep(h, -0.06, 0.17))
      .lerp(green, T.MathUtils.smoothstep(h + props.rand() * 0.07, 0.21, 0.43))
      .lerp(pine, T.MathUtils.smoothstep(h, 0.6, 2.6))
      .multiplyScalar(0.89 + props.rand() * 0.17);
    if (isCity) {
      const [l0x] = worldToWard(0, x, z);
      if (l0x < -8.3 && h > 1.05) {
        const slope =
          Math.hypot(
            elevationCity(x + 0.1, z) - h,
            elevationCity(x, z + 0.1) - h,
          ) * 10;
        const rock = T.MathUtils.smoothstep(slope, 0.7, 1.65);
        c.lerp(stone, rock * 0.88).multiplyScalar(
          1 + 0.075 * Math.sin(h * 18 + x + z * 0.3),
        );
      }
      const [l2x, l2z] = worldToWard(2, x, z);
      if (l2z > -5.2 && l2z < 6.8 && l2x > 8.0 && l2x < 14.5) {
        c.lerp(
          pale,
          T.MathUtils.smoothstep(h, 0.0, 0.105) *
            (1 - T.MathUtils.smoothstep(h, 0.31, 0.47)) *
            0.96,
        );
      }
    } else {
      if (area === 0 && x < -8.3 && h > 1.05) {
        const slope =
          Math.hypot(
            elevation(x + 0.1, z, area) - h,
            elevation(x, z + 0.1, area) - h,
          ) * 10;
        const rock = T.MathUtils.smoothstep(slope, 0.7, 1.65);
        c.lerp(stone, rock * 0.88).multiplyScalar(
          1 + 0.075 * Math.sin(h * 18 + x + z * 0.3),
        );
      }
      if (area === 2 && z > -4.5 && z < 6.8 && x > 8.2)
        c.lerp(
          pale,
          T.MathUtils.smoothstep(h, 0.0, 0.105) *
            (1 - T.MathUtils.smoothstep(h, 0.31, 0.47)) *
            0.96,
        );
    }
    colors.push(c.r, c.g, c.b);
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  // Discard fully submerged triangles before the main, shadow and mirror passes.
  const indices = terrain.getIndex()!.array;
  const visible = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (Math.max(vertices.getY(a), vertices.getY(b), vertices.getY(c)) > -1.42)
      visible.push(a, b, c);
  }
  terrain.setIndex(visible);
  const landMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  landMat.customProgramCacheKey = () => "ultra-terrain-v3";
  landMat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying vec3 vLandW;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vLandW=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float breeze, dusk, gold, rain, cool, lamps, cityMap;
 uniform vec3 sunVector;
 uniform vec4 bouncePose;
 uniform sampler2D harborBounce, microDetail;
 varying vec3 vLandW;
 float _subCaustic(vec2 p, float t){
 vec2 a=p*2.15+vec2(t*.21,-t*.16);
 vec2 b=p*3.05-vec2(t*.17,t*.23);
 float c1=abs(sin(a.x+sin(a.y*1.25+t*.45))*cos(a.y+cos(a.x*1.12-t*.35)));
 float c2=abs(sin(b.x*1.18-cos(b.y+t*.38))*cos(b.y*1.08+sin(b.x-t*.29)));
 return pow(clamp(1.-min(c1,c2),0.,1.),4.0);
 }
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float tPx=max(fwidth(vLandW.x),fwidth(vLandW.z));
 float tFade=1.-smoothstep(.02,.12,tPx);
 vec4 tTap=texture2D(microDetail,vLandW.xz*0.58);
 vec4 tStrata=texture2D(microDetail,vec2(vLandW.x*.35+vLandW.z*.35,vLandW.y*1.45));
 vec3 tFn=cross(dFdx(vLandW),dFdy(vLandW));
 float tSlope=1.-abs(tFn.y)/max(length(tFn),1e-5);
 diffuseColor.rgb*=1.+(tTap.a-.5)*.11*tFade;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.86+.26*tStrata.b),tSlope*.55*tFade);
 // Wet glossy tidal sand line hugging the waterline
 float wetSand=(1.-smoothstep(-0.62,-0.32,vLandW.y))*step(-0.92,vLandW.y);
 diffuseColor.rgb*=mix(1.,0.68,wetSand);
 if(rain>.01)diffuseColor.rgb*=1.-.10*rain;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 float sandR=clamp(.78+.18*tTap.a,.68,.98);
 roughnessFactor=mix(sandR,.15,wetSand*.92);
 if(rain>.01)roughnessFactor=mix(roughnessFactor,.26,rain*.55);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec2 _tgn=(tTap.rg*2.-1.)*.13*tFade;
 float _sRip=sin(vLandW.z*18.+vLandW.x*4.)*.045*(1.-smoothstep(-.48,-.12,vLandW.y))*step(-.70,vLandW.y)*tFade;
 normal=normalize(normal+mat3(viewMatrix)*vec3(_tgn.x,tSlope*(tStrata.b-.5)*.16*tFade,_tgn.y+_sRip));
 vec3 _tdNdx=dFdx(normal); vec3 _tdNdy=dFdy(normal);
 float _tVar=min(2.0*max(dot(_tdNdx,_tdNdx),dot(_tdNdy,_tdNdy)),0.16);
 roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+_tVar,0.02,1.0));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 tSpill;
 if(cityMap>0.5){
   vec2 bd=vLandW.xz-bouncePose.xy;
   vec2 buv=vec2(bd.x*bouncePose.z-bd.y*bouncePose.w,bd.x*bouncePose.w+bd.y*bouncePose.z)/32.+.5;
   float bIn=1.-smoothstep(.44,.50,max(abs(buv.x-.5),abs(buv.y-.5)));
   tSpill=mix(vec4(0.,0.,0.,1.),texture2D(harborBounce,buv),bIn);
 }else{
   tSpill=texture2D(harborBounce,vLandW.xz/32.+.5);
 }
 outgoingLight*=mix(1.,tSpill.a,.45);
 float tCloud=sin(vLandW.x*.39+vLandW.z*.12-breeze*.18)+sin(vLandW.z*.47-breeze*.12)+.39*sin(vLandW.x*.76+vLandW.z*.9+breeze*.15);
 outgoingLight*=1.-.22*smoothstep(.3,1.9,tCloud)*(1.-dusk);
 // Animated 3D solar caustics & shallow turquoise absorption on the real submerged sandy seabed.
 if(vLandW.y<-0.63){
   float sD=clamp(-0.63-vLandW.y,0.,0.95);
   float sF=smoothstep(0.95,0.02,sD);
   float sC=_subCaustic(vLandW.xz-sunVector.xz*sD*0.52,breeze)*sF*(1.-dusk*0.88);
   outgoingLight=mix(outgoingLight,vec3(0.08,0.44,0.46),clamp(sD*0.72,0.,0.76));
   outgoingLight+=vec3(0.50,0.96,0.82)*sC*0.44;
 }
 #include <opaque_fragment>`,
        );
  };
  const land = new T.Mesh(terrain, landMat);
  land.receiveShadow = land.castShadow = true;
  const scatterCount = isCity ? 34000 : 11500;
  for (let i = 0; i < scatterCount; i++) {
    const x = isCity ? props.rand() * 108 - 54 : props.rand() * 38 - 19,
      z = isCity ? props.rand() * 92 - 46 : props.rand() * 32 - 16,
      h = isCity ? elevationCity(x, z) : elevation(x, z, area);
    if (isCity) {
      if (h < -0.32) continue;
      let skip = false;
      for (let a = 0; a < 4; a++) {
        const [lx, lz] = worldToWard(a, x, z);
        if (
          (Math.abs(lx) < 8.7 && Math.abs(lz) < 6.7) ||
          (lz < -6.3 && lz > -15.8 && Math.abs(lx) < 14.5) ||
          (Math.abs(lx) < 9.5 && lz > 6.3 && lz < 10.6) ||
          (a === 0 && Math.hypot(lx + 2.6, lz - 10.65) < 1.2) ||
          (a === 0 && Math.hypot(lx + 12.55, lz - 1.31) < 1.15) ||
          (a === 0 && lx < -8.2 && lz > -11.8 && lz < 6.0) ||
          (a === 1 && lx < -8.0 && Math.abs(lz - 2.0) < 1.05) ||
          (a === 2 && lx > 8.0 && lx < 14.5 && lz > -5.2 && lz < 6.8) ||
          (a === 3 && lx > 8.0 && Math.abs(lz - 2.0) < 1.8)
        ) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      // Keep Cross-Sea Bridge landing & NE cape plaza clear
      const bDx = ISLAND_LANDING[0] - BAY_CAPE[0],
        bDz = ISLAND_LANDING[1] - BAY_CAPE[1];
      const bLen2 = bDx * bDx + bDz * bDz || 1;
      const bt = Math.max(0, Math.min(1, ((x - BAY_CAPE[0]) * bDx + (z - BAY_CAPE[1]) * bDz) / bLen2));
      if (Math.hypot(x - (BAY_CAPE[0] + bDx * bt), z - (BAY_CAPE[1] + bDz * bt)) < 1.9) continue;
      if (Math.hypot(x - BAY_CAPE[0], z - BAY_CAPE[1]) < 2.2) continue;
      // Keep West-Bay parkway & northern curved rail clear
      if (z < -10 && z > -40 && x > -22 && x < 10 && Math.abs(x + 12 + (z + 20) * 0.45) < 1.3) continue;
      if (z > 13 && z < 20 && x > -28 && x < -10) continue;
    } else {
      if (
        h < -0.32 ||
        (Math.abs(x) < 8.41 && Math.abs(z) < 6.34) ||
        (z < -7.36 && z > -14 && x > -17.5 && x < 5.6)
      )
        continue;
      if (area === 0 && Math.hypot(x + 12.55, z - 1.31) < 1) continue;
      if (area === 2 && x > 8.2 && z > -4.5 && z < 6.8) continue;
      if (area === 3 && x > 8 && Math.abs(z - 2) < 1.56) continue;
      if (area === 1 && x < -8 && Math.abs(z - 2) < 0.8) continue;
    }
    if ((isCity ? worldToWard(0, x, z)[0] < -8.3 : area === 0 && x < -8.3) && h > 1.05) {
      const slope =
        Math.hypot(
          (isCity ? elevationCity(x + 0.1, z) : elevation(x + 0.1, z, area)) - h,
          (isCity ? elevationCity(x, z + 0.1) : elevation(x, z + 0.1, area)) - h,
        ) * 10;
      if (slope > 1.05) {
        if (i % 9 === 0)
          props.part(
            x,
            h - 0.76,
            z,
            0.74,
            0.54,
            0.81,
            [0x9b8c7a, 0x7b7064, 0xb2a18a][(i % 5) % 3],
            8,
            0.3,
            x,
          );
        continue;
      }
    }
    if (h < 0.22) {
      const r = 0.1 + props.rand() ** 3 * 0.58;
      if (Math.sin(x * 2.45 + z * 0.38) + Math.cos(z * 3.2) < 0.15) continue;
      props.part(
        x,
        h - 0.7,
        z,
        r * 1.43,
        r,
        r * 0.96,
        [0x717779, 0xb3a594, 0xd6bc91, 0x948776][i % 4],
        8,
        props.rand(),
        i,
      );
      // Sparse coastal seagrass / reed tufts along upper sandy shoreline (preserve PRNG).
      if (h > 0.06 && h < 0.2) {
        const savedSeed = props.seed;
        if (props.rand() < 0.28) {
          const reedCol = [0x6e9d5c, 0x8fb25d, 0xb8b566][i % 3];
          for (let b = 0; b < 3; b++)
            props.part(
              x + (b - 1) * 0.08,
              h - 0.54,
              z + (props.rand() - 0.5) * 0.08,
              0.032,
              0.22 + props.rand() * 0.14,
              0.032,
              reedCol,
              0,
              (props.rand() - 0.5) * 0.35,
              0,
              (props.rand() - 0.5) * 0.35,
            );
        }
        props.seed = savedSeed;
      }
    } else if (
      h > 0.41 &&
      props.rand() < 0.38 &&
      (isCity || Math.hypot(x + 2.6, z - 10.65) > 0.94) &&
      (isCity || Math.abs(z + 6.92) > 0.65)
    ) {
      const s = 0.28 + props.rand() * Math.min(h, 1.2);
      if (i % 3) {
        if (isCity) districtTree(props, nearestWard(x, z), x, z, s, h - 0.71);
        else props.tree(x, z, s, h - 0.71);
      } else props.part(x, h - 0.62, z, s, 0.48 * s, s * 0.76, 0x668e45, 3, 0, i);
    }
  }
  const strideX = sizeX + 1;
  const stampObstacle = (ox: number, oz: number, radius: number, elevBias = -1) => {
    const pad = radius + 0.44;
    const gx0 = Math.max(0, Math.floor(((ox - pad) / extentX + 0.5) * sizeX));
    const gx1 = Math.min(sizeX, Math.ceil(((ox + pad) / extentX + 0.5) * sizeX));
    const gz0 = Math.max(0, Math.floor(((oz - pad) / extentZ + 0.5) * sizeZ));
    const gz1 = Math.min(sizeZ, Math.ceil(((oz + pad) / extentZ + 0.5) * sizeZ));
    for (let gz = gz0; gz <= gz1; gz++) {
      const z = (gz / sizeZ - 0.5) * extentZ;
      for (let gx = gx0; gx <= gx1; gx++) {
        const x = (gx / sizeX - 0.5) * extentX;
        const d = Math.hypot(x - ox, z - oz) - radius;
        if (d < 0.44) {
          const idx = gz * strideX + gx;
          const prox = d <= 0 ? 1 : 1 - d / 0.44;
          if (prox > obstacle[idx]) obstacle[idx] = prox;
          if (elevBias > 0 && d <= 0.08) {
            const eNorm = T.MathUtils.clamp((elevBias + 1.5) / 2, 0, 1);
            if (eNorm > depth[idx]) depth[idx] = eNorm;
          }
        }
      }
    }
  };
  let tick: (t: number, closed?: boolean) => void;
  if (isCity) {
    coastalStructures(0, props, land, WARD_POSES[0]);
    coastalStructures(1, props, land, WARD_POSES[1]);
    coastalStructures(2, props, land, WARD_POSES[2]);
    const tick3 = coastalStructures(3, props, land, WARD_POSES[3]);
    const tickBridge = interWardConnectors(props, land);
    tick = (t: number, closed = false) => {
      tick3(t, closed);
      tickBridge(t, closed);
    };
    for (let a = 0; a < 4; a++) {
      for (const [ox, oz, rad, elev] of [
        [-2.6, 10.65, 0.72, 0.2],
        [-0.25, 10.45, 0.36, -0.05],
        [-5.65, 9.85, 0.24, -0.05],
        [4.45, 9.95, 0.24, -0.05],
      ] as const) {
        const [wx, wz] = wardToWorld(a, ox, oz);
        stampObstacle(wx, wz, rad, elev);
      }
    }
    for (const [ox, oz, rad] of [
      [10.49, 2.0, 0.65],
      [15.91, 2.0, 0.65],
      [18.8, 2.0, 0.78],
    ] as const) {
      const [wx, wz] = wardToWorld(3, ox, oz);
      stampObstacle(wx, wz, rad, 0.25);
    }
    // Cross-sea bridge pylon caissons in East Sea Strait
    for (const pu of [0.3, 0.7]) {
      stampObstacle(
        BAY_CAPE[0] + (ISLAND_LANDING[0] - BAY_CAPE[0]) * pu,
        BAY_CAPE[1] + (ISLAND_LANDING[1] - BAY_CAPE[1]) * pu,
        1.15,
        -0.02,
      );
    }
  } else {
    tick = coastalStructures(area, props, land);
    // Stamp static harbor seawall perimeter, lighthouse terrace, moored skiff, buoys & area 3 bridge piers.
    stampObstacle(-2.6, 10.65, 0.72, 0.2);
    stampObstacle(-0.25, 10.45, 0.36, -0.05);
    stampObstacle(-5.65, 9.85, 0.24, -0.05);
    stampObstacle(4.45, 9.95, 0.24, -0.05);
    if (area === 3) {
      stampObstacle(10.49, 2.0, 0.65, 0.25);
      stampObstacle(15.91, 2.0, 0.65, 0.25);
      stampObstacle(18.8, 2.0, 0.78, 0.25);
    }
  }
  // Layered coastal basalt & tidal reef clusters around headlands (isolated PRNG seed).
  props.seed = 4099;
  const reefCols = [0x3c484e, 0x4b575b, 0x5c6662, 0x4a5f53];
  const reefClusters: [number, number, number, number][] = [
    [-4.35, 10.2, 1.35, 7],
    [-3.6, 11.95, 1.45, 9],
    [-1.4, 12.15, 1.25, 7],
    [-0.45, 10.85, 0.95, 5],
    [-5.85, 8.95, 1.15, 6],
    [9.45, 6.2, 1.45, 7],
    [11.3, 6.85, 1.55, 8],
    [12.85, 7.65, 1.35, 7],
    [10.2, 8.45, 1.15, 5],
    [5.8, 10.25, 1.3, 6],
    [-9.15, 5.4, 1.35, 6],
    [-8.4, 7.25, 1.1, 5],
  ];
  const wardList = isCity ? [0, 1, 2, 3] : [-1];
  for (const wIdx of wardList) {
    for (const [cx, cz, radius, count] of reefClusters) {
      for (let r = 0; r < count; r++) {
        const ang = (r / count) * Math.PI * 2 + (props.rand() - 0.5) * 0.55;
        const dist = (0.18 + props.rand() * 0.85) * radius;
        const rxLocal = cx + Math.cos(ang) * dist;
        const rzLocal = cz + Math.sin(ang) * dist;
        // Avoid encroaching on the main cargo shipping lane around z ≈ 8.2–9.4 inside x ∈ [-6, 6].
        if (rzLocal > 7.75 && rzLocal < 9.55 && rxLocal > -5.5 && rxLocal < 5.5) continue;
        // Keep the moored wooden skiff at (-0.25, 10.45) clear of reef boulders.
        if (Math.hypot(rxLocal + 0.25, rzLocal - 10.45) < 0.85) continue;
        // Keep South Shore's sandy beach apron clear of reefs.
        if (isCity && wIdx === 2 && rxLocal > 7.0 && rzLocal < 7.8) continue;
        const [rx, rz] = wIdx >= 0 ? wardToWorld(wIdx, rxLocal, rzLocal) : [rxLocal, rzLocal];
        // Keep Central Harbor Bay ferry loop clear
        if (isCity && ((rx + 3.0) / 11.2) ** 2 + ((rz + 0.5) / 9.4) ** 2 < 0.9) continue;
        const w = 0.28 + props.rand() * 0.62;
        const d = w * (0.62 + props.rand() * 0.58);
        const tall = 0.14 + props.rand() * 0.24;
        const yBase = -0.68 + props.rand() * 0.26;
        const col = reefCols[Math.floor(props.rand() * reefCols.length)];
        props.part(
          rx,
          yBase,
          rz,
          w,
          tall,
          d,
          col,
          8,
          (props.rand() - 0.5) * 0.18,
          props.rand() * Math.PI,
          (props.rand() - 0.5) * 0.18,
        );
        const topH = yBase + tall * 0.45 + 0.63;
        stampObstacle(rx, rz, Math.max(w, d) * 0.38, topH > -0.18 ? topH : -1);
        if (r % 3 === 0) {
          props.part(
            rx + (props.rand() - 0.5) * 0.12,
            yBase + tall * 0.36,
            rz + (props.rand() - 0.5) * 0.12,
            w * 0.58,
            tall * 0.45,
            d * 0.58,
            0x63736a,
            8,
            0,
            props.rand() * Math.PI,
          );
        }
      }
    }
  }
  const maskData = new Uint8Array(vertices.count * 4);
  for (let i = 0; i < vertices.count; i++) {
    const o = i * 4;
    maskData[o] = Math.round(depth[i] * 255);
    maskData[o + 1] = Math.round(seabedVar[i] * 255);
    maskData[o + 2] = Math.round(obstacle[i] * 255);
    maskData[o + 3] = Math.round(sandbar[i] * 255);
  }
  const mask = new T.DataTexture(maskData, strideX, sizeZ + 1, T.RGBAFormat, T.UnsignedByteType);
  mask.magFilter = mask.minFilter = T.LinearFilter;
  mask.needsUpdate = true;
  land.add(props.finish(isCity ? 24 : 0));
  function dispose() {
    land.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    terrain.dispose();
    land.material.dispose();
    mask.dispose();
  }
  return { land, mask, tick, dispose, extentX, extentZ };
}

export function shorelineCity() {
  return shoreline(99);
}
