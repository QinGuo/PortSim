import * as T from "three";
import { Model } from "./models";

import { elevation } from "./relief.ts";
import { coastalStructures } from "./structures";
import { illumination, weather } from "./finishes";
export function shoreline(area = -1) {
  const size = 224,
    extent = 44;
  const terrain = new T.PlaneGeometry(extent, extent, size, size);
  terrain.rotateX(-Math.PI / 2);
  const vertices = terrain.attributes.position;
  const colors = [],
    depth = new Uint8Array(vertices.count),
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
      h = elevation(x, z, area);
    vertices.setY(i, h - 0.63);
    depth[i] = Math.round(255 * T.MathUtils.clamp((h + 1.5) / 2, 0, 1));
    const c = wet
      .clone()
      .lerp(sand, T.MathUtils.smoothstep(h, -0.06, 0.17))
      .lerp(green, T.MathUtils.smoothstep(h + props.rand() * 0.07, 0.21, 0.43))
      .lerp(pine, T.MathUtils.smoothstep(h, 0.6, 2.6))
      .multiplyScalar(0.89 + props.rand() * 0.17);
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
    if (Math.max(vertices.getY(a), vertices.getY(b), vertices.getY(c)) > -0.64)
      visible.push(a, b, c);
  }
  terrain.setIndex(visible);
  const landMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  landMat.customProgramCacheKey = () => "ultra-terrain-v2";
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
      `uniform float breeze, dusk, gold, rain, cool, lamps;
 uniform sampler2D harborBounce, microDetail;
 varying vec3 vLandW;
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
 normal=normalize(normal+mat3(viewMatrix)*vec3(_tgn.x,tSlope*(tStrata.b-.5)*.16*tFade,_tgn.y+_sRip));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec4 tSpill=texture2D(harborBounce,vLandW.xz/32.+.5);
 outgoingLight*=mix(1.,tSpill.a,.45);
 float tCloud=sin(vLandW.x*.39+vLandW.z*.12-breeze*.18)+sin(vLandW.z*.47-breeze*.12)+.39*sin(vLandW.x*.76+vLandW.z*.9+breeze*.15);
 outgoingLight*=1.-.22*smoothstep(.3,1.9,tCloud)*(1.-dusk);
 #include <opaque_fragment>`,
        );
  };
  const land = new T.Mesh(terrain, landMat);
  land.receiveShadow = land.castShadow = true;
  for (let i = 0; i < 11500; i++) {
    const x = props.rand() * 38 - 19,
      z = props.rand() * 32 - 16,
      h = elevation(x, z, area);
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
    if (area === 0 && x < -8.3 && h > 1.05) {
      const slope =
        Math.hypot(
          elevation(x + 0.1, z, area) - h,
          elevation(x, z + 0.1, area) - h,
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
      Math.hypot(x + 2.6, z - 10.65) > 0.94 &&
      Math.abs(z + 6.92) > 0.65
    ) {
      const s = 0.28 + props.rand() * Math.min(h, 1.2);
      if (i % 3) props.tree(x, z, s, h - 0.71);
      else props.part(x, h - 0.62, z, s, 0.48 * s, s * 0.76, 0x668e45, 3, 0, i);
    }
  }
  const mask = new T.DataTexture(depth, size + 1, size + 1, T.RedFormat);
  mask.magFilter = mask.minFilter = T.LinearFilter;
  mask.needsUpdate = true;
  const tick = coastalStructures(area, props, land);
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
  for (const [cx, cz, radius, count] of reefClusters) {
    for (let r = 0; r < count; r++) {
      const ang = (r / count) * Math.PI * 2 + (props.rand() - 0.5) * 0.55;
      const dist = (0.18 + props.rand() * 0.85) * radius;
      const rx = cx + Math.cos(ang) * dist;
      const rz = cz + Math.sin(ang) * dist;
      // Avoid encroaching on the main cargo shipping lane around z ≈ 8.2–9.4 inside x ∈ [-6, 6].
      if (rz > 7.75 && rz < 9.55 && rx > -5.5 && rx < 5.5) continue;
      // Keep the moored wooden skiff at (-0.25, 10.45) clear of reef boulders.
      if (Math.hypot(rx + 0.25, rz - 10.45) < 0.85) continue;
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
  land.add(props.finish());
  function dispose() {
    land.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    terrain.dispose();
    land.material.dispose();
    mask.dispose();
  }
  return { land, mask, tick, dispose };
}
