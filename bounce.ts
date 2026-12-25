import * as T from "three";
// Bake nearby colour and sky occlusion into a street-level irradiance map
// once per change of building layout. Moving objects never enter this bake.
const n = 224;
const pixels = new Uint8Array(n * n * 4);
export const bounce = new T.DataTexture(pixels, n, n);
bounce.minFilter = bounce.magFilter = T.LinearFilter;
export function bake(roots: T.Group[], originX = 0, originZ = 0, yaw = 0) {
  const cosY = Math.cos(yaw),
    sinY = Math.sin(yaw);
  const heights = new Float32Array(n * n);
  const tint = new Uint32Array(n * n);
  const transform = new T.Matrix4(),
    c = new T.Color(),
    v = new T.Vector3(),
    rot = new T.Quaternion(),
    sz = new T.Vector3(),
    box = new T.Box3(),
    bCenter = new T.Vector3(),
    bSize = new T.Vector3();
  const stamp = (x: number, y: number, z: number, hx: number, hy: number, hz: number, col: number) => {
    if (y < 0.15 || hx * hz * 4 < 0.035) return;
    const j0 = Math.max(0, Math.floor((z + 16 - hz) * 7)),
      j1 = Math.min(n - 1, Math.floor((z + 16 + hz) * 7)),
      k0 = Math.max(0, Math.floor((x + 16 - hx) * 7)),
      k1 = Math.min(n - 1, Math.floor((x + 16 + hx) * 7));
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++) {
        const p = j * n + k,
          h = y + hy;
        if (h > heights[p]) {
          heights[p] = h;
          tint[p] = col;
        }
      }
  };
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (obj instanceof T.InstancedMesh && obj.castShadow) {
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, transform);
          transform.decompose(v, rot, sz);
          if (v.y < 0.15 || sz.x * sz.z < 0.035) continue;
          obj.getColorAt(i, c);
          const e = transform.elements;
          const hx = (Math.abs(e[0]) + Math.abs(e[4]) + Math.abs(e[8])) * 0.5,
            hy = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) * 0.5,
            hz = (Math.abs(e[2]) + Math.abs(e[6]) + Math.abs(e[10])) * 0.5;
          stamp(v.x + root.position.x, v.y, v.z + root.position.z, hx, hy, hz, c.getHex());
        }
      } else if (obj instanceof T.Mesh && obj.castShadow && obj.visible) {
        box.setFromObject(obj);
        if (box.isEmpty()) return;
        box.getCenter(bCenter);
        box.getSize(bSize);
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        const col =
          mat instanceof T.MeshStandardMaterial ? mat.color.getHex() : 0xd8c8b0;
        const dx = bCenter.x - originX,
          dz = bCenter.z - originZ;
        stamp(
          dx * cosY - dz * sinY,
          bCenter.y,
          dx * sinY + dz * cosY,
          bSize.x * 0.5,
          bSize.y * 0.5,
          bSize.z * 0.5,
          col,
        );
      }
    });
  }
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [-1, 1],
    [1, -1],
  ];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const i = row * n + col;
      let r = 0,
        g = 0,
        b = 0,
        occlusion = 0;
      for (const [dx, dy] of dirs) {
        for (const d of [2, 5, 10]) {
          const c2 = col + dx * d,
            r2 = row + dy * d;
          if (c2 < 0 || c2 >= n || r2 < 0 || r2 >= n) break;
          const j = r2 * n + c2,
            dh = heights[j] - heights[i];
          if (!(dh > 0.08)) continue;
          const w = Math.min(1, (dh * 5) / d) / (1 + d * 0.16);
          occlusion += w;
          r += w * (tint[j] >> 16);
          g += w * ((tint[j] >> 8) & 255);
          b += w * (tint[j] & 255);
          break;
        }
      }
      pixels.set(
        [
          Math.min(255, Math.max(0, Math.round(r / 7))),
          Math.min(255, Math.max(0, Math.round(g / 7))),
          Math.min(255, Math.max(0, Math.round(b / 7))),
          Math.min(255, Math.max(0, Math.round(255 - occlusion * 24))),
        ],
        4 * i,
      );
    }
  }
  bounce.needsUpdate = true;
}
