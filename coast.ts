import * as T from "three";
import { Model } from "./models";

import { elevation } from "./relief.ts";
import { coastalStructures } from "./structures";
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
  const land = new T.Mesh(
    terrain,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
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
            3,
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
        3,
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
